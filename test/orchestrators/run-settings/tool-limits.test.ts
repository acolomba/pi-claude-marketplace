import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify, when } from "strong-mock";

import { createToolLimitJudge } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { toolInfo } from "../../platform/pi-inventory-seed.ts";

import type { AgentToolProof } from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts";
import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type { McpToolIdentity } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ChildLimits } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts";
import type { PluginNamesCache } from "../../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ToolCallEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const NO_INHERITED: ChildLimits = { kind: "none" };

/** A plugin name table that the judge may not read. */
function idleNames(): Pick<PluginNamesCache, "get"> {
  return mock<Pick<PluginNamesCache, "get">>({ exactParams: true, name: "plugin names" });
}

/** A Pi that the judge may not call. */
function quietPi(): ExtensionAPI {
  return mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
}

/** A Pi whose tool list the judge reads once, listing `names`. */
function listingPi(...names: string[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenReturn(names.map((name) => toolInfo(name)))
    .times(1);
  return pi;
}

/** A Pi whose one read of its tool list throws `error`. */
function failingPi(error: Error): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenThrow(error)
    .times(1);
  return pi;
}

/** A context that the judge may not read. */
function quietContext(): ExtensionContext {
  return mock<ExtensionContext>({ exactParams: true, name: "context" });
}

/**
 * A context whose directory the judge reads `reads` times: once to anchor the
 * specifiers, and once more for each relative path it resolves.
 */
function projectContext(reads = 1): ExtensionContext {
  const ctx = mock<ExtensionContext>({ exactParams: true, name: "context" });
  when(() => ctx.cwd)
    .thenReturn("/project")
    .times(reads);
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
  const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(WRITE_CALL, ctx, ["Write"], false);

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
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("read", { path: "notes.txt" }),
    quietContext(),
    ["Write"],
    false,
  );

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
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const refusal = await judge.late(
      toolCall("bash", { command: "echo hi" }),
      quietContext(),
      rules,
      false,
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
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const refusal = await judge.late(toolCall(toolName, { pattern: "x" }), ctx, [rule], false);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Permission to use ${claudeName} has been denied.`,
    });
    verify(ctx);
  });
}

test("D-RG5-04: compiles a record's rules once and writes no rule text to the debug log", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const ctx = projectContext(3);
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);
  const rules = ["Bash(curl -H token-a1b2c3", "Grep(secret-d4e5)"];
  const call = toolCall("bash", { command: "ls" });

  // act
  const refusals = [
    await judge.early(call, ctx, rules),
    await judge.late(call, ctx, rules, false),
    await judge.late(call, ctx, rules, true),
  ];

  // assert
  assert.deepStrictEqual(refusals, [
    undefined,
    { block: true, reason: "Permission to use Bash has been denied." },
    { block: true, reason: "Permission to use Bash has been denied." },
  ]);
  assert.deepStrictEqual(diagnostics, [
    "[run-settings] a Bash limit that the specifier compiler cannot read limits every call",
    "[run-settings] a Grep limit that the specifier compiler cannot read limits every call",
  ]);
  verify(ctx);
});

test("D-RG5-04: the specifiers of one call are anchored with one read of the session's directory", async () => {
  // arrange
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("grep", { pattern: "x" }),
    ctx,
    ["Read(notes.txt)", "Grep(TODO)"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Grep has been denied.",
  });
  verify(ctx);
});

const PATH_DENIED = {
  block: true,
  reason: "File is in a directory that is denied by your permission settings.",
};

test("D-RG5-03: compiles a record's path rules again when the session's directory changes", async () => {
  // arrange
  const first = projectContext();
  const second = mock<ExtensionContext>({ exactParams: true, name: "other context" });
  when(() => second.cwd)
    .thenReturn("/other")
    .once();
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);
  const call = toolCall("read", { path: "/other/a.txt" });

  // act
  const refusals = [
    await judge.early(call, first, ["Read(./a.txt)"]),
    await judge.early(call, second, ["Read(./a.txt)"]),
  ];

  // assert
  assert.deepStrictEqual(refusals, [undefined, PATH_DENIED]);
  verify(first);
  verify(second);
});

/** The text of a path rule that a hook's rewrite broke, naming `claudeName`. */
function rewriteDenied(claudeName: string): { block: boolean; reason: string } {
  return {
    block: true,
    reason: `PreToolUse hook for ${claudeName} returned updatedInput that the tool refused: File is in a directory that is denied by your permission settings.\nThe tool input from the model was valid; the hook's rewrite of it was not.`,
  };
}

for (const { rule, call, reads, refusal } of [
  {
    rule: "Read(./a.txt)",
    call: toolCall("read", { path: "a.txt" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("read", { path: "./a.txt" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("read", { path: "sub/../a.txt" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("read", { path: "/project/a.txt" }),
    reads: 1,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("read", { path: "b.txt" }),
    reads: 2,
    refusal: undefined,
  },
  {
    rule: "Edit(src/**)",
    call: toolCall("edit", { path: "src/notes.txt", edits: [] }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Edit(src/**)",
    call: toolCall("write", { path: "src/notes.txt", content: "changed" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Edit(src/**)",
    call: toolCall("edit", { path: "lib/notes.txt", edits: [] }),
    reads: 2,
    refusal: undefined,
  },
]) {
  test(`D-RG5-03: the early judge answers the rule ${rule} for a ${call.toolName} of ${JSON.stringify(call.input)}`, async () => {
    // arrange
    const ctx = projectContext(reads);
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const judged = await judge.early(call, ctx, [rule]);

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(ctx);
  });
}

for (const { rule, call, refusal } of [
  {
    rule: "Read(./a.txt)",
    call: toolCall("read", { path: "a.txt" }),
    refusal: rewriteDenied("Read"),
  },
  {
    rule: "Read(a.txt)",
    call: toolCall("read", { path: "a.txt" }),
    refusal: rewriteDenied("Read"),
  },
  { rule: "Read(./a.txt)", call: toolCall("read", { path: "b.txt" }), refusal: undefined },
  {
    rule: "Edit(src/**)",
    call: toolCall("write", { path: "src/notes.txt", content: "changed" }),
    refusal: rewriteDenied("Write"),
  },
]) {
  test(`D-RG5-03: the late judge answers a rewrite into ${JSON.stringify(call.input)} under ${rule} with the text of the rewrite`, async () => {
    // arrange
    const ctx = projectContext(2);
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const judged = await judge.late(call, ctx, [rule], false);

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(ctx);
  });
}

test("D-RG5-03: a whole Read limit and a path rule give a rewrite into the path the whole-tool text", async () => {
  // arrange
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("read", { path: "a.txt" }),
    ctx,
    ["Read", "Read(./a.txt)"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Read has been denied.",
  });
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
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const answer = await judge.late(toolCall("bash", { command }), ctx, ["Bash(rm *)"], false);

    // assert
    assert.deepStrictEqual(answer, refusal);
    verify(ctx);
  });
}

test("D-RG5-03: a whole-tool limit and a command rule of one tool give the whole-tool text", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("bash", { command: "rm -f nofile" }),
    projectContext(),
    ["Bash(rm *)", "Bash"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Bash has been denied.",
  });
});

test("D-RG5-03: a PowerShell rule refuses the matching command with its own name", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("powershell", { command: "Remove-Item notes.txt" }),
    projectContext(),
    ["PowerShell(Remove-Item *)"],
    false,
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
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const refusal = await judge.late(call, projectContext(), ["Bash(rm *)"], false);

    // assert
    assert.strictEqual(refusal, undefined);
  });
}

/** A tool view that answers the source proof of `toolName` once with `proof`. */
function provingView(toolName: string, proof: Promise<AgentToolProof>): HookToolView {
  const view = mock<HookToolView>({ exactParams: true, name: "hook tool view" });
  when(() => view.agentToolProof(toolName))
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
    const view = provingView("subagent", Promise.resolve("own"));
    const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(RUNNER_CALL, quietContext(), [rule], false);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(view);
  });
}

test("D-RG4-02: an Agent limit refuses a subagent_launch call of pi-subagents", async () => {
  // arrange
  const view = provingView("subagent_launch", Promise.resolve("own"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    toolCall("subagent_launch", {}),
    quietContext(),
    ["Agent"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG5-04: an Agent limit refuses a subagent tool whose source proves nothing", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("unknown"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent"], false);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG4-01: an Agent limit passes a subagent tool from another source", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("foreign"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent"], false);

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
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(call, quietContext(), rules, false);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

for (const rule of ["Agent(demo:runner)", "Task(demo:runner)"]) {
  test(`D-RG5-03: the limit ${rule} refuses that agent type with its rule`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));
    const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(
      RUNNER_CALL,
      quietContext(),
      ["Agent(demo:reviewer)", rule],
      false,
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Agent type 'demo:runner' has been denied by permission rule '${rule}' from command.`,
    });
    verify(view);
  });
}

for (const { toolName, agent } of [
  { toolName: "subagent", agent: " demo:runner " },
  { toolName: "subagent", agent: "pi-claude-marketplace-demo-runner" },
  { toolName: "subagent_launch", agent: "demo:runner\n" },
  { toolName: "subagent_launch", agent: "pi-claude-marketplace-demo-runner" },
]) {
  test(`D-RG5-03: the limit Agent(demo:runner) refuses a ${toolName} call for ${JSON.stringify(agent)}, which pi-subagents starts as that agent`, async () => {
    // arrange
    const view = provingView(toolName, Promise.resolve("own"));
    const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(
      toolCall(toolName, { agent, task: "Run the tests." }),
      quietContext(),
      ["Agent(demo:runner)"],
      false,
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason:
        "Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.",
    });
    verify(view);
  });
}

test("D-RG5-03: the limit Agent(demo:review:security) refuses the alias of the agent in the plugin's review folder", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    toolCall("subagent", { agent: "pi-claude-marketplace-demo-review-security", task: "Check." }),
    quietContext(),
    ["Agent(demo:review:security)"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason:
      "Agent type 'demo:review:security' has been denied by permission rule 'Agent(demo:review:security)' from command.",
  });
  verify(view);
});

for (const { rule, agent } of [
  { rule: "Agent(demo:runner)", agent: "Demo:Runner" },
  { rule: "Agent(demo:runner)", agent: "pi-claude-marketplace-demo-other" },
  { rule: "Agent(demo:runner)", agent: 7 },
  { rule: "Agent(runner)", agent: "pi-claude-marketplace-runner" },
  { rule: "Agent(demo:../x)", agent: "pi-claude-marketplace-demo-../x" },
  { rule: "Agent(:runner)", agent: "pi-claude-marketplace--runner" },
]) {
  test(`D-RG5-03: the limit ${rule} passes a subagent call for ${JSON.stringify(agent)}, which pi-subagents does not start as that agent`, async () => {
    // arrange
    const view = quietView();
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(
      toolCall("subagent", { agent, task: "Run the tests." }),
      quietContext(),
      [rule],
      false,
    );

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

/** A Pi whose tool list the judge reads `times` times, listing `names`. */
function listingPiTimes(times: number, ...names: string[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenReturn(names.map((name) => toolInfo(name)))
    .times(times);
  return pi;
}

const TASKS_CALL = toolCall("subagent", {
  tasks: [
    { agent: "demo:reviewer", task: "Review." },
    { agent: " demo:runner ", task: "Run." },
  ],
});

for (const action of [
  "resume",
  " schedule.run ",
  "schedule.run-due",
  "schedule.create",
  "schedule.resume",
]) {
  test(`D-RG5-04: a whole Agent limit refuses the subagent action ${JSON.stringify(action)}, which starts a child with no subagent_launch call`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));
    const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(
      toolCall("subagent", { action, id: "run-1" }),
      quietContext(),
      ["Agent"],
      false,
    );

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(view);
  });
}

for (const { label, call } of [
  { label: "a tasks run", call: TASKS_CALL },
  { label: "a chain", call: toolCall("subagent", { chain: [{ agent: "demo:reviewer" }] }) },
  { label: "a named workflow", call: toolCall("subagent", { workflow: "review" }) },
]) {
  test(`D-RG5-04: a whole Agent limit refuses ${label} when Pi has no subagent_launch to ask before each child`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));
    const pi = listingPiTimes(2, "subagent");
    const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(call, quietContext(), ["Agent"], false);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    verify(pi);
    verify(view);
  });

  test(`D-RG5-04: a whole Agent limit leaves ${label} to the subagent_launch call before each child`, async () => {
    // arrange
    const view = quietView();
    const pi = listingPiTimes(1, "subagent", "subagent_launch");
    const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(call, quietContext(), ["Agent"], false);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(pi);
    verify(view);
  });
}

test("D-RG5-04: a whole Agent limit refuses a workflow when the read of Pi's tools throws", async () => {
  // arrange
  const view = quietView();
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getAllTools())
    .thenThrow(new Error("tools unreadable"))
    .times(2);
  const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    toolCall("subagent", { workflow: "review" }),
    quietContext(),
    ["Agent"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(pi);
});

for (const { label, call } of [
  { label: "a tasks run with one task for it", call: TASKS_CALL },
  {
    label: "a chain with a parallel group that names its file's alias",
    call: toolCall("subagent", {
      chain: [
        { agent: "demo:reviewer" },
        { parallel: [{ agent: "demo:other" }, { agent: "pi-claude-marketplace-demo-runner" }] },
      ],
    }),
  },
]) {
  test(`D-RG5-04: the limit Agent(demo:runner) refuses ${label}`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));
    const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(call, quietContext(), ["Agent(demo:runner)"], false);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason:
        "Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.",
    });
    verify(view);
  });
}

for (const { label, input } of [
  {
    label: "a chain whose steps name other agents or are not objects",
    input: { chain: ["demo:runner", { agent: "demo:other", parallel: "demo:runner" }, null] },
  },
  { label: "a resume that names no agent", input: { action: "resume", id: "run-1" } },
  { label: "a steer of a child", input: { action: "steer", id: "run-1", message: "m" } },
]) {
  test(`D-RG5-04: the limit Agent(demo:runner) passes ${label} and proves no source`, async () => {
    // arrange
    const view = quietView();
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(
      toolCall("subagent", input),
      quietContext(),
      ["Agent(demo:runner)"],
      false,
    );

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

test("D-RG5-04: the run whose limits could not reach a child refuses a resume of a child", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    toolCall("subagent", { action: "resume", id: "run-1" }),
    quietContext(),
    [],
    true,
  );

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG5-03: a whole Agent limit and an agent type rule give the whole-Agent text", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    RUNNER_CALL,
    quietContext(),
    ["Agent(demo:runner)", "Agent"],
    false,
  );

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
    const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent"], false);

    // assert
    assert.deepStrictEqual(refusal, AGENT_REFUSAL);
    assert.deepStrictEqual(diagnostics, [
      `[run-settings] source proof of subagent failed: ${kind}`,
    ]);
  });
}

test("D-RG4-01: a read of Pi's tools that throws refuses an Agent call with one debug line", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const view = quietView();
  const judge = createToolLimitJudge(
    failingPi(new RangeError("no session")),
    idleNames(),
    NO_INHERITED,
    { view },
  );

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Agent"], false);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  assert.deepStrictEqual(diagnostics, [
    "[run-settings] source proof of subagent failed: RangeError",
  ]);
  verify(view);
});

const ADAPTER_PONG = "mcp__plugin_demo_srv__pong";

/** The identity of a tool that no built-in MCP server serves. */
function adapterTool(piName: string): McpToolIdentity {
  return { piName, builtinServer: undefined };
}

/** A tool view that places `piName` once as `tool`. */
function placingView(piName: string, tool: McpToolIdentity): HookToolView {
  const view = mock<HookToolView>({ exactParams: true, name: "hook tool view" });
  when(() => view.identify(piName))
    .thenReturn(tool)
    .times(1);
  return view;
}

/** A tool view that answers once whether pi-mcp-adapter's proxy rule applies. */
function proxyView(applies: boolean): HookToolView {
  const view = mock<HookToolView>({ exactParams: true, name: "hook tool view" });
  when(() => view.proxyRuleApplies())
    .thenReturn(applies)
    .times(1);
  return view;
}

for (const { rule, toolName, tool } of [
  { rule: ADAPTER_PONG, toolName: ADAPTER_PONG, tool: adapterTool(ADAPTER_PONG) },
  { rule: "mcp__plugin_demo_srv", toolName: ADAPTER_PONG, tool: adapterTool(ADAPTER_PONG) },
  { rule: "mcp__plugin_demo_srv__*", toolName: ADAPTER_PONG, tool: adapterTool(ADAPTER_PONG) },
  {
    rule: "mcp__plugin_demo-x_srv__pong",
    toolName: "mcp__plugin_demo_x_srv__pong",
    tool: { piName: "mcp__plugin_demo_x_srv__pong", builtinServer: "plugin_demo-x_srv" },
  },
  {
    rule: "mcp__plugin_demo-x_srv",
    toolName: "mcp__plugin_demo_x_srv__pong",
    tool: { piName: "mcp__plugin_demo_x_srv__pong", builtinServer: "plugin_demo-x_srv" },
  },
]) {
  test(`FMRUN-02: the limit ${rule} refuses a direct call of ${toolName} before the hooks`, async () => {
    // arrange
    const view = placingView(toolName, tool);
    const judge = createToolLimitJudge(listingPi("read", toolName), idleNames(), NO_INHERITED, {
      view,
    });

    // act
    const refusal = await judge.early(toolCall(toolName, { text: "ping" }), quietContext(), [rule]);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Error: No such tool available: ${toolName}`,
    });
    verify(view);
  });
}

for (const { rule, toolName } of [
  { rule: "mcp__plugin_demo_srv__ping", toolName: ADAPTER_PONG },
  { rule: "mcp__plugin_demo_srv", toolName: "mcp__plugin_demo_srv2__ping" },
]) {
  test(`FMRUN-02: the limit ${rule} passes a direct call of ${toolName}`, async () => {
    // arrange
    const judge = createToolLimitJudge(listingPi(toolName), idleNames(), NO_INHERITED, {
      view: placingView(toolName, adapterTool(toolName)),
    });

    // act
    const refusal = await judge.early(toolCall(toolName, {}), quietContext(), [rule]);

    // assert
    assert.strictEqual(refusal, undefined);
  });
}

test("D-PG1-08: an MCP limit refuses the adapter's cut name of the tool it names", async () => {
  // arrange
  const rule = `mcp__plugin_demo_srv__${"long_tool_name_".repeat(5)}`;
  const cut = "mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_4398669b";
  const judge = createToolLimitJudge(listingPi(cut), idleNames(), NO_INHERITED, {
    view: placingView(cut, adapterTool(cut)),
  });

  // act
  const refusal = await judge.early(toolCall(cut, {}), quietContext(), [rule]);

  // assert
  assert.deepStrictEqual(refusal, { block: true, reason: `Error: No such tool available: ${cut}` });
});

test("FMRUN-02: a direct MCP call whose name Pi does not list passes, because Pi refuses it", async () => {
  // arrange
  const view = quietView();
  const judge = createToolLimitJudge(listingPi("read"), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PONG, {}), quietContext(), [ADAPTER_PONG]);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("FMRUN-02: a proxy call that names a limited tool Pi does not list is refused with that name", async () => {
  // arrange
  const view = proxyView(true);
  const judge = createToolLimitJudge(listingPi("mcp"), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.early(
    toolCall("mcp", { tool: ADAPTER_PONG, args: {} }),
    quietContext(),
    [ADAPTER_PONG],
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: `Error: No such tool available: ${ADAPTER_PONG}`,
  });
  verify(view);
});

for (const { label, call } of [
  { label: "a direct call", call: toolCall(ADAPTER_PONG, {}) },
  { label: "a proxy call", call: toolCall("mcp", { tool: ADAPTER_PONG }) },
]) {
  test(`FMRUN-02: a read of Pi's tools that throws rejects ${label} under an MCP limit`, async () => {
    // arrange
    const view = quietView();
    const judge = createToolLimitJudge(
      failingPi(new RangeError("no session")),
      idleNames(),
      NO_INHERITED,
      { view },
    );

    // act
    const judged = (): Promise<unknown> => judge.early(call, quietContext(), [ADAPTER_PONG]);

    // assert
    await assert.rejects(judged, RangeError);
    verify(view);
  });
}

for (const { label, call, rules } of [
  { label: "a call that is not MCP-shaped", call: WRITE_CALL, rules: [ADAPTER_PONG, "Write"] },
  { label: "an MCP call under no MCP limit", call: toolCall(ADAPTER_PONG, {}), rules: ["Write"] },
  {
    label: "a proxy call under no MCP limit",
    call: toolCall("mcp", { tool: ADAPTER_PONG }),
    rules: ["Agent"],
  },
]) {
  test(`FMRUN-02: the early judge passes ${label} and reads nothing from Pi`, async () => {
    // arrange
    const pi = quietPi();
    const view = quietView();
    const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.early(call, quietContext(), rules);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(pi);
    verify(view);
  });
}

test("FMRUN-02: the late judge refuses an MCP call that the hooks left with the early text", async () => {
  // arrange
  const judge = createToolLimitJudge(listingPi(ADAPTER_PONG), idleNames(), NO_INHERITED, {
    view: placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG)),
  });

  // act
  const refusal = await judge.late(
    toolCall(ADAPTER_PONG, {}),
    quietContext(),
    [ADAPTER_PONG],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: `Error: No such tool available: ${ADAPTER_PONG}`,
  });
});

test("MHK-02: a proxy-shaped call while the adapter's proxy rule does not apply is judged as a direct call", async () => {
  // arrange
  const name = "mcp__plugin_demo_srv";
  const view = proxyView(false);
  const judge = createToolLimitJudge(listingPi("read"), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.early(toolCall(name, { tool: "pong" }), quietContext(), [
    ADAPTER_PONG,
  ]);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

const LONG_TOOL_RULE = `mcp__plugin_demo_srv__${"long_tool_name_".repeat(5)}`;
const NO_SUCH_PONG = { block: true, reason: "Error: No such tool available: pong" };

for (const { rule, toolName, input, refusal } of [
  { rule: ADAPTER_PONG, toolName: "mcp", input: { tool: "pong" }, refusal: NO_SUCH_PONG },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: "plugin_demo_srv_" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "plugin_demo_srv__pong" },
    refusal: { block: true, reason: "Error: No such tool available: plugin_demo_srv__pong" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: ADAPTER_PONG },
    refusal: { block: true, reason: `Error: No such tool available: ${ADAPTER_PONG}` },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo-srv__pong" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo-srv__pong" },
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_4398669b" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_4398669b",
    },
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "plugin_demo_srv__long_tool_name_long_tool_name_long_too_1f072f77" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: plugin_demo_srv__long_tool_name_long_tool_name_long_too_1f072f77",
    },
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_00000000" },
    refusal: undefined,
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_sr_long_tool_name_long_tool_name_long_t_00000000" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp___mcpns_0123",
    input: { tool: "pong" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: 7 },
    refusal: { block: true, reason: "Error: No such tool available: 7" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "ping", server: 7 },
    refusal: {
      block: true,
      reason: "Error: No such tool available: ping",
    },
  },
  { rule: ADAPTER_PONG, toolName: "mcp", input: { tool: "ping" }, refusal: undefined },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: "plugin_demo_other_" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "plugin_demo_other__pong" },
    refusal: { block: true, reason: "Error: No such tool available: plugin_demo_other__pong" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_5f_demo_5f_srv_5f__pong" },
    refusal: {
      block: true,
      reason: "Error: No such tool available: mcp__plugin_5f_demo_5f_srv_5f__pong",
    },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong", server: "plugin_demo_srv_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_srv__files__read",
    toolName: "mcp",
    input: { tool: "files__read" },
    refusal: { block: true, reason: "Error: No such tool available: files__read" },
  },
  {
    rule: "mcp__plugin_demo_srv__mcp__plugin_demo_other__pong",
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo_other__pong" },
  },
  {
    rule: "mcp__plugin_demo_srv__do_it",
    toolName: "mcp",
    input: { tool: "do it" },
    refusal: { block: true, reason: "Error: No such tool available: do it" },
  },
  {
    rule: `mcp__plugin_demo_${"s".repeat(60)}__pong`,
    toolName: "mcp",
    input: { tool: `mcp__plugin_demo_${"s".repeat(38)}_eaf3d36a` },
    refusal: {
      block: true,
      reason: `Error: No such tool available: mcp__plugin_demo_${"s".repeat(38)}_eaf3d36a`,
    },
  },
  {
    rule: `mcp__plugin_demo_${"s".repeat(60)}__pong`,
    toolName: "mcp",
    input: { tool: `mcp__plugin_demo_${"s".repeat(38)}_0123abcd` },
    refusal: undefined,
  },
  {
    rule: `mcp__plugin_demo-x_srv__${"long-tool-name-".repeat(5)}`,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo-x_srv__long_tool_name_long_tool_name_l_b780a5ca" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: mcp__plugin_demo-x_srv__long_tool_name_long_tool_name_l_b780a5ca",
    },
  },
  {
    rule: `mcp__plugin_demo-x_srv__${"long-tool-name-".repeat(5)}`,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_x_srv__long_tool_name_long_tool_name_l_0a8f1429" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: mcp__plugin_demo_x_srv__long_tool_name_long_tool_name_l_0a8f1429",
    },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv__ping" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_other_",
    input: { tool: "pong" },
    refusal: undefined,
  },
  {
    rule: `mcp__plugin_demo_${"s".repeat(60)}`,
    toolName: "mcp",
    input: { tool: `mcp__plugin_demo_${"s".repeat(38)}_0123abcd` },
    refusal: {
      block: true,
      reason: `Error: No such tool available: mcp__plugin_demo_${"s".repeat(38)}_0123abcd`,
    },
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "ping" },
    refusal: { block: true, reason: "Error: No such tool available: ping" },
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "ping", server: "plugin_demo_srv2_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv2__ping" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo_srv2__ping" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong", action: "x" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong", action: "x" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong", action: null, server: "plugin_demo_other_" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: "" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: null },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "files__read" },
    refusal: { block: true, reason: "Error: No such tool available: files__read" },
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo_other__pong" },
  },
]) {
  test(`D-RG5-03: the limit ${rule} answers the proxy call ${toolName} ${JSON.stringify(input)}`, async () => {
    // arrange
    const judge = createToolLimitJudge(listingPi(toolName), idleNames(), NO_INHERITED, {
      view: proxyView(true),
    });

    // act
    const judged = await judge.early(toolCall(toolName, input), quietContext(), [rule]);

    // assert
    assert.deepStrictEqual(judged, refusal);
  });
}

for (const input of [
  { tool: "pong", action: "status" },
  { tool: "pong", action: "" },
  { tool: "pong", action: null },
  { tool: "pong", cancelTask: "plugin_demo_srv_/task-1" },
  { tool: "" },
  { tool: null },
  { tool: 0 },
]) {
  test(`D-RG5-03: a limit passes the gateway input ${JSON.stringify(input)}, which calls no tool, and reads nothing from Pi`, async () => {
    // arrange
    const pi = quietPi();
    const view = quietView();
    const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.early(toolCall("mcp", input), quietContext(), [ADAPTER_PONG]);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(pi);
    verify(view);
  });
}

for (const input of [{ tool: "" }, { tool: 7 }, { args: {} }]) {
  test(`D-RG5-03: a limit judges a namespace proxy input ${JSON.stringify(input)}, which calls no tool, as a direct call`, async () => {
    // arrange
    const name = "mcp__plugin_demo_srv_";
    const view = placingView(name, adapterTool(name));
    const judge = createToolLimitJudge(listingPi(name), idleNames(), NO_INHERITED, { view });

    // act
    const refusal = await judge.early(toolCall(name, input), quietContext(), [
      "mcp__plugin_demo_srv",
    ]);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

test("D-RG5-03: a proxy call that another tool made is judged as the model's own call", async () => {
  // arrange
  const judge = createToolLimitJudge(listingPi("mcp"), idleNames(), NO_INHERITED, {
    view: proxyView(true),
  });
  const call: ToolCallEvent = { ...toolCall("mcp", { tool: "pong" }), parentToolCallId: "outer" };

  // act
  const refusal = await judge.early(call, quietContext(), [ADAPTER_PONG]);

  // assert
  assert.deepStrictEqual(refusal, NO_SUCH_PONG);
});

for (const { label, input, refusal } of [
  {
    label: "a rewrite that drops the other server",
    input: { tool: "echo" },
    refusal: { block: true, reason: "Error: No such tool available: echo" },
  },
  {
    label: "a rewrite that names the other server",
    input: { tool: "echo", server: "plugin_limitdemo_spare_" },
    refusal: undefined,
  },
]) {
  test(`D-RG5-03: the late judge answers ${label} with the early text`, async () => {
    // arrange
    const judge = createToolLimitJudge(listingPi("mcp"), idleNames(), NO_INHERITED, {
      view: proxyView(true),
    });

    // act
    const judged = await judge.late(
      toolCall("mcp", input),
      quietContext(),
      ["mcp__plugin_limitdemo_stub__echo"],
      false,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
  });
}

type PiCommand = ReturnType<ExtensionAPI["getCommands"]>[number];

const STAGED_REVIEW = "/project/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md";

function skillCommand(name: string, file: string): PiCommand {
  return {
    name,
    source: "skill",
    sourceInfo: { path: file, source: "extension", scope: "temporary", origin: "top-level" },
  };
}

const REVIEW_COMMAND = skillCommand("skill:demo-review", STAGED_REVIEW);

/** A Pi whose command list the judge reads once. */
function commandsPi(...commands: PiCommand[]): ExtensionAPI {
  const pi = mock<ExtensionAPI>({ exactParams: true, name: "extension API" });
  when(() => pi.getCommands())
    .thenReturn(commands)
    .times(1);
  return pi;
}

/**
 * A plugin name table that the judge reads once for the trusted project,
 * mapping `skills`, and the Pi names of commands to their Claude-form names.
 */
function namesOf(
  skills: Record<string, string>,
  commands: Record<string, string> = {},
): Pick<PluginNamesCache, "get"> {
  const names = mock<Pick<PluginNamesCache, "get">>({ exactParams: true, name: "plugin names" });
  when(() => names.get("/project", true))
    .thenResolve({
      aliases: new Map(),
      skills: new Map(Object.entries(skills)),
      commands: new Set(Object.keys(commands)),
      commandClaudeNames: new Map(Object.entries(commands)),
    })
    .times(1);
  return names;
}

/** A context whose directory the judge reads once, and its trust `trust` times. */
function readContext(trust: number): ExtensionContext {
  const ctx = projectContext();
  if (trust > 0) {
    when(() => ctx.isProjectTrusted())
      .thenReturn(true)
      .times(trust);
  }

  return ctx;
}

const SKILL_DENIED = { block: true, reason: "Permission to use Skill has been denied." };
const SKILL_BLOCKED = { block: true, reason: "Skill execution blocked by permission rules" };

for (const rule of ["Skill", "Skill()", "Skill(*)", "Skill(demo:review"]) {
  test(`FMRUN-02: the limit ${rule} refuses a run_plugin_command call with the text of the whole tool`, async () => {
    // arrange
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const refusal = await judge.late(
      toolCall("run_plugin_command", { command: "demo:deploy" }),
      quietContext(),
      [rule],
      false,
    );

    // assert
    assert.deepStrictEqual(refusal, SKILL_DENIED);
  });
}

test("FMRUN-02: the limit Skill refuses a read of a staged SKILL.md without reading the name table", async () => {
  // arrange
  const pi = commandsPi(REVIEW_COMMAND);
  const ctx = projectContext();
  const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("read", { path: STAGED_REVIEW }),
    ctx,
    ["Skill"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_DENIED);
  verify(pi);
  verify(ctx);
});

test("FMRUN-02: the whole Skill limit refuses before a name limit, with its own text", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("run_plugin_command", { command: "demo:review" }),
    quietContext(),
    ["Skill(demo:review)", "Skill"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_DENIED);
});

for (const { rule, command, refusal, claudeName } of [
  { rule: "Skill(demo:review)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review)", command: "/demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review)", command: "demo:other", refusal: undefined },
  { rule: "Skill(demo:review *)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review *)", command: "demo:other", refusal: undefined },
  { rule: "Skill(demo:*)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:*)", command: "demo:revert", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:rev:*)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:rev:*)", command: "demo:revert", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:rev*)", command: "demo:review", refusal: undefined },
  { rule: "Skill(demo:rev*)", command: "demo:revert", refusal: undefined },
  { rule: "Skill(demo:review:*)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(demo:review:*)", command: "demo:revert", refusal: undefined },
  { rule: "Skill(review)", command: "demo:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(review)", command: "other:review", refusal: SKILL_BLOCKED },
  { rule: "Skill(review)", command: "demo:revert", refusal: undefined },
  {
    rule: "Skill(demo:demo-lint)",
    command: "demo:lint",
    claudeName: "demo:demo-lint",
    refusal: SKILL_BLOCKED,
  },
  {
    rule: "Skill(demo:lint)",
    command: "demo:lint",
    claudeName: "demo:demo-lint",
    refusal: undefined,
  },
  {
    rule: "Skill(demo:deploy)",
    command: "demo.deploy",
    claudeName: "demo:deploy",
    refusal: SKILL_BLOCKED,
  },
  {
    rule: "Skill(demo:fancy)",
    command: "demo:ship",
    claudeName: "demo:fancy",
    refusal: SKILL_BLOCKED,
  },
  {
    rule: "Skill(demo:ship)",
    command: "demo:ship",
    claudeName: "demo:fancy",
    refusal: undefined,
  },
  {
    rule: "Skill(fancy)",
    command: "/demo:ship",
    claudeName: "demo:fancy",
    refusal: SKILL_BLOCKED,
  },
]) {
  test(`FMRUN-02: the limit ${rule} answers a run_plugin_command call of ${command}, whose Claude-form name is ${claudeName ?? "its Pi name"}`, async () => {
    // arrange
    const names = namesOf(
      {},
      claudeName === undefined ? {} : { [command.replace(/^\//, "")]: claudeName },
    );
    const judge = createToolLimitJudge(quietPi(), names, NO_INHERITED);

    // act
    const judged = await judge.late(
      toolCall("run_plugin_command", { command }),
      readContext(1),
      [rule],
      false,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(names);
  });
}

test("FMRUN-02: a name limit passes a run_plugin_command call whose command is not a string", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const judged = await judge.late(
    toolCall("run_plugin_command", { command: 7 }),
    quietContext(),
    ["Skill(demo:review)"],
    false,
  );

  // assert
  assert.strictEqual(judged, undefined);
});

for (const { label, requested, home } of [
  { label: "the plain path", requested: STAGED_REVIEW, home: "/home/ada" },
  { label: "a path with @", requested: `@${STAGED_REVIEW}`, home: "/home/ada" },
  {
    label: "a path with ~",
    requested: "~/.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md",
    home: "/project",
  },
  {
    label: "a path with ..",
    requested: "/project/sub/../.pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md",
    home: "/home/ada",
  },
  {
    label: "a relative path",
    requested: ".pi/pi-claude-marketplace/resources/skills/demo-review/SKILL.md",
    home: "/home/ada",
  },
]) {
  test(`FMRUN-02: the limit Skill(demo:review) refuses a read of the staged demo:review SKILL.md by ${label}`, async () => {
    // arrange
    const pi = commandsPi(REVIEW_COMMAND);
    const names = namesOf({ "demo-review": "demo:review" });
    const ctx = readContext(1);
    const judge = createToolLimitJudge(pi, names, NO_INHERITED, { home: () => home });

    // act
    const refusal = await judge.late(
      toolCall("read", { path: requested }),
      ctx,
      ["Skill(demo:review)"],
      false,
    );

    // assert
    assert.deepStrictEqual(refusal, SKILL_BLOCKED);
    verify(pi);
    verify(names);
    verify(ctx);
  });
}

for (const { rule, claudeName } of [
  { rule: "Skill(demo:other)", claudeName: "demo:review" },
  { rule: "Skill(demo:review)", claudeName: undefined },
]) {
  test(`FMRUN-02: the limit ${rule} passes a read of a staged SKILL.md named ${String(claudeName)}`, async () => {
    // arrange
    const pi = commandsPi(REVIEW_COMMAND);
    const names = namesOf(claudeName === undefined ? {} : { "demo-review": claudeName });
    const ctx = readContext(1);
    const judge = createToolLimitJudge(pi, names, NO_INHERITED);

    // act
    const judged = await judge.late(toolCall("read", { path: STAGED_REVIEW }), ctx, [rule], false);

    // assert
    assert.strictEqual(judged, undefined);
    verify(names);
  });
}

test("FMRUN-02: a Skill limit passes a read of one of Pi's own skills", async () => {
  // arrange
  const own = "/project/.pi/skills/review/SKILL.md";
  const pi = commandsPi(skillCommand("skill:review", own));
  const ctx = projectContext();
  const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED);

  // act
  const judged = await judge.late(toolCall("read", { path: own }), ctx, ["Skill"], false);

  // assert
  assert.strictEqual(judged, undefined);
  verify(pi);
  verify(ctx);
});

test("FMRUN-02: a Skill limit passes a read of another file of a staged skill without reading Pi's commands", async () => {
  // arrange
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const judged = await judge.late(
    toolCall("read", {
      path: "/project/.pi/pi-claude-marketplace/resources/skills/demo-review/notes.md",
    }),
    ctx,
    ["Skill"],
    false,
  );

  // assert
  assert.strictEqual(judged, undefined);
  verify(ctx);
});

for (const { label, call } of [
  { label: "a bash call", call: toolCall("bash", { command: "cat SKILL.md" }) },
  { label: "a read whose path is not a string", call: toolCall("read", { path: 7 }) },
]) {
  test(`FMRUN-02: a Skill limit passes ${label} without reading anything`, async () => {
    // arrange
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const judged = await judge.late(call, quietContext(), ["Skill"], false);

    // assert
    assert.strictEqual(judged, undefined);
  });
}

test("FMRUN-02: a name table that fails to load under a Skill name limit rejects the judge", async () => {
  // arrange
  const names = mock<Pick<PluginNamesCache, "get">>({ exactParams: true, name: "plugin names" });
  when(() => names.get("/project", true))
    .thenReject(new RangeError("state unreadable"))
    .times(1);
  const judge = createToolLimitJudge(commandsPi(REVIEW_COMMAND), names, NO_INHERITED);

  // act & assert
  await assert.rejects(
    judge.late(
      toolCall("read", { path: STAGED_REVIEW }),
      readContext(1),
      ["Skill(demo:review)"],
      false,
    ),
    RangeError,
  );
});

/** What a background child inherited: the rules `rules`. */
function inheritedRules(...rules: string[]): ChildLimits {
  return { kind: "rules", rules };
}

/** The text of a tool that a child's inherited rules take away, naming `name`. */
function disabledInChild(name: string): { block: boolean; reason: string } {
  return {
    block: true,
    reason: `Error: No such tool available: ${name}. ${name} is disabled for this session, in subagents as well as here.`,
  };
}

const INHERITED_UNREADABLE = {
  block: true,
  reason: "The inherited tool limits cannot be read, so every tool call is refused.",
};

for (const { label, inherited, inherits } of [
  { label: "no inherited limit", inherited: NO_INHERITED, inherits: false },
  { label: "an empty inherited list", inherited: inheritedRules(), inherits: false },
  { label: "one inherited rule", inherited: inheritedRules("Write"), inherits: true },
  {
    label: "an unreadable inherited value",
    inherited: { kind: "unreadable" } as const,
    inherits: true,
  },
]) {
  test(`D-RG5-07: the judge of ${label} answers ${String(inherits)} to whether it inherits limits`, () => {
    // arrange
    const judge = createToolLimitJudge(quietPi(), idleNames(), inherited);

    // act
    const answer = judge.inheritsLimits();

    // assert
    assert.strictEqual(answer, inherits);
  });
}

for (const call of [
  toolCall("read", { path: "notes.txt" }),
  toolCall("bash", { command: "ls" }),
  toolCall(ADAPTER_PONG, {}),
  RUNNER_CALL,
]) {
  test(`D-RG5-04: an unreadable inherited value refuses a ${call.toolName} call before the hooks and reads nothing`, async () => {
    // arrange
    const pi = quietPi();
    const view = quietView();
    const ctx = quietContext();
    const judge = createToolLimitJudge(pi, idleNames(), { kind: "unreadable" }, { view });

    // act
    const refusal = await judge.early(call, ctx, []);

    // assert
    assert.deepStrictEqual(refusal, INHERITED_UNREADABLE);
    verify(pi);
    verify(view);
    verify(ctx);
  });
}

test("D-RG5-07: an inherited Write refuses a write call before the hooks with the child text", async () => {
  // arrange
  const pi = quietPi();
  const ctx = quietContext();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Write"));

  // act
  const refusal = await judge.early(WRITE_CALL, ctx, []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("write"));
  verify(pi);
  verify(ctx);
});

test("D-RG5-07: an inherited Write passes a read call before the hooks", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Write"));

  // act
  const refusal = await judge.early(toolCall("read", { path: "notes.txt" }), quietContext(), []);

  // assert
  assert.strictEqual(refusal, undefined);
});

test("D-RG5-07: an inherited Skill refuses a run_plugin_command call before the hooks with the child text", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.early(
    toolCall("run_plugin_command", { command: "demo:deploy" }),
    quietContext(),
    [],
  );

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("run_plugin_command"));
});

test("D-RG5-07: an inherited Skill refuses a read of a staged SKILL.md before the hooks with the child text", async () => {
  // arrange
  const pi = commandsPi(REVIEW_COMMAND);
  const ctx = projectContext();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.early(toolCall("read", { path: STAGED_REVIEW }), ctx, []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("read"));
  verify(pi);
  verify(ctx);
});

test("D-RG5-07: an inherited Skill passes a read of another file before the hooks", async () => {
  // arrange
  const pi = quietPi();
  const ctx = projectContext();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.early(toolCall("read", { path: "notes.txt" }), ctx, []);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(pi);
});

for (const rule of ["Agent", "Task"]) {
  test(`D-RG5-07: an inherited ${rule} refuses a call of pi-subagents' subagent before the hooks with the child text`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));
    const judge = createToolLimitJudge(listingPi(), idleNames(), inheritedRules(rule), { view });

    // act
    const refusal = await judge.early(RUNNER_CALL, quietContext(), []);

    // assert
    assert.deepStrictEqual(refusal, disabledInChild("subagent"));
    verify(view);
  });
}

test("D-RG5-07: an inherited Agent refuses a resume of a child before the hooks with the child text", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.early(
    toolCall("subagent", { action: "resume", id: "run-1" }),
    quietContext(),
    [],
  );

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("subagent"));
  verify(view);
});

test("D-RG5-04: an inherited Agent refuses a subagent tool whose source proves nothing", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("unknown"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.early(RUNNER_CALL, quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("subagent"));
  verify(view);
});

test("D-RG4-01: an inherited Agent passes a subagent tool from another source", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("foreign"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.early(RUNNER_CALL, quietContext(), []);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("D-RG5-07: an inherited Agent passes a call that starts no child and proves no source", async () => {
  // arrange
  const pi = quietPi();
  const view = quietView();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.early(toolCall("read", { path: "notes.txt" }), quietContext(), []);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(pi);
  verify(view);
});

test("D-RG5-07: an inherited MCP rule refuses a direct call before the hooks with the child text", async () => {
  // arrange
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(
    listingPi("read", ADAPTER_PONG),
    idleNames(),
    inheritedRules("mcp__plugin_demo_srv"),
    { view },
  );

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PONG, {}), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild(ADAPTER_PONG));
  verify(view);
});

test("D-RG5-07: the record's MCP rule beside inherited rules keeps the main text", async () => {
  // arrange
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(
    listingPi("read", ADAPTER_PONG),
    idleNames(),
    inheritedRules("Write"),
    { view },
  );

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PONG, {}), quietContext(), [ADAPTER_PONG]);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: `Error: No such tool available: ${ADAPTER_PONG}`,
  });
});

test("D-RG5-07: the late judge refuses an inherited Bash(rm *) command with the main text", async () => {
  // arrange
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Bash(rm *)"));

  // act
  const refusal = await judge.late(toolCall("bash", { command: "rm -f x" }), ctx, [], false);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Bash with command rm -f x has been denied.",
  });
  verify(ctx);
});

test("D-RG5-07: the late judge leaves an inherited whole built-in tool to the early judge", async () => {
  // arrange
  const pi = quietPi();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Write", "Skill", "Agent"));

  // act
  const refusal = await judge.late(WRITE_CALL, quietContext(), [], false);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(pi);
});

for (const rule of ["Agent", "Task"]) {
  test(`D-RG5-07: the late judge refuses a hook's rewrite into a child start under an inherited ${rule} with the child text`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));
    const judge = createToolLimitJudge(listingPi(), idleNames(), inheritedRules(rule), { view });

    // act
    const refusal = await judge.late(RUNNER_CALL, quietContext(), [], false);

    // assert
    assert.deepStrictEqual(refusal, disabledInChild("subagent"));
    verify(view);
  });
}

test("D-RG4-01: the late judge passes a hook's rewrite into a subagent tool from another source under an inherited Agent", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("foreign"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), [], false);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("D-RG5-07: the late judge passes a subagent call that starts no child under an inherited Agent and proves no source", async () => {
  // arrange
  const pi = quietPi();
  const view = quietView();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.late(
    toolCall("subagent", { action: "list" }),
    quietContext(),
    [],
    false,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(pi);
  verify(view);
});

test("D-RG5-07: the late judge refuses a hook's rewrite into a read of a staged SKILL.md under an inherited Skill with the child text", async () => {
  // arrange
  const pi = commandsPi(REVIEW_COMMAND);
  const ctx = projectContext();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.late(toolCall("read", { path: STAGED_REVIEW }), ctx, [], false);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("read"));
  verify(pi);
  verify(ctx);
});

test("D-RG5-07: the late judge refuses a run_plugin_command call under an inherited Skill with the child text", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.late(
    toolCall("run_plugin_command", { command: "demo:deploy" }),
    quietContext(),
    [],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("run_plugin_command"));
});

test("D-RG5-07: an inherited whole Skill refuses before the record's Skill(<name>) in the late judge", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.late(
    toolCall("run_plugin_command", { command: "demo:deploy" }),
    quietContext(),
    ["Skill(deploy)"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("run_plugin_command"));
});

test("D-RG5-07: the late judge passes a read of another file under an inherited Skill", async () => {
  // arrange
  const pi = quietPi();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.late(
    toolCall("read", { path: "notes.txt" }),
    projectContext(),
    [],
    false,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(pi);
});

test("D-RG5-07: the late judge refuses an inherited Agent(<type>) with the main text", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));
  const judge = createToolLimitJudge(
    listingPi(),
    idleNames(),
    inheritedRules("Agent(demo:runner)"),
    { view },
  );

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), [], false);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason:
      "Agent type 'demo:runner' has been denied by permission rule 'Agent(demo:runner)' from command.",
  });
  verify(view);
});

test("D-RG5-07: the late judge refuses an inherited Skill(<name>) with the main text", async () => {
  // arrange
  const names = namesOf({});
  const judge = createToolLimitJudge(quietPi(), names, inheritedRules("Skill(deploy)"));

  // act
  const refusal = await judge.late(
    toolCall("run_plugin_command", { command: "demo:deploy" }),
    readContext(1),
    [],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_BLOCKED);
  verify(names);
});

test("D-RG5-07: the late judge refuses a direct call of an inherited MCP tool with the child text", async () => {
  // arrange
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(
    listingPi("read", ADAPTER_PONG),
    idleNames(),
    inheritedRules(ADAPTER_PONG),
    { view },
  );

  // act
  const refusal = await judge.late(toolCall(ADAPTER_PONG, {}), quietContext(), [], false);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild(ADAPTER_PONG));
  verify(view);
});

test("D-RG5-07: an inherited path rule refuses a read before the hooks with the path text", async () => {
  // arrange
  const ctx = projectContext(2);
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Read(./a.txt)"));

  // act
  const refusal = await judge.early(toolCall("read", { path: "a.txt" }), ctx, []);

  // assert
  assert.deepStrictEqual(refusal, PATH_DENIED);
  verify(ctx);
});

const ADAPTER_PING = "mcp__plugin_demo_srv__ping";

test("D-RG5-07: an inherited path rule refuses a hook's rewrite into the path with the two lines of the rewrite text", async () => {
  // arrange
  const ctx = projectContext(2);
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Read(./a.txt)"));

  // act
  const refusal = await judge.late(toolCall("read", { path: "a.txt" }), ctx, [], false);

  // assert
  assert.deepStrictEqual(refusal, rewriteDenied("Read"));
  verify(ctx);
});

test(`D-RG5-07: an inherited ${ADAPTER_PING} refuses a direct call before the hooks with the child text`, async () => {
  // arrange
  const view = placingView(ADAPTER_PING, adapterTool(ADAPTER_PING));
  const judge = createToolLimitJudge(
    listingPi("read", ADAPTER_PING),
    idleNames(),
    inheritedRules(ADAPTER_PING),
    { view },
  );

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PING, {}), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild(ADAPTER_PING));
  verify(view);
});

test(`D-RG5-07: an inherited ${ADAPTER_PING} refuses a proxy call before the hooks with the child text naming the proxied tool`, async () => {
  // arrange
  const view = proxyView(true);
  const judge = createToolLimitJudge(listingPi("mcp"), idleNames(), inheritedRules(ADAPTER_PING), {
    view,
  });

  // act
  const refusal = await judge.early(toolCall("mcp", { tool: "ping" }), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("ping"));
  verify(view);
});

test("D-RG5-07: a child's record limits use the main texts and add to the inherited ones", async () => {
  // arrange
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Write"));
  const bash = toolCall("bash", { command: "ls" });

  // act
  const judged = [
    await judge.early(WRITE_CALL, quietContext(), ["Bash"]),
    await judge.early(bash, quietContext(), ["Bash"]),
    await judge.late(bash, quietContext(), ["Bash"], false),
  ];

  // assert
  assert.deepStrictEqual(judged, [
    disabledInChild("write"),
    undefined,
    { block: true, reason: "Permission to use Bash has been denied." },
  ]);
});

test("D-RG5-07: while the run's limits are too large for the variable, the late judge refuses an Agent call", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Write"], true);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG4-01: while the run's limits are too large for the variable, a subagent tool from another source passes", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("foreign"));
  const judge = createToolLimitJudge(listingPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Write"], true);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("D-RG5-07: while the run's limits are too large for the variable, a call that starts no child is judged by the rules alone", async () => {
  // arrange
  const pi = quietPi();
  const view = quietView();
  const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    toolCall("read", { path: "notes.txt" }),
    quietContext(),
    ["Write"],
    true,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(pi);
  verify(view);
});
