// bridges/hooks/hook-payload.ts -- the one hook payload builder (HTYP-01).
//
// `buildPayload(claudeEvent, event, transCtx)` builds the stdin payload of a
// hook for every dispatchable event (PAYL-01 / D-60-04). Every lane that sends
// a hook its event payload calls it, so all lanes build the same payload for
// the same event.
//
// The module imports no `node:child_process` and no dispatch module, so it
// stays a leaf of the bridges-hooks zone. It is intentionally NOT re-exported
// through `bridges/hooks/index.ts`.

import { hookDebugLog } from "../../shared/debug-log.ts";

import { backgroundAgentId } from "./background-agent.ts";
import { TOOL_CONTEXT } from "./hook-session.ts";
import { translateFileChanged } from "./payloads/file-changed.ts";
import { translateInstructionsLoaded } from "./payloads/instructions-loaded.ts";
import { translateInterrupt } from "./payloads/interrupt.ts";
import { translateNotification } from "./payloads/notification.ts";
import { translatePermissionRequest } from "./payloads/permission-request.ts";
import { translatePostCompact } from "./payloads/post-compact.ts";
import { translatePostModelSwitch } from "./payloads/post-model-switch.ts";
import { translatePostToolBatch } from "./payloads/post-tool-batch.ts";
import { translatePostToolUseFailure } from "./payloads/post-tool-use-failure.ts";
import { translatePostToolUse } from "./payloads/post-tool-use.ts";
import { translatePreCompact } from "./payloads/pre-compact.ts";
import { translatePreModelSwitch } from "./payloads/pre-model-switch.ts";
import { translatePreSkillShellCommand } from "./payloads/pre-skill-shell-command.ts";
import { translatePreToolUse } from "./payloads/pre-tool-use.ts";
import { translateSessionEnd } from "./payloads/session-end.ts";
import { translateSessionStart } from "./payloads/session-start.ts";
import { translateStopFailure } from "./payloads/stop-failure.ts";
import { translateStop } from "./payloads/stop.ts";
import { translateSubagentStart } from "./payloads/subagent-start.ts";
import { translateSubagentStop } from "./payloads/subagent-stop.ts";
import { translateUserPromptExpansion } from "./payloads/user-prompt-expansion.ts";
import { translateUserPromptSubmit } from "./payloads/user-prompt-submit.ts";
import { translateWorktreeCreate } from "./payloads/worktree-create.ts";

import type { DispatchableEvent } from "../../domain/components/hook-events.ts";
import type { TranslationContext } from "./translation-context.ts";

/**
 * Key the per-event translators by `DispatchableEvent` (the subset of
 * `BucketAEvent` whose translators are wired; D-87-04). The builder casts the
 * runtime `event: unknown` to the per-translator argument shape at the call
 * site; each translator's typed signature is preserved at compile time,
 * narrowed by the `claudeEvent` discriminator. `Stop` / `StopFailure` receive
 * the synthetic event the settle handler assembles rather than a raw Pi
 * event. A hook declaring `async` or `asyncRewake` reaches the async-rewake
 * lane from any event, the settle events included (D-BG-206).
 */
const TRANSLATORS: Record<DispatchableEvent, (event: never, ctx: TranslationContext) => object> = {
  SessionStart: translateSessionStart,
  UserPromptSubmit: translateUserPromptSubmit,
  PreToolUse: translatePreToolUse,
  PostToolUse: translatePostToolUse,
  PostToolUseFailure: translatePostToolUseFailure,
  PreCompact: translatePreCompact,
  PostCompact: translatePostCompact,
  SessionEnd: translateSessionEnd,
  Stop: translateStop,
  StopFailure: translateStopFailure,
  UserPromptExpansion: translateUserPromptExpansion,
  PreModelSwitch: translatePreModelSwitch,
  PostModelSwitch: translatePostModelSwitch,
  WorktreeCreate: translateWorktreeCreate,
  SubagentStart: translateSubagentStart,
  SubagentStop: translateSubagentStop,
  PostToolBatch: translatePostToolBatch,
  Interrupt: translateInterrupt,
  PermissionRequest: translatePermissionRequest,
  Notification: translateNotification,
  FileChanged: translateFileChanged,
  InstructionsLoaded: translateInstructionsLoaded,
  PreSkillShellCommand: translatePreSkillShellCommand,
};

/**
 * Per-event required-field set used by `buildPayload`'s defensive runtime
 * probe (WR-03).  The dispatch router upstream (`dispatch.ts` composite
 * handler) already narrows by `entry.claudeEvent`, so this check is a
 * belt-over-suspenders that converts a silent envelope-corruption bug
 * (router lands the wrong event shape on the wrong translator) into an
 * observable `hookDebugLog` signal under
 * `PI_CLAUDE_MARKETPLACE_DEBUG=1`.  The translator still runs after a
 * probe miss so the never-throws contract is preserved -- the goal is
 * diagnostic, not blocking.
 */
const REQUIRED_EVENT_FIELDS: Record<DispatchableEvent, readonly string[]> = {
  SessionStart: [],
  UserPromptSubmit: ["text"],
  PreToolUse: ["toolName", "input", "toolCallId"],
  PostToolUse: ["toolName", "input", "toolCallId"],
  PostToolUseFailure: ["toolName", "input", "toolCallId"],
  PreCompact: [],
  PostCompact: [],
  SessionEnd: [],
  Stop: [],
  StopFailure: [],
  UserPromptExpansion: ["command_name", "command_args"],
  PreModelSwitch: ["to_model", "source"],
  PostModelSwitch: ["to_model", "source"],
  WorktreeCreate: ["name"],
  SubagentStart: ["agent_id", "agent_type"],
  SubagentStop: ["agent_id", "agent_type", "stop_hook_active"],
  PostToolBatch: ["tool_calls"],
  Interrupt: ["source"],
  PermissionRequest: ["toolName", "input"],
  Notification: ["message", "notification_type"],
  FileChanged: ["file_path", "event"],
  InstructionsLoaded: ["file_path", "memory_type", "load_reason"],
  PreSkillShellCommand: ["toolName", "input", "toolCallId", "commandName", "invokedBy"],
};

/**
 * The Claude stdin payload of one hook for `claudeEvent`, translated from
 * `event` (PAYL-01). A translator's own throw propagates to the lane, which
 * contains it.
 */
export function buildPayload(
  claudeEvent: DispatchableEvent,
  event: unknown,
  transCtx: TranslationContext,
): unknown {
  const translator = TRANSLATORS[claudeEvent];
  // WR-03: defensive runtime probe.  The `as never` cast crossing the
  // unknown-event boundary is necessary (the per-translator argument
  // shape is per-event and the runtime `event` is `unknown`), but if a
  // future routing bug or a Pi peer-dep shape change lands a wrong-
  // shaped event in the wrong translator, JSON.stringify silently elides
  // the missing fields and the child process receives a partial envelope
  // with no diagnostic.  Probe the required-field set under
  // `PI_CLAUDE_MARKETPLACE_DEBUG=1` so a corrupted envelope is at least
  // observable in the debug seam.  The translator still runs after a
  // miss -- the never-throws contract is preserved (the user-visible
  // surface is a translator-emitted JSON envelope; a missing field is
  // not the bridge's problem to refuse).
  const required = REQUIRED_EVENT_FIELDS[claudeEvent];
  if (event === null || typeof event !== "object") {
    hookDebugLog(
      `buildPayload: ${claudeEvent} event is ${event === null ? "null" : typeof event}, not an object; partial envelope likely`,
    );
  } else if (required.length > 0) {
    const obj = event as Record<string, unknown>;
    for (const field of required) {
      if (!(field in obj)) {
        hookDebugLog(
          `buildPayload: ${claudeEvent} event missing required field "${field}"; partial envelope likely`,
        );
      }
    }
  }

  const payload = translator(event as never, transCtx);
  const input = transCtx.sessionInput;
  if (!input) {
    return payload;
  }

  return withSessionInput(claudeEvent, payload, transCtx, input);
}

function withSessionInput(
  claudeEvent: DispatchableEvent,
  payload: object,
  transCtx: TranslationContext,
  input: NonNullable<TranslationContext["sessionInput"]>,
) {
  const agentId = backgroundAgentId(
    process.env,
    transCtx.childIdentity?.sessionId,
    "agent_id" in payload ? payload.agent_id : undefined,
  );
  const model = transCtx.extension?.model;
  const hasModel = TOOL_CONTEXT.has(claudeEvent) && model !== undefined;
  return {
    ...payload,
    ...(agentId ? { agent_id: agentId } : {}),
    ...(input.promptId ? { prompt_id: input.promptId } : {}),
    ...(input.scratchpad ? { scratchpad_dir: input.scratchpad } : {}),
    ...(hasModel
      ? { model: model.id, context_window: { context_window_size: model.contextWindow } }
      : {}),
    ...(claudeEvent === "SubagentStop" ? { agent_transcript_path: input.agentTranscript } : {}),
  };
}
