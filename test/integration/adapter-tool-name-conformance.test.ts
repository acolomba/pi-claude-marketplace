// test/integration/adapter-tool-name-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-mcp-adapter's own tool names.
// PG-MCP-02, D-PG1-09: compare this extension's adapter tool names with
// pi-mcp-adapter's own formatToolName, including length and encoding edges.
// A few cut names are also in `features/mcp-server/listing.feature` and
// `features/hook/mcp-tool-names.feature`; the other edges and the pinned name
// of the screenshot tool need the adapter's own function.
// D-PO5-04: the names of a server that an extension registers in memory. No
// scenario covers its long, shared, and hashed names, so the tool limits judge
// here the names that the adapter's own functions give, and so do the names that
// a generated agent file excludes.
//
// pi-mcp-adapter is an optional peer. The test loads formatToolName from the
// compiled dist/types.js of the version the suites run. A missing or wrong-
// version package fails the test. Each run reports the proven version.

import assert from "node:assert/strict";
import test from "node:test";

import { createHookToolView } from "../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import {
  memoryToolExcludes,
  toolLiteralNames,
} from "../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import {
  adapterProxyName,
  profileFor,
} from "../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import { createToolLimitJudge } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts";
import {
  idleNames,
  quietContext,
  toolCall,
} from "../orchestrators/run-settings/tool-call-doubles.ts";
import { adapterCommand, toolInfo } from "../platform/pi-inventory-seed.ts";

import { findPiMcpAdapterPackage, loadPiMcpAdapterModule } from "./pi-mcp-adapter-peer.ts";

import type { PiTools } from "../../extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts";
import type { PiMcpAdapterTypes } from "./pi-mcp-adapter-peer.ts";

interface ToolNameCase {
  readonly words: string;
  readonly plugin: string;
  readonly server: string;
  readonly serverKey: string;
  readonly tool: string;
}

const TOOL_NAME_CASES: readonly ToolNameCase[] = [
  {
    words: "a joined name of 64 characters",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: "x".repeat(41),
  },
  {
    words: "a joined name of 65 characters",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: "x".repeat(42),
  },
  {
    words: "the 84-character screenshot tool",
    plugin: "chrome-devtools-mcp",
    server: "chrome-devtools",
    serverKey: "plugin_chrome-devtools-mcp_chrome-devtools_",
    tool: "take_screenshot_of_the_current_page",
  },
  {
    words: "a tool with dots before cutting it",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: "get.the.thing.with.dots.and.a.very.long.tool.name.indeed",
  },
  {
    words: "a name cut inside its server segment",
    plugin: "demo",
    server: "a-server-whose-name-runs-well-past-the-limit",
    serverKey: "plugin_demo_a-server-whose-name-runs-well-past-the-limit_",
    tool: "echo",
  },
  {
    words: "an empty tool name as the bare prefix",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: "",
  },
  {
    words: "a one-character tool name",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: "x",
  },
  {
    words: "a tool name that already carries its prefix",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: "mcp__plugin_demo_stub__echo",
  },
  {
    words: "a non-ASCII tool name before the limit",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: `caf\u00e9_${"y".repeat(37)}`,
  },
  {
    words: "65 UTF-16 units that are 64 code points",
    plugin: "demo",
    server: "stub",
    serverKey: "plugin_demo_stub_",
    tool: `${"y".repeat(40)}\u{1F600}`,
  },
];

for (const { words, plugin, server, serverKey, tool } of TOOL_NAME_CASES) {
  test(`D-PG1-09: names ${words} as pi-mcp-adapter's formatToolName does`, async (t) => {
    // arrange
    const peer = await findPiMcpAdapterPackage();
    t.diagnostic(`pi-mcp-adapter ${peer.version} at ${peer.root}`);
    const adapter = await loadPiMcpAdapterModule<PiMcpAdapterTypes>(peer, "types");

    // act
    const actual = profileFor("adapter").toolName(plugin, server, tool);
    const expected = adapter.formatToolName(tool, serverKey, "mcp");

    // assert
    assert.strictEqual(actual, expected);
  });
}

for (const tool of [
  "delete/repo",
  "delete repo",
  "delete:repo",
  "delete\u00e4repo",
  "delete.repo",
]) {
  test(`D-PG1-08: Claude Code's full name of the tool "${tool}" names the tool that pi-mcp-adapter gives Pi`, async () => {
    // arrange
    const adapter = await loadPiMcpAdapterModule<PiMcpAdapterTypes>(
      await findPiMcpAdapterPackage(),
      "types",
    );
    const piName = adapter.formatToolName(tool, "plugin_demo_stub_", "mcp");

    // act
    const named = toolLiteralNames("mcp__plugin_demo_stub__delete_repo", {
      piName,
      builtinServer: undefined,
    });

    // assert
    assert.strictEqual(named, true);
  });
}

test("D-PG1-09: the installed adapter cuts the screenshot tool to the pinned name", async (t) => {
  // arrange
  const peer = await findPiMcpAdapterPackage();
  t.diagnostic(`pi-mcp-adapter ${peer.version} at ${peer.root}`);
  const adapter = await loadPiMcpAdapterModule<PiMcpAdapterTypes>(peer, "types");

  // act
  const name = adapter.formatToolName(
    "take_screenshot_of_the_current_page",
    "plugin_chrome-devtools-mcp_chrome-devtools_",
    "mcp",
  );

  // assert
  assert.strictEqual(name, "mcp__plugin_chrome-devtools-mcp_chrome-devtools__take_s_d9a1c2f1");
});

/** A tool of a server that an extension registered with pi-mcp-adapter in memory. */
interface MemoryToolCase {
  readonly words: string;
  readonly serverKey: string;
  readonly tool: string;
  /** Claude Code's name of the tool, which a limit names. */
  readonly claudeName: string;
  /** Whether a second tool has the same name after the adapter folds it. */
  readonly shared?: true;
  /** The address that the tool reads, for a tool that reads a resource. */
  readonly address?: string;
}

const MEMORY_TOOL_CASES: readonly MemoryToolCase[] = [
  {
    words: "a plain name",
    serverKey: "plugin_demo_srv_",
    tool: "echo",
    claudeName: "mcp__plugin_demo_srv__echo",
  },
  {
    words: "a plugin and a server with a hyphen",
    serverKey: "plugin_my-demo_stub-server_",
    tool: "echo",
    claudeName: "mcp__plugin_my-demo_stub-server__echo",
  },
  {
    words: "a server name with a dot",
    serverKey: "plugin_demo_api_v1_",
    tool: "echo",
    claudeName: "mcp__plugin_demo_api_v1__echo",
  },
  {
    words: "a server name with two underscores",
    serverKey: "plugin_demo_a__b_",
    tool: "echo",
    claudeName: "mcp__plugin_demo_a__b__echo",
  },
  {
    words: "a tool with a hyphen",
    serverKey: "plugin_demo_srv_",
    tool: "get-it",
    claudeName: "mcp__plugin_demo_srv__get-it",
  },
  {
    words: "a tool with a dot",
    serverKey: "plugin_demo_srv_",
    tool: "get.it",
    claudeName: "mcp__plugin_demo_srv__get_it",
  },
  {
    words: "a joined name of 64 characters",
    serverKey: "plugin_demo_srv_",
    tool: "t".repeat(41),
    claudeName: `mcp__plugin_demo_srv__${"t".repeat(41)}`,
  },
  {
    words: "a joined name of 65 characters",
    serverKey: "plugin_demo_srv_",
    tool: "t".repeat(42),
    claudeName: `mcp__plugin_demo_srv__${"t".repeat(42)}`,
  },
  {
    words: "a tool with a hyphen that shares its name",
    serverKey: "plugin_demo_srv_",
    tool: "get-it",
    claudeName: "mcp__plugin_demo_srv__get-it",
    shared: true,
  },
  {
    words: "a tool with a dot that shares its name",
    serverKey: "plugin_demo_srv_",
    tool: "get.it",
    claudeName: "mcp__plugin_demo_srv__get_it",
    shared: true,
  },
  {
    words: "a key of 59 characters",
    serverKey: `plugin_demo_${"s".repeat(46)}_`,
    tool: "echo",
    claudeName: `mcp__plugin_demo_${"s".repeat(46)}__echo`,
  },
  {
    words: "a key of 60 characters",
    serverKey: `plugin_demo_${"s".repeat(47)}_`,
    tool: "echo",
    claudeName: `mcp__plugin_demo_${"s".repeat(47)}__echo`,
  },
  {
    words: "a cut name of a tool that reads a resource",
    serverKey: "plugin_demo_srv_",
    tool: `get_${"t".repeat(42)}`,
    claudeName: `mcp__plugin_demo_srv__get_${"t".repeat(42)}`,
    address: "file:///notes.txt",
  },
];

/** The name in Pi of a deferred tool, built with the naming functions of the installed adapter. */
function deferredToolName(
  adapter: PiMcpAdapterTypes,
  { serverKey, tool, shared, address }: MemoryToolCase,
): string {
  const name = `mcp__${adapter.formatServerNamespace(serverKey)}__${tool}`.replaceAll(/\W/g, "_");
  const hashed = [serverKey, tool, ...(address === undefined ? [] : [address])].join("\0");
  return name.length <= 64 && shared !== true ? name : adapter.hashedToolName(name, hashed);
}

for (const memoryCase of MEMORY_TOOL_CASES) {
  const { words, serverKey, claudeName } = memoryCase;

  test(`D-PO5-04: a limit refuses pi-mcp-adapter's name of ${words} for a server in memory`, async (t) => {
    // arrange
    const peer = await findPiMcpAdapterPackage();
    t.diagnostic(`pi-mcp-adapter ${peer.version} at ${peer.root}`);
    const adapter = await loadPiMcpAdapterModule<PiMcpAdapterTypes>(peer, "types");
    const toolName = deferredToolName(adapter, memoryCase);
    const namespace = `mcp__${adapter.formatServerNamespace(serverKey)}`;
    const pi: PiTools = {
      getActiveTools: () => [toolName],
      getAllTools: () => [{ ...toolInfo(toolName), namespace: { name: namespace } }],
      getCommands: () => [adapterCommand()],
    };
    const view = createHookToolView(pi, { memoryServers: new Set([serverKey]) });
    const judge = createToolLimitJudge(pi, idleNames(), { kind: "none" }, { view });

    // act
    const refusal = await judge.early(toolCall(toolName, {}), quietContext(), [claudeName]);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Error: No such tool available: ${toolName}`,
    });
  });

  test(`D-PO5-04: a deny in an agent covers pi-mcp-adapter's name of ${words} for a server in memory`, async (t) => {
    // arrange
    const peer = await findPiMcpAdapterPackage();
    t.diagnostic(`pi-mcp-adapter ${peer.version} at ${peer.root}`);
    const adapter = await loadPiMcpAdapterModule<PiMcpAdapterTypes>(peer, "types");
    const toolName = deferredToolName(adapter, memoryCase);

    // act
    const excludes = memoryToolExcludes(serverKey, memoryCase.tool);

    // assert
    const covering = excludes.filter((name) =>
      name.endsWith("*") ? toolName.startsWith(name.slice(0, -1)) : toolName === name,
    );
    assert.strictEqual(covering.length, 1);
  });

  test(`D-PO5-04: names the own proxy tool of ${words} as pi-mcp-adapter does`, async (t) => {
    // arrange
    const peer = await findPiMcpAdapterPackage();
    t.diagnostic(`pi-mcp-adapter ${peer.version} at ${peer.root}`);
    const adapter = await loadPiMcpAdapterModule<PiMcpAdapterTypes>(peer, "types");

    // act
    const proxyName = adapterProxyName(serverKey);

    // assert
    assert.strictEqual(proxyName, `mcp__${adapter.formatServerNamespace(serverKey)}`);
  });
}

for (const serverKey of [
  "my-server",
  "my api.v1",
  "_mcpns_a",
  "caf\u00e9",
  `team.${"s".repeat(60)}`,
]) {
  test(`D-PO5-04: names the namespace of the user's server ${serverKey} as pi-mcp-adapter does`, async (t) => {
    // arrange
    const peer = await findPiMcpAdapterPackage();
    t.diagnostic(`pi-mcp-adapter ${peer.version} at ${peer.root}`);
    const adapter = await loadPiMcpAdapterModule<PiMcpAdapterTypes>(peer, "types");

    // act
    const proxyName = adapterProxyName(serverKey);

    // assert
    assert.strictEqual(proxyName, `mcp__${adapter.formatServerNamespace(serverKey)}`);
  });
}
