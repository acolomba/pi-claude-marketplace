import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import { loadMainAgent } from "../../extensions/pi-claude-marketplace/orchestrators/main-agent.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  plainRow,
  sameGrantForms,
  writeAgent,
  writeIndex,
} from "../bridges/agents/agent-grant-seeds.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { pluginRecord, seedState, stateFor } from "./scope-state-seeds.ts";

import type { ToolCallEvent } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const NAME = "pi-claude-marketplace-demo-plain";

async function install(
  cwd: string,
  lines: string,
  options: {
    project?: boolean;
    disabled?: boolean;
    foreign?: boolean;
    folder?: boolean;
    otherTarget?: boolean;
    builtin?: boolean;
    types?: string[];
  } = {},
) {
  const scope = options.project ? "project" : "user";
  const locations = locationsFor(scope, cwd);
  const file = path.join(locations.agentsDir, NAME + ".md");
  const frontmatter = `---\nname: demo:plain\n${lines}\nprovenance:\n  generatedBy: pi-claude-marketplace\n---\n`;
  const marker = options.project ? `<!-- pi-claude-marketplace:project:${NAME} -->\n` : "";
  if (options.folder) {
    await mkdir(file, { recursive: true });
  } else {
    await writeAgent(
      file,
      options.foreign ? "Other" : frontmatter + "\n" + marker + scope + " prompt.\n",
    );
  }

  const row = plainRow(options.otherTarget ? "/other" : file);
  const grant = { frontmatter, warnings: [], droppedTools: [] };
  await writeIndex(locations, [
    {
      ...row,
      declaredName: "demo:plain",
      originalModel: "haiku",
      agentTypes: options.types,
      ...(options.builtin
        ? { mcpImplementation: "builtin", mcpForms: { builtin: grant } }
        : sameGrantForms(frontmatter)),
    },
  ]);
  const demo = pluginRecord("demo", !options.disabled);
  demo.resources.agents.push(NAME);
  demo.mainAgent = "plain";
  await seedState(locations.extensionRoot, stateFor(scope, cwd, { demo }));
}

function call(toolName: string, input: Record<string, unknown> = {}): ToolCallEvent {
  return { type: "tool_call", toolCallId: "tool", toolName, input };
}

test("an enabled project agent wins by name only when the project loads", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-agent-");
  await install(cwd, "tools: read");
  await install(cwd, "tools: write", { project: true });

  // act
  const user = await loadMainAgent(cwd, false, undefined);
  const project = await loadMainAgent(cwd, true, "demo:plain");
  const generated = await loadMainAgent(cwd, true, NAME);
  const missing = await loadMainAgent(cwd, true, "other");

  // assert
  assert.deepStrictEqual(
    [user?.prompt, project?.prompt, generated?.prompt, missing],
    ["user prompt.", "project prompt.", "project prompt.", undefined],
  );
  assert.deepStrictEqual(
    [user?.name, user?.model, user?.allows("read"), project?.allows("read")],
    ["demo:plain", "haiku", true, false],
  );
});

test("a disabled agent gives neither a default nor a choice for the flag", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-disabled-");
  await install(cwd, "tools: bash", { disabled: true });

  // act
  const selected = await loadMainAgent(cwd, false, "demo:plain");
  const fallback = await loadMainAgent(cwd, false, undefined);

  // assert
  assert.deepStrictEqual([selected, fallback], [undefined, undefined]);
});

for (const options of [{ folder: true }, { foreign: true }, { otherTarget: true }]) {
  test(`ignores a different agent file with ${JSON.stringify(options)}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "main-other-");
    await install(cwd, "tools: bash", options);

    // act
    const selected = await loadMainAgent(cwd, false, undefined);

    // assert
    assert.strictEqual(selected, undefined);
  });
}

test("checks every requested child, including parallel groups, and blocks unlisted tools", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-types-");
  await install(cwd, "tools: read,subagent", { types: ["demo:worker", "reviewer"] });
  const agent = await loadMainAgent(cwd, false, undefined);
  assert.ok(agent);
  const blocked = { block: true, reason: "The main agent cannot start this type of agent." };

  // act
  const answers = [
    call("subagent", { agent: " demo:worker " }),
    call("subagent", { tasks: [{ agent: "reviewer" }, { agent: "other" }] }),
    call("subagent", { options: { chain: [{ parallel: [{ agent: "other" }] }] } }),
    call("subagent", {}),
    call("subagent_workflow"),
    call("read"),
    call("write"),
  ].map(agent.check);

  // assert
  assert.deepStrictEqual(answers, [
    undefined,
    blocked,
    blocked,
    blocked,
    { block: true, reason: "Error: No such tool available: subagent_workflow" },
    undefined,
    { block: true, reason: "Error: No such tool available: write" },
  ]);
});

test("a deny removes the nested launch tools and every matching direct tool", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-excludes-");
  await install(cwd, "excludeTools: subagent,mcp__demo__*\ndeniedMcpServers: demo");
  const agent = await loadMainAgent(cwd, false, "demo:plain");
  assert.ok(agent);

  // act
  const tools = [
    "subagent",
    "subagent_launch",
    "read",
    "mcp__demo__query",
    "mcp__other__query",
  ].filter(agent.allows);
  const proxy = agent.check(call("mcp", { tool: "query", server: "demo" }));

  // assert
  assert.deepStrictEqual(tools, ["read", "mcp__other__query"]);
  assert.deepStrictEqual(proxy, { block: true, reason: "Error: No such tool available: query" });
});

for (const { builtin, server } of [
  { builtin: true, server: "plugin_demo_db" },
  { builtin: false, server: "plugin_demo_db_" },
]) {
  test(`permits a single tool and a whole server under the selector ${server}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "main-server-");
    await install(cwd, `tools: mcp:${server}/check.now,mcp:${server.replace("db", "web")}`, {
      builtin,
    });
    const agent = await loadMainAgent(cwd, false, undefined);
    assert.ok(agent);

    // act
    const allowed = [
      "mcp__plugin_demo_db__check_now",
      "mcp__plugin_demo_db__other",
      "mcp__plugin_demo_web__open",
      "mcp",
    ].filter(agent.allows);

    // assert
    assert.deepStrictEqual(allowed, [
      "mcp__plugin_demo_db__check_now",
      "mcp__plugin_demo_web__open",
    ]);
  });
}
