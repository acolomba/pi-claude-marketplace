// bridges/hooks/event-adapters.ts
//
// D-60-03: per-Pi-event adapters that convert a folded `HookExecResult`
// (D-60-01) into the Pi-side handler return shape, as Claude Code
// applies a hook decision (D-CF5-11).
//
// Five adapters cover the Bucket-A surface:
//
//   - adaptToolCallResult        -> Pi `tool_call` (PreToolUse).
//     `block` -> `{ block: true, reason }`, the reason reading
//     `PreToolUse:<Tool> hook error: <message>`; `stop` -> a block with
//     `terminate: true`, which ends the turn, and a stop notice to the user
//     (D-PG5-13); a mutation that asks blocks with
//     its reason when Pi has no terminal (`print`, `json`, `rpc`) and asks
//     through `ctx.ui.confirm` in `tui`; an allowed mutation's `updatedInput`
//     replaces the tool's whole input; `noop` returns `undefined`.
//
//   - adaptToolResultResult      -> Pi `tool_result` (PostToolUse +
//     PostToolUseFailure). `block` keeps the tool's output and adds the
//     hook's feedback, `<Event>:<Tool> hook blocking error from command:
//     "<command>": <message>`, without marking the result an error;
//     `mutate.updatedToolOutput` returns rendered `content`, sanitized
//     `details` and optional `structuredContent` as Pi's result value, on a
//     PostToolUse result only: a PostToolUseFailure hook cannot replace the
//     failed result (D-BG-405);
//     `stop` leaves the result intact and aborts the run after showing
//     the reason. `noop` returns `undefined`.
//     CR-01: the mutation surface is whitelisted to
//     `{ content, details, structuredContent }` -- a hook-supplied value cannot rewrite
//     `event.type`, `event.toolName`, or any other field.
//
//   - adaptInputResult           -> Pi `input` (the `PROMPT_CONTEXT_EVENTS`).
//     `block` -> `{ action: "handled" }`; `stop` -> `{ action: "handled" }`,
//     so the prompt stops, and a stop notice to the user (D-PG5-13);
//     `mutate.additionalContext` is buffered in the
//     runtime's prompt-context buffer with its event, and the prompt continues unchanged
//     (`undefined`); the `before_agent_start` handler sends the context as a
//     message after the prompt (D-CF5-13); `noop` returns `undefined`.
//
//   - adaptPreCompactResult      -> Pi `session_before_compact` (PreCompact).
//     A `block` from any hook cancels the compaction (`{ cancel: true }`); a
//     `stop` is debug-logged; every other outcome returns `undefined`.
//
//   - adaptObservationResultForEvent -> Pi `session_start` /
//     `session_shutdown` / `session_compact` (SessionStart / SessionEnd /
//     PostCompact) with per-event narrowing for the SessionStart `additionalContext` bridge. The
//     SessionStart arms send every hook's value at once as a hidden
//     message, as Claude Code writes it into the conversation as soon as the
//     hooks finish; while Pi is idle it goes into the session, which a
//     `/reload` keeps, before the first prompt (HKRL-01). A startup or a new
//     session sends every value. A resumed or forked session already holds
//     the earlier conversation, so its SessionStart sends only the values
//     that conversation does not hold, compared per value, as Claude Code's
//     duplicate removal does; the message carries its values in `details`
//     (HKRL-02). All other
//     observation events keep the silent-drop semantics: there is no
//     downstream Pi surface to thread their payloads through. `block` and
//     `stop` debug-log the dropped reason and return `undefined`. NEVER
//     notify. NEVER throw.
//
// Exhaustiveness gate: each adapter switches on every `result.kind` with no
// default arm (NFR-7). Adding a new `HookExecResult` arm fails `tsc` and
// the `switch-exhaustiveness-check` lint rule at each switch.
//
// Mutation surface: tool_call replaces `event.input` (Record<string,
// unknown>) key by key, tool_result returns the replacement `content` (the
// Pi-side (TextContent | ImageContent)[] array) and safe structured content. The fold in `dispatch.ts` runs every
// hook on one snapshot, so a mutation applies once, after every hook ran.

import { homedir } from "node:os";
import { isDeepStrictEqual } from "node:util";

import { mapPiToClaudeToolName } from "../../domain/components/hook-tool-names.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyHookNotice } from "../../shared/notification-dispatch.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";

import { changesEquivalentTool } from "./equivalent-tool.ts";
import {
  hookBlockingErrorText,
  hookDisplayName,
  hookErrorText,
  hookEventLabel,
  hookStoppedText,
  promptStoppedText,
} from "./hook-labels.ts";
import { fileResultEvent } from "./payloads/tool-event-facts.ts";
import {
  HOOK_CONTEXT_MESSAGE_TYPE,
  sessionStartValues,
  type SessionStartContextDetails,
} from "./session-start-context.ts";
import { isUserKey } from "./terminal-key.ts";
import { decodeAgentToolInput } from "./tool-input-agent.ts";
import { decodeEquivalentToolInput } from "./tool-input-equivalent.ts";
import { type DecodedToolInput, decodeHookToolInput } from "./tool-input.ts";
import { renderFileToolOutput } from "./tool-output-files.ts";
import { renderSearchShellToolOutput } from "./tool-output-search-shell.ts";

import type { BucketAEvent, SessionStartSource } from "../../domain/components/hook-events.ts";
import type { McpToolIdentity } from "../../domain/components/hooks/builtin-mcp-tool-names.ts";
import type {
  AgentMessage,
  ExtensionAPI,
  ExtensionContext,
  InputEvent,
  InputEventResult,
  ToolCallEvent,
  ToolCallEventResult,
  ToolResultEvent,
  ToolResultEventResult,
} from "../../platform/pi-api.ts";
import type { Scope } from "../../shared/types.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { HookToolView } from "./mcp-tool-view.ts";
import type { ClaudeSessionStartEvent } from "./payloads/session-start.ts";
import type { HookToolFacts } from "./payloads/tool-event-facts.ts";
import type { PendingPromptContext, PromptContextEvent, RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

/**
 * What an adapter knows besides the folded result: the hooks runtime, the
 * Pi context and API of the event, the routing entry the folded result is
 * attributed to (`undefined` for a fold of noops), and the source proof of
 * pi-subagents' tool (D-RG4-01). The block texts name the attributed entry as
 * `hookDisplayName` shows it (D-CF5-11).
 */
export interface HookAdapterContext {
  readonly runtime: HooksRuntime;
  readonly ctx: ExtensionContext;
  readonly pi: ExtensionAPI | undefined;
  readonly attributedTo: RoutingEntry | undefined;
  readonly tools: Pick<HookToolView, "agentTool" | "stagedSkillName">;
  /** Pi's original name and the operation the guards checked before a rewrite. */
  readonly tool?: McpToolIdentity | undefined;
  /** D-PO5-04: whether the call can reach another server than the one its tool names. */
  readonly otherServers?: boolean;
  readonly onPermissionWait?: () => void;
}

// The provenance a buffered context carries when the fold attributes it to
// no entry. A fold of mutations always names one, so only a hand-built
// result reaches it.
const UNATTRIBUTED = { scope: "user", marketplace: "", pluginId: "" } as const satisfies {
  readonly scope: Scope;
  readonly marketplace: string;
  readonly pluginId: string;
};

// A prompt context to buffer, with its event and the provenance of the
// entry the fold attributes it to.
function bufferedPromptContext(
  text: string,
  claudeEvent: PromptContextEvent,
  context: HookAdapterContext,
): PendingPromptContext {
  const provenance = context.attributedTo ?? UNATTRIBUTED;
  return {
    context: text,
    scope: provenance.scope,
    marketplace: provenance.marketplace,
    pluginId: provenance.pluginId,
    event: claudeEvent,
  };
}

// A fold without an attributed hook leaves the name empty.
function attributedCommand(context: HookAdapterContext): string {
  return context.attributedTo === undefined
    ? ""
    : hookDisplayName(context.attributedTo.handlerDecl);
}

// ──────────────────────────────────────────────────────────────────────────
// Mutation helper (D-60-02 / D-60-03)
// ──────────────────────────────────────────────────────────────────────────

/**
 * D-CF5-11: an `updatedInput` replaces the tool's whole input, so a key the
 * rewrite omits is gone. The input object keeps its identity, since Pi runs
 * the tool with it.
 *
 * The caller validates the complete rewrite first. Define each own key as a
 * data property so even a prototype-looking key cannot change the target's
 * prototype.
 */
export function replaceToolCallInput(
  event: ToolCallEvent,
  updatedInput: Record<string, unknown>,
): void {
  const target = event.input as Record<string, unknown>;
  for (const key of Object.keys(target)) {
    Reflect.deleteProperty(target, key);
  }

  for (const [key, value] of Object.entries(updatedInput)) {
    Object.defineProperty(target, key, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }
}

function contentBlocks(value: unknown): value is ToolResultEvent["content"] {
  return (
    Array.isArray(value) &&
    value.every((candidate: unknown) => {
      if (typeof candidate !== "object" || candidate === null) {
        return false;
      }

      const block = candidate as Record<string, unknown>;
      return (
        (block.type === "text" && typeof block.text === "string") ||
        (block.type === "image" &&
          typeof block.data === "string" &&
          typeof block.mimeType === "string")
      );
    })
  );
}

function customOutput(value: unknown): ToolResultEventResult | undefined {
  if (Array.isArray(value) && contentBlocks(value)) {
    return { content: value };
  }

  if (value !== null && typeof value === "object" && "content" in value) {
    if (!contentBlocks(value.content)) {
      return undefined;
    }

    return {
      content: value.content,
      ...("structuredContent" in value && value.structuredContent !== undefined
        ? {
            structuredContent: value.structuredContent as Exclude<
              ToolResultEvent["structuredContent"],
              undefined
            >,
          }
        : {}),
    };
  }

  const text = typeof value === "string" ? value : JSON.stringify(value);
  return {
    content: [{ type: "text", text }],
    ...(value !== null && typeof value === "object"
      ? {
          structuredContent: value as Exclude<ToolResultEvent["structuredContent"], undefined>,
        }
      : {}),
  };
}

function routingDetails(event: ToolResultEvent): unknown {
  const details = event.details;
  if (
    event.toolName.startsWith("mcp__") &&
    details !== null &&
    typeof details === "object" &&
    "server" in details &&
    typeof details.server === "string" &&
    "tool" in details &&
    typeof details.tool === "string"
  ) {
    return { server: details.server, tool: details.tool };
  }

  return null;
}

/** Render hook output as data and replace all stale Pi output carriers. */
function toolResultPatch(
  updatedToolOutput: unknown,
  event: ToolResultEvent,
  cwd: string,
): ToolResultEventResult | undefined {
  if (updatedToolOutput === undefined || typeof event.toolName !== "string") {
    return undefined;
  }

  const toolName = event.toolName;
  if (["read", "edit", "write"].includes(toolName)) {
    return renderFileToolOutput(event, updatedToolOutput, cwd);
  }

  if (["find", "grep", "bash", "powershell"].includes(toolName)) {
    return renderSearchShellToolOutput(event, updatedToolOutput, cwd);
  }

  const decoded = customOutput(updatedToolOutput);
  if (decoded?.content === undefined) {
    return undefined;
  }

  if (
    isDeepStrictEqual(decoded.content, event.content) &&
    isDeepStrictEqual(decoded.structuredContent, event.structuredContent)
  ) {
    return undefined;
  }

  return {
    content: decoded.content,
    details: routingDetails(event),
    ...(decoded.structuredContent === undefined
      ? {}
      : { structuredContent: decoded.structuredContent }),
  };
}

// ──────────────────────────────────────────────────────────────────────────
// adaptToolCallResult -- PreToolUse
// ──────────────────────────────────────────────────────────────────────────

// The reason a PreToolUse `continue: false` blocks with when it gives none.
const DEFAULT_STOP_REASON = "Operation stopped by hook";

const OTHER_SERVERS_NOTE =
  "\n\nThis call names no server. It can also reach a tool of another server.";

type MutateResult = Extract<HookExecResult, { kind: "mutate" }>;

/**
 * D-CF5-11: whether the user allows a call a hook asks about. Only a terminal
 * can answer, so in `print`, `json`, and `rpc` the answer is no, and no
 * dialog opens; in `tui` Pi's confirm dialog asks. The answer holds for every
 * server that the call can reach, so the dialog says that there can be others
 * (D-PO5-04).
 */
async function userAllows(
  result: MutateResult,
  event: ToolCallEvent,
  context: HookAdapterContext,
): Promise<boolean> {
  if (context.ctx.mode !== "tui") {
    return false;
  }

  const label = hookEventLabel("PreToolUse", event.toolName);
  const confirm = () =>
    context.ctx.ui.confirm(
      `${label} hook asks to allow this call`,
      `${result.permissionDecisionReason ?? "Allow this tool call?"}${context.otherServers === true ? OTHER_SERVERS_NOTE : ""}`,
      context.ctx.signal ? { signal: context.ctx.signal } : undefined,
    );
  if (!context.onPermissionWait || context.runtime.getRoutingBucket("Notification").length === 0) {
    return confirm();
  }

  // A terminal key restarts Claude Code's six second wait while the dialog is open.
  const notify = context.onPermissionWait;
  let waiting = true;
  const fire = () => {
    waiting = false;
    notify();
  };

  let timer = setTimeout(fire, 6000);
  const remove = context.ctx.ui.onTerminalInput((data) => {
    if (waiting && isUserKey(data)) {
      clearTimeout(timer);
      timer = setTimeout(fire, 6000);
    }

    return undefined;
  });
  try {
    return await confirm();
  } finally {
    clearTimeout(timer);
    remove();
  }
}

// D-CF5-11: an allowed mutation rewrites the input; an `ask` the user does
// not allow blocks with the hook's reason, as Claude Code's print mode shows
// it to the model. An Agent call's rewrite is in Claude Code's form
// (D-RG4-03).
async function adaptToolCallMutation(
  result: MutateResult,
  event: ToolCallEvent & HookToolFacts,
  context: HookAdapterContext,
): Promise<ToolCallEventResult | undefined> {
  if (result.permissionDecision === "defer") {
    // In a terminal the original call goes through the ordinary permission flow.
    if (context.ctx.mode === "tui") {
      return undefined;
    }

    context.runtime.hookStopped = true;
    return { block: true, terminate: true };
  }

  if (result.permissionDecision === "ask" && !(await userAllows(result, event, context))) {
    const reason = result.permissionDecisionReason;
    return reason === undefined ? { block: true } : { block: true, reason };
  }

  if (result.updatedInput !== undefined) {
    const applied = await applyToolRewrite(result.updatedInput, event, context);
    if (!applied && context.attributedTo?.claudeEvent === "PermissionRequest") {
      return {
        block: true,
        reason: "The permission hook allowed only a replacement input that Pi cannot use.",
      };
    }
  }

  return undefined;
}

function decodeToolRewrite(
  event: ToolCallEvent & HookToolFacts,
  updatedInput: unknown,
  piName: string,
  cwd: string,
): DecodedToolInput {
  if (event.hookAgentCall !== undefined) {
    return decodeAgentToolInput(event.input, updatedInput, event.hookAgentCall);
  }

  return event.hookEquivalentCall === undefined
    ? decodeHookToolInput(piName, event.input, updatedInput, cwd, homedir())
    : decodeEquivalentToolInput(event.input, updatedInput, event.hookEquivalentCall);
}

async function applyToolRewrite(
  updatedInput: unknown,
  event: ToolCallEvent & HookToolFacts,
  context: HookAdapterContext,
): Promise<boolean> {
  const tool = context.tool ?? { piName: event.toolName };
  const decoded = decodeToolRewrite(event, updatedInput, tool.piName, context.ctx.cwd);
  if (decoded.kind !== "accepted") {
    notifyIgnoredToolInputRewrite(event, context, decoded.category);
    return false;
  }

  if (decoded.input === event.input) {
    return true;
  }

  if (
    event.hookAgentCall === undefined &&
    (await changesEquivalentTool(tool, decoded.input, context.tools, context.pi, context.ctx.cwd))
  ) {
    notifyIgnoredToolInputRewrite(event, context, "value");
    return false;
  }

  replaceToolCallInput(event, decoded.input);
  return true;
}

// Shows one hook notice from an adapter, a foreground child's in the main
// session (D-FCH-02). With no Pi API there is no run to open, so it shows
// nothing; a notice that fails to show is debug-logged after `failed` and
// never fails the event.
function showAdapterNotice(context: HookAdapterContext, notice: string, failed: string): void {
  if (context.pi === undefined) {
    return;
  }

  try {
    const host = context.runtime.host({ pi: context.pi, ctx: context.ctx });
    const run = openNotificationRun(host.pi, { kind: "hook" });
    notifyHookNotice(host.ctx, run, notice, "info");
  } catch (error: unknown) {
    hookDebugLog(`${failed}: ${errorMessage(error)}`);
  }
}

/** Reports a discarded rewrite without exposing its input values. */
export function notifyIgnoredToolInputRewrite(
  event: ToolCallEvent,
  context: HookAdapterContext,
  category: "shape" | "field" | "value",
): void {
  showAdapterNotice(
    context,
    `PreToolUse:${mapPiToClaudeToolName(event.toolName)} ignored input rewrite (${category})`,
    "adaptToolCall: ignored rewrite notice failed",
  );
}

/**
 * D-60-03: convert a folded `HookExecResult` to the Pi `tool_call` handler
 * return shape (`ToolCallEventResult | undefined`).
 *
 * A block reaches the model as Claude Code sends it (D-CF5-11):
 * `PreToolUse:<Tool> hook error: <reason>`, with an exit-2 stderr reason
 * after the attributed hook's bracketed command. A `continue: false` blocks
 * the call and sets `terminate`, so Pi ends the turn after the batch, and
 * shows the user `PreToolUse:<Tool> hook stopped continuation: <stopReason>`
 * (D-PG5-13).
 */
export async function adaptToolCallResult(
  result: HookExecResult,
  event: ToolCallEvent,
  context: HookAdapterContext,
): Promise<ToolCallEventResult | undefined> {
  const eventName = context.attributedTo?.claudeEvent ?? "PreToolUse";
  switch (result.kind) {
    case "block":
      return {
        block: true,
        ...(result.endsTurn === true ? { terminate: true } : {}),
        reason: hookErrorText(
          hookEventLabel(eventName, event.toolName),
          result.reason,
          attributedCommand(context),
          result.fromStderr === true,
        ),
      };

    case "mutate":
      return adaptToolCallMutation(result, event, context);

    case "stop":
      showAdapterNotice(
        context,
        hookStoppedText(hookEventLabel(eventName, event.toolName), result.stopReason),
        "adaptToolCall: stop notice failed",
      );
      return { block: true, reason: result.stopReason ?? DEFAULT_STOP_REASON, terminate: true };

    case "noop":
      return undefined;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// adaptToolResultResult -- PostToolUse + PostToolUseFailure
// ──────────────────────────────────────────────────────────────────────────

// The tool's output followed by the feedback text of a PostToolUse or
// PostToolUseFailure block (D-CF5-11).
function withFeedback(
  event: ToolResultEvent,
  result: Extract<HookExecResult, { kind: "block" }>,
  context: HookAdapterContext,
): NonNullable<ToolResultEventResult["content"]> {
  const label = hookEventLabel(
    event.isError ? "PostToolUseFailure" : "PostToolUse",
    event.toolName,
  );
  const feedback = {
    type: "text",
    text: hookBlockingErrorText(
      label,
      result.reason,
      attributedCommand(context),
      result.fromStderr === true,
    ),
  } as const;
  return [...event.content, feedback];
}

// D-BG-405: Claude Code's PostToolUseFailure branch reads only
// `additionalContext`, so a failure hook's `updatedToolOutput` leaves the
// failed result as the tool reported it.
function failedResultPatch(
  result: Extract<HookExecResult, { kind: "mutate" }>,
): ToolResultEventResult | undefined {
  if (result.updatedToolOutput !== undefined) {
    hookDebugLog("adaptToolResult: updatedToolOutput ignored on a failed tool result");
  }

  return undefined;
}

/**
 * D-60-03: convert a folded `HookExecResult` to the Pi `tool_result`
 * handler return shape (`ToolResultEventResult | undefined`).
 *
 * `tool_result` exposes a `content` / `details` / `isError` return shape;
 * the bridge's `mutate.updatedToolOutput` path returns the whitelisted
 * patch in that shape and leaves `event` alone. A `block` keeps the tool's output and returns it
 * with the hook's feedback after it, as Claude Code adds a PostToolUse
 * block's feedback after the tool result (D-CF5-11); the result is not
 * marked an error. A mutation on a failed result changes nothing, as Claude
 * Code's PostToolUseFailure branch reads only `additionalContext`, which
 * `dispatch.ts` sends on its own path (D-BG-405).
 */
export function adaptToolResultResult(
  result: HookExecResult,
  event: ToolResultEvent,
  context: HookAdapterContext,
): ToolResultEventResult | undefined {
  switch (result.kind) {
    case "block": {
      // D-CF5-11: the tool already ran, so its output stays and the hook's
      // feedback follows it; the result is not marked an error.
      const feedbackResult: ToolResultEventResult = {
        content: withFeedback(event, result, context),
        isError: event.isError,
      };
      if (event.structuredContent !== undefined) {
        feedbackResult.structuredContent = event.structuredContent;
      }

      return feedbackResult;
    }

    case "mutate":
      return event.isError
        ? failedResultPatch(result)
        : toolResultPatch(result.updatedToolOutput, fileResultEvent(event), context.ctx.cwd);

    case "stop": {
      if (context.runtime.hookStopped || context.ctx.signal?.aborted) {
        return undefined;
      }

      const name = event.isError ? "PostToolUseFailure" : "PostToolUse";
      const notice = hookStoppedText(hookEventLabel(name, event.toolName), result.stopReason);
      showAdapterNotice(context, notice, "adaptToolResult: stop notice failed");
      try {
        context.pi?.sendMessage(
          { customType: HOOK_CONTEXT_MESSAGE_TYPE, content: notice, display: false },
          { triggerTurn: false },
        );
      } catch (error: unknown) {
        hookDebugLog(`adaptToolResult: stop context failed: ${errorMessage(error)}`);
      }

      context.runtime.hookStopped = true;
      context.ctx.abort();
      return undefined;
    }

    case "noop":
      return undefined;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// adaptPreCompactResult -- PreCompact
// ──────────────────────────────────────────────────────────────────────────

/** What the `session_before_compact` handler returns to cancel the compaction. */
export interface CompactionCancel {
  readonly cancel: true;
}

/**
 * D-CF5-18: convert the PreCompact hooks' results to the Pi
 * `session_before_compact` return. A block from any hook (exit 2, a
 * `decision: "block"`, or a failure under `onFailure: "block"`) cancels the
 * compaction, as Claude Code skips a compaction when any PreCompact
 * hook blocks, whatever the other hooks return. So neither
 * SessionStart(`compact`) nor PostCompact runs. Only a compaction that can
 * proceed uses the instructions from the hooks.
 * The results are every hook's own, not the fold, because a fold lets a stop
 * hide a block.
 */
export function adaptPreCompactResult(
  results: readonly HookExecResult[],
): CompactionCancel | undefined {
  for (const result of results) {
    if (result.kind === "stop") {
      hookDebugLog(`adaptPreCompact: stop ignored; reason=${result.stopReason ?? "<none>"}`);
    }
  }

  return results.some((result) => result.kind === "block") ? { cancel: true } : undefined;
}

// ──────────────────────────────────────────────────────────────────────────
// adaptInputResult -- the prompt events
// ──────────────────────────────────────────────────────────────────────────

/**
 * HOOK-05 / D-PG6-20: one `<Event> hook additional context: <values>` text
 * part, the values joined by `\n` in buffer order, as Claude Code
 * words it, labeled with the event of the hooks that gave the values. A
 * value that is empty or only whitespace adds nothing, so no value with text
 * gives no part.
 */
export function hookContextPart(
  claudeEvent: "SessionStart" | "SubagentStart" | "PostModelSwitch" | PromptContextEvent,
  values: readonly string[],
): { readonly type: "text"; readonly text: string } | undefined {
  const texts = values.filter((text) => text.trim().length > 0);
  if (texts.length === 0) {
    return undefined;
  }

  return { type: "text", text: `${claudeEvent} hook additional context: ${texts.join("\n")}` };
}

/** What a hook context message carries besides its text. */
interface HookContextSend {
  readonly details?: SessionStartContextDetails;
  readonly steer?: boolean;
  readonly nextTurn?: boolean;
}

// How Pi delivers a hook context message: steered into the running agent,
// held for the next prompt, or written at once without starting a turn.
function contextDelivery(
  send: HookContextSend,
): { readonly deliverAs: "steer" | "nextTurn" } | { readonly triggerTurn: false } {
  if (send.steer === true) {
    return { deliverAs: "steer" };
  }

  return send.nextTurn === true ? { deliverAs: "nextTurn" } : { triggerTurn: false };
}

/**
 * D-CF5-13 / HKRL-01: send hook context values to the model as one hidden
 * message, with `send.details` when given. `triggerTurn: false` never starts
 * or steers a run: while Pi is idle, Pi writes the message into the session
 * at once, and while a run streams, Pi holds it until the turn ends, so the
 * model reads it on the next model call. HKRL-03: with `send.steer`, a
 * compaction's context whose next model call follows in the same run is
 * steered in (`deliverAs: "steer"`), which Pi's loop reads on that call;
 * while idle, Pi appends a steer at once. HOOKLATESS-D1: with
 * `send.nextTurn`, a late SessionStart context whose run passed the wait is
 * held for the next prompt (`deliverAs: "nextTurn"`), as Claude Code flushes
 * held late rows before the next turn's input. No value with text, or no Pi API,
 * sends nothing. Only a synchronous throw, such as Pi's stale-context error
 * after a session replacement, is debug-logged with `failureLog` and never
 * thrown (NFR-2); Pi reports a rejected asynchronous write itself, through
 * its extension error channel.
 */
function sendHookContextMessage(
  pi: ExtensionAPI | undefined,
  claudeEvent: "SessionStart" | PromptContextEvent,
  values: readonly string[],
  failureLog: string,
  send: HookContextSend = {},
): void {
  const part = hookContextPart(claudeEvent, values);
  if (pi === undefined || part === undefined) {
    return;
  }

  try {
    pi.sendMessage(
      {
        customType: HOOK_CONTEXT_MESSAGE_TYPE,
        content: [part],
        display: false,
        ...(send.details === undefined ? {} : { details: send.details }),
      },
      contextDelivery(send),
    );
  } catch (error: unknown) {
    hookDebugLog(`${failureLog}: ${errorMessage(error)}`);
  }
}

/**
 * D-CF5-13: send the context of a prompt that Pi queued into the running
 * agent as a hidden message. No `before_agent_start` fires for a queued
 * prompt, so a buffered context would wait for a later prompt's turn.
 * `triggerTurn: false` holds the message until the running turn ends, so the
 * model reads it on the next model call. A steer is read on that call, so
 * its context goes out at once; a follow-up's waits for the turn before Pi
 * reads it (`sendDueFollowUpContext`). Pi queues the prompt itself only after
 * its `input` handlers return, so the context comes just before the prompt.
 * No call of Pi puts a message after a queued prompt. `deliverAs` cannot carry
 * it: Pi reads one queued message per model call by default, so the context
 * would get a model call of its own.
 */
function sendQueuedPromptContext(
  pi: ExtensionAPI | undefined,
  claudeEvent: PromptContextEvent,
  text: string,
): void {
  sendHookContextMessage(pi, claudeEvent, [text], "adaptInput: queued prompt context failed");
}

/** The parts of Pi's `turn_end` event that tell what the agent reads next. */
export interface FollowUpTurnEnd {
  readonly message: AgentMessage;
  readonly context: { readonly pendingMessages: readonly AgentMessage[] };
}

/**
 * Whether the agent stops working after `message` and so reads the next
 * follow-up: the turn ended without a tool call, an error, or an abort.
 */
export function endsTheWork(message: AgentMessage): boolean {
  if (message.role !== "assistant") {
    return false;
  }

  return (
    message.stopReason !== "error" &&
    message.stopReason !== "aborted" &&
    !message.content.some((part) => part.type === "toolCall")
  );
}

/** The text of a queued user message, as Pi matches its queues by text. */
export function userMessageText(message: AgentMessage | undefined): string | undefined {
  if (message?.role !== "user") {
    return undefined;
  }

  const { content } = message;
  return typeof content === "string"
    ? content
    : content.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("");
}

/**
 * D-CF5-13: at a turn end, send the context of the follow-up the agent reads
 * next. Pi reads a follow-up only when the agent would otherwise stop, and
 * its next queued message (`context.pendingMessages[0]`) is a steer when one
 * waits, else the next follow-up. So the context goes out when the turn ends
 * the work and that message is a follow-up whose context waits, matched by
 * text as Pi matches its own queues. Pi appends the message at this turn
 * end, before it reads the follow-up.
 */
export function sendDueFollowUpContext(
  turn: FollowUpTurnEnd,
  runtime: HooksRuntime,
  pi: ExtensionAPI | undefined,
): void {
  const next = userMessageText(turn.context.pendingMessages[0]);
  if (next === undefined || !endsTheWork(turn.message)) {
    return;
  }

  const entry = runtime.takeFollowUpContext(next);
  if (entry !== undefined) {
    sendQueuedPromptContext(pi, entry.event, entry.context);
  }
}

// D-CF5-13: where a prompt's context waits. A prompt that starts its own run
// buffers it for `before_agent_start`; a steer sends it at once; a follow-up
// queues it for the turn end before Pi reads the follow-up.
function queuePromptContext(
  text: string,
  claudeEvent: PromptContextEvent,
  event: InputEvent,
  context: HookAdapterContext,
): void {
  switch (event.streamingBehavior) {
    case undefined:
      context.runtime.appendPendingPromptContext(bufferedPromptContext(text, claudeEvent, context));
      return;

    case "steer":
      sendQueuedPromptContext(context.pi, claudeEvent, text);
      return;

    case "followUp":
      context.runtime.queueFollowUpContext({
        ...bufferedPromptContext(text, claudeEvent, context),
        prompt: event.text,
      });
      return;
  }
}

/**
 * D-60-03: convert a folded `HookExecResult` to the Pi `input` handler
 * return shape (`InputEventResult | undefined`).
 *
 * D-CF5-13 / HOOK-05: a hook's `additionalContext` never replaces the
 * prompt. The adapter buffers it with the provenance of the attributed entry
 * and `claudeEvent`, the hook's event, which labels it (D-PG6-20), and lets
 * the prompt continue; the `before_agent_start` handler of the same
 * turn sends it as a message after the prompt. A prompt that Pi queues into
 * the running agent starts no turn of its own, so its context goes out as a
 * message on the model call that reads it (`queuePromptContext`). A block or
 * stop buffers nothing, so a stopped prompt sends no context to any turn.
 */
export function adaptInputResult(
  result: HookExecResult,
  event: InputEvent,
  context: HookAdapterContext,
  claudeEvent: PromptContextEvent,
): InputEventResult | undefined {
  switch (result.kind) {
    case "block":
      return { action: "handled" };

    case "mutate":
      if (result.additionalContext === undefined) {
        return undefined;
      }

      queuePromptContext(result.additionalContext, claudeEvent, event, context);
      return undefined;

    case "stop":
      // D-CF5-11 / D-PG5-13: a prompt hook's `continue: false` stops the
      // prompt and shows the user why.
      showAdapterNotice(
        context,
        promptStoppedText(result.stopReason),
        "adaptInput: stop notice failed",
      );
      return { action: "handled" };

    case "noop":
      return undefined;
  }
}

// ──────────────────────────────────────────────────────────────────────────
// adaptObservationResultForEvent -- SessionStart / SessionEnd / PostCompact
//                                   (per-event narrowing)
// ──────────────────────────────────────────────────────────────────────────

// The first line of the wrapper of a context saved to a file (`context-cap.ts`).
const PERSISTED_OUTPUT_PREFIX = "<persisted-output>";

// The value a held context is compared by. Claude Code's `gTt`
// replaces the path a saved context names, because a saved file's path
// differs per run.
function contextKey(value: string): string {
  return value.startsWith(PERSISTED_OUTPUT_PREFIX)
    ? value.replace(/(saved to: ).*$/mu, "$1<persisted>")
    : value;
}

// The keys of the SessionStart values that `message` holds
// (`sessionStartValues`). The sync check reads no async answer, as Claude
// Code's resume check reads no `async_hook_response`.
function messageKeys(message: AgentMessage): readonly string[] {
  return sessionStartValues(message).map((value) => contextKey(value));
}

// The keys of every SessionStart value the conversation the model sees
// holds. The projection, never the branch: the branch keeps entries that a
// compaction summarized away. A read that throws holds nothing, so every
// value is sent (NFR-2).
function heldContextKeys(ctx: ExtensionContext): ReadonlySet<string> {
  try {
    return new Set(ctx.sessionManager.buildSessionProjection().messages.flatMap(messageKeys));
  } catch (error: unknown) {
    hookDebugLog(`adaptObservation: session start context read failed: ${errorMessage(error)}`);
    return new Set();
  }
}

// HKRL-02: the values of a SessionStart that the session does not hold. A
// startup, a clear, or a compaction sends every value; a resume or a fork
// drops each value the conversation holds, and every value when an older
// message holds their whole join.
function novelSessionStartValues(
  values: readonly string[],
  source: SessionStartSource,
  ctx: ExtensionContext,
): readonly string[] {
  if (source !== "resume" && source !== "fork") {
    return values;
  }

  const held = heldContextKeys(ctx);
  if (held.has(contextKey(values.join("\n")))) {
    return [];
  }

  return values.filter((value) => !held.has(contextKey(value)));
}

// The debug line of a SessionStart context that fails to send, naming the
// plugin the fold is attributed to.
function sessionStartFailureLog(entry: RoutingEntry | undefined): string {
  const plugin = entry === undefined ? "<unattributed>" : `${entry.pluginId}@${entry.marketplace}`;
  return `adaptObservation: session start context failed for ${plugin}`;
}

// HKRL-01 / HKRL-02: send the SessionStart values with text that the
// session does not hold, with those values in `details`. No value with text
// reads nothing.
function sendSessionStartContext(
  start: { readonly event: ClaudeSessionStartEvent; readonly values: readonly string[] },
  context: HookAdapterContext,
): void {
  const values = start.values.filter((value) => value.trim().length > 0);
  if (values.length === 0) {
    return;
  }

  const sent = novelSessionStartValues(values, start.event.source, context.ctx);
  sendHookContextMessage(
    context.pi,
    "SessionStart",
    sent,
    sessionStartFailureLog(context.attributedTo),
    {
      details: { event: "SessionStart", values: sent },
      steer: start.event.nextCallReadsSteer?.() === true,
      nextTurn: start.event.heldForNextPrompt?.() === true,
    },
  );
}

/**
 * Observation-event adapter with per-event narrowing for the SessionStart
 * additionalContext bridge.
 *
 * HKRL-01: Claude Code writes a SessionStart hook's `additionalContext` into
 * the conversation as soon as the hooks finish, before the first prompt, and
 * its `/reload-plugins` leaves the conversation alone. `session_start`
 * returns void, so this adapter sends the hooks' values at once as a hidden
 * message (`sendSessionStartContext`). While Pi is idle, the message goes
 * into the session, which a Pi `/reload` keeps. A startup or a new session
 * sends every value at once. HKRL-02: a resumed or forked session already
 * holds the earlier conversation, so its SessionStart sends only the values
 * that conversation does not hold, compared per value, as Claude Code's
 * duplicate removal does; the message carries its values in `details`.
 *
 * Per-event semantics:
 *
 *   - SessionStart:
 *       `sessionStart.values`, one per hook in routing order, on any arm ->
 *       one hidden message, sent at once. Dispatch passes every hook's
 *       value, so one hook that blocks or stops does not take the context
 *       of the others away, as in Claude Code (D-CF5-09).
 *       block / stop -> also debug-logged; no Pi return slot exists
 *
 *   - SessionEnd / PostCompact:
 *       all arms silently drop the additionalContext (and other mutate
 *       fields). No downstream drain point exists for these events under
 *       Pi's lifecycle: SessionEnd has no future turn; PostCompact
 *       interacts with the compaction summary, not the session prompt.
 *       Deferred per D-60-03. `block` / `stop` are still debug-logged for
 *       observability. PreCompact has an adapter of its own
 *       (`adaptPreCompactResult`).
 *
 * The adapter NEVER notifies and NEVER throws. A new `HookExecResult` arm
 * is a compile-time failure at this switch (NFR-7).
 */
export function adaptObservationResultForEvent(
  result: HookExecResult,
  claudeEvent: Extract<BucketAEvent, "SessionStart" | "SessionEnd" | "PostCompact">,
  context: HookAdapterContext,
  sessionStart?: { readonly event: ClaudeSessionStartEvent; readonly values: readonly string[] },
): undefined {
  if (claudeEvent === "SessionStart" && sessionStart !== undefined) {
    sendSessionStartContext(sessionStart, context);
  }

  switch (result.kind) {
    case "block":
      hookDebugLog(
        `adaptObservation: block ignored (no Pi return slot); event=${claudeEvent} reason=${result.reason ?? "<none>"}`,
      );
      return undefined;

    case "stop":
      hookDebugLog(
        `adaptObservation: stop ignored (no Pi return slot); event=${claudeEvent} reason=${result.stopReason ?? "<none>"}`,
      );
      return undefined;

    // SessionEnd / PostCompact: no logical drain point for
    // additionalContext. Other mutate fields (updatedInput,
    // updatedToolOutput, permissionDecision) are not meaningful for
    // observation events either; the adapter silently drops them.
    case "mutate":
    case "noop":
      return undefined;
  }
}
