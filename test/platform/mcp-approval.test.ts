import assert from "node:assert/strict";
import { test } from "node:test";

import { createEventBus } from "@earendil-works/pi-coding-agent";

import { onMcpToolReached } from "../../extensions/pi-claude-marketplace/platform/mcp-approval.ts";
import { callMcpTool } from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";

import { captureDebugLog } from "./debug-log-capture.ts";

import type { McpReachedCall } from "../../extensions/pi-claude-marketplace/platform/mcp-approval.ts";
import type { PiEventBus } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CHANNEL = "pi-mcp-adapter:tool-approval-request";
const TOOL_CALL_CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";

type Claim = (handler: () => unknown) => boolean;

function approvalRequest(): Readonly<Record<string, unknown>> {
  return {
    requestId: "request-1",
    serverName: "plugin_demo_srv_",
    originalToolName: "get-it",
    prefixedToolName: "mcp__plugin_demo_srv__get-it",
    args: { text: "hello" },
    origin: "proxy",
    supportsDenyReason: true,
  };
}

// The adapter's side of one request: the first claim made during the emit answers, and
// a request that nobody claims gives "unclaimed".
function askForApproval(
  bus: PiEventBus,
  request: Readonly<Record<string, unknown>> = approvalRequest(),
): Promise<unknown> {
  let answer: (() => unknown) | undefined;
  bus.emit(CHANNEL, {
    ...request,
    claim: (handler: () => unknown) => {
      if (answer !== undefined) {
        return false;
      }

      answer = handler;
      return true;
    },
  });
  return Promise.resolve(answer === undefined ? "unclaimed" : answer());
}

for (const { origin, isToolCall } of [
  { origin: "direct", isToolCall: true },
  { origin: "proxy", isToolCall: true },
  { origin: "resource", isToolCall: true },
  { origin: "script", isToolCall: false },
  { origin: "iframe", isToolCall: false },
]) {
  test(`gives the check the server, the tool, and the arguments of a call from "${origin}" (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    const calls: McpReachedCall[] = [];
    onMcpToolReached(bus, (call) => {
      calls.push(call);
      return undefined;
    });

    // act
    const decision = await askForApproval(bus, { ...approvalRequest(), origin });

    // assert
    assert.strictEqual(decision, "unclaimed");
    assert.deepStrictEqual(calls, [
      {
        requestId: "request-1",
        server: "plugin_demo_srv_",
        tool: "get-it",
        args: { text: "hello" },
        isToolCall,
      },
    ]);
  });
}

for (const { title, refusal, expected } of [
  { title: "lets a call go on", refusal: undefined, expected: "abstain" },
  {
    title: "refuses a call with its reason",
    refusal: { reason: "not here" },
    expected: { decision: "deny", reason: "not here" },
  },
  { title: "refuses a call without a reason", refusal: {}, expected: "deny" },
]) {
  test(`answers the adapter for a check that ${title} (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    onMcpToolReached(bus, () => () => Promise.resolve(refusal));

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.deepStrictEqual(decision, expected);
  });
}

for (const { title, checkFor } of [
  {
    title: "cannot start",
    checkFor: () => {
      throw new Error("no context");
    },
  },
  { title: "fails", checkFor: () => () => Promise.reject(new Error("no context")) },
]) {
  test(`refuses a call whose check ${title} (D-PO5-04)`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const bus = createEventBus();
    onMcpToolReached(bus, checkFor);

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.deepStrictEqual(decision, {
      decision: "deny",
      reason: "The hooks for this call could not be checked.",
    });
    assert.deepStrictEqual(logged, ["[mcp] mcp-approval: a check failed: no context"]);
  });
}

for (const { title, refusal, expected } of [
  {
    title: "asks the next extension about a call that the check lets go on",
    refusal: undefined,
    expected: "allow_once",
  },
  {
    title: "does not ask the next extension about a call that the check refuses",
    refusal: {},
    expected: "deny",
  },
]) {
  test(`${title} (D-PO5-04)`, async () => {
    // arrange
    const bus = createEventBus();
    const claims: boolean[] = [];
    onMcpToolReached(bus, () => () => Promise.resolve(refusal));
    for (const decision of ["allow_once", "deny"]) {
      bus.on(CHANNEL, (request) => {
        claims.push((request as { readonly claim: Claim }).claim(() => decision));
      });
    }

    // act
    const decision = await askForApproval(bus);

    // assert
    assert.strictEqual(decision, expected);
    assert.deepStrictEqual(claims, [true, false]);
  });
}

test("takes no claim once the check has started (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  let claimLate: Claim | undefined;
  let isTaken: boolean | undefined;
  onMcpToolReached(bus, () => () => {
    isTaken = claimLate?.(() => "deny");
    return Promise.resolve(undefined);
  });
  bus.on(CHANNEL, (request) => {
    claimLate = (handler) => (request as { readonly claim: Claim }).claim(handler);
  });

  // act
  const decision = await askForApproval(bus);

  // assert
  assert.deepStrictEqual([decision, isTaken], ["abstain", false]);
});

test("leaves a call to the extension that claimed it first (D-PO5-04)", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const bus = createEventBus();
  bus.on(CHANNEL, (request) => {
    (request as { readonly claim: Claim }).claim(() => "allow_once");
  });
  onMcpToolReached(bus, () => () => Promise.resolve({ reason: "not here" }));

  // act
  const decision = await askForApproval(bus);

  // assert
  assert.strictEqual(decision, "allow_once");
  assert.deepStrictEqual(logged, [
    "[mcp] mcp-approval: another extension judges a call to plugin_demo_srv_",
  ]);
});

test("checks no call of this extension itself (D-PO5-04)", async () => {
  // arrange
  const bus = createEventBus();
  onMcpToolReached(bus, () => () => Promise.resolve({ reason: "not here" }));
  bus.on(TOOL_CALL_CHANNEL, (request) => {
    (request as { result?: unknown }).result = Promise.resolve()
      .then(() => askForApproval(bus))
      .then((decision) => ({
        ok: true,
        result: { content: [{ type: "text", text: decision }] },
      }));
  });

  // act
  const outcome = await callMcpTool(bus, { server: "plugin_demo_srv_", tool: "get-it", args: {} });

  // assert
  assert.deepStrictEqual(outcome, {
    kind: "result",
    content: [{ type: "text", text: "unclaimed" }],
  });
});

for (const { title, request } of [
  { title: "nothing", request: undefined },
  {
    title: "no server",
    request: { ...approvalRequest(), serverName: undefined, claim: () => true },
  },
  { title: "no claim", request: approvalRequest() },
]) {
  test(`checks nothing for a request that holds ${title} (D-PO5-04)`, () => {
    // arrange
    const bus = createEventBus();
    const calls: McpReachedCall[] = [];
    onMcpToolReached(bus, (call) => {
      calls.push(call);
      return undefined;
    });

    // act
    bus.emit(CHANNEL, request);

    // assert
    assert.deepStrictEqual(calls, []);
  });
}
