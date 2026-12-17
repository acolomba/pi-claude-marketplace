import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CLAUDE_GENERAL_PURPOSE,
  forkAgentName,
  generalPurposeAgent,
} from "../../extensions/pi-claude-marketplace/domain/fork-agent.ts";

test("D-RG6-05: names a fork's agent after the Claude agent and the first part of the request id", () => {
  // act
  const name = forkAgentName(CLAUDE_GENERAL_PURPOSE, "1a2b3c4d-5e6f-7081-92a3-b4c5d6e7f809");

  // assert
  assert.strictEqual(name, "general-purpose-fork-1a2b3c4d");
});

test("D-RG6-05: a name that fits pi-subagents' limit keeps the whole Claude name", () => {
  // arrange
  const claude = "a".repeat(114);

  // act
  const name = forkAgentName(claude, "1a2b3c4d-rest");

  // assert
  assert.strictEqual(name, `${claude}-fork-1a2b3c4d`);
  assert.strictEqual(name.length, 128);
});

test("D-RG6-05: a Claude name past the limit is cut so the whole name has 128 code units", () => {
  // act
  const name = forkAgentName("b".repeat(200), "1a2b3c4d-rest");

  // assert
  assert.strictEqual(name, `${"b".repeat(114)}-fork-1a2b3c4d`);
});

test("D-RG6-05: the cut never splits a character of two code units", () => {
  // arrange
  const claude = `${"c".repeat(113)}\u{1F600}d`;

  // act
  const name = forkAgentName(claude, "1a2b3c4d-rest");

  // assert
  assert.strictEqual(name, `${"c".repeat(113)}-fork-1a2b3c4d`);
});

test("D-RG6-05: the general-purpose agent takes pi-subagents' delegate fields and a prompt of its own", () => {
  // act
  const agent = generalPurposeAgent();

  // assert
  assert.deepStrictEqual(agent, {
    description: "Runs a forked skill or command as Claude Code's general-purpose agent.",
    systemPrompt:
      "You run a task that a skill or command gave you, in a session of your own. " +
      "Use the tools you have to complete it. " +
      "When you finish, reply with the result the task asks for.",
    tools: ["read", "grep", "find", "ls", "bash", "edit", "write", "contact_supervisor"],
    systemPromptMode: "append",
    inheritProjectContext: true,
    inheritSkills: false,
  });
});
