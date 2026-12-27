// test/integration/agents-adapter-grant-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-subagents' own grant resolver and
// pi-mcp-adapter's own tool names. PG-MCP-02: compare a grant selector from
// the agents bridge with pi-subagents' adapter resolver and
// pi-mcp-adapter's registered tool name. The case pins a pi-subagents
// capability gap (AGTLONGNAME-01): for a granted tool over 64 characters,
// pi-subagents wants the uncut name, and the adapter registers the cut one.
// `features/mcp-server/agent-grants.feature` shows only the exclude side of a
// long name. The D-PO5-04 cases pin what pi-subagents does with a grant of a
// server that has no entry in pi-mcp-adapter's files: it refuses the server's
// selector, and it hands the server's own tool to the child.

import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test, type TestContext } from "node:test";

import { convertAgent } from "../../extensions/pi-claude-marketplace/bridges/agents/convert.ts";
import { profileFor } from "../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import { withHermeticEnvironment } from "../platform/hermetic-environment.ts";

import { findCachedPeer, importPeerModule } from "./optional-peer.ts";

interface McpDirectToolAllowlistModule {
  readonly computeMcpServerHash: (definition: Record<string, unknown>) => string;
  readonly resolveMcpDirectToolResolution: (
    selectors: string[],
    cwd: string,
    host: { readonly events: { readonly emit: () => void }; readonly getCommands: () => unknown[] },
  ) => unknown;
}

interface ChildToolPlanModule {
  readonly resolvePiLaunchToolPlan: (input: {
    readonly agentName: string;
    readonly cwd: string;
    readonly tools: string[];
    readonly mcpDirectTools?: string[];
    readonly runtimeSnapshotHost: {
      readonly events: { readonly emit: (event: string, request: SnapshotRequest) => void };
      readonly getCommands: () => unknown[];
    };
  }) => { readonly effectiveToolAllowlist: readonly string[] };
}

/** What pi-subagents puts on Pi's event bus to ask pi-mcp-adapter for a server. */
interface SnapshotRequest {
  readonly name: string;
  result?: unknown;
}

const TOOL = "list_every_table_in_the_warehouse_with_row_counts";
const SERVER = "plugin_demo_warehouse_";

/** The selector written by the bridge for a granted adapter tool. */
function grantSelector(): string[] {
  const agent = convertAgent({
    pluginName: "demo",
    pluginRoot: "/root",
    pluginDataDir: "/data",
    knownSkills: [],
    discovered: {
      sourceName: "runner",
      generatedName: "pi-claude-marketplace-demo-runner",
      sourcePath: "/abs/runner.md",
      sourceHash: "abc",
      raw: { description: "d", tools: `mcp__plugin_demo_warehouse__${TOOL}` },
      body: "Body.\n",
    },
    sourceHash: "abc",
    mapModel: false,
    options: undefined,
    mcpServerNames: ["warehouse"],
    mcpImplementation: "adapter",
  });
  const toolsLines = agent.fileContent.split("\n").filter((line) => line.startsWith("tools: "));
  assert.strictEqual(toolsLines.length, 1);
  return (toolsLines[0] ?? "")
    .slice("tools: ".length)
    .split(",")
    .map((entry) => entry.replace(/^mcp:/, ""));
}

/** Imports pi-subagents' resolver and reports the package version under test. */
async function loadAllowlist(t: TestContext): Promise<McpDirectToolAllowlistModule> {
  const peer = await findCachedPeer("pi-subagents");
  t.diagnostic(`pi-subagents ${peer.version} at ${peer.root}`);
  return importPeerModule<McpDirectToolAllowlistModule>(
    peer,
    "src",
    "runs",
    "shared",
    "mcp-direct-tool-allowlist.js",
  );
}

test("PG-MCP-02: pi-subagents names a granted adapter tool over 64 characters without pi-mcp-adapter's cut, a pi-subagents capability gap", async (t) => {
  const allowlist = await loadAllowlist(t);
  await withHermeticEnvironment("agent-adapter-grant-", async ({ agentDir, cwd }) => {
    // arrange
    const definition = {
      command: "node",
      args: ["server.js"],
      directTools: "search",
      toolPrefix: "mcp",
    };
    await writeFile(
      path.join(agentDir, "mcp-adapter.json"),
      JSON.stringify({ mcpServers: { [SERVER]: definition } }),
    );
    await writeFile(
      path.join(agentDir, "mcp-cache.json"),
      JSON.stringify({
        version: 1,
        servers: {
          [SERVER]: {
            configHash: allowlist.computeMcpServerHash(definition),
            cachedAt: Date.now(),
            tools: [{ name: TOOL }],
          },
        },
      }),
    );
    const selectors = grantSelector();
    assert.deepStrictEqual(selectors, [`${SERVER}/${TOOL}`]);

    // act
    const resolution = allowlist.resolveMcpDirectToolResolution(selectors, cwd, {
      events: { emit: () => undefined },
      getCommands: () => [],
    });

    // assert
    const uncutName = `mcp__${SERVER}_${TOOL}`;
    const registeredName = profileFor("adapter").toolName("demo", "warehouse", TOOL);
    assert.strictEqual(uncutName.length, 77);
    assert.strictEqual(
      registeredName,
      "mcp__plugin_demo_warehouse__list_every_table_in_the_war_17c0721b",
    );
    assert.deepStrictEqual(resolution, {
      selections: [{ name: uncutName, selector: `${SERVER}/${TOOL}` }],
      unresolvedSelectors: [],
    });
    assert.notStrictEqual(uncutName, registeredName);
  });
});

/** Imports pi-subagents' tool plan of a child and reports the package version under test. */
async function loadToolPlan(t: TestContext): Promise<ChildToolPlanModule> {
  const peer = await findCachedPeer("pi-subagents");
  t.diagnostic(`pi-subagents ${peer.version} at ${peer.root}`);
  return importPeerModule<ChildToolPlanModule>(peer, "src", "runs", "shared", "child-tool-plan.js");
}

/** A Pi whose pi-mcp-adapter knows each server only in its runtime snapshot. */
const SNAPSHOT_HOST = {
  events: {
    emit: (_event: string, request: SnapshotRequest) => {
      request.result = {
        ok: true,
        snapshot: {
          name: request.name,
          runtime: true,
          persisted: false,
          definition: { command: "node", args: ["server.js"] },
        },
      };
    },
  },
  getCommands: () => [],
};

test("D-PO5-04: pi-subagents refuses the selector of a server that only pi-mcp-adapter's runtime snapshot knows", async (t) => {
  const plan = await loadToolPlan(t);
  await withHermeticEnvironment("agent-memory-grant-", ({ cwd }) => {
    // act & assert
    assert.throws(
      () =>
        plan.resolvePiLaunchToolPlan({
          agentName: "demo:runner",
          cwd,
          tools: ["read"],
          mcpDirectTools: [SERVER],
          runtimeSnapshotHost: SNAPSHOT_HOST,
        }),
      /Agent 'demo:runner' selects MCP tools from servers that exist only in pi-mcp-adapter's runtime snapshot \(plugin_demo_warehouse_\)/,
    );
    return Promise.resolve();
  });
});

test("D-PO5-04: pi-subagents hands the own tool of a server to the child as a plain tool", async (t) => {
  const plan = await loadToolPlan(t);
  await withHermeticEnvironment("agent-memory-grant-", ({ cwd }) => {
    // act
    const { effectiveToolAllowlist } = plan.resolvePiLaunchToolPlan({
      agentName: "demo:runner",
      cwd,
      tools: ["read", "mcp__plugin_demo_warehouse_"],
      runtimeSnapshotHost: SNAPSHOT_HOST,
    });

    // assert
    assert.deepStrictEqual(effectiveToolAllowlist, ["read", "mcp__plugin_demo_warehouse_"]);
    return Promise.resolve();
  });
});
