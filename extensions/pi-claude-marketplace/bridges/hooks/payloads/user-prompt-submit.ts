// bridges/hooks/payloads/user-prompt-submit.ts
//
// UserPromptSubmit payload translator (PAYL-01 / D-60-04).
//
// Consumes Pi's `InputEvent` and emits the Claude `UserPromptSubmit`
// stdin envelope. Pi's `event.text` (the raw input text from the user)
// is propagated verbatim into Claude's `prompt` field per
// claude-hook-config-syntax.md § 3. The session's name follows `prompt` when
// the session has one; Claude Code sends no `model` on this event (D-PG6-09).

import type { InputEvent } from "../../../platform/pi-api.ts";
import type { TranslationContext } from "../translation-context.ts";

export interface UserPromptSubmitStdin {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "UserPromptSubmit";
  readonly prompt: string;
  readonly source?: "user" | "sdk" | "system";
  readonly attachments?: readonly { readonly type: "image"; readonly media_type: string }[];
  readonly session_title?: string;
}

function promptSource(source: InputEvent["source"] | undefined, mode: string | undefined) {
  if (!source) {
    return {};
  }

  const sdk = source === "rpc" || mode === "print" || mode === "json";
  const entered = sdk ? "sdk" : "user";
  return { source: source === "extension" ? "system" : entered } as const;
}

export function translateUserPromptSubmit(
  event: InputEvent,
  ctx: TranslationContext,
): UserPromptSubmitStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "UserPromptSubmit",
    prompt: event.text,
    ...promptSource(event.source, ctx.extension?.mode),
    ...(event.images?.length
      ? {
          attachments: event.images.map(({ mimeType }) => ({
            type: "image" as const,
            media_type: mimeType,
          })),
        }
      : {}),
    ...(ctx.sessionTitle === undefined ? {} : { session_title: ctx.sessionTitle }),
  };
}
