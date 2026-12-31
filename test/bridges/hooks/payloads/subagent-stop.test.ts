// Unit test for the SubagentStop payload translator (HEVT-06, HEVT-08).

import assert from "node:assert/strict";
import test from "node:test";

import { translateSubagentStop } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-stop.ts";

import type {
  SubagentStopEvent,
  SubagentStopStdin,
} from "../../../../extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-stop.ts";
import type { TranslationContext } from "../../../../extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts";

const context = {
  sessionId: "main-session",
  transcriptPath: "/sessions/main-session.jsonl",
  cwd: "/workspace",
} satisfies TranslationContext;

test("HEVT-06: sends every field the event holds, and the context's effort last", () => {
  // arrange
  const event = {
    tasks: { background_tasks: [], session_crons: [] },
    agent_id: "child-session",
    agent_type: "demo:reviewer",
    stop_hook_active: true,
    last_assistant_message: "Reviewed.",
    agent_transcript_path: "/sessions/child-session.jsonl",
  } satisfies SubagentStopEvent;

  // act
  const payload = translateSubagentStop(event, { ...context, effort: { level: "low" } });

  // assert
  assert.deepStrictEqual(Object.entries(payload), [
    ["session_id", "main-session"],
    ["transcript_path", "/sessions/main-session.jsonl"],
    ["cwd", "/workspace"],
    ["hook_event_name", "SubagentStop"],
    ["agent_id", "child-session"],
    ["agent_type", "demo:reviewer"],
    ["stop_hook_active", true],
    ["background_tasks", []],
    ["session_crons", []],
    ["agent_transcript_path", "/sessions/child-session.jsonl"],
    ["last_assistant_message", "Reviewed."],
    ["effort", { level: "low" }],
  ]);
});

test("HEVT-06: leaves out each optional field the event and the context lack", () => {
  // arrange
  const event = {
    agent_id: "child-session",
    agent_type: "worker",
    stop_hook_active: false,
  } satisfies SubagentStopEvent;
  const expected = {
    session_id: "main-session",
    transcript_path: "/sessions/main-session.jsonl",
    cwd: "/workspace",
    hook_event_name: "SubagentStop",
    agent_id: "child-session",
    agent_type: "worker",
    stop_hook_active: false,
  } satisfies SubagentStopStdin;

  // act
  const payload = translateSubagentStop(event, context);

  // assert
  assert.deepStrictEqual(payload, expected);
});

test("HEVT-06: sends an empty last message and leaves out a transcript path it has not", () => {
  // arrange
  const event = {
    agent_id: "child-session",
    agent_type: "worker",
    stop_hook_active: false,
    last_assistant_message: "",
  } satisfies SubagentStopEvent;

  // act
  const payload = translateSubagentStop(event, context);

  // assert
  assert.deepStrictEqual(
    [payload.last_assistant_message, Object.hasOwn(payload, "agent_transcript_path")],
    ["", false],
  );
});

test("HEVT-06: sends a transcript path the event holds without a last message", () => {
  // arrange
  const event = {
    agent_id: "child-session",
    agent_type: "worker",
    stop_hook_active: false,
    agent_transcript_path: "/sessions/child-session.jsonl",
  } satisfies SubagentStopEvent;

  // act
  const payload = translateSubagentStop(event, context);

  // assert
  assert.deepStrictEqual(
    [payload.agent_transcript_path, Object.hasOwn(payload, "last_assistant_message")],
    ["/sessions/child-session.jsonl", false],
  );
});
