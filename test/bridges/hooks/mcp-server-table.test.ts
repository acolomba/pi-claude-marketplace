import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  findMcpServer,
  hookMcpServerKey,
  mcpServerEntries,
  type McpServerEntry,
  type McpServerNamesReader,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";

import type { McpToolIdentity } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";

type StoredPlugin = ExtensionState["marketplaces"][string]["plugins"][string];

function storedPlugin(servers: readonly string[], enabled = true): StoredPlugin {
  return {
    version: "1.0.0",
    resolvedSource: "/plugins/demo",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled,
    provenance: "explicit",
    installedAt: "2026-11-14T10:00:00.000Z",
    updatedAt: "2026-11-14T10:00:00.000Z",
    hookEntries: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    mcpServerConfigs: servers.map((name) => ({ name, config: { command: "stub" } })),
  };
}

function scopeState(
  scope: "user" | "project",
  plugins: Record<string, StoredPlugin>,
): ExtensionState["marketplaces"][string] {
  return {
    name: `${scope}-catalog`,
    scope,
    source: { kind: "path", raw: "/catalog", logical: "/catalog" },
    addedFromCwd: "/workspace",
    manifestPath: "/catalog/.claude-plugin/marketplace.json",
    marketplaceRoot: "/catalog",
    lastSuccessfulManifest: JSON.stringify({
      name: `${scope}-catalog`,
      owner: { name: "fixtures" },
      plugins: [],
    }),
    plugins,
  };
}

function stateOf(...marketplaces: ExtensionState["marketplaces"][string][]): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: Object.fromEntries(
      marketplaces.map((marketplace) => [marketplace.name, marketplace]),
    ),
  };
}

function demoStubEntry(): McpServerEntry {
  return {
    builtinServer: "plugin_demo_stub",
    adapterKey: "plugin_demo_stub_",
    server: { name: "plugin:demo:stub", source: "plugin" },
  };
}

function adapterTool(piName: string, claudeName?: string): McpToolIdentity {
  return { piName, builtinServer: undefined, ...(claudeName === undefined ? {} : { claudeName }) };
}

interface NamesRead {
  readonly scope: string;
  readonly marketplace: string;
  readonly plugin: string;
}

/** A names reader that answers `names` for every record and records each read. */
function namesReader(names: readonly string[]): {
  readonly reads: NamesRead[];
  readonly read: McpServerNamesReader;
} {
  const reads: NamesRead[] = [];
  return {
    reads,
    read(locations, marketplace, plugin) {
      reads.push({ scope: locations.scope, marketplace: marketplace.name, plugin });
      return Promise.resolve(names);
    },
  };
}

const USER_LOCATIONS = locationsFor("user", "/workspace");

describe("mcpServerEntries", () => {
  test("names each server the reader gives for an enabled record under both keys (D-PG6-07)", async () => {
    // arrange
    const state = stateOf(scopeState("user", { demo: storedPlugin(["ignored"]) }));
    const reader = namesReader(["stub"]);

    // act
    const entries = await mcpServerEntries(state, USER_LOCATIONS, reader.read);

    // assert
    assert.deepStrictEqual(entries, [demoStubEntry()]);
    assert.deepStrictEqual(reader.reads, [
      { scope: "user", marketplace: "user-catalog", plugin: "demo" },
    ]);
  });

  test("keeps a `-` and a `.` of the server name in the name it sends", async () => {
    // arrange
    const state = stateOf(scopeState("user", { demo: storedPlugin([]) }));

    // act
    const entries = await mcpServerEntries(
      state,
      USER_LOCATIONS,
      namesReader(["stub-server.v1"]).read,
    );

    // assert
    assert.deepStrictEqual(entries, [
      {
        builtinServer: "plugin_demo_stub-server_v1",
        adapterKey: "plugin_demo_stub-server_v1_",
        server: { name: "plugin:demo:stub-server.v1", source: "plugin" },
      },
    ]);
  });

  for (const { name, plugins, names } of [
    {
      name: "a record whose reader names no server",
      plugins: { demo: storedPlugin([]) },
      names: [],
    },
    {
      name: "a plugin name the key builders refuse",
      plugins: { "de/mo": storedPlugin([]) },
      names: ["stub"],
    },
  ]) {
    test(`gives no entry for ${name}`, async () => {
      // arrange
      const state = stateOf(scopeState("user", plugins));

      // act
      const entries = await mcpServerEntries(state, USER_LOCATIONS, namesReader(names).read);

      // assert
      assert.deepStrictEqual(entries, []);
    });
  }

  for (const { name, marketplace } of [
    {
      name: "a disabled record",
      marketplace: scopeState("user", { demo: storedPlugin([], false) }),
    },
    {
      name: "a record of the other scope",
      marketplace: scopeState("project", { demo: storedPlugin([]) }),
    },
  ]) {
    test(`reads no server of ${name}`, async () => {
      // arrange
      const reader = namesReader(["stub"]);

      // act
      const entries = await mcpServerEntries(stateOf(marketplace), USER_LOCATIONS, reader.read);

      // assert
      assert.deepStrictEqual(entries, []);
      assert.deepStrictEqual(reader.reads, []);
    });
  }
});

describe("findMcpServer", () => {
  test("finds the server of a tool of Pi's built-in MCP by its registered name", () => {
    // arrange
    const tool = { piName: "mcp__plugin_demo_stub__echo", builtinServer: "plugin_demo_stub" };

    // act
    const server = findMcpServer([demoStubEntry()], tool);

    // assert
    assert.deepStrictEqual(server, { name: "plugin:demo:stub", source: "plugin" });
  });

  test("finds nothing for a built-in server no entry has, such as one of Pi's mcp.json", () => {
    // arrange
    const tool = { piName: "mcp__plugin_demo_stub__echo", builtinServer: "stub" };

    // act
    const server = findMcpServer([demoStubEntry()], tool);

    // assert
    assert.strictEqual(server, undefined);
  });

  test("finds the server of a pi-mcp-adapter tool by its key prefix", () => {
    // act
    const server = findMcpServer([demoStubEntry()], adapterTool("mcp__plugin_demo_stub__echo"));

    // assert
    assert.deepStrictEqual(server, { name: "plugin:demo:stub", source: "plugin" });
  });

  test("reads a recovered full name in place of a cut adapter name (D-PG1-08)", () => {
    // arrange
    const piName = "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plug_aa6b8bc3";
    const claudeName =
      "mcp__plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server__echo";
    const entry = {
      builtinServer: "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server",
      adapterKey: "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server_",
      server: {
        name: "plugin:hook-proxy-shaped-tool-names-of-a-long-plugin:stub-server",
        source: "plugin",
      },
    } satisfies McpServerEntry;

    // act
    const servers = [
      findMcpServer([entry], adapterTool(piName, claudeName)),
      findMcpServer([entry], adapterTool(piName)),
    ];

    // assert
    assert.deepStrictEqual(servers, [entry.server, undefined]);
  });

  for (const piName of [
    "mcp__other__echo",
    "mcp__plugin_demo_stub_x__echo",
    "mcp__plugin_demo_stub",
    "bash",
  ]) {
    test(`finds nothing for the tool ${piName}`, () => {
      // act
      const server = findMcpServer([demoStubEntry()], adapterTool(piName));

      // assert
      assert.strictEqual(server, undefined);
    });
  }

  test("finds nothing when two different servers claim the tool's key", () => {
    // arrange
    const other = {
      ...demoStubEntry(),
      server: { name: "plugin:demo:stub.", source: "plugin" },
    } satisfies McpServerEntry;

    // act
    const servers = [
      findMcpServer([demoStubEntry(), other], adapterTool("mcp__plugin_demo_stub__echo")),
      findMcpServer([demoStubEntry(), other], {
        piName: "mcp__plugin_demo_stub__echo",
        builtinServer: "plugin_demo_stub",
      }),
    ];

    // assert
    assert.deepStrictEqual(servers, [undefined, undefined]);
  });

  test("finds the server that one plugin declares in both scopes", () => {
    // act
    const server = findMcpServer(
      [demoStubEntry(), demoStubEntry()],
      adapterTool("mcp__plugin_demo_stub__echo"),
    );

    // assert
    assert.deepStrictEqual(server, { name: "plugin:demo:stub", source: "plugin" });
  });
});

describe("hookMcpServerKey", () => {
  const guard: McpServerEntry = {
    builtinServer: "plugin_demo_guard",
    adapterKey: "plugin_demo_guard_",
    server: { name: "plugin:demo:guard", source: "plugin" },
  };
  const dotted: McpServerEntry = {
    builtinServer: "plugin_my-plugin_v1_my-server_v2",
    adapterKey: "plugin_my-plugin_v1_my-server_v2_",
    server: { name: "plugin:my-plugin.v1:my-server.v2", source: "plugin" },
  };
  const colon: McpServerEntry = {
    builtinServer: "plugin_demo_db_main",
    adapterKey: "plugin_demo_db_main_",
    server: { name: "plugin:demo:db:main", source: "plugin" },
  };
  const entries = [guard, dotted, colon];

  for (const { server, key } of [
    { server: "plugin:demo:guard", key: "plugin_demo_guard_" },
    { server: "plugin:my-plugin.v1:my-server.v2", key: "plugin_my-plugin_v1_my-server_v2_" },
    { server: "plugin:demo:db:main", key: "plugin_demo_db_main_" },
    { server: "plugin:demo:ghost", key: undefined },
    { server: "plugin:other:guard", key: undefined },
    { server: "plugin:demo:Guard", key: undefined },
    { server: "plugin:demo:guard ", key: undefined },
    { server: "plugin:demo:db", key: undefined },
    { server: "plugin:my-plugin_v1:my-server_v2", key: undefined },
    { server: "plugin:", key: undefined },
    { server: "plugin_demo_guard_", key: undefined },
    { server: "", key: undefined },
    { server: "guard", key: "guard" },
    { server: "Guard", key: "Guard" },
    { server: " guard ", key: " guard " },
    { server: "plugin_demo_guard", key: "plugin_demo_guard" },
  ]) {
    test(`D-RG14-05: gives ${JSON.stringify(key) ?? "no server"} for the name ${JSON.stringify(server)}`, () => {
      // act
      const found = hookMcpServerKey(entries, server);

      // assert
      assert.strictEqual(found, key);
    });
  }

  test("D-RG14-05: gives one key for a plugin that both scopes install", () => {
    // act
    const found = hookMcpServerKey([guard, guard], "plugin:demo:guard");

    // assert
    assert.strictEqual(found, "plugin_demo_guard_");
  });
});

test("hooks look up both server keys by the manifest name and read the record by entry", async () => {
  // arrange
  const state = stateOf(
    scopeState("user", { demo: { ...storedPlugin([]), manifestName: "tools" } }),
  );
  const reader = namesReader(["stub"]);

  // act
  const entries = await mcpServerEntries(state, USER_LOCATIONS, reader.read);

  // assert
  assert.deepStrictEqual(reader.reads, [
    { scope: "user", marketplace: "user-catalog", plugin: "demo" },
  ]);
  assert.deepStrictEqual(entries, [
    {
      builtinServer: "plugin_tools_stub",
      adapterKey: "plugin_tools_stub_",
      server: { name: "plugin:tools:stub", source: "plugin" },
    },
  ]);
  assert.strictEqual(hookMcpServerKey(entries, "plugin:tools:stub"), "plugin_tools_stub_");
  assert.strictEqual(hookMcpServerKey(entries, "plugin:demo:stub"), undefined);
});
