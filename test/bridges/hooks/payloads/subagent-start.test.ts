// Unit test for the SubagentStart payload translator (HEVT-05, HEVT-08).

import assert from "node:assert/strict";
import test from "node:test";

import { translateSubagentStart } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-start.ts";

import type {
  SubagentStartEvent,
  SubagentStartStdin,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-start.ts";
import type { TranslationContext } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";

test("HEVT-05: sends the common fields and the child's id and agent type, in order", () => {
  // arrange
  const event = {
    agent_id: "child-session",
    agent_type: "demo:reviewer",
  } satisfies SubagentStartEvent;
  const context = {
    sessionId: "main-session",
    transcriptPath: "/sessions/main-session.jsonl",
    cwd: "/workspace",
  } satisfies TranslationContext;

  // act
  const payload = translateSubagentStart(event, context);

  // assert
  assert.deepStrictEqual(Object.entries(payload), [
    ["session_id", "main-session"],
    ["transcript_path", "/sessions/main-session.jsonl"],
    ["cwd", "/workspace"],
    ["hook_event_name", "SubagentStart"],
    ["agent_id", "child-session"],
    ["agent_type", "demo:reviewer"],
  ]);
});

test("HEVT-05: sends no effort and no model, though the context holds both", () => {
  // arrange
  const event = { agent_id: "child-session", agent_type: "worker" } satisfies SubagentStartEvent;
  const context = {
    sessionId: "main-session",
    transcriptPath: "/sessions/main-session.jsonl",
    cwd: "/workspace",
    model: "claude-opus-4-6",
    effort: { level: "high" },
  } satisfies TranslationContext;
  const expected = {
    session_id: "main-session",
    transcript_path: "/sessions/main-session.jsonl",
    cwd: "/workspace",
    hook_event_name: "SubagentStart",
    agent_id: "child-session",
    agent_type: "worker",
  } satisfies SubagentStartStdin;

  // act
  const payload = translateSubagentStart(event, context);

  // assert
  assert.deepStrictEqual(payload, expected);
});
