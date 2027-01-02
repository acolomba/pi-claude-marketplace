import { mapPiToClaudeToolName } from "../../../domain/components/hook-tool-names.ts";

import type { TranslationContext } from "../translation-context.ts";

/** The shell and its actual command, in the shape used by hook filters. */
export interface SkillShellEvent {
  readonly toolName: string;
  readonly input: { readonly command: string };
  readonly toolCallId: string;
  readonly commandName: string;
  readonly invokedBy: "user" | "claude" | "other";
}

export interface SkillShellStdin {
  readonly hook_event_name: "PreSkillShellCommand";
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly tool_name: string;
  readonly tool_input: SkillShellEvent["input"];
  readonly tool_use_id: string;
  readonly command_name: string;
  readonly command_source: "plugin";
  readonly invoked_by: SkillShellEvent["invokedBy"];
  readonly agent_type?: string;
  readonly agent_id?: string;
}

/** Builds the plugin command payload without creating a Pi tool call. */
export function translatePreSkillShellCommand(
  event: SkillShellEvent,
  ctx: TranslationContext,
): SkillShellStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "PreSkillShellCommand",
    tool_name: mapPiToClaudeToolName(event.toolName),
    tool_input: event.input,
    tool_use_id: event.toolCallId,
    command_name: event.commandName,
    command_source: "plugin",
    invoked_by: event.invokedBy,
    ...(ctx.childIdentity && {
      agent_type: ctx.childIdentity.agentType,
      agent_id: ctx.childIdentity.sessionId,
    }),
  };
}
