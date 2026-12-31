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
import { adapterProxyTool, builtinMcpTool, toolInfo } from "../platform/pi-inventory-seed.ts";

import { pluginRecord, seedState, stateFor } from "./scope-state-seeds.ts";

import type { ToolCallEvent } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const NO_TOOLS = { getAllTools: () => [], getCommands: () => [] };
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
    types?: string[] | null | undefined;
    denials?: string[];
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
      mcpDenials: options.denials,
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
  const user = await loadMainAgent(cwd, false, undefined, NO_TOOLS);
  const project = await loadMainAgent(cwd, true, "demo:plain", NO_TOOLS);
  const generated = await loadMainAgent(cwd, true, NAME, NO_TOOLS);
  const missing = await loadMainAgent(cwd, true, "other", NO_TOOLS);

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
  const selected = await loadMainAgent(cwd, false, "demo:plain", NO_TOOLS);
  const fallback = await loadMainAgent(cwd, false, undefined, NO_TOOLS);

  // assert
  assert.deepStrictEqual([selected, fallback], [undefined, undefined]);
});

for (const options of [{ folder: true }, { foreign: true }, { otherTarget: true }]) {
  test(`ignores a different agent file with ${JSON.stringify(options)}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "main-other-");
    await install(cwd, "tools: bash", options);

    // act
    const selected = await loadMainAgent(cwd, false, undefined, NO_TOOLS);

    // assert
    assert.strictEqual(selected, undefined);
  });
}

test("checks every requested child, including parallel groups, and blocks unlisted tools", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-types-");
  await install(cwd, "tools: read,subagent", { types: ["demo:worker", "reviewer"] });
  const agent = await loadMainAgent(cwd, false, undefined, NO_TOOLS);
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
  const agent = await loadMainAgent(cwd, false, "demo:plain", NO_TOOLS);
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

for (const { builtin, server, longName } of [
  {
    builtin: true,
    server: "plugin_demo_my-db",
    longName: "mcp__plugin_demo_my_db__check_xxxxxxxxxxxxxxxxxxxxxxxxx_d2f3746a",
  },
  {
    builtin: false,
    server: "plugin_demo_my-db_",
    longName: "mcp__plugin_demo_my-db__check_xxxxxxxxxxxxxxxxxxxxxxxxx_89ea6f93",
  },
]) {
  test(`checks the registered server and a shortened tool for ${server}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "main-server-");
    const web = server.replace("my-db", "my-web");
    await install(
      cwd,
      `tools: mcp:${server}/check.now,mcp:${server}/check.${"x".repeat(53)},mcp:${web}`,
      { builtin },
    );
    function listed(name: string, key: string) {
      const namespace = "mcp__" + key.replace("-", "_");
      return builtin
        ? { ...builtinMcpTool(), name, namespace: { name: namespace, aliases: [key] } }
        : { ...adapterProxyTool(), name, namespace: { name: namespace } };
    }

    const prefix = builtin ? "mcp__plugin_demo_my_" : "mcp__plugin_demo_my-";
    const check = prefix + "db__check_now";
    const open = prefix + "web__open";
    const other = prefix + "db__other";
    const privateTool = prefix + "web__private__query";
    const foreign = prefix + "web__foreign";
    const ambiguous = prefix + "web__ambiguous";
    const entries = [
      listed(check, server),
      listed(longName, server),
      listed(other, server),
      listed(open, web),
      listed(privateTool, web.replace("web", "web__private")),
      { ...listed(foreign, web), sourceInfo: toolInfo(foreign).sourceInfo },
      listed(ambiguous, web),
      listed(ambiguous, web),
    ];
    const pi = { getAllTools: () => entries, getCommands: () => [] };
    const agent = await loadMainAgent(cwd, false, undefined, pi);
    assert.ok(agent);

    // act
    const names = [
      check,
      longName,
      open,
      other,
      privateTool,
      foreign,
      ambiguous,
      prefix + "web__unknown",
      "mcp",
    ];
    const selected = names.filter(agent.allows);
    const callable = names.filter((name) => agent.check(call(name)) === undefined);
    entries.splice(0);
    const removed = agent.check(call(open));

    // assert
    assert.deepStrictEqual(selected, [check, longName, open]);
    assert.deepStrictEqual(callable, [check, longName, open]);
    assert.equal(removed?.block, true);
  });
}

test("an eager adapter tool needs an unambiguous server name when Pi lists no namespace", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-eager-");
  await install(cwd, "tools: mcp:plugin_demo_db_");
  const names = [
    "mcp__plugin_demo_db__open",
    "mcp__plugin_demo_db__private__query",
    "mcp__plugin_demo_db___query",
    `mcp__plugin_demo_db__${"x".repeat(34)}_da58cc7d`,
    "mcp__plugin_demo_other__open",
  ];
  const pi = {
    getCommands: () => [],
    getAllTools: () => names.map((name) => ({ ...adapterProxyTool(), name })),
  };
  const agent = await loadMainAgent(cwd, false, undefined, pi);
  assert.ok(agent);

  // act
  const selected = names.filter(agent.allows);

  // assert
  assert.deepStrictEqual(selected, ["mcp__plugin_demo_db__open"]);
});

test("an unreadable inventory grants no server tools", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-unknown-");
  await install(cwd, "tools: mcp:plugin_demo_db_");
  const pi = {
    getCommands: () => [],
    getAllTools: () => {
      throw new Error("unavailable");
    },
  };
  const agent = await loadMainAgent(cwd, false, undefined, pi);
  assert.ok(agent);

  // act
  const allowed = agent.allows("mcp__plugin_demo_db__open");

  // assert
  assert.equal(allowed, false);
});

for (const { types, expected } of [
  { types: undefined, expected: false },
  { types: null, expected: true },
]) {
  test(`an explicit child grant with recorded types ${String(types)} allows delegation: ${expected}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "main-legacy-");
    await install(cwd, "tools: subagent", { types });
    const agent = await loadMainAgent(cwd, false, "demo:plain", NO_TOOLS);
    assert.ok(agent);

    // act
    const available = agent.allows("subagent");
    const answer = agent.check(call("subagent", { agent: "writer" }));

    // assert
    assert.equal(available, expected);
    assert.equal(answer === undefined, expected);
  });
}

test("a skill denial and a single MCP tool denial reach the session judges", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-denied-");
  await install(cwd, "inheritSkills: false\nexcludeTools: mcp__plugin_demo_db__write", {
    denials: ["mcp__plugin_demo_db__write"],
  });

  // act
  const agent = await loadMainAgent(cwd, false, undefined, NO_TOOLS);

  // assert
  assert.deepStrictEqual(agent?.limits, ["mcp__plugin_demo_db__write", "Skill"]);
});

test("an older index with a direct MCP denial keeps the gateway closed", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "main-old-mcp-");
  await install(cwd, "excludeTools: mcp__plugin_demo_db__write");

  // act
  const agent = await loadMainAgent(cwd, false, undefined, NO_TOOLS);

  // assert
  assert.deepStrictEqual(agent?.limits, ["mcp__*"]);
});
