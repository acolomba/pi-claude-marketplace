import assert from "node:assert/strict";
import test from "node:test";

import { mock, verify, when } from "strong-mock";

import { createAgentToolSource } from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts";
import { createHookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import {
  adapterCommand,
  adapterProxyTool,
  builtinMcpCommand,
  builtinMcpTool,
  toolInfo,
} from "../../platform/pi-inventory-seed.ts";

import type {
  AgentToolProof,
  AgentToolSource,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/agent-tool-source.ts";
import type { ExtensionAPI } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { ToolInfo } from "@earendil-works/pi-coding-agent";

type ToolSource = Pick<ExtensionAPI, "getAllTools" | "getCommands">;

const PI_NAME = "mcp__plugin_hook_demo_stub_server__echo";
const SERVER = "plugin_hook-demo_stub-server";
const LONG_SERVER = "plugin_hook-proxy-shaped-tool-names-of-a-long-plugin_stub-server";
const LONG_PI_NAME = "mcp__plugin_hook_proxy_shaped_tool_names_of_a_long_plug_b152d32d";
const READ_FAILURE_LINE =
  "[mcp] mcp-tool-view: a read of Pi's tools or commands failed (logged once per bridge load): no session";

function hookDemoBuiltinTool(): ToolInfo {
  return {
    ...builtinMcpTool(),
    name: PI_NAME,
    namespace: { name: "mcp__plugin_hook_demo_stub_server", aliases: [SERVER] },
  } satisfies ToolInfo;
}

function hookDemoAdapterTool(): ToolInfo {
  return {
    ...adapterProxyTool(),
    name: "mcp__plugin_hook-demo_stub-server__echo",
    namespace: { name: "mcp__plugin_hook-demo_stub-server" },
  } satisfies ToolInfo;
}

test("reads nothing and keeps the name of a tool that is not an MCP tool", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  const hookToolView = createHookToolView(pi);

  // act
  const tool = hookToolView.identify("bash");

  // assert
  assert.deepStrictEqual(tool, { piName: "bash", builtinServer: undefined });
  verify(pi);
});

test("keeps the name of an MCP tool when there is no Pi API to read", () => {
  // arrange
  const hookToolView = createHookToolView(undefined);

  // act
  const tool = hookToolView.identify(PI_NAME);

  // assert
  assert.deepStrictEqual(tool, { piName: PI_NAME, builtinServer: undefined });
});

test("names the registered server of a built-in MCP tool after one tool read (D-P5-01, D-P5-02)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenReturn([toolInfo("bash"), hookDemoBuiltinTool()]);
  const hookToolView = createHookToolView(pi);

  // act
  const tool = hookToolView.identify(PI_NAME);

  // assert
  assert.deepStrictEqual(tool, { piName: PI_NAME, builtinServer: SERVER });
  verify(pi);
});

test("names the server of a built-in tool whose name Pi cut inside the namespace (D-P5-02)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenReturn([
    {
      ...builtinMcpTool(),
      name: LONG_PI_NAME,
      namespace: {
        name: "mcp__plugin_hook_proxy_shaped_tool_names_of_a_long_plugin_stub_server",
        aliases: [LONG_SERVER],
      },
    },
  ]);
  const hookToolView = createHookToolView(pi);

  // act
  const tool = hookToolView.identify(LONG_PI_NAME);

  // assert
  assert.deepStrictEqual(tool, { piName: LONG_PI_NAME, builtinServer: LONG_SERVER });
  verify(pi);
});

for (const { description, listed, adapterNamespace } of [
  {
    description: "a pi-mcp-adapter tool, whose namespace has no alias",
    listed: hookDemoAdapterTool(),
    adapterNamespace: "mcp__plugin_hook-demo_stub-server",
  },
  {
    description: "a tool from another source that carries a namespace alias",
    listed: {
      ...toolInfo(PI_NAME),
      namespace: { name: "mcp__plugin_hook_demo_stub_server", aliases: [SERVER] },
    } satisfies ToolInfo,
  },
  {
    description: "a built-in tool with no namespace alias",
    listed: {
      ...hookDemoBuiltinTool(),
      namespace: { name: "mcp__plugin_hook_demo_stub_server" },
    } satisfies ToolInfo,
  },
  {
    description: "a built-in tool with no namespace",
    listed: { ...toolInfo(PI_NAME), sourceInfo: builtinMcpTool().sourceInfo } satisfies ToolInfo,
  },
]) {
  test(`keeps Pi's name of ${description} (D-P5-05)`, () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools()).thenReturn([{ ...listed, name: PI_NAME }]);
    const hookToolView = createHookToolView(pi);

    // act
    const tool = hookToolView.identify(PI_NAME);

    // assert
    assert.deepStrictEqual(tool, {
      piName: PI_NAME,
      builtinServer: undefined,
      ...(adapterNamespace ? { adapterNamespace } : {}),
    });
    verify(pi);
  });
}

test("keeps the name of an MCP tool that Pi does not list (D-P5-01)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenReturn([hookDemoBuiltinTool()]);
  const hookToolView = createHookToolView(pi);

  // act
  const tool = hookToolView.identify("mcp__plugin_other_stub__echo");

  // assert
  assert.deepStrictEqual(tool, {
    piName: "mcp__plugin_other_stub__echo",
    builtinServer: undefined,
  });
  verify(pi);
});

test("keeps the name of an MCP tool when the tool read throws (D-P5-01)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenThrow(new Error("no session"));
  const hookToolView = createHookToolView(pi);

  // act
  const tool = hookToolView.identify(PI_NAME);

  // assert
  assert.deepStrictEqual(tool, { piName: PI_NAME, builtinServer: undefined });
  verify(pi);
});

test("reads the tool list again for each MCP tool event", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenReturn([hookDemoBuiltinTool()])
    .times(2);
  const hookToolView = createHookToolView(pi);

  // act
  const first = hookToolView.identify(PI_NAME);
  const second = hookToolView.identify(PI_NAME);

  // assert
  assert.deepStrictEqual(
    [first, second],
    [
      { piName: PI_NAME, builtinServer: SERVER },
      { piName: PI_NAME, builtinServer: SERVER },
    ],
  );
  verify(pi);
});

const MEMORY_KEY = "plugin_demo_srv_";

/** A tool that pi-mcp-adapter lists as `name` in `namespace`. */
function deferredTool(name: string, namespace: string): ToolInfo {
  return { ...toolInfo(name), namespace: { name: namespace } } satisfies ToolInfo;
}

for (const { description, listed, keys, server } of [
  {
    description: "a tool in the namespace of a registered key",
    listed: deferredTool("mcp__plugin_demo_srv___echo", "mcp__plugin_demo_srv_"),
    keys: [MEMORY_KEY],
    server: MEMORY_KEY,
  },
  {
    description: "a tool whose server's namespace is a hash",
    listed: deferredTool(
      `mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a4_e1a133dd`,
      `mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a466835b6c3`,
    ),
    keys: [MEMORY_KEY, `plugin_demo_${"s".repeat(47)}_`],
    server: `plugin_demo_${"s".repeat(47)}_`,
  },
  {
    description: "a tool with no namespace whose name starts with that of a registered key",
    listed: toolInfo("mcp__plugin_demo_srv___echo"),
    keys: [MEMORY_KEY],
    server: MEMORY_KEY,
  },
  {
    description: "a tool with no namespace by the longest key that its name starts with",
    listed: toolInfo("mcp__plugin_demo_srv___x___echo"),
    keys: ["plugin_demo_srv___x_", MEMORY_KEY],
    server: "plugin_demo_srv___x_",
  },
]) {
  test(`names the registered key of ${description} (D-PO5-04)`, () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools()).thenReturn([listed]);
    const hookToolView = createHookToolView(pi, { memoryServers: new Set(keys) });

    // act
    const tool = hookToolView.identify(listed.name);

    // assert
    assert.deepStrictEqual(tool, {
      piName: listed.name,
      builtinServer: undefined,
      memoryServer: server,
    });
    verify(pi);
  });
}

for (const { description, listed, keys } of [
  {
    description: "the server's own proxy tool",
    listed: toolInfo("mcp__plugin_demo_srv_"),
    keys: [MEMORY_KEY],
  },
  {
    description: "the own proxy tool of a server whose key starts with that of another server",
    listed: toolInfo("mcp__plugin_demo_srv___x_"),
    keys: [MEMORY_KEY, "plugin_demo_srv___x_"],
  },
  {
    description: "a tool of another extension in another namespace",
    listed: deferredTool("mcp__plugin_demo_srv___echo", "mcp__other"),
    keys: [MEMORY_KEY],
  },
  {
    description: "a tool of a server from the file, whose key starts alike",
    listed: deferredTool("mcp__plugin_demo_srv2__echo", "mcp__plugin_demo_srv2_"),
    keys: [MEMORY_KEY],
  },
]) {
  test(`names no registered key for ${description} (D-PO5-04)`, () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools()).thenReturn([listed]);
    const hookToolView = createHookToolView(pi, { memoryServers: new Set(keys) });

    // act
    const tool = hookToolView.identify(listed.name);

    // assert
    assert.deepStrictEqual(tool, { piName: listed.name, builtinServer: undefined });
    verify(pi);
  });
}

for (const { description, keys, reads, certain } of [
  {
    description: "the only registered key as certain, because Pi lists its tool,",
    keys: [MEMORY_KEY],
    reads: 1,
    certain: true,
  },
  {
    description: "each of two registered keys",
    keys: [MEMORY_KEY, "plugin_demo_other_"],
    reads: 1,
    certain: false,
  },
  {
    description: "none and reads nothing with no registered key",
    keys: [],
    reads: 0,
    certain: false,
  },
]) {
  test(`gives ${description} for a tool that a gateway call names (D-PO5-04)`, () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools())
      .thenReturn([deferredTool("mcp__plugin_demo_srv___echo", "mcp__plugin_demo_srv_")])
      .times(reads);
    const hookToolView = createHookToolView(pi, { memoryServers: new Set(keys) });

    // act
    const reached = hookToolView.gatewayServers("echo");

    // assert
    assert.deepStrictEqual(reached, { keys, certain });
    verify(pi);
  });
}

test("gives each registered key for a gateway call without an extension API (D-PO5-04)", () => {
  // arrange
  const hookToolView = createHookToolView(undefined, { memoryServers: new Set([MEMORY_KEY]) });

  // act
  const reached = hookToolView.gatewayServers("get-it");

  // assert
  assert.deepStrictEqual(reached, { keys: [MEMORY_KEY], certain: false });
});

test("gives each registered key with one debug line when the tool read throws (D-PO5-04, HOOKTOOLREAD-01)", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenThrow(new Error("no session"));
  const hookToolView = createHookToolView(pi, { memoryServers: new Set([MEMORY_KEY]) });

  // act
  const reached = hookToolView.gatewayServers("get-it");

  // assert
  assert.deepStrictEqual(reached, { keys: [MEMORY_KEY], certain: false });
  assert.deepStrictEqual(logged, [READ_FAILURE_LINE]);
  verify(pi);
});

test("keeps the server of a built-in MCP tool beside a registered key (D-PO5-04)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenReturn([hookDemoBuiltinTool()]);
  const hookToolView = createHookToolView(pi, { memoryServers: new Set([`${SERVER}_`]) });

  // act
  const tool = hookToolView.identify(PI_NAME);

  // assert
  assert.deepStrictEqual(tool, { piName: PI_NAME, builtinServer: SERVER });
  verify(pi);
});

test("names a key that is registered after the view was made (D-PO5-04)", () => {
  // arrange
  const memoryServers = new Set<string>();
  const listed = deferredTool("mcp__plugin_demo_srv___echo", "mcp__plugin_demo_srv_");
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenReturn([listed])
    .times(2);
  const hookToolView = createHookToolView(pi, { memoryServers });

  // act
  const before = hookToolView.identify(listed.name);
  memoryServers.add(MEMORY_KEY);
  const after = hookToolView.identify(listed.name);

  // assert
  assert.deepStrictEqual(
    [before.memoryServer, after.memoryServer, hookToolView.memoryServers],
    [undefined, MEMORY_KEY, new Set([MEMORY_KEY])],
  );
  verify(pi);
});

for (const { description, commands, applies } of [
  { description: "pi-mcp-adapter is", commands: () => [adapterCommand()], applies: true },
  { description: "Pi's built-in MCP is", commands: () => [builtinMcpCommand()], applies: false },
  { description: "no MCP implementation is", commands: () => [], applies: false },
]) {
  test(`${applies ? "applies" : "does not apply"} the proxy rule when ${description} the active implementation, after one snapshot (D-P5-06)`, () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools())
      .thenReturn([])
      .times(3);
    when(() => pi.getCommands()).thenReturn(commands());
    const hookToolView = createHookToolView(pi);

    // act
    const answer = hookToolView.proxyRuleApplies();

    // assert
    assert.strictEqual(answer, applies);
    verify(pi);
  });
}

test("does not apply the proxy rule when there is no Pi API to read (D-P5-06)", () => {
  // arrange
  const hookToolView = createHookToolView(undefined);

  // act
  const answer = hookToolView.proxyRuleApplies();

  // assert
  assert.strictEqual(answer, false);
});

test("keeps the first answer of the proxy rule for the view's generation (D-P5-07)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands()).thenReturn([adapterCommand()]);
  const hookToolView = createHookToolView(pi);

  // act
  const answers = [hookToolView.proxyRuleApplies(), hookToolView.proxyRuleApplies()];

  // assert
  assert.deepStrictEqual(answers, [true, true]);
  verify(pi);
});

test("probes the proxy rule again after a probe whose tool read threw, and keeps the next answer (HOOKTOOLREAD-01, D-P5-07)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenThrow(new Error("no session"))
    .times(3);
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(3);
  when(() => pi.getCommands()).thenReturn([]);
  when(() => pi.getCommands()).thenReturn([adapterCommand()]);
  const hookToolView = createHookToolView(pi);

  // act
  const answers = [
    hookToolView.proxyRuleApplies(),
    hookToolView.proxyRuleApplies(),
    hookToolView.proxyRuleApplies(),
  ];

  // assert
  assert.deepStrictEqual(answers, [false, true, true]);
  verify(pi);
});

test("probes the proxy rule again after a probe whose command read threw, and keeps the next answer (HOOKTOOLREAD-01, D-P5-07)", () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenReturn([])
    .times(6);
  when(() => pi.getCommands()).thenThrow(new Error("no session"));
  when(() => pi.getCommands()).thenReturn([adapterCommand()]);
  const hookToolView = createHookToolView(pi);

  // act
  const answers = [
    hookToolView.proxyRuleApplies(),
    hookToolView.proxyRuleApplies(),
    hookToolView.proxyRuleApplies(),
  ];

  // assert
  assert.deepStrictEqual(answers, [false, true, true]);
  verify(pi);
});

test("writes one mcp debug line for a generation whose tool reads keep failing (HOOKTOOLREAD-01, OBS-01)", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenThrow(new Error("no session"))
    .times(8);
  when(() => pi.getCommands())
    .thenReturn([])
    .times(2);
  const hookToolView = createHookToolView(pi);

  // act
  const outcomes = [
    hookToolView.identify(PI_NAME),
    hookToolView.proxyRuleApplies(),
    hookToolView.proxyRuleApplies(),
    hookToolView.identify(PI_NAME),
  ];

  // assert
  assert.deepStrictEqual(outcomes, [
    { piName: PI_NAME, builtinServer: undefined },
    false,
    false,
    { piName: PI_NAME, builtinServer: undefined },
  ]);
  assert.deepStrictEqual(
    logged.filter((line) => line.startsWith("[mcp] mcp-tool-view:")),
    [READ_FAILURE_LINE],
  );
  verify(pi);
});

test("writes the debug line once for each generation's view (HOOKTOOLREAD-01)", (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenThrow(new Error("no session"))
    .times(2);
  const firstView = createHookToolView(pi);
  const secondView = createHookToolView(pi);

  // act
  const tools = [firstView.identify(PI_NAME), secondView.identify(PI_NAME)];

  // assert
  assert.deepStrictEqual(tools, [
    { piName: PI_NAME, builtinServer: undefined },
    { piName: PI_NAME, builtinServer: undefined },
  ]);
  assert.deepStrictEqual(logged, [READ_FAILURE_LINE, READ_FAILURE_LINE]);
  verify(pi);
});

// A source proof that answers `proof` for every path and records each path.
function agentToolSource(own: boolean | AgentToolProof, asked: string[]): AgentToolSource {
  const proof = typeof own === "boolean" ? (own ? "own" : "foreign") : own;
  return {
    isPiSubagents: (sourcePath) => {
      asked.push(sourcePath);
      return Promise.resolve(proof === "own");
    },
    proofOf: (sourcePath) => {
      asked.push(sourcePath);
      return Promise.resolve(proof);
    },
  } satisfies AgentToolSource;
}

function subagentTool(name = "subagent"): ToolInfo {
  return {
    ...toolInfo(name),
    sourceInfo: {
      origin: "top-level",
      path: "/peers/pi-subagents/bundle/index.js",
      scope: "temporary",
      source: "cli",
    },
  } satisfies ToolInfo;
}

const WORKFLOW_SOURCE = "/peers/pi-dynamic-workflows/extensions/workflow.ts";

function workflowTool(name = "workflow"): ToolInfo {
  return {
    ...toolInfo(name),
    sourceInfo: {
      origin: "top-level",
      path: WORKFLOW_SOURCE,
      scope: "temporary",
      source: "cli",
    },
  } satisfies ToolInfo;
}

for (const own of [true, false]) {
  test(`answers ${own} for the subagent tool from the source proof of its path, after one tool read (D-RG4-01)`, async () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools()).thenReturn([toolInfo("bash"), subagentTool()]);
    const asked: string[] = [];
    const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(own, asked) });

    // act
    const agentTool = await hookToolView.agentTool("subagent");

    // assert
    assert.strictEqual(agentTool, own);
    assert.deepStrictEqual(asked, ["/peers/pi-subagents/bundle/index.js"]);
    verify(pi);
  });
}

for (const piName of [
  "subagent_launch",
  "subagent_workflow",
  "subagent_resume",
  "subagent_later_name",
]) {
  for (const own of [true, false]) {
    test(`answers ${own} for the ${piName} tool from the source proof of its path, after one tool read (D-RG4-01, D-RG4-02)`, async () => {
      // arrange
      const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
      when(() => pi.getAllTools()).thenReturn([
        toolInfo("bash"),
        subagentTool(),
        subagentTool(piName),
      ]);
      const asked: string[] = [];
      const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(own, asked) });

      // act
      const agentTool = await hookToolView.agentTool(piName);

      // assert
      assert.strictEqual(agentTool, own);
      assert.deepStrictEqual(asked, ["/peers/pi-subagents/bundle/index.js"]);
      verify(pi);
    });
  }
}

for (const proof of ["own", "foreign", "unknown"] as const) {
  test(`D-RG5-04: gives the proof ${proof} of the subagent tool's source, after one tool read`, async () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools()).thenReturn([subagentTool()]);
    const asked: string[] = [];
    const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(proof, asked) });

    // act
    const answer = await hookToolView.agentToolProof("subagent");

    // assert
    assert.strictEqual(answer, proof);
    assert.deepStrictEqual(asked, ["/peers/pi-subagents/bundle/index.js"]);
    verify(pi);
  });
}

test("D-RG5-04: proves nothing about the subagent tool when the read of Pi's tools throws", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenThrow(new Error("no tools"));
  const asked: string[] = [];
  const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(true, asked) });

  // act
  const answer = await hookToolView.agentToolProof("subagent");

  // assert
  assert.strictEqual(answer, "unknown");
  assert.deepStrictEqual(asked, []);
  assert.strictEqual(logged.length, 1);
  verify(pi);
});

for (const { label, piName, tools } of [
  { label: "a tool Pi does not list", piName: "subagent", tools: [toolInfo("bash")] },
  { label: "a tool of another name", piName: "bash", tools: [] },
]) {
  test(`D-RG5-04: proves ${label} foreign`, async () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    if (tools.length > 0) {
      when(() => pi.getAllTools()).thenReturn(tools);
    }

    const asked: string[] = [];
    const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(true, asked) });

    // act
    const answer = await hookToolView.agentToolProof(piName);

    // assert
    assert.strictEqual(answer, "foreign");
    assert.deepStrictEqual(asked, []);
    verify(pi);
  });
}

for (const { name, proof } of ["workflow", "workflow_control"].flatMap((name) =>
  (["own", "foreign", "unknown"] as const).map((proof) => ({ name, proof })),
)) {
  test(`D-RG5-04: gives the proof ${proof} of the ${name} tool's source, after one tool read`, async () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    when(() => pi.getAllTools()).thenReturn([workflowTool(name)]);
    const asked: string[] = [];
    const hookToolView = createHookToolView(pi, {
      agentSource: agentToolSource(true, []),
      workflowSource: (sourcePath) => {
        asked.push(sourcePath);
        return Promise.resolve(proof);
      },
    });

    // act
    const answer = await hookToolView.workflowToolProof(name);

    // assert
    assert.strictEqual(answer, proof);
    assert.deepStrictEqual(asked, [WORKFLOW_SOURCE]);
    verify(pi);
  });
}

test("D-RG5-04: proves a tool of another name foreign as a workflow tool, with no read", async () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  const asked: string[] = [];
  const hookToolView = createHookToolView(pi, {
    agentSource: agentToolSource(true, asked),
    workflowSource: (sourcePath) => {
      asked.push(sourcePath);
      return Promise.resolve("own");
    },
  });

  // act
  const answer = await hookToolView.workflowToolProof("subagent");

  // assert
  assert.strictEqual(answer, "foreign");
  assert.deepStrictEqual(asked, []);
  verify(pi);
});

test("reads the package of a source path once for the subagent and subagent_launch tools (D-RG4-01, D-RG4-02)", async () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenReturn([subagentTool(), subagentTool("subagent_launch")])
    .times(2);
  const read: string[] = [];
  const agentSource = createAgentToolSource((file) => {
    read.push(file);
    return Promise.resolve({ kind: "read", text: '{"name":"pi-subagents"}', truncated: false });
  });
  const hookToolView = createHookToolView(pi, { agentSource });

  // act
  const answers = [
    await hookToolView.agentTool("subagent"),
    await hookToolView.agentTool("subagent_launch"),
  ];

  // assert
  assert.deepStrictEqual(answers, [true, true]);
  assert.deepStrictEqual(read, ["/peers/pi-subagents/bundle/package.json"]);
  verify(pi);
});

for (const piName of ["Agent", "Subagent", "subagents", "my_subagent_launch", "bash"]) {
  test(`answers false for the tool ${piName} and reads nothing (D-RG4-01)`, async () => {
    // arrange
    const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
    const asked: string[] = [];
    const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(true, asked) });

    // act
    const agentTool = await hookToolView.agentTool(piName);

    // assert
    assert.strictEqual(agentTool, false);
    assert.deepStrictEqual(asked, []);
    verify(pi);
  });
}

test("answers false for the subagent tool when there is no Pi API to read (D-RG4-01)", async () => {
  // arrange
  const asked: string[] = [];
  const hookToolView = createHookToolView(undefined, { agentSource: agentToolSource(true, asked) });

  // act
  const agentTool = await hookToolView.agentTool("subagent");

  // assert
  assert.strictEqual(agentTool, false);
  assert.deepStrictEqual(asked, []);
});

test("answers false for a subagent tool that Pi does not list (D-RG4-01)", async () => {
  // arrange
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools()).thenReturn([toolInfo("bash")]);
  const asked: string[] = [];
  const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(true, asked) });

  // act
  const agentTool = await hookToolView.agentTool("subagent");

  // assert
  assert.strictEqual(agentTool, false);
  assert.deepStrictEqual(asked, []);
  verify(pi);
});

test("answers false with one debug line when the tool read throws (D-RG4-01, HOOKTOOLREAD-01)", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const pi = mock<ToolSource>({ exactParams: true, name: "extension api" });
  when(() => pi.getAllTools())
    .thenThrow(new Error("no session"))
    .times(2);
  const asked: string[] = [];
  const hookToolView = createHookToolView(pi, { agentSource: agentToolSource(true, asked) });

  // act
  const answers = [
    await hookToolView.agentTool("subagent"),
    await hookToolView.agentTool("subagent"),
  ];

  // assert
  assert.deepStrictEqual(answers, [false, false]);
  assert.deepStrictEqual(asked, []);
  assert.deepStrictEqual(logged, [READ_FAILURE_LINE]);
  verify(pi);
});
