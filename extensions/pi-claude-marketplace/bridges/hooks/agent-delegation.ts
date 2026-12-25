import { randomUUID } from "node:crypto";

import { delegate, registerRuntimeAgent } from "../../platform/subagent-bus.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { withHookDeadline } from "./abort.ts";

import type { ExtensionContext, PiEventBus } from "../../platform/pi-api.ts";
import type { DelegationResponse, DelegationUpdate } from "../../platform/subagent-bus.ts";
import type { AgentFailureCause } from "./exec-result.ts";
import type { HooksRuntime } from "./runtime.ts";

const SCHEMA = {
  type: "object",
  required: ["ok"],
  properties: {
    ok: { type: "boolean" },
    reason: { type: "string" },
    impossible: { type: "boolean" },
  },
};

/** D-FCH-05: how the agent name of each hook check starts. A child under such a name runs no hook. */
export const HOOK_AGENT_PREFIX = "pcm-hook-";

/** A prepared foreground check and the authority to act on its result. */
export interface AgentCheck {
  readonly task: string;
  readonly instruction: string;
  readonly model: string;
  readonly seconds: number;
  readonly signal: AbortSignal;
  readonly current: () => boolean;
  /** Whether pi-subagents is loaded and supplies the `subagent` tool. */
  readonly companionLoaded: () => Promise<boolean>;
  readonly track: ((promise: Promise<unknown>) => void) | undefined;
}

type Guard = NonNullable<ReturnType<NonNullable<HooksRuntime["acquireAgentGuard"]>>>;

function terminalFailure(
  response: DelegationResponse,
  guard: Guard,
  highest: number,
): AgentFailureCause | undefined {
  if (response.status === "timed_out") {
    return "timeout";
  }

  if (response.status === "tool_budget_exhausted") {
    return "tool-budget";
  }

  if (response.status !== "completed") {
    return "delegate";
  }

  if (!guard.current() || !guard.loaded()) {
    return "guard";
  }

  const { usage } = response;
  if (!usage || usage.turns === 0 || usage.toolCalls === 0 || usage.toolCalls < highest) {
    return "missing-usage";
  }

  if (usage.turns > 50 || usage.toolCalls > 50) {
    return "tool-budget";
  }

  return undefined;
}

// Cut off locally before sending the cancel. A peer may answer inside its cancel handler.
function watchProgress(guard: Guard, current: () => boolean) {
  let highest = 0;
  let stopped: AgentFailureCause | undefined;
  let stop!: (cause: AgentFailureCause) => void;
  const cutoff = new Promise<AgentFailureCause>((resolve) => {
    stop = (cause) => {
      stopped ??= cause;
      resolve(stopped);
    };
  });
  function update({ toolCount, tokens, hasOutput }: DelegationUpdate, cancel: () => void) {
    const count = toolCount ?? 0;
    if (!count && !tokens && !hasOutput) {
      return;
    }

    if (count > 50) {
      stop("tool-budget");
    } else if (toolCount !== undefined && count < highest) {
      stop("missing-usage");
    } else if (!current() || !guard.current() || !guard.loaded()) {
      stop("guard");
    } else {
      highest = Math.max(highest, count);
      return;
    }

    cancel();
  }

  return { cutoff, update, stop, highest: () => highest, stopped: () => stopped };
}

async function runChild(
  events: PiEventBus,
  check: AgentCheck,
  guard: Guard,
  signal: AbortSignal,
  release: () => void,
  launch: { agent: string; cwd: string; timeoutMs: number },
): Promise<{ cause: AgentFailureCause } | { response: DelegationResponse; highest: number }> {
  const watch = watchProgress(guard, check.current);
  const delegation = delegate(
    events,
    {
      ...launch,
      task: check.task,
      model: check.model,
      kind: "structured",
      schema: SCHEMA,
      requestId: randomUUID(),
      ownerRunId: randomUUID(),
      nodeId: randomUUID(),
    },
    watch.update,
  );
  if (delegation.kind === "unanswered") {
    return { cause: watch.stopped() ?? "delegate" };
  }

  const interrupt = () => {
    watch.stop("timeout");
    delegation.cancel();
    release();
  };

  signal.addEventListener("abort", interrupt, { once: true });
  try {
    check.track?.(delegation.response);
    if (signal.aborted) {
      interrupt();
    }

    const response = await Promise.race([watch.cutoff, delegation.response]);
    if (typeof response === "string") {
      return { cause: response };
    }

    return { response, highest: watch.highest() };
  } finally {
    signal.removeEventListener("abort", interrupt);
    delegation.close();
  }
}

/**
 * Runs a guarded foreground check. A stale launch has no outcome, and so does a
 * check without pi-subagents. A loaded pi-subagents that does not answer the
 * registration is a failure (D-RG17-13).
 */
export async function delegateAgent(
  events: PiEventBus,
  ctx: ExtensionContext,
  runtime: HooksRuntime,
  check: AgentCheck,
): Promise<AgentFailureCause | { readonly value: unknown } | undefined> {
  const agent = `${HOOK_AGENT_PREFIX}${randomUUID()}`;
  const guard = runtime.acquireAgentGuard?.(agent, ctx);
  if (!guard) {
    return "guard";
  }

  const registration = registerRuntimeAgent(
    events,
    agent,
    {
      description: "Check one hook condition",
      systemPrompt: check.instruction,
      systemPromptMode: "replace",
      inheritProjectContext: false,
      inheritGlobalContext: false,
      inheritSkills: false,
      allowNestedSubagents: false,
      tools: guard.tools,
      excludeTools: guard.excludeTools,
      subagentOnlyExtensions: guard.subagentOnlyExtensions,
    },
    "structured",
  );

  if (registration.kind !== "registered") {
    guard.release();
    if (registration.kind === "refused" || (await check.companionLoaded())) {
      return "registration";
    }

    hookDebugLog("agent: skipped check without pi-subagents");
    return undefined;
  }

  let released = false;
  const release = () => {
    if (!released) {
      released = true;
      registration.dispose();
      guard.release();
    }
  };

  try {
    const timeoutMs = Math.min(2 ** 31 - 1, Math.ceil(check.seconds * 1000));
    const launch = { agent, cwd: ctx.cwd, timeoutMs };
    const deadline = Date.now() + timeoutMs;
    if (!check.current()) {
      return undefined;
    }

    if (!guard.current()) {
      return "guard";
    }

    const result = await withHookDeadline(check.seconds, check.signal, (signal) =>
      runChild(events, check, guard, signal, release, launch),
    );
    if (result === "cancelled" || !check.current()) {
      return undefined;
    }

    if (result === "timeout" || Date.now() >= deadline) {
      return "timeout";
    }

    if ("cause" in result) {
      return result.cause;
    }

    const cause = terminalFailure(result.response, guard, result.highest);
    return cause ?? { value: result.response.value };
  } finally {
    release();
  }
}
