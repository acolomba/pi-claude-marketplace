import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { BUCKET_A_EVENTS } from "../../../../extensions/pi-claude-marketplace/domain/components/hook-events.ts";
import {
  classifyHandler,
  RUNNABLE_HANDLER_TYPES,
  usesNetwork,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts";

const HANDLER_TYPES = ["command", "http", "mcp_tool", "prompt", "agent"];

describe("classifyHandler", () => {
  test("HTYP-01: classifies every Claude Code handler type on every admitted event", () => {
    // arrange
    const every = {
      command: "runs",
      http: "runs",
      mcp_tool: "runs",
      prompt: "runs",
      agent: "runs",
    };
    const noModel = {
      command: "runs",
      http: "runs",
      mcp_tool: "runs",
      prompt: "type-mismatch",
      agent: "type-mismatch",
    };
    const expectedTable = {
      SessionStart: {
        command: "runs",
        http: "type-mismatch",
        mcp_tool: "runs",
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
      PreModelSwitch: noModel,
      PostModelSwitch: noModel,
      WorktreeCreate: noModel,
      SubagentStart: noModel,
      SubagentStop: every,
      PostToolBatch: every,
      Interrupt: noModel,
      PermissionRequest: { ...noModel, prompt: "runs" },
      Notification: noModel,
      FileChanged: noModel,
      InstructionsLoaded: noModel,
      PreSkillShellCommand: noModel,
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
});

describe("RUNNABLE_HANDLER_TYPES", () => {
  test("HTYP-01: runs command, HTTP, MCP tool, prompt and agent hooks", () => {
    // assert
    assert.deepStrictEqual(RUNNABLE_HANDLER_TYPES, [
      "command",
      "http",
      "mcp_tool",
      "prompt",
      "agent",
    ]);
  });
});

describe("usesNetwork", () => {
  for (const { type, network } of [
    { type: "command", network: false },
    { type: "http", network: true },
    { type: "mcp_tool", network: true },
    { type: "prompt", network: false },
    { type: "agent", network: false },
    { type: "future_type", network: false },
  ]) {
    test(`D-RG14-05: usesNetwork is ${network} for the type ${type}`, () => {
      // act
      const answer = usesNetwork(type);

      // assert
      assert.strictEqual(answer, network);
    });
  }
});
