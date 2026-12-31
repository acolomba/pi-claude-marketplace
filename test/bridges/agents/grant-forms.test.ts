import assert from "node:assert/strict";
import test from "node:test";

import { convertAgentGrantForms } from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type { GrantFormInput } from "../../../extensions/pi-claude-marketplace/bridges/agents/grant-forms.ts";
import type { RawAgentFrontmatter } from "../../../extensions/pi-claude-marketplace/bridges/agents/types.ts";

const ADAPTER_ASYNC_WARNING =
  "tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before pi-mcp-adapter has cached the server's tools still fails";

const BUILTIN_ASYNC_WARNING =
  "tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before Pi's built-in MCP has listed the server's tools still fails";

/** The warning items as the generated file writes them: double-quoted, because each holds `: `. */
const ADAPTER_ASYNC_WARNING_ITEM = `"${ADAPTER_ASYNC_WARNING}"`;
const BUILTIN_ASYNC_WARNING_ITEM = `"${BUILTIN_ASYNC_WARNING}"`;

const BODY = "\nBody content.\n";

function agentInput(raw: RawAgentFrontmatter): GrantFormInput {
  return {
    pluginName: "acme",
    prefix: "acme",
    pluginRoot: "/root",
    pluginDataDir: "/data",
    knownSkills: [],
    discovered: {
      sourceName: "bot",
      generatedName: "pi-claude-marketplace-acme-bot",
      sourcePath: "/abs/path/source.md",
      sourceHash: "abc123",
      raw,
      body: "Body content.\n",
    },
    sourceHash: "abc",
    options: undefined,
  };
}

function yamlList(items: readonly string[]): string {
  return items.length === 0 ? " []" : items.map((item) => `\n    - ${item}`).join("");
}

/** The frontmatter block, with each provenance list item given as the file writes it. */
function expectedFrontmatter(expected: {
  readonly toolsLine?: string;
  readonly inheritSkills: boolean;
  readonly async?: true;
  readonly memoryLines?: string;
  readonly originalModel?: string;
  readonly droppedTools: readonly string[];
  readonly warnings: readonly string[];
}): string {
  const toolsLine = expected.toolsLine === undefined ? "" : `${expected.toolsLine}\n`;
  const originalModel =
    expected.originalModel === undefined ? "" : `  originalModel: ${expected.originalModel}\n`;
  return `---
name: acme:bot
description: d
aliases: pi-claude-marketplace-acme-bot
${toolsLine}systemPromptMode: replace
inheritProjectContext: true
inheritGlobalContext: true
inheritSkills: ${expected.inheritSkills}
${expected.async === true ? "async: true\n" : ""}${expected.memoryLines ?? ""}provenance:
  generatedBy: pi-claude-marketplace
  sourcePlugin: acme
  sourceAgent: bot
  sourcePath: /abs/path/source.md
${originalModel}  droppedFields: []
  droppedTools:${yamlList(expected.droppedTools)}
  warnings:${yamlList(expected.warnings)}
---
`;
}

const ADAPTER_QUERY_FRONTMATTER = expectedFrontmatter({
  toolsLine: "tools: read,mcp:plugin_acme_db_/query",
  inheritSkills: false,
  async: true,
  droppedTools: [],
  warnings: [ADAPTER_ASYNC_WARNING_ITEM],
});

/** A stdio server that asks for elicitation, which pi-mcp-adapter cannot run, and a plain one. */
const ELICITING_AND_PLAIN_SERVERS = {
  asker: { command: "node", bareElicitationCapability: true },
  db: { command: "node" },
};

const BUILTIN_QUERY_FRONTMATTER = expectedFrontmatter({
  toolsLine: "tools: read,mcp:plugin_acme_db/query",
  inheritSkills: false,
  async: true,
  droppedTools: [],
  warnings: [BUILTIN_ASYNC_WARNING_ITEM],
});

test("MGRT-01: a built-in run writes the built-in form and records both forms on the row", () => {
  // arrange
  const input = agentInput({ description: "d", tools: "Read, mcp__plugin_acme_db__query" });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers: { db: { command: "node" } },
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, BUILTIN_QUERY_FRONTMATTER + BODY);
  assert.deepStrictEqual(agent.warnings, [BUILTIN_ASYNC_WARNING]);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "builtin",
    mcpForms: {
      builtin: {
        frontmatter: BUILTIN_QUERY_FRONTMATTER,
        warnings: [BUILTIN_ASYNC_WARNING],
        droppedTools: [],
      },
      adapter: {
        frontmatter: ADAPTER_QUERY_FRONTMATTER,
        warnings: [ADAPTER_ASYNC_WARNING],
        droppedTools: [],
      },
    },
  });
});

test("D-CPL4-01: both stored forms of an agent with a model leave the line out and record the value", () => {
  // arrange
  const input = agentInput({
    description: "d",
    model: "opus",
    tools: "Read, mcp__plugin_acme_db__query",
  });
  const model = { originalModel: "opus" };

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "adapter",
    declaredMcpServers: { db: { command: "node" } },
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.originalModel, "opus");
  assert.deepStrictEqual(
    [recorded.mcpForms.adapter?.frontmatter, recorded.mcpForms.builtin?.frontmatter],
    [
      expectedFrontmatter({
        ...model,
        toolsLine: "tools: read,mcp:plugin_acme_db_/query",
        inheritSkills: false,
        async: true,
        droppedTools: [],
        warnings: [ADAPTER_ASYNC_WARNING_ITEM],
      }),
      expectedFrontmatter({
        ...model,
        toolsLine: "tools: read,mcp:plugin_acme_db/query",
        inheritSkills: false,
        async: true,
        droppedTools: [],
        warnings: [BUILTIN_ASYNC_WARNING_ITEM],
      }),
    ],
  );
});

for (const active of ["adapter", "none"] as const) {
  test(`MGRT-01: an active implementation of ${active} writes the adapter form and records both forms on the row`, () => {
    // arrange
    const input = agentInput({ description: "d", tools: "Read, mcp__plugin_acme_db__query" });

    // act
    const { agent, recorded } = convertAgentGrantForms(input, {
      active,
      declaredMcpServers: { db: { command: "node" } },
      memoryServers: new Set<string>(),
    });

    // assert
    assert.strictEqual(agent.fileContent, ADAPTER_QUERY_FRONTMATTER + BODY);
    assert.deepStrictEqual(recorded, {
      mcpImplementation: "adapter",
      mcpForms: {
        adapter: {
          frontmatter: ADAPTER_QUERY_FRONTMATTER,
          warnings: [ADAPTER_ASYNC_WARNING],
          droppedTools: [],
        },
        builtin: {
          frontmatter: BUILTIN_QUERY_FRONTMATTER,
          warnings: [BUILTIN_ASYNC_WARNING],
          droppedTools: [],
        },
      },
    });
  });
}

for (const { label, options, body } of [
  {
    label: "D-PG10-13: the file's form holds the filled body after the block the swap replaces",
    options: { ...resolveOptions({}), values: new Map([["mode", "fast"]]) },
    body: "\nMode fast.\n",
  },
  {
    label: "D-PG10-21: a plugin with no options keeps the reference after either form's block",
    options: undefined,
    body: "\nMode ${user_config.mode}.\n",
  },
]) {
  test(label, () => {
    // arrange
    const base = agentInput({ description: "d", tools: "Read, mcp__plugin_acme_db__query" });
    const input: GrantFormInput = {
      ...base,
      discovered: { ...base.discovered, body: "Mode ${user_config.mode}.\n" },
      options,
    };

    // act
    const { agent, recorded } = convertAgentGrantForms(input, {
      active: "builtin",
      declaredMcpServers: { db: { command: "node" } },
      memoryServers: new Set<string>(),
    });

    // assert
    assert.deepStrictEqual(
      {
        fileContent: agent.fileContent,
        recordedBlocks: [
          recorded.mcpForms?.builtin?.frontmatter,
          recorded.mcpForms?.adapter?.frontmatter,
        ],
      },
      {
        fileContent: BUILTIN_QUERY_FRONTMATTER + body,
        recordedBlocks: [BUILTIN_QUERY_FRONTMATTER, ADAPTER_QUERY_FRONTMATTER],
      },
    );
  });
}

test("MGRT-01 / RMV-05: an agent that renders the same in both forms stores both forms", () => {
  // arrange
  const frontmatter = expectedFrontmatter({
    toolsLine: "tools: read",
    inheritSkills: false,
    droppedTools: [],
    warnings: [],
  });
  const form = { frontmatter, warnings: [], droppedTools: [] };
  const input = agentInput({ description: "d", tools: "Read" });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers: { db: { command: "node" } },
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, frontmatter + BODY);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "builtin",
    mcpForms: { builtin: form, adapter: form },
  });
});

test("D-PG7-12: a whole-server grant with a per-tool deny records each form with its own selector and exclude name", () => {
  // arrange
  const adapterFrontmatter = expectedFrontmatter({
    toolsLine: "tools: read,mcp:plugin_acme_my-db_\nexcludeTools: mcp__plugin_acme_my-db__a_b",
    inheritSkills: false,
    async: true,
    droppedTools: [],
    warnings: [ADAPTER_ASYNC_WARNING_ITEM],
  });
  const builtinFrontmatter = expectedFrontmatter({
    toolsLine: "tools: read,mcp:plugin_acme_my-db\nexcludeTools: mcp__plugin_acme_my_db__a_b",
    inheritSkills: false,
    async: true,
    droppedTools: [],
    warnings: [BUILTIN_ASYNC_WARNING_ITEM],
  });
  const input = agentInput({
    description: "d",
    tools: "Read, mcp__plugin_acme_my-db",
    disallowedTools: "mcp__plugin_acme_my-db__a.b",
  });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "adapter",
    declaredMcpServers: { "my-db": { command: "node" } },
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, adapterFrontmatter + BODY);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "adapter",
    mcpForms: {
      adapter: {
        frontmatter: adapterFrontmatter,
        warnings: [ADAPTER_ASYNC_WARNING],
        droppedTools: [],
      },
      builtin: {
        frontmatter: builtinFrontmatter,
        warnings: [BUILTIN_ASYNC_WARNING],
        droppedTools: [],
      },
    },
  });
});

test("D-CF6-10: an omitted tools list in a plugin with a stdio server records both forms for their async warnings", () => {
  // arrange
  const adapterFrontmatter = expectedFrontmatter({
    toolsLine: "allowNestedSubagents: true",
    inheritSkills: true,
    async: true,
    droppedTools: [],
    warnings: [ADAPTER_ASYNC_WARNING_ITEM],
  });
  const builtinFrontmatter = expectedFrontmatter({
    toolsLine: "allowNestedSubagents: true",
    inheritSkills: true,
    async: true,
    droppedTools: [],
    warnings: [BUILTIN_ASYNC_WARNING_ITEM],
  });
  const input = agentInput({ description: "d" });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers: { db: { command: "node" } },
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, builtinFrontmatter + BODY);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "builtin",
    mcpForms: {
      builtin: {
        frontmatter: builtinFrontmatter,
        warnings: [BUILTIN_ASYNC_WARNING],
        droppedTools: [],
      },
      adapter: {
        frontmatter: adapterFrontmatter,
        warnings: [ADAPTER_ASYNC_WARNING],
        droppedTools: [],
      },
    },
  });
});

test("MGRT-01: an sse grant stays in the adapter form and is dropped from the built-in form", () => {
  // arrange
  const builtinFrontmatter = expectedFrontmatter({
    toolsLine: "tools: read",
    inheritSkills: false,
    droppedTools: ["mcp__plugin_acme_web__get"],
    warnings: [],
  });
  const adapterFrontmatter = expectedFrontmatter({
    toolsLine: "tools: read,mcp:plugin_acme_web_/get",
    inheritSkills: false,
    async: true,
    droppedTools: [],
    warnings: [ADAPTER_ASYNC_WARNING_ITEM],
  });
  const input = agentInput({ description: "d", tools: "Read, mcp__plugin_acme_web__get" });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers: { web: { type: "sse", url: "https://web.example/sse" } },
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, builtinFrontmatter + BODY);
  assert.deepStrictEqual(agent.droppedTools, ["mcp__plugin_acme_web__get"]);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "builtin",
    mcpForms: {
      builtin: {
        frontmatter: builtinFrontmatter,
        warnings: [],
        droppedTools: ["mcp__plugin_acme_web__get"],
      },
      adapter: {
        frontmatter: adapterFrontmatter,
        warnings: [ADAPTER_ASYNC_WARNING],
        droppedTools: [],
      },
    },
  });
});

test("D-RG15-01: an agent with memory whose only tool is of an sse server stores both forms with the memory field", () => {
  // arrange
  const memoryLines = "memory:\n  scope: user\n  path: acme-bot\n";
  const adapterFrontmatter = expectedFrontmatter({
    toolsLine: "tools: mcp:plugin_acme_web_/get,write,edit,read",
    inheritSkills: false,
    async: true,
    memoryLines,
    droppedTools: [],
    warnings: [ADAPTER_ASYNC_WARNING_ITEM],
  });
  const builtinFrontmatter = expectedFrontmatter({
    toolsLine: "tools: write,edit,read",
    inheritSkills: false,
    memoryLines,
    droppedTools: ["mcp__plugin_acme_web__get"],
    warnings: [],
  });
  const input = agentInput({
    description: "d",
    tools: "mcp__plugin_acme_web__get",
    memory: "user",
  });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "adapter",
    declaredMcpServers: { web: { type: "sse", url: "https://web.example/sse" } },
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(
    agent.fileContent,
    adapterFrontmatter +
      "\n<!-- pi-claude-marketplace:user:pi-claude-marketplace-acme-bot -->" +
      BODY,
  );
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "adapter",
    mcpForms: {
      adapter: {
        frontmatter: adapterFrontmatter,
        warnings: [ADAPTER_ASYNC_WARNING],
        droppedTools: [],
      },
      builtin: {
        frontmatter: builtinFrontmatter,
        warnings: [],
        droppedTools: ["mcp__plugin_acme_web__get"],
      },
    },
  });
});

function unknownGrant(name: string) {
  return {
    frontmatter: expectedFrontmatter({
      toolsLine: 'tools: ""\nunknownTools: ' + name,
      inheritSkills: false,
      droppedTools: [name],
      warnings: [],
    }),
    droppedTools: [name],
    warnings: [],
  };
}

test("a built-in run records unknown tools when only the adapter can run the server", () => {
  // arrange
  const input = agentInput({ description: "d", tools: "mcp__plugin_acme_web__get" });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers: { web: { type: "sse", url: "https://web.example/sse" } },
    memoryServers: new Set<string>(),
  });

  // assert
  const expectedForm = unknownGrant("mcp__plugin_acme_web__get");
  assert.deepStrictEqual(recorded.mcpForms.builtin, expectedForm);
  assert.strictEqual(agent.fileContent, expectedForm.frontmatter + BODY);
});

for (const active of ["adapter", "none"] as const) {
  test(`an active implementation of ${active} records unknown tools for the built-in form`, () => {
    // arrange
    const adapterFrontmatter = expectedFrontmatter({
      toolsLine: "tools: mcp:plugin_acme_web_/get",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [ADAPTER_ASYNC_WARNING_ITEM],
    });
    const input = agentInput({ description: "d", tools: "mcp__plugin_acme_web__get" });

    // act
    const { agent, recorded } = convertAgentGrantForms(input, {
      active,
      declaredMcpServers: { web: { type: "sse", url: "https://web.example/sse" } },
      memoryServers: new Set<string>(),
    });

    // assert
    assert.strictEqual(agent.fileContent, adapterFrontmatter + BODY);
    assert.deepStrictEqual(recorded, {
      mcpImplementation: "adapter",
      mcpForms: {
        builtin: unknownGrant("mcp__plugin_acme_web__get"),
        adapter: {
          frontmatter: adapterFrontmatter,
          warnings: [ADAPTER_ASYNC_WARNING],
          droppedTools: [],
        },
      },
    });
  });
}

test("ANAME-02 / MGRT-01: each form maps only the declared servers its implementation runs", () => {
  // arrange
  const adapterFrontmatter = expectedFrontmatter({
    toolsLine: "tools: read,mcp:plugin_acme_db_/query",
    inheritSkills: false,
    async: true,
    droppedTools: ["mcp__plugin_acme_asker__ask"],
    warnings: [ADAPTER_ASYNC_WARNING_ITEM],
  });
  const builtinFrontmatter = expectedFrontmatter({
    toolsLine: "tools: read,mcp:plugin_acme_asker/ask,mcp:plugin_acme_db/query",
    inheritSkills: false,
    async: true,
    droppedTools: [],
    warnings: [BUILTIN_ASYNC_WARNING_ITEM],
  });
  const input = agentInput({
    description: "d",
    tools: "Read, mcp__plugin_acme_asker__ask, mcp__plugin_acme_db__query",
  });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "adapter",
    declaredMcpServers: ELICITING_AND_PLAIN_SERVERS,
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, adapterFrontmatter + BODY);
  assert.deepStrictEqual(agent.droppedTools, ["mcp__plugin_acme_asker__ask"]);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "adapter",
    mcpForms: {
      adapter: {
        frontmatter: adapterFrontmatter,
        warnings: [ADAPTER_ASYNC_WARNING],
        droppedTools: ["mcp__plugin_acme_asker__ask"],
      },
      builtin: {
        frontmatter: builtinFrontmatter,
        warnings: [BUILTIN_ASYNC_WARNING],
        droppedTools: [],
      },
    },
  });
});

test("a built-in run records unknown tools for the adapter form", () => {
  // arrange
  const builtinFrontmatter = expectedFrontmatter({
    toolsLine: "tools: mcp:plugin_acme_asker/ask",
    inheritSkills: false,
    async: true,
    droppedTools: [],
    warnings: [BUILTIN_ASYNC_WARNING_ITEM],
  });
  const input = agentInput({ description: "d", tools: "mcp__plugin_acme_asker__ask" });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers: ELICITING_AND_PLAIN_SERVERS,
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, builtinFrontmatter + BODY);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "builtin",
    mcpForms: {
      adapter: unknownGrant("mcp__plugin_acme_asker__ask"),
      builtin: {
        frontmatter: builtinFrontmatter,
        warnings: [BUILTIN_ASYNC_WARNING],
        droppedTools: [],
      },
    },
  });
});

test("ANAME-02 / MGRT-01 / RMV-05: with no declared server and no implementation the agent maps no MCP server and stores the adapter form held beside the built-in form", () => {
  // arrange
  const frontmatter = expectedFrontmatter({
    toolsLine: "tools: read",
    inheritSkills: false,
    droppedTools: ["mcp__plugin_acme_db__query"],
    warnings: [],
  });
  const form = { frontmatter, warnings: [], droppedTools: ["mcp__plugin_acme_db__query"] };
  const input = agentInput({ description: "d", tools: "Read, mcp__plugin_acme_db__query" });

  // act
  const { agent, recorded } = convertAgentGrantForms(input, {
    active: "none",
    declaredMcpServers: {},
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, frontmatter + BODY);
  assert.deepStrictEqual(recorded, {
    mcpImplementation: "adapter",
    mcpForms: { adapter: form, builtin: form },
  });
});

test("MGRT-01: the built-in form maps every supported declared server, one named __proto__ among them", () => {
  // arrange
  const builtinFrontmatter = expectedFrontmatter({
    toolsLine: "tools: mcp:plugin_acme___proto__,mcp:plugin_acme_zed",
    inheritSkills: false,
    async: true,
    droppedTools: ["mcp__plugin_acme_web"],
    warnings: [BUILTIN_ASYNC_WARNING_ITEM],
  });
  const declaredMcpServers = {
    zed: { command: "zed" },
    web: { type: "sse", url: "https://web.example/sse" },
    ["__proto__"]: { command: "proto" },
  };
  const input = agentInput({
    description: "d",
    tools: "mcp__plugin_acme___proto__, mcp__plugin_acme_zed, mcp__plugin_acme_web",
  });

  // act
  const { agent } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers,
    memoryServers: new Set<string>(),
  });

  // assert
  assert.strictEqual(agent.fileContent, builtinFrontmatter + BODY);
});

for (const { title, server, adapterExcludes } of [
  {
    title: "whose args name an option",
    server: { command: "node", args: ["--team", "${user_config.team}"] },
    adapterExcludes:
      "mcp__plugin_acme_db__query,mcp__plugin_acme_db___query,mcp__plugin_acme_db___query_bcdc154d,mcp__plugin_acme_db_",
  },
  {
    title: "whose url names an option",
    server: { type: "http", url: "https://db.example/${user_config.team}" },
    adapterExcludes:
      "mcp__plugin_acme_db__query,mcp__plugin_acme_db___query,mcp__plugin_acme_db___query_bcdc154d,mcp__plugin_acme_db_",
  },
  {
    title: "whose env alone names an option",
    server: { command: "node", env: { TEAM: "${user_config.team}" } },
    adapterExcludes: "mcp__plugin_acme_db__query",
  },
  {
    title: "whose headers alone name an option",
    server: {
      type: "http",
      url: "https://db.example/mcp",
      headers: { "X-Team": "${user_config.team}" },
    },
    adapterExcludes: "mcp__plugin_acme_db__query",
  },
  {
    title: "that names no option",
    server: { command: "node", env: { TEAM: "core" } },
    adapterExcludes: "mcp__plugin_acme_db__query",
  },
]) {
  test(`D-PO5-04: the adapter form excludes a denied tool of a server ${title} under ${adapterExcludes.split(",").length} of its names, and the built-in form under one name`, () => {
    // arrange
    const adapterFrontmatter = expectedFrontmatter({
      toolsLine: `tools: mcp:plugin_acme_db_\nexcludeTools: ${adapterExcludes}`,
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [ADAPTER_ASYNC_WARNING_ITEM],
    });
    const builtinFrontmatter = expectedFrontmatter({
      toolsLine: "tools: mcp:plugin_acme_db\nexcludeTools: mcp__plugin_acme_db__query",
      inheritSkills: false,
      async: true,
      droppedTools: [],
      warnings: [BUILTIN_ASYNC_WARNING_ITEM],
    });
    const input = agentInput({
      description: "d",
      tools: "mcp__plugin_acme_db",
      disallowedTools: "mcp__plugin_acme_db__query",
    });

    // act
    const { recorded } = convertAgentGrantForms(input, {
      active: "adapter",
      declaredMcpServers: { db: server },
      memoryServers: new Set<string>(),
    });

    // assert
    assert.deepStrictEqual(recorded, {
      mcpImplementation: "adapter",
      mcpForms: {
        adapter: {
          frontmatter: adapterFrontmatter,
          warnings: [ADAPTER_ASYNC_WARNING],
          droppedTools: [],
        },
        builtin: {
          frontmatter: builtinFrontmatter,
          warnings: [BUILTIN_ASYNC_WARNING],
          droppedTools: [],
        },
      },
    });
  });
}

const ADAPTER_WHOLE_FRONTMATTER = expectedFrontmatter({
  toolsLine: "tools: read,mcp:plugin_acme_db_",
  inheritSkills: false,
  async: true,
  droppedTools: [],
  warnings: [ADAPTER_ASYNC_WARNING_ITEM],
});

for (const active of ["adapter", "none"] as const) {
  test(`D-PO5-04: an active implementation of ${active} gives the memory form of an agent whose server has no entry, beside the unchanged adapter form`, () => {
    // arrange
    const input = agentInput({ description: "d", tools: "Read, mcp__plugin_acme_db" });

    // act
    const { agent, recorded, memoryForm } = convertAgentGrantForms(input, {
      active,
      declaredMcpServers: { db: { command: "node" } },
      memoryServers: new Set(["plugin_acme_db_"]),
    });

    // assert
    assert.strictEqual(agent.fileContent, ADAPTER_WHOLE_FRONTMATTER + BODY);
    assert.deepStrictEqual(recorded.mcpForms.adapter, {
      frontmatter: ADAPTER_WHOLE_FRONTMATTER,
      warnings: [ADAPTER_ASYNC_WARNING],
      droppedTools: [],
    });
    assert.deepStrictEqual(memoryForm, {
      frontmatter: expectedFrontmatter({
        toolsLine: "tools: read,mcp__plugin_acme_db_",
        inheritSkills: false,
        async: true,
        droppedTools: [],
        warnings: [ADAPTER_ASYNC_WARNING_ITEM],
      }),
      warnings: [ADAPTER_ASYNC_WARNING],
      droppedTools: [],
      agent: "acme:bot",
      leftOut: [],
      starts: true,
    });
  });
}

for (const { label, active, memoryServers } of [
  {
    label: "a built-in run",
    active: "builtin",
    memoryServers: new Set(["plugin_acme_db_"]),
  },
  {
    label: "a server that has its entry",
    active: "adapter",
    memoryServers: new Set<string>(),
  },
] as const) {
  test(`D-PO5-04: ${label} gives no memory form`, () => {
    // arrange
    const input = agentInput({ description: "d", tools: "Read, mcp__plugin_acme_db" });

    // act
    const forms = convertAgentGrantForms(input, {
      active,
      declaredMcpServers: { db: { command: "node" } },
      memoryServers,
    });

    // assert
    assert.strictEqual(forms.memoryForm, undefined);
  });
}

test("a project turn limit binds its generated name before option values are filled", () => {
  // arrange
  const input = agentInput({ description: "d", maxTurns: "3" });
  const options = { ...resolveOptions({}), values: new Map([["mode", "fast"]]) };
  const body = "Mode: ${user_config.mode}\n";
  const marker = "\n<!-- pi-claude-marketplace:project:pi-claude-marketplace-acme-bot -->\n";

  // act
  const { agent } = convertAgentGrantForms(
    { ...input, projectDir: "/project", options, discovered: { ...input.discovered, body } },
    { active: "adapter", declaredMcpServers: {}, memoryServers: new Set() },
  );

  // assert
  assert.strictEqual(agent.fileContent, agent.frontmatter + marker + "Mode: fast\n");
  assert.strictEqual(agent.optionBody?.template, marker + body);
});

test("a built-in agent retains the binding for an adapter-only server deny", () => {
  // arrange
  const input = agentInput({ description: "d", disallowedTools: "mcp__plugin_acme_db" });

  // act
  const { agent } = convertAgentGrantForms(input, {
    active: "builtin",
    declaredMcpServers: { db: { command: "node" } },
    memoryServers: new Set(),
  });

  // assert
  assert.strictEqual(
    agent.fileContent,
    agent.frontmatter +
      "\n<!-- pi-claude-marketplace:user:pi-claude-marketplace-acme-bot -->" +
      BODY,
  );
});
