import { randomUUID } from "node:crypto";

import { hookOutputForm, mcpAnswerText } from "../../domain/components/hooks/mcp-tool-answer.ts";
import {
  MCP_INPUT_TOO_DEEP,
  mcpCutAnswerRefusal,
  mcpFailureText,
  mcpStrictText,
  type McpFailureCause,
} from "../../domain/components/hooks/mcp-tool-failure.ts";
import {
  fillMcpToolInput,
  isMcpInputTooDeep,
} from "../../domain/components/hooks/mcp-tool-input.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { callMcpTool, type McpToolAnswer } from "../../platform/mcp-tool-call.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { openNotificationSnapshot } from "../../shared/notification-run.ts";
import { redactShownText } from "../../shared/redact-absolute-paths.ts";

import { withHookDeadline } from "./abort.ts";
import { capHookContext, type HookContextSource } from "./context-cap.ts";
import { endedResult, requestFailure } from "./ended-result.ts";
import { hookDisplayName } from "./hook-labels.ts";
import { saveHookOutput } from "./hook-output-files.ts";
import { buildPayload } from "./hook-payload.ts";
import { blocksOnFailure, isBrokenJson } from "./on-failure.ts";
import { resolveTimeoutSeconds } from "./timeout.ts";
import { buildTranslationContext, childHookIdentityOf } from "./translation-context.ts";
import { parseHookStdout } from "./wire-protocol.ts";

import type { BucketAEvent } from "../../domain/components/hook-events.ts";
import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { HookExitFacts } from "./on-failure.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

// A hook and the server and the tool that it declares.
interface McpToolHook {
  readonly entry: RoutingEntry;
  readonly server: string;
  readonly tool: string;
}

// The code is the one trace of a failure that nothing else shows (D-RG14-03).
function logCode({ entry }: McpToolHook, code: string): void {
  hookDebugLog(`mcp: ${entry.claudeEvent} ${hookDisplayName(entry.handlerDecl)}: ${code}`);
}

// The facts of a hook that got no usable answer. `cause` stands for the stderr
// of a command hook.
function failedFacts(cause: string, timedOut: boolean): HookExitFacts {
  return { startFailed: true, timedOut, exitCode: null, stdout: "", stderr: cause };
}

function failed(hook: McpToolHook, cause: McpFailureCause, code: string): HookExecResult {
  logCode(hook, code);
  const error = redactShownText(mcpFailureText(cause, hook.server, hook.tool));
  const { tail, detail } = mcpStrictText(cause, hook.server);
  const facts: HookExitFacts = {
    ...failedFacts(error, cause === "timeout"),
    strict: { tail, detail: redactShownText(detail) },
  };
  return requestFailure(hook.entry, facts, { kind: "noop", failure: { kind: "mcp", error } });
}

// D-RG14-03 / D-RG14-05: the events on which a hook refuses when it cannot make
// its call, and a strict hook when its answer is no hook output.
const GATES: ReadonlySet<BucketAEvent> = new Set<BucketAEvent>([
  "PreToolUse",
  "UserPromptSubmit",
  "UserPromptExpansion",
]);

// D-RG14-05: `onFailure` has no say here. Off the gates, only the notice after
// `/compact` shows that the hook did not run.
function tooDeep(hook: McpToolHook): HookExecResult {
  logCode(hook, "too_deep");
  const { claudeEvent, origin, pluginId, marketplace } = hook.entry;
  const plugin = redactShownText(`${pluginId}@${marketplace}`);
  const owner = origin.kind === "plugin" ? `\nThis hook comes from the ${plugin} plugin.` : "";
  const answer: HookExecResult = GATES.has(claudeEvent)
    ? {
        kind: "block",
        reason: `Blocked, and retrying will not help. ${MCP_INPUT_TOO_DEEP}${owner}`,
        suppressOriginalPrompt: true,
      }
    : { kind: "noop" };
  return endedResult(hook.entry, failedFacts(MCP_INPUT_TOO_DEEP, false), answer, undefined);
}

// D-RG14-05: the cut text could hold a denial, so `onFailure` has no say on
// `PreToolUse`.
function withoutText(hook: McpToolHook): HookExecResult {
  if (hook.entry.claudeEvent !== "PreToolUse") {
    return failed(hook, "no-text", "no_text");
  }

  logCode(hook, "no_text");
  const cause = redactShownText(mcpFailureText("no-text", hook.server, hook.tool));
  const refusal: HookExecResult = { kind: "block", reason: mcpCutAnswerRefusal(cause) };
  return endedResult(hook.entry, failedFacts(cause, false), refusal, undefined);
}

// The owner of a call, read before the first wait. Pi invalidates a context at
// a reload, so a read of it can throw. The call of a foreground child goes to
// the main session's adapter, and the child still owns the call (D-FCH-02).
function captureOwner(
  entry: RoutingEntry,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  runtime: HooksRuntime,
) {
  const { cwd, signal } = ctx;
  const session = ctx.sessionManager.getSessionId();
  const generation = runtime.currentGeneration();
  return {
    bus: runtime.host({ pi, ctx }).pi.events,
    /**
     * Read when a call got no answer, so a hook that got one probes nothing.
     * It asks for the host again, because the main session can close meanwhile.
     */
    adapterLoaded: (): boolean =>
      openNotificationSnapshot(runtime.host({ pi, ctx }).pi).softDeps.mcpImplementation ===
      "adapter",
    session,
    projectFolder: runtime.projectFolder(cwd),
    signal,
    current(): boolean {
      try {
        return (
          signal?.aborted !== true &&
          generation === runtime.currentGeneration() &&
          session === ctx.sessionManager.getSessionId() &&
          (entry.scope === "user" || (runtime.isProjectTrusted(cwd) && ctx.isProjectTrusted()))
        );
      } catch {
        return false;
      }
    },
  };
}

async function decisionOf(
  hook: McpToolHook,
  projectFolder: string,
  answer: Extract<McpToolAnswer, { kind: "result" }>,
): Promise<HookExecResult> {
  const { entry } = hook;
  const stdout = mcpAnswerText(answer);
  if (stdout === undefined) {
    return withoutText(hook);
  }

  // The reader's debug line would quote broken JSON.
  if (isBrokenJson(stdout)) {
    return failed(hook, "invalid-json", "invalid_json");
  }

  if (blocksOnFailure(entry.handlerDecl)) {
    const form = hookOutputForm(stdout, entry.claudeEvent);

    if (form === "none" && GATES.has(entry.claudeEvent)) {
      return failed(hook, "no-output", "no_output");
    }
  }

  const parsed = parseHookStdout(0, stdout, "", entry.claudeEvent);
  if (parsed.kind === "noop" && parsed.failure !== undefined) {
    return failed(hook, "invalid-json", "invalid_output");
  }

  const facts = { startFailed: false, timedOut: false, exitCode: 0, stdout, stderr: "" };
  const context = parsed.additionalContext;
  if (context === undefined) {
    return endedResult(entry, facts, parsed, undefined);
  }

  const source: HookContextSource = context === stdout.trim() ? "stdout" : "additionalContext";
  const additionalContext = await capHookContext(context, source, async (whole) => {
    try {
      const loc = locationsFor(entry.scope, projectFolder);
      return await saveHookOutput(loc, randomUUID(), source, whole);
    } catch {
      throw new Error("Cannot save MCP tool hook output");
    }
  });
  return endedResult(entry, facts, { ...parsed, additionalContext }, undefined);
}

async function askServer(
  hook: McpToolHook,
  owner: ReturnType<typeof captureOwner>,
  key: string,
  args: unknown,
): Promise<HookExecResult> {
  const { entry, tool } = hook;
  const seconds = resolveTimeoutSeconds({
    raw: entry.handlerDecl.timeout,
    event: entry.claudeEvent,
    pluginId: entry.pluginId,
    lane: "blocking",
    handlerType: "mcp_tool",
  });
  const answer = await withHookDeadline(seconds, owner.signal, () =>
    callMcpTool(owner.bus, { server: key, tool, args }),
  );
  if (answer === "cancelled" || !owner.current()) {
    return { kind: "noop" };
  }

  if (answer === "timeout") {
    return failed(hook, "timeout", "timeout");
  }

  switch (answer.kind) {
    case "failed":
      return failed(hook, answer.cause, answer.code);
    case "unanswered":
      // D-RG17-13: a loaded adapter that does not answer is a failed call.
      if (owner.adapterLoaded()) {
        return failed(hook, "call-failed", "unanswered");
      }

      // D-RG14-04: with no adapter the hook is skipped, whatever `onFailure` says.
      logCode(hook, "unanswered");
      return { kind: "noop" };
    case "result":
      return decisionOf(hook, owner.projectFolder, answer);
  }
}

/**
 * D-RG14-01: calls the tool that an MCP tool hook names through
 * pi-mcp-adapter and reads the answer as a command hook's output. What a call
 * sent cannot be taken back, so every check stands before it. The session, the
 * generation and the trust are checked again before an answer counts.
 *
 * D-RG14-03: a call that failed, or that could not be made, ends as a failure
 * with a fixed cause. Only a missing adapter skips the hook.
 */
export async function dispatchMcpToolHook(
  entry: RoutingEntry,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  runtime: HooksRuntime,
): Promise<HookExecResult> {
  const { server, tool, input } = entry.handlerDecl;
  if (!pi || typeof server !== "string" || typeof tool !== "string") {
    return { kind: "noop" };
  }

  let owner: ReturnType<typeof captureOwner>;
  try {
    owner = captureOwner(entry, ctx, pi, runtime);
  } catch {
    return { kind: "noop" };
  }

  if (!owner.current()) {
    return { kind: "noop" };
  }

  const hook = { entry, server, tool };
  if (isMcpInputTooDeep(input)) {
    return tooDeep(hook);
  }

  const key = runtime.mcpServerKeyFor(server);
  if (key === undefined) {
    return failed(hook, "not-connected", "unknown_server");
  }

  let args: unknown;
  try {
    const identity = childHookIdentityOf(runtime.childIdentityFor(owner.session));
    const payload = buildPayload(
      entry.claudeEvent,
      event,
      buildTranslationContext(ctx, identity, entry.sessionInput),
    );
    args = fillMcpToolInput(input ?? {}, payload);
  } catch {
    return failed(hook, "call-failed", "no_payload");
  }

  let decision: HookExecResult;
  try {
    decision = await askServer(hook, owner, key, args);
  } catch {
    // The answer is an object of another extension, so a read of it can throw.
    decision = failed(hook, "call-failed", "unexpected_error");
  }

  return owner.current() ? decision : { kind: "noop" };
}
