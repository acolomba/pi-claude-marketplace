import assert from "node:assert/strict";
import { test } from "node:test";

import { createEventBus } from "@earendil-works/pi-coding-agent";

import { watchChannels } from "../../extensions/pi-claude-marketplace/platform/channel-protocol.ts";

const EVENT = "pi-mcp-adapter:protocol:v1";
const METHOD = "notifications/claude/channel";

type Listener = (method: string, params: unknown) => void;

function adapter() {
  const events = createEventBus();
  const requests: unknown[] = [];
  const watched: Array<[string, string[]]> = [];
  const listeners = new Map<string, Listener>();
  const closed: string[] = [];
  const controller = new AbortController();
  events.on(EVENT, (request) => {
    requests.push({ ...(request as object) });
    Object.assign(request as object, {
      result: {
        connect(server: string) {
          if (server === "offline") {
            return Promise.reject(new Error("unavailable"));
          }

          return Promise.resolve({
            signal: controller.signal,
            watchNotifications(methods: string[], handler: Listener) {
              if (server === "no-watch") {
                throw new Error("no-watch");
              }

              watched.push([server, methods]);
              listeners.set(server, handler);
            },
            close() {
              closed.push(server);
            },
          });
        },
        dispose() {
          closed.push("registration");
        },
      },
    });
  });
  const messages: unknown[] = [];
  const receive = (...args: unknown[]): void => {
    messages.push(args);
  };

  return { events, requests, watched, listeners, closed, controller, messages, receive };
}

test("registers once and watches only distinct approved servers even if some fail", async () => {
  // arrange
  const pi = adapter();

  // act
  const stop = await watchChannels(pi, ["one", "one", "offline", "no-watch", "two"], pi.receive);
  pi.listeners.get("one")?.(METHOD, { content: "first" });
  stop("one");
  stop("one");
  pi.listeners.get("one")?.(METHOD, { content: "stale" });
  pi.listeners.get("two")?.(METHOD, { content: "second", meta: { id: "2" } });
  stop();
  stop();
  pi.listeners.get("one")?.(METHOD, { content: "late" });

  // assert
  assert.deepStrictEqual(pi.messages, [
    ["one", "first", {}],
    ["two", "second", { id: "2" }],
  ]);
  assert.deepStrictEqual(pi.requests, [
    {
      version: 1,
      definition: { namespace: "claude", requests: [], streams: [], notifications: [METHOD] },
    },
  ]);
  assert.deepStrictEqual(pi.watched, [
    ["one", [METHOD]],
    ["two", [METHOD]],
  ]);
  assert.deepStrictEqual(pi.closed, ["no-watch", "one", "registration"]);
});

test("rejects malformed events, other methods and messages from a disconnected session", async () => {
  // arrange
  const pi = adapter();
  const stop = await watchChannels(pi, ["chat"], pi.receive);
  const notify = pi.listeners.get("chat");
  assert.ok(notify);

  // act
  for (const params of [null, [], false, {}, { content: 1 }, { content: " \t\n" }]) {
    notify(METHOD, params);
  }

  notify("notifications/message", { content: "log" });
  pi.controller.abort();
  notify(METHOD, { content: "stale" });
  stop();

  // assert
  assert.deepStrictEqual(pi.messages, []);
});

test("removes terminal codes, reserved metadata names and non-string or invalid attributes", async () => {
  // arrange
  const pi = adapter();
  const stop = await watchChannels(pi, ["chat"], pi.receive);
  const meta = {
    chat_id: "a\0b",
    severity: "\x1b[31mred\x1b[0m",
    source: "spoofed",
    "bad-key": "invalid",
    amount: 99,
    constructor: "bad",
  };

  // act
  pi.listeners.get("chat")?.(METHOD, { content: "\x1b[31ma\nb\x1b[0m", meta });
  stop();

  // assert
  assert.deepStrictEqual(pi.messages, [["chat", "a\nb", { chat_id: "a b", severity: "red" }]]);
});

test("limits content and metadata without retaining partial Unicode characters", async () => {
  // arrange
  const pi = adapter();
  const stop = await watchChannels(pi, ["alerts"], pi.receive);
  const prefix = "x".repeat(65_535);
  const fields = Object.fromEntries(Array.from({ length: 31 }, (_, n) => [`id${n}`, "x"]));
  const meta = { ...fields, text: "z".repeat(1026), extra: "discard" };

  // act
  pi.listeners.get("alerts")?.(METHOD, { content: prefix + "🪲", meta });
  stop();

  // assert
  assert.deepStrictEqual(pi.messages, [["alerts", prefix, { ...fields, text: "z".repeat(1024) }]]);
});

test("requests no namespace when no channel was approved", async () => {
  // arrange
  const pi = adapter();

  // act
  const stop = await watchChannels(pi, [], pi.receive);
  stop();

  // assert
  assert.deepStrictEqual(pi.requests, []);
});

test("releases the namespace immediately when every server fails", async () => {
  // arrange
  const pi = adapter();

  // act
  const stop = await watchChannels(pi, ["offline", "no-watch"], pi.receive);
  const beforeStop = [...pi.closed];
  stop();

  // assert
  assert.deepStrictEqual(beforeStop, ["no-watch", "registration"]);
  assert.deepStrictEqual(pi.closed, beforeStop);
});

test("absence of the adapter leaves the session usable", async () => {
  // arrange
  const events = createEventBus();

  // act
  const stop = await watchChannels({ events }, ["chat"], () => assert.fail("unexpected event"));

  // assert
  assert.doesNotThrow(stop);
});

test("a failed registration does not prevent cleanup", async () => {
  // arrange
  const events = createEventBus();
  events.emit = () => {
    throw new Error("bus unavailable");
  };

  // act
  const stop = await watchChannels({ events }, ["chat"], () => assert.fail("unexpected event"));

  // assert
  assert.doesNotThrow(stop);
});

test("an incompatible adapter with a broken disposer does not break shutdown", async () => {
  // arrange
  const events = createEventBus();
  events.on(EVENT, (request) => {
    Object.assign(request as object, {
      result: {
        dispose() {
          throw new Error("adapter unavailable");
        },
      },
    });
  });

  // act
  const stop = await watchChannels({ events }, ["chat"], () => assert.fail("unexpected event"));

  // assert
  assert.doesNotThrow(stop);
});
