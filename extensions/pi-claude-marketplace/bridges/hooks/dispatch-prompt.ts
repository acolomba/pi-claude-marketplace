import { classifyHandler } from "../../domain/components/hooks/handler-types.ts";
import {
  readHookVerdict,
  verdictOf,
  type HookVerdict,
} from "../../domain/components/hooks/hook-verdict.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";

import { withHookDeadline } from "./abort.ts";
import { selectPromptModel } from "./hook-model.ts";
import { buildPayload } from "./hook-payload.ts";
import { buildPromptRequest } from "./prompt-request.ts";
import { serializeWithTruncation } from "./spawn-helpers.ts";
import { resolveTimeoutSeconds } from "./timeout.ts";
import { buildTranslationContext, childHookIdentityOf } from "./translation-context.ts";

import type {
  PiSimpleRequest,
  PiSimpleResult,
  ExtensionAPI,
  ExtensionContext,
} from "../../platform/pi-api.ts";
import type { HookExecResult, PromptFailureCause } from "./exec-result.ts";
import type { HookInvocation } from "./http-exec.ts";
import type { ChildIdentity, HooksRuntime } from "./runtime.ts";

function hookLabel(entry: HookInvocation): string {
  const plugin = /^[a-zA-Z0-9._-]{1,128}$/.test(entry.pluginId) ? entry.pluginId : "plugin";
  return `${plugin}/${entry.claudeEvent}`;
}

function recordUsage(
  pi: ExtensionAPI,
  entry: HookInvocation,
  model: PiSimpleRequest[0],
  response: Partial<PiSimpleResult>,
): void {
  if (!response.usage) {
    return;
  }

  const label = hookLabel(entry);
  try {
    pi.appendUsage({
      kind: "claude_hook",
      provider: response.provider?.trim() ? response.provider : model.provider,
      model: response.model?.trim() ? response.model : model.id,
      usage: response.usage,
      note: `prompt hook ${label}`,
    });
  } catch {
    hookDebugLog(`prompt: ${label} could not record usage`);
  }
}

function failure(entry: HookInvocation, cause: PromptFailureCause): HookExecResult {
  hookDebugLog(`prompt: ${hookLabel(entry)} ${cause}`);
  return { kind: "noop", failure: { kind: "prompt", cause } };
}

/** The dispatch queue reports the same safe failures as a running hook. */
export { failure as promptFailure };

function decide(entry: HookInvocation, verdict: HookVerdict): HookExecResult {
  if (verdict.kind === "no-verdict") {
    return failure(entry, verdict.cause);
  }

  if (verdict.ok || entry.claudeEvent === "PermissionRequest") {
    return { kind: "noop", succeeded: true };
  }

  const reason = verdict.reason ?? "The hook gave no reason.";
  if (
    (entry.claudeEvent === "Stop" || entry.claudeEvent === "SubagentStop") &&
    verdict.impossible
  ) {
    return {
      kind: "stop",
      stopReason: "The prompt hook condition is impossible.",
      succeeded: true,
    };
  }

  if (
    entry.claudeEvent === "UserPromptSubmit" ||
    entry.claudeEvent === "UserPromptExpansion" ||
    (entry.claudeEvent === "PostToolUse" && entry.handlerDecl.continueOnBlock !== true)
  ) {
    return { kind: "stop", stopReason: reason };
  }

  return {
    kind: "block",
    reason,
    fromStderr: true,
    ...(entry.claudeEvent === "PreToolUse" && entry.handlerDecl.continueOnBlock !== true
      ? { endsTurn: true }
      : {}),
  };
}

function readReply(entry: HookInvocation, response: PiSimpleResult): HookExecResult {
  if (response.stopReason === "aborted") {
    return failure(entry, "aborted");
  }

  if (response.stopReason === "error") {
    return failure(entry, "provider-error");
  }

  if (
    response.stopReason !== "stop" ||
    response.content.some((block) => block.type === "toolCall")
  ) {
    return failure(entry, "incomplete-text");
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  if (!text.trim()) {
    return failure(entry, "missing-text");
  }

  const parsed = readHookVerdict(text);
  return decide(entry, parsed.kind === "parsed" ? verdictOf(parsed.value) : parsed);
}

function actingChild(identity: ChildIdentity, sessionId: string, event: unknown): boolean {
  return (
    identity.kind === "known" &&
    identity.childId === sessionId &&
    typeof event === "object" &&
    event !== null &&
    "agent_id" in event &&
    event.agent_id === sessionId &&
    "agent_type" in event &&
    event.agent_type === identity.agentType
  );
}

function historyFor(
  entry: HookInvocation,
  identity: ChildIdentity,
  sessionId: string,
  event: unknown,
): { kind: "ready"; history?: NonNullable<HookInvocation["promptHistory"]> } | HookExecResult {
  if (entry.claudeEvent !== "Stop" && entry.claudeEvent !== "SubagentStop") {
    return { kind: "ready" };
  }

  const active =
    entry.claudeEvent === "Stop"
      ? identity.kind === "main"
      : actingChild(identity, sessionId, event);
  if (!active) {
    return { kind: "noop" };
  }

  return entry.promptHistory?.length
    ? { kind: "ready", history: entry.promptHistory }
    : failure(entry, "unavailable-input");
}

/** D-RG12-01: run one matched prompt under its session and caller deadline. */
export async function dispatchPromptHook(
  entry: HookInvocation,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  runtime: HooksRuntime,
  now: () => number = Date.now,
): Promise<HookExecResult> {
  const { prompt, type } = entry.handlerDecl;
  let caller: AbortSignal | undefined;
  let sessionId: string;
  try {
    caller = ctx.signal;
    sessionId = ctx.sessionManager.getSessionId();
  } catch {
    return { kind: "noop" };
  }

  const generation = runtime.currentGeneration();
  function ownsSession(): boolean {
    try {
      return (
        generation === runtime.currentGeneration() &&
        sessionId === ctx.sessionManager.getSessionId() &&
        (entry.scope === "user" || (runtime.isProjectTrusted(ctx.cwd) && ctx.isProjectTrusted()))
      );
    } catch {
      return false;
    }
  }

  function stale(): boolean {
    return caller?.aborted === true || !ownsSession();
  }

  if (
    !pi ||
    type !== "prompt" ||
    typeof prompt !== "string" ||
    classifyHandler(entry.claudeEvent, type) === "type-mismatch" ||
    stale()
  ) {
    return { kind: "noop" };
  }

  let cause: PromptFailureCause = "unavailable-input";
  try {
    const identity = runtime.childIdentityFor(sessionId);
    const preview = historyFor(entry, identity, sessionId, event);
    if (preview.kind !== "ready") {
      return preview;
    }

    if (!prompt.trim()) {
      return failure(entry, "unavailable-input");
    }

    const { history } = preview;
    cause = "unavailable-model";
    const model = selectPromptModel(entry.handlerDecl.model, ctx);
    if (!model) {
      return failure(entry, cause);
    }

    cause = "unavailable-input";
    const maxTokens = model.maxTokens > 0 ? Math.min(4096, model.maxTokens) : 4096;
    const context = buildTranslationContext(ctx, childHookIdentityOf(identity), entry.sessionInput);
    const request = buildPromptRequest(
      prompt,
      serializeWithTruncation(buildPayload(entry.claudeEvent, event, context)),
      now(),
      history && { history, contextWindow: model.contextWindow, maxTokens },
    );
    const seconds = resolveTimeoutSeconds({
      raw: entry.handlerDecl.timeout,
      event: entry.claudeEvent,
      pluginId: entry.pluginId,
      lane: "blocking",
      handlerType: "prompt",
    });
    if (stale()) {
      return { kind: "noop" };
    }

    cause = "provider-error";
    const result = await withHookDeadline(seconds, caller, async (signal) => {
      const pending = ctx.modelRegistry
        .streamSimple(model, request, {
          signal,
          timeoutMs: Math.min(2 ** 31 - 1, Math.ceil(seconds * 1000)),
          maxRetries: 10,
          maxTokens,
          toolChoice: "none",
        })
        .result();
      entry.trackPrompt?.(pending);
      const response = await pending;
      // A cancelled stream can still report a charge after the deadline wins.
      if (ownsSession()) {
        recordUsage(pi, entry, model, response);
      }

      return response;
    });
    if (result === "cancelled" || stale()) {
      return { kind: "noop" };
    }

    return result === "timeout" ? failure(entry, "timeout") : readReply(entry, result);
  } catch {
    return stale() ? { kind: "noop" } : failure(entry, cause);
  }
}
