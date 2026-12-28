import assert from "node:assert/strict";
import { test } from "node:test";

import { createOpenCalls } from "../../../extensions/pi-claude-marketplace/bridges/hooks/open-calls.ts";

import type {
  OpenCalls,
  ReachedTool,
  ReachingCall,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/open-calls.ts";
import type { McpToolIdentity } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type { ToolCallEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const SERVER = "plugin_demo_srv_";
const DIRECT_NAME = "mcp__plugin_demo_srv___get_it";
// Pi's name of the tool get-it when another tool of the server has the folded name too.
const HASHED_NAME = "mcp__plugin_demo_srv___get_it_8747b671";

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

// The origin `resource` can belong to any call, so it leaves none out.
const REACHED = {
  server: SERVER,
  tool: "get-it",
  args: {},
  claudeName: "mcp__plugin_demo_srv__get-it",
  origin: "resource",
};
const NOTHING = {
  toolCallIds: [],
  ran: new Set(),
  ranBefore: new Set(),
  caller: "other",
} satisfies ReachingCall;

/** What `reach` gives when no open call asks for a tool under its own name. */
function reachUnasked(openCalls: OpenCalls, reached: ReachedTool = REACHED): ReachingCall {
  return openCalls.reach(reached, () => []);
}

for (const { title, tool, toolCallIds, ran, caller } of [
  {
    title: "a direct call of the tool",
    tool: directTool(),
    toolCallIds: ["call-1"],
    ran: ["hook-1"],
    caller: "other",
  },
  {
    title: "a direct call of another tool",
    tool: directTool("mcp__plugin_demo_srv___put_it"),
    toolCallIds: [],
    ran: [],
    caller: "other",
  },
  {
    title: "a proxy's call of the tool",
    tool: proxiedTool(SERVER, "get_it"),
    toolCallIds: ["call-1"],
    ran: ["hook-1"],
    caller: "inside-proxy",
  },
  {
    title: "a proxy's call of another tool",
    tool: proxiedTool(SERVER, "put_it"),
    toolCallIds: ["call-1"],
    ran: [],
    caller: "inside-proxy",
  },
  {
    title: "a gateway's call of a tool of another server",
    tool: proxiedTool("plugin_demo_other_", "get_it"),
    toolCallIds: ["call-1"],
    ran: [],
    caller: "inside-proxy",
  },
] as const) {
  test(`gives ${String(ran.length)} hook and ${String(toolCallIds.length)} id for ${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    judgedCall(openCalls, toolCall("call-1", tool.piName), tool);

    // act
    const reaching = reachUnasked(openCalls);

    // assert
    assert.deepStrictEqual(reaching, { ...NOTHING, toolCallIds, ran: new Set(ran), caller });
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
    const reaching = reachUnasked(openCalls);

    // assert
    assert.deepStrictEqual(reaching, {
      ...NOTHING,
      toolCallIds: ["call-1"],
      ran: new Set(["hook-1"]),
    });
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
  const reaching = reachUnasked(openCalls);

  // assert
  assert.deepStrictEqual(reaching, {
    ...NOTHING,
    toolCallIds: ["call-1"],
    caller: "inside-proxy",
  });
});

test("gives the ids of a proxy's call and of the call that it issued (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, toolCall("call-1", "mcp"), proxiedTool(SERVER, "get-it"));
  judgedCall(openCalls, toolCall("call-2", DIRECT_NAME, "call-1"), undefined);
  judgedCall(openCalls, toolCall("call-3", DIRECT_NAME, "call-0"), undefined);

  // act
  const reaching = reachUnasked(openCalls);

  // assert
  assert.deepStrictEqual(reaching, {
    ...NOTHING,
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
  const before = reachUnasked(openCalls);
  openCalls.pass("call-1", () => ({}));
  const after = reachUnasked(openCalls);

  // assert
  assert.deepStrictEqual(
    [before, after],
    [NOTHING, { ...NOTHING, toolCallIds: ["call-1"], ran: new Set(["hook-1"]) }],
  );
});

test("tells a hook that ran for the arguments from one that ran before they changed (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const input = { list: [{ text: "one" }], empty: null };
  openCalls.begin(toolCall("call-1", DIRECT_NAME));
  openCalls.judgedAs("call-1", directTool())?.add("hook-1");
  openCalls.pass("call-1", () => input);
  input.list[0] = { text: "two" };

  // act
  const reaching = ["one", "two"].map((text) =>
    reachUnasked(openCalls, { ...REACHED, args: { list: [{ text }], empty: null } }),
  );

  // assert
  assert.deepStrictEqual(reaching, [
    { ...NOTHING, toolCallIds: ["call-1"], ran: new Set(["hook-1"]) },
    { ...NOTHING, toolCallIds: ["call-1"], ranBefore: new Set(["hook-1"]) },
  ]);
});

test("knows a call with a very long list by its arguments (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const args = { list: Array.from({ length: 100_000 }, () => 1) };
  judgedCall(openCalls, { ...toolCall("call-1", DIRECT_NAME), input: args }, directTool());

  // act
  const reaching = reachUnasked(openCalls, { ...REACHED, args });

  // assert
  assert.deepStrictEqual(reaching.ran, new Set(["hook-1"]));
});

test("counts no hook as run for arguments without a JSON text (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const args = { count: 1n };
  judgedCall(openCalls, { ...toolCall("call-1", DIRECT_NAME), input: args }, directTool());

  // act
  const reaching = reachUnasked(openCalls, { ...REACHED, args });

  // assert
  assert.deepStrictEqual(reaching, {
    ...NOTHING,
    toolCallIds: ["call-1"],
    ranBefore: new Set(["hook-1"]),
  });
});

test("counts no hook as run for arguments that the proxy refuses (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  openCalls.begin(toolCall("call-1", "mcp"));
  openCalls.judgedAs("call-1", proxiedTool(SERVER, "get-it"))?.add("hook-1");
  openCalls.pass("call-1", () => undefined);

  // act
  const reaching = reachUnasked(openCalls);

  // assert
  assert.deepStrictEqual(reaching.ran, new Set());
});

for (const { title, calls, reaching } of [
  {
    title: "only the hook that ran for each call, and no id, for two calls",
    calls: [
      { event: toolCall("call-1", DIRECT_NAME), tool: directTool(), hooks: ["hook-1", "hook-2"] },
      { event: toolCall("call-2", DIRECT_NAME), tool: directTool(), hooks: ["hook-2", "hook-3"] },
    ],
    reaching: { ...NOTHING, ranBefore: new Set(["hook-2"]) },
  },
  {
    title: "the hooks and the ids of a proxy's call and of its nested call",
    calls: [
      {
        event: toolCall("call-1", "mcp"),
        tool: proxiedTool(SERVER, "get-it"),
        hooks: ["hook-1"],
      },
      { event: toolCall("call-2", DIRECT_NAME, "call-1"), tool: undefined, hooks: [] },
    ],
    reaching: {
      ...NOTHING,
      toolCallIds: ["call-1", "call-2"],
      ranBefore: new Set(["hook-1"]),
    },
  },
  {
    title: "nothing for a call whose hooks run",
    calls: [],
    reaching: NOTHING,
  },
] satisfies readonly {
  readonly title: string;
  readonly calls: readonly {
    readonly event: ToolCallEvent;
    readonly tool: McpToolIdentity | undefined;
    readonly hooks: readonly string[];
  }[];
  readonly reaching: ReachingCall;
}[]) {
  test(`gives ${title} when another extension changed the arguments (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    for (const { event, tool, hooks } of calls) {
      openCalls.begin(event);
      const ran = tool === undefined ? undefined : openCalls.judgedAs(event.toolCallId, tool);
      for (const hook of hooks) {
        ran?.add(hook);
      }

      openCalls.pass(event.toolCallId, () => event.input);
    }

    openCalls.begin(toolCall("call-9", DIRECT_NAME));
    openCalls.judgedAs("call-9", directTool())?.add("hook-9");

    // act
    const given = reachUnasked(openCalls, { ...REACHED, args: { it: 1 } });

    // assert
    assert.deepStrictEqual(given, reaching);
  });
}

for (const { origin, ids } of [
  { origin: "direct", ids: { direct: ["call-1"], proxy: [], nested: ["call-1"] } },
  { origin: "proxy", ids: { direct: [], proxy: ["call-1"], nested: ["call-1"] } },
  { origin: "resource", ids: { direct: ["call-1"], proxy: ["call-1"], nested: ["call-1"] } },
]) {
  test(`gives the calls that the origin ${origin} can belong to (D-PO5-04)`, () => {
    // act
    const given = Object.fromEntries(
      [
        { kind: "direct", event: toolCall("call-1", DIRECT_NAME), tool: directTool() },
        { kind: "proxy", event: toolCall("call-1", "mcp"), tool: proxiedTool(SERVER, "get-it") },
        { kind: "nested", event: toolCall("call-1", DIRECT_NAME, "call-0"), tool: directTool() },
      ].map(({ kind, event, tool }) => {
        const openCalls = createOpenCalls();
        judgedCall(openCalls, event, tool);
        return [kind, reachUnasked(openCalls, { ...REACHED, origin }).toolCallIds];
      }),
    );

    // assert
    assert.deepStrictEqual(given, ids);
  });
}

test("keeps no tool with a direct call of another extension's tool for a call of a proxy (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const foreign = { piName: "github_get-it", builtinServer: undefined };
  const reached = { ...REACHED, server: "github", shownName: "github_get-it" };
  judgedCall(openCalls, toolCall("call-1", "github_get-it"), foreign);

  // act
  openCalls.reach({ ...reached, origin: "proxy" }, () => [foreign]);

  // assert
  assert.strictEqual(openCalls.knownTool("github_get-it"), undefined);
  assert.strictEqual(openCalls.reachedBy("call-1"), undefined);
});

test("gives the id of a call of the server's own proxy that no hook judged, and keeps that the adapter asked about it (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, toolCall("call-1", "mcp__github"), undefined);
  judgedCall(openCalls, toolCall("call-2", "mcp__gitlab"), undefined);

  // act
  const reaching = reachUnasked(openCalls, { ...REACHED, server: "github", origin: "proxy" });

  // assert
  assert.deepStrictEqual(reaching, {
    ...NOTHING,
    toolCallIds: ["call-1"],
    caller: "inside-proxy",
  });
  assert.deepStrictEqual(
    ["call-1", "call-2", "call-3"].map((id) => openCalls.wasAsked(id)),
    [true, false, false],
  );
});

test("gives other for a direct call under Claude Code's name of the tool (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const tool = { piName: "mcp__github__list", builtinServer: undefined };
  judgedCall(openCalls, toolCall("call-1", tool.piName), tool);

  // act
  const { caller } = openCalls.reach(
    { ...REACHED, server: "github", tool: "list", claudeName: tool.piName },
    () => [tool],
  );

  // assert
  assert.strictEqual(caller, "other");
});

test("gives new-direct only for a call that began before its tool was known (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  const callerOf = (toolCallId: string): ReachingCall["caller"] => {
    judgedCall(openCalls, toolCall(toolCallId, DIRECT_NAME), directTool());
    const { caller } = openCalls.reach(REACHED, () => [directTool()]);
    openCalls.end(toolCallId);
    return caller;
  };

  // act
  const callers = ["call-1", "call-2"].map(callerOf);

  // assert
  assert.deepStrictEqual(callers, ["new-direct", "other"]);
});

test("joins the hooks of the calls that can be the one, and gives the last id (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, toolCall("call-1", DIRECT_NAME), directTool(), "hook-1");
  judgedCall(openCalls, toolCall("call-2", DIRECT_NAME), directTool(), "hook-2");

  // act
  const reaching = reachUnasked(openCalls);

  // assert
  assert.deepStrictEqual(reaching, {
    ...NOTHING,
    toolCallIds: ["call-2"],
    ran: new Set(["hook-1", "hook-2"]),
  });
});

const GET_IT = { server: SERVER, tool: "get-it" };

/** A call that is open when a call reaches a tool. */
interface AskingCall {
  readonly event: ToolCallEvent;
  readonly asked: readonly McpToolIdentity[];
}

const DIRECT_CALL = { event: toolCall("call-1", DIRECT_NAME), asked: [directTool()] };
const GATEWAY_CALL = {
  event: toolCall("call-1", "mcp"),
  asked: [proxiedTool("plugin_demo_other_", "get_it"), proxiedTool(SERVER, "get_it")],
};

for (const { title, calls, kept } of [
  { title: "a direct call", calls: [DIRECT_CALL], kept: [GET_IT] },
  { title: "a call of the gateway", calls: [GATEWAY_CALL], kept: [GET_IT] },
  {
    title: "each of two equal calls",
    calls: [DIRECT_CALL, { ...DIRECT_CALL, event: toolCall("call-2", DIRECT_NAME) }],
    kept: [GET_IT, GET_IT],
  },
  {
    title: "the nested call, and not the proxy's call around it",
    calls: [
      GATEWAY_CALL,
      { event: toolCall("call-2", DIRECT_NAME, "call-1"), asked: [directTool()] },
    ],
    kept: [undefined, GET_IT],
  },
  {
    title: "a direct call beside a call of the gateway for another tool",
    calls: [
      DIRECT_CALL,
      { event: toolCall("call-2", "mcp"), asked: [proxiedTool(SERVER, "put_it")] },
    ],
    kept: [GET_IT, undefined],
  },
  {
    title: "a call of the gateway beside a search through it and another server's proxy",
    calls: [
      GATEWAY_CALL,
      { event: toolCall("call-2", "mcp"), asked: [{ piName: "mcp", builtinServer: undefined }] },
      {
        event: toolCall("call-3", "mcp__plugin_demo_other_"),
        asked: [proxiedTool("plugin_demo_other_", "put_it")],
      },
    ],
    kept: [GET_IT, undefined, undefined],
  },
  {
    title: "no direct call of another tool",
    calls: [{ event: toolCall("call-1", DIRECT_NAME), asked: [directTool("mcp__x__put_it")] }],
    kept: [undefined],
  },
  {
    title: "no direct call when two names can be the tool's",
    calls: [
      DIRECT_CALL,
      { event: toolCall("call-2", HASHED_NAME), asked: [directTool(HASHED_NAME)] },
    ],
    kept: [undefined, undefined],
  },
  {
    title: "no call of the gateway beside its call for another tool",
    calls: [
      GATEWAY_CALL,
      { event: toolCall("call-2", "mcp"), asked: [proxiedTool(SERVER, "put_it")] },
    ],
    kept: [undefined, undefined],
  },
] satisfies readonly {
  readonly title: string;
  readonly calls: readonly AskingCall[];
  readonly kept: readonly unknown[];
}[]) {
  test(`keeps the reached tool with ${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    const asked = new Map<string, readonly McpToolIdentity[]>();
    for (const call of calls) {
      judgedCall(openCalls, call.event, undefined);
      asked.set(call.event.toolCallId, call.asked);
    }

    // act
    openCalls.reach(REACHED, (toolCallId) => asked.get(toolCallId) ?? []);

    // assert
    assert.deepStrictEqual(
      calls.map(({ event }) => openCalls.reachedBy(event.toolCallId)),
      kept,
    );
  });
}

for (const { title, args, tools, kept } of [
  {
    title: "keeps the tool of the one open call when its arguments changed after the hooks",
    args: { it: 1 },
    tools: ["get-it"],
    kept: GET_IT,
  },
  {
    title: "keeps no tool of a call that asks for another tool when no arguments are equal",
    args: { it: 1 },
    tools: ["put-it"],
  },
  {
    title: "keeps a tool that is reached twice",
    args: {},
    tools: ["get-it", "get-it"],
    kept: GET_IT,
  },
  { title: "gives no tool of a call that reached two", args: {}, tools: ["get-it", "get.it"] },
]) {
  test(`${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    judgedCall(openCalls, DIRECT_CALL.event, undefined);

    // act
    for (const tool of tools) {
      openCalls.reach({ ...REACHED, tool, args }, () => DIRECT_CALL.asked);
    }

    // assert
    assert.deepStrictEqual(openCalls.reachedBy("call-1"), kept);
  });
}

for (const { title, calls, kept } of [
  {
    title: "the one call that asks for the tool, beside a direct call of another tool",
    calls: [
      DIRECT_CALL,
      {
        event: toolCall("call-2", "mcp__plugin_demo_srv___put_it"),
        asked: [directTool("mcp__plugin_demo_srv___put_it")],
      },
    ],
    kept: [GET_IT, undefined],
  },
  {
    title: "the nested call, and not the proxy's call around it",
    calls: [
      GATEWAY_CALL,
      { event: toolCall("call-2", DIRECT_NAME, "call-1"), asked: [directTool()] },
    ],
    kept: [undefined, GET_IT],
  },
  {
    title: "each of two direct calls of the same Pi tool",
    calls: [DIRECT_CALL, { ...DIRECT_CALL, event: toolCall("call-2", DIRECT_NAME) }],
    kept: [GET_IT, GET_IT],
  },
  {
    title: "neither of two direct calls under two names",
    calls: [
      DIRECT_CALL,
      { event: toolCall("call-2", HASHED_NAME), asked: [directTool(HASHED_NAME)] },
    ],
    kept: [undefined, undefined],
  },
  {
    title: "neither a direct call nor a call of the gateway for the same tool",
    calls: [DIRECT_CALL, { ...GATEWAY_CALL, event: toolCall("call-2", "mcp") }],
    kept: [undefined, undefined],
  },
  {
    title: "no call of the gateway beside its call for another tool",
    calls: [
      GATEWAY_CALL,
      { event: toolCall("call-2", "mcp"), asked: [proxiedTool(SERVER, "put_it")] },
    ],
    kept: [undefined, undefined],
  },
] satisfies readonly {
  readonly title: string;
  readonly calls: readonly AskingCall[];
  readonly kept: readonly unknown[];
}[]) {
  test(`when no open call has the arguments, keeps the reached tool with ${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    const asked = new Map(calls.map(({ event, asked: tools }) => [event.toolCallId, tools]));
    for (const { event } of calls) {
      judgedCall(openCalls, event, undefined);
    }

    // act
    openCalls.reach({ ...REACHED, args: { it: 1 } }, (toolCallId) => asked.get(toolCallId) ?? []);

    // assert
    assert.deepStrictEqual(
      calls.map(({ event }) => openCalls.reachedBy(event.toolCallId)),
      kept,
    );
  });
}

test("a call with the arguments gets the tool, and one whose arguments changed does not (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, DIRECT_CALL.event, undefined);
  judgedCall(openCalls, { ...toolCall("call-2", DIRECT_NAME), input: { it: 1 } }, undefined);

  // act
  openCalls.reach({ ...REACHED, args: { it: 1 } }, () => DIRECT_CALL.asked);

  // assert
  assert.deepStrictEqual(
    ["call-1", "call-2"].map((id) => openCalls.reachedBy(id)),
    [undefined, GET_IT],
  );
});

test("keeps a reached tool only while the call is open (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, DIRECT_CALL.event, undefined);
  openCalls.reach(REACHED, () => DIRECT_CALL.asked);

  // act
  openCalls.end("call-1");

  // assert
  assert.strictEqual(openCalls.reachedBy("call-1"), undefined);
});

for (const { title, call, reached, tools, known } of [
  {
    title: "a direct call that shows its tool",
    call: DIRECT_CALL.event,
    reached: REACHED,
    tools: DIRECT_CALL.asked,
    known: GET_IT,
  },
  {
    title: "a direct call under a name without mcp__",
    call: toolCall("call-1", "github_get-it"),
    reached: { ...REACHED, server: "github", shownName: "github_get-it" },
    tools: [{ piName: "github_get-it", builtinServer: undefined }],
    known: { server: "github", tool: "get-it" },
  },
  {
    title: "a call through a proxy",
    call: toolCall("call-1", "mcp"),
    reached: REACHED,
    tools: [proxiedTool(SERVER, "get_it")],
    known: undefined,
  },
]) {
  test(`knows ${known === undefined ? "no tool" : "the tool"} for the later calls after ${title} (D-PO5-04)`, () => {
    // arrange
    const openCalls = createOpenCalls();
    judgedCall(openCalls, call, undefined);

    // act
    openCalls.reach(reached, () => tools);
    openCalls.clear();

    // assert
    assert.deepStrictEqual(openCalls.knownTool(call.toolName), known);
  });
}

test("keeps no call of one of Pi's own tools (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  openCalls.begin(toolCall("call-1", "bash"));
  openCalls.pass("call-1", () => ({}));

  // act
  const ran = openCalls.judgedAs("call-1", directTool());

  // assert
  assert.strictEqual(ran, undefined);
  assert.deepStrictEqual(reachUnasked(openCalls).toolCallIds, []);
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
    assert.deepStrictEqual(reachUnasked(openCalls).toolCallIds, []);
  });
}

test("clear drops every call (D-PO5-04)", () => {
  // arrange
  const openCalls = createOpenCalls();
  judgedCall(openCalls, toolCall("call-1", DIRECT_NAME), directTool());

  // act
  openCalls.clear();

  // assert
  assert.deepStrictEqual(reachUnasked(openCalls), NOTHING);
});
