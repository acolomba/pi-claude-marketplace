import assert from "node:assert/strict";
import { test } from "node:test";

import { createOpenCalls } from "../../../extensions/pi-claude-marketplace/bridges/hooks/open-calls.ts";

import type { OpenCalls } from "../../../extensions/pi-claude-marketplace/bridges/hooks/open-calls.ts";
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

/** Keeps a call that the hooks judged as `tool`, with the key of the one that ran. */
function judgedCall(
  openCalls: OpenCalls,
  event: ToolCallEvent,
  tool: McpToolIdentity | undefined,
  hook = "hook-1",
): void {
  openCalls.begin(event);
  if (tool !== undefined) {
    openCalls.judgedAs(event.toolCallId, tool)?.add(hook);
  }

  openCalls.pass(event.toolCallId, () => event.input);
}

const REACHED = { server: SERVER, tool: "get-it", args: {} };

for (const { title, tool, toolCallIds, ran } of [
  {
    title: "a direct call of the tool",
    tool: directTool(),
    toolCallIds: ["call-1"],
    ran: ["hook-1"],
  },
  {
    title: "a direct call of another tool",
    tool: directTool("mcp__plugin_demo_srv___put_it"),
    toolCallIds: [],
    ran: [],
  },
  {
    title: "a proxy's call of the tool",
    tool: proxiedTool(SERVER, "get_it"),
    toolCallIds: ["call-1"],
    ran: ["hook-1"],
  },
  {
    title: "a proxy's call of another tool",
    tool: proxiedTool(SERVER, "put_it"),
    toolCallIds: ["call-1"],
    ran: [],
  },
  {
    title: "a gateway's call of a tool of another server",
    tool: proxiedTool("plugin_demo_other_", "get_it"),
    toolCallIds: ["call-1"],
    ran: [],
  },
]) {
  test(`gives ${String(ran.length)} hook and ${String(toolCallIds.length)} id for ${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    judgedCall(openCalls, toolCall("call-1", tool.piName), tool);

    // act
    const reaching = openCalls.reaching(REACHED);

    // assert
    assert.deepStrictEqual(reaching, { toolCallIds, ran: new Set(ran) });
  });
}

for (const { title, other, otherTool } of [
  {
    title: "a direct call of another server",
    other: toolCall("call-2", "mcp__guard__list"),
    otherTool: { piName: "mcp__guard__list", builtinServer: undefined },
  },
  { title: "a call that no hook judged", other: toolCall("call-2", "mcp"), otherTool: undefined },
  {
    title: "a call of another tool through the gateway",
    other: toolCall("call-2", "mcp"),
    otherTool: proxiedTool(SERVER, "put_it"),
  },
]) {
  test(`prefers the call that shows the tool to ${title} with the same arguments (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    judgedCall(openCalls, toolCall("call-1", DIRECT_NAME), directTool());
    judgedCall(openCalls, other, otherTool, "hook-2");

    // act
    const reaching = openCalls.reaching(REACHED);

    // assert
    assert.deepStrictEqual(reaching, { toolCallIds: ["call-1"], ran: new Set(["hook-1"]) });
  });
}

test("gives the id of the call of the server's own proxy under a name that does not fit (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const own = "mcp__plugin_demo_srv_";
  judgedCall(openCalls, toolCall("call-1", own), {
    ...proxiedTool(SERVER, "put_it"),
    piName: own,
  });
  judgedCall(openCalls, toolCall("call-2", "mcp__plugin_demo_other_"), {
    ...proxiedTool("plugin_demo_other_", "put_it"),
    piName: "mcp__plugin_demo_other_",
  });

  // act
  const reaching = openCalls.reaching(REACHED);

  // assert
  assert.deepStrictEqual(reaching, { toolCallIds: ["call-1"], ran: new Set() });
});

test("gives the ids of a proxy's call and of the call that it issued (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, toolCall("call-1", "mcp"), proxiedTool(SERVER, "get-it"));
  judgedCall(openCalls, toolCall("call-2", DIRECT_NAME, "call-1"), undefined);
  judgedCall(openCalls, toolCall("call-3", DIRECT_NAME, "call-0"), undefined);

  // act
  const reaching = openCalls.reaching(REACHED);

  // assert
  assert.deepStrictEqual(reaching, {
    toolCallIds: ["call-1", "call-2"],
    ran: new Set(["hook-1"]),
  });
});

test("counts no hook of a call while its hooks run (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  openCalls.begin(toolCall("call-1", DIRECT_NAME));
  openCalls.judgedAs("call-1", directTool())?.add("hook-1");

  // act
  const before = openCalls.reaching(REACHED);
  openCalls.pass("call-1", () => ({}));
  const after = openCalls.reaching(REACHED);

  // assert
  assert.deepStrictEqual(
    [before, after],
    [
      { toolCallIds: [], ran: new Set() },
      { toolCallIds: ["call-1"], ran: new Set(["hook-1"]) },
    ],
  );
});

test("counts a hook for the arguments that it let pass, and not for changed ones (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const input = { list: [{ text: "one" }], empty: null };
  openCalls.begin(toolCall("call-1", DIRECT_NAME));
  openCalls.judgedAs("call-1", directTool())?.add("hook-1");
  openCalls.pass("call-1", () => input);
  input.list[0] = { text: "two" };

  // act
  const reaching = ["one", "two"].map((text) =>
    openCalls.reaching({ ...REACHED, args: { list: [{ text }], empty: null } }),
  );

  // assert
  assert.deepStrictEqual(reaching, [
    { toolCallIds: ["call-1"], ran: new Set(["hook-1"]) },
    { toolCallIds: [], ran: new Set() },
  ]);
});

function nested(levels: number): Record<string, unknown> {
  let value: Record<string, unknown> = {};
  for (let level = 1; level < levels; level++) {
    value = { value };
  }

  return value;
}

for (const { title, args, toolCallIds } of [
  {
    title: "keeps a call with 10,000 values",
    args: { list: Array.from({ length: 9_999 }, () => 1) },
    toolCallIds: ["call-1"],
  },
  {
    title: "does not know a call with 10,001 values",
    args: { list: Array.from({ length: 10_000 }, () => 1) },
    toolCallIds: [],
  },
  { title: "keeps a call with 256 levels", args: nested(256), toolCallIds: ["call-1"] },
  { title: "does not know a call with 257 levels", args: nested(257), toolCallIds: [] },
]) {
  test(`${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    judgedCall(openCalls, { ...toolCall("call-1", DIRECT_NAME), input: args }, directTool());

    // act
    const reaching = openCalls.reaching({ ...REACHED, args });

    // assert
    assert.deepStrictEqual(reaching.toolCallIds, toolCallIds);
  });
}

test("joins the hooks of the calls that can be the one, and gives the last id (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, toolCall("call-1", DIRECT_NAME), directTool(), "hook-1");
  judgedCall(openCalls, toolCall("call-2", DIRECT_NAME), directTool(), "hook-2");

  // act
  const reaching = openCalls.reaching(REACHED);

  // assert
  assert.deepStrictEqual(reaching, {
    toolCallIds: ["call-2"],
    ran: new Set(["hook-1", "hook-2"]),
  });
});

test("keeps no call of a tool that is no MCP tool (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  openCalls.begin(toolCall("call-1", "bash"));
  openCalls.pass("call-1", () => ({}));

  // act
  const ran = openCalls.judgedAs("call-1", directTool());

  // assert
  assert.strictEqual(ran, undefined);
  assert.deepStrictEqual(openCalls.reaching(REACHED).toolCallIds, []);
});

for (const { title, parentToolCallId, nested } of [
  { title: "a call that issued a nested call", parentToolCallId: "call-1", nested: true },
  { title: "a call beside another one", parentToolCallId: undefined, nested: false },
  { title: "a call beside a nested one", parentToolCallId: "call-0", nested: false },
]) {
  test(`says for ${title} whether a nested call followed, and drops the call (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    judgedCall(openCalls, toolCall("call-1", "mcp"), undefined);
    openCalls.begin(toolCall("call-2", DIRECT_NAME, parentToolCallId));

    // act
    const ended = [openCalls.end("call-1"), openCalls.end("call-1")];

    // assert
    assert.deepStrictEqual(ended, [nested, false]);
    assert.deepStrictEqual(openCalls.reaching(REACHED).toolCallIds, []);
  });
}

test("clear drops every call (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, toolCall("call-1", DIRECT_NAME), directTool());

  // act
  openCalls.clear();

  // assert
  assert.deepStrictEqual(openCalls.reaching(REACHED), { toolCallIds: [], ran: new Set() });
});
