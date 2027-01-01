import type { TranslationContext } from "../translation-context.ts";

export type InterruptEvent =
  { readonly source: "user"; readonly via: "terminal" | "client" } | { readonly source: "system" };

/** Only a permission hook denial identifies its source independently of Pi. */
export function translateInterrupt(event: InterruptEvent, ctx: TranslationContext): object {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "Interrupt",
    reason: event.source === "system" ? "permission_denied" : "stop",
    ...event,
    ...(ctx.effort === undefined ? {} : { effort: ctx.effort }),
  };
}
