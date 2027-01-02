import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";

import { dispatchPromptHook } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import {
  PLUGIN_HOOK_ORIGIN,
  type RoutingEntry,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import {
  agentEndCacheHandler,
  beforeSettleHandlerFor,
  inputResetHandlerFor,
  prepareChildStops,
  resetSettleState,
  runStopFailureEvent,
  settleHandlerFor,
  showStopNotices,
  type StopLane,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/settle.ts";
import {
  parseMatcher,
  parseNameMatcher,
} from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { openNotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { piModel } from "../../platform/pi-model-seed.ts";

import { createPromptRegistry } from "./prompt-registry.ts";

import type { HookExecutor } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type {
  ChildMarks,
  HooksHost,
  HooksRuntime,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { StopReason } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type {
  AgentBeforeSettleEvent,
  AgentBeforeSettleEventResult,
  AgentEndEvent,
  AgentSettledEvent,
  AssistantMessage,
  ExtensionAPI,
  ExtensionContext,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const settledEvent = { type: "agent_settled" } as unknown as AgentSettledEvent;
// An entry another extension proposed at the same boundary, which the Stop
// continuation keeps ahead of its own (D-PG5-05).
const proposedEntry = { type: "custom", customType: "other-extension", data: { kept: true } };
const boundaryEvent = {
  type: "agent_before_settle",
  entries: [proposedEntry],
  continue: false,
  outcome: "completed",
} as unknown as AgentBeforeSettleEvent;
const emptyContext = { mode: "print" } as unknown as ExtensionContext;
const STOP_LANE: StopLane = { event: "Stop" };

// The SubagentStop lane of a child of the agent `demo:runner` (HEVT-06).
const CHILD_LANE: StopLane = {
  event: "SubagentStop",
  agentId: "child-session",
  agentType: "demo:runner",
  agentTranscriptPath: "/sessions/child-session.jsonl",
};

interface SendCall {
  readonly message: Record<string, unknown>;
  readonly options: Record<string, unknown> | undefined;
}

interface NotifyCall {
  readonly text: string;
  readonly severity: "info" | "warning" | "error" | undefined;
}

function makePi(sendError?: Error): { pi: ExtensionAPI; sent: SendCall[] } {
  const sent: SendCall[] = [];
  const pi = {
    getAllTools: () => [],
    getCommands: () => [],
    sendMessage: (message: unknown, options?: unknown): void => {
      if (sendError !== undefined) {
        throw sendError;
      }

      sent.push({
        message: message as Record<string, unknown>,
        options: options as Record<string, unknown> | undefined,
      });
    },
    isIdle: (): boolean => true,
  };
  return { pi: pi as unknown as ExtensionAPI, sent };
}

function makeContext(): { ctx: ExtensionContext; notified: NotifyCall[] } {
  const notified: NotifyCall[] = [];
  const ctx = {
    mode: "tui",
    ui: {
      notify: (text: string, severity?: "info" | "warning" | "error"): void => {
        notified.push({ text, severity });
      },
    },
  } as unknown as ExtensionContext;
  return { ctx, notified };
}

function stopEntry(pluginId: string, asyncRewake = false): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId,
    resolvedSource: asAbsolutePluginRoot("/test/plugin-root"),
    claudeEvent: "Stop",
    matcher: parseMatcher(""),
    rawMatcher: "",
    handlerDecl: {
      type: "command",
      command: `echo ${pluginId}`,
      ...(asyncRewake ? { asyncRewake: true } : {}),
    },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
  };
}

function failureEntry(pluginId: string, rawMatcher = ""): RoutingEntry {
  return {
    ...stopEntry(pluginId),
    claudeEvent: "StopFailure",
    matcher: parseMatcher(rawMatcher),
    rawMatcher,
  };
}

function agentEnd(stopReason: StopReason): AgentEndEvent {
  return {
    type: "agent_end",
    messages: [
      { role: "user", content: "hello", timestamp: 0 },
      {
        role: "assistant",
        content: [{ type: "text", text: "done" }],
        stopReason,
        timestamp: 1,
      },
    ],
  } as unknown as AgentEndEvent;
}

function failureEnd(
  stopReason: Extract<StopReason, "error" | "length">,
  errorMessage?: string,
): AgentEndEvent {
  return {
    type: "agent_end",
    messages: [
      { role: "user", content: "hello", timestamp: 0 },
      {
        role: "assistant",
        content: [{ type: "text", text: "" }],
        stopReason,
        ...(errorMessage === undefined ? {} : { errorMessage }),
        timestamp: 1,
      },
    ],
  } as unknown as AgentEndEvent;
}

/** The content of a Stop continuation: one `Stop hook feedback:` part per text (D-CF5-25). */
function feedbackContent(...texts: readonly string[]): unknown[] {
  return texts.map((text) => ({ type: "text", text: `Stop hook feedback:\n${text}` }));
}

/**
 * The boundary result of a Stop continuation: the proposed entries, then one
 * hidden feedback entry, with `continue: true` (D-PG5-01).
 */
function continuation(pluginId: string, ...texts: readonly string[]): unknown {
  return {
    entries: [
      proposedEntry,
      {
        type: "custom_message",
        customType: "claude-hook-stop-block",
        content: feedbackContent(...texts),
        display: false,
        details: { pluginId },
      },
    ],
    continue: true,
  };
}

/** Runs the boundary handler of `lane` after an `agent_end` that ended with `stop`. */
async function runStop(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  executor: HookExecutor,
  lane: StopLane = STOP_LANE,
): Promise<AgentBeforeSettleEventResult | undefined> {
  const generation = runtime.currentGeneration();
  agentEndCacheHandler(runtime, generation)(agentEnd("stop"));
  return beforeSettleHandlerFor(runtime, generation, pi, executor)(boundaryEvent, ctx, lane);
}

/** Runs `count` boundaries of `lane` in a row and returns what each resolved to. */
async function runStops(
  count: number,
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  executor: HookExecutor,
  lane: StopLane = STOP_LANE,
): Promise<unknown[]> {
  const results: unknown[] = [];
  for (let index = 0; index < count; index += 1) {
    results.push(await runStop(runtime, pi, ctx, executor, lane));
  }

  return results;
}

for (const scenario of [
  { name: "json", mode: "json", failure: "none", emits: true },
  { name: "rpc", mode: "rpc", failure: "none", emits: true },
  { name: "append refusal", mode: "json", failure: "append", emits: true },
  { name: "stale sink", mode: "rpc", failure: "sink", emits: false },
  { name: "stale emission mode", mode: "json", failure: "mode", emits: false },
]) {
  test(`retains the shared Stop cap after ${scenario.name}`, async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    const capture = createJsonCapture();
    const host = makePi();
    const inventory = t.mock.fn(() => []);
    let sinkReads = 0;
    const pi = {
      ...host.pi,
      getAllTools: inventory,
      get appendEntry(): ExtensionAPI["appendEntry"] {
        sinkReads += 1;
        if (scenario.failure === "sink") {
          throw new Error("stale host");
        }

        return (customType, payload) => {
          capture.entrySink.appendEntry(customType, payload);
          if (scenario.failure === "append") {
            throw new Error("entry unavailable before bind");
          }
        };
      },
    };
    let modeReads = 0;
    const ctx = {
      get mode(): string {
        modeReads += 1;
        if (scenario.failure === "mode" && modeReads === 15) {
          throw new Error("stale emission context");
        }

        return scenario.mode;
      },
      get ui() {
        return capture.ui;
      },
    } as unknown as ExtensionContext;
    const flags: boolean[] = [];
    const executor: HookExecutor = (_entry, event) => {
      flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
      return Promise.resolve(
        flags.length % 2 === 0
          ? { kind: "mutate", additionalContext: "more context" }
          : { kind: "block", reason: "continue" },
      );
    };

    runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);

    // act
    const results = await runStops(9, runtime, pi, ctx, executor);
    await settleHandlerFor(runtime, runtime.currentGeneration(), pi, executor)(settledEvent, ctx);

    // assert
    assert.deepStrictEqual(results, [
      ...[
        "continue",
        "more context",
        "continue",
        "more context",
        "continue",
        "more context",
        "continue",
        "more context",
      ].map((text) => continuation("alpha", text)),
      undefined,
    ]);
    assert.deepStrictEqual(host.sent, []);
    assert.strictEqual(runtime.isStopHookActive(), true);
    assert.deepStrictEqual(runtime.recordStopReentry(), { reenter: false, notifyCap: false });
    assert.deepStrictEqual(capture.entries, [
      ...Array.from({ length: scenario.failure === "sink" ? 0 : 5 }, () =>
        hookNoticeEntry("Stop hook reported a problem\ncontinue"),
      ),
      ...(scenario.emits
        ? [
            {
              customType: "claude-plugin",
              payload: {
                schemaVersion: 1,
                origin: { kind: "hook" },
                kind: "stop-override-cap",
                severity: "warning",
                needsReload: false,
                pluginId: "alpha",
                cap: 8,
              },
            },
          ]
        : []),
    ]);
    assert.deepStrictEqual(flags, [false, true, true, true, true, true, true, true, true]);
    assert.strictEqual(modeReads, 16);
    assert.strictEqual(sinkReads, scenario.failure === "mode" ? 5 : 6);
    assert.strictEqual(inventory.mock.callCount(), 27);
    capture.assertValid();
  });
}

for (const scenario of [
  { name: "unsupported initial mode", stale: false },
  { name: "stale initial mode", stale: true },
]) {
  test(`suppresses fresh Stop work for ${scenario.name}`, async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
    const capture = createJsonCapture();
    const host = makePi();
    const inventory = t.mock.fn(() => []);
    const pi = { ...host.pi, getAllTools: inventory, appendEntry: capture.entrySink.appendEntry };
    const ctx = {
      get mode(): string {
        if (scenario.stale) {
          throw new Error("stale mode");
        }

        return "unknown";
      },
      get ui() {
        return capture.ui;
      },
    } as unknown as ExtensionContext;
    const executor = t.mock.fn<HookExecutor>(() =>
      Promise.resolve({ kind: "block", reason: "continue" }),
    );

    // act
    const stopResult = await runStop(runtime, pi, ctx, executor);
    agentEndCacheHandler(runtime, runtime.currentGeneration())(failureEnd("error", "failure"));
    await settleHandlerFor(runtime, runtime.currentGeneration(), pi, executor)(settledEvent, ctx);

    // assert
    assert.strictEqual(stopResult, undefined);
    assert.strictEqual(runtime.isStopHookActive(), false);
    assert.deepStrictEqual(host.sent, []);
    assert.deepStrictEqual(capture.entries, []);
    assert.strictEqual(executor.mock.callCount(), 0);
    assert.strictEqual(inventory.mock.callCount(), 0);
    capture.assertValid();
  });
}

for (const stopReason of [
  "stop",
  "error",
  "length",
  "pending",
  "aborted",
  "toolUse",
  "deferred",
] as const) {
  for (const { failure, readMode } of [
    { failure: "unknown mode", readMode: (): string => "unknown" },
    {
      failure: "throwing mode getter",
      readMode: (): string => {
        throw new Error("stale mode");
      },
    },
  ]) {
    test(`preserves the ${stopReason} assistant cache on ${failure}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      const { pi, sent } = makePi();
      const ending = agentEnd(stopReason);
      const assistant = ending.messages[1];
      assert.ok(assistant?.role === "assistant");
      runtime.recordLastAssistant(assistant);
      const context = new Proxy(emptyContext, {
        get(target, property, receiver): unknown {
          if (property === "mode") {
            return readMode();
          }

          return Reflect.get(target, property, receiver);
        },
      });
      const handler = settleHandlerFor(runtime, runtime.currentGeneration(), pi);

      // act
      await handler(settledEvent, context);

      // assert
      assert.strictEqual(runtime.takeLastAssistant(), assistant);
      assert.deepStrictEqual(sent, []);
    });
  }
}

for (const { failure, readMode } of [
  { failure: "unknown mode", readMode: (): string => "unknown" },
  {
    failure: "throwing mode getter",
    readMode: (): string => {
      throw new Error("stale mode");
    },
  },
]) {
  test(`the boundary keeps a stop ending cached and runs no hook on ${failure}`, async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
    const { pi, sent } = makePi();
    const ending = agentEnd("stop");
    const assistant = ending.messages[1];
    assert.ok(assistant?.role === "assistant");
    runtime.recordLastAssistant(assistant);
    const context = new Proxy(emptyContext, {
      get(target, property, receiver): unknown {
        if (property === "mode") {
          return readMode();
        }

        return Reflect.get(target, property, receiver);
      },
    });
    const executor = t.mock.fn<HookExecutor>(() =>
      Promise.resolve({ kind: "block", reason: "continue" }),
    );
    const handler = beforeSettleHandlerFor(runtime, runtime.currentGeneration(), pi, executor);

    // act
    const boundaryResult = await handler(boundaryEvent, context, STOP_LANE);

    // assert
    assert.strictEqual(boundaryResult, undefined);
    assert.strictEqual(runtime.takeLastAssistant(), assistant);
    assert.strictEqual(executor.mock.callCount(), 0);
    assert.deepStrictEqual(sent, []);
  });
}

for (const stopReason of ["length", "error"] as const) {
  test(`the boundary leaves a ${stopReason} ending cached for StopFailure and runs no Stop hook (D-PG5-03)`, async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
    const { pi, sent } = makePi();
    const ending = failureEnd(stopReason);
    const assistant = ending.messages[1];
    assert.ok(assistant?.role === "assistant");
    const executor = t.mock.fn<HookExecutor>(() =>
      Promise.resolve({ kind: "block", reason: "continue" }),
    );
    const generation = runtime.currentGeneration();
    agentEndCacheHandler(runtime, generation)(ending);

    // act
    const boundaryResult = await beforeSettleHandlerFor(
      runtime,
      generation,
      pi,
      executor,
    )(boundaryEvent, emptyContext, STOP_LANE);

    // assert
    assert.strictEqual(boundaryResult, undefined);
    assert.strictEqual(executor.mock.callCount(), 0);
    assert.strictEqual(runtime.takeLastAssistant(), assistant);
    assert.deepStrictEqual(sent, []);
  });
}

test("uses only the supplied runtime for Stop continuation", async () => {
  // arrange
  const owningRuntime = createHooksRuntime();
  const peerRuntime = createHooksRuntime();
  const generation = owningRuntime.advanceGeneration();
  peerRuntime.advanceGeneration();
  owningRuntime.setRoutingBucket("Stop", [stopEntry("owner")]);
  peerRuntime.setRoutingBucket("Stop", [stopEntry("peer")]);
  const ownerMessage = agentEnd("stop").messages[1] as AssistantMessage;
  const peerMessage = agentEnd("stop").messages[1] as AssistantMessage;
  owningRuntime.recordLastAssistant(ownerMessage);
  peerRuntime.recordLastAssistant(peerMessage);
  const events: unknown[] = [];
  const executor: HookExecutor = (entry, event): Promise<HookExecResult> => {
    events.push({ pluginId: entry.pluginId, event });
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  const { pi, sent } = makePi();

  // act
  const handler = beforeSettleHandlerFor(owningRuntime, generation, pi, executor);
  const boundaryResult = await handler(boundaryEvent, emptyContext, STOP_LANE);

  // assert
  assert.deepStrictEqual(boundaryResult, continuation("owner", "continue"));
  assert.deepStrictEqual(sent, []);
  assert.strictEqual(peerRuntime.takeLastAssistant(), peerMessage);
  assert.deepStrictEqual(events, [
    {
      pluginId: "owner",
      event: { last_assistant_message: "done", stop_hook_active: false },
    },
  ]);
});

test("cache miss, one-shot hit, and stale epoch are visible at public boundaries", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const events: unknown[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    events.push(event);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  const boundary = (generation: number): Promise<AgentBeforeSettleEventResult | undefined> =>
    beforeSettleHandlerFor(
      runtime,
      generation,
      pi,
      executor,
    )(boundaryEvent, emptyContext, STOP_LANE);
  const results: unknown[] = [];
  results.push(await boundary(epoch));
  agentEndCacheHandler(runtime, epoch)(agentEnd("stop"));
  results.push(await boundary(epoch));
  results.push(await boundary(epoch));
  agentEndCacheHandler(runtime, epoch)(agentEnd("stop"));
  results.push(await boundary(epoch));
  const staleEpoch = runtime.currentGeneration();
  runtime.advanceGeneration();
  agentEndCacheHandler(runtime, staleEpoch)(agentEnd("stop"));
  results.push(await boundary(staleEpoch));
  results.push(await boundary(runtime.currentGeneration()));

  // assert
  assert.deepStrictEqual(events, [
    { last_assistant_message: "done", stop_hook_active: false },
    { last_assistant_message: "done", stop_hook_active: true },
  ]);
  assert.deepStrictEqual(results, [
    undefined,
    continuation("alpha", "continue"),
    undefined,
    continuation("alpha", "continue"),
    undefined,
    undefined,
  ]);
  assert.deepStrictEqual(sent, []);
});

test("an agent end drops the mark of every tool call (D-PG6-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.recordToolCallPrepared("a", undefined, 100);
  runtime.recordToolCallPrepared("b", undefined, 110);

  // act
  agentEndCacheHandler(runtime, runtime.currentGeneration())(agentEnd("stop"));

  // assert
  assert.deepStrictEqual(
    [runtime.takeToolDuration("a", 200), runtime.takeToolDuration("b", 200)],
    [undefined, undefined],
  );
});

test("a stale agent end keeps the tool call marks (D-PG6-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const stale = runtime.currentGeneration();
  runtime.advanceGeneration();
  runtime.recordToolCallPrepared("a", undefined, 100);

  // act
  agentEndCacheHandler(runtime, stale)(agentEnd("stop"));

  // assert
  assert.strictEqual(runtime.takeToolDuration("a", 200), 100);
});

test("the last agent ending wins before the boundary", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const events: unknown[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    events.push(event);
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi } = makePi();
  const epoch = runtime.currentGeneration();
  const cache = agentEndCacheHandler(runtime, epoch);

  // act
  cache(agentEnd("aborted"));
  cache(agentEnd("stop"));
  const boundaryResult = await beforeSettleHandlerFor(
    runtime,
    epoch,
    pi,
    executor,
  )(boundaryEvent, emptyContext, STOP_LANE);

  // assert
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(events, [{ last_assistant_message: "done", stop_hook_active: false }]);
});

test("an ending without an assistant has no public effect", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const ending = {
    type: "agent_end",
    messages: [
      { role: "user", content: "hello", timestamp: 0 },
      { role: "toolResult", content: [{ type: "text", text: "output" }], timestamp: 1 },
    ],
  } as unknown as AgentEndEvent;
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(ending);
  const boundaryResult = await beforeSettleHandlerFor(
    runtime,
    epoch,
    pi,
    executor,
  )(boundaryEvent, emptyContext, STOP_LANE);

  // assert
  assert.deepStrictEqual(fired, []);
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
});

test("trailing non-assistant messages do not replace the assistant", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const events: unknown[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    events.push(event);
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const ending = {
    type: "agent_end",
    messages: [
      {
        role: "assistant",
        content: [{ type: "text", text: "answer" }],
        stopReason: "stop",
        timestamp: 1,
      },
      { role: "toolResult", content: [{ type: "text", text: "output" }], timestamp: 2 },
    ],
  } as unknown as AgentEndEvent;
  const { pi } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(ending);
  await beforeSettleHandlerFor(
    runtime,
    epoch,
    pi,
    executor,
  )(boundaryEvent, emptyContext, STOP_LANE);

  // assert
  assert.deepStrictEqual(events, [{ last_assistant_message: "answer", stop_hook_active: false }]);
});

test("assistant text joins in order and excludes non-text content", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const events: unknown[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    events.push(event);
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const ending = {
    type: "agent_end",
    messages: [
      {
        role: "assistant",
        content: [
          { type: "text", text: "first" },
          { type: "thinking", thinking: "private" },
          { type: "text", text: " second" },
        ],
        stopReason: "stop",
        timestamp: 1,
      },
    ],
  } as unknown as AgentEndEvent;
  const { pi } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(ending);
  await beforeSettleHandlerFor(
    runtime,
    epoch,
    pi,
    executor,
  )(boundaryEvent, emptyContext, STOP_LANE);

  // assert
  assert.deepStrictEqual(events, [
    { last_assistant_message: "first second", stop_hook_active: false },
  ]);
});

for (const stopReason of ["pending", "aborted", "toolUse", "deferred"] as const) {
  test(`${stopReason} endings dispatch no Stop or StopFailure bucket`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const fired: string[] = [];
    const executor: HookExecutor = (entry): Promise<HookExecResult> => {
      fired.push(entry.pluginId);
      return Promise.resolve({ kind: "block", reason: "continue" });
    };

    runtime.setRoutingBucket("Stop", [stopEntry("stop")]);
    runtime.setRoutingBucket("StopFailure", [failureEntry("failure")]);
    const { pi, sent } = makePi();
    const epoch = runtime.currentGeneration();

    // act
    agentEndCacheHandler(runtime, epoch)(agentEnd(stopReason));
    const boundaryResult = await beforeSettleHandlerFor(
      runtime,
      epoch,
      pi,
      executor,
    )(boundaryEvent, emptyContext, STOP_LANE);
    await settleHandlerFor(runtime, epoch, pi, executor)(settledEvent, emptyContext);

    // assert
    assert.strictEqual(boundaryResult, undefined);
    assert.deepStrictEqual(fired, []);
    assert.deepStrictEqual(sent, []);
  });
}

test("an unknown ending is dropped without throwing", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();
  agentEndCacheHandler(runtime, epoch)(agentEnd("future" as never));

  // act
  const settling = settleHandlerFor(runtime, epoch, pi, executor)(settledEvent, emptyContext);

  // assert
  await assert.doesNotReject(settling);
  assert.deepStrictEqual(fired, []);
  assert.deepStrictEqual(sent, []);
});

test("an empty Stop bucket has no public effect", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", []);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(fired, []);
  assert.deepStrictEqual(sent, []);
});

// Runs `runtime`'s handler for each step of a turn ending in order, and
// returns which hooks fired and what each boundary resolved to.
async function driveEnding(
  steps: readonly ("boundary" | "settle")[],
  ending: AgentEndEvent | undefined,
): Promise<{ readonly fired: string[]; readonly boundaries: unknown[] }> {
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("Stop", [stopEntry("stop")]);
  runtime.setRoutingBucket("StopFailure", [failureEntry("failure")]);
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  const { pi } = makePi();
  const epoch = runtime.currentGeneration();
  if (ending !== undefined) {
    agentEndCacheHandler(runtime, epoch)(ending);
  }

  const boundaries: unknown[] = [];
  for (const step of steps) {
    if (step === "boundary") {
      boundaries.push(
        await beforeSettleHandlerFor(
          runtime,
          epoch,
          pi,
          executor,
        )(boundaryEvent, emptyContext, STOP_LANE),
      );
    } else {
      await settleHandlerFor(runtime, epoch, pi, executor)(settledEvent, emptyContext);
    }
  }

  return { fired, boundaries };
}

test("settle runs no hook for a stop ending that the boundary took (D-PG5-03)", async () => {
  // act
  const { fired, boundaries } = await driveEnding(["boundary", "settle"], agentEnd("stop"));

  // assert
  assert.deepStrictEqual(fired, ["stop"]);
  assert.deepStrictEqual(boundaries, [continuation("stop", "continue")]);
});

test("settle runs no hook for a stop ending whose boundary Pi skipped, and drops it (D-PG5-03)", async () => {
  // act
  const { fired, boundaries } = await driveEnding(["settle", "boundary"], agentEnd("stop"));

  // assert
  assert.deepStrictEqual(fired, []);
  assert.deepStrictEqual(boundaries, [undefined]);
});

for (const stopReason of ["length", "error"] as const) {
  test(`a ${stopReason} ending runs StopFailure once at settle after the boundary (D-PG5-03)`, async () => {
    // act
    const { fired, boundaries } = await driveEnding(
      ["boundary", "settle", "settle"],
      failureEnd(stopReason),
    );

    // assert
    assert.deepStrictEqual(fired, ["failure"]);
    assert.deepStrictEqual(boundaries, [undefined]);
  });
}

test("a stale settle handler runs no StopFailure hook and leaves the cached ending", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("StopFailure", [failureEntry("failure")]);
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "noop" });
  };

  const { pi } = makePi();
  const staleEpoch = runtime.currentGeneration();
  const ending = failureEnd("error");
  agentEndCacheHandler(runtime, staleEpoch)(ending);
  runtime.advanceGeneration();

  // act
  await settleHandlerFor(runtime, staleEpoch, pi, executor)(settledEvent, emptyContext);

  // assert
  assert.deepStrictEqual(fired, []);
  assert.strictEqual(runtime.takeLastAssistant(), ending.messages[1]);
});

test("a second settle with no agent end runs nothing", async () => {
  // act
  const { fired, boundaries } = await driveEnding(["settle", "boundary", "settle"], undefined);

  // assert
  assert.deepStrictEqual(fired, []);
  assert.deepStrictEqual(boundaries, [undefined]);
});

test("a wake sent while the Stop hooks run makes the next Stop run active (D-BG-210 / D-PG5-06)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const flags: boolean[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
    runtime.recordRewakeSent();
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();

  // act
  const results = await runStops(2, runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(flags, [false, true]);
  assert.deepStrictEqual(results, [undefined, undefined]);
  assert.deepStrictEqual(sent, []);
});

test("a wake sent after the Stop hooks finished leaves the next Stop run inactive (D-PG5-06)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const flags: boolean[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi } = makePi();

  // act
  await runStop(runtime, pi, emptyContext, executor);
  runtime.recordRewakeSent();
  await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(flags, [false, false]);
});

test("a block continues the run with its reason as stop hook feedback (STOP-03 / D-CF5-25)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (): Promise<HookExecResult> =>
    Promise.resolve({ kind: "block", reason: "continue" });
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(boundaryResult, continuation("alpha", "continue"));
  assert.deepStrictEqual(sent, []);
});

for (const { id, title, hookResult, feedback } of [
  {
    id: "HOOKSTOPREASON-01",
    title: "a block with no reason sends Claude Code's default reason",
    hookResult: { kind: "block" },
    feedback: "Blocked by hook",
  },
  {
    id: "D-CF5-11",
    title: "an exit 2 sends its stderr after the bracketed command",
    hookResult: { kind: "block", reason: "fix it", fromStderr: true },
    feedback: "[echo alpha]: fix it",
  },
  {
    id: "D-CF5-11",
    title:
      "an exit 2 with no stderr sends Claude Code's default stderr after the bracketed command",
    hookResult: { kind: "block", fromStderr: true },
    feedback: "[echo alpha]: No stderr output",
  },
] satisfies readonly {
  id: string;
  title: string;
  hookResult: HookExecResult;
  feedback: string;
}[]) {
  for (const { lane, caseId, entry } of [
    { lane: STOP_LANE, caseId: id, entry: stopEntry("alpha") },
    { lane: CHILD_LANE, caseId: "HEVT-06", entry: subagentStopEntry("alpha") },
  ]) {
    test(`${caseId}: on ${lane.event}, ${title}`, async () => {
      // arrange
      const runtime = createHooksRuntime();
      runtime.advanceGeneration();
      runtime.setRoutingBucket(lane.event, [entry]);
      const { pi, sent } = makePi();

      // act
      const boundaryResult = await runStop(
        runtime,
        pi,
        emptyContext,
        () => Promise.resolve(hookResult),
        lane,
      );

      // assert
      assert.deepStrictEqual(boundaryResult, continuation("alpha", feedback));
      assert.deepStrictEqual(sent, []);
    });
  }
}

test("Stop feedback names the HTTP endpoint when a block has no stderr", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [
    {
      ...stopEntry("remote"),
      handlerDecl: {
        type: "http",
        url: "https://user:pass@hooks.example/api/stop?key=hidden#private",
      },
    },
  ]);
  const { pi, sent } = makePi();
  const executor = resultsExecutor({ remote: { kind: "block", fromStderr: true } });

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(
    boundaryResult,
    continuation("remote", "[https://hooks.example/api/stop]: No stderr output"),
  );
  assert.deepStrictEqual(sent, []);
});

test("D-CF5-11: the block of a hook with no command sends its reason alone", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [
    { ...stopEntry("remote"), handlerDecl: { type: "http", url: "http://127.0.0.1:1/stop" } },
  ]);
  const { pi } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, () =>
    Promise.resolve({ kind: "block", reason: "keep going" }),
  );

  // assert
  assert.deepStrictEqual(boundaryResult, continuation("remote", "keep going"));
});

test("sends every reason and context back in one continuation in routing order whatever order the hooks finish in (D-CF5-25)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const pending = new Map<string, (result: HookExecResult) => void>();
  const executor: HookExecutor = (entry) =>
    new Promise((resolve) => {
      pending.set(entry.pluginId, resolve);
    });
  runtime.setRoutingBucket("Stop", [
    stopEntry("first"),
    stopEntry("quiet"),
    stopEntry("advisor"),
    stopEntry("last"),
  ]);
  const { pi, sent } = makePi();

  // act
  const settling = runStop(runtime, pi, emptyContext, executor);
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
  pending.get("last")?.({ kind: "block", reason: "r2", additionalContext: "c2" });
  pending.get("advisor")?.({ kind: "mutate", additionalContext: "c" });
  pending.get("quiet")?.({ kind: "mutate", additionalContext: "" });
  pending.get("first")?.({ kind: "block", reason: "r1" });
  const boundaryResult = await settling;

  // assert
  assert.deepStrictEqual(boundaryResult, continuation("first", "r1", "c", "r2", "c2"));
  assert.deepStrictEqual(sent, []);
});

test("counts a continuation that carries several hooks' feedback once toward the cap (STOP-07)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (entry): Promise<HookExecResult> =>
    Promise.resolve(
      entry.pluginId === "advisor"
        ? { kind: "mutate", additionalContext: "c" }
        : { kind: "block", reason: entry.pluginId },
    );
  runtime.setRoutingBucket("Stop", [stopEntry("alpha"), stopEntry("advisor"), stopEntry("beta")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const results = await runStops(9, runtime, pi, ctx, executor);

  // assert
  assert.deepStrictEqual(results, [
    ...Array.from({ length: 8 }, () => continuation("alpha", "alpha", "c", "beta")),
    undefined,
  ]);
  assert.deepStrictEqual(sent, []);
  assert.deepStrictEqual(notified, [
    ...Array.from({ length: 9 }, () =>
      ["alpha", "beta"].map((reason) => ({
        text: `Stop hook reported a problem\n${reason}`,
        severity: "warning",
      })),
    ).flat(),
    {
      text: "Stop hook override cap reached.\n\n`alpha`'s Stop hook blocked 8 times in a row; the turn ended despite its active block.",
      severity: "warning",
    },
  ]);
});

test("a stop suppresses the continuation of every other hook's reason and context (STOP-06 / D-PG5-05)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (entry): Promise<HookExecResult> =>
    Promise.resolve(
      entry.pluginId === "stopper"
        ? { kind: "stop" }
        : { kind: "block", reason: "continue", additionalContext: "c" },
    );
  runtime.setRoutingBucket("Stop", [stopEntry("blocker"), stopEntry("stopper")]);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
});

test("hooks that neither block nor add context send nothing and reset the cap (HOOK-05 / D-88-08)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  let quiet = false;
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    if (!quiet) {
      return Promise.resolve({ kind: "block", reason: "continue" });
    }

    return Promise.resolve(
      entry.pluginId === "alpha" ? { kind: "noop" } : { kind: "mutate", additionalContext: "" },
    );
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha"), stopEntry("beta")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const blocked = await runStops(7, runtime, pi, ctx, executor);
  quiet = true;
  const quietResult = await runStop(runtime, pi, ctx, executor);
  quiet = false;
  const afterQuiet = await runStops(2, runtime, pi, ctx, executor);

  // assert
  assert.deepStrictEqual(
    [...blocked, quietResult, ...afterQuiet],
    [
      ...Array.from({ length: 7 }, () => continuation("alpha", "continue", "continue")),
      undefined,
      continuation("alpha", "continue", "continue"),
      continuation("alpha", "continue", "continue"),
    ],
  );
  assert.deepStrictEqual(sent, []);
  assert.deepStrictEqual(
    notified,
    Array.from({ length: 18 }, () => ({
      text: "Stop hook reported a problem\ncontinue",
      severity: "warning",
    })),
  );
});

test("additional context continues the run through the block lane", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (): Promise<HookExecResult> =>
    Promise.resolve({ kind: "mutate", additionalContext: "more context" });
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(boundaryResult, continuation("alpha", "more context"));
  assert.deepStrictEqual(sent, []);
});

test("a noop Stop outcome emits no message or notification", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (): Promise<HookExecResult> => Promise.resolve({ kind: "noop" });
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const boundaryResult = await runStop(runtime, pi, ctx, executor);

  // assert
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
  assert.deepStrictEqual(notified, []);
});

test("a stop outcome suppresses a preceding block", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve(
      entry.pluginId === "blocker"
        ? { kind: "block", reason: "continue" }
        : { kind: "stop", stopReason: "operator stopped" },
    );
  };

  runtime.setRoutingBucket("Stop", [stopEntry("blocker"), stopEntry("stopper")]);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(fired, ["blocker", "stopper"]);
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
});

test("a stop outcome suppresses a following block", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve(
      entry.pluginId === "stopper" ? { kind: "stop" } : { kind: "block", reason: "continue" },
    );
  };

  runtime.setRoutingBucket("Stop", [stopEntry("stopper"), stopEntry("blocker")]);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(fired, ["stopper", "blocker"]);
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
});

test("an asynchronous Stop declaration runs through the background noop of the executor", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha", true)]);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(fired, ["alpha"]);
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
});

test("a false if predicate skips a Stop declaration", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  const entry: RoutingEntry = {
    ...stopEntry("alpha"),
    ifPredicate: { kind: "mcp-literal", toolName: "mcp__server__tool" },
  };
  runtime.setRoutingBucket("Stop", [entry]);
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(fired, []);
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
});

test("a reload while reading the registry skips the stale Stop hooks", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  let called = false;

  // act
  const pending = runStop(runtime, makePi().pi, emptyContext, () => {
    called = true;
    return Promise.resolve({ kind: "noop" });
  });
  runtime.advanceGeneration();
  await pending;

  // assert
  assert.strictEqual(called, false);
});

test("a reload during awaited Stop work discards every stale effect", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  let resolveStaleOutcome: ((result: HookExecResult) => void) | undefined;
  const staleExecutor: HookExecutor = () => {
    return new Promise((resolve) => {
      resolveStaleOutcome = resolve;
    });
  };

  const liveEvents: unknown[] = [];
  const liveExecutor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    liveEvents.push(event);
    return Promise.resolve({ kind: "block", reason: "fresh" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();
  const generation = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, generation)(agentEnd("stop"));
  const staleBoundary = beforeSettleHandlerFor(
    runtime,
    generation,
    pi,
    staleExecutor,
  )(boundaryEvent, ctx, STOP_LANE);
  await Promise.resolve();
  assert.ok(resolveStaleOutcome);
  runtime.advanceGeneration();
  resetSettleState(runtime);
  resolveStaleOutcome({ kind: "block", reason: "stale" });
  const staleResult = await staleBoundary;

  // assert
  assert.strictEqual(staleResult, undefined);
  assert.deepStrictEqual(notified, []);
  assert.strictEqual(runtime.isStopHookActive(), false);

  // act
  const liveResult = await runStop(runtime, pi, ctx, liveExecutor);

  // assert
  assert.deepStrictEqual(liveEvents, [{ last_assistant_message: "done", stop_hook_active: false }]);
  assert.deepStrictEqual(liveResult, continuation("alpha", "fresh"));
  assert.deepStrictEqual(sent, []);
});

test("a pending old-generation Stop completion cannot consume a reloaded budget", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  let resolveOldHook: ((result: HookExecResult) => void) | undefined;
  const executor: HookExecutor = () =>
    new Promise((resolve) => {
      resolveOldHook = resolve;
    });
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();
  const oldGeneration = runtime.currentGeneration();
  agentEndCacheHandler(runtime, oldGeneration)(agentEnd("stop"));
  const pending = beforeSettleHandlerFor(
    runtime,
    oldGeneration,
    pi,
    executor,
  )(boundaryEvent, ctx, STOP_LANE);

  await Promise.resolve();
  assert.ok(resolveOldHook);

  // act
  runtime.advanceGeneration();
  resetSettleState(runtime);
  const freshEight = Array.from({ length: 8 }, () => runtime.recordStopReentry());
  resolveOldHook({ kind: "block", reason: "stale" });
  const staleResult = await pending;
  const ninth = runtime.recordStopReentry();

  // assert
  assert.deepStrictEqual(
    freshEight,
    Array.from({ length: 8 }, () => ({ reenter: true, notifyCap: false })),
  );
  assert.deepStrictEqual(ninth, { reenter: false, notifyCap: true });
  assert.strictEqual(staleResult, undefined);
  assert.deepStrictEqual(sent, []);
  assert.deepStrictEqual(notified, []);
});

test("the ninth consecutive block is suppressed and warns only once", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const flags: boolean[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const results = await runStops(9, runtime, pi, ctx, executor);

  // assert
  assert.deepStrictEqual(flags, [false, true, true, true, true, true, true, true, true]);
  assert.deepStrictEqual(results, [
    ...Array.from({ length: 8 }, () => continuation("alpha", "continue")),
    undefined,
  ]);
  assert.deepStrictEqual(sent, []);
  assert.deepStrictEqual(notified, [
    ...Array.from({ length: 9 }, () => ({
      text: "Stop hook reported a problem\ncontinue",
      severity: "warning",
    })),
    {
      text: "Stop hook override cap reached.\n\n`alpha`'s Stop hook blocked 8 times in a row; the turn ended despite its active block.",
      severity: "warning",
    },
  ]);
});

test("block and additional-context continuations share one cap", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  let invocation = 0;
  const executor: HookExecutor = (): Promise<HookExecResult> => {
    const outcome: HookExecResult =
      invocation % 2 === 0
        ? { kind: "block", reason: "continue" }
        : { kind: "mutate", additionalContext: "more context" };
    invocation += 1;
    return Promise.resolve(outcome);
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const results = await runStops(9, runtime, pi, ctx, executor);

  // assert
  assert.deepStrictEqual(results, [
    ...[
      "continue",
      "more context",
      "continue",
      "more context",
      "continue",
      "more context",
      "continue",
      "more context",
    ].map((text) => continuation("alpha", text)),
    undefined,
  ]);
  assert.deepStrictEqual(sent, []);
  assert.strictEqual(
    notified.filter(({ text }) => text.startsWith("Stop hook override cap reached.")).length,
    1,
  );
});

test("a noop resets the cap and rearms its notification", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  let mode: "block" | "noop" = "block";
  const executor: HookExecutor = (): Promise<HookExecResult> =>
    Promise.resolve(mode === "block" ? { kind: "block", reason: "continue" } : { kind: "noop" });
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const before = await runStops(7, runtime, pi, ctx, executor);
  mode = "noop";
  const quietResult = await runStop(runtime, pi, ctx, executor);
  mode = "block";
  const after = await runStops(9, runtime, pi, ctx, executor);

  // assert
  assert.deepStrictEqual(
    [...before, quietResult, ...after],
    [
      ...Array.from({ length: 7 }, () => continuation("alpha", "continue")),
      undefined,
      ...Array.from({ length: 8 }, () => continuation("alpha", "continue")),
      undefined,
    ],
  );
  assert.deepStrictEqual(sent, []);
  assert.strictEqual(
    notified.filter(({ text }) => text.startsWith("Stop hook override cap reached.")).length,
    1,
  );
});

test("a stop resets the cap but leaves the next payload active", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  let mode: "block" | "stop" = "block";
  const flags: boolean[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
    return Promise.resolve(
      mode === "block" ? { kind: "block", reason: "continue" } : { kind: "stop" },
    );
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const first = await runStop(runtime, pi, ctx, executor);
  mode = "stop";
  const stopped = await runStop(runtime, pi, ctx, executor);
  mode = "block";
  const after = await runStops(9, runtime, pi, ctx, executor);

  // assert
  assert.strictEqual(flags[2], true);
  assert.deepStrictEqual(
    [first, stopped, ...after],
    [
      continuation("alpha", "continue"),
      undefined,
      ...Array.from({ length: 8 }, () => continuation("alpha", "continue")),
      undefined,
    ],
  );
  assert.deepStrictEqual(sent, []);
  assert.strictEqual(
    notified.filter(({ text }) => text.startsWith("Stop hook override cap reached.")).length,
    1,
  );
});

test("a live input clears active state and resets the cap", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const flags: boolean[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();
  const epoch = runtime.currentGeneration();

  // act
  const before = await runStops(2, runtime, pi, ctx, executor);
  inputResetHandlerFor(runtime, epoch)();
  const after = await runStops(9, runtime, pi, ctx, executor);

  // assert
  assert.deepStrictEqual(flags.slice(0, 3), [false, true, false]);
  assert.deepStrictEqual(
    [...before, ...after],
    [...Array.from({ length: 10 }, () => continuation("alpha", "continue")), undefined],
  );
  assert.deepStrictEqual(sent, []);
  assert.strictEqual(
    notified.filter(({ text }) => text.startsWith("Stop hook override cap reached.")).length,
    1,
  );
});

test("a stale input handler cannot clear live active state", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const flags: boolean[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const staleHandler = inputResetHandlerFor(runtime, runtime.currentGeneration());

  // act
  const first = await runStop(runtime, pi, emptyContext, executor);
  runtime.advanceGeneration();
  staleHandler();
  const second = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(flags, [false, true]);
  assert.deepStrictEqual(
    [first, second],
    [continuation("alpha", "continue"), continuation("alpha", "continue")],
  );
  assert.deepStrictEqual(sent, []);
});

test("resetting settle state clears cached and active session data", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const flags: boolean[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    flags.push((event as { stop_hook_active: boolean }).stop_hook_active);
    return Promise.resolve({ kind: "block", reason: "continue" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  const first = await runStop(runtime, pi, emptyContext, executor);
  agentEndCacheHandler(runtime, epoch)(agentEnd("stop"));
  resetSettleState(runtime);
  const afterReset = await beforeSettleHandlerFor(
    runtime,
    epoch,
    pi,
    executor,
  )(boundaryEvent, emptyContext, STOP_LANE);
  const fresh = await runStop(runtime, pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(flags, [false, false]);
  assert.deepStrictEqual(
    [first, afterReset, fresh],
    [continuation("alpha", "continue"), undefined, continuation("alpha", "continue")],
  );
  assert.deepStrictEqual(sent, []);
});

test("a Stop continuation sends no message through Pi (D-PG5-01)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (): Promise<HookExecResult> =>
    Promise.resolve({ kind: "block", reason: "continue" });
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const refusing = makePi(new Error("host refused"));

  // act
  const boundaryResult = await runStop(runtime, refusing.pi, emptyContext, executor);

  // assert
  assert.deepStrictEqual(boundaryResult, continuation("alpha", "continue"));
  assert.deepStrictEqual(refusing.sent, []);
});

test("an executor rejection resolves to nothing, closes the stop boundary, and permits a fresh ending", async (t) => {
  // arrange
  const debugLines = observeHookDebug(t);
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const rejecting: HookExecutor = (): Promise<HookExecResult> =>
    Promise.reject(new Error("executor failed"));
  const events: unknown[] = [];
  const healthy: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    events.push(event);
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();
  const boundary = (executor: HookExecutor): Promise<AgentBeforeSettleEventResult | undefined> =>
    beforeSettleHandlerFor(runtime, epoch, pi, executor)(boundaryEvent, emptyContext, STOP_LANE);
  agentEndCacheHandler(runtime, epoch)(agentEnd("stop"));

  // act
  const rejected = await boundary(rejecting);
  runtime.recordRewakeSent();
  const consumed = await boundary(healthy);
  agentEndCacheHandler(runtime, epoch)(agentEnd("stop"));
  const fresh = await boundary(healthy);

  // assert
  assert.deepStrictEqual([rejected, consumed, fresh], [undefined, undefined, undefined]);
  assert.deepStrictEqual(debugLines(), ["[hooks] settle: Stop boundary failed: executor failed"]);
  assert.deepStrictEqual(events, [{ last_assistant_message: "done", stop_hook_active: false }]);
  assert.deepStrictEqual(sent, []);
});

test("an error ending reaches matching failure observers with its payload", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const observed: Array<{ pluginId: string; event: unknown }> = [];
  const executor: HookExecutor = (entry, event): Promise<HookExecResult> => {
    observed.push({ pluginId: entry.pluginId, event });
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("StopFailure", [
    failureEntry("all"),
    failureEntry("star", "*"),
    failureEntry("exact", "rate_limit"),
    failureEntry("other", "billing_error"),
  ]);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(failureEnd("error", "Rate limit exceeded (429)"));
  await settleHandlerFor(runtime, epoch, pi, executor)(settledEvent, emptyContext);

  // assert
  assert.deepStrictEqual(observed, [
    {
      pluginId: "all",
      event: {
        error: "rate_limit",
        error_details: "Rate limit exceeded (429)",
        last_assistant_message: "Rate limit exceeded (429)",
      },
    },
    {
      pluginId: "star",
      event: {
        error: "rate_limit",
        error_details: "Rate limit exceeded (429)",
        last_assistant_message: "Rate limit exceeded (429)",
      },
    },
    {
      pluginId: "exact",
      event: {
        error: "rate_limit",
        error_details: "Rate limit exceeded (429)",
        last_assistant_message: "Rate limit exceeded (429)",
      },
    },
  ]);
  assert.deepStrictEqual(sent, []);
});

test("an error ending reaches the failure observers whose matcher lists its type (D-BG-302)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const observed: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    observed.push(entry.pluginId);
    return Promise.resolve({ kind: "noop" });
  };

  runtime.setRoutingBucket("StopFailure", [
    failureEntry("listed", "overloaded|rate_limit"),
    failureEntry("unlisted", "overloaded|billing_error"),
  ]);
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(failureEnd("error", "Rate limit exceeded (429)"));
  await settleHandlerFor(runtime, epoch, makePi().pi, executor)(settledEvent, emptyContext);

  // assert
  assert.deepStrictEqual(observed, ["listed"]);
});

test("a reload during awaited StopFailure work discards the stale continuation", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  let release: (result: HookExecResult) => void = () => {
    assert.fail("StopFailure executor was not started");
  };

  const outcome = new Promise<HookExecResult>((resolve) => {
    release = resolve;
  });
  const events: unknown[] = [];
  const executor: HookExecutor = (_entry, event) => {
    events.push(event);
    return outcome;
  };

  runtime.setRoutingBucket("StopFailure", [failureEntry("observer")]);
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();
  const generation = runtime.currentGeneration();
  agentEndCacheHandler(runtime, generation)(failureEnd("error", "provider failed"));

  // act
  const staleSettle = settleHandlerFor(runtime, generation, pi, executor)(settledEvent, ctx);
  runtime.advanceGeneration();
  resetSettleState(runtime);
  release({ kind: "noop" });
  await staleSettle;

  // assert
  assert.deepStrictEqual(sent, []);
  assert.deepStrictEqual(notified, []);
  assert.strictEqual(runtime.isStopHookActive(), false);
  assert.deepStrictEqual(events, [
    {
      error: "unknown",
      error_details: "provider failed",
      last_assistant_message: "provider failed",
    },
  ]);
});

test("a length ending reports max-output classification without a continuation", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const events: unknown[] = [];
  const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    events.push(event);
    return Promise.resolve({ kind: "block", reason: "ignored" });
  };

  runtime.setRoutingBucket("StopFailure", [failureEntry("observer")]);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(failureEnd("length", "provider text"));
  await settleHandlerFor(runtime, epoch, pi, executor)(settledEvent, emptyContext);

  // assert
  assert.deepStrictEqual(events, [
    {
      error: "max_output_tokens",
      error_details: "provider text",
      last_assistant_message: "provider text",
    },
  ]);
  assert.deepStrictEqual(sent, []);
});

for (const { title, ending, expectedEvent } of [
  {
    title: "a failure without text reports unknown and leaves the assistant message out",
    ending: failureEnd("error"),
    expectedEvent: { error: "unknown" },
  },
  {
    title: "a length ending without text reports max-output and leaves the assistant message out",
    ending: failureEnd("length"),
    expectedEvent: { error: "max_output_tokens" },
  },
  {
    title: "error text of only whitespace leaves the assistant message out",
    ending: failureEnd("error", " \n\t "),
    expectedEvent: { error: "unknown" },
  },
  {
    title: "error text reaches the failure observers trimmed",
    ending: failureEnd("error", "  Rate limit exceeded (429)\n"),
    expectedEvent: {
      error: "rate_limit",
      error_details: "Rate limit exceeded (429)",
      last_assistant_message: "Rate limit exceeded (429)",
    },
  },
]) {
  test(`${title} (D-BG-303)`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    const events: unknown[] = [];
    const executor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
      events.push(event);
      return Promise.resolve({ kind: "noop" });
    };

    runtime.setRoutingBucket("StopFailure", [failureEntry("observer")]);
    const { pi } = makePi();
    const epoch = runtime.currentGeneration();

    // act
    agentEndCacheHandler(runtime, epoch)(ending);
    await settleHandlerFor(runtime, epoch, pi, executor)(settledEvent, emptyContext);

    // assert
    assert.deepStrictEqual(events, [expectedEvent]);
  });
}

test("all failure outcomes run in order and are then discarded", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const observed: Array<{ pluginId: string; event: unknown }> = [];
  const outcomes: Record<string, HookExecResult> = {
    noop: { kind: "noop" },
    block: { kind: "block", reason: "ignored block" },
    mutate: { kind: "mutate", additionalContext: "ignored context" },
    stop: { kind: "stop", stopReason: "ignored stop" },
  };
  const failureExecutor: HookExecutor = (entry, event): Promise<HookExecResult> => {
    observed.push({ pluginId: entry.pluginId, event });
    return Promise.resolve(outcomes[entry.pluginId] ?? { kind: "noop" });
  };

  const stopEvents: unknown[] = [];
  const stopExecutor: HookExecutor = (_entry, event): Promise<HookExecResult> => {
    stopEvents.push(event);
    return Promise.resolve({ kind: "block", reason: "fresh" });
  };

  runtime.setRoutingBucket("StopFailure", [
    failureEntry("noop"),
    failureEntry("block"),
    failureEntry("mutate"),
    failureEntry("stop"),
  ]);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(failureEnd("error", "provider failed"));
  await settleHandlerFor(runtime, epoch, pi, failureExecutor)(settledEvent, emptyContext);
  runtime.setRoutingBucket("Stop", [stopEntry("fresh")]);
  const boundaryResult = await runStop(runtime, pi, emptyContext, stopExecutor);

  // assert
  assert.deepStrictEqual(
    observed.map(({ pluginId }) => pluginId),
    ["noop", "block", "mutate", "stop"],
  );
  assert.deepStrictEqual(
    observed.map(({ event }) => event),
    Array.from({ length: 4 }, () => ({
      error: "unknown",
      error_details: "provider failed",
      last_assistant_message: "provider failed",
    })),
  );
  assert.deepStrictEqual(stopEvents, [{ last_assistant_message: "done", stop_hook_active: false }]);
  assert.deepStrictEqual(boundaryResult, continuation("fresh", "fresh"));
  assert.deepStrictEqual(sent, []);
});

test("an empty failure bucket has no public effect", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const fired: string[] = [];
  const executor: HookExecutor = (entry): Promise<HookExecResult> => {
    fired.push(entry.pluginId);
    return Promise.resolve({ kind: "block", reason: "ignored" });
  };

  runtime.setRoutingBucket("StopFailure", []);
  const { pi, sent } = makePi();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(failureEnd("error", "provider failed"));
  await settleHandlerFor(runtime, epoch, pi, executor)(settledEvent, emptyContext);

  // assert
  assert.deepStrictEqual(fired, []);
  assert.deepStrictEqual(sent, []);
});

/** Collects the OBS-01 debug lines a case emits, restoring the flag after. */
function observeHookDebug(t: TestContext): () => string[] {
  const previous = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previous === undefined) {
      Reflect.deleteProperty(process.env, "PI_CLAUDE_MARKETPLACE_DEBUG");
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previous;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const diagnostics: string[] = [];
  t.mock.method(console, "error", (diagnostic: unknown) => {
    diagnostics.push(String(diagnostic));
  });
  return () => [...diagnostics];
}

/** A JSON-mode context and Pi API that capture the notices and messages a settle sends. */
function makeNoticeHost(): {
  readonly ctx: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly sent: SendCall[];
  readonly capture: ReturnType<typeof createJsonCapture>;
} {
  const capture = createJsonCapture();
  const host = makePi();
  const pi = { ...host.pi, appendEntry: capture.entrySink.appendEntry };
  const ctx = {
    mode: "json",
    get ui() {
      return capture.ui;
    },
  } as unknown as ExtensionContext;
  return { ctx, pi, sent: host.sent, capture };
}

/** The `claude-plugin` entry of one hook notice. */
function hookNoticeEntry(text: string): Record<string, unknown> {
  const ordinary = text.includes(" hook reported a problem") ? "warning" : "info";

  return {
    customType: "claude-plugin",
    payload: {
      schemaVersion: 1,
      origin: { kind: "hook" },
      kind: "hook-notice",
      severity: text.includes(" hook error:") ? "error" : ordinary,
      needsReload: false,
      text,
    },
  };
}

test("shows each Stop hook's system message in routing order and never sends it to the model (D-CF5-14)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const pending = new Map<string, (result: HookExecResult) => void>();
  const executor: HookExecutor = (entry) =>
    new Promise((resolve) => {
      pending.set(entry.pluginId, resolve);
    });
  runtime.setRoutingBucket("Stop", [stopEntry("first"), stopEntry("quiet"), stopEntry("last")]);
  const host = makeNoticeHost();

  // act
  const settling = runStop(runtime, host.pi, host.ctx, executor);
  await new Promise<void>((resolve) => {
    setImmediate(resolve);
  });
  pending.get("last")?.({ kind: "noop", systemMessage: "two" });
  pending.get("quiet")?.({ kind: "block", reason: "keep going", systemMessage: "" });
  pending.get("first")?.({ kind: "noop", systemMessage: "one" });
  const boundaryResult = await settling;

  // assert
  assert.deepStrictEqual(host.capture.entries, [
    hookNoticeEntry("Stop says: one"),
    hookNoticeEntry("Stop says: two"),
    hookNoticeEntry("Stop hook reported a problem\nkeep going"),
  ]);
  assert.deepStrictEqual(boundaryResult, continuation("quiet", "keep going"));
  assert.deepStrictEqual(host.sent, []);
  host.capture.assertValid();
});

test("shows a Stop system message when a stop suppresses the continuation (STOP-06 / D-CF5-14)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (): Promise<HookExecResult> =>
    Promise.resolve({ kind: "stop", systemMessage: "halted" });
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const host = makeNoticeHost();

  // act
  const boundaryResult = await runStop(runtime, host.pi, host.ctx, executor);

  // assert
  assert.deepStrictEqual(host.capture.entries, [hookNoticeEntry("Stop says: halted")]);
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(host.sent, []);
});

test("debug-logs a Stop notice that fails to show and still continues the run", async (t) => {
  // arrange
  const debugLines = observeHookDebug(t);
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (): Promise<HookExecResult> =>
    Promise.resolve({ kind: "block", reason: "continue", systemMessage: "hi" });
  runtime.setRoutingBucket("Stop", [stopEntry("alpha")]);
  const { pi, sent } = makePi();
  // The print-mode context has no `ui`, so the notice cannot be shown.
  const ctx = {
    mode: "print",
    get ui(): never {
      throw new Error("no ui");
    },
  } as unknown as ExtensionContext;

  // act
  const boundaryResult = await runStop(runtime, pi, ctx, executor);

  // assert
  assert.deepStrictEqual(debugLines(), [
    "[hooks] settle: Stop notice failed: no ui",
    "[hooks] settle: Stop notice failed: no ui",
  ]);
  assert.deepStrictEqual(boundaryResult, continuation("alpha", "continue"));
  assert.deepStrictEqual(sent, []);
});

test("drops a StopFailure system message with a debug line (D-CF5-14)", async (t) => {
  // arrange
  const debugLines = observeHookDebug(t);
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const executor: HookExecutor = (entry): Promise<HookExecResult> =>
    Promise.resolve(
      entry.pluginId === "quiet"
        ? { kind: "noop", systemMessage: "" }
        : { kind: "noop", systemMessage: "failed loudly" },
    );
  runtime.setRoutingBucket("StopFailure", [
    failureEntry("loud"),
    failureEntry("quiet"),
    failureEntry("louder"),
  ]);
  const host = makeNoticeHost();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(failureEnd("error", "provider failed"));
  await settleHandlerFor(runtime, epoch, host.pi, executor)(settledEvent, host.ctx);

  // assert
  assert.deepStrictEqual(host.capture.entries, []);
  assert.deepStrictEqual(host.sent, []);
  assert.deepStrictEqual(debugLines(), [
    '[hooks] settle: unrecognized StopFailure errorMessage: "provider failed"',
    "[hooks] settle: 2 systemMessage(s) dropped on StopFailure",
  ]);
});

const BOOM_FAILURE = { kind: "noop", failure: { kind: "exit", stderr: "boom" } } as const;
const MISSING_SCRIPT_STDERR =
  "python3: can't open file '/x/gone.py': [Errno 2] No such file or directory";
// The em dash (U+2014) of the missing-script notice, escaped because the
// fix-unicode-dashes hook rewrites a literal one.
const MISSING_SCRIPT_NOTICE = `Stop hook error: Hook script appears to be missing \u2014 "echo gone" exited 2 with: ${MISSING_SCRIPT_STDERR}. Treating as non-blocking. Run /claude:plugin reinstall gone@catalog --scope user --keep-data to reinstall it.`;

// An executor that answers each Stop hook with its plugin's result.
function resultsExecutor(results: Readonly<Record<string, HookExecResult>>): HookExecutor {
  return (entry) => Promise.resolve(results[entry.pluginId] ?? { kind: "noop" });
}

for (const { name, results, notices, continued } of [
  {
    name: "shows a Stop hook's failed exit as a Stop hook error (D-PG5-10)",
    results: { failer: BOOM_FAILURE },
    notices: ["Stop hook error: Failed with non-blocking status code: boom"],
    continued: undefined,
  },
  {
    name: "shows a missing Stop script and asks for no continuation (D-PG5-08)",
    results: {
      gone: { kind: "noop", failure: { kind: "missing-script", stderr: MISSING_SCRIPT_STDERR } },
    },
    notices: [MISSING_SCRIPT_NOTICE],
    continued: undefined,
  },
  {
    name: "continues the run beside a missing Stop script that shows its notice (D-PG5-09)",
    results: {
      gone: { kind: "noop", failure: { kind: "missing-script", stderr: MISSING_SCRIPT_STDERR } },
      guard: { kind: "block", reason: "keep going" },
    },
    notices: ["Stop hook reported a problem\nkeep going", MISSING_SCRIPT_NOTICE],
    continued: continuation("guard", "keep going"),
  },
  {
    name: "shows the system messages, then the failure notices, then the stop line",
    results: {
      halt: { kind: "stop", stopReason: "done for today" },
      failer: BOOM_FAILURE,
      speaker: { kind: "noop", systemMessage: "said" },
    },
    notices: [
      "Stop says: said",
      "Stop hook error: Failed with non-blocking status code: boom",
      "Stop hook stopped continuation: done for today",
    ],
    continued: undefined,
  },
  {
    name: "shows the stop reason of the first stopping hook in routing order (D-PG5-13)",
    results: {
      first: { kind: "stop", stopReason: "done for today" },
      second: { kind: "stop", stopReason: "later" },
    },
    notices: ["Stop hook stopped continuation: done for today"],
    continued: undefined,
  },
  {
    name: "shows no stop line for a stop with no reason",
    results: { halt: { kind: "stop" } },
    notices: [],
    continued: undefined,
  },
  {
    name: "shows no stop line for a stop with an empty reason",
    results: { halt: { kind: "stop", stopReason: "" } },
    notices: [],
    continued: undefined,
  },
] satisfies ReadonlyArray<{
  readonly name: string;
  readonly results: Readonly<Record<string, HookExecResult>>;
  readonly notices: readonly string[];
  readonly continued: unknown;
}>) {
  test(name, async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket(
      "Stop",
      Object.keys(results).map((pluginId) => stopEntry(pluginId)),
    );
    const host = makeNoticeHost();
    const executor = resultsExecutor(results);

    // act
    const boundaryResult = await runStop(runtime, host.pi, host.ctx, executor);
    await settleHandlerFor(
      runtime,
      runtime.currentGeneration(),
      host.pi,
      executor,
    )(settledEvent, host.ctx);

    // assert
    assert.deepStrictEqual(
      host.capture.entries,
      notices.map((text) => hookNoticeEntry(text)),
    );
    assert.deepStrictEqual(boundaryResult, continued);
    assert.deepStrictEqual(host.sent, []);
    host.capture.assertValid();
  });
}

test("shows the stop line once the run settles, though an earlier boundary handler asked to continue (D-PG5-13)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("halt")]);
  const host = makeNoticeHost();
  const generation = runtime.currentGeneration();
  const executor = resultsExecutor({ halt: { kind: "stop", stopReason: "done for today" } });
  agentEndCacheHandler(runtime, generation)(agentEnd("stop"));
  const continuedEvent = { ...boundaryEvent, continue: true } as AgentBeforeSettleEvent;

  // act
  const boundaryResult = await beforeSettleHandlerFor(
    runtime,
    generation,
    host.pi,
    executor,
  )(continuedEvent, host.ctx, STOP_LANE);
  const noticesAtBoundary = [...host.capture.entries];
  const settle = settleHandlerFor(runtime, generation, host.pi, executor);
  await settle(settledEvent, host.ctx);
  await settle(settledEvent, host.ctx);

  // assert
  assert.deepStrictEqual(
    { boundaryResult, noticesAtBoundary, notices: host.capture.entries },
    {
      boundaryResult: undefined,
      noticesAtBoundary: [],
      notices: [hookNoticeEntry("Stop hook stopped continuation: done for today")],
    },
  );
});

test("drops the stop line when the run goes on past the boundary (D-PG5-13)", async (t) => {
  // arrange
  const debugLines = observeHookDebug(t);
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("halt")]);
  const host = makeNoticeHost();
  const generation = runtime.currentGeneration();
  const executor = resultsExecutor({ halt: { kind: "stop", stopReason: "done for today" } });
  await runStop(runtime, host.pi, host.ctx, executor);

  // act
  agentEndCacheHandler(runtime, generation)(agentEnd("aborted"));
  await settleHandlerFor(runtime, generation, host.pi, executor)(settledEvent, host.ctx);

  // assert
  assert.deepStrictEqual(
    { notices: host.capture.entries, debug: debugLines() },
    {
      notices: [],
      debug: [
        "[hooks] settle: continue:false from halt suppresses Stop continuation; stopReason=done for today",
        "[hooks] settle: the run went on after a Stop hook stopped it; stopReason not shown",
      ],
    },
  );
});

test("shows every HTTP failure on Stop and hides a GitHub token in the URL path", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  const url = `https://user:pass@hooks.example/stop/ghp_${"a".repeat(36)}?key=hidden#private`;
  runtime.setRoutingBucket("Stop", [
    { ...stopEntry("remote"), handlerDecl: { type: "http", url } },
  ]);
  const host = makeNoticeHost();
  const executor = resultsExecutor({
    remote: { kind: "noop", failure: { kind: "http", error: `HTTP 500 from ${url}` } },
  });

  // act
  const boundaries = await runStops(2, runtime, host.pi, host.ctx, executor);

  // assert
  assert.deepStrictEqual(boundaries, [undefined, undefined]);
  const notice = hookNoticeEntry("Stop hook error: HTTP 500 from https://hooks.example/stop/***");
  assert.deepStrictEqual(host.capture.entries, [notice, notice]);
  assert.deepStrictEqual(host.sent, []);
});

test("shows a Stop hook that cannot start on the first Stop run and not on the second (D-PG5-12)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("starter")]);
  const host = makeNoticeHost();
  const executor = resultsExecutor({
    starter: { kind: "noop", failure: { kind: "spawn", error: "spawn starter.sh ENOENT" } },
  });

  // act
  await runStops(2, runtime, host.pi, host.ctx, executor);

  // assert
  assert.deepStrictEqual(host.capture.entries, [
    hookNoticeEntry(
      "Stop hook error: Failed with non-blocking status code: Error occurred while executing hook command: spawn starter.sh ENOENT",
    ),
  ]);
});

test("shows a Stop hook that cannot start on the next Stop run when its notice failed to show (D-PG5-12)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("starter")]);
  const host = makeNoticeHost();
  let appends = 0;
  const pi = {
    ...host.pi,
    appendEntry: (...entry: Parameters<ExtensionAPI["appendEntry"]>): void => {
      appends += 1;
      if (appends === 1) {
        throw new Error("append failed");
      }

      host.pi.appendEntry(...entry);
    },
  };
  const executor = resultsExecutor({
    starter: { kind: "noop", failure: { kind: "spawn", error: "spawn starter.sh ENOENT" } },
  });

  // act
  await runStops(3, runtime, pi, host.ctx, executor);

  // assert
  assert.deepStrictEqual(host.capture.entries, [
    hookNoticeEntry(
      "Stop hook error: Failed with non-blocking status code: Error occurred while executing hook command: spawn starter.sh ENOENT",
    ),
  ]);
});

test("debug-logs a Stop failure notice and a stop line that fail to show", async (t) => {
  // arrange
  const debugLines = observeHookDebug(t);
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("failer"), stopEntry("halt")]);
  const { pi, sent } = makePi();
  const ctx = {
    mode: "print",
    get ui(): never {
      throw new Error("no ui");
    },
  } as unknown as ExtensionContext;
  const executor = resultsExecutor({
    failer: BOOM_FAILURE,
    halt: { kind: "stop", stopReason: "done" },
  });

  // act
  const boundaryResult = await runStop(runtime, pi, ctx, executor);
  await settleHandlerFor(runtime, runtime.currentGeneration(), pi, executor)(settledEvent, ctx);

  // assert
  assert.deepStrictEqual(debugLines(), [
    "[hooks] settle: Stop notice failed: no ui",
    "[hooks] settle: continue:false from halt suppresses Stop continuation; stopReason=done",
    "[hooks] settle: Stop notice failed: no ui",
  ]);
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(sent, []);
});

test("shows no notice for a StopFailure hook that failed (D-PG5-10)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("StopFailure", [failureEntry("failer")]);
  const host = makeNoticeHost();
  const epoch = runtime.currentGeneration();

  // act
  agentEndCacheHandler(runtime, epoch)(failureEnd("error", "rate limit exceeded"));
  await settleHandlerFor(
    runtime,
    epoch,
    host.pi,
    resultsExecutor({ failer: BOOM_FAILURE }),
  )(settledEvent, host.ctx);

  // assert
  assert.deepStrictEqual(host.capture.entries, []);
  assert.deepStrictEqual(host.sent, []);
});

// A SubagentStop route of the plugin `pluginId` whose matcher is `rawMatcher`.
function subagentStopEntry(pluginId: string, rawMatcher = "demo:runner"): RoutingEntry {
  return {
    ...stopEntry(pluginId),
    claudeEvent: "SubagentStop",
    matcher: parseNameMatcher(rawMatcher),
    rawMatcher,
  };
}

// An executor that records each hook's plugin and event, then answers with
// what `results` names for the plugin.
function recordingExecutor(results: Readonly<Record<string, HookExecResult>>): {
  readonly executor: HookExecutor;
  readonly runs: { plugin: string; event: unknown }[];
} {
  const runs: { plugin: string; event: unknown }[] = [];
  const executor: HookExecutor = (entry, event) => {
    runs.push({ plugin: entry.pluginId, event });
    return Promise.resolve(results[entry.pluginId] ?? { kind: "noop" });
  };

  return { executor, runs };
}

test("HEVT-08: the SubagentStop lane runs the groups whose matcher fires on the agent type, with the child's fields", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("main-stop")]);
  runtime.setRoutingBucket("SubagentStop", [
    subagentStopEntry("named"),
    subagentStopEntry("other", "demo:other"),
    subagentStopEntry("short", "runner"),
    subagentStopEntry("every", ""),
  ]);
  const { executor, runs } = recordingExecutor({});
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor, CHILD_LANE);

  // assert
  const childEvent = {
    agent_id: "child-session",
    agent_type: "demo:runner",
    last_assistant_message: "done",
    stop_hook_active: false,
    agent_transcript_path: "/sessions/child-session.jsonl",
  };
  assert.deepStrictEqual(
    { boundaryResult, runs, sent },
    {
      boundaryResult: undefined,
      runs: [
        { plugin: "named", event: childEvent },
        { plugin: "every", event: childEvent },
      ],
      sent: [],
    },
  );
});

test("HEVT-06: the SubagentStop lane of a session with no file sends no transcript path", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("SubagentStop", [subagentStopEntry("named")]);
  const { executor, runs } = recordingExecutor({});
  const { pi } = makePi();
  const lane: StopLane = { event: "SubagentStop", agentId: "memory", agentType: "demo:runner" };

  // act
  await runStop(runtime, pi, emptyContext, executor, lane);

  // assert
  assert.deepStrictEqual(runs, [
    {
      plugin: "named",
      event: {
        agent_id: "memory",
        agent_type: "demo:runner",
        last_assistant_message: "done",
        stop_hook_active: false,
      },
    },
  ]);
});

test("HEVT-06: an empty SubagentStop bucket lets the child end", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("Stop", [stopEntry("main-stop")]);
  const { executor, runs } = recordingExecutor({ "main-stop": { kind: "block", reason: "go" } });
  const { pi } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor, CHILD_LANE);

  // assert
  assert.deepStrictEqual({ boundaryResult, runs }, { boundaryResult: undefined, runs: [] });
});

test("HEVT-06: a SubagentStop block and context continue the child, the context under its own label", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("SubagentStop", [
    subagentStopEntry("guard"),
    subagentStopEntry("helper"),
    subagentStopEntry("quiet"),
  ]);
  const { executor } = recordingExecutor({
    guard: { kind: "block", reason: "Add a summary line." },
    helper: { kind: "mutate", additionalContext: "Keep it short." },
  });
  const { pi, sent } = makePi();

  // act
  const boundaryResult = await runStop(runtime, pi, emptyContext, executor, CHILD_LANE);

  // assert
  assert.deepStrictEqual(boundaryResult, {
    entries: [
      proposedEntry,
      {
        type: "custom_message",
        customType: "claude-hook-stop-block",
        content: [
          { type: "text", text: "Stop hook feedback:\nAdd a summary line." },
          { type: "text", text: "SubagentStop hook additional context: Keep it short." },
        ],
        display: false,
        details: { pluginId: "guard" },
      },
    ],
    continue: true,
  });
  assert.deepStrictEqual(sent, []);
});

test("HEVT-06: a SubagentStop run after a block is active, and the eighth continuation is the last", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("SubagentStop", [subagentStopEntry("guard")]);
  const { executor, runs } = recordingExecutor({ guard: { kind: "block", reason: "again" } });
  const { pi, sent } = makePi();
  const { ctx, notified } = makeContext();

  // act
  const results = await runStops(9, runtime, pi, ctx, executor, CHILD_LANE);

  // assert
  assert.deepStrictEqual(
    runs.map(({ event }) => (event as { stop_hook_active: boolean }).stop_hook_active),
    [false, true, true, true, true, true, true, true, true],
  );
  assert.deepStrictEqual(results, [
    ...Array.from({ length: 8 }, () => continuation("guard", "again")),
    undefined,
  ]);
  assert.deepStrictEqual(sent, []);
  assert.deepStrictEqual(notified, [
    ...Array.from({ length: 9 }, () => ({
      text: "SubagentStop:demo:runner hook reported a problem\nagain",
      severity: "warning",
    })),
    {
      text: "Stop hook override cap reached.\n\n`guard`'s Stop hook blocked 8 times in a row; the turn ended despite its active block.",
      severity: "warning",
    },
  ]);
});

for (const { stopReason, ending } of [
  { stopReason: "length", ending: failureEnd("length") },
  { stopReason: "error", ending: failureEnd("error") },
  { stopReason: "aborted", ending: agentEnd("aborted") },
]) {
  test(`HEVT-06: an ending of ${stopReason} runs no SubagentStop hook`, async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.advanceGeneration();
    runtime.setRoutingBucket("SubagentStop", [subagentStopEntry("guard")]);
    const executor = t.mock.fn<HookExecutor>(() =>
      Promise.resolve({ kind: "block", reason: "continue" }),
    );
    const { pi } = makePi();
    const generation = runtime.currentGeneration();
    agentEndCacheHandler(runtime, generation)(ending);

    // act
    const boundaryResult = await beforeSettleHandlerFor(
      runtime,
      generation,
      pi,
      executor,
    )(boundaryEvent, emptyContext, CHILD_LANE);

    // assert
    assert.strictEqual(boundaryResult, undefined);
    assert.strictEqual(executor.mock.callCount(), 0);
  });
}

test("HEVT-06: the SubagentStop notices carry the label of the child's agent type", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.advanceGeneration();
  runtime.setRoutingBucket("SubagentStop", [
    subagentStopEntry("speaker"),
    subagentStopEntry("failer"),
    subagentStopEntry("halt"),
  ]);
  const host = makeNoticeHost();
  const executor = resultsExecutor({
    speaker: { kind: "noop", systemMessage: "said" },
    failer: BOOM_FAILURE,
    halt: { kind: "stop", stopReason: "done for today" },
  });

  // act
  const boundaryResult = await runStop(runtime, host.pi, host.ctx, executor, CHILD_LANE);
  await settleHandlerFor(
    runtime,
    runtime.currentGeneration(),
    host.pi,
    executor,
  )(settledEvent, host.ctx);

  // assert
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(host.capture.entries, [
    hookNoticeEntry("SubagentStop:demo:runner says: said"),
    hookNoticeEntry(
      "SubagentStop:demo:runner hook error: Failed with non-blocking status code: boom",
    ),
    hookNoticeEntry("SubagentStop:demo:runner hook stopped continuation: done for today"),
  ]);
  host.capture.assertValid();
});

// The runtime of a foreground child, with the marks that the main session
// reads. `main` is the main session while it is open (D-FCH-02, D-FCH-04).
function foregroundChild(main?: HooksHost): {
  readonly runtime: HooksRuntime;
  readonly marks: ChildMarks;
} {
  const marks: ChildMarks = { started: true, ended: false };
  const runtime = createHooksRuntime({
    foreground: {
      root: { sessionId: "main-session", transcriptPath: "/sessions/main.jsonl" },
      projectFolder: "/workspace",
      claudeAgent: () => undefined,
      host: () => main,
      isOpen: () => true,
      marks,
      ended: new AbortController().signal,
    },
  });
  runtime.advanceGeneration();
  return { runtime, marks };
}

test("D-FCH-02: eight SubagentStop blocks in a row send a foreground child back, and the ninth ends it with the cap notice in the main session", async () => {
  // arrange
  const main = makeContext();
  const child = makeContext();
  const { runtime } = foregroundChild({ pi: makePi().pi, ctx: main.ctx });
  runtime.setRoutingBucket("SubagentStop", [subagentStopEntry("guard")]);
  const { pi } = makePi();
  const callers: boolean[] = [];
  const executor: HookExecutor = (_entry, _event, context, api) => {
    callers.push(context === child.ctx && api === pi);
    return Promise.resolve({ kind: "block", reason: "again" });
  };

  // act
  const results = await runStops(9, runtime, pi, child.ctx, executor, CHILD_LANE);

  // assert
  assert.deepStrictEqual(results, [
    ...Array.from({ length: 8 }, () => continuation("guard", "again")),
    undefined,
  ]);
  assert.deepStrictEqual(main.notified, [
    ...Array.from({ length: 9 }, () => ({
      text: "SubagentStop:demo:runner hook reported a problem\nagain",
      severity: "warning",
    })),
    {
      text: "Stop hook override cap reached.\n\n`guard`'s Stop hook blocked 8 times in a row; the turn ended despite its active block.",
      severity: "warning",
    },
  ]);
  assert.deepStrictEqual(child.notified, []);
  assert.deepStrictEqual(
    callers,
    Array.from({ length: 9 }, () => true),
  );
});

test("D-FCH-02: the main session shows a foreground child's SubagentStop messages, failures and held stop reason", async () => {
  // arrange
  const main = makeNoticeHost();
  const child = makeNoticeHost();
  const { runtime } = foregroundChild(main);
  runtime.setRoutingBucket("SubagentStop", [
    subagentStopEntry("speaker"),
    subagentStopEntry("failer"),
    subagentStopEntry("halt"),
  ]);
  const executor = resultsExecutor({
    speaker: { kind: "noop", systemMessage: "said" },
    failer: BOOM_FAILURE,
    halt: { kind: "stop", stopReason: "done for today" },
  });

  // act
  await runStop(runtime, child.pi, child.ctx, executor, CHILD_LANE);
  await settleHandlerFor(
    runtime,
    runtime.currentGeneration(),
    child.pi,
    executor,
  )(settledEvent, child.ctx);

  // assert
  assert.deepStrictEqual(main.capture.entries, [
    hookNoticeEntry("SubagentStop:demo:runner says: said"),
    hookNoticeEntry(
      "SubagentStop:demo:runner hook error: Failed with non-blocking status code: boom",
    ),
    hookNoticeEntry("SubagentStop:demo:runner hook stopped continuation: done for today"),
  ]);
  assert.deepStrictEqual(child.capture.entries, []);
  main.capture.assertValid();
});

test("D-FCH-02: a foreground child ends as its hooks say when the main session's context is stale", async (t) => {
  // arrange
  const debugLines = observeHookDebug(t);
  const staleContext = {
    get mode(): never {
      throw new Error("main session replaced");
    },
  } as unknown as ExtensionContext;
  const { runtime } = foregroundChild({ pi: makePi().pi, ctx: staleContext });
  runtime.setRoutingBucket("SubagentStop", [subagentStopEntry("guard")]);
  const { pi } = makePi();
  const child = makeContext();
  const answer = (result: HookExecResult): HookExecutor => resultsExecutor({ guard: result });

  // act
  const blocked = await runStop(
    runtime,
    pi,
    child.ctx,
    answer({ kind: "block", reason: "again", systemMessage: "said" }),
    CHILD_LANE,
  );
  const stopped = await runStop(
    runtime,
    pi,
    child.ctx,
    answer({ kind: "stop", stopReason: "done" }),
    CHILD_LANE,
  );
  await settleHandlerFor(runtime, runtime.currentGeneration(), pi)(settledEvent, child.ctx);

  // assert
  assert.deepStrictEqual([blocked, stopped], [continuation("guard", "again"), undefined]);
  assert.deepStrictEqual(child.notified, []);
  assert.deepStrictEqual(debugLines(), [
    "[hooks] settle: Stop notice failed: main session replaced",
    "[hooks] settle: Stop notice failed: main session replaced",
    "[hooks] settle: continue:false from guard suppresses Stop continuation; stopReason=done",
    "[hooks] settle: Stop notice failed: main session replaced",
  ]);
});

/** Runs both end handlers of a child, in Pi's order, after `ending`. */
async function endChild(
  runtime: HooksRuntime,
  ending: AgentEndEvent,
  executor: HookExecutor,
): Promise<void> {
  const { pi } = makePi();
  const generation = runtime.currentGeneration();
  agentEndCacheHandler(runtime, generation)(ending);
  const beforeSettle = beforeSettleHandlerFor(runtime, generation, pi, executor);
  await beforeSettle(boundaryEvent, emptyContext, CHILD_LANE);
  await settleHandlerFor(runtime, generation, pi, executor)(settledEvent, emptyContext);
}

const CHILD_ENDINGS = [
  { stopReason: "stop", ending: agentEnd("stop"), entry: subagentStopEntry("guard") },
  {
    stopReason: "error",
    ending: failureEnd("error", "rate limit exceeded"),
    entry: failureEntry("guard"),
  },
  { stopReason: "length", ending: failureEnd("length"), entry: failureEntry("guard") },
];

for (const { stopReason, ending, entry } of CHILD_ENDINGS) {
  test(`D-FCH-04: a foreground child has the mark of its end while its ${entry.claudeEvent} hook runs after ${stopReason}, and keeps it after a late answer`, async () => {
    // arrange
    const { runtime, marks } = foregroundChild();
    runtime.setRoutingBucket(entry.claudeEvent, [entry]);
    const whileRunning: boolean[] = [];
    const executor: HookExecutor = () => {
      whileRunning.push(marks.ended);
      runtime.advanceGeneration();
      return Promise.resolve({ kind: "block", reason: "late" });
    };

    // act
    await endChild(runtime, ending, executor);

    // assert
    assert.deepStrictEqual(
      { whileRunning, marks },
      {
        whileRunning: [true],
        marks: { started: true, ended: true },
      },
    );
  });

  test(`D-FCH-04: a foreground child with no ${entry.claudeEvent} hook has the mark of its end after ${stopReason}`, async () => {
    // arrange
    const { runtime, marks } = foregroundChild();

    // act
    await endChild(runtime, ending, () => assert.fail("no hook runs"));

    // assert
    assert.deepStrictEqual(marks, { started: true, ended: true });
  });
}

test("D-FCH-04: a block that sends a foreground child back leaves the mark of its end for the next turn to clear", async () => {
  // arrange
  const { runtime, marks } = foregroundChild();
  runtime.setRoutingBucket("SubagentStop", [subagentStopEntry("guard")]);
  const executor = resultsExecutor({ guard: { kind: "block", reason: "again" } });

  // act
  const boundaryResult = await runStop(runtime, makePi().pi, emptyContext, executor, CHILD_LANE);

  // assert
  assert.deepStrictEqual(boundaryResult, continuation("guard", "again"));
  assert.deepStrictEqual(marks, { started: true, ended: true });
});

test("D-FCH-04: an aborted foreground child has no mark of its end", async () => {
  // arrange
  const { runtime, marks } = foregroundChild();

  // act
  await endChild(runtime, agentEnd("aborted"), () => assert.fail("no hook runs"));

  // assert
  assert.deepStrictEqual(marks, { started: true, ended: false });
});

test("D-FCH-04: a foreground child that no SubagentStop boundary served has no mark of its end", async () => {
  // arrange
  const { runtime, marks } = foregroundChild();
  const generation = runtime.currentGeneration();
  agentEndCacheHandler(runtime, generation)(agentEnd("stop"));

  // act
  await settleHandlerFor(runtime, generation, makePi().pi)(settledEvent, emptyContext);

  // assert
  assert.deepStrictEqual(marks, { started: true, ended: false });
});

test("D-FCH-04: a foreground child that runs the end events of a child it observes keeps its own mark unset", async () => {
  // arrange
  const { runtime, marks } = foregroundChild();
  runtime.setRoutingBucket("StopFailure", [failureEntry("observer")]);
  const { executor, runs } = recordingExecutor({});
  const { pi } = makePi();
  const child = makeContext();

  // act
  await runStopFailureEvent(
    { error: "rate_limit" },
    runtime,
    runtime.currentGeneration(),
    child.ctx,
    pi,
    executor,
  );
  showStopNotices(
    runtime,
    child.ctx,
    openNotificationRun(pi, { kind: "hook" }),
    CHILD_LANE,
    [
      { entry: subagentStopEntry("observer"), result: { kind: "noop", systemMessage: "said" } },
      {
        entry: subagentStopEntry("late"),
        result: { kind: "block", reason: "Check the references." },
      },
    ],
    "observed",
  );

  // assert
  assert.strictEqual(runs.length, 1);
  assert.deepStrictEqual(child.notified, [
    { text: "SubagentStop:demo:runner says: said", severity: "info" },
    {
      text: "SubagentStop:demo:runner hook could not block because the subagent had already finished\nCheck the references.",
      severity: "warning",
    },
  ]);
  assert.deepStrictEqual(marks, { started: true, ended: false });
});

function promptBoundary(content: string): AgentBeforeSettleEvent {
  return {
    ...boundaryEvent,
    context: {
      llmMessages: [{ role: "user", content, timestamp: 42 }],
      contextEntries: [],
      contextMessages: [],
      pendingMessages: [],
      canContinue: true,
    },
  };
}

function registerPrompt(runtime: HooksRuntime, lane: StopLane): RoutingEntry {
  const entry = {
    ...stopEntry("judge"),
    claudeEvent: lane.event,
    handlerDecl: { type: "prompt", prompt: "Check the result" },
  };
  runtime.setParsedConfig(entry.pluginId, {
    prefix: entry.pluginId,
    installedAt: "2026-01-01T00:00:00.000Z",
    ...entry,
    config: { [lane.event]: [{ hooks: [entry.handlerDecl] }] },
    ifPredicates: new Map(),
  });
  return entry;
}

for (const { lane, childFields } of [
  { lane: STOP_LANE, childFields: {} },
  {
    lane: CHILD_LANE,
    childFields: {
      agent_id: "child-session",
      agent_type: "demo:runner",
      agent_transcript_path: "/sessions/child-session.jsonl",
    },
  },
]) {
  test(`passes the ${lane.event} preview only to the matching prompt`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.currentGeneration();
    const { ctx, pi } = createPromptRegistry(piModel(false));
    const boundary = promptBoundary("private preview");
    const prompt = registerPrompt(runtime, lane);
    const command = { ...stopEntry("command"), claudeEvent: lane.event };
    const http = { ...command, handlerDecl: { type: "http", url: "http://local.test/" } };
    runtime.setRoutingBucket(lane.event, [command, prompt, http]);
    const observed: unknown[] = [];
    const executor: HookExecutor = (entry, event) => {
      observed.push({
        handler: entry.handlerDecl.type,
        event,
        history: entry.promptHistory,
        policy: typeof entry.readHttpLists,
      });
      return Promise.resolve({ kind: "noop" });
    };

    agentEndCacheHandler(runtime, generation)(agentEnd("stop"));

    // act
    const boundaryResult = await beforeSettleHandlerFor(
      runtime,
      generation,
      pi,
      executor,
    )(boundary, ctx, lane);

    // assert
    assert.strictEqual(boundaryResult, undefined);
    const event = { last_assistant_message: "done", stop_hook_active: false, ...childFields };
    assert.deepStrictEqual(observed, [
      { handler: "command", event, history: undefined, policy: "undefined" },
      { handler: "prompt", event, history: boundary.context.llmMessages, policy: "undefined" },
      { handler: "http", event, history: undefined, policy: "function" },
    ]);
    assert.ok(!("promptHistory" in prompt));
  });
}

test("PHRN-15: a child checks its last answer before the runner sees it and uses the verdict once at settlement", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const generation = runtime.currentGeneration();
  const { ctx, pi } = createPromptRegistry(piModel(false));
  const ending = agentEnd("stop");
  const [user, message] = ending.messages;
  assert.ok(message?.role === "assistant");
  Object.assign(ctx, { hasPendingMessages: () => false });
  Object.assign(ctx.sessionManager, { buildSessionProjection: () => ({ messages: [user] }) });
  const checks: unknown[] = [];
  const executor: HookExecutor = (entry) => {
    checks.push(entry.promptHistory);
    return Promise.resolve({ kind: "block", reason: "More detail." });
  };

  runtime.setRoutingBucket("SubagentStop", [registerPrompt(runtime, CHILD_LANE)]);
  const { prepare, takePrepared } = prepareChildStops(
    runtime,
    generation,
    pi,
    () => CHILD_LANE,
    executor,
  );
  const settle = beforeSettleHandlerFor(runtime, generation, pi, executor, takePrepared);

  // act
  // Another handler replaced the message before this one saw it.
  await prepare({ type: "message_end", message: { ...message } }, ctx);
  const beforeEnd = checks.slice();
  agentEndCacheHandler(runtime, generation)(ending);
  const result = await settle(boundaryEvent, ctx, CHILD_LANE);

  // assert
  assert.deepStrictEqual(beforeEnd, [ending.messages]);
  assert.deepStrictEqual(checks, beforeEnd);
  assert.strictEqual(takePrepared(), undefined);
  assert.deepStrictEqual(result, continuation("judge", "More detail."));
});

test("PHRN-15: a child with unfinished work, no identity or a stale bridge runs no early check", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const generation = runtime.currentGeneration();
  const { ctx, pi } = createPromptRegistry(piModel(false));
  const [user, message] = agentEnd("stop").messages;
  assert.ok(user && message?.role === "assistant");
  const { executor, runs } = recordingExecutor({});
  let lane: StopLane | undefined = undefined;
  let pending = false;
  Object.assign(ctx, { hasPendingMessages: () => pending });
  const { prepare, takePrepared } = prepareChildStops(
    runtime,
    generation,
    pi,
    () => lane,
    executor,
  );
  const end = { type: "message_end", message } as const;

  // act
  await prepare(end, ctx);
  lane = CHILD_LANE;
  await prepare(end, ctx);
  runtime.setRoutingBucket("SubagentStop", [subagentStopEntry("guard")]);
  await prepare({ ...end, message: user }, ctx);
  await prepare({ ...end, message: { ...message, stopReason: "aborted" } }, ctx);
  await prepare(
    {
      ...end,
      message: {
        ...message,
        content: [{ type: "toolCall", name: "read", arguments: {}, id: "id" }],
      },
    },
    ctx,
  );
  pending = true;
  await prepare(end, ctx);
  pending = false;
  runtime.advanceGeneration();
  await prepare(end, ctx);

  // assert
  assert.deepStrictEqual(runs, []);
  assert.strictEqual(takePrepared(), undefined);
});

function scriptedBoundary(text: string, provider = "main") {
  const model = { ...piModel(false), provider };
  const registry = createPromptRegistry(model);
  const ending = agentEnd("stop").messages.at(-1);
  assert.ok(ending?.role === "assistant");
  registry.answer.resolve({ ...ending, content: [{ type: "text", text }] });
  return registry;
}

for (const { lane, provider, identify } of [
  { lane: STOP_LANE, provider: "main", identify: (): void => undefined },
  {
    lane: { ...CHILD_LANE, agentId: "session" },
    provider: "child",
    identify: (t: TestContext, runtime: HooksRuntime): void => {
      t.mock.method(runtime, "childIdentityFor", () => ({
        kind: "known",
        agentType: "demo:runner",
        childId: "session",
        root: { sessionId: "parent", transcriptPath: "/unused/root.jsonl" },
      }));
    },
  },
]) {
  test(`delivers eight ${lane.event} prompt blocks and overrides the ninth`, async (t) => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.currentGeneration();
    const host = makeContext();
    identify(t, runtime);

    runtime.setRoutingBucket(lane.event, [registerPrompt(runtime, lane)]);
    const results: unknown[] = [];
    const requests: unknown[] = [];

    // act
    for (let index = 0; index < 9; index++) {
      const { ctx, pi, calls } = scriptedBoundary('{"ok":false,"reason":"try again"}', provider);
      const boundary = promptBoundary(`turn ${index}`);
      agentEndCacheHandler(runtime, generation)(agentEnd("stop"));
      const settle = beforeSettleHandlerFor(runtime, generation, pi, dispatchPromptHook);
      results.push(await settle(boundary, { ...ctx, ...host.ctx }, lane));
      const call = calls[0];
      assert.ok(call);
      const [selected, request] = call;
      const last = request.messages.at(-1)?.content;
      assert.ok(typeof last === "string");
      requests.push([
        selected.provider,
        request.messages[0]?.content,
        last.includes('"stop_hook_active":true'),
      ]);
    }

    // assert
    assert.deepStrictEqual(results, [
      ...Array.from({ length: 8 }, () => continuation("judge", "[Check the result]: try again")),
      undefined,
    ]);
    assert.deepStrictEqual(
      requests,
      Array.from({ length: 9 }, (_, index) => [
        provider,
        JSON.stringify({ role: "user", content: `turn ${index}` }),
        index > 0,
      ]),
    );
    assert.deepStrictEqual(host.notified, [
      ...Array.from({ length: 9 }, () => ({
        text: `${lane.event === "Stop" ? "Stop" : "SubagentStop:demo:runner"} hook reported a problem\n[Check the result]: try again`,
        severity: "warning",
      })),
      {
        text: "Stop hook override cap reached.\n\n`judge`'s Stop hook blocked 8 times in a row; the turn ended despite its active block.",
        severity: "warning",
      },
    ]);
  });
}

for (const [label, answer, expected] of [
  ["met", '{"ok":true}', continuation("sibling", "command feedback")],
  [
    "unmet",
    '{"ok":false}',
    continuation("judge", "[Check the result]: The hook gave no reason.", "command feedback"),
  ],
  ["impossible", '{"ok":false,"impossible":true}', undefined],
] as const) {
  test(`combines a command block with the ${label} Stop condition`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    const generation = runtime.currentGeneration();
    const { ctx, pi } = scriptedBoundary(answer);
    runtime.setRoutingBucket("Stop", [registerPrompt(runtime, STOP_LANE), stopEntry("sibling")]);
    const executor: HookExecutor = (entry, ...args) =>
      entry.handlerDecl.type === "prompt"
        ? dispatchPromptHook(entry, ...args)
        : Promise.resolve({ kind: "block", reason: "command feedback" });
    agentEndCacheHandler(runtime, generation)(agentEnd("stop"));

    // act
    const boundaryResult = await beforeSettleHandlerFor(
      runtime,
      generation,
      pi,
      executor,
    )(promptBoundary("visible"), ctx, STOP_LANE);

    // assert
    assert.deepStrictEqual(boundaryResult, expected);
  });
}

test("shows a safe warning for a malformed answer without continuing Stop", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const generation = runtime.currentGeneration();
  const { ctx, pi } = scriptedBoundary("private answer");
  const host = makeContext();
  runtime.setRoutingBucket("Stop", [registerPrompt(runtime, STOP_LANE)]);
  agentEndCacheHandler(runtime, generation)(agentEnd("stop"));

  // act
  const boundaryResult = await beforeSettleHandlerFor(
    runtime,
    generation,
    pi,
    dispatchPromptHook,
  )(promptBoundary("private turn"), { ...ctx, ...host.ctx }, STOP_LANE);

  // assert
  assert.strictEqual(boundaryResult, undefined);
  assert.deepStrictEqual(host.notified, [
    {
      text: "Stop hook error: judge@catalog prompt hook: The answer was not valid JSON. The hook did not check this action.",
      severity: "error",
    },
  ]);
  assert.doesNotMatch(JSON.stringify(host.notified), /private/);
});

for (const { title, identity, expected } of [
  {
    title: "the main session's failure runs the plugin's and the skill's StopFailure hooks",
    identity: {},
    expected: ["plugin", "skill"],
  },
  {
    title: "a child's failure runs no StopFailure hook of the main session's skills",
    identity: { agent_id: "child-session", agent_type: "demo:runner" },
    expected: ["plugin"],
  },
]) {
  test(`D-RG10-01: ${title}`, async () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.setRoutingBucket("StopFailure", [
      failureEntry("plugin"),
      {
        ...failureEntry("skill"),
        origin: { kind: "skill", skill: "guard", start: 1, group: 0, handler: 0 },
      },
    ]);
    const ran: string[] = [];
    const executor: HookExecutor = (entry) => {
      ran.push(entry.pluginId);
      return Promise.resolve({ kind: "noop" });
    };

    const { ctx } = makeContext();

    // act
    await runStopFailureEvent(
      { error: "unknown", ...identity },
      runtime,
      runtime.currentGeneration(),
      ctx,
      makePi().pi,
      executor,
    );

    // assert
    assert.deepStrictEqual(ran, expected);
  });
}

test("Interrupt observes an external abort and skips a hook stop", async () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("Interrupt", [{ ...stopEntry("watch"), claudeEvent: "Interrupt" }]);
  const events: unknown[] = [];
  const settle = settleHandlerFor(
    runtime,
    runtime.currentGeneration(),
    makePi().pi,
    (_entry, event) => {
      events.push(event);
      return Promise.resolve({ kind: "noop" });
    },
  );
  const event = { ...settledEvent, aborted: true };

  // act
  await settle(event, makeContext().ctx);
  await settle(event, emptyContext);
  runtime.hookStopped = true;
  await settle(event, emptyContext);

  // assert
  assert.deepStrictEqual(events, [
    { source: "user", via: "terminal" },
    { source: "user", via: "client" },
  ]);
});
