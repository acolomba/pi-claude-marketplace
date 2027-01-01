import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import {
  exploreAgent,
  generalPurposeAgent,
  planAgent,
} from "../../../extensions/pi-claude-marketplace/domain/fork-agent.ts";
import { resolveForkAgent } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ForkAgentDefinition } from "../../../extensions/pi-claude-marketplace/domain/fork-agent.ts";
import type { ForkAgentReads } from "../../../extensions/pi-claude-marketplace/orchestrators/fork/plugin-agent.ts";
import type { HermeticEnvironment } from "../../platform/hermetic-environment.ts";
import type { TestContext } from "node:test";

const GENERAL_PURPOSE = {
  claudeName: "general-purpose",
  definition: generalPurposeAgent(),
  takesVariable: true,
};

/** One generated agent of a scope: its index row's names and its file's frontmatter lines. */
interface GeneratedAgent {
  readonly plugin: string;
  readonly sourceAgent: string;
  readonly generatedName: string;
  readonly lines: readonly string[];
  readonly targetPath?: string;
  readonly originalModel?: string;
}

function scopeRoot(environment: HermeticEnvironment, scope: "user" | "project"): string {
  return scope === "user" ? environment.agentDir : path.join(environment.cwd, ".pi");
}

function indexRow(root: string, agent: GeneratedAgent): Record<string, unknown> {
  return {
    plugin: agent.plugin,
    marketplace: "mp",
    sourceAgent: agent.sourceAgent,
    generatedName: agent.generatedName,
    sourcePath: `/plugins/${agent.plugin}/agents/${agent.sourceAgent}.md`,
    targetPath: agent.targetPath ?? path.join(root, "agents", `${agent.generatedName}.md`),
    sourceHash: "sha256:agent",
    droppedFields: [],
    droppedTools: [],
    warnings: [],
    ...(agent.originalModel === undefined ? {} : { originalModel: agent.originalModel }),
    mcpImplementation: "adapter",
    mcpForms: { adapter: { frontmatter: "---\n---\n", warnings: [], droppedTools: [] } },
  };
}

async function writeIndexText(root: string, text: string): Promise<void> {
  const extensionRoot = path.join(root, "pi-claude-marketplace");
  await mkdir(extensionRoot, { recursive: true });
  await writeFile(path.join(extensionRoot, "agents-index.json"), text);
}

/** Writes the agents index of a scope and each agent's generated file. */
async function installAgents(root: string, agents: readonly GeneratedAgent[]): Promise<void> {
  await mkdir(path.join(root, "agents"), { recursive: true });
  await writeIndexText(
    root,
    JSON.stringify({ schemaVersion: 1, agents: agents.map((agent) => indexRow(root, agent)) }),
  );
  for (const agent of agents) {
    const file = agent.targetPath ?? path.join(root, "agents", `${agent.generatedName}.md`);
    await writeFile(
      file,
      `---\n${agent.lines.join("\n")}\n---\n\nYou review ${agent.sourceAgent}.\n`,
    );
  }
}

function reviewer(scope: string): GeneratedAgent {
  return {
    plugin: "demo",
    sourceAgent: "reviewer",
    generatedName: "pi-claude-marketplace-demo-reviewer",
    lines: ["name: demo:reviewer", `description: Reviews in the ${scope} scope.`, "tools: read"],
  };
}

function reviewerCopy(scope: string): ForkAgentDefinition {
  return {
    description: `Reviews in the ${scope} scope.`,
    systemPrompt: "You review reviewer.",
    tools: ["read"],
    systemPromptMode: "replace",
    inheritProjectContext: false,
    inheritGlobalContext: false,
    inheritSkills: false,
  };
}

async function environmentOf(t: TestContext): Promise<HermeticEnvironment> {
  return createHermeticEnvironment(t, "fork-plugin-agent-");
}

for (const agent of [undefined, "", "general-purpose"]) {
  test(`D-RG6-03: the agent value ${JSON.stringify(agent)} runs as general-purpose`, async (t) => {
    // arrange
    const environment = await environmentOf(t);
    const logged = captureDebugLog(t);

    // act
    const resolved = await resolveForkAgent("demo-fork", agent, {
      cwd: environment.cwd,
      projectTrusted: true,
    });

    // assert
    assert.deepStrictEqual(resolved, GENERAL_PURPOSE);
    assert.deepStrictEqual(logged, []);
  });
}

for (const { agent, definition } of [
  { agent: "Explore", definition: exploreAgent() },
  { agent: "Plan", definition: planAgent() },
]) {
  test(`D-RG6-03: the agent value ${agent} runs as its read-only agent`, async (t) => {
    // arrange
    const environment = await environmentOf(t);
    const logged = captureDebugLog(t);

    // act
    const resolved = await resolveForkAgent("demo-fork", agent, {
      cwd: environment.cwd,
      projectTrusted: true,
    });

    // assert
    assert.deepStrictEqual(resolved, { claudeName: agent, definition });
    assert.deepStrictEqual(logged, []);
  });
}

for (const { words, agent, line, originalModel, takes } of [
  { words: "no agent", agent: undefined, takes: true },
  { words: "general-purpose", agent: "general-purpose", takes: true },
  { words: "a name that does not exist", agent: "demo:absent", takes: true },
  { words: "a plugin agent without a model", agent: "demo:reviewer", takes: true },
  {
    words: "a plugin agent with inherit",
    agent: "demo:reviewer",
    line: "model:",
    originalModel: "inherit",
    takes: undefined,
  },
  {
    words: "a plugin agent with a model",
    agent: "demo:reviewer",
    originalModel: "sonnet",
    takes: undefined,
  },
  { words: "Explore", agent: "Explore", takes: undefined },
  { words: "Plan", agent: "Plan", takes: undefined },
]) {
  test(`D-CPL4-04: ${words} ${takes === true ? "takes" : "does not take"} the model of the variable`, async (t) => {
    // arrange
    const environment = await environmentOf(t);
    const { lines, ...names } = reviewer("user");
    await installAgents(scopeRoot(environment, "user"), [
      {
        ...names,
        lines: [...lines, ...(line === undefined ? [] : [line])],
        ...(originalModel === undefined ? {} : { originalModel }),
      },
    ]);

    // act
    const resolved = await resolveForkAgent("demo-fork", agent, {
      cwd: environment.cwd,
      projectTrusted: true,
    });

    // assert
    assert.ok(resolved !== "unreadable");
    assert.strictEqual(resolved.takesVariable, takes);
  });
}

test("D-RG6-03: a plugin agent's name runs a copy of the project scope's generated file in a trusted project", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [reviewer("user")]);
  await installAgents(scopeRoot(environment, "project"), [reviewer("project")]);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, {
    claudeName: "demo:reviewer",
    definition: reviewerCopy("project"),
    model: { kind: "none" },
    takesVariable: true,
  });
});

test("D-RG6-03: a plugin agent's name runs the user scope's copy in an untrusted project", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [reviewer("user")]);
  await installAgents(scopeRoot(environment, "project"), [reviewer("project")]);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: false,
  });

  // assert
  assert.deepStrictEqual(resolved, {
    claudeName: "demo:reviewer",
    definition: reviewerCopy("user"),
    model: { kind: "none" },
    takesVariable: true,
  });
});

test("D-RG6-03: a plugin agent the project scope lacks runs the user scope's copy", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [reviewer("user")]);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, {
    claudeName: "demo:reviewer",
    definition: reviewerCopy("user"),
    model: { kind: "none" },
    takesVariable: true,
  });
});

test("D-CPL4-05: a plugin agent's answer names the value that its plugin wrote", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  const agent = reviewer("user");
  await installAgents(scopeRoot(environment, "user"), [{ ...agent, originalModel: "opus" }]);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, {
    claudeName: "demo:reviewer",
    definition: reviewerCopy("user"),
    model: { kind: "value", value: "opus" },
  });
});

const NESTED: GeneratedAgent = {
  plugin: "demo",
  sourceAgent: "security",
  generatedName: "pi-claude-marketplace-demo-review-security",
  lines: ["name: demo:review:security", "description: Checks security."],
};

const TOP_LEVEL_SECURITY: GeneratedAgent = {
  plugin: "demo",
  sourceAgent: "security",
  generatedName: "pi-claude-marketplace-demo-security",
  lines: ["name: demo:security", "description: Checks the top level."],
};

test("D-CF4-01: a nested plugin agent's name runs the copy of its own row", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [TOP_LEVEL_SECURITY, NESTED]);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:review:security", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, {
    claudeName: "demo:review:security",
    definition: {
      description: "Checks security.",
      systemPrompt: "You review security.",
      systemPromptMode: "replace",
      inheritProjectContext: false,
      inheritGlobalContext: false,
      inheritSkills: false,
    },
    model: { kind: "none" },
    takesVariable: true,
  });
});

for (const { label, agent } of [
  { label: "a name with no namespace does not match a nested row", agent: "demo:security" },
  { label: "a lower-case built-in name is unknown", agent: "explore" },
  { label: "an unknown name", agent: "nosuch" },
  { label: "a plugin agent's name without its prefix", agent: "security" },
  { label: "a name with a segment no name may hold", agent: "demo:..:security" },
  { label: "a plugin agent no index names", agent: "demo:writer" },
]) {
  test(`D-RG6-03: ${label} runs as general-purpose with one debug line`, async (t) => {
    // arrange
    const environment = await environmentOf(t);
    await installAgents(scopeRoot(environment, "user"), [NESTED]);
    const logged = captureDebugLog(t);

    // act
    const resolved = await resolveForkAgent("demo-fork", agent, {
      cwd: environment.cwd,
      projectTrusted: true,
    });

    // assert
    assert.deepStrictEqual(resolved, GENERAL_PURPOSE);
    assert.deepStrictEqual(logged, [
      `[fork] Forked command demo-fork: agent '${agent}' is not available as a fork base, running on 'general-purpose'`,
    ]);
  });
}

for (const agent of ["other:reviewer", "demo:writer"]) {
  test(`T-06-08: the name ${agent} does not take the agent of the top-level row demo:reviewer`, async (t) => {
    // arrange
    const environment = await environmentOf(t);
    await installAgents(scopeRoot(environment, "user"), [reviewer("user")]);
    captureDebugLog(t);

    // act
    const resolved = await resolveForkAgent("demo-fork", agent, {
      cwd: environment.cwd,
      projectTrusted: true,
    });

    // assert
    assert.deepStrictEqual(resolved, GENERAL_PURPOSE);
  });
}

test("T-06-10: the debug line shows a value with breaks, escapes, and format characters as one clean line", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  const logged = captureDebugLog(t);

  // act
  // U+200B is a zero-width space, a format character.
  await resolveForkAgent("demo-fork", "evil\n\u001B[31mred\u200B\ttab", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(logged, [
    "[fork] Forked command demo-fork: agent 'evil; red  tab' is not available as a fork base, running on 'general-purpose'",
  ]);
});

test("T-06-10: the debug line cuts a long value to 128 code units at a code point boundary", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  const logged = captureDebugLog(t);

  // act
  await resolveForkAgent("demo-fork", `${"a".repeat(127)}\u{1F600}tail`, {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(logged, [
    `[fork] Forked command demo-fork: agent '${"a".repeat(127)}' is not available as a fork base, running on 'general-purpose'`,
  ]);
});

test("NFR-10: a generated file outside the scope's agents directory is unreadable", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  const root = scopeRoot(environment, "user");
  await installAgents(root, [{ ...reviewer("user"), targetPath: path.join(root, "outside.md") }]);
  const logged = captureDebugLog(t);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, "unreadable");
  assert.deepStrictEqual(logged, [
    "[fork] Forked command demo-fork: agent 'demo:reviewer' did not read (PathContainmentError), so the fork failed",
  ]);
});

test("D-RG6-03: an agents index that does not read is unreadable", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await writeIndexText(scopeRoot(environment, "project"), "{ not json");
  const logged = captureDebugLog(t);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, "unreadable");
  assert.deepStrictEqual(logged, [
    "[fork] Forked command demo-fork: agent 'demo:reviewer' did not read (TypeError), so the fork failed",
  ]);
});

test("D-RG6-03: a generated file that does not parse is unreadable", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [
    { ...reviewer("user"), lines: ["name: [", "description: Broken."] },
  ]);
  const logged = captureDebugLog(t);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, "unreadable");
  assert.deepStrictEqual(logged, [
    "[fork] Forked command demo-fork: agent 'demo:reviewer' did not read (YAMLParseError), so the fork failed",
  ]);
});

test("D-RG6-03: a generated file that is missing is unreadable", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  const root = scopeRoot(environment, "user");
  await mkdir(path.join(root, "agents"), { recursive: true });
  await writeIndexText(
    root,
    JSON.stringify({ schemaVersion: 1, agents: [indexRow(root, reviewer("user"))] }),
  );
  const logged = captureDebugLog(t);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, "unreadable");
  assert.deepStrictEqual(logged, [
    "[fork] Forked command demo-fork: agent 'demo:reviewer' did not read (Error), so the fork failed",
  ]);
});

test("OBS-01: a thrown value that is no error is named by its type", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [reviewer("user")]);
  const logged = captureDebugLog(t);
  const reads = {
    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the case proves how a non-error rejection is named
    readText: () => Promise.reject("no file"),
  } satisfies ForkAgentReads;

  // act
  const resolved = await resolveForkAgent(
    "demo-fork",
    "demo:reviewer",
    { cwd: environment.cwd, projectTrusted: false },
    reads,
  );

  // assert
  assert.deepStrictEqual(resolved, "unreadable");
  assert.deepStrictEqual(logged, [
    "[fork] Forked command demo-fork: agent 'demo:reviewer' did not read (string), so the fork failed",
  ]);
});

test("D-RG6-03: a project agents index that does not read hides the user scope's copy", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [reviewer("user")]);
  await writeIndexText(scopeRoot(environment, "project"), "{ not json");

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, "unreadable");
});

test("D-RG6-03: a project agent runs although the user agents index does not read", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "project"), [reviewer("project")]);
  await writeIndexText(scopeRoot(environment, "user"), "{ not json");

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, {
    claudeName: "demo:reviewer",
    definition: reviewerCopy("project"),
    model: { kind: "none" },
    takesVariable: true,
  });
});

test("AG-4: an agents index whose row was dropped cannot say that an agent does not exist", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  await installAgents(scopeRoot(environment, "user"), [reviewer("user")]);
  await writeIndexText(
    scopeRoot(environment, "project"),
    JSON.stringify({ schemaVersion: 1, agents: [{ plugin: "demo" }] }),
  );
  const logged = captureDebugLog(t);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.deepStrictEqual(resolved, "unreadable");
  assert.deepStrictEqual(
    logged.filter((line) => line.startsWith("[fork]")),
    [
      "[fork] Forked command demo-fork: agent 'demo:reviewer' did not read (the project scope's agents index holds a dropped row), so the fork failed",
    ],
  );
});

test("A fork that names only unknown tools reports the agent and the tools", async (t) => {
  // arrange
  const environment = await environmentOf(t);
  const agent = reviewer("user");
  await installAgents(environment.agentDir, [
    { ...agent, lines: [...agent.lines, 'unknownTools: "Bad, Worse"'] },
  ]);

  // act
  const resolved = await resolveForkAgent("demo-fork", "demo:reviewer", {
    cwd: environment.cwd,
    projectTrusted: true,
  });

  // assert
  assert.ok(resolved !== "unreadable");
  assert.strictEqual(
    resolved.refusal,
    'Agent "demo:reviewer" cannot start. Unknown tools: Bad, Worse.',
  );
});
