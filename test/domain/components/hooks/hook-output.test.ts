import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  hookOutputStatus,
  isHookAnswerLine,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts";

describe("hookOutputStatus", () => {
  for (const { fields, expected } of [
    { fields: {}, expected: "usable" },
    { fields: { permissionDecision: "allow" }, expected: "usable" },
    {
      fields: { permissionDecision: "deny", permissionDecisionReason: "limit" },
      expected: "usable",
    },
    { fields: { permissionDecision: "ask" }, expected: "usable" },
    { fields: { permissionDecision: "defer" }, expected: "invalid" },
    { fields: { permissionDecisionReason: 1 }, expected: "invalid" },
  ]) {
    test(`reads ${JSON.stringify(fields)} as ${expected} for PreModelSwitch`, () => {
      // arrange
      const output = { hookSpecificOutput: { hookEventName: "PreModelSwitch", ...fields } };

      // act
      const status = hookOutputStatus(output, "PreModelSwitch");

      // assert
      assert.strictEqual(status, expected);
    });
  }

  for (const { fields, expected } of [
    { fields: { worktreePath: "/work/topic" }, expected: "usable" },
    { fields: { worktreePath: true }, expected: "invalid" },
    { fields: {}, expected: "invalid" },
  ]) {
    test(`reads ${JSON.stringify(fields)} as ${expected} for WorktreeCreate`, () => {
      // arrange
      const output = { hookSpecificOutput: { hookEventName: "WorktreeCreate", ...fields } };

      // act
      const status = hookOutputStatus(output, "WorktreeCreate");

      // assert
      assert.strictEqual(status, expected);
    });
  }

  test("accepts a tool response for a skill shell hook only in that direction", () => {
    // arrange
    const answer = (hookEventName: string, permissionDecision: string) => ({
      hookSpecificOutput: { hookEventName, permissionDecision },
    });

    // act
    const status = [
      hookOutputStatus(answer("PreToolUse", "deny"), "PreSkillShellCommand"),
      hookOutputStatus(answer("PreSkillShellCommand", "ask"), "PreSkillShellCommand"),
      hookOutputStatus(answer("PreSkillShellCommand", "ask"), "PreToolUse"),
      hookOutputStatus(answer("PreSkillShellCommand", "maybe"), "PreSkillShellCommand"),
    ];

    // assert
    assert.deepStrictEqual(status, ["usable", "usable", "wrong-event", "invalid"]);
  });

  for (const { output, expected } of [
    { output: {}, expected: "usable" },
    {
      output: { hookSpecificOutput: { hookEventName: "FileChanged", watchPaths: ["one", 42] } },
      expected: "invalid",
    },
    { output: { reason: "alone" }, expected: "none" },
    { output: { info: 1 }, expected: "none" },
    { output: { continue: true }, expected: "usable" },
    { output: { continue: "yes" }, expected: "invalid" },
    {
      output: {
        hookSpecificOutput: { hookEventName: "UserPromptSubmit", suppressOriginalPrompt: true },
      },
      expected: "usable",
    },
    {
      output: {
        hookSpecificOutput: { hookEventName: "UserPromptExpansion", suppressOriginalPrompt: "yes" },
      },
      expected: "invalid",
    },
    {
      output: { hookSpecificOutput: { hookEventName: "SessionStart", watchPaths: 42 } },
      expected: "invalid",
    },
    {
      output: { hookSpecificOutput: { hookEventName: "PostToolUse", classifierContext: 1 } },
      expected: "invalid",
    },
    {
      output: { hookSpecificOutput: { hookEventName: "UserPromptExpansion", sessionTitle: 1 } },
      expected: "wrong-event",
    },
    {
      output: { hookSpecificOutput: { hookEventName: "UserPromptSubmit", sessionTitle: 1 } },
      expected: "invalid",
    },
    {
      output: {
        hookSpecificOutput: { hookEventName: "PermissionRequest", decision: { behavior: "ask" } },
      },
      expected: "invalid",
    },
    { output: { hookSpecificOutput: { hookEventName: "Unknown" } }, expected: "invalid" },
    { output: { hookSpecificOutput: { hookEventName: "Stop" } }, expected: "wrong-event" },
    {
      output: { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "maybe" } },
      expected: "invalid",
    },
    {
      output: { hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: "deny" } },
      expected: "wrong-event",
    },
  ]) {
    test(`reads ${JSON.stringify(output)} as ${expected} on UserPromptSubmit`, () => {
      // act
      const status = hookOutputStatus(output, "UserPromptSubmit");

      // assert
      assert.strictEqual(status, expected);
    });
  }
});

describe("isHookAnswerLine", () => {
  for (const { line, expected } of [
    { line: null, expected: false },
    { line: 42, expected: false },
    { line: {}, expected: false },
    { line: { other: 1 }, expected: false },
    { line: { decision: "maybe" }, expected: false },
    { line: { reason: "alone" }, expected: true },
    { line: { continue: false }, expected: true },
    { line: { async: true }, expected: true },
    { line: { async: false }, expected: false },
  ]) {
    test(`counts ${JSON.stringify(line)} as ${expected ? "an answer" : "plain text"} among JSON lines`, () => {
      // act
      const answer = isHookAnswerLine(line);

      // assert
      assert.strictEqual(answer, expected);
    });
  }
});
