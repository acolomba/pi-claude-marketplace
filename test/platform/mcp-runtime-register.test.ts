import assert from "node:assert/strict";
import { test } from "node:test";

import { createEventBus } from "@earendil-works/pi-coding-agent";

import { registerRuntimeServer } from "../../extensions/pi-claude-marketplace/platform/mcp-runtime-register.ts";

import { captureDebugLog } from "./debug-log-capture.ts";

import type { PiEventBus } from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const CHANNEL = "pi-mcp-adapter:runtime-register:v1";
const NAME = "plugin_demo_srv_";
const DEFINITION = { command: "node", args: ["dummy-value-7"] };

// The adapter's side of the bus: it puts its answer on the request in the emit.
function createAnsweringBus(answer: unknown): PiEventBus {
  const bus = createEventBus();
  bus.on(CHANNEL, (request) => {
    (request as { result?: unknown }).result = answer;
  });
  return bus;
}

test("D-PO5-03: asks for exactly the version, the name, and the definition", () => {
  // arrange
  const bus = createEventBus();
  const requests: unknown[] = [];
  bus.on(CHANNEL, (request) => {
    requests.push({ ...(request as object) });
  });

  // act
  registerRuntimeServer(bus, NAME, DEFINITION);

  // assert
  assert.deepStrictEqual(requests, [{ version: 1, name: NAME, definition: DEFINITION }]);
});

test("ends the registration through the adapter's own object", async () => {
  // arrange
  const ended: string[] = [];
  const registration = {
    name: NAME,
    dispose(): Promise<void> {
      ended.push(this.name);
      return Promise.resolve();
    },
  };

  // act
  const answer = registerRuntimeServer(
    createAnsweringBus({ ok: true, registration }),
    NAME,
    DEFINITION,
  );

  // assert
  assert.ok(answer.kind === "registered");
  await answer.dispose();
  assert.deepStrictEqual(ended, [NAME]);
});

for (const { how, dispose } of [
  { how: "rejects", dispose: () => Promise.reject(new Error("node dummy-value-7")) },
  {
    how: "throws",
    dispose: () => {
      throw new Error("node dummy-value-7");
    },
  },
]) {
  test(`NFR-2: the end of a registration that ${how} in the adapter resolves and logs nothing`, async (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    const answer = registerRuntimeServer(
      createAnsweringBus({ ok: true, registration: { dispose } }),
      NAME,
      DEFINITION,
    );

    // assert
    assert.ok(answer.kind === "registered");
    await answer.dispose();
    assert.deepStrictEqual(logged, []);
  });
}

for (const { title, answer, kind } of [
  {
    title: "the text of a taken name",
    answer: { ok: false, error: new Error(`MCP server "${NAME}" is already registered`) },
    kind: "taken",
  },
  {
    title: "the text of another taken name",
    answer: { ok: false, error: new Error('MCP server "other" is already registered') },
    kind: "refused",
  },
  {
    title: "another error",
    answer: { ok: false, error: new Error("Unsupported MCP runtime registration version: 1") },
    kind: "refused",
  },
  { title: "a text for an answer", answer: "ok", kind: "refused" },
  { title: "a registration with no end", answer: { ok: true, registration: {} }, kind: "refused" },
  {
    title: "a registration whose end is no function",
    answer: { ok: true, registration: { dispose: "now" } },
    kind: "refused",
  },
  { title: "an error with no text", answer: { ok: false, error: {} }, kind: "refused" },
  {
    title: "a getter that throws",
    answer: {
      get ok(): boolean {
        throw new Error("dummy-value-7");
      },
      registration: { dispose: () => undefined },
    },
    kind: "refused",
  },
]) {
  test(`reads ${title} as ${kind}, and passes no text on`, (t) => {
    // arrange
    const logged = captureDebugLog(t);

    // act
    const outcome = registerRuntimeServer(createAnsweringBus(answer), NAME, DEFINITION);

    // assert
    assert.deepStrictEqual(outcome, { kind });
    assert.deepStrictEqual(logged, []);
  });
}

test("D-PO5-03: is unanswered when nothing listens", () => {
  // act
  const outcome = registerRuntimeServer(createEventBus(), NAME, DEFINITION);

  // assert
  assert.deepStrictEqual(outcome, { kind: "unanswered" });
});

test("NFR-2: is unanswered when the bus throws", () => {
  // arrange
  const bus: PiEventBus = {
    on: () => () => undefined,
    emit: () => {
      throw new Error("the listener failed");
    },
  };

  // act
  const outcome = registerRuntimeServer(bus, NAME, DEFINITION);

  // assert
  assert.deepStrictEqual(outcome, { kind: "unanswered" });
});
