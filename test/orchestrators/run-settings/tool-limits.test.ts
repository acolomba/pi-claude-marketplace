import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { createToolLimitJudge } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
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

/** A tool view that answers the source proof of `toolName` once with `proof`. */
function provingView(toolName: string, proof: Promise<boolean>): HookToolView {
  const view = mock<HookToolView>({ exactParams: true, name: "hook tool view" });
  when(() => view.agentTool(toolName))
    .thenReturn(proof)
    .times(1);
  return view;
}

/** A tool view that the judge may not call. */
function quietView(): HookToolView {
  return mock<HookToolView>({ exactParams: true, name: "hook tool view" });
}

const RUNNER_CALL = toolCall("subagent", { agent: "demo:runner", task: "Run the tests." });

const AGENT_REFUSAL = { block: true, reason: "Permission to use Agent has been denied." };

for (const rule of ["Agent", "Task", "Agent(*)", "Task(*)", "Agent()", "Agent("]) {
  test(`D-RG4-02: the limit ${rule} refuses a call of pi-subagents' subagent that starts one child`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve(true));
    const judge = createToolLimitJudge(quietPi(), view);

    // act
    const refusal = await judge.late(RUNNER_CALL, quietContext(), [rule]);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(view);
  });
}

test("D-RG4-02: an Agent limit refuses a subagent_launch call of pi-subagents", async () => {
  // arrange
  const view = provingView("subagent_launch", Promise.resolve(true));
  const judge = createToolLimitJudge(quietPi(), view);

  // act
  const refusal = await judge.late(toolCall("subagent_launch", {}), quietContext(), ["Agent"]);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG4-01: an Agent limit passes a subagent tool from another source", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve(false));
  const judge = createToolLimitJudge(quietPi(), view);

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent"]);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

for (const { label, call, rules } of [
  {
    label: "a subagent call that starts no single child",
    call: toolCall("subagent", { action: "list" }),
    rules: ["Agent"],
  },
  { label: "a call of another tool", call: toolCall("read", { path: "a.md" }), rules: ["Agent"] },
  { label: "a subagent call under no Agent limit", call: RUNNER_CALL, rules: ["Write"] },
  {
    label: "a subagent call for another agent type",
    call: toolCall("subagent", { agent: "demo:reviewer", task: "Review." }),
    rules: ["Agent(demo:runner)"],
  },
]) {
  test(`D-RG4-02: an Agent limit passes ${label} and proves no source`, async () => {
    // arrange
    const view = quietView();
    const judge = createToolLimitJudge(quietPi(), view);

    // act
    const refusal = await judge.late(call, quietContext(), rules);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

for (const rule of ["Agent(demo:runner)", "Task(demo:runner)"]) {
  test(`D-RG5-03: the limit ${rule} refuses that agent type with its rule`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve(true));
    const judge = createToolLimitJudge(quietPi(), view);

    // act
    const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent(demo:reviewer)", rule]);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Agent type 'demo:runner' has been denied by permission rule '${rule}' from command.`,
    });
    verify(view);
  });
}

test("D-RG5-03: a whole Agent limit and an agent type rule give the whole-Agent text", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve(true));
  const judge = createToolLimitJudge(quietPi(), view);

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent(demo:runner)", "Agent"]);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
});

for (const { label, rejection, kind } of [
  {
    label: "an Error",
    rejection: () => Promise.reject(new RangeError("no tools")),
    kind: "RangeError",
  },
  {
    label: "a value that is no Error",
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case is a proof that rejects with a value that is no Error
    rejection: () => Promise.reject("no tools"),
    kind: "string",
  },
]) {
  test(`D-RG4-01: a source proof that rejects with ${label} refuses the call with one debug line`, async (t) => {
    // arrange
    const diagnostics = captureDebugLog(t);
    const view = provingView("subagent", rejection());
    const judge = createToolLimitJudge(quietPi(), view);

    // act
    const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent"]);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    assert.deepStrictEqual(diagnostics, [
      `[run-settings] source proof of subagent failed: ${kind}`,
    ]);
  });
}
