// Unit test for the Notification payload translator (HEVT-09, D-RG9-02).

import assert from "node:assert/strict";
import test from "node:test";

import { translateNotification } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/notification.ts";

import type {
  NotificationEvent,
  NotificationStdin,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/notification.ts";
import type { TranslationContext } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";

const CONTEXT = {
  sessionId: "session-idle",
  transcriptPath: "/sessions/session-idle.jsonl",
  cwd: "/workspace/project",
} satisfies TranslationContext;

const EXPECTED_PAYLOAD = {
  session_id: "session-idle",
  transcript_path: "/sessions/session-idle.jsonl",
  cwd: "/workspace/project",
  hook_event_name: "Notification",
  message: "Claude is waiting for your input",
  notification_type: "idle_prompt",
} satisfies NotificationStdin;

const EXPECTED_KEYS = [
  "session_id",
  "transcript_path",
  "cwd",
  "hook_event_name",
  "message",
  "notification_type",
];

test("D-RG9-02: sends the common fields, the message, and the notification type", () => {
  // arrange
  const event: NotificationEvent = {
    message: "Claude is waiting for your input",
    notification_type: "idle_prompt",
  };

  // act
  const payload = translateNotification(event, CONTEXT);

  // assert
  assert.deepStrictEqual(
    { payload, keys: Object.keys(payload) },
    { payload: EXPECTED_PAYLOAD, keys: EXPECTED_KEYS },
  );
});

test("D-RG9-02: copies no title, permission mode, effort, model, or prompt id from its event", () => {
  // arrange
  const event = {
    message: "Claude is waiting for your input",
    notification_type: "idle_prompt",
    title: "Claude Code",
    permission_mode: "default",
    effort: "high",
    model: "claude-opus-4-6",
    prompt_id: "prompt-1",
  };

  // act
  const payload = translateNotification(event, CONTEXT);

  // assert
  assert.deepStrictEqual(
    { payload, keys: Object.keys(payload) },
    { payload: EXPECTED_PAYLOAD, keys: EXPECTED_KEYS },
  );
});
