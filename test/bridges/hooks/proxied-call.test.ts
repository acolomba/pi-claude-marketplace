import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  isJudgedNestedCall,
  proxiedArguments,
  recordProxiedCall,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/proxied-call.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";

import type { HookToolView } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts";
import type { ToolCallEvent } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const SERVER_KEY = "plugin_my-demo_srv_";
const PROXY = "mcp__plugin_my_demo_srv_";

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

// The view of a session that registered `SERVER_KEY` in memory. A tool whose
// name starts with that of the server's proxy is a tool of the server.
function memoryView(): HookToolView {
  return {
    memoryServers: new Set([SERVER_KEY]),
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
  for (const { title, toolName, input, proxied } of [
    {
      title: "keeps the tool that a call asks a server's own proxy for",
      toolName: PROXY,
      input: { tool: "get-it" },
      proxied: { serverKey: SERVER_KEY, spelling: "get-it" },
    },
    {
      title: "keeps nothing for a search through the server's own proxy",
      toolName: PROXY,
      input: { search: "get" },
      proxied: undefined,
    },
    {
      title: "keeps nothing for a call of the mcp proxy",
      toolName: "mcp",
      input: { tool: "get-it" },
      proxied: undefined,
    },
  ]) {
    test(`${title} (D-PO5-04)`, () => {
      // arrange
      const runtime = createHooksRuntime();

      // act
      recordProxiedCall(runtime, toolCall(toolName, input), memoryView());

      // assert
      assert.deepStrictEqual(runtime.proxiedCall("outer"), proxied);
    });
  }
});

describe("isJudgedNestedCall", () => {
  for (const { title, toolName, parent, judged } of [
    {
      title: "the nested call of the tool that the proxy was asked for",
      toolName: `${PROXY}__get_it`,
      parent: "outer",
      judged: true,
    },
    {
      title: "a nested call of another tool of the server",
      toolName: `${PROXY}__put_it`,
      parent: "outer",
      judged: false,
    },
    {
      title: "a nested call of a tool that is not the server's",
      toolName: "bash",
      parent: "outer",
      judged: false,
    },
    {
      title: "a nested call of a call that asked no proxy",
      toolName: `${PROXY}__get_it`,
      parent: "another",
      judged: false,
    },
    {
      title: "a direct call",
      toolName: `${PROXY}__get_it`,
      parent: undefined,
      judged: false,
    },
  ]) {
    test(`says of ${title} whether its hooks ran: ${judged} (D-PO5-04)`, () => {
      // arrange
      const runtime = createHooksRuntime();
      const hookToolView = memoryView();
      recordProxiedCall(runtime, toolCall(PROXY, { tool: "get-it" }), hookToolView);

      // act
      const hooksRan = isJudgedNestedCall(runtime, toolCall(toolName, {}, parent), hookToolView);

      // assert
      assert.strictEqual(hooksRan, judged);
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
});
