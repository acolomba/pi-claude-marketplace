// bridges/hooks/payloads/subagent-start.ts
//
// SubagentStart payload translator (HEVT-05, HEVT-08, D-RG4-05).

import type { TranslationContext } from "../translation-context.ts";

/**
 * Synthetic event a subagent lane builds for one child. Not a Pi event type:
 * `agent_id` is the child's Pi session id and `agent_type` is pi-subagents'
 * name of the agent, `<plugin>:<agent>` for a plugin agent (D-RG4-05).
 */
export interface SubagentStartEvent {
  readonly agent_id: string;
  readonly agent_type: string;
}

export interface SubagentStartStdin {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "SubagentStart";
  readonly agent_id: string;
  readonly agent_type: string;
}

/**
 * The stdin of a SubagentStart hook: the common fields of the main session
 * and the child's two fields. Claude Code sends no `effort` and no `model` on
 * this event.
 */
export function translateSubagentStart(
  event: SubagentStartEvent,
  ctx: TranslationContext,
): SubagentStartStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "SubagentStart",
    agent_id: event.agent_id,
    agent_type: event.agent_type,
  };
}
