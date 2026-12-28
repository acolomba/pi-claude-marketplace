import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  asksForTool,
  judgedNestedTool,
  namedByResult,
  proxiedArguments,
  proxiedResultTool,
  recordProxiedCall,
  sentArguments,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/proxied-call.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";

import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type {
  ToolCallEvent,
  ToolResultEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const SERVER_KEY = "plugin_my-demo_srv_";
const PROXY = "mcp__plugin_my_demo_srv_";
const OTHER_KEY = "plugin_my-demo_other_";

const NO_LITERALS = (): readonly string[] => [];

function toolCall(
  toolName: string,
  input: Record<string, unknown>,
  parentToolCallId?: string,
): ToolCallEvent {
  return {
    type: "tool_call",
    toolCallId: parentToolCallId === undefined ? "outer" : `${parentToolCallId}/1`,
    toolName,
    input,
    ...(parentToolCallId !== undefined && { parentToolCallId }),
  };
}

function toolResult(
  toolName: string,
  input: Record<string, unknown>,
  details: unknown,
): ToolResultEvent {
  return {
    type: "tool_result",
    toolCallId: "outer",
    toolName,
    input,
    content: [],
    isError: false,
    details,
  };
}

// The view of a session that registered `SERVER_KEY` and `OTHER_KEY` in memory. A
// tool whose name starts with that of the first server's proxy is its tool.
function memoryView(): HookToolView {
  return {
    memoryServers: new Set([SERVER_KEY, OTHER_KEY]),
    gatewayServers: () => ({ keys: [SERVER_KEY, OTHER_KEY], certain: false }),
    identify: (piName) => ({
      piName,
      builtinServer: undefined,
      ...(piName.startsWith(PROXY) && { memoryServer: SERVER_KEY }),
    }),
    proxyRuleApplies: () => true,
    agentTool: () => Promise.resolve(false),
    agentToolProof: () => Promise.resolve("foreign"),
    workflowToolProof: () => Promise.resolve("foreign"),
  };
}

describe("recordProxiedCall", () => {
  for (const { title, toolName, input, servers, doubt } of [
    {
      title: "keeps the tool that a call asks a server's own proxy for",
      toolName: PROXY,
      input: { tool: "get-it" },
      servers: [SERVER_KEY],
    },
    {
      title: "keeps nothing for a search through the server's own proxy",
      toolName: PROXY,
      input: { search: "get" },
      servers: [],
    },
    {
      title: "keeps the tool that a call asks the gateway for on a server",
      toolName: "mcp",
      input: { tool: "get-it", server: OTHER_KEY },
      servers: [OTHER_KEY],
    },
    {
      title: "keeps the tool of each server that a gateway call without a server can reach",
      toolName: "mcp",
      input: { tool: "get-it", args: { text: "ping" } },
      servers: [SERVER_KEY, OTHER_KEY],
      doubt: { otherServers: true },
    },
    {
      title: "reads an empty server of a gateway call as none",
      toolName: "mcp",
      input: { tool: "get-it", server: "", args: "" },
      servers: [SERVER_KEY, OTHER_KEY],
      doubt: { otherServers: true },
    },
    {
      title: "reads the arguments of a gateway call from a JSON text",
      toolName: "mcp",
      input: { tool: "get-it", args: "{}" },
      servers: [SERVER_KEY, OTHER_KEY],
      doubt: { otherServers: true },
    },
    {
      title: "keeps nothing for a gateway call on a server from the adapter's file",
      toolName: "mcp",
      input: { tool: "get-it", server: "github" },
      servers: [],
    },
    {
      title: "keeps nothing for a search through the gateway",
      toolName: "mcp",
      input: { search: "get" },
      servers: [],
    },
    {
      title: "keeps nothing for a gateway call with an empty tool",
      toolName: "mcp",
      input: { tool: "" },
      servers: [],
    },
    {
      title: "keeps nothing for a gateway call with an action",
      toolName: "mcp",
      input: { tool: "get-it", action: "auth-start" },
      servers: [],
    },
    {
      title: "keeps nothing for a gateway call that ends a task",
      toolName: "mcp",
      input: { tool: "get-it", cancelTask: "task-1" },
      servers: [],
    },
    {
      title: "keeps nothing for a gateway call whose arguments are no JSON",
      toolName: "mcp",
      input: { tool: "get-it", args: "{" },
      servers: [],
    },
    {
      title: "keeps nothing for a gateway call whose arguments are a list",
      toolName: "mcp",
      input: { tool: "get-it", args: ["ping"] },
      servers: [],
    },
    {
      title: "keeps nothing for a gateway call whose JSON arguments are no object",
      toolName: "mcp",
      input: { tool: "get-it", args: "[]" },
      servers: [],
    },
  ]) {
    test(`${title} (D-PO5-04)`, () => {
      // arrange
      const runtime = createHooksRuntime();

      // act
      recordProxiedCall(runtime, toolCall(toolName, input), memoryView(), NO_LITERALS);

      // assert
      const kept = runtime.proxiedCall("outer")?.tools ?? [];
      assert.deepStrictEqual(
        kept,
        servers.map((serverKey) => ({ serverKey, spelling: "get-it", ...doubt })),
      );
    });
  }

  test("keeps the own name of a tool that a hook literal reads out of a cut name (D-PO5-04)", () => {
    // arrange
    const runtime = createHooksRuntime();
    const tool = "long_tool_name_".repeat(5);
    const call = toolCall("mcp", {
      tool: "mcp__plugin_my-demo_srv__long_tool_name_long_tool_name__477cddb8",
    });

    // act
    recordProxiedCall(runtime, call, memoryView(), () => [`mcp__plugin_my-demo_srv__${tool}`]);

    // assert
    assert.deepStrictEqual(runtime.proxiedCall("outer")?.tools, [
      { serverKey: SERVER_KEY, spelling: tool },
    ]);
  });

  test("notes the nested call of a call that asked a proxy for a tool (D-PO5-04)", () => {
    // arrange
    const runtime = createHooksRuntime();
    const hookToolView = memoryView();
    recordProxiedCall(runtime, toolCall(PROXY, { tool: "get-it" }), hookToolView, NO_LITERALS);

    // act
    recordProxiedCall(
      runtime,
      toolCall(`${PROXY}__get_it`, {}, "outer"),
      hookToolView,
      NO_LITERALS,
    );

    // assert
    assert.strictEqual(runtime.proxiedCall("outer")?.nested, true);
  });
});

describe("judgedNestedTool", () => {
  for (const { title, toolName, parent, judged } of [
    {
      title: "the tool that the proxy was asked for on the call's nested call of it",
      toolName: `${PROXY}__get_it`,
      parent: "outer",
      judged: { serverKey: SERVER_KEY, spelling: "get-it" },
    },
    {
      title: "none on a nested call of another tool of the server",
      toolName: `${PROXY}__put_it`,
      parent: "outer",
      judged: undefined,
    },
    {
      title: "none on a nested call of a tool that is not the server's",
      toolName: "bash",
      parent: "outer",
      judged: undefined,
    },
    {
      title: "none on a nested call of a call that asked no proxy",
      toolName: `${PROXY}__get_it`,
      parent: "another",
      judged: undefined,
    },
    {
      title: "none on a direct call",
      toolName: `${PROXY}__get_it`,
      parent: undefined,
      judged: undefined,
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // arrange
      const runtime = createHooksRuntime();
      const hookToolView = memoryView();
      recordProxiedCall(runtime, toolCall(PROXY, { tool: "get-it" }), hookToolView, NO_LITERALS);

      // act
      const nestedTool = judgedNestedTool(runtime, toolCall(toolName, {}, parent), hookToolView);

      // assert
      assert.deepStrictEqual(nestedTool, judged);
    });
  }
});

describe("proxiedResultTool", () => {
  const first = { serverKey: SERVER_KEY, spelling: "get-it" };
  const second = { serverKey: OTHER_KEY, spelling: "get-it", otherServers: true };
  for (const { title, input, details, nested, resultTool } of [
    {
      title: "the tool of the server that the result names",
      input: { tool: "get-it" },
      details: { mode: "call", server: OTHER_KEY },
      nested: false,
      resultTool: second,
    },
    {
      title: "none for a result of a server that the call was not judged for",
      input: { tool: "get-it" },
      details: { mode: "call", server: "github" },
      nested: false,
      resultTool: undefined,
    },
    {
      title: "none for a failure without details that can come from two servers",
      input: { tool: "get-it" },
      details: undefined,
      nested: false,
      resultTool: undefined,
    },
    {
      title: "the tool of the only server for a failure without details",
      input: { tool: "get-it", server: SERVER_KEY },
      details: undefined,
      nested: false,
      resultTool: first,
    },
    {
      title: "none for a call that a nested call followed",
      input: { tool: "get-it", server: SERVER_KEY },
      details: { mode: "call", server: SERVER_KEY },
      nested: true,
      resultTool: undefined,
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // arrange
      const runtime = createHooksRuntime();
      const hookToolView = memoryView();
      recordProxiedCall(runtime, toolCall("mcp", input), hookToolView, NO_LITERALS);
      const nestedCalls = nested ? [toolCall(`${PROXY}__get_it`, {}, "outer")] : [];
      nestedCalls.forEach((call) => {
        recordProxiedCall(runtime, call, hookToolView, NO_LITERALS);
      });

      // act
      const proxied = proxiedResultTool(
        runtime,
        toolResult("mcp", input, details),
        hookToolView,
        false,
      );

      // assert
      assert.deepStrictEqual(proxied, resultTool);
    });
  }

  for (const { title, toolName, resultTool } of [
    { title: "the tool of a call of the server's own proxy", toolName: PROXY, resultTool: first },
    { title: "none for a call of the gateway", toolName: "mcp", resultTool: undefined },
  ]) {
    test(`gives ${title} that no hook runtime kept (D-PO5-04)`, () => {
      // act
      const proxied = proxiedResultTool(
        createHooksRuntime(),
        toolResult(toolName, { tool: "get-it" }, undefined),
        memoryView(),
        false,
      );

      // assert
      assert.deepStrictEqual(proxied, resultTool);
    });
  }
});

describe("proxiedResultTool of a call that reached a server that its input does not show", () => {
  const reached = { mode: "call", server: OTHER_KEY, tool: "get-it" };
  for (const { title, toolName, details, nested, resultTool } of [
    {
      title: "the tool that the gateway's result names",
      toolName: "mcp",
      details: reached,
      nested: false,
      resultTool: { serverKey: OTHER_KEY, spelling: "get-it" },
    },
    {
      title: "none when a nested call followed",
      toolName: "mcp",
      details: reached,
      nested: true,
      resultTool: undefined,
    },
    {
      title: "none for a direct tool",
      toolName: "mcp__guard__get-it",
      details: reached,
      nested: false,
      resultTool: undefined,
    },
    {
      title: "none for a server from the adapter's file",
      toolName: "mcp",
      details: { ...reached, server: "guard" },
      nested: false,
      resultTool: undefined,
    },
    {
      title: "none for a result that names no tool",
      toolName: "mcp",
      details: { mode: "call", server: OTHER_KEY, resourceUri: "demo://it" },
      nested: false,
      resultTool: undefined,
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // act
      const proxied = proxiedResultTool(
        createHooksRuntime(),
        toolResult(toolName, { tool: "get-it" }, details),
        memoryView(),
        nested,
      );

      // assert
      assert.deepStrictEqual(proxied, resultTool);
    });
  }

  test("gives the server of the result in place of the one that the call was judged for (D-PO5-04)", () => {
    // arrange
    const runtime = createHooksRuntime();
    const input = { tool: "get-it", server: SERVER_KEY };
    recordProxiedCall(runtime, toolCall("mcp", input), memoryView(), NO_LITERALS);

    // act
    const proxied = proxiedResultTool(
      runtime,
      toolResult("mcp", input, reached),
      memoryView(),
      false,
    );

    // assert
    assert.deepStrictEqual(proxied, { serverKey: OTHER_KEY, spelling: "get-it" });
  });
});

describe("sentArguments", () => {
  for (const { title, toolName, input, expected } of [
    {
      title: "the object of the gateway's JSON text",
      toolName: "mcp",
      input: { tool: "get-it", args: '{"text":"one"}' },
      expected: { text: "one" },
    },
    {
      title: "the args of the server's own proxy",
      toolName: PROXY,
      input: { tool: "get-it", args: { text: "one" } },
      expected: { text: "one" },
    },
    {
      title: "an empty object for the server's own proxy without args",
      toolName: PROXY,
      input: { tool: "get-it" },
      expected: {},
    },
    {
      title: "the args of the own proxy of a server with an entry",
      toolName: "mcp__github",
      input: { tool: "get-it", args: { text: "one" } },
      expected: { text: "one" },
    },
    {
      title: "the whole input of a direct call",
      toolName: `${PROXY}__get_it`,
      input: { args: "one" },
      expected: { args: "one" },
    },
  ]) {
    test(`gives ${title} and changes nothing (D-PO5-04)`, () => {
      // arrange
      const event = toolCall(toolName, structuredClone(input));

      // act
      const sent = sentArguments(event, memoryView());

      // assert
      assert.deepStrictEqual(sent, expected);
      assert.deepStrictEqual(event.input, input);
    });
  }
});

describe("namedByResult", () => {
  const asked = { serverKey: SERVER_KEY, spelling: "get_it", otherServers: true } as const;
  for (const { title, details, named } of [
    {
      title: "the tool's own name from the details of its server",
      details: { server: SERVER_KEY, tool: "get-it" },
      named: { serverKey: SERVER_KEY, spelling: "get-it" },
    },
    {
      title: "the tool as asked for the details of another server",
      details: { server: OTHER_KEY, tool: "get-it" },
      named: asked,
    },
    {
      title: "the tool as asked for details that name a resource",
      details: { server: SERVER_KEY, tool: "stub://notes" },
      named: asked,
    },
    {
      title: "the tool as asked for details without a tool",
      details: { server: SERVER_KEY },
      named: asked,
    },
    { title: "the tool as asked for no details", details: undefined, named: asked },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // act
      const resultTool = namedByResult(asked, toolResult("mcp", {}, details));

      // assert
      assert.deepStrictEqual(resultTool, named);
    });
  }
});

describe("namedByResult for a tool that the call reached", () => {
  const asked = { serverKey: SERVER_KEY, spelling: "get_it" };
  for (const { title, details, reached, named } of [
    {
      title: "the reached tool for a result without details",
      details: undefined,
      reached: { server: SERVER_KEY, tool: "get-it" },
      named: { serverKey: SERVER_KEY, spelling: "get-it" },
    },
    {
      title: "the reached tool for details that name a resource",
      details: { server: SERVER_KEY, tool: "stub://notes" },
      reached: { server: SERVER_KEY, tool: "get-it" },
      named: { serverKey: SERVER_KEY, spelling: "get-it" },
    },
    {
      title: "the tool as asked for a tool of another server",
      details: undefined,
      reached: { server: OTHER_KEY, tool: "get-it" },
      named: asked,
    },
  ]) {
    test(`gives ${title} (D-PO5-04)`, () => {
      // act
      const resultTool = namedByResult(asked, toolResult("mcp", {}, details), reached);

      // assert
      assert.deepStrictEqual(resultTool, named);
    });
  }
});

describe("proxiedArguments", () => {
  test("gives the object that the proxy reads the arguments from (D-PO5-04)", () => {
    // arrange
    const args = { text: "ping" };

    // act
    const toolInput = proxiedArguments(toolCall(PROXY, { tool: "get-it", args }));

    // assert
    assert.strictEqual(toolInput, args);
  });

  for (const { title, input } of [
    { title: "no arguments", input: { tool: "get-it" } },
    { title: "null", input: { tool: "get-it", args: null } },
    { title: "an array", input: { tool: "get-it", args: ["ping"] } },
    { title: "a string", input: { tool: "get-it", args: "ping" } },
  ]) {
    test(`puts an empty object into the call in place of ${title}, so the proxy reads what a hook writes (D-PO5-04)`, () => {
      // arrange
      const event = toolCall(PROXY, input);

      // act
      const toolInput = proxiedArguments(event);

      // assert
      toolInput.text = "from-hook";
      assert.deepStrictEqual(event.input, { tool: "get-it", args: { text: "from-hook" } });
    });
  }

  test("puts the object of the gateway's JSON text into the call, so the gateway reads what a hook writes (D-PO5-04)", () => {
    // arrange
    const event = toolCall("mcp", { tool: "get-it", args: '{"text":"ping"}' });

    // act
    const toolInput = proxiedArguments(event);

    // assert
    assert.deepStrictEqual(toolInput, { text: "ping" });
    toolInput.text = "from-hook";
    assert.deepStrictEqual(event.input, { tool: "get-it", args: { text: "from-hook" } });
  });
});

describe("asksForTool", () => {
  for (const { toolName, asked } of [
    { toolName: "mcp__github__get_it", asked: true },
    { toolName: "codemode", asked: false },
  ]) {
    test(`says that a call for get-it ${asked ? "asks" : "does not ask"} for ${toolName} (D-PO5-04)`, () => {
      // arrange
      const call = { tools: [{ serverKey: SERVER_KEY, spelling: "get-it" }], nested: true };

      // act
      const asks = asksForTool(call, toolName);

      // assert
      assert.strictEqual(asks, asked);
    });
  }
});
