import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import { mkdir, mkdtemp, realpath, rm, symlink, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";

import { mock, verify, when } from "strong-mock";

import { createToolLimitJudge } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { adapterCommand, adapterProxyTool, toolInfo } from "../../platform/pi-inventory-seed.ts";

import {
  ADAPTER_PONG,
  adapterTool,
  AGENT_REFUSAL,
  commandsPi,
  failingPi,
  idleNames,
  listingPi,
  namesOf,
  placingView,
  projectContext,
  provingView,
  proxyView,
  quietContext,
  quietPi,
  quietView,
  readContext,
  REVIEW_COMMAND,
  RUNNER_CALL,
  SKILL_BLOCKED,
  STAGED_REVIEW,
  toolCall,
  workflowView,
} from "./tool-call-doubles.ts";

import type { ChildLimits } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/child-limits.ts";
import type { PiTools } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts";
import type { PluginNamesCache } from "../../../extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts";
import type { ExtensionContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const NO_INHERITED: ChildLimits = { kind: "none" };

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

test("resolves inherited rules from the parent and the read operand from the child", async () => {
  // arrange
  const ctx = projectContext(6);
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Read(./private)"), {
    inheritedCwd: "/parent",
  });
  const rules = ["Read(./own)"];

  // act
  const refusals = [
    await judge.early(toolCall("read", { path: "../parent/private" }), ctx, rules),
    await judge.early(toolCall("read", { path: "private" }), ctx, rules),
    await judge.early(toolCall("read", { path: "own" }), ctx, rules),
  ];

  // assert
  assert.deepStrictEqual(refusals, [PATH_DENIED, undefined, PATH_DENIED]);
  verify(ctx);
});

/** The refusal of a call that changes a file under a `Read` rule. */
function readRuleDenied(change: string): { block: boolean; reason: string } {
  return {
    block: true,
    reason: `File is covered by a Read deny rule in your permission settings and cannot be ${change}.`,
  };
}

/** The text of a path rule that a hook's rewrite broke, naming `claudeName`. */
function rewriteDenied(
  claudeName: string,
  denial: string = PATH_DENIED.reason,
): { block: boolean; reason: string } {
  return {
    block: true,
    reason: `PreToolUse hook for ${claudeName} returned updatedInput that the tool refused: ${denial}\nThe tool input from the model was valid; the hook's rewrite of it was not.`,
  };
}

test("a search without a path uses the session directory", async () => {
  // arrange
  const ctx = projectContext(2);
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const judged = await judge.early(toolCall("grep", { pattern: "key" }), ctx, ["Read(//project)"]);

  // assert
  assert.deepStrictEqual(judged, PATH_DENIED);
  verify(ctx);
});

test("a path rule reads no file metadata for an unrelated Bash command", async (t) => {
  // arrange
  const realpathSpy = t.mock.method(fs, "realpath");
  const lstatSpy = t.mock.method(fs, "lstat");
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const judged = await judge.early(toolCall("bash", { command: "pwd" }), ctx, ["Read(/private)"]);

  // assert
  assert.strictEqual(judged, undefined);
  assert.strictEqual(realpathSpy.mock.callCount(), 0);
  assert.strictEqual(lstatSpy.mock.callCount(), 0);
  verify(ctx);
});

async function linkProject(t: TestContext, reads: number) {
  const project = await mkdtemp(join(tmpdir(), "tool-limits-"));
  t.after(() => rm(project, { recursive: true, force: true }));
  const root = await realpath(project);
  const ctx = quietContext();
  when(() => ctx.cwd)
    .thenReturn(root)
    .times(reads);
  return { root, ctx };
}

test("Bash cannot read a linked file under an inherited Read rule", async (t) => {
  // arrange
  const { root, ctx } = await linkProject(t, 2);
  await writeFile(join(root, "private"), "secret");
  await symlink("private", join(root, "alias"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Read(./private)"));
  const call = toolCall("bash", { command: "cat /dev/null open alias" });

  // act
  const judged = await judge.early(call, ctx, ["Read(./other)"]);

  // assert
  assert.deepStrictEqual(judged, PATH_DENIED);
  verify(ctx);
});

for (const [command, rule] of [
  ["cat alias/../key", "Read(/private/**)"],
  ["printf text >alias/../new", "Edit(/private/**)"],
] as const) {
  test(`Bash follows a directory link before the parent step in ${command}`, async (t) => {
    // arrange
    const { root, ctx } = await linkProject(t, 2);
    await mkdir(join(root, "private", "subdir"), { recursive: true });
    await writeFile(join(root, "private", "key"), "secret");
    await symlink("private/subdir", join(root, "alias"), "dir");
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const refusal = await judge.early(toolCall("bash", { command }), ctx, [rule]);

    // assert
    assert.deepStrictEqual(refusal, PATH_DENIED);
    verify(ctx);
  });
}

test("a hook cannot redirect Bash output into a linked directory under an Edit rule", async (t) => {
  // arrange
  const { root, ctx } = await linkProject(t, 4);
  await mkdir(join(root, "private"));
  await symlink("private", join(root, "alias"), "dir");
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Edit(/private/**)"));
  const rules = ["Read(./other)"];
  const original = toolCall("bash", { command: "cat open >copy" });
  const rewrite = toolCall("bash", { command: "cat open >alias/new" });

  // act
  const early = await judge.early(original, ctx, rules);
  const late = await judge.late(rewrite, ctx, rules, false);

  // assert
  assert.strictEqual(early, undefined);
  assert.deepStrictEqual(late, rewriteDenied("Bash"));
  verify(ctx);
});

for (const { rules, refusal } of [
  { rules: ["Read(target)", "Edit(alias)"], refusal: readRuleDenied("written") },
  { rules: ["Edit(target)", "Read(alias)"], refusal: PATH_DENIED },
  { rules: ["Read(alias)", "Edit(target)"], refusal: readRuleDenied("written") },
  { rules: ["Edit(alias)", "Read(target)"], refusal: PATH_DENIED },
]) {
  test(`a write through a link takes its refusal from ${rules[0]} before ${rules[1]}`, async (t) => {
    // arrange
    const { root, ctx } = await linkProject(t, 2);
    await writeFile(join(root, "target"), "private");
    await symlink("target", join(root, "alias"));
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);
    const call = toolCall("write", { path: "alias", content: "changed" });

    // act
    const judged = await judge.early(call, ctx, rules);

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(ctx);
  });
}

test("an inherited rule refuses a new file below a linked directory", async (t) => {
  // arrange
  const { root, ctx } = await linkProject(t, 2);
  await mkdir(join(root, "private"));
  await symlink("private", join(root, "alias"), "dir");
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Read(/private/**)"));
  const call = toolCall("write", { path: "alias/new/key", content: "secret" });

  // act
  const judged = await judge.early(call, ctx, []);

  // assert
  assert.deepStrictEqual(judged, readRuleDenied("written"));
  verify(ctx);
});

test("the late judge checks where a link points after a hook runs", async (t) => {
  // arrange
  const { root, ctx } = await linkProject(t, 4);
  await writeFile(join(root, "safe"), "open");
  await writeFile(join(root, "private"), "secret");
  const alias = join(root, "alias");
  await symlink("safe", alias);
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);
  const call = toolCall("read", { path: "alias" });
  const rules = ["Read(private)"];

  // act
  const early = await judge.early(call, ctx, rules);
  await unlink(alias);
  await symlink("private", alias);
  const late = await judge.late(call, ctx, rules, false);

  // assert
  assert.strictEqual(early, undefined);
  assert.deepStrictEqual(late, rewriteDenied("Read"));
  verify(ctx);
});

for (const { rule, call, reads, refusal } of [
  {
    rule: "Read(./a.txt)",
    call: toolCall("bash", { command: "sort <a.txt" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Edit(./a.txt)",
    call: toolCall("bash", { command: "echo x | tee open a.txt" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("bash", { command: "cat @a.txt >a.txt" }),
    reads: 2,
    refusal: undefined,
  },
  {
    rule: "Edit(./a.txt)",
    call: toolCall("bash", { command: "cat a.txt >open" }),
    reads: 2,
    refusal: undefined,
  },
  {
    rule: "Write(./a.txt)",
    call: toolCall("bash", { command: "echo x >a.txt" }),
    reads: 1,
    refusal: undefined,
  },
  {
    rule: "Edit(//dev/null)",
    call: toolCall("bash", { command: "printf ok 2>/dev/null" }),
    reads: 1,
    refusal: undefined,
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("bash", {}),
    reads: 1,
    refusal: undefined,
  },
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
  {
    rule: "Edit(src/**)",
    call: toolCall("write", { path: "lib/src/notes.txt", content: "changed" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Edit(src/**)",
    call: toolCall("read", { path: "src/notes.txt" }),
    reads: 1,
    refusal: undefined,
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("edit", { path: "a.txt", edits: [] }),
    reads: 2,
    refusal: readRuleDenied("edited"),
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("write", { path: "sub/A.txt", content: "changed" }),
    reads: 2,
    refusal: readRuleDenied("written"),
  },
  {
    rule: "Read(./a.txt)",
    call: toolCall("write", { path: "b.txt", content: "changed" }),
    reads: 2,
    refusal: undefined,
  },
  {
    rule: "Read(src/**)",
    call: toolCall("grep", { pattern: "TODO", path: "lib/src/a.txt" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(src/**)",
    call: toolCall("grep", { pattern: "TODO", path: "src" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(src/**)",
    call: toolCall("find", { pattern: "*", path: "./src/" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Read(src/**)",
    call: toolCall("ls", { path: "lib/src" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Write(./c.txt)",
    call: toolCall("write", { path: "c.txt", content: "changed" }),
    reads: 2,
    refusal: PATH_DENIED,
  },
  {
    rule: "Write(./c.txt)",
    call: toolCall("edit", { path: "c.txt", edits: [] }),
    reads: 1,
    refusal: undefined,
  },
  {
    rule: "Read()",
    call: toolCall("read", { path: "/elsewhere/a.txt" }),
    reads: 1,
    refusal: PATH_DENIED,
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

for (const { rules, reads, refusal } of [
  { rules: ["Read(a.txt)", "Edit(a.txt)"], reads: 2, refusal: readRuleDenied("edited") },
  { rules: ["Edit(a.txt)", "Read(a.txt)"], reads: 2, refusal: PATH_DENIED },
  { rules: ["Edit(b.txt)", "Read(a.txt)"], reads: 2, refusal: readRuleDenied("edited") },
]) {
  test(`D-CPL4-09: the first rule of ${rules.join(", ")} that names a.txt gives an edit of it its text`, async () => {
    // arrange
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);
    const ctx = projectContext(reads);

    // act
    const judged = await judge.early(toolCall("edit", { path: "a.txt", edits: [] }), ctx, rules);

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(ctx);
  });
}

for (const { call, reads, refusal } of [
  { call: toolCall("read", { path: "~/secret/a.txt" }), reads: 2, refusal: PATH_DENIED },
  { call: toolCall("read", { path: "/home/ada/secret/a.txt" }), reads: 1, refusal: PATH_DENIED },
  { call: toolCall("read", { path: "~/open/a.txt" }), reads: 2, refusal: undefined },
]) {
  test(`D-RG5-03: the rule Read(~/secret/**) reads ~ in ${JSON.stringify(call.input)} as the judge's home folder`, async () => {
    // arrange
    const ctx = projectContext(reads);
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, {
      home: () => "/home/ada",
    });

    // act
    const judged = await judge.early(call, ctx, ["Read(~/secret/**)"]);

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
  {
    rule: "Read(./a.txt)",
    call: toolCall("write", { path: "a.txt", content: "changed" }),
    refusal: rewriteDenied("Write", readRuleDenied("written").reason),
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
  {
    command: "R=rm; $R a",
    refusal: {
      block: true,
      reason: "Permission to use Bash with command R=rm; $R a has been denied.",
    },
  },
  {
    command: "bash -c 'rm -f nofile'",
    refusal: {
      block: true,
      reason:
        "A permission rule denies a command inside this shell -c script, so Claude Code could not check it for dangerous removals. Approving runs the whole script, including that command.",
    },
  },
  {
    command: "bash -c 'echo hi' && rm -f nofile",
    refusal: {
      block: true,
      reason:
        "Permission to use Bash with command bash -c 'echo hi' && rm -f nofile has been denied.",
    },
  },
  { command: "$R a", refusal: undefined },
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
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("bash", { command: "rm -f nofile" }),
    ctx,
    ["Bash(rm *)", "Bash"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Bash has been denied.",
  });
  verify(ctx);
});

test("D-RG5-03: a PowerShell rule refuses the matching command with its own name", async () => {
  // arrange
  const ctx = projectContext();
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.late(
    toolCall("powershell", { command: "Remove-Item notes.txt" }),
    ctx,
    ["PowerShell(Remove-Item *)"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use PowerShell with command Remove-Item notes.txt has been denied.",
  });
  verify(ctx);
});

for (const { label, call } of [
  { label: "a powershell call", call: toolCall("powershell", { command: "rm notes.txt" }) },
  { label: "a bash call with no command", call: toolCall("bash", {}) },
]) {
  test(`D-RG5-03: a Bash(rm *) limit passes ${label}`, async () => {
    // arrange
    const ctx = projectContext();
    const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

    // act
    const refusal = await judge.late(call, ctx, ["Bash(rm *)"], false);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(ctx);
  });
}

test("D-RG5-04: the run whose limits could not reach a child refuses a resume of a child", async () => {
  // arrange
  const view = provingView("subagent_resume", Promise.resolve("own"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    toolCall("subagent_resume", { id: "run-1" }),
    quietContext(),
    [],
    true,
  );

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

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
    const pi = listingPi("read", toolName);
    const view = placingView(toolName, tool);
    const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, {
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
    verify(pi);
  });
}

for (const { label, call } of [
  { label: "a direct call", call: toolCall(ADAPTER_PONG, {}) },
  { label: "a proxy call", call: toolCall("mcp", { tool: ADAPTER_PONG }) },
]) {
  test(`FMRUN-02: a read of Pi's tools that throws rejects ${label} under an MCP limit`, async () => {
    // arrange
    const pi = failingPi(new RangeError("no session"));
    const view = quietView();
    const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, { view });

    // act
    const judged = (): Promise<unknown> => judge.early(call, quietContext(), [ADAPTER_PONG]);

    // assert
    await assert.rejects(judged, RangeError);
    verify(view);
    verify(pi);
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
  const pi = listingPi(ADAPTER_PONG);
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, {
    view,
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
  verify(pi);
  verify(view);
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
    const pi = listingPi("mcp");
    const view = proxyView(true);
    const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, {
      view,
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
    verify(pi);
    verify(view);
  });
}

test("D-RG17-06: the early judge refuses a listed MCP tool under the rule *", async () => {
  // arrange
  const pi = listingPi(ADAPTER_PONG);
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(pi, idleNames(), NO_INHERITED, {
    view,
  });

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PONG, {}), quietContext(), ["*"]);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: `Error: No such tool available: ${ADAPTER_PONG}`,
  });
  verify(pi);
  verify(view);
});

/** A Pi that lists the tool `name` and no command. */
function everyToolPi(name: string): PiTools {
  return {
    getActiveTools: () => [name],
    getAllTools: () => [toolInfo(name)],
    getCommands: () => [],
  };
}

for (const { call, view, shown } of [
  { call: toolCall("read", { path: "notes.txt" }), view: quietView(), shown: "Read" },
  { call: RUNNER_CALL, view: provingView("subagent", Promise.resolve("own")), shown: "Agent" },
  {
    call: toolCall("workflow", { name: "review" }),
    view: workflowView("workflow", Promise.resolve("own")),
    shown: "Workflow",
  },
  {
    call: toolCall("pi_claude_marketplace_list", {}),
    view: quietView(),
    shown: "pi_claude_marketplace_list",
  },
  {
    call: toolCall("no\u202Etes", {}),
    view: quietView(),
    shown: String.raw`no\u{202E}tes`,
  },
]) {
  test(`D-RG17-06: the late judge refuses a call under the rule * with the name ${shown}`, async () => {
    // arrange
    const judge = createToolLimitJudge(everyToolPi(call.toolName), idleNames(), NO_INHERITED, {
      view,
    });

    // act
    const refusal = await judge.late(call, quietContext(), ["*"], false);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Permission to use ${shown} has been denied.`,
    });
    verify(view);
  });
}

test("FMRUN-02: a name table that fails to load under a Skill name limit rejects the judge", async () => {
  // arrange
  const ctx = readContext(1);
  const pi = commandsPi(REVIEW_COMMAND);
  const names = mock<Pick<PluginNamesCache, "get">>({ exactParams: true, name: "plugin names" });
  when(() => names.get("/project", true))
    .thenReject(new RangeError("state unreadable"))
    .times(1);
  const judge = createToolLimitJudge(pi, names, NO_INHERITED);

  // act & assert
  await assert.rejects(
    judge.late(toolCall("read", { path: STAGED_REVIEW }), ctx, ["Skill(demo:review)"], false),
    RangeError,
  );
  verify(ctx);
  verify(pi);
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

for (const toolName of ["read", "pi_claude_marketplace_list"]) {
  test(`D-RG17-06: an inherited * refuses a ${toolName} call before the hooks with the child text`, async () => {
    // arrange
    const pi = quietPi();
    const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("*"));

    // act
    const refusal = await judge.early(toolCall(toolName, {}), quietContext(), []);

    // assert
    assert.deepStrictEqual(refusal, disabledInChild(toolName));
    verify(pi);
  });
}

for (const { call, view, shown } of [
  {
    call: toolCall(ADAPTER_PONG, {}),
    view: placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG)),
    shown: ADAPTER_PONG,
  },
  { call: toolCall("srv_echo", { text: "ping" }), view: quietView(), shown: "srv_echo" },
  { call: toolCall("mcp", { tool: "echo", server: "srv" }), view: proxyView(true), shown: "echo" },
]) {
  test(`D-RG17-06: an inherited mcp__* refuses a call of ${call.toolName} before the hooks with the child text for ${shown}`, async () => {
    // arrange
    const pi: PiTools = {
      ...everyToolPi(call.toolName),
      getAllTools: () => [{ ...toolInfo(call.toolName), sourceInfo: adapterCommand().sourceInfo }],
    };
    const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("mcp__*"), { view });

    // act
    const refusal = await judge.early(call, quietContext(), []);

    // assert
    assert.deepStrictEqual(refusal, disabledInChild(shown));
    verify(view);
  });
}

test("D-RG17-06: the late judge leaves an inherited * to the early judge", async () => {
  // arrange
  const pi = everyToolPi(WRITE_CALL.toolName);
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("*"));

  // act
  const refusal = await judge.late(WRITE_CALL, quietContext(), [], false);

  // assert
  assert.strictEqual(refusal, undefined);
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
  verify(ctx);
});

for (const rule of ["Agent", "Task"]) {
  test(`D-RG5-07: an inherited ${rule} refuses a call of pi-subagents' subagent before the hooks with the child text`, async () => {
    // arrange
    const view = provingView("subagent", Promise.resolve("own"));
    const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules(rule), { view });

    // act
    const refusal = await judge.early(RUNNER_CALL, quietContext(), []);

    // assert
    assert.deepStrictEqual(refusal, disabledInChild("subagent"));
    verify(view);
  });
}

test("D-RG5-04: a Workflow limit refuses a workflow call after the hooks", async () => {
  // arrange
  const view = workflowView("workflow", Promise.resolve("own"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(
    toolCall("workflow", { script: "await agent('Run the tests.');" }),
    quietContext(),
    ["Workflow"],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Permission to use Workflow has been denied.",
  });
  verify(view);
});

test("D-RG5-07: an inherited Workflow refuses a workflow call before the hooks with the child text", async () => {
  // arrange
  const view = workflowView("workflow", Promise.resolve("own"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Workflow"), { view });

  // act
  const refusal = await judge.early(toolCall("workflow", {}), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("workflow"));
  verify(view);
});

test("D-RG4-01: an inherited Workflow passes a workflow tool from another source", async () => {
  // arrange
  const view = workflowView("workflow", Promise.resolve("foreign"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Workflow"), { view });

  // act
  const refusal = await judge.early(toolCall("workflow", {}), quietContext(), []);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("D-RG5-07: an inherited Agent refuses a resume of a child before the hooks with the child text", async () => {
  // arrange
  const view = provingView("subagent_resume", Promise.resolve("own"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.early(
    toolCall("subagent_resume", { id: "run-1" }),
    quietContext(),
    [],
  );

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("subagent_resume"));
  verify(view);
});

test("D-RG5-04: an inherited Agent refuses a subagent tool whose source proves nothing", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("unknown"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.early(RUNNER_CALL, quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("subagent"));
  verify(view);
});

test("D-RG4-01: an inherited Agent passes a subagent tool from another source", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("foreign"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Agent"), { view });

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

test("D-RG5-07: the child text shows each hidden character of the called name by its code point", async () => {
  // arrange
  const pi = listingPi("mcp");
  const view = proxyView(true);
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("mcp__plugin_demo_srv"), {
    view,
  });

  // act
  const refusal = await judge.early(toolCall("mcp", { tool: "po\u202Eng" }), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: String.raw`Error: No such tool available: po\u{202E}ng. po\u{202E}ng is disabled for this session, in subagents as well as here.`,
  });
  verify(pi);
  verify(view);
});

test("D-RG5-07: an inherited MCP rule refuses a direct call before the hooks with the child text", async () => {
  // arrange
  const pi = listingPi("read", ADAPTER_PONG);
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("mcp__plugin_demo_srv"), {
    view,
  });

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PONG, {}), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild(ADAPTER_PONG));
  verify(view);
  verify(pi);
});

test("D-RG5-07: the record's MCP rule beside inherited rules keeps the main text", async () => {
  // arrange
  const pi = listingPi("read", ADAPTER_PONG);
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Write"), { view });

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PONG, {}), quietContext(), [ADAPTER_PONG]);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: `Error: No such tool available: ${ADAPTER_PONG}`,
  });
  verify(pi);
  verify(view);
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
    const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules(rule), { view });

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
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), [], false);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("D-RG5-07: the late judge passes a pi-subagents call that starts no child under an inherited Agent and proves no source", async () => {
  // arrange
  const pi = quietPi();
  const view = quietView();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Agent"), { view });

  // act
  const refusal = await judge.late(toolCall("subagent_status", {}), quietContext(), [], false);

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
  const ctx = projectContext();
  const pi = quietPi();
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules("Skill"));

  // act
  const refusal = await judge.late(toolCall("read", { path: "notes.txt" }), ctx, [], false);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(pi);
  verify(ctx);
});

test("D-RG5-07: the late judge refuses an inherited Agent(<type>) with the main text", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("own"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Agent(demo:runner)"), {
    view,
  });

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
  const ctx = readContext(1);
  const names = namesOf({}, { "demo:deploy": { name: "team:demo:deploy", prefix: "team:demo" } });
  const judge = createToolLimitJudge(quietPi(), names, inheritedRules("Skill(deploy)"));

  // act
  const refusal = await judge.late(
    toolCall("run_plugin_command", { command: "demo:deploy" }),
    ctx,
    [],
    false,
  );

  // assert
  assert.deepStrictEqual(refusal, SKILL_BLOCKED);
  verify(names);
  verify(ctx);
});

test("D-RG5-07: the late judge refuses a direct call of an inherited MCP tool with the child text", async () => {
  // arrange
  const pi = listingPi("read", ADAPTER_PONG);
  const view = placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG));
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules(ADAPTER_PONG), { view });

  // act
  const refusal = await judge.late(toolCall(ADAPTER_PONG, {}), quietContext(), [], false);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild(ADAPTER_PONG));
  verify(view);
  verify(pi);
});

for (const { inherited, rules, refusals } of [
  {
    inherited: NO_INHERITED,
    rules: ["mcp__plugin_demo_srv__echo"],
    refusals: [
      { block: true, reason: "Error: No such tool available: mcp__plugin_demo_srv___echo" },
      { block: true, reason: "Error: No such tool available: echo" },
      { block: true, reason: "Error: No such tool available: echo" },
    ],
  },
  {
    inherited: inheritedRules("mcp__plugin_demo_srv__echo"),
    rules: [],
    refusals: [
      disabledInChild("mcp__plugin_demo_srv___echo"),
      disabledInChild("echo"),
      disabledInChild("echo"),
    ],
  },
]) {
  test(`D-PO5-04: an ${inherited.kind === "none" ? "own" : "inherited"} limit on a tool holds for each way to call it on a server that is registered in memory later`, async () => {
    // arrange
    const memoryServers = new Set<string>();
    const pi: PiTools = {
      getActiveTools: () => [],
      getAllTools: () => [
        adapterProxyTool(),
        toolInfo("mcp__plugin_demo_srv_"),
        {
          ...toolInfo("mcp__plugin_demo_srv___echo"),
          namespace: { name: "mcp__plugin_demo_srv_" },
        },
      ],
      getCommands: () => [adapterCommand()],
    };
    const judge = createToolLimitJudge(pi, idleNames(), inherited, { memoryServers });
    memoryServers.add("plugin_demo_srv_");

    // act
    const judged = [
      await judge.early(toolCall("mcp__plugin_demo_srv___echo", {}), quietContext(), rules),
      await judge.early(toolCall("mcp__plugin_demo_srv_", { tool: "echo" }), quietContext(), rules),
      await judge.early(
        toolCall("mcp", { tool: "echo", server: "plugin_demo_srv_" }),
        quietContext(),
        rules,
      ),
    ];

    // assert
    assert.deepStrictEqual(judged, refusals);
  });
}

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

test("D-CPL4-09: an inherited Read rule refuses a write in a folder of its name at any depth", async () => {
  // arrange
  const ctx = projectContext(2);
  const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Read(secrets/**)"));
  const call = toolCall("write", { path: "lib/secrets/a.txt", content: "changed" });

  // act
  const refusal = await judge.early(call, ctx, []);

  // assert
  assert.deepStrictEqual(refusal, readRuleDenied("written"));
  verify(ctx);
});

for (const { own, file, reads } of [
  { own: "its own", file: "b.txt", reads: 2 },
  { own: "an inherited", file: "a.txt", reads: 2 },
]) {
  test(`D-RG5-07: a child with an inherited and an own path rule refuses a read that ${own} rule names`, async () => {
    // arrange
    const ctx = projectContext(reads);
    const judge = createToolLimitJudge(quietPi(), idleNames(), inheritedRules("Read(./a.txt)"));

    // act
    const refusal = await judge.early(toolCall("read", { path: file }), ctx, ["Read(./b.txt)"]);

    // assert
    assert.deepStrictEqual(refusal, PATH_DENIED);
    verify(ctx);
  });
}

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
  const pi = listingPi("read", ADAPTER_PING);
  const view = placingView(ADAPTER_PING, adapterTool(ADAPTER_PING));
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules(ADAPTER_PING), { view });

  // act
  const refusal = await judge.early(toolCall(ADAPTER_PING, {}), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild(ADAPTER_PING));
  verify(view);
  verify(pi);
});

test(`D-RG5-07: an inherited ${ADAPTER_PING} refuses a proxy call before the hooks with the child text naming the proxied tool`, async () => {
  // arrange
  const pi = listingPi("mcp");
  const view = proxyView(true);
  const judge = createToolLimitJudge(pi, idleNames(), inheritedRules(ADAPTER_PING), {
    view,
  });

  // act
  const refusal = await judge.early(toolCall("mcp", { tool: "ping" }), quietContext(), []);

  // assert
  assert.deepStrictEqual(refusal, disabledInChild("ping"));
  verify(view);
  verify(pi);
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
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, { view });

  // act
  const refusal = await judge.late(RUNNER_CALL, quietContext(), ["Write"], true);

  // assert
  assert.deepStrictEqual(refusal, AGENT_REFUSAL);
  verify(view);
});

test("D-RG4-01: while the run's limits are too large for the variable, a subagent tool from another source passes", async () => {
  // arrange
  const view = provingView("subagent", Promise.resolve("foreign"));
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED, { view });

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

test("Bash can read a file whose normalized namesake is in a different denied folder", async (t) => {
  // arrange
  const { root, ctx } = await linkProject(t, 2);
  await mkdir(join(root, "public", "sub"), { recursive: true });
  await symlink("public/sub", join(root, "alias"), "dir");
  await writeFile(join(root, "public", "key"), "visible");
  await writeFile(join(root, "key"), "secret");
  const judge = createToolLimitJudge(quietPi(), idleNames(), NO_INHERITED);

  // act
  const refusal = await judge.early(toolCall("bash", { command: "cat alias/../key" }), ctx, [
    "Read(/key)",
  ]);

  // assert
  assert.strictEqual(refusal, undefined);
  verify(ctx);
});
