import type { InstructionLoadReason } from "../../../domain/components/hook-events.ts";
import type { TranslationContext } from "../translation-context.ts";

/** Identifies an instruction file that Pi included in the prompt. */
export interface InstructionsLoadedEvent {
  readonly file_path: string;
  readonly memory_type: "User" | "Project";
  readonly load_reason: InstructionLoadReason;
}

export interface InstructionsLoadedStdin extends InstructionsLoadedEvent {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "InstructionsLoaded";
}

/** Sends only the file metadata and the common session fields. */
export function translateInstructionsLoaded(
  event: InstructionsLoadedEvent,
  ctx: TranslationContext,
): InstructionsLoadedStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "InstructionsLoaded",
    file_path: event.file_path,
    memory_type: event.memory_type,
    load_reason: event.load_reason,
  };
}
