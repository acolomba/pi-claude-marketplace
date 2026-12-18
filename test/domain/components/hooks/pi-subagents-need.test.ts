import assert from "node:assert/strict";
import { test } from "node:test";

import { needsPiSubagents } from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts";

for (const { label, entry } of [
  { label: "a SubagentStart hook with no matcher", entry: { event: "SubagentStart" } },
  {
    label: "a SubagentStop hook with an agent type",
    entry: { event: "SubagentStop", matcher: "demo:reviewer" },
  },
  {
    label: "a supported lenient SubagentStop hook",
    entry: { event: "SubagentStop", supported: true },
  },
  { label: "a PreToolUse hook on Agent", entry: { event: "PreToolUse", matcher: "Agent" } },
  { label: "a PostToolUse hook on Task", entry: { event: "PostToolUse", matcher: "Task" } },
  {
    label: "a PostToolUseFailure hook on Agent|Task",
    entry: { event: "PostToolUseFailure", matcher: "Agent|Task" },
  },
  {
    label: "a PreToolUse hook on Agent, Task",
    entry: { event: "PreToolUse", matcher: "Agent, Task" },
  },
]) {
  test(`HMAT-01: ${label} needs pi-subagents`, () => {
    // act
    const needed = needsPiSubagents(0, [entry], 0);

    // assert
    assert.strictEqual(needed, true);
  });
}

for (const { label, entry } of [
  {
    label: "a PreToolUse hook on Agent|Bash",
    entry: { event: "PreToolUse", matcher: "Agent|Bash" },
  },
  {
    label: "a PreToolUse hook on Agent|Unknown",
    entry: { event: "PreToolUse", matcher: "Agent|Unknown" },
  },
  {
    label: "a PreToolUse hook with the empty matcher",
    entry: { event: "PreToolUse", matcher: "" },
  },
  { label: "a PreToolUse hook on *", entry: { event: "PreToolUse", matcher: "*" } },
  {
    label: "a PreToolUse hook on the regular expression Agent.*",
    entry: { event: "PreToolUse", matcher: "Agent.*" },
  },
  {
    label: "a PreToolUse hook on the regular expression ^Agent$",
    entry: { event: "PreToolUse", matcher: "^Agent$" },
  },
  {
    label: "a PreToolUse hook on Agent with a tab before a bar",
    entry: { event: "PreToolUse", matcher: "Agent\t|Task" },
  },
  { label: "a PreToolUse hook with no matcher", entry: { event: "PreToolUse" } },
  { label: "a Stop hook", entry: { event: "Stop" } },
  {
    label: "a UserPromptExpansion hook on Agent",
    entry: { event: "UserPromptExpansion", matcher: "Agent" },
  },
  {
    label: "an unsupported SubagentStop entry",
    entry: { event: "SubagentStop", supported: false },
  },
  {
    label: "an unsupported PreToolUse entry on Agent",
    entry: { event: "PreToolUse", matcher: "Agent", supported: false },
  },
]) {
  test(`HMAT-02: ${label} does not need pi-subagents`, () => {
    // act
    const needed = needsPiSubagents(0, [entry], 0);

    // assert
    assert.strictEqual(needed, false);
  });
}

test("HMAT-01: one entry that needs pi-subagents among others is enough", () => {
  // act
  const needed = needsPiSubagents(
    0,
    [{ event: "PreToolUse", matcher: "Bash" }, { event: "SubagentStop" }],
    0,
  );

  // assert
  assert.strictEqual(needed, true);
});

test("HMAT-01: a plugin with an agent needs pi-subagents with no hook", () => {
  // act
  const needed = needsPiSubagents(1, [], 0);

  // assert
  assert.strictEqual(needed, true);
});

test("HMAT-02: a plugin with no agent and no hook does not need pi-subagents", () => {
  // act
  const needed = needsPiSubagents(0, [], 0);

  // assert
  assert.strictEqual(needed, false);
});

test("HMAT-02: a plugin with no agent whose hooks commit did not run does not need pi-subagents", () => {
  // act
  const needed = needsPiSubagents(0, undefined, 0);

  // assert
  assert.strictEqual(needed, false);
});

test("D-RG6-07: a plugin whose staged skill or command forks needs pi-subagents with no agent and no hook", () => {
  // act
  const needed = needsPiSubagents(0, [], 1);

  // assert
  assert.strictEqual(needed, true);
});

test("D-RG6-07: a fork count needs pi-subagents when no hooks commit ran", () => {
  // act
  const needed = needsPiSubagents(0, undefined, 2);

  // assert
  assert.strictEqual(needed, true);
});
