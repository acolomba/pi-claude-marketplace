import assert from "node:assert/strict";
import { test } from "node:test";

import {
  needsPiSubagents,
  recordAgentHook,
} from "../../../../extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts";

const agent = { type: "agent", prompt: "Check the call." };
const prompt = { type: "prompt", prompt: "Check the call." };
const command = { type: "command", command: "check" };
const http = { type: "http", url: "http://localhost/check" };

test("an eligible skill keeps its own marker when a later skill has no agent hook", () => {
  // arrange
  const resolution = {};
  const first = { PreToolUse: [{ matcher: "Bash", hooks: [agent] }] };
  const second = { PreToolUse: [{ matcher: "Bash", hooks: [prompt] }] };

  // act
  recordAgentHook(resolution, first, "skillAgentHook");
  recordAgentHook(resolution, second, "skillAgentHook");

  // assert
  assert.deepStrictEqual(resolution, { agentHookFlags: { skillAgentHook: true } });
});

test("identical plugin and skill checks retain both requirements", () => {
  // arrange
  const resolution = {};
  const config = { PreToolUse: [{ matcher: "Bash", hooks: [prompt, agent] }] };

  // act
  recordAgentHook(resolution, config);
  recordAgentHook(resolution, config, "skillAgentHook");

  // assert
  assert.deepStrictEqual(resolution, {
    agentHookFlags: { agentHook: true, skillAgentHook: true },
  });
});

test("recording a plugin hook preserves the skill requirement", () => {
  // arrange
  const resolution = { agentHookFlags: { skillAgentHook: true } } as const;

  // act
  recordAgentHook(resolution, { Stop: [{ hooks: [agent] }] });

  // assert
  assert.deepStrictEqual(resolution, {
    agentHookFlags: { agentHook: true, skillAgentHook: true },
  });
});

for (const { label, config, expected } of [
  { label: "no hooks", config: undefined, expected: {} },
  {
    label: "a prompt and HTTP hook",
    config: { PreToolUse: [{ matcher: "Bash", hooks: [prompt, http] }] },
    expected: {},
  },
  {
    label: "an agent hook alone",
    config: { PreToolUse: [{ matcher: "Bash", hooks: [agent] }] },
    expected: { agentHookFlags: { agentHook: true } },
  },
  {
    label: "an agent hook sharing a group with a prompt on a later event",
    config: {
      Stop: [{ hooks: [http] }],
      PreToolUse: [{ matcher: "Bash", hooks: [prompt, agent] }],
    },
    expected: { agentHookFlags: { agentHook: true } },
  },
]) {
  test(`records the plugin requirement for ${label}`, () => {
    // arrange
    const resolution = {};

    // act
    recordAgentHook(resolution, config);

    // assert
    assert.deepStrictEqual(resolution, expected);
  });
}

for (const { label, config, expected } of [
  {
    label: "a PreToolUse command hook on Agent",
    config: { PreToolUse: [{ matcher: "Agent", hooks: [command] }] },
    expected: { agentHookFlags: { skillAgentHook: true } },
  },
  {
    label: "a PostToolUseFailure command hook on Task, Agent after a Bash hook",
    config: {
      PreToolUse: [{ matcher: "Bash", hooks: [command] }],
      PostToolUseFailure: [
        { matcher: "Read", hooks: [command] },
        { matcher: "Task, Agent", hooks: [command] },
      ],
    },
    expected: { agentHookFlags: { skillAgentHook: true } },
  },
  {
    label: "a PreToolUse command hook on Agent|Bash",
    config: { PreToolUse: [{ matcher: "Agent|Bash", hooks: [command] }] },
    expected: {},
  },
  {
    label: "a PreToolUse command hook on the regular expression ^Agent$",
    config: { PreToolUse: [{ matcher: "^Agent$", hooks: [command] }] },
    expected: {},
  },
  {
    label: "a PreToolUse command hook with no matcher",
    config: { PreToolUse: [{ hooks: [command] }] },
    expected: {},
  },
  {
    label: "a UserPromptExpansion command hook on Agent",
    config: { UserPromptExpansion: [{ matcher: "Agent", hooks: [command] }] },
    expected: {},
  },
  { label: "no hooks", config: undefined, expected: {} },
]) {
  test(`HMAT-02: records the skill requirement for ${label}`, () => {
    // arrange
    const resolution = {};

    // act
    recordAgentHook(resolution, config, "skillAgentHook");

    // assert
    assert.deepStrictEqual(resolution, expected);
  });
}

test("a plugin's own command hook on Agent sets no flag, because its entry carries the matcher", () => {
  // arrange
  const resolution = {};

  // act
  recordAgentHook(resolution, { PreToolUse: [{ matcher: "Agent", hooks: [command] }] });

  // assert
  assert.deepStrictEqual(resolution, {});
});

for (const { label, flags, expected } of [
  { label: "neither source", flags: {}, expected: false },
  { label: "plugin only", flags: { agentHook: true }, expected: true },
  { label: "skill only", flags: { skillAgentHook: true }, expected: true },
  { label: "both sources", flags: { agentHook: true, skillAgentHook: true }, expected: true },
] as const) {
  test(`pi-subagents requirement for a Bash group with an agent hook from ${label}`, () => {
    // arrange
    const entries = [{ event: "PreToolUse", matcher: "Bash" }];

    // act
    const needed = needsPiSubagents(0, entries, 0, flags);

    // assert
    assert.strictEqual(needed, expected);
  });
}

for (const { label, entry } of [
  { label: "a SubagentStart hook with no matcher", entry: { event: "SubagentStart" } },
  {
    label: "a SubagentStop hook with an agent type",
    entry: { event: "SubagentStop", matcher: "demo:reviewer" },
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
    const needed = needsPiSubagents(0, [entry], 0, undefined);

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
    label: "a SubagentStop entry that was not staged",
    entry: { event: "SubagentStop", kind: "lenient" },
  },
  {
    label: "a PreToolUse entry on Agent that was not staged",
    entry: { event: "PreToolUse", matcher: "Agent", kind: "lenient" },
  },
] as const) {
  test(`HMAT-02: ${label} does not need pi-subagents`, () => {
    // act
    const needed = needsPiSubagents(0, [entry], 0, undefined);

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
    undefined,
  );

  // assert
  assert.strictEqual(needed, true);
});

test("HMAT-01: a plugin with an agent needs pi-subagents with no hook", () => {
  // act
  const needed = needsPiSubagents(1, [], 0, undefined);

  // assert
  assert.strictEqual(needed, true);
});

test("HMAT-02: a plugin with no agent and no hook does not need pi-subagents", () => {
  // act
  const needed = needsPiSubagents(0, [], 0, undefined);

  // assert
  assert.strictEqual(needed, false);
});

test("HMAT-02: a plugin with no agent whose hooks commit did not run does not need pi-subagents", () => {
  // act
  const needed = needsPiSubagents(0, undefined, 0, undefined);

  // assert
  assert.strictEqual(needed, false);
});

test("D-RG6-07: a plugin whose staged skill or command forks needs pi-subagents with no agent and no hook", () => {
  // act
  const needed = needsPiSubagents(0, [], 1, undefined);

  // assert
  assert.strictEqual(needed, true);
});

test("D-RG6-07: a fork count needs pi-subagents when no hooks commit ran", () => {
  // act
  const needed = needsPiSubagents(0, undefined, 2, undefined);

  // assert
  assert.strictEqual(needed, true);
});

test("a skill shell blocker requires no companion agent", () => {
  // arrange
  const resolution = {};

  // act
  recordAgentHook(resolution, { PreSkillShellCommand: [{ hooks: [agent] }] });

  // assert
  assert.deepStrictEqual(resolution, {});
});
