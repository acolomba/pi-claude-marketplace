import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { createEventBus } from "@earendil-works/pi-coding-agent";

import {
  callMcpTool,
  isOwnMcpCall,
} from "../../extensions/pi-claude-marketplace/platform/mcp-tool-call.ts";

import { captureDebugLog } from "./debug-log-capture.ts";

import type { PiEventBus } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CHANNEL = "pi-mcp-adapter:runtime-tool-call:v1";
const REQUEST = { server: "plugin_demo_guard", tool: "echo", args: { text: "hello" } };

// The adapter's side of the bus: it puts its answer on the request in the emit.
function createAnsweringBus(answer: () => unknown): PiEventBus {
  const bus = createEventBus();
  bus.on(CHANNEL, (request) => {
    (request as { result?: unknown }).result = answer();
  });
  return bus;
}

test("D-RG14-01: asks for exactly the version, the tool, the arguments and the server", async () => {
  // arrange
  const bus = createEventBus();
  const requests: unknown[] = [];
  bus.on(CHANNEL, (request) => {
    requests.push({ ...(request as object) });
  });

  // act
  await callMcpTool(bus, REQUEST);

  // assert
  assert.deepStrictEqual(requests, [
    { version: 1, tool: "echo", args: { text: "hello" }, server: "plugin_demo_guard" },
  ]);
});

for (const { name, reply } of [
  {
    name: "content and details",
    reply: { content: [{ type: "text", text: "hello" }], details: { server: "guard" } },
  },
  { name: "content of another kind", reply: { content: [{ type: "image" }] } },
  { name: "no content", reply: { content: [] } },
  { name: "a kind of its own", reply: { content: [], kind: "unanswered" } },
]) {
  test(`gives back an answer with ${name}`, async () => {
    // arrange
    const bus = createAnsweringBus(() => Promise.resolve({ ok: true, result: reply }));

    // act
    const outcome = await callMcpTool(bus, REQUEST);

    // assert
    assert.deepStrictEqual(outcome, { ...reply, kind: "result" });
  });
}

for (const { message, cause, code } of [
  { message: "MCP tool call failed: tool_error", cause: "tool-error", code: "tool_error" },
  {
    message: "MCP tool call failed: server_not_found",
    cause: "not-connected",
    code: "server_not_found",
  },
  {
    message: "MCP tool call failed: server_disabled",
    cause: "not-connected",
    code: "server_disabled",
  },
  {
    message: "MCP tool call failed: server_backoff",
    cause: "not-connected",
    code: "server_backoff",
  },
  {
    message: "MCP tool call failed: connect_failed",
    cause: "not-connected",
    code: "connect_failed",
  },
  { message: "MCP tool call failed: auth_required", cause: "not-connected", code: "auth_required" },
  { message: "MCP tool call failed: call_failed", cause: "call-failed", code: "call_failed" },
  {
    message: "MCP runtime tool calls require an active Pi session",
    cause: "not-connected",
    code: "no_session",
  },
  {
    message: "MCP initialization is still in progress after 30000ms",
    cause: "not-connected",
    code: "still_starting",
  },
  { message: "MCP is not initialized", cause: "not-connected", code: "not_initialized" },
  { message: "secret-token was refused", cause: "call-failed", code: "unrecognized_error" },
  {
    message: "MCP tool call failed: tool_error secret-token",
    cause: "call-failed",
    code: "unrecognized_error",
  },
]) {
  test(`reads the adapter's error "${message}" as ${cause} with the code ${code}`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const bus = createAnsweringBus(() => Promise.resolve({ ok: false, error: new Error(message) }));

    // act
    const outcome = await callMcpTool(bus, REQUEST);

    // assert
    assert.deepStrictEqual(outcome, { kind: "failed", cause, code });
    assert.deepStrictEqual(logged, []);
  });
}

for (const { name, answer } of [
  { name: "nothing", answer: undefined },
  { name: "null", answer: null },
  { name: "a text", answer: "hello" },
  { name: "no result", answer: { ok: true } },
  { name: "content that is no list", answer: { ok: true, result: { content: "hello" } } },
  { name: "a part with no type", answer: { ok: true, result: { content: [{ text: "hello" }] } } },
  {
    name: "a part whose text is a number",
    answer: { ok: true, result: { content: [{ type: "text", text: 1 }] } },
  },
  { name: "an error that is a text", answer: { ok: false, error: "secret-token" } },
  {
    name: "a member that throws",
    answer: {
      get ok(): boolean {
        throw new Error("secret-token");
      },
      result: { content: [] },
    },
  },
]) {
  test(`reads an answer with ${name} as a failed call`, async () => {
    // arrange
    const bus = createAnsweringBus(() => Promise.resolve(answer));

    // act
    const outcome = await callMcpTool(bus, REQUEST);

    // assert
    assert.deepStrictEqual(outcome, { kind: "failed", cause: "call-failed", code: "bad_answer" });
  });
}

test("reads a rejected answer as a failed call without its text", async () => {
  // arrange
  const bus = createAnsweringBus(() => Promise.reject(new Error("secret-token")));

  // act
  const outcome = await callMcpTool(bus, REQUEST);

  // assert
  assert.deepStrictEqual(outcome, { kind: "failed", cause: "call-failed", code: "rejected" });
});

for (const { name, bus } of [
  { name: "no listener", bus: createEventBus() },
  { name: "a listener that sets nothing", bus: createAnsweringBus(() => undefined) },
  { name: "a listener that sets null", bus: createAnsweringBus(() => null) },
  { name: "a listener that sets a text", bus: createAnsweringBus(() => "hello") },
  { name: "a listener that sets no promise", bus: createAnsweringBus(() => ({ ok: true })) },
  {
    name: "a member then that is no function",
    bus: createAnsweringBus(() => ({ then: "later" })),
  },
  {
    name: "an emit that throws",
    bus: {
      on: () => () => undefined,
      emit: () => {
        throw new Error("the bus is closed");
      },
    },
  },
]) {
  test(`D-RG14-01: a bus with ${name} leaves the call unanswered`, async () => {
    // act
    const outcome = await callMcpTool(bus, REQUEST);

    // assert
    assert.deepStrictEqual(outcome, { kind: "unanswered" });
  });
}

test("D-PO5-04: the code that serves a call knows it as a call of this extension, and other code does not", async () => {
  // arrange
  const seen: boolean[] = [];
  const bus = createAnsweringBus(async () => {
    seen.push(isOwnMcpCall("script"));
    await Promise.resolve();
    seen.push(isOwnMcpCall("script"));
    return { ok: true, result: { content: [] } };
  });

  // act
  await callMcpTool(bus, REQUEST);

  // assert
  assert.deepStrictEqual([seen, isOwnMcpCall("script")], [[true, true], false]);
});

for (const origin of ["direct", "proxy", "resource", "iframe"]) {
  test(`D-PO5-04: a call from "${origin}" beside a call of this extension is not its own`, async () => {
    // arrange
    const seen: boolean[] = [];
    const bus = createAnsweringBus(() => {
      seen.push(isOwnMcpCall(origin));
      return Promise.resolve({ ok: true, result: { content: [] } });
    });

    // act
    await callMcpTool(bus, REQUEST);

    // assert
    assert.deepStrictEqual(seen, [false]);
  });
}

for (const { title, answer } of [
  { title: "answered", answer: () => Promise.resolve({ ok: true, result: { content: [] } }) },
  { title: "rejected", answer: () => Promise.reject(new Error("the server is gone")) },
  { title: "left unanswered", answer: () => undefined },
]) {
  test(`D-PO5-04: work that goes on after a call that was ${title} is no call of this extension`, async () => {
    // arrange
    let later: Promise<boolean> | undefined;
    const bus = createAnsweringBus(() => {
      later = setImmediate().then(() => isOwnMcpCall("script"));
      return answer();
    });

    // act
    await callMcpTool(bus, REQUEST);
    const isOwn = await later;

    // assert
    assert.strictEqual(isOwn, false);
  });
}
