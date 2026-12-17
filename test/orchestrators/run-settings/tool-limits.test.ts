import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { createToolLimitJudge } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts";

import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

/** A Pi that the judge may not call. */
function quietPi(): ExtensionAPI {
  return mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
}

/** A context that the judge may not read. */
function quietContext(): ExtensionContext {
  return mock<ExtensionContext>({ exactParams: true, name: "context" });
}

/** A context whose directory the judge reads once, to anchor the specifiers. */
function projectContext(): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn("/project")
    .times(1);
  return ctx;
}

function toolCall(toolName: string, input: Record<string, unknown>): ToolCallEvent {
  return { type: "tool_call", toolCallId: "call-1", toolName, input };
}

const WRITE_CALL = toolCall("write", { path: "notes.txt", content: "changed" });

test("FMRUN-02: refuses a write call under a Write limit with Claude Code's text", async () => {
  // arrange
  const pi = quietPi();
  const ctx = quietContext();
  const judge = createToolLimitJudge(pi);

  // act
  const refusal = await judge.late(WRITE_CALL, ctx, ["Write"]);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Write has been denied.",
  });
  verify(pi);
  verify(ctx);
});

test("FMRUN-02: passes a read call under a Write limit", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi());

  // act
  const refusal = await judge.late(toolCall("read", { path: "notes.txt" }), quietContext(), [
    "Write",
  ]);

  // assert
  assert.strictEqual(refusal, undefined);
});

for (const { label, rules } of [
  { label: "a name it does not know", rules: ["WebFetch", "NotebookEdit"] },
  { label: "a name in another case", rules: ["bash", "BASH"] },
  { label: "a name of the Object prototype", rules: ["constructor", "toString(x)"] },
]) {
  test(`D-RG5-04: a limit with ${label} passes a bash call`, async () => {
    // arrange
    const judge = createToolLimitJudge(quietPi());

    // act
    const refusal = await judge.late(
      toolCall("bash", { command: "echo hi" }),
      quietContext(),
      rules,
    );

    // assert
    assert.strictEqual(refusal, undefined);
  });
}

for (const { rule, toolName, claudeName } of [
  { rule: "Grep(TODO)", toolName: "grep", claudeName: "Grep" },
  { rule: "Glob(*.md)", toolName: "find", claudeName: "Glob" },
  { rule: "LS(src)", toolName: "ls", claudeName: "LS" },
  { rule: "Read(", toolName: "read", claudeName: "Read" },
  { rule: "Bash(", toolName: "bash", claudeName: "Bash" },
]) {
  test(`D-RG5-04: a rule ${rule} that the specifier compiler cannot read refuses every ${toolName} call`, async () => {
    // arrange
    const ctx = projectContext();
    const judge = createToolLimitJudge(quietPi());

    // act
    const refusal = await judge.late(toolCall(toolName, { pattern: "x" }), ctx, [rule]);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Permission to use ${claudeName} has been denied.`,
    });
    verify(ctx);
  });
}

test("D-RG5-04: the specifiers of one call are anchored with one read of the session's directory", async () => {
  // arrange
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi());

  // act
  const refusal = await judge.late(toolCall("grep", { pattern: "x" }), ctx, [
    "Read(notes.txt)",
    "Grep(TODO)",
  ]);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Grep has been denied.",
  });
  verify(ctx);
});

test("FMRUN-02: the late judge leaves a write call that only a path rule names", async () => {
  // arrange
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi());

  // act
  const refusal = await judge.late(WRITE_CALL, ctx, ["Write(notes.txt)"]);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(ctx);
});

for (const { command, refusal } of [
  {
    command: "rm -f nofile",
    refusal: {
      block: true,
      reason: "Permission to use Bash with command rm -f nofile has been denied.",
    },
  },
  {
    command: "echo hi && rm -rf build",
    refusal: {
      block: true,
      reason: "Permission to use Bash with command echo hi && rm -rf build has been denied.",
    },
  },
  {
    command: "echo $(rm -f nofile)",
    refusal: {
      block: true,
      reason: "Permission to use Bash with command echo $(rm -f nofile) has been denied.",
    },
  },
  {
    command: `echo ${"$(".repeat(10)}true${")".repeat(10)}`,
    refusal: {
      block: true,
      reason: `Permission to use Bash with command echo ${"$(".repeat(10)}true${")".repeat(10)} has been denied.`,
    },
  },
  { command: "echo hi", refusal: undefined },
]) {
  test(`D-RG5-03: a Bash(rm *) limit answers the command ${command}`, async () => {
    // arrange
    const ctx = projectContext();
    const judge = createToolLimitJudge(quietPi());

    // act
    const answer = await judge.late(toolCall("bash", { command }), ctx, ["Bash(rm *)"]);

    // assert
    assert.deepStrictEqual(answer, refusal);
    verify(ctx);
  });
}

test("D-RG5-03: a whole-tool limit and a command rule of one tool give the whole-tool text", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi());

  // act
  const refusal = await judge.late(
    toolCall("bash", { command: "rm -f nofile" }),
    projectContext(),
    ["Bash(rm *)", "Bash"],
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Bash has been denied.",
  });
});

test("D-RG5-03: a PowerShell rule refuses the matching command with its own name", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi());

  // act
  const refusal = await judge.late(
    toolCall("powershell", { command: "Remove-Item notes.txt" }),
    projectContext(),
    ["PowerShell(Remove-Item *)"],
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use PowerShell with command Remove-Item notes.txt has been denied.",
  });
});

for (const { label, call } of [
  { label: "a powershell call", call: toolCall("powershell", { command: "rm notes.txt" }) },
  { label: "a bash call with no command", call: toolCall("bash", {}) },
]) {
  test(`D-RG5-03: a Bash(rm *) limit passes ${label}`, async () => {
    // arrange
    const judge = createToolLimitJudge(quietPi());

    // act
    const refusal = await judge.late(call, projectContext(), ["Bash(rm *)"]);

    // assert
    assert.strictEqual(refusal, undefined);
  });
}
