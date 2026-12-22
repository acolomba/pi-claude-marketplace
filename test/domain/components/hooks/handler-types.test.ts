import assert from "node:assert/strict";
import test from "node:test";

import { BUCKET_A_EVENTS } from "../../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import {
  classifyHandler,
  RUNNABLE_HANDLER_TYPES,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts";

const HANDLER_TYPES = ["command", "http", "mcp_tool", "prompt", "agent"];

test("HTYP-01: classifies every Claude Code handler type on every admitted event", () => {
  // arrange
  const every = {
    command: "runs",
    http: "runs",
    mcp_tool: "not-yet",
    prompt: "runs",
    agent: "runs",
  };
  const noModel = {
    command: "runs",
    http: "runs",
    mcp_tool: "not-yet",
    prompt: "type-mismatch",
    agent: "type-mismatch",
  };
  const expectedTable = {
    SessionStart: {
      command: "runs",
      http: "type-mismatch",
      mcp_tool: "not-yet",
      prompt: "type-mismatch",
      agent: "type-mismatch",
    },
    UserPromptSubmit: every,
    PreToolUse: every,
    PostToolUse: every,
    PostToolUseFailure: every,
    PreCompact: noModel,
    PostCompact: noModel,
    SessionEnd: noModel,
    Stop: every,
    StopFailure: noModel,
    UserPromptExpansion: every,
    PostModelSwitch: noModel,
    SubagentStart: noModel,
    SubagentStop: { ...every, agent: "not-yet" },
    Notification: noModel,
  };

  // act
  const table = Object.fromEntries(
    BUCKET_A_EVENTS.map((event) => [
      event,
      Object.fromEntries(HANDLER_TYPES.map((type) => [type, classifyHandler(event, type)])),
    ]),
  );

  // assert
  assert.deepStrictEqual(table, expectedTable);
});

for (const event of BUCKET_A_EVENTS) {
  test(`HTYP-01: classifies a type outside Claude Code's types as unknown on ${event}`, () => {
    // act
    const admissions = ["future_type", "", "Command"].map((type) => classifyHandler(event, type));

    // assert
    assert.deepStrictEqual(admissions, ["unknown-type", "unknown-type", "unknown-type"]);
  });
}

test("HTYP-01: runs command, HTTP, prompt and agent hooks", () => {
  // assert
  assert.deepStrictEqual(RUNNABLE_HANDLER_TYPES, ["command", "http", "prompt", "agent"]);
});
