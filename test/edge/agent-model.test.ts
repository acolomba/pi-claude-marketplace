import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  createAgentModelNotice,
  registerAgentStarts,
} from "../../extensions/pi-claude-marketplace/edge/agent-model.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";

import type { AgentModelNotice } from "../../extensions/pi-claude-marketplace/edge/agent-model.ts";
import type {
  AgentModelFallback,
  AgentStarts,
} from "../../extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const FALLBACK: AgentModelFallback = {
  agent: "demo:reviewer",
  written: "gpt-5",
  reason: "unknown",
};

const RPC = { mode: "rpc" } as ExtensionContext;

/** One warning diagnostic as an RPC client receives it. */
function warningOf(header: string, line: string): Record<string, unknown> {
  return {
    schemaVersion: 1,
    kind: "diagnostic",
    origin: { kind: "hook" },
    severity: "warning",
    needsReload: false,
    header,
    lines: [line],
  };
}

const REVIEWER_HEADER = "The agent demo:reviewer runs on this session's model.";

/** A Pi API that keeps the entries of an RPC client. */
function entryPi(entries: unknown[]): ExtensionAPI {
  return {
    getAllTools: () => [],
    getCommands: () => [],
    appendEntry: (_type: string, payload: unknown) => {
      entries.push(payload);
    },
  } as unknown as ExtensionAPI;
}

describe("createAgentModelNotice", () => {
  for (const { fallback, line } of [
    { fallback: FALLBACK, line: 'pi has no model named "gpt-5".' },
    {
      fallback: { ...FALLBACK, written: "opus", reason: "no-key" as const },
      line: 'No provider with a key offers the model "opus".',
    },
    {
      fallback: { ...FALLBACK, written: "opus", reason: "scope" as const },
      line: 'The setting subagents.modelScope allows no model for "opus".',
    },
  ]) {
    test(`D-CPL4-05: the reason ${fallback.reason} shows its line`, () => {
      // arrange
      const entries: unknown[] = [];
      const notice = createAgentModelNotice(entryPi(entries));

      // act
      notice.warn(RPC, fallback);

      // assert
      assert.deepStrictEqual(entries, [warningOf(REVIEWER_HEADER, line)]);
    });
  }

  test("D-CPL4-05: the same agent and value warn once, and another value warns again", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, FALLBACK);
    notice.warn(RPC, FALLBACK);
    notice.warn(RPC, { ...FALLBACK, written: "gpt-6" });

    // assert
    assert.deepStrictEqual(entries, [
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-5".'),
      warningOf(REVIEWER_HEADER, 'pi has no model named "gpt-6".'),
    ]);
  });

  test("D-CPL4-05: after forget the same agent and value warn again", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));
    notice.warn(RPC, FALLBACK);

    // act
    notice.forget();
    notice.warn(RPC, FALLBACK);

    // assert
    assert.strictEqual(entries.length, 2);
  });

  test("D-CPL4-05: the warning shows a hidden character of an agent's name by its code point", () => {
    // arrange
    const entries: unknown[] = [];
    const notice = createAgentModelNotice(entryPi(entries));

    // act
    notice.warn(RPC, { ...FALLBACK, agent: "demo\u001b[31m" });

    // assert
    const [entry] = entries as { header: string }[];
    assert.doesNotMatch(entry?.header ?? "", /\p{Cc}/u);
    assert.match(entry?.header ?? "", /^The agent demo.*\[31m runs on this session's model\.$/);
  });

  test("NFR-2: a notice that cannot be shown leaves one debug line and does not throw", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const notice = createAgentModelNotice({
      ...entryPi([]),
      appendEntry: () => {
        throw new RangeError("stale");
      },
    });

    // act
    notice.warn(RPC, FALLBACK);

    // assert
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /agent model warning not shown/);
  });
});

type Handler = (event: unknown, ctx: ExtensionContext) => unknown;

/** Registers the handlers with `fallbacks` and gives them with what they did to the notice. */
function registered(fallbacks: AgentStarts["fallbacks"]): {
  readonly handlers: ReadonlyMap<string, Handler>;
  readonly calls: unknown[];
} {
  const handlers = new Map<string, Handler>();
  const calls: unknown[] = [];
  const pi = {
    on: (event: string, handler: Handler) => {
      handlers.set(event, handler);
    },
  } as unknown as ExtensionAPI;
  const notice: AgentModelNotice = {
    warn: (_ctx, fallback) => {
      calls.push(fallback);
    },
    forget: () => {
      calls.push("forget");
    },
  };
  registerAgentStarts(pi, { fallbacks }, notice);
  return { handlers, calls };
}

describe("registerAgentStarts", () => {
  test("D-CPL4-05: a call warns of each of its fallbacks and is not refused", async () => {
    // arrange
    const other = { ...FALLBACK, agent: "demo:runner" };
    const { handlers, calls } = registered(() => Promise.resolve([FALLBACK, other]));

    // act
    const answer = await handlers.get("tool_call")?.({ toolName: "subagent", input: {} }, RPC);

    // assert
    assert.strictEqual(answer, undefined);
    assert.deepStrictEqual(calls, [FALLBACK, other]);
  });

  test("D-CPL4-05: a new session forgets what was shown", async () => {
    // arrange
    const { handlers, calls } = registered(() => Promise.resolve([]));

    // act
    await handlers.get("session_start")?.({ type: "session_start" }, RPC);

    // assert
    assert.deepStrictEqual(calls, ["forget"]);
  });

  test("NFR-2: a read that fails leaves one debug line and lets the call run", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const { handlers, calls } = registered(() => Promise.reject(new SyntaxError("settings")));

    // act
    const answer = await handlers.get("tool_call")?.({ toolName: "subagent", input: {} }, RPC);

    // assert
    assert.strictEqual(answer, undefined);
    assert.deepStrictEqual(calls, []);
    assert.strictEqual(logged.length, 1);
    assert.match(logged[0] ?? "", /the models of a call's agents are not known: settings$/);
  });
});
