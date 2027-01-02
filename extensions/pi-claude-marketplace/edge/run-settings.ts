import { mapPiToClaudeToolName } from "../domain/components/hook-tool-names.ts";
import { hookDebugLog } from "../shared/debug-log.ts";

import type { RunRecord } from "../orchestrators/run-settings/run-record.ts";
import type { ToolLimitJudge } from "../orchestrators/run-settings/tool-limits.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  InputEventResult,
  MessageStartEvent,
  PiModel,
  ToolCallEvent,
  ToolCallEventResult,
} from "../platform/pi-api.ts";

type UserMessage = Extract<MessageStartEvent["message"], { readonly role: "user" }>;

/**
 * The text of a user message as Pi matches a queued message: the string
 * content, or the text parts joined with no separator.
 */
function messageText(content: UserMessage["content"]): string {
  return typeof content === "string"
    ? content
    : content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
}

const CONTINUE: InputEventResult = { action: "continue" };

/** The debug line of a handler whose record threw: the event and the error class only. */
function logFailure(event: string, err: unknown): void {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`${event} failed: ${kind}`, "run-settings");
}

/**
 * D-RG7-04 / T-07-07: the model of Pi's registry that `ref` names, while Pi
 * holds a key for it, so a session start heals only to a model that can run.
 */
function keyedModel(
  ctx: Pick<ExtensionContext, "modelRegistry">,
  ref: { readonly provider: string; readonly id: string },
): PiModel | undefined {
  const model = ctx.modelRegistry.find(ref.provider, ref.id);
  return model !== undefined && ctx.modelRegistry.hasConfiguredAuth(model) ? model : undefined;
}

/** The debug line of a judge that threw: the tool name and the error class only. */
function logJudgeFailure(toolName: string, err: unknown): void {
  const kind = err instanceof Error ? err.name : typeof err;
  hookDebugLog(`tool_call of ${toolName} failed: ${kind}`, "run-settings");
}

/**
 * FMRUN-02 / D-RG5-03: a `tool_call` handler that `decide` decides while
 * `rulesOf` gives limits or the load inherited some (D-RG5-07). With neither
 * it returns at once and reads nothing else of the judge, so a background
 * child with inherited rules judges every call, though it has no open record.
 * A judge that throws refuses the call while a limit is open (NFR-2). The
 * main session's handlers read the open record's limits, and a waiting fork's
 * child reads its launch (D-RG6-04).
 */
export function judgedToolCall(
  rulesOf: () => readonly string[],
  judge: Pick<ToolLimitJudge, "inheritsLimits">,
  decide: (
    event: ToolCallEvent,
    ctx: ExtensionContext,
    rules: readonly string[],
  ) => Promise<ToolCallEventResult | undefined>,
): (event: ToolCallEvent, ctx: ExtensionContext) => Promise<ToolCallEventResult | undefined> {
  return async (event, ctx) => {
    const rules = rulesOf();
    if (rules.length === 0 && !judge.inheritsLimits()) {
      return undefined;
    }

    try {
      return await decide(event, ctx, rules);
    } catch (err) {
      logJudgeFailure(event.toolName, err);
      return {
        block: true,
        reason: `Permission to use ${mapPiToClaudeToolName(event.toolName)} has been denied.`,
      };
    }
  };
}

/**
 * D-RG5-02 / FMRUN-03: a session that starts heals the level that a run of a
 * killed Pi left, before any other handler of the start reads it. FMRUN-05 /
 * D-RG7-04: it heals the model before the level, and Pi awaits its
 * `session_start` handlers while it binds the session, so the model is back
 * before the first prompt. An idle input drops the pending starts of an
 * earlier prompt before the skill and command handlers keep this prompt's
 * start. Register this before the hooks bridge, so its SessionStart hooks
 * read the healed level. Registering reads nothing from Pi, and no throw or
 * rejection leaves a handler (NFR-2).
 *
 * FMRUN-02 / D-RG5-03: a call that an MCP limit of the open record names is
 * refused before the hooks bridge's PreToolUse handler, so no PreToolUse hook
 * runs for it, as in Claude Code. D-RG5-07: so is a call that a background
 * child's inherited rule without a specifier names, and every call of a child
 * that cannot read what it inherited.
 */
export function registerRunSettingsEarly(
  pi: ExtensionAPI,
  record: RunRecord,
  judge: ToolLimitJudge,
): void {
  pi.on("session_start", async (_event, ctx) => {
    try {
      await record.sessionStarted(ctx.sessionManager.getBranch(), ctx.model, (ref) =>
        keyedModel(ctx, ref),
      );
    } catch (err) {
      logFailure("session_start", err);
    }
  });

  pi.on("input", (event, ctx) => {
    // Pi runs this handler before it rejects a prompt that a running agent
    // cannot queue, so a busy session also keeps the pending starts.
    record.inputArrived(event.streamingBehavior !== undefined || !ctx.isIdle());
    return CONTINUE;
  });

  pi.on(
    "tool_call",
    judgedToolCall(() => record.limits(), judge, judge.early),
  );
}

/**
 * FMRUN-01 / FMRUN-03: a user message that a typed skill or command became
 * opens the run record, before Pi's first model call of the run reads the
 * level, and the end of the run closes it (D-RG5-01). The start of a run
 * closes a record that a failed run left open, and a model switch updates the
 * level the record set (D-RG5-02). Register this after the hooks bridge, so a
 * StopFailure hook still reads the run's level. No throw or rejection leaves a
 * handler (NFR-2).
 *
 * FMRUN-05 / D-RG7-04: the handlers await the record, so the model of a typed
 * start is the session's before Pi's first model call of the run, and the
 * model is back before Pi reports the run settled. `agent_settled` passes the
 * session's model, which Pi's API reads only from the context.
 *
 * FMRUN-02 / D-RG5-03: a tool call that the open record's limits name is
 * refused after the hooks bridge's PreToolUse handler, so `judge` reads the
 * input that the hooks left. The handler is a registration of its own, so a
 * stale bridge generation, an empty hook bucket, and a mode without
 * notifications still judge, and a judge that throws refuses the call while a
 * limit is open.
 */
export function registerRunSettings(
  pi: ExtensionAPI,
  record: RunRecord,
  judge: ToolLimitJudge,
): void {
  pi.on("message_start", async (event, ctx) => {
    if (event.message.role !== "user") {
      return;
    }

    try {
      await record.messageStarted(messageText(event.message.content), ctx.model);
    } catch (err) {
      logFailure("message_start", err);
    }
  });

  pi.on("agent_settled", async (_event, ctx) => {
    try {
      await record.settle(ctx.model);
    } catch (err) {
      logFailure("agent_settled", err);
    }
  });

  pi.on("before_agent_start", async (event, ctx) => {
    try {
      await record.runStarting(event.messageType === "user" ? event.prompt : undefined, ctx.model);
    } catch (err) {
      logFailure(event.type, err);
    }
  });

  pi.on("model_select", (event, ctx) => {
    try {
      // Pi still delivers the original selection after a PreModelSwitch
      // hook reverses it. A denied pick must not outlive a skill's run.
      const live = ctx.model;
      if (live?.provider === event.model.provider && live.id === event.model.id) {
        record.modelSelected(event.model);
      }
    } catch (err) {
      logFailure(event.type, err);
    }
  });

  pi.on(
    "tool_call",
    judgedToolCall(
      () => record.limits(),
      judge,
      (event, ctx, rules) => judge.late(event, ctx, rules, record.agentLimitLost()),
    ),
  );
}
