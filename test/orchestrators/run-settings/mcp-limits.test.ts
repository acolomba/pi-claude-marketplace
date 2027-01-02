import assert from "node:assert/strict";
import { test } from "node:test";

import { mock, verify } from "strong-mock";

import {
  isAdapterTool,
  mcpRefusal,
  noSuchTool,
} from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts";
import {
  adapterCommand,
  adapterProxyTool,
  builtinMcpCommand,
  forkAdapterCommand,
  toolInfo,
} from "../../platform/pi-inventory-seed.ts";

import {
  ADAPTER_PONG,
  adapterTool,
  failingPi,
  limitsOf,
  listingPi,
  MEMORY_KEY,
  memoryView,
  placingView,
  proxyView,
  quietPi,
  quietView,
  toolCall,
} from "./tool-call-doubles.ts";

import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type { PiTools } from "../../../extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts";
import type { ToolCallEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

for (const { rule, toolName } of [
  { rule: "mcp__plugin_demo_srv__ping", toolName: ADAPTER_PONG },
  { rule: "mcp__plugin_demo_srv", toolName: "mcp__plugin_demo_srv2__ping" },
]) {
  test(`FMRUN-02: the limit ${rule} passes a direct call of ${toolName}`, () => {
    // act
    const refusal = mcpRefusal(
      listingPi(toolName),
      placingView(toolName, adapterTool(toolName)),
      limitsOf([rule]),
      toolCall(toolName, {}),
      noSuchTool,
    );

    // assert
    assert.strictEqual(refusal, undefined);
  });
}

test("D-PG1-08: an MCP limit refuses the adapter's cut name of the tool it names", () => {
  // arrange
  const rule = `mcp__plugin_demo_srv__${"long_tool_name_".repeat(5)}`;
  const cut = "mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_4398669b";

  // act
  const refusal = mcpRefusal(
    listingPi(cut),
    placingView(cut, adapterTool(cut)),
    limitsOf([rule]),
    toolCall(cut, {}),
    noSuchTool,
  );

  // assert
  assert.deepStrictEqual(refusal, { block: true, reason: `Error: No such tool available: ${cut}` });
});

test("FMRUN-02: a direct MCP call whose name Pi does not list passes, because Pi refuses it", () => {
  // arrange
  const view = quietView();

  // act
  const refusal = mcpRefusal(
    listingPi("read"),
    view,
    limitsOf([ADAPTER_PONG]),
    toolCall(ADAPTER_PONG, {}),
    noSuchTool,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("FMRUN-02: a proxy call that names a limited tool Pi does not list is refused with that name", () => {
  // arrange
  const view = proxyView(true);

  // act
  const refusal = mcpRefusal(
    listingPi("mcp"),
    view,
    limitsOf([ADAPTER_PONG]),
    toolCall("mcp", { tool: ADAPTER_PONG, args: {} }),
    noSuchTool,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: `Error: No such tool available: ${ADAPTER_PONG}`,
  });
  verify(view);
});

test("MHK-02: a proxy-shaped call while the adapter's proxy rule does not apply is judged as a direct call", () => {
  // arrange
  const name = "mcp__plugin_demo_srv_";
  const view = proxyView(false);

  // act
  const refusal = mcpRefusal(
    listingPi("read"),
    view,
    limitsOf([ADAPTER_PONG]),
    toolCall(name, { tool: "pong" }),
    noSuchTool,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

const LONG_TOOL_RULE = `mcp__plugin_demo_srv__${"long_tool_name_".repeat(5)}`;
const NO_SUCH_PONG = { block: true, reason: "Error: No such tool available: pong" };

for (const { rule, server, tool, blocked } of [
  { rule: "mcp__srv__echo", server: "srv", tool: "echo", blocked: true },
  { rule: "mcp__srv__echo", server: "srv", tool: "pong", blocked: false },
  { rule: "mcp__srv__echo", server: "spare", tool: "echo", blocked: false },
  { rule: "mcp__srv", server: "srv", tool: "pong", blocked: true },
  { rule: "mcp__srv", server: "srv2", tool: "pong", blocked: false },
  { rule: "mcp__srv__*", server: "srv", tool: "pong", blocked: true },
  { rule: "mcp__srv__*", server: "spare", tool: "pong", blocked: false },
  { rule: "mcp__srv__files__*", server: "srv", tool: "files__read", blocked: true },
  { rule: "mcp__srv__files__*", server: "srv", tool: "files", blocked: false },
  { rule: "mcp__srv__files", server: "srv", tool: "files__read", blocked: false },
]) {
  for (const call of [toolCall("mcp", { server, tool }), toolCall(`mcp__${server}`, { tool })]) {
    test(`The limit ${rule} ${blocked ? "refuses" : "passes"} ${tool} on ${server} through ${call.toolName}`, () => {
      // arrange
      const pi = listingPi(call.toolName);
      const view = proxyView(true);

      // act
      const refusal = mcpRefusal(pi, view, limitsOf([rule]), call, noSuchTool);

      // assert
      assert.deepStrictEqual(
        refusal,
        blocked ? { block: true, reason: `Error: No such tool available: ${tool}` } : undefined,
      );
      verify(pi);
      verify(view);
    });
  }
}

for (const { rule, toolName, input, refusal } of [
  {
    rule: "mcp__srv__cho",
    toolName: "mcp",
    input: { server: "srv", tool: "echo" },
    refusal: undefined,
  },
  {
    rule: "mcp__srv__echo",
    toolName: "mcp",
    input: { server: "srv", tool: "other_echo" },
    refusal: undefined,
  },
  {
    rule: "mcp__srv__echo",
    toolName: "mcp",
    input: { tool: "other_echo" },
    refusal: { block: true, reason: "Error: No such tool available: other_echo" },
  },
  {
    rule: "mcp__srv-mcp__files__*",
    toolName: "mcp",
    input: { server: "srv-mcp", tool: "srv_files__read" },
    refusal: { block: true, reason: "Error: No such tool available: srv_files__read" },
  },
  {
    rule: `mcp__srv__${"a".repeat(60)}__*`,
    toolName: "mcp",
    input: { server: "srv", tool: `srv_${"a".repeat(51)}_12345678` },
    refusal: {
      block: true,
      reason: `Error: No such tool available: srv_${"a".repeat(51)}_12345678`,
    },
  },
  {
    rule: "mcp__srv-mcp__echo",
    toolName: "mcp",
    input: { server: "srv-mcp", tool: "srv_echo" },
    refusal: { block: true, reason: "Error: No such tool available: srv_echo" },
  },
  {
    rule: "mcp__team.one__echo",
    toolName: "mcp",
    input: { server: "team.one", tool: "team_2e_one_echo" },
    refusal: { block: true, reason: "Error: No such tool available: team_2e_one_echo" },
  },
  {
    rule: "mcp__srv__files__read",
    toolName: "mcp",
    input: { server: "srv__files", tool: "read" },
    refusal: { block: true, reason: "Error: No such tool available: read" },
  },
  {
    rule: "mcp__srv__files",
    toolName: "mcp",
    input: { server: "srv__files", tool: "read" },
    refusal: { block: true, reason: "Error: No such tool available: read" },
  },
  { rule: ADAPTER_PONG, toolName: "mcp", input: { tool: "pong" }, refusal: NO_SUCH_PONG },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: "plugin_demo_srv_" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "plugin_demo_srv__pong" },
    refusal: { block: true, reason: "Error: No such tool available: plugin_demo_srv__pong" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: ADAPTER_PONG },
    refusal: { block: true, reason: `Error: No such tool available: ${ADAPTER_PONG}` },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo-srv__pong" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo-srv__pong" },
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_4398669b" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_4398669b",
    },
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "plugin_demo_srv__long_tool_name_long_tool_name_long_too_1f072f77" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: plugin_demo_srv__long_tool_name_long_tool_name_long_too_1f072f77",
    },
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv__long_tool_name_long_tool_name_lon_00000000" },
    refusal: undefined,
  },
  {
    rule: LONG_TOOL_RULE,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_sr_long_tool_name_long_tool_name_long_t_00000000" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp___mcpns_0123",
    input: { tool: "pong" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp___mcpns__h_a_server_that_the_user_gave_a_na_22ba8ad72e4703f9",
    input: { tool: "pong" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp___mcpns__h_a_server_that_the_user_gave_a_na_22ba8ad72e4703f9",
    input: { tool: "ping" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: 7 },
    refusal: { block: true, reason: "Error: No such tool available: 7" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "ping", server: 7 },
    refusal: {
      block: true,
      reason: "Error: No such tool available: ping",
    },
  },
  { rule: ADAPTER_PONG, toolName: "mcp", input: { tool: "ping" }, refusal: undefined },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: "plugin_demo_other_" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "plugin_demo_other__pong" },
    refusal: { block: true, reason: "Error: No such tool available: plugin_demo_other__pong" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_5f_demo_5f_srv_5f__pong" },
    refusal: {
      block: true,
      reason: "Error: No such tool available: mcp__plugin_5f_demo_5f_srv_5f__pong",
    },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong", server: "plugin_demo_srv_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db",
    toolName: "mcp",
    input: { tool: "read", server: "plugin_demo_db__private_" },
    refusal: { block: true, reason: "Error: No such tool available: read" },
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "private", server: "plugin_demo_db_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "private__write" },
    refusal: { block: true, reason: "Error: No such tool available: private__write" },
  },
  {
    rule: "mcp__plugin_demo_db__private",
    toolName: "mcp",
    input: { tool: "private", server: "plugin_demo_db_" },
    refusal: { block: true, reason: "Error: No such tool available: private" },
  },
  {
    rule: "mcp__plugin_demo_db__*",
    toolName: "mcp",
    input: { tool: "read", server: "plugin_demo_db__private_" },
    refusal: { block: true, reason: "Error: No such tool available: read" },
  },
  {
    rule: "mcp__plugin_demo_db__private",
    toolName: "mcp",
    input: { tool: "read", server: "plugin_demo_db__private_" },
    refusal: { block: true, reason: "Error: No such tool available: read" },
  },
  {
    rule: "mcp__plugin_demo_db__private",
    toolName: "mcp",
    input: { tool: "private__read", server: "plugin_demo_db_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "private__read", server: "plugin_demo_db_" },
    refusal: { block: true, reason: "Error: No such tool available: private__read" },
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "private__write", server: "plugin_demo_db_" },
    refusal: { block: true, reason: "Error: No such tool available: private__write" },
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "privateer__read", server: "plugin_demo_db_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "public", server: "plugin_demo_db_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_db__private__read", server: "plugin_demo_db_" },
    refusal: {
      block: true,
      reason: "Error: No such tool available: mcp__plugin_demo_db__private__read",
    },
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "plugin_demo_db__private__read", server: "plugin_demo_db_" },
    refusal: {
      block: true,
      reason: "Error: No such tool available: plugin_demo_db__private__read",
    },
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "private__read", server: "plugin_demo_other_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp__plugin_demo_db_",
    input: { tool: "private__read" },
    refusal: { block: true, reason: "Error: No such tool available: private__read" },
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp__plugin_demo_db_",
    input: { tool: "public" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db__private__write",
    toolName: "mcp",
    input: { tool: "write", server: "plugin_demo_db__private_" },
    refusal: { block: true, reason: "Error: No such tool available: write" },
  },
  {
    rule: "mcp__plugin_demo_db__private__write",
    toolName: "mcp",
    input: { tool: "write" },
    refusal: { block: true, reason: "Error: No such tool available: write" },
  },
  {
    rule: "mcp__plugin_demo_db__private__write",
    toolName: "mcp",
    input: { tool: "read", server: "plugin_demo_db__private_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_db__private__*",
    toolName: "mcp",
    input: { tool: "read", server: "plugin_demo_db__private_" },
    refusal: { block: true, reason: "Error: No such tool available: read" },
  },
  {
    rule: "mcp__plugin_demo_srv__files__read",
    toolName: "mcp",
    input: { tool: "files__read" },
    refusal: { block: true, reason: "Error: No such tool available: files__read" },
  },
  {
    rule: "mcp__plugin_demo_srv__mcp__plugin_demo_other__pong",
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo_other__pong" },
  },
  {
    rule: "mcp__plugin_demo_srv__do_it",
    toolName: "mcp",
    input: { tool: "do it" },
    refusal: { block: true, reason: "Error: No such tool available: do it" },
  },
  {
    rule: `mcp__plugin_demo_${"s".repeat(60)}__pong`,
    toolName: "mcp",
    input: { tool: `mcp__plugin_demo_${"s".repeat(38)}_eaf3d36a` },
    refusal: {
      block: true,
      reason: `Error: No such tool available: mcp__plugin_demo_${"s".repeat(38)}_eaf3d36a`,
    },
  },
  {
    rule: `mcp__plugin_demo_${"s".repeat(60)}__pong`,
    toolName: "mcp",
    input: { tool: `mcp__plugin_demo_${"s".repeat(38)}_0123abcd` },
    refusal: undefined,
  },
  {
    rule: `mcp__plugin_demo-x_srv__${"long-tool-name-".repeat(5)}`,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo-x_srv__long_tool_name_long_tool_name_l_b780a5ca" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: mcp__plugin_demo-x_srv__long_tool_name_long_tool_name_l_b780a5ca",
    },
  },
  {
    rule: `mcp__plugin_demo-x_srv__${"long-tool-name-".repeat(5)}`,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_x_srv__long_tool_name_long_tool_name_l_0a8f1429" },
    refusal: {
      block: true,
      reason:
        "Error: No such tool available: mcp__plugin_demo_x_srv__long_tool_name_long_tool_name_l_0a8f1429",
    },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv__ping" },
    refusal: undefined,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_other_",
    input: { tool: "pong" },
    refusal: undefined,
  },
  {
    rule: `mcp__plugin_demo_${"s".repeat(60)}`,
    toolName: "mcp",
    input: { tool: `mcp__plugin_demo_${"s".repeat(38)}_0123abcd` },
    refusal: {
      block: true,
      reason: `Error: No such tool available: mcp__plugin_demo_${"s".repeat(38)}_0123abcd`,
    },
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "ping" },
    refusal: { block: true, reason: "Error: No such tool available: ping" },
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "ping", server: "plugin_demo_srv2_" },
    refusal: undefined,
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_srv2__ping" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo_srv2__ping" },
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong", action: "x" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong", action: "x" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp__plugin_demo_srv_",
    input: { tool: "pong", action: null, server: "plugin_demo_other_" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: "" },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: ADAPTER_PONG,
    toolName: "mcp",
    input: { tool: "pong", server: null },
    refusal: NO_SUCH_PONG,
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "files__read" },
    refusal: { block: true, reason: "Error: No such tool available: files__read" },
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "mcp__plugin_demo_other__pong" },
    refusal: { block: true, reason: "Error: No such tool available: mcp__plugin_demo_other__pong" },
  },
  {
    rule: "mcp__plugin_demo_srv",
    toolName: "mcp",
    input: { tool: "po\u0007ng\u001B[2J" },
    refusal: { block: true, reason: String.raw`Error: No such tool available: po\u{7}ng\u{1B}[2J` },
  },
  { rule: "mcp__*", toolName: "mcp", input: { tool: "pong" }, refusal: NO_SUCH_PONG },
  { rule: "mcp__*", toolName: "mcp", input: { tool: "pong", server: "" }, refusal: NO_SUCH_PONG },
  {
    rule: "mcp__*",
    toolName: "mcp",
    input: { tool: "pong", server: "plugin_demo_srv_" },
    refusal: NO_SUCH_PONG,
  },
  { rule: "mcp__*", toolName: "mcp__srv", input: { tool: "pong" }, refusal: NO_SUCH_PONG },
]) {
  test(`D-RG5-03: the limit ${rule} answers the proxy call ${toolName} ${JSON.stringify(input)}`, () => {
    // act
    const judged = mcpRefusal(
      listingPi(toolName),
      proxyView(true),
      limitsOf([rule]),
      toolCall(toolName, input),
      noSuchTool,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
  });
}

for (const input of [
  { tool: "pong", action: "status" },
  { tool: "pong", action: "" },
  { tool: "pong", action: null },
  { tool: "pong", cancelTask: "plugin_demo_srv_/task-1" },
  { tool: "" },
  { tool: null },
  { tool: 0 },
]) {
  test(`D-RG5-03: a limit passes the gateway input ${JSON.stringify(input)}, which calls no tool, and reads nothing from Pi`, () => {
    // arrange
    const pi = quietPi();
    const view = quietView();

    // act
    const refusal = mcpRefusal(
      pi,
      view,
      limitsOf([ADAPTER_PONG]),
      toolCall("mcp", input),
      noSuchTool,
    );

    // assert
    assert.strictEqual(refusal, undefined);
    verify(pi);
    verify(view);
  });
}

for (const input of [{ tool: "" }, { tool: 7 }, { args: {} }]) {
  test(`D-RG5-03: a limit judges a namespace proxy input ${JSON.stringify(input)}, which calls no tool, as a direct call`, () => {
    // arrange
    const name = "mcp__plugin_demo_srv_";
    const view = placingView(name, adapterTool(name));

    // act
    const refusal = mcpRefusal(
      listingPi(name),
      view,
      limitsOf(["mcp__plugin_demo_srv"]),
      toolCall(name, input),
      noSuchTool,
    );

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

test("D-PO5-04: a call with no open MCP limit reads neither Pi nor the registered keys", () => {
  // arrange
  const view = mock<HookToolView>({ exactParams: true, name: "hook tool view" });

  // act
  const refusal = mcpRefusal(
    quietPi(),
    view,
    limitsOf(["Write"]),
    toolCall(ADAPTER_PONG, {}),
    noSuchTool,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

/** The three ways to call the tool `tool` of the server with the key `MEMORY_KEY`. */
function memoryCalls(tool: string): readonly ToolCallEvent[] {
  return [
    toolCall(`mcp__plugin_demo_srv___${tool}`, { text: "ping" }),
    toolCall("mcp__plugin_demo_srv_", { tool, args: {} }),
    toolCall("mcp", { tool, server: MEMORY_KEY }),
  ];
}

const ECHO_CALLS = memoryCalls("echo");
const PONG_CALLS = memoryCalls("pong");
const CUT_LONG_NAME = "mcp__plugin_demo_srv___long_tool_name_long_tool_name_lo_0e97962d";

/** The name that the refusal of each of `ECHO_CALLS` shows. */
const SHOWN_NAMES = ["mcp__plugin_demo_srv___echo", "echo", "echo"];

for (const { rule, calls, refused } of [
  { rule: "mcp__plugin_demo_srv__echo", calls: ECHO_CALLS, refused: SHOWN_NAMES },
  { rule: "mcp__plugin_demo_srv__echo", calls: PONG_CALLS, refused: [] },
  { rule: "mcp__plugin_demo_srv", calls: ECHO_CALLS, refused: SHOWN_NAMES },
  {
    rule: "mcp__plugin_demo_srv",
    calls: PONG_CALLS,
    refused: ["mcp__plugin_demo_srv___pong", "pong", "pong"],
  },
  { rule: "mcp__plugin_demo_srv__*", calls: ECHO_CALLS, refused: SHOWN_NAMES },
  { rule: "mcp__*", calls: ECHO_CALLS, refused: SHOWN_NAMES },
  {
    rule: "mcp__*",
    calls: PONG_CALLS,
    refused: ["mcp__plugin_demo_srv___pong", "pong", "pong"],
  },
  ...["mcp__plugin_demo_sr", "mcp__plugin_demo_srv_x", "mcp__plugin_de-mo_srv"].flatMap((rule) => [
    { rule, calls: ECHO_CALLS, refused: [] },
    { rule, calls: PONG_CALLS, refused: [] },
  ]),
  {
    rule: `mcp__plugin_demo_srv__${"long_tool_name_".repeat(5)}`,
    calls: [toolCall(CUT_LONG_NAME, {})],
    refused: [CUT_LONG_NAME],
  },
]) {
  test(`D-PO5-04: the limit ${rule} refuses ${refused.length} of the calls ${calls.map(({ toolName }) => toolName).join(", ")} of a server in memory`, () => {
    // act
    const refusals = calls.flatMap(
      (call) =>
        mcpRefusal(
          listingPi(call.toolName),
          memoryView(call.toolName),
          limitsOf([rule]),
          call,
          noSuchTool,
        ) ?? [],
    );

    // assert
    assert.deepStrictEqual(
      refusals,
      refused.map((name) => ({
        block: true,
        reason: `Error: No such tool available: ${name}`,
      })),
    );
  });
}

for (const { title, rule, key, call, refusal } of [
  {
    title: "a tool limit refuses a call of the own proxy of a server whose key holds __",
    rule: "mcp__plugin_demo_a__b__echo",
    key: "plugin_demo_a__b_",
    call: toolCall("mcp__plugin_demo_a__b_", { tool: "echo" }),
    refusal: { block: true, reason: "Error: No such tool available: echo" },
  },
  {
    title: "a tool limit refuses a call of the gateway for a server whose key holds __",
    rule: "mcp__plugin_demo_a__b__echo",
    key: "plugin_demo_a__b_",
    call: toolCall("mcp", { tool: "echo", server: "plugin_demo_a__b_" }),
    refusal: { block: true, reason: "Error: No such tool available: echo" },
  },
  {
    title: "a tool limit refuses a call of the gateway that shows no server whose key holds __",
    rule: "mcp__plugin_demo_a__b__echo",
    key: "plugin_demo_a__b_",
    call: toolCall("mcp", { tool: "echo" }),
    refusal: { block: true, reason: "Error: No such tool available: echo" },
  },
  {
    title: "a tool limit passes another tool of a server whose key holds __",
    rule: "mcp__plugin_demo_a__b__echo",
    key: "plugin_demo_a__b_",
    call: toolCall("mcp__plugin_demo_a__b_", { tool: "pong" }),
    refusal: undefined,
  },
  {
    title: "a server limit refuses a direct call of a server whose key holds __",
    rule: "mcp__plugin_demo_a__b__*",
    key: "plugin_demo_a__b_",
    call: toolCall("mcp__plugin_demo_a__b___echo", {}),
    refusal: {
      block: true,
      reason: "Error: No such tool available: mcp__plugin_demo_a__b___echo",
    },
  },
  {
    title: "a server limit refuses a call of the own proxy of a server whose key holds __",
    rule: "mcp__plugin_demo_a__b",
    key: "plugin_demo_a__b_",
    call: toolCall("mcp__plugin_demo_a__b_", { tool: "echo" }),
    refusal: { block: true, reason: "Error: No such tool available: echo" },
  },
  {
    title: "a tool limit refuses a call of the own proxy whose name is a hash",
    rule: `mcp__plugin_demo_${"s".repeat(47)}__echo`,
    key: `plugin_demo_${"s".repeat(47)}_`,
    call: toolCall(`mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a466835b6c3`, {
      tool: "echo",
    }),
    refusal: { block: true, reason: "Error: No such tool available: echo" },
  },
  {
    title: "a limit on another server passes a call of the own proxy whose name is a hash",
    rule: "mcp__plugin_demo_srv__echo",
    key: `plugin_demo_${"s".repeat(47)}_`,
    call: toolCall(`mcp___mcpns__h_plugin_demo_${"s".repeat(20)}_fc844a466835b6c3`, {
      tool: "echo",
    }),
    refusal: undefined,
  },
]) {
  test(`D-PO5-04: ${title}`, () => {
    // act
    const judged = mcpRefusal(
      listingPi(call.toolName),
      memoryView(call.toolName, key),
      limitsOf([rule]),
      call,
      noSuchTool,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
  });
}

test("D-RG5-03: a proxy call that another tool made is judged as the model's own call", () => {
  // arrange
  const call: ToolCallEvent = { ...toolCall("mcp", { tool: "pong" }), parentToolCallId: "outer" };

  // act
  const refusal = mcpRefusal(
    listingPi("mcp"),
    proxyView(true),
    limitsOf([ADAPTER_PONG]),
    call,
    noSuchTool,
  );

  // assert
  assert.deepStrictEqual(refusal, NO_SUCH_PONG);
});

test("D-RG17-06: the limit mcp__* refuses a direct call of a listed tool of any server", () => {
  // act
  const refusal = mcpRefusal(
    listingPi(ADAPTER_PONG),
    placingView(ADAPTER_PONG, adapterTool(ADAPTER_PONG)),
    limitsOf(["mcp__*"]),
    toolCall(ADAPTER_PONG, {}),
    noSuchTool,
  );

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: `Error: No such tool available: ${ADAPTER_PONG}`,
  });
});

type PiTool = ReturnType<PiTools["getAllTools"]>[number];
type PiCommand = ReturnType<PiTools["getCommands"]>[number];

/** A Pi that lists `tools` and `commands`. */
function piWith(tools: readonly PiTool[], commands: readonly PiCommand[]): PiTools {
  return {
    getActiveTools: () => tools.map((tool) => tool.name),
    getAllTools: () => [...tools],
    getCommands: () => [...commands],
  };
}

/** The listed tool `name` with the source of `command`. */
function toolOf(name: string, command: PiCommand): PiTool {
  return { ...toolInfo(name), sourceInfo: command.sourceInfo };
}

for (const { server, name, rule, blocked } of [
  { server: "srv_echo", name: "mcp__srv_echo", rule: "mcp__srv__echo", blocked: false },
  { server: "srv_echo", name: "mcp__srv_echo", rule: "mcp__srv_echo__echo", blocked: true },
  { server: "srv__files", name: "mcp__srv__files", rule: "mcp__srv__files__echo", blocked: true },
  { server: "srv__files", name: "mcp__srv__files", rule: "mcp__srv__files__pong", blocked: false },
  { server: "srv-echo", name: "mcp__srv_echo", rule: "mcp__srv_echo__echo", blocked: false },
  { server: "srv-echo", name: "mcp__srv_echo", rule: "mcp__srv-echo__echo", blocked: true },
]) {
  test(`the proven namespace proxy of ${server} ${blocked ? "refuses" : "passes"} echo under ${rule}`, () => {
    // arrange
    const listed = {
      ...toolOf(name, adapterCommand()),
      description: `Namespace-proxy for MCP server "${server}". Forwards calls.`,
      reachesTools: () => [name],
    };
    const view = quietView();
    const call = toolCall(name, { tool: "echo" });

    // act
    const refusal = mcpRefusal(piWith([listed], []), view, limitsOf([rule]), call, noSuchTool);

    // assert
    assert.deepStrictEqual(
      refusal,
      blocked ? { block: true, reason: "Error: No such tool available: echo" } : undefined,
    );
    verify(view);
  });
}

for (const { server, reachesTools, reason } of [
  { server: "srv_echo", reachesTools: undefined, reason: "no reach information" },
  { server: "other", reachesTools: () => ["mcp__srv_echo"], reason: "a mismatched description" },
  { server: "srv_echo", reachesTools: () => ["other"], reason: "a different target" },
  {
    server: "srv_echo",
    reachesTools: () => ["mcp__srv_echo", "other"],
    reason: "multiple targets",
  },
  { server: "srv_echo", reachesTools: () => "all" as const, reason: "unrestricted reach" },
]) {
  test(`a direct denial survives a proxy description with ${reason}`, () => {
    // arrange
    const name = "mcp__srv_echo";
    const listed = {
      ...toolOf(name, adapterCommand()),
      description: `Namespace-proxy for MCP server "${server}". Forwards calls.`,
      ...(reachesTools && { reachesTools }),
    };
    const view = placingView(name, adapterTool(name));
    const call = toolCall(name, { tool: "pong" });

    // act
    const refusal = mcpRefusal(
      piWith([listed], []),
      view,
      limitsOf(["mcp__srv__echo"]),
      call,
      noSuchTool,
    );

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: "Error: No such tool available: mcp__srv_echo",
    });
    verify(view);
  });
}

test("a foreign tool cannot supply proxy evidence", () => {
  // arrange
  const name = "mcp__srv__files";
  const listed = {
    ...toolInfo(name),
    description: 'Namespace-proxy for MCP server "srv__files". Forwards calls.',
    reachesTools: () => assert.fail("called a foreign tool"),
  };
  const view = placingView(name, adapterTool(name));

  // act
  const refusal = mcpRefusal(
    piWith([listed], []),
    view,
    limitsOf(["mcp__srv__files__echo"]),
    toolCall(name, { tool: "echo" }),
    noSuchTool,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

test("a namespace proxy whose server name contains __ checks the requested tool before dispatch", () => {
  // arrange
  const name = "mcp__srv__files";
  const proxy = {
    ...toolOf(name, adapterCommand()),
    description: 'Namespace-proxy for MCP server "srv__files". Forwards calls.',
  };
  const pi = piWith([proxy], []);
  const view = quietView();
  const call = toolCall(name, { tool: "echo" });

  // act
  const refusal = mcpRefusal(pi, view, limitsOf(["mcp__srv__files__echo"]), call, noSuchTool);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Error: No such tool available: echo",
  });
  verify(view);
});

test("a namespace proxy that calls no tool still takes the direct check", () => {
  // arrange
  const name = "mcp__srv__files";
  const proxy = {
    ...toolOf(name, adapterCommand()),
    description: 'Namespace-proxy for MCP server "srv__files". Forwards calls.',
  };
  const pi = piWith([proxy], []);
  const view = placingView(name, adapterTool(name));

  // act
  const refusal = mcpRefusal(
    pi,
    view,
    limitsOf(["mcp__srv__files__echo"]),
    toolCall(name, {}),
    noSuchTool,
  );

  // assert
  assert.strictEqual(refusal, undefined);
  verify(view);
});

const NO_SUCH_SRV_ECHO = { block: true, reason: "Error: No such tool available: srv_echo" };

for (const { rule, name } of [
  ...["mcp__srv__echo", "mcp__srv", "mcp__srv__*"].flatMap((rule) => [
    { rule, name: "srv_echo" },
    { rule, name: "mcp__srv_echo" },
  ]),
  { rule: "mcp__srv__srv_echo", name: "srv_echo" },
  { rule: "mcp__srv-mcp__echo", name: "srv_echo" },
  { rule: "mcp__srv-mcp", name: "srv_echo" },
  { rule: "mcp__srv-mcp__*", name: "srv_echo" },
  { rule: "mcp__mcp__echo", name: "mcp_echo" },
  { rule: "mcp__srv__echo", name: "echo" },
  { rule: "mcp__team.one__echo", name: "team_2e_one_echo" },
  { rule: "mcp__team.one__echo", name: "mcp__team_2e_one_echo" },
  { rule: "mcp__srv__files.read", name: "srv_files_read" },
  { rule: "mcp__srv__files__read", name: "srv__files_read" },
  { rule: "mcp__srv__files__read", name: "mcp__srv__files_read" },
  { rule: "mcp__srv__files__*", name: "srv_files__read" },
  { rule: "mcp__srv__files__*", name: "mcp__srv_files__read" },
  { rule: "mcp__srv__files__*", name: "srv__files_read" },
  { rule: "mcp__srv__files", name: "srv__files_read" },
  {
    rule: `mcp__srv__files__${"long_tool_name_".repeat(5)}`,
    name: "srv__files_long_tool_name_long_tool_name_long_tool_name_810287b1",
  },
  {
    rule: `mcp__srv__files__${"long_tool_name_".repeat(5)}`,
    name: "mcp__srv__files_long_tool_name_long_tool_name_long_tool_7231d52e",
  },
  {
    rule: `mcp__${"a".repeat(62)}__*`,
    name: `${"a".repeat(55)}_ab13c79b`,
  },
  {
    rule: `mcp__${"a".repeat(62)}`,
    name: `mcp__${"a".repeat(50)}_7f63a932`,
  },
  {
    rule: `mcp__srv__${"long_tool_name_".repeat(5)}`,
    name: "srv_long_tool_name_long_tool_name_long_tool_name_long_t_29df3617",
  },
  {
    rule: `mcp__srv__${"long_tool_name_".repeat(5)}`,
    name: "mcp__srv_long_tool_name_long_tool_name_long_tool_name_l_93b4b769",
  },
]) {
  test(`The limit ${rule} refuses the adapter's direct tool ${name}`, () => {
    // arrange
    const pi = piWith([toolOf(name, adapterCommand())], []);
    const call = toolCall(name, { text: "ping" });
    const view = name.startsWith("mcp__") ? placingView(name, adapterTool(name)) : quietView();

    // act
    const refusal = mcpRefusal(pi, view, limitsOf([rule]), call, noSuchTool);

    // assert
    assert.deepStrictEqual(refusal, {
      block: true,
      reason: `Error: No such tool available: ${name}`,
    });
    verify(view);
  });
}

for (const { rule, name, namespace } of [
  { rule: "mcp__srv__echo", name: "echo", namespace: "mcp__other" },
  { rule: "mcp__srv-mcp__echo", name: "srv_echo", namespace: "mcp__srv" },
  { rule: "mcp__srv", name: "srv_files_read", namespace: "mcp__srv_files" },
  { rule: "mcp__srv__files__*", name: "srv_files" },
  { rule: "mcp__srv__files__*", name: "srv_files2__read" },
  { rule: "mcp__plugin_demo", name: "mcp__plugin_demo_srv__ping" },
  { rule: "mcp__srv", name: "mcp__srv_files_read", namespace: "mcp__srv_files" },
  { rule: "mcp__srv__files_read", name: "mcp__srv_files_read", namespace: "mcp__srv_files" },
]) {
  test(`The limit ${rule} passes the adapter's tool ${name}`, () => {
    // arrange
    const pi = piWith(
      [{ ...toolOf(name, adapterCommand()), ...(namespace && { namespace: { name: namespace } }) }],
      [],
    );
    const identity = namespace
      ? { ...adapterTool(name), adapterNamespace: namespace }
      : adapterTool(name);
    const view = name.startsWith("mcp__") ? placingView(name, identity) : quietView();

    // act
    const refusal = mcpRefusal(pi, view, limitsOf([rule]), toolCall(name, {}), noSuchTool);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

for (const call of memoryCalls("ping").slice(0, 2)) {
  test(`The limit mcp__plugin_demo passes the known server's ${call.toolName}`, () => {
    // arrange
    const pi = piWith([toolOf(call.toolName, adapterCommand())], []);
    const view = memoryView(call.toolName);

    // act
    const refusal = mcpRefusal(pi, view, limitsOf(["mcp__plugin_demo"]), call, noSuchTool);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

test("A direct tool named like a namespace proxy stays limited when its input names another tool", () => {
  // arrange
  const name = "mcp__srv_echo";
  const pi = piWith([toolOf(name, adapterCommand())], []);
  const call = toolCall(name, { tool: "other" });
  const view = placingView(name, adapterTool(name));

  // act
  const refusal = mcpRefusal(pi, view, limitsOf(["mcp__srv__echo"]), call, noSuchTool);

  // assert
  assert.deepStrictEqual(refusal, {
    block: true,
    reason: "Error: No such tool available: mcp__srv_echo",
  });
  verify(view);
});

for (const name of ["srv_echo", "mcp__srv_echo"]) {
  test(`A limit on the user's server passes another extension's ${name}`, () => {
    // arrange
    const pi = piWith([toolInfo(name)], [adapterCommand()]);
    const view = name === "srv_echo" ? quietView() : placingView(name, adapterTool(name));

    // act
    const refusal = mcpRefusal(
      pi,
      view,
      limitsOf(["mcp__srv__echo"]),
      toolCall(name, {}),
      noSuchTool,
    );

    // assert
    assert.strictEqual(refusal, undefined);
    verify(view);
  });
}

for (const { label, toolName, tools, commands, refusal } of [
  {
    label: "a tool whose source path is that of the mcp-adapter command",
    toolName: "srv_echo",
    tools: [toolInfo("read"), toolOf("srv_echo", forkAdapterCommand())],
    commands: [builtinMcpCommand(), forkAdapterCommand()],
    refusal: NO_SUCH_SRV_ECHO,
  },
  {
    label: "a tool whose own source names pi-mcp-adapter",
    toolName: "srv_echo",
    tools: [toolOf("srv_echo", adapterCommand())],
    commands: [],
    refusal: NO_SUCH_SRV_ECHO,
  },
  {
    label: "a tool that pi does not list",
    toolName: "srv_echo",
    tools: [toolInfo("read")],
    commands: [forkAdapterCommand()],
    refusal: undefined,
  },
  {
    label: "a direct name that pi does not list",
    toolName: ADAPTER_PONG,
    tools: [toolInfo("read")],
    commands: [forkAdapterCommand()],
    refusal: undefined,
  },
  {
    label: "a tool of pi beside the adapter's tools",
    toolName: "read",
    tools: [toolInfo("read"), toolOf("srv_echo", adapterCommand())],
    commands: [adapterCommand()],
    refusal: undefined,
  },
  {
    label: "a resource tool of pi's built-in mcp",
    toolName: "read_mcp_resource",
    tools: [toolOf("read_mcp_resource", builtinMcpCommand())],
    commands: [builtinMcpCommand()],
    refusal: undefined,
  },
]) {
  test(`D-RG17-06: the limit mcp__* judges ${label}`, () => {
    // arrange
    const view = quietView();

    // act
    const judged = mcpRefusal(
      piWith(tools, commands),
      view,
      limitsOf(["mcp__*"]),
      toolCall(toolName, { text: "ping" }),
      noSuchTool,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
    verify(view);
  });
}

for (const { label, tool, refusal } of [
  {
    label: "refuses the adapter's gateway",
    tool: adapterProxyTool(),
    refusal: { block: true, reason: "Error: No such tool available: mcp" },
  },
  { label: "passes another extension's tool named mcp", tool: toolInfo("mcp"), refusal: undefined },
]) {
  test(`D-RG17-06: the limit mcp__* ${label} while the adapter's proxy rule does not apply`, () => {
    // act
    const judged = mcpRefusal(
      piWith([tool], []),
      proxyView(false),
      limitsOf(["mcp__*"]),
      toolCall("mcp", { tool: "pong" }),
      noSuchTool,
    );

    // assert
    assert.deepStrictEqual(judged, refusal);
  });
}

for (const { rule, call } of [
  { rule: "mcp__*", call: toolCall("mcp", { action: "status" }) },
  { rule: "mcp__srv__mcp", call: toolCall("mcp", { action: "status" }) },
  { rule: "mcp__*__echo", call: toolCall("srv_echo", { text: "ping" }) },
  { rule: "mcp__srv", call: toolCall("srv2_echo", { text: "ping" }) },
  { rule: "mcp__srv__echo", call: toolCall("srv_pong", { text: "ping" }) },
  { rule: "mcp__srv__echo", call: toolCall("spare_echo", { text: "ping" }) },
]) {
  test(`D-RG17-06: the limit ${rule} passes a ${call.toolName} call of ${JSON.stringify(call.input)} and reads nothing from Pi`, () => {
    // arrange
    const pi = quietPi();
    const view = quietView();

    // act
    const refusal = mcpRefusal(pi, view, limitsOf([rule]), call, noSuchTool);

    // assert
    assert.strictEqual(refusal, undefined);
    verify(pi);
    verify(view);
  });
}

for (const { label, pi } of [
  { label: "tools", pi: failingPi(new RangeError("no session")) },
  {
    label: "commands",
    pi: {
      ...piWith([toolInfo("srv_echo")], []),
      getCommands: () => {
        throw new RangeError("no session");
      },
    } satisfies PiTools,
  },
]) {
  test(`D-RG5-04: a read of Pi's ${label} that throws under the limit mcp__* throws`, () => {
    // act & assert
    assert.throws(
      () =>
        mcpRefusal(
          pi,
          quietView(),
          limitsOf(["mcp__*"]),
          toolCall("srv_echo", { text: "ping" }),
          noSuchTool,
        ),
      RangeError,
    );
  });
}

for (const { label, tool, commands, expected } of [
  { label: "a tool of its own package", tool: adapterProxyTool(), commands: [], expected: true },
  {
    label: "a tool from the path of its command",
    tool: toolOf("srv_echo", forkAdapterCommand()),
    commands: [forkAdapterCommand()],
    expected: true,
  },
  {
    label: "a tool of another extension",
    tool: toolInfo("srv_echo"),
    commands: [forkAdapterCommand()],
    expected: false,
  },
]) {
  test(`D-RG17-06: ${label} ${expected ? "is" : "is not"} pi-mcp-adapter's`, () => {
    // act
    const answer = isAdapterTool(piWith([tool], commands), tool);

    // assert
    assert.strictEqual(answer, expected);
  });
}
