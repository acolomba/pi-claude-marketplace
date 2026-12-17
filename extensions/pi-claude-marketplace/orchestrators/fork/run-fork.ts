// orchestrators/fork/run-fork.ts
//
// FMRUN-04 / D-RG6-01: runs the body of a typed fork in a pi-subagents child
// and waits for its end. Each fork registers its own runtime agent and
// disposes it on every end, so no registration outlives its fork.
//
// D-RG6-06 / D-MB-12: inside a pi-subagents child, a fork runs in the child's
// own session and nothing goes on the bus. A fork this path cannot honor yet,
// one that runs in the background lane, runs in the session with the
// settings of its frontmatter.
//
// D-RG6-04: a waiting fork's agent loads this extension's child entry,
// `fork-child.ts`, which judges each tool call of the child against the
// fork's launch. The runner sets the launch under the fork's agent name
// before it registers the agent and deletes it at every end. A launch with a
// rule ends with the whole rule `Agent`: no child of the child loads the
// entry, so the child may start none.
//
// D-RG6-03 / D-RG6-04: the fork runs on the agent its frontmatter names, and
// the skill's effort wins over that agent's own thinking level.
//
// D-RG6-03 / HEVT-06: the main session runs SubagentStart once pi-subagents
// answers the delegation, then SubagentStop for a completed fork or
// StopFailure for a failed one, with Claude Code's name of the fork's agent.
// A cancelled fork, one that runs in the session, and one that the shutdown
// ends run neither.
//
// R9 / T-06-02: a wait ends only on pi-subagents' answer or at the session's
// shutdown, which cancels each open delegation first; the runner sets no time
// limit of its own.

import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { forkAgentName, forkThinking } from "../../domain/fork-agent.ts";
import { forkLane } from "../../domain/fork-plan.ts";
import { delegate, registerRuntimeAgent } from "../../platform/subagent-bus.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { deleteForkLaunch, setForkLaunch } from "./fork-launch.ts";
import { resolveForkAgent } from "./plugin-agent.ts";

import type { ForkAgentDefinition } from "../../domain/fork-agent.ts";
import type { ForkFrontmatter } from "../../domain/fork-plan.ts";
import type { RunSettings } from "../../domain/run-settings.ts";
import type { ExtensionContext, ExtensionMode, PiEventBus } from "../../platform/pi-api.ts";
import type { Delegation, DelegationResponse } from "../../platform/subagent-bus.ts";
import type { SubagentChildEnv } from "../../platform/subagent-child.ts";

/** One typed fork, with what its frontmatter and the session give it. */
export interface ForkStart {
  /** The generated name of the skill or command. */
  readonly name: string;
  readonly task: string;
  readonly fork: ForkFrontmatter;
  readonly settings: RunSettings | undefined;
  readonly sessionId: string;
  readonly cwd: string;
  readonly projectTrusted: boolean;
  readonly mode: ExtensionMode;
}

/** How a fork ended: in the session instead, with the child's result, or at shutdown. */
export type ForkEnd =
  | { readonly kind: "inline"; readonly reason: "not-loaded" | "child" | "pending" }
  | {
      readonly kind: "result";
      readonly status: "completed" | "failed" | "cancelled";
      readonly text: string;
    }
  | { readonly kind: "shutdown" };

type ForkResult = Extract<ForkEnd, { readonly kind: "result" }>;

/** A fork's child as its subagent events name it: the request id and Claude Code's agent name. */
export interface ForkChild {
  readonly agentId: string;
  readonly agentType: string;
}

/** The subagent events of a waiting fork, which the main session runs. */
export interface ForkHooks {
  readonly started: (ctx: ExtensionContext, child: ForkChild) => Promise<void>;
  readonly stopped: (
    ctx: ExtensionContext,
    child: ForkChild & { readonly finalOutput: string; readonly runId: string | undefined },
  ) => Promise<void>;
  readonly failed: (
    ctx: ExtensionContext,
    child: ForkChild & { readonly error: string },
  ) => Promise<void>;
}

/** The forks of one extension load. */
export interface ForkRunner {
  readonly run: (start: ForkStart, ctx: ExtensionContext) => Promise<ForkEnd>;
  /** Cancels each open delegation and ends its wait. */
  readonly endAll: () => void;
}

export interface ForkRunnerOptions {
  readonly env?: SubagentChildEnv;
  readonly createRequestId?: () => string;
  /** The tool limits of the session's open run now; none while no run is open. */
  readonly openLimits: () => readonly string[];
  readonly hooks: ForkHooks;
  /** The holder of the launches that the children read; `globalThis` in production. */
  readonly slot?: object;
}

// D-RG6-04: the absolute path of the entry that a waiting fork's child
// loads, two directories up from this module.
const FORK_CHILD_ENTRY = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "fork-child.ts",
);

const LAUNCH_TAKEN =
  "The tool limits of this fork cannot be passed to its child, so the fork failed.";

const WHOLE_AGENT_RULE = "Agent";

const SHUTDOWN: ForkEnd = { kind: "shutdown" };

// Claude Code's texts for a fork whose agent gave no text and for one the
// user stopped.
const COMMAND_COMPLETED = "Command completed";

const INTERRUPTED = "[Request interrupted by user]";

// pi-subagents fails a child whose last reply holds no text with an error
// that starts so; Claude Code reads that end as a completed command.
const NO_OUTPUT_PREFIX = "Subagent produced no output";

const COMPLETED_EMPTY: ForkResult = {
  kind: "result",
  status: "completed",
  text: COMMAND_COMPLETED,
};

// pi-subagents adds a paragraph about the run after an error, which Claude
// Code's text of a failed fork does not have.
function firstParagraph(text: string): string {
  const [first = ""] = text.split(/\n[ \t]*\n/u);
  return first.trim();
}

// The end that pi-subagents' `response` gives a fork.
function forkEndOf(response: DelegationResponse): ForkResult {
  const { status, text } = response;
  const error = response.error ?? "";
  if (status === "cancelled") {
    return { kind: "result", status: "cancelled", text: INTERRUPTED };
  }

  if (status === "completed" && text.trim() !== "") {
    return { kind: "result", status: "completed", text };
  }

  if (status === "completed" || (status === "failed" && error.startsWith(NO_OUTPUT_PREFIX))) {
    return COMPLETED_EMPTY;
  }

  return { kind: "result", status: "failed", text: firstParagraph(error) || status };
}

// D-RG6-04: the rules a fork's child judges as its own: the skill's limits,
// then the open run's, each once, and the whole rule `Agent` after a list
// that is not empty and lacks it.
function launchRules(start: ForkStart, openLimits: () => readonly string[]): readonly string[] {
  const rules = [...new Set([...(start.settings?.limits ?? []), ...openLimits()])];
  return rules.length === 0 || rules.includes(WHOLE_AGENT_RULE)
    ? rules
    : [...rules, WHOLE_AGENT_RULE];
}

// D-RG6-04: the skill's effort replaces the agent's own thinking level, and
// the child loads the entry that judges its tool calls.
function childDefinition(
  definition: ForkAgentDefinition,
  thinking: string | undefined,
): ForkAgentDefinition {
  return {
    ...definition,
    ...(thinking === undefined ? {} : { thinking }),
    subagentOnlyExtensions: [FORK_CHILD_ENTRY],
  };
}

interface OpenWait {
  readonly cancel: () => void;
  readonly controller: AbortController;
}

function aborted(signal: AbortSignal): Promise<undefined> {
  return new Promise((resolve) => {
    signal.addEventListener(
      "abort",
      () => {
        resolve(undefined);
      },
      { once: true },
    );
  });
}

// NFR-2: a hook run that fails leaves the fork's end as it is.
async function runHooks(event: string, hooks: () => Promise<void>): Promise<void> {
  try {
    await hooks();
  } catch (error: unknown) {
    const failure = error instanceof Error ? error.name : typeof error;
    hookDebugLog(`fork ${event} hooks failed (${failure})`, "fork");
  }
}

/** FMRUN-04: the runner of one extension load's forks over Pi's event bus. */
export function createForkRunner(
  events: PiEventBus,
  {
    env = process.env,
    createRequestId = randomUUID,
    openLimits,
    hooks,
    slot = globalThis,
  }: ForkRunnerOptions,
): ForkRunner {
  const open = new Set<OpenWait>();
  let shutdowns = 0;

  // The response, or undefined when the shutdown ends the wait first. The
  // wait is open while SubagentStart runs, so a shutdown then cancels it too.
  const wait = async (
    delegation: Extract<Delegation, { kind: "answered" }>,
    ctx: ExtensionContext,
    child: ForkChild,
  ): Promise<DelegationResponse | undefined> => {
    const entry: OpenWait = { cancel: delegation.cancel, controller: new AbortController() };
    open.add(entry);
    try {
      const shutdown = aborted(entry.controller.signal);
      await runHooks("SubagentStart", () => hooks.started(ctx, child));
      return await Promise.race([delegation.response, shutdown]);
    } finally {
      open.delete(entry);
    }
  };

  const ended = async (
    ctx: ExtensionContext,
    child: ForkChild,
    response: DelegationResponse,
  ): Promise<ForkEnd> => {
    const end = forkEndOf(response);
    if (end.status === "completed") {
      const text = response.status === "completed" ? response.text : "";
      const finalOutput = text.trim() === "" ? "" : text;
      await runHooks("SubagentStop", () =>
        hooks.stopped(ctx, { ...child, finalOutput, runId: response.runId }),
      );
    } else if (end.status === "failed") {
      const error = firstParagraph(response.error ?? "");
      await runHooks("StopFailure", () => hooks.failed(ctx, { ...child, error }));
    }

    return end;
  };

  const waited = async (
    delegation: Extract<Delegation, { kind: "answered" }>,
    ctx: ExtensionContext,
    child: ForkChild,
  ): Promise<ForkEnd> => {
    const response = await wait(delegation, ctx, child);
    return response === undefined ? SHUTDOWN : ended(ctx, child, response);
  };

  // Registers the fork's agent, delegates the task, and waits for its end;
  // the agent is disposed and the delegation closed at every end.
  const delegated = async (
    start: ForkStart,
    ctx: ExtensionContext,
    requestId: string,
    agent: string,
    claudeName: string,
    definition: ForkAgentDefinition,
  ): Promise<ForkEnd> => {
    const registration = registerRuntimeAgent(events, agent, definition);
    if (registration.kind === "no-owner") {
      return { kind: "inline", reason: "not-loaded" };
    }

    if (registration.kind === "refused") {
      return { kind: "result", status: "failed", text: registration.reason };
    }

    let delegation: Delegation = { kind: "unanswered" };
    try {
      delegation = delegate(events, {
        requestId,
        ownerRunId: start.sessionId,
        nodeId: `fork-${requestId}`,
        agent,
        task: start.task,
        cwd: start.cwd,
      });
      return delegation.kind === "answered"
        ? await waited(delegation, ctx, { agentId: requestId, agentType: claudeName })
        : { kind: "inline", reason: "not-loaded" };
    } finally {
      registration.dispose();
      if (delegation.kind === "answered") {
        delegation.close();
      }
    }
  };

  const run = async (start: ForkStart, ctx: ExtensionContext): Promise<ForkEnd> => {
    if (isSubagentChild(env)) {
      return { kind: "inline", reason: "child" };
    }

    if (forkLane(start.fork, start.mode) !== "wait") {
      return { kind: "inline", reason: "pending" };
    }

    const requestId = createRequestId();
    const shutdownsAtStart = shutdowns;
    const { claudeName, definition } = await resolveForkAgent(start.name, start.fork.agent, start);
    // T-06-02: a shutdown can come while the agent file is read, before a
    // delegation is open to cancel.
    if (shutdowns !== shutdownsAtStart) {
      return SHUTDOWN;
    }

    const agent = forkAgentName(claudeName, requestId);
    // T-06-16: two forks never share a launch.
    if (setForkLaunch(agent, { rules: launchRules(start, openLimits) }, slot) === "taken") {
      return { kind: "result", status: "failed", text: LAUNCH_TAKEN };
    }

    try {
      const thinking = forkThinking(start.settings?.effort);
      return await delegated(
        start,
        ctx,
        requestId,
        agent,
        claudeName,
        childDefinition(definition, thinking),
      );
    } finally {
      deleteForkLaunch(agent, slot);
    }
  };

  return {
    run,
    endAll: () => {
      shutdowns += 1;
      for (const entry of [...open]) {
        entry.cancel();
        entry.controller.abort();
      }
    },
  };
}
