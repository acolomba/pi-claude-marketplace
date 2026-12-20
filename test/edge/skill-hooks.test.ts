import assert from "node:assert/strict";
import { test } from "node:test";

import { It, mock, verify, when } from "strong-mock";

import { registerSkillHookSession } from "../../extensions/pi-claude-marketplace/edge/skill-hooks.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
  SessionStartEvent,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

test("the session start listener awaits replay and logs a failure without its message", async (t) => {
  // arrange
  const lines = captureDebugLog(t);
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "pi" });
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  const listener =
    It.willCapture<(event: SessionStartEvent, ctx: ExtensionContext) => Promise<void>>(
      "session start",
    );
  when(() => {
    pi.on("session_start", listener);
  })
    .thenReturn()
    .times(1);
  const event: SessionStartEvent = { type: "session_start", reason: "reload" };
  const calls: unknown[] = [];

  // act
  registerSkillHookSession(pi, {
    sessionStart: (start, context) => {
      calls.push([start, context]);
      return start.reason === "reload" ? Promise.reject(new Error("private")) : Promise.resolve();
    },
  });
  assert.ok(listener.value);
  const startup = { type: "session_start", reason: "startup" } as const;
  await listener.value(startup, ctx);
  await listener.value(event, ctx);

  // assert
  verify(pi);
  assert.deepStrictEqual(calls, [
    [startup, ctx],
    [event, ctx],
  ]);
  assert.deepStrictEqual(lines, ["[skill-hooks] claude-skill-hooks replay failed"]);
});
