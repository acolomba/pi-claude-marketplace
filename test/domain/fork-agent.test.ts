import assert from "node:assert/strict";
import { test } from "node:test";

import {
  CLAUDE_GENERAL_PURPOSE,
  cutAtCodePoint,
  exploreAgent,
  forkAgentName,
  forkThinking,
  generalPurposeAgent,
  planAgent,
  pluginAgentCopy,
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
    inheritGlobalContext: true,
    inheritSkills: false,
  });
});

test("D-RG6-03: a text within the limit is kept whole", () => {
  // act
  const head = cutAtCodePoint("demo:reviewer", 13);

  // assert
  assert.strictEqual(head, "demo:reviewer");
});

test("D-RG6-03: a longer text is cut to the limit", () => {
  // act
  const head = cutAtCodePoint("demo:reviewer", 4);

  // assert
  assert.strictEqual(head, "demo");
});

test("D-RG6-03: the cut stops before a character of two code units that would pass the limit", () => {
  // act
  const head = cutAtCodePoint("ab\u{1F600}c", 3);

  // assert
  assert.strictEqual(head, "ab");
});

const READ_ONLY_TOOLS = ["read", "grep", "find", "ls", "bash"];

test("D-RG6-03: the Explore agent has only the read-only tools and a prompt of its own", () => {
  // act
  const agent = exploreAgent();

  // assert
  assert.deepStrictEqual(agent, {
    description: "Runs a forked skill or command as Claude Code's Explore agent.",
    systemPrompt:
      "You search the project for what a task from a skill or command asks about. " +
      "Do not create, change, or delete any file. " +
      "When you finish, reply with what you found.",
    tools: READ_ONLY_TOOLS,
    systemPromptMode: "append",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
  });
});

test("D-RG6-03: the Plan agent has only the read-only tools and a prompt of its own", () => {
  // act
  const agent = planAgent();

  // assert
  assert.deepStrictEqual(agent, {
    description: "Runs a forked skill or command as Claude Code's Plan agent.",
    systemPrompt:
      "You read the project and plan the work that a task from a skill or command asks for. " +
      "Do not create, change, or delete any file. " +
      "When you finish, reply with the plan, one step at a time.",
    tools: READ_ONLY_TOOLS,
    systemPromptMode: "append",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
  });
});

test("D-RG6-04: a skill with no effort gives a fork no thinking level", () => {
  // act
  const thinking = forkThinking(undefined);

  // assert
  assert.strictEqual(thinking, undefined);
});

for (const effort of ["low", "medium", "high", "xhigh", "max"] as const) {
  test(`D-RG6-04: the effort ${effort} gives a fork the thinking level ${effort}`, () => {
    // act
    const thinking = forkThinking(effort);

    // assert
    assert.strictEqual(thinking, effort);
  });
}

const AGENTS_DIR = "/scope/agents";

test("D-RG6-03: a plugin agent copy takes the generated file's fields and leaves out its identity", () => {
  // arrange
  const frontmatter = {
    name: "demo:reviewer",
    description: "Reviews the notes.",
    aliases: "pi-claude-marketplace-demo-reviewer",
    model: "anthropic/claude-sonnet",
    tools: "read, bash,mcp:docs/search",
    excludeTools: "write,edit",
    allowNestedSubagents: true,
    thinking: "low",
    skills: "demo-lint,demo-format",
    skillPath: "../pi-claude-marketplace/resources/skills",
    systemPromptMode: "replace",
    inheritProjectContext: true,
    inheritGlobalContext: true,
    inheritSkills: true,
    async: true,
    memory: { scope: "project", path: "demo-reviewer" },
    provenance: { generatedBy: "pi-claude-marketplace", sourcePlugin: "demo" },
  };

  // act
  const copy = pluginAgentCopy(frontmatter, "Review the notes.", AGENTS_DIR);

  // assert
  assert.deepStrictEqual(copy, {
    description: "Reviews the notes.",
    systemPrompt: "Review the notes.",
    tools: ["read", "bash"],
    mcpDirectTools: ["docs/search"],
    excludeTools: ["write", "edit"],
    model: "anthropic/claude-sonnet",
    thinking: "low",
    allowNestedSubagents: true,
    skills: ["demo-lint", "demo-format"],
    skillPath: ["/scope/pi-claude-marketplace/resources/skills"],
    systemPromptMode: "replace",
    inheritProjectContext: true,
    inheritGlobalContext: true,
    inheritSkills: true,
  });
});

test("D-RG6-03: a plugin agent copy drops the empty entries of a comma list", () => {
  // act
  const copy = pluginAgentCopy(
    { description: "Reviews.", tools: "read,, ,bash,", excludeTools: ",write" },
    "Review.",
    AGENTS_DIR,
  );

  // assert
  assert.deepStrictEqual(copy.tools, ["read", "bash"]);
  assert.deepStrictEqual(copy.excludeTools, ["write"]);
});

test("D-PO5-04: a plugin agent copy keeps a server's own tool among the plain tools", () => {
  // act
  const copy = pluginAgentCopy(
    { description: "Reviews.", tools: "read,mcp__plugin_demo_stub_,mcp:docs/search" },
    "Review.",
    AGENTS_DIR,
  );

  // assert
  assert.deepStrictEqual(copy.tools, ["read", "mcp__plugin_demo_stub_"]);
  assert.deepStrictEqual(copy.mcpDirectTools, ["docs/search"]);
});

test("D-RG6-03: a plugin agent copy keeps an absolute skill path as it is", () => {
  // act
  const copy = pluginAgentCopy(
    { description: "Reviews.", skillPath: "/opt/skills, ../local" },
    "Review.",
    AGENTS_DIR,
  );

  // assert
  assert.deepStrictEqual(copy.skillPath, ["/opt/skills", "/scope/local"]);
});

test("D-RG6-03: a plugin agent copy of a file with no fields takes pi-subagents' custom agent defaults", () => {
  // act
  const copy = pluginAgentCopy({}, "Review.", AGENTS_DIR);

  // assert
  assert.deepStrictEqual(copy, {
    description: "",
    systemPrompt: "Review.",
    systemPromptMode: "replace",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
  });
});

test("D-RG6-03: a plugin agent copy takes the append mode and drops values of another type", () => {
  // act
  const copy = pluginAgentCopy(
    {
      description: "Reviews.",
      systemPromptMode: "append",
      tools: ["read"],
      model: "",
      allowNestedSubagents: "true",
      inheritProjectContext: "true",
    },
    "Review.",
    AGENTS_DIR,
  );

  // assert
  assert.deepStrictEqual(copy, {
    description: "Reviews.",
    systemPrompt: "Review.",
    systemPromptMode: "append",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
  });
});

test("An explicit empty tool list gives the fork no tools", () => {
  // arrange
  const frontmatter = { tools: "" };

  // act
  const agent = pluginAgentCopy(frontmatter, "Read.", AGENTS_DIR);

  // assert
  assert.deepStrictEqual(agent.tools, []);
});
