import type { TranslationContext } from "../translation-context.ts";

/** The worktree name and the session that requested it. */
export function translateWorktreeCreate(
  event: { readonly name: string },
  ctx: TranslationContext,
): {
  session_id: string;
  transcript_path: string;
  cwd: string;
  hook_event_name: "WorktreeCreate";
  name: string;
} {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "WorktreeCreate",
    name: event.name,
  };
}
