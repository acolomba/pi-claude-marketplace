import assert from "node:assert/strict";
import { test } from "node:test";

import { createOpenCalls } from "../../../extensions/pi-claude-marketplace/bridges/hooks/open-calls.ts";

import type { McpToolIdentity } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ToolCallEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const SERVER = "plugin_demo_srv_";
const DIRECT_NAME = "mcp__plugin_demo_srv___get_it";

function toolCall(toolCallId: string, toolName: string, parentToolCallId?: string): ToolCallEvent {
  return {
    type: "tool_call",
    toolCallId,
    toolName,
    input: {},
    ...(parentToolCallId !== undefined && { parentToolCallId }),
  };
}

function directTool(piName = DIRECT_NAME): McpToolIdentity {
  return { piName, builtinServer: undefined, memoryServer: SERVER };
}

function proxiedTool(serverKey: string, spelling: string): McpToolIdentity {
  return {
    piName: "mcp",
    builtinServer: undefined,
    memoryServer: serverKey,
    proxied: { serverKey, spelling },
  };
}

for (const { title, tool, ran } of [
  { title: "a direct call of the tool", tool: directTool(), ran: ["hook-1"] },
  {
    title: "a direct call of another tool",
    tool: directTool("mcp__plugin_demo_srv___put_it"),
    ran: [],
  },
  { title: "a proxy's call of the tool", tool: proxiedTool(SERVER, "get_it"), ran: ["hook-1"] },
  { title: "a proxy's call of another tool", tool: proxiedTool(SERVER, "put_it"), ran: [] },
  {
    title: "a proxy's call of a tool of another server",
    tool: proxiedTool("plugin_demo_other_", "get_it"),
    ran: [],
  },
]) {
  test(`gives ${String(ran.length)} hook that ran for ${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    openCalls.begin(toolCall("call-1", tool.piName), () => ({ text: "one" }));
    openCalls.judgedAs("call-1", tool)?.add("hook-1");

    // act
    const reaching = openCalls.reaching({ server: SERVER, tool: "get-it", args: { text: "one" } });

    // assert
    assert.deepStrictEqual(reaching, { toolCallId: "call-1", ran: new Set(ran) });
  });
}

test("reads the arguments of a call when the server is about to get them (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const input = { text: "one" };
  openCalls.begin(toolCall("call-1", DIRECT_NAME), () => input);
  openCalls.judgedAs("call-1", directTool())?.add("hook-1");
  input.text = "two";

  // act
  const reaching = ["one", "two"].map((text) =>
    openCalls.reaching({ server: SERVER, tool: "get-it", args: { text } }),
  );

  // assert
  assert.deepStrictEqual(reaching, [
    { ran: new Set() },
    { toolCallId: "call-1", ran: new Set(["hook-1"]) },
  ]);
});

test("joins the hooks of the calls that can be the one, and gives the last id (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  for (const [id, hook] of [
    ["call-1", "hook-1"],
    ["call-2", "hook-2"],
  ] as const) {
    openCalls.begin(toolCall(id, DIRECT_NAME), () => ({}));
    openCalls.judgedAs(id, directTool())?.add(hook);
  }

  // act
  const reaching = openCalls.reaching({ server: SERVER, tool: "get-it", args: {} });

  // assert
  assert.deepStrictEqual(reaching, { toolCallId: "call-2", ran: new Set(["hook-1", "hook-2"]) });
});

test("keeps no call of a tool that is no MCP tool (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  openCalls.begin(toolCall("call-1", "bash"), () => ({}));

  // act
  const ran = openCalls.judgedAs("call-1", directTool());

  // assert
  assert.strictEqual(ran, undefined);
});

for (const { title, parentToolCallId, nested } of [
  { title: "a call that issued a nested call", parentToolCallId: "call-1", nested: true },
  { title: "a call beside another one", parentToolCallId: undefined, nested: false },
  { title: "a call beside a nested one", parentToolCallId: "call-0", nested: false },
]) {
  test(`says for ${title} whether a nested call followed, and drops the call (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    openCalls.begin(toolCall("call-1", "mcp"), () => ({}));
    openCalls.begin(toolCall("call-2", DIRECT_NAME, parentToolCallId), () => ({ text: "two" }));

    // act
    const ended = [openCalls.end("call-1"), openCalls.end("call-1")];

    // assert
    assert.deepStrictEqual(ended, [nested, false]);
    assert.deepStrictEqual(openCalls.reaching({ server: SERVER, tool: "get-it", args: {} }), {
      ran: new Set(),
    });
  });
}

test("clear drops every call (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  openCalls.begin(toolCall("call-1", DIRECT_NAME), () => ({}));

  // act
  openCalls.clear();

  // assert
  assert.deepStrictEqual(openCalls.reaching({ server: SERVER, tool: "get-it", args: {} }), {
    ran: new Set(),
  });
});
