// bridges/hooks/payloads/notification.ts
//
// Notification payload translator (HEVT-09, D-RG9-02).

import type { TranslationContext } from "../translation-context.ts";

/**
 * Synthetic event the idle clock builds for one idle notice. Not a Pi event
 * type: it holds Claude Code's message and notification type (D-RG9-02).
 */
export interface NotificationEvent {
  readonly message: string;
  readonly notification_type: string;
}

export interface NotificationStdin {
  readonly session_id: string;
  readonly transcript_path: string;
  readonly cwd: string;
  readonly hook_event_name: "Notification";
  readonly message: string;
  readonly notification_type: string;
}

/**
 * The stdin of a Notification hook: the common fields, the message, and the
 * notification type. Claude Code sends no `title`, `permission_mode`,
 * `effort`, `model`, or `prompt_id` with an idle notice, so none is copied
 * (D-RG9-02).
 */
export function translateNotification(
  event: NotificationEvent,
  ctx: TranslationContext,
): NotificationStdin {
  return {
    session_id: ctx.sessionId,
    transcript_path: ctx.transcriptPath,
    cwd: ctx.cwd,
    hook_event_name: "Notification",
    message: event.message,
    notification_type: event.notification_type,
  };
}
