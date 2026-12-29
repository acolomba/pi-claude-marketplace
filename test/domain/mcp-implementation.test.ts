import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { classifyBuiltinMcpServer } from "../../extensions/pi-claude-marketplace/domain/mcp-builtin-features.ts";
import {
  adapterProxyName,
  effectiveMcpCompatibility,
  fittedAdapterToolName,
  joinedAdapterToolName,
  profileFor,
} from "../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import { classifyMcpServer } from "../../extensions/pi-claude-marketplace/domain/mcp-server-features.ts";

import type {
  ActiveMcpImplementation,
  EffectiveMcpCompatibility,
  McpImplementationId,
  RecordedMcpServer,
  RecordedMcpServers,
  StoredMcpCompatibility,
} from "../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";

describe("fittedAdapterToolName", () => {
  test("keeps a 64-character adapter name whole (D-PG1-07)", () => {
    // arrange
    const name = `mcp__plugin_demo_stub__${"x".repeat(41)}`;

    // act
    const fittedName = fittedAdapterToolName(name);

    // assert
    assert.strictEqual(fittedName, name);
  });

  test("cuts a 65-character adapter name to 55 characters and a hash (D-PG1-07)", () => {
    // arrange
    const name = `mcp__plugin_demo_stub__${"x".repeat(42)}`;

    // act
    const fittedName = fittedAdapterToolName(name);

    // assert
    assert.strictEqual(fittedName, `mcp__plugin_demo_stub__${"x".repeat(32)}_d4fc4a25`);
  });
});

describe("joinedAdapterToolName", () => {
  for (const { tool, name } of [
    { tool: "get.the.thing", name: "mcp__plugin_demo_stub__get_the_thing" },
    { tool: "mcp__plugin_demo_stub__echo", name: "mcp__plugin_demo_stub__echo" },
    { tool: "echo", name: "mcp__plugin_demo_stub__echo" },
    {
      tool: "mcp__plugin_demo_stub__",
      name: "mcp__plugin_demo_stub__mcp__plugin_demo_stub__",
    },
  ]) {
    test(`joins ${tool} under the adapter server key (D-PG1-07)`, () => {
      // arrange
      const serverKey = "plugin_demo_stub_";

      // act
      const joinedName = joinedAdapterToolName(serverKey, tool);

      // assert
      assert.strictEqual(joinedName, name);
    });
  }
});

describe("adapterProxyName", () => {
  for (const { title, key, proxyName } of [
    { title: "a plain key", key: "plugin_demo_srv_", proxyName: "mcp__plugin_demo_srv_" },
    {
      title: "a key with hyphens",
      key: "plugin_my-demo_srv-a_",
      proxyName: "mcp__plugin_my_demo_srv_a_",
    },
    {
      title: "a key of 59 characters",
      key: `plugin_demo_${"s".repeat(46)}_`,
      proxyName: `mcp__plugin_demo_${"s".repeat(46)}_`,
    },
    {
      title: "a key of 60 characters",
      key: `plugin_demo_${"s".repeat(47)}_`,
      proxyName: `mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a466835b6c3`,
    },
    {
      title: "a long key with a hyphen",
      key: `plugin_demo-x_${"s".repeat(47)}_`,
      proxyName: `mcp___mcpns__h_plugin_demo_x_${"s".repeat(18)}_3488d144df73cfa8`,
    },
    { title: "a key with a dot", key: "my_api.v1", proxyName: "mcp___mcpns_my__api_2e_v1" },
    {
      title: "a key that starts with the adapter's marker",
      key: "_mcpns_a",
      proxyName: "mcp___mcpns___mcpns__a",
    },
  ]) {
    test(`names the server's own proxy tool for ${title} (D-PO5-04)`, () => {
      // act
      const toolName = adapterProxyName(key);

      // assert
      assert.strictEqual(toolName, proxyName);
    });
  }
});

// @ts-expect-error the built-in profile can promise no prefix for a long namespace
void (profileFor("builtin").toolNamePrefix satisfies (plugin: string, server: string) => string);

interface NamingRow {
  readonly id: McpImplementationId;
  readonly serverName: string;
  readonly toolNamePrefix: string;
  readonly toolName: string;
  readonly grantSelector: string;
}

// Every row names server "api.v1" of plugin "my-plugin" and tool "get-item".
const NAMING_ROWS: readonly NamingRow[] = [
  {
    id: "adapter",
    serverName: "plugin_my-plugin_api_v1_",
    toolNamePrefix: "mcp__plugin_my-plugin_api_v1__",
    toolName: "mcp__plugin_my-plugin_api_v1__get-item",
    grantSelector: "mcp:plugin_my-plugin_api_v1_",
  },
  {
    id: "builtin",
    serverName: "plugin_my-plugin_api_v1",
    toolNamePrefix: "mcp__plugin_my_plugin_api_v1__",
    toolName: "mcp__plugin_my_plugin_api_v1__get_item",
    grantSelector: "mcp:plugin_my-plugin_api_v1",
  },
];

interface AdapterToolNameRow {
  readonly title: string;
  readonly tool: string;
  readonly toolName: string;
}

// pi-mcp-adapter's `formatToolName` with `toolPrefix: "mcp"`, for server "stub" of plugin "demo".
const ADAPTER_TOOL_NAME_ROWS: readonly AdapterToolNameRow[] = [
  {
    title: "D-PG1-07: keeps an adapter tool name of exactly 64 characters whole",
    tool: "x".repeat(41),
    toolName: `mcp__plugin_demo_stub__${"x".repeat(41)}`,
  },
  {
    title: "D-PG1-07: cuts a 65-character adapter tool name to 55 characters and a hash",
    tool: "x".repeat(42),
    toolName: `mcp__plugin_demo_stub__${"x".repeat(32)}_d4fc4a25`,
  },
  {
    title: "D-PG1-07: hashes a long adapter tool name after replacing dots",
    tool: "get.the.thing.with.dots.and.a.very.long.tool.name.indeed",
    toolName: "mcp__plugin_demo_stub__get_the_thing_with_dots_and_a_ve_210dc4f4",
  },
  {
    title: "ANAME-01: the adapter profile turns each dot in a tool name into an underscore",
    tool: "files.read.all",
    toolName: "mcp__plugin_demo_stub__files_read_all",
  },
  {
    title:
      "ANAME-01: the adapter profile does not prefix a tool name that already carries the prefix",
    tool: "mcp__plugin_demo_stub__echo",
    toolName: "mcp__plugin_demo_stub__echo",
  },
  {
    title: "ANAME-01: the adapter profile prefixes a tool name equal to the bare prefix",
    tool: "mcp__plugin_demo_stub__",
    toolName: "mcp__plugin_demo_stub__mcp__plugin_demo_stub__",
  },
];

interface BuiltinToolNameRow {
  readonly title: string;
  readonly plugin: string;
  readonly server: string;
  readonly tool: string;
  readonly toolName: string;
}

// Expected names were computed once with Pi's `createMcpToolName`.
const BUILTIN_TOOL_NAME_ROWS: readonly BuiltinToolNameRow[] = [
  {
    title: "D-MB-13: keeps a short built-in tool name whole",
    plugin: "demo",
    server: "stub",
    tool: "echo",
    toolName: "mcp__plugin_demo_stub__echo",
  },
  {
    title: "D-MB-13: keeps a built-in tool name of exactly 64 characters whole",
    plugin: "demo",
    server: "stub",
    tool: "a".repeat(41),
    toolName: `mcp__plugin_demo_stub__${"a".repeat(41)}`,
  },
  {
    title: "D-MB-13: cuts a 65-character built-in tool name to 55 characters, _, and 8 hex",
    plugin: "demo",
    server: "stub",
    tool: "a".repeat(42),
    toolName: `mcp__plugin_demo_stub__${"a".repeat(32)}_719baffe`,
  },
  {
    title: "D-MB-13: folds - in the server segment and the tool of a built-in tool name",
    plugin: "my-plugin",
    server: "api-v2",
    tool: "list-items",
    toolName: "mcp__plugin_my_plugin_api_v2__list_items",
  },
  {
    title: "D-MB-13: hashes the registered server name with - kept when it cuts a long name",
    plugin: "my-plugin",
    server: "api-v2",
    tool: `fetch-${"b".repeat(40)}`,
    toolName: `mcp__plugin_my_plugin_api_v2__fetch_${"b".repeat(19)}_3c0ec9f2`,
  },
  {
    title: "D-MB-13: replaces each UTF-16 code unit outside [A-Za-z0-9_] in a tool name",
    plugin: "demo",
    server: "stub",
    tool: "café-\u{1F600}",
    toolName: "mcp__plugin_demo_stub__caf____",
  },
];

interface LongNameRow {
  readonly title: string;
  readonly id: McpImplementationId;
  readonly plugin?: string;
  readonly server: string;
  readonly tool?: string;
  readonly toolNamePrefix: string | undefined;
  readonly toolName: string;
}

// Every row names tool "search_pages" of plugin "atlassian-confluence-tools".
// The built-in names were computed once with Pi's `createMcpToolName`.
const LONG_NAME_ROWS: readonly LongNameRow[] = [
  {
    title:
      "D-MB-13: the built-in profile promises a 55-character namespace that a cut tool name keeps",
    id: "builtin",
    server: "confluence-api",
    toolNamePrefix: "mcp__plugin_atlassian_confluence_tools_confluence_api__",
    toolName: "mcp__plugin_atlassian_confluence_tools_confluence_api___aa54f171",
  },
  {
    title:
      "D-MB-13: the built-in profile promises no prefix for a 56-character namespace, one past the kept length",
    id: "builtin",
    server: "confluence-apis",
    toolNamePrefix: undefined,
    toolName: "mcp__plugin_atlassian_confluence_tools_confluence_apis__56e6bbc3",
  },
  {
    title:
      "D-MB-13: the built-in profile promises no prefix for a namespace that a cut tool name loses",
    id: "builtin",
    server: "confluence-cloud",
    toolNamePrefix: undefined,
    toolName: "mcp__plugin_atlassian_confluence_tools_confluence_cloud_0e6bb645",
  },
  {
    title: "D-PG1-07: the adapter profile promises a 55-character namespace",
    id: "adapter",
    server: "confluence-api",
    toolNamePrefix: "mcp__plugin_atlassian-confluence-tools_confluence-api__",
    toolName: "mcp__plugin_atlassian-confluence-tools_confluence-api___7c3d5b4c",
  },
  {
    title: "D-PG1-07: the adapter profile promises no prefix past 55 characters",
    id: "adapter",
    server: "confluence-apis",
    toolNamePrefix: undefined,
    toolName: "mcp__plugin_atlassian-confluence-tools_confluence-apis__c55c12f9",
  },
  {
    title: "D-PG1-07: the adapter profile cuts inside a long server namespace",
    id: "adapter",
    server: "confluence-cloud",
    toolNamePrefix: undefined,
    toolName: "mcp__plugin_atlassian-confluence-tools_confluence-cloud_77c42b12",
  },
  {
    title: "D-PG1-07: cuts an 84-character adapter tool name inside the tool segment",
    id: "adapter",
    plugin: "chrome-devtools-mcp",
    server: "chrome-devtools",
    tool: "take_screenshot_of_the_current_page",
    toolNamePrefix: "mcp__plugin_chrome-devtools-mcp_chrome-devtools__",
    toolName: "mcp__plugin_chrome-devtools-mcp_chrome-devtools__take_s_d9a1c2f1",
  },
];

describe("profileFor", () => {
  for (const id of ["adapter", "builtin"] as const) {
    test(`MSEL-01: returns the same frozen ${id} profile on every call`, () => {
      // arrange
      const implementation = id;

      // act
      const profile = profileFor(implementation);

      // assert
      assert.strictEqual(profile, profileFor(implementation));
      assert.strictEqual(profile.id, implementation);
      assert.strictEqual(Object.isFrozen(profile), true);
    });
  }

  test("MSEL-01: the adapter profile classifies with the adapter verdict table", () => {
    // arrange
    const expectedClassify = classifyMcpServer;

    // act
    const profile = profileFor("adapter");

    // assert
    assert.strictEqual(profile.classify, expectedClassify);
  });

  test("MSEL-01: the built-in profile classifies with the built-in verdict table", () => {
    // arrange
    const expectedClassify = classifyBuiltinMcpServer;

    // act
    const profile = profileFor("builtin");

    // assert
    assert.strictEqual(profile.classify, expectedClassify);
  });

  for (const row of NAMING_ROWS) {
    test(`ANAME-01 / D-MB-13: the ${row.id} profile names a server, its tools, and its grant`, () => {
      // arrange
      const { id, ...expectedNames } = row;
      const profile = profileFor(id);

      // act
      const names = {
        serverName: profile.serverName("my-plugin", "api.v1"),
        toolNamePrefix: profile.toolNamePrefix("my-plugin", "api.v1"),
        toolName: profile.toolName("my-plugin", "api.v1", "get-item"),
        grantSelector: profile.grantSelector("my-plugin", "api.v1"),
      };

      // assert
      assert.deepStrictEqual(names, expectedNames);
    });
  }

  for (const {
    title,
    id,
    plugin = "atlassian-confluence-tools",
    server,
    tool = "search_pages",
    ...expectedNames
  } of LONG_NAME_ROWS) {
    test(title, () => {
      // arrange
      const profile = profileFor(id);

      // act
      const names = {
        toolNamePrefix: profile.toolNamePrefix(plugin, server),
        toolName: profile.toolName(plugin, server, tool),
      };

      // assert
      assert.deepStrictEqual(names, expectedNames);
    });
  }

  for (const { title, tool, toolName } of ADAPTER_TOOL_NAME_ROWS) {
    test(title, () => {
      // arrange
      const profile = profileFor("adapter");

      // act
      const adapterToolName = profile.toolName("demo", "stub", tool);

      // assert
      assert.strictEqual(adapterToolName, toolName);
    });
  }

  for (const { title, plugin, server, tool, toolName } of BUILTIN_TOOL_NAME_ROWS) {
    test(title, () => {
      // arrange
      const profile = profileFor("builtin");

      // act
      const builtinToolName = profile.toolName(plugin, server, tool);

      // assert
      assert.strictEqual(builtinToolName, toolName);
    });
  }
});

const IMPLEMENTATIONS = [
  "adapter",
  "builtin",
  "none",
] as const satisfies readonly ActiveMcpImplementation[];

// The adapter blocks `ws` and `bareElicitationCapability`; the built-in MCP
// blocks `ws` and `sse`.
function stdioServer(): RecordedMcpServer {
  return { name: "local", config: { command: "node" } };
}

function sseServer(): RecordedMcpServer {
  return { name: "events", config: { type: "sse", url: "https://mcp.example.com/sse" } };
}

function wsServer(): RecordedMcpServer {
  return { name: "socket", config: { type: "ws", url: "wss://mcp.example.com/ws" } };
}

function elicitingServer(): RecordedMcpServer {
  return { name: "asker", config: { command: "node", bareElicitationCapability: true } };
}

function malformedServer(): RecordedMcpServer {
  return { name: "broken", config: { command: "" } };
}

function storedVerdict(
  installable: boolean,
  unsupported: readonly string[],
): StoredMcpCompatibility {
  return { compatibility: { installable, notes: [], unsupported } };
}

function recordedServers(
  servers: readonly RecordedMcpServer[],
  bundle = false,
): RecordedMcpServers {
  return { kind: "recorded", servers, bundle };
}

interface EffectiveRow {
  readonly title: string;
  readonly stored: StoredMcpCompatibility;
  readonly recorded: RecordedMcpServers;
  readonly active: ActiveMcpImplementation;
  readonly effective: EffectiveMcpCompatibility;
}

const EFFECTIVE_ROWS: readonly EffectiveRow[] = [
  ...IMPLEMENTATIONS.map((active): EffectiveRow => ({
    title: `MREC-01: unreadable recorded servers keep the stored verdict under ${active}`,
    stored: storedVerdict(false, ["hooks", "mcpServers"]),
    recorded: { kind: "unreadable" },
    active,
    effective: { installable: false, unsupported: ["hooks", "mcpServers"], blocked: [] },
  })),
  ...IMPLEMENTATIONS.map((active): EffectiveRow => ({
    title: `MREC-01: a malformed recorded config keeps the stored verdict under ${active}`,
    stored: storedVerdict(true, ["skills"]),
    recorded: recordedServers([wsServer(), malformedServer()]),
    active,
    effective: { installable: true, unsupported: ["skills"], blocked: [] },
  })),
  {
    title:
      "MSEL-01: the built-in MCP blocks an sse server of an installable record and appends mcpServers",
    stored: storedVerdict(true, ["hooks"]),
    recorded: recordedServers([stdioServer(), sseServer()]),
    active: "builtin",
    effective: {
      installable: false,
      unsupported: ["hooks", "mcpServers"],
      blocked: [{ server: "events", feature: "sse" }],
    },
  },
  {
    title: "MSEL-01: a stored false with a non-MCP unsupported kind stays false",
    stored: storedVerdict(false, ["hooks"]),
    recorded: recordedServers([elicitingServer()]),
    active: "builtin",
    effective: { installable: false, unsupported: ["hooks"], blocked: [] },
  },
  {
    title: "MSEL-01: a stored false with no unsupported kind stays false",
    stored: storedVerdict(false, []),
    recorded: recordedServers([stdioServer()]),
    active: "builtin",
    effective: { installable: false, unsupported: [], blocked: [] },
  },
  ...IMPLEMENTATIONS.map((active): EffectiveRow => ({
    title: `MSEL-01: a bundle keeps mcpServers and installable false under ${active}`,
    stored: storedVerdict(false, ["mcpServers"]),
    recorded: recordedServers([stdioServer()], true),
    active,
    effective: { installable: false, unsupported: ["mcpServers"], blocked: [] },
  })),
  {
    title: "MSEL-01: a bundle blocks an installable neutral record under the built-in MCP",
    stored: storedVerdict(true, []),
    recorded: recordedServers([stdioServer()], true),
    active: "builtin",
    effective: { installable: false, unsupported: ["mcpServers"], blocked: [] },
  },
  ...IMPLEMENTATIONS.map((active): EffectiveRow => ({
    title: `MSEL-01: a stored mcpServers kind keeps the block under ${active}`,
    stored: storedVerdict(false, ["mcpServers"]),
    recorded: recordedServers([stdioServer()]),
    active,
    effective: { installable: false, unsupported: ["mcpServers"], blocked: [] },
  })),
  {
    title: "MSEL-01: a neutral record under the adapter is recomputed with the adapter profile",
    stored: storedVerdict(true, []),
    recorded: recordedServers([sseServer(), elicitingServer()]),
    active: "adapter",
    effective: {
      installable: false,
      unsupported: ["mcpServers"],
      blocked: [{ server: "asker", feature: "bareElicitationCapability" }],
    },
  },
  {
    title:
      "MSEL-01: with no implementation only a server both profiles block is blocked, with the adapter feature",
    stored: storedVerdict(true, []),
    recorded: recordedServers([sseServer(), wsServer(), elicitingServer()]),
    active: "none",
    effective: {
      installable: false,
      unsupported: ["mcpServers"],
      blocked: [{ server: "socket", feature: "ws" }],
    },
  },
  {
    title: "MSEL-01: with no implementation an sse and a bareElicitationCapability server run",
    stored: storedVerdict(true, []),
    recorded: recordedServers([sseServer(), elicitingServer()]),
    active: "none",
    effective: { installable: true, unsupported: [], blocked: [] },
  },
  {
    title: "MSEL-01: mcpServers keeps its stored position among the unsupported kinds",
    stored: storedVerdict(false, ["skills", "mcpServers", "hooks"]),
    recorded: recordedServers([sseServer()]),
    active: "builtin",
    effective: {
      installable: false,
      unsupported: ["skills", "mcpServers", "hooks"],
      blocked: [{ server: "events", feature: "sse" }],
    },
  },
  {
    title: "D-RG14-04: the built-in MCP cannot run a plugin's own MCP tool hook",
    stored: { ...storedVerdict(true, []), mcpToolHook: true },
    recorded: recordedServers([stdioServer()]),
    active: "builtin",
    effective: { installable: false, unsupported: ["hooks"], blocked: [] },
  },
  {
    title: "D-RG14-04: the built-in MCP cannot run a skill's MCP tool hook",
    stored: { ...storedVerdict(true, ["skills"]), skillMcpToolHook: true },
    recorded: recordedServers([]),
    active: "builtin",
    effective: { installable: false, unsupported: ["skills", "hooks"], blocked: [] },
  },
  {
    title: "D-RG14-04: MCP tool hooks of a plugin and of its skill add one hooks kind",
    stored: { ...storedVerdict(true, []), mcpToolHook: true, skillMcpToolHook: true },
    recorded: recordedServers([]),
    active: "builtin",
    effective: { installable: false, unsupported: ["hooks"], blocked: [] },
  },
  {
    title: "D-RG14-04: a stored hooks kind keeps its place and is not repeated",
    stored: { ...storedVerdict(true, ["hooks", "skills"]), mcpToolHook: true },
    recorded: recordedServers([stdioServer()]),
    active: "builtin",
    effective: { installable: false, unsupported: ["hooks", "skills"], blocked: [] },
  },
  {
    title: "D-RG14-04: the hooks kind of an MCP tool hook follows that of a blocked server",
    stored: { ...storedVerdict(true, []), mcpToolHook: true },
    recorded: recordedServers([sseServer()]),
    active: "builtin",
    effective: {
      installable: false,
      unsupported: ["mcpServers", "hooks"],
      blocked: [{ server: "events", feature: "sse" }],
    },
  },
  {
    title: "D-RG14-04: the built-in MCP cannot run the hook of a record with unreadable servers",
    stored: { ...storedVerdict(true, []), mcpToolHook: true },
    recorded: { kind: "unreadable" },
    active: "builtin",
    effective: { installable: false, unsupported: ["hooks"], blocked: [] },
  },
  {
    title: "D-RG14-04: the built-in MCP cannot run the hook of a record with a malformed server",
    stored: { ...storedVerdict(true, []), skillMcpToolHook: true },
    recorded: recordedServers([malformedServer()]),
    active: "builtin",
    effective: { installable: false, unsupported: ["hooks"], blocked: [] },
  },
  ...(["adapter", "none"] as const).flatMap((active): EffectiveRow[] => [
    {
      title: `D-RG14-04: MCP tool hooks change no verdict under ${active}`,
      stored: { ...storedVerdict(true, []), mcpToolHook: true, skillMcpToolHook: true },
      recorded: recordedServers([stdioServer()]),
      active,
      effective: { installable: true, unsupported: [], blocked: [] },
    },
    {
      title: `D-RG14-04: MCP tool hooks beside unreadable servers change no verdict under ${active}`,
      stored: { ...storedVerdict(true, []), mcpToolHook: true, skillMcpToolHook: true },
      recorded: { kind: "unreadable" },
      active,
      effective: { installable: true, unsupported: [], blocked: [] },
    },
  ]),
];

describe("effectiveMcpCompatibility", () => {
  for (const { title, stored, recorded, active, effective } of EFFECTIVE_ROWS) {
    test(title, () => {
      // arrange
      const expectedEffective = effective;

      // act
      const computed = effectiveMcpCompatibility(stored, recorded, active);

      // assert
      assert.deepStrictEqual(computed, expectedEffective);
    });
  }
});
