import type { HookFileChange } from "../../../platform/hook-watcher.ts";
import type { TranslationContext } from "../translation-context.ts";

/** A change to one watched file at its absolute path. */
export interface FileChangedEvent {
  readonly file_path: string;
  readonly event: HookFileChange;
}

export interface FileChangedStdin extends FileChangedEvent {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "FileChanged";
}

/** Reports the change without sending the contents of the file. */
export function translateFileChanged(
  event: FileChangedEvent,
  ctx: TranslationContext,
): FileChangedStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "FileChanged",
    file_path: event.file_path,
    event: event.event,
  };
}
