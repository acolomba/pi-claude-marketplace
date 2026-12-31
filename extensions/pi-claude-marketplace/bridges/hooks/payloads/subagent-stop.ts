// bridges/hooks/payloads/subagent-stop.ts
//
// SubagentStop payload translator (HEVT-06, HEVT-08, D-RG4-05).

import type { ClaudeEffort } from "../../../domain/argument-substitution.ts";
import type { StopTasks } from "../stop-tasks.ts";
import type { TranslationContext } from "../translation-context.ts";

/**
 * Synthetic event a subagent lane builds when one child ends. Not a Pi event
 * type: a field that the lane has no source for is absent, never `null`
 * (D-RG4-03).
 */
export interface SubagentStopEvent {
  readonly tasks?: StopTasks;
  readonly agent_id: string;
  readonly agent_type: string;
  readonly stop_hook_active: boolean;
  readonly last_assistant_message?: string;
  readonly agent_transcript_path?: string;
}

export interface SubagentStopStdin extends Partial<StopTasks> {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "SubagentStop";
  readonly agent_id: string;
  readonly agent_type: string;
  readonly stop_hook_active: boolean;
  readonly agent_transcript_path?: string;
  readonly last_assistant_message?: string;
  readonly effort?: { readonly level: ClaudeEffort };
}

/**
 * The stdin of a SubagentStop hook: the common fields of the main session,
 * the child's fields, each optional field only when the event holds it as a
 * string, and the effort of the context, as Stop sends it.
 */
export function translateSubagentStop(
  event: SubagentStopEvent,
  ctx: TranslationContext,
): SubagentStopStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "SubagentStop",
    agent_id: event.agent_id,
    agent_type: event.agent_type,
    stop_hook_active: event.stop_hook_active,
    ...(event.tasks ?? {}),
    ...(typeof event.agent_transcript_path === "string"
      ? { agent_transcript_path: event.agent_transcript_path }
      : {}),
    ...(typeof event.last_assistant_message === "string"
      ? { last_assistant_message: event.last_assistant_message }
      : {}),
    ...(ctx.effort === undefined ? {} : { effort: ctx.effort }),
  };
}
