import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import {
  modelSelectHandlerFor,
  resumeModelSwitchFor,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { parseNameMatcher } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { createOwnModelSwitches } from "../../../extensions/pi-claude-marketplace/shared/own-model-switch.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";

import type { HookExecutor } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { HooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ExtensionMode,
  ModelSelectEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { OwnModelSwitches } from "../../../extensions/pi-claude-marketplace/shared/own-model-switch.ts";

const pi = {} as ExtensionAPI;

type Model = ModelSelectEvent["model"];

function model(id: string): Model {
  return {
    id,
    name: id,
    api: "anthropic-messages",
    provider: "faux",
    baseUrl: "http://localhost:0",
    input: ["text"],
    cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    reasoning: false,
    contextWindow: 128_000,
    maxTokens: 16_384,
  };
}

// A model with Anthropic's prompt cache lifetimes and prices per million tokens.
function cachedModel(id: string): Model {
  return {
    ...model(id),
    promptCache: { short: 300, long: 3600 },
    cost: { input: 3, output: 15, cacheRead: 0.3, cacheWrite: 3.75 },
  };
}

// The environment of a switch, with no cache retention set.
const NO_RETENTION = {};

function switchTo(
  id: string,
  overrides: Partial<Pick<ModelSelectEvent, "previousModel" | "source">> = {},
): ModelSelectEvent {
  return {
    type: "model_select",
    model: model(id),
    previousModel: model("faux-1"),
    source: "set",
    ...overrides,
  };
}

type Branch = ReturnType<ExtensionContext["sessionManager"]["getBranch"]>;

function contextOf(
  mode: ExtensionMode,
  getContextUsage: ExtensionContext["getContextUsage"] = () => undefined,
  branch: Branch = [],
  models: readonly Model[] = [],
): ExtensionContext {
  return {
    mode,
    getContextUsage,
    modelRegistry: { getAll: () => [...models], getAvailable: () => [...models] },
    sessionManager: { getBranch: () => branch },
  } as unknown as ExtensionContext;
}

const ANSWERED_AT = "2026-12-15T10:00:00.000Z";

// The branch of a session whose model `id` of the faux provider answered at
// `ANSWERED_AT`.
function answeredBy(id: string): Branch {
  const sessionManager = SessionManager.inMemory("/sessions");
  sessionManager.appendMessage({
    role: "assistant",
    content: [],
    api: "anthropic-messages",
    provider: "faux",
    model: id,
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
    },
    stopReason: "stop",
    timestamp: 0,
  });
  return sessionManager.getBranch().map((entry) => ({ ...entry, timestamp: ANSWERED_AT }));
}

function switchEntry(pluginId: string, rawMatcher = ""): RoutingEntry {
  return {
    scope: "user",
    marketplace: "catalog",
    pluginId,
    resolvedSource: asAbsolutePluginRoot("/test/plugin-root"),
    claudeEvent: "PostModelSwitch",
    matcher: parseNameMatcher(rawMatcher),
    rawMatcher,
    handlerDecl: { type: "command", command: `echo ${pluginId}` },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: MATCH_ALL_IF,
    options: resolveOptions(undefined),
  };
}

interface HookCall {
  readonly pluginId: string;
  readonly event: unknown;
}

function recordingExecutor(
  result: () => Promise<HookExecResult> = () => Promise.resolve({ kind: "noop" }),
): { executor: HookExecutor; calls: HookCall[] } {
  const calls: HookCall[] = [];
  const executor: HookExecutor = (entry, event) => {
    calls.push({ pluginId: entry.pluginId, event });
    return result();
  };

  return { executor, calls };
}

function runtimeWith(entries: readonly RoutingEntry[]): HooksRuntime {
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("PostModelSwitch", entries);
  return runtime;
}

async function switchAndYield(
  runtime: HooksRuntime,
  executor: HookExecutor,
  event: ModelSelectEvent,
  ctx: ExtensionContext,
): Promise<unknown> {
  // The handler's own type returns void; the case reads what it returns, so
  // a handler that waits for the hooks shows up as a returned promise.
  const handler: (event: ModelSelectEvent, ctx: ExtensionContext) => unknown =
    modelSelectHandlerFor(pi, runtime, runtime.currentGeneration(), executor, {
      env: NO_RETENTION,
    });
  const returned = handler(event, ctx);
  await setImmediate();
  return returned;
}

test("HEVT-01: an RPC switch starts the bucket with source sdk and the switch in its input", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    switchTo("claude-opus-4-6"),
    contextOf("rpc", () => ({ tokens: 1234, contextWindow: 128_000, percent: 1 })),
  );

  // assert
  assert.deepStrictEqual(calls, [
    {
      pluginId: "watcher",
      event: {
        from_model: "faux-1",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "sdk",
        context_tokens: 1234,
      },
    },
  ]);
});

test("HEVT-01: the handler returns before a hook run settles", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("slow")]);
  const { executor, calls } = recordingExecutor(() => new Promise<HookExecResult>(() => undefined));

  // act
  const returned = await switchAndYield(
    runtime,
    executor,
    switchTo("claude-opus-4-6"),
    contextOf("rpc"),
  );

  // assert
  assert.deepStrictEqual(
    { returned, started: calls.map((call) => call.pluginId) },
    { returned: undefined, started: ["slow"] },
  );
});

test("D-RG3-03: a switch with no previous model and no token count leaves both fields out", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    switchTo("claude-opus-4-6", { previousModel: undefined }),
    contextOf("rpc", () => ({ tokens: null, contextWindow: 128_000, percent: null })),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [{ to_model: "claude-opus-4-6", requested_model: "claude-opus-4-6", source: "sdk" }],
  );
});

test("D-RG3-03: a session with no context usage leaves context_tokens out", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "faux-1",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "sdk",
      },
    ],
  );
});

const USAGE_2000 = (): ReturnType<ExtensionContext["getContextUsage"]> => ({
  tokens: 2000,
  contextWindow: 128_000,
  percent: 2,
});

test("D-RG3-03: a switch to a model with a prompt cache sends its cache lifetime and the estimated write cost", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    { ...switchTo("claude-opus-4-6"), model: cachedModel("claude-opus-4-6") },
    contextOf("rpc", USAGE_2000),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "faux-1",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "sdk",
        context_tokens: 2000,
        cache_ttl: "5m",
        estimated_cache_write_usd: 0.0075,
      },
    ],
  );
});

test("D-RG3-03: under the long retention a switch sends the one-hour lifetime and twice the input rate", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const handler = modelSelectHandlerFor(pi, runtime, runtime.currentGeneration(), executor, {
    env: { PI_CACHE_RETENTION: "long" },
  });

  // act
  handler(
    { ...switchTo("claude-opus-4-6"), model: cachedModel("claude-opus-4-6") },
    contextOf("rpc", USAGE_2000),
  );
  await setImmediate();

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "faux-1",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "sdk",
        context_tokens: 2000,
        cache_ttl: "1h",
        estimated_cache_write_usd: 0.012,
      },
    ],
  );
});

test("D-RG3-03: a switch with unknown context tokens sends the cache lifetime and no estimate", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    { ...switchTo("claude-opus-4-6"), model: cachedModel("claude-opus-4-6") },
    contextOf("rpc"),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "faux-1",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "sdk",
        cache_ttl: "5m",
      },
    ],
  );
});

for (const { label, now, warm } of [
  { label: "within", now: Date.parse(ANSWERED_AT) + 299_999, warm: true },
  { label: "after", now: Date.parse(ANSWERED_AT) + 300_000, warm: false },
]) {
  test(`D-RG3-03: a switch from a model that answered ${label} its cache lifetime reports prompt_cache_warm ${warm}`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("watcher")]);
    const { executor, calls } = recordingExecutor();
    const handler = modelSelectHandlerFor(pi, runtime, runtime.currentGeneration(), executor, {
      clock: () => now,
      env: NO_RETENTION,
    });

    // act
    handler(
      {
        ...switchTo("claude-haiku-4-5"),
        previousModel: cachedModel("claude-opus-4-6"),
      },
      contextOf("rpc", undefined, answeredBy("claude-opus-4-6")),
    );
    await setImmediate();

    // assert
    assert.deepStrictEqual(
      calls.map((call) => call.event),
      [
        {
          from_model: "claude-opus-4-6",
          to_model: "claude-haiku-4-5",
          requested_model: "claude-haiku-4-5",
          source: "sdk",
          prompt_cache_warm: warm,
        },
      ],
    );
  });
}

test("D-RG3-03: a switch from a model with a prompt cache that has not answered reports a cold prompt cache", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    {
      ...switchTo("claude-haiku-4-5"),
      model: cachedModel("claude-haiku-4-5"),
      previousModel: cachedModel("claude-opus-4-6"),
    },
    contextOf("rpc", () => ({ tokens: 0, contextWindow: 128_000, percent: 0 })),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "claude-opus-4-6",
        to_model: "claude-haiku-4-5",
        requested_model: "claude-haiku-4-5",
        source: "sdk",
        context_tokens: 0,
        prompt_cache_warm: false,
        cache_ttl: "5m",
        estimated_cache_write_usd: 0,
      },
    ],
  );
});

/** The model `id` of the plugin agents. */
function agentModel(id: string): Model {
  return { ...model(id), provider: "claude-plugins" };
}

test("D-CPL4-09: a switch to a model of the plugin agents names the real model behind it, with that model's costs", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const branch = answeredBy("claude-haiku-5-5");
  const change = SessionManager.inMemory("/sessions");
  change.appendModelChange("claude-plugins", "opus");

  // act
  await switchAndYield(
    runtime,
    executor,
    { ...switchTo("opus"), model: agentModel("opus"), previousModel: model("claude-haiku-5-5") },
    contextOf(
      "rpc",
      USAGE_2000,
      [...branch, ...change.getBranch()],
      [agentModel("opus"), model("claude-haiku-5-5"), cachedModel("claude-opus-5-6")],
    ),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "claude-haiku-5-5",
        to_model: "claude-opus-5-6",
        requested_model: "claude-opus-5-6",
        source: "sdk",
        context_tokens: 2000,
        cache_ttl: "5m",
        estimated_cache_write_usd: 0.0075,
      },
    ],
  );
});

test("D-CPL4-09: a switch away from a model of the plugin agents names the model that answered on it as the source", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const branch = answeredBy("claude-opus-4-6");
  const change = SessionManager.inMemory("/sessions");
  change.appendModelChange("faux", "claude-haiku-5-5");
  const handler = modelSelectHandlerFor(pi, runtime, runtime.currentGeneration(), executor, {
    clock: () => Date.parse(ANSWERED_AT) + 1000,
    env: NO_RETENTION,
  });

  // act
  handler(
    { ...switchTo("claude-haiku-5-5"), previousModel: agentModel("opus") },
    contextOf(
      "rpc",
      undefined,
      [...branch, ...change.getBranch()],
      [agentModel("opus"), cachedModel("claude-opus-4-6"), model("claude-opus-5-6")],
    ),
  );
  await setImmediate();

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "claude-opus-4-6",
        to_model: "claude-haiku-5-5",
        requested_model: "claude-haiku-5-5",
        source: "sdk",
        prompt_cache_warm: true,
      },
    ],
  );
});

test("D-CPL4-09: a switch to a model of the plugin agents that no model can run starts no hook", async (t) => {
  // arrange
  const diagnostics = captureDebugLog(t);
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    { ...switchTo("opus"), model: agentModel("opus") },
    contextOf("rpc", undefined, [], [agentModel("opus"), model("faux-1")]),
  );

  // assert
  assert.deepStrictEqual(calls, []);
  assert.deepStrictEqual(diagnostics, [
    "[hooks] PostModelSwitch: no model can run the selected one, so no hook runs",
  ]);
});

test("D-CPL4-09: a switch away from a model of the plugin agents that no model can run leaves the source out", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    { ...switchTo("faux-1"), previousModel: agentModel("opus") },
    contextOf("rpc", undefined, [], [agentModel("opus"), model("faux-1")]),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [{ to_model: "faux-1", requested_model: "faux-1", source: "sdk" }],
  );
});

test("D-RG3-01: a target with no canonical name runs every hook", async () => {
  // arrange
  const runtime = runtimeWith([
    switchEntry("named", "claude-opus-4-6"),
    switchEntry("family", "opus"),
    switchEntry("invalid", "claude-(opus"),
    switchEntry("all", "*"),
  ]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(runtime, executor, switchTo("my-gateway-model"), contextOf("rpc"));

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.pluginId),
    ["named", "family", "invalid", "all"],
  );
});

test("D-RG3-01: a named target runs only the hooks whose matcher selects its canonical name", async () => {
  // arrange
  const runtime = runtimeWith([
    switchEntry("canonical", "claude-opus-4-6"),
    switchEntry("id", "us.anthropic.claude-opus-4-6-v1"),
    switchEntry("family", "opus"),
    switchEntry("expression", "^claude-opus"),
    switchEntry("cased", "Claude-Opus-4-6"),
  ]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    switchTo("us.anthropic.claude-opus-4-6-v1"),
    contextOf("rpc"),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.pluginId),
    ["canonical", "expression"],
  );
});

for (const { target, other } of [
  { target: "claude-opus-5-6", other: "claude-opus-5-5" },
  { target: "claude-sonnet-5-6", other: "claude-sonnet-5-5" },
]) {
  test(`D-CPL4-06: a switch to ${target} runs the hook that names it and not one that names ${other}`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("other", other), switchEntry("named", target)]);
    const { executor, calls } = recordingExecutor();

    // act
    await switchAndYield(runtime, executor, switchTo(target), contextOf("rpc"));

    // assert
    assert.deepStrictEqual(
      calls.map((call) => call.pluginId),
      ["named"],
    );
  });
}

test("HEVT-01: a switch with an empty bucket runs no hook and logs nothing", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));

  // assert
  assert.deepStrictEqual({ calls, logged }, { calls: [], logged: [] });
});

for (const [mode, source, expected] of [
  ["tui", "set", "command"],
  ["tui", "cycle", "picker"],
  ["json", "set", "command"],
  ["json", "cycle", "picker"],
  ["print", "set", "command"],
  ["print", "cycle", "picker"],
  ["rpc", "set", "sdk"],
  ["rpc", "cycle", "sdk"],
] as const) {
  test(`D-RG3-04: a ${source} switch in ${mode} mode runs the bucket with source ${expected}`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("watcher")]);
    const { executor, calls } = recordingExecutor();

    // act
    await switchAndYield(
      runtime,
      executor,
      switchTo("claude-opus-4-6", { source }),
      contextOf(mode),
    );

    // assert
    assert.deepStrictEqual(calls, [
      {
        pluginId: "watcher",
        event: {
          from_model: "faux-1",
          to_model: "claude-opus-4-6",
          requested_model: "claude-opus-4-6",
          source: expected,
        },
      },
    ]);
  });
}

for (const mode of ["tui", "json", "print", "rpc"] as const) {
  test(`HEVT-01: a model that Pi restores in ${mode} mode runs no hook`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("watcher")]);
    const { executor, calls } = recordingExecutor();

    // act
    await switchAndYield(
      runtime,
      executor,
      switchTo("claude-opus-4-6", { source: "restore" }),
      contextOf(mode),
    );

    // assert
    assert.deepStrictEqual(calls, []);
  });
}

test("NFR-2: a rejected hook run is logged and leaves the handler", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([switchEntry("broken")]);
  const { executor } = recordingExecutor(() => Promise.reject(new Error("spawn failed")));

  // act
  const returned = await switchAndYield(
    runtime,
    executor,
    switchTo("claude-opus-4-6"),
    contextOf("rpc"),
  );
  await setImmediate();

  // assert
  assert.deepStrictEqual(
    { returned, logged },
    { returned: undefined, logged: ["[hooks] PostModelSwitch: hook run failed: spawn failed"] },
  );
});

test("NFR-2: a failure while building the hook input is logged and leaves the handler", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const failingUsage = (): never => {
    throw new Error("usage unavailable");
  };

  // act
  const returned = await switchAndYield(
    runtime,
    executor,
    switchTo("claude-opus-4-6"),
    contextOf("rpc", failingUsage),
  );

  // assert
  assert.deepStrictEqual(
    { returned, calls, logged },
    {
      returned: undefined,
      calls: [],
      logged: ["[hooks] PostModelSwitch: dispatch failed: usage unavailable"],
    },
  );
});

test("HEVT-01: a handler of an earlier bridge generation runs no hook", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const handler = modelSelectHandlerFor(pi, runtime, runtime.currentGeneration(), executor);
  runtime.advanceGeneration();
  runtime.setRoutingBucket("PostModelSwitch", [switchEntry("watcher")]);

  // act
  handler(switchTo("claude-opus-4-6"), contextOf("rpc"));
  await setImmediate();

  // assert
  assert.deepStrictEqual(calls, []);
});

function resultsByPlugin(results: Readonly<Record<string, HookExecResult>>): HookExecutor {
  return (entry) => Promise.resolve(results[entry.pluginId] ?? { kind: "noop" });
}

test("D-RG3-05: a switch puts its hooks' context values in the slot in routing order", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("first"), switchEntry("blank"), switchEntry("second")]);
  const executor = resultsByPlugin({
    first: { kind: "mutate", additionalContext: "first context" },
    blank: { kind: "noop", additionalContext: "" },
    second: { kind: "block", reason: "no", additionalContext: "second context" },
  });

  // act
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));

  // assert
  assert.deepStrictEqual(await runtime.peekModelSwitchSlot()?.run, [
    "first context",
    "second context",
  ]);
});

test("D-RG3-05: a later switch replaces the slot of an earlier one", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor } = recordingExecutor(() =>
    Promise.resolve({ kind: "mutate", additionalContext: "context" }),
  );
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));
  const earlier = runtime.peekModelSwitchSlot();

  // act
  await switchAndYield(runtime, executor, switchTo("claude-haiku-4-5"), contextOf("rpc"));

  // assert
  const later = runtime.peekModelSwitchSlot();
  assert.deepStrictEqual(
    { replaced: later !== undefined && later !== earlier, values: await later?.run },
    { replaced: true, values: ["context"] },
  );
});

test("NFR-2: a rejected hook run leaves a slot with no context", async (t) => {
  // arrange
  captureDebugLog(t);
  const runtime = runtimeWith([switchEntry("broken")]);
  const { executor } = recordingExecutor(() => Promise.reject(new Error("spawn failed")));

  // act
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));

  // assert
  assert.deepStrictEqual(await runtime.peekModelSwitchSlot()?.run, []);
});

test("D-RG3-05: a restored model leaves the slot empty", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor } = recordingExecutor();

  // act
  await switchAndYield(
    runtime,
    executor,
    switchTo("claude-opus-4-6", { source: "restore" }),
    contextOf("rpc"),
  );

  // assert
  assert.strictEqual(runtime.peekModelSwitchSlot(), undefined);
});

test("D-RG3-05: a switch with an empty bucket leaves the slot empty", async () => {
  // arrange
  const runtime = runtimeWith([]);
  const { executor } = recordingExecutor();

  // act
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));

  // assert
  assert.strictEqual(runtime.peekModelSwitchSlot(), undefined);
});

test("D-RG3-05: a switch with an empty bucket empties the slot of an earlier switch", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor } = recordingExecutor(() =>
    Promise.resolve({ kind: "mutate", additionalContext: "earlier" }),
  );
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));
  runtime.setRoutingBucket("PostModelSwitch", []);

  // act
  await switchAndYield(runtime, executor, switchTo("claude-haiku-4-5"), contextOf("rpc"));

  // assert
  assert.strictEqual(runtime.peekModelSwitchSlot(), undefined);
});

test("D-RG3-05: a switch whose input fails to build empties the slot of an earlier switch", async (t) => {
  // arrange
  captureDebugLog(t);
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor } = recordingExecutor(() =>
    Promise.resolve({ kind: "mutate", additionalContext: "earlier" }),
  );
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));
  const failingUsage = (): never => {
    throw new Error("usage unavailable");
  };

  // act
  await switchAndYield(
    runtime,
    executor,
    switchTo("claude-haiku-4-5"),
    contextOf("rpc", failingUsage),
  );

  // assert
  assert.strictEqual(runtime.peekModelSwitchSlot(), undefined);
});

test("D-RG3-05: a restored model keeps the slot of an earlier switch", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor } = recordingExecutor(() =>
    Promise.resolve({ kind: "mutate", additionalContext: "earlier" }),
  );
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));
  const earlier = runtime.peekModelSwitchSlot();

  // act
  await switchAndYield(
    runtime,
    executor,
    switchTo("claude-haiku-4-5", { source: "restore" }),
    contextOf("rpc"),
  );

  // assert
  assert.strictEqual(runtime.peekModelSwitchSlot(), earlier);
});

// Switches with the mark `ownSwitches` in the handler's options and waits a
// turn, so a hook run that the switch started has called the executor.
async function switchWithMark(
  runtime: HooksRuntime,
  executor: HookExecutor,
  event: ModelSelectEvent,
  ownSwitches: OwnModelSwitches,
): Promise<void> {
  modelSelectHandlerFor(pi, runtime, runtime.currentGeneration(), executor, {
    env: NO_RETENTION,
    ownSwitches,
  })(event, contextOf("rpc"));
  await setImmediate();
}

// A mark that holds the faux model `id`.
function markHolding(id: string): OwnModelSwitches {
  const ownSwitches = createOwnModelSwitches();
  ownSwitches.begin({ provider: "faux", id });
  return ownSwitches;
}

test("D-RG7-05: a switch to the model that the mark holds starts no hook run", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchWithMark(
    runtime,
    executor,
    switchTo("claude-haiku-5-5"),
    markHolding("claude-haiku-5-5"),
  );

  // assert
  assert.deepStrictEqual(
    { calls, slot: runtime.peekModelSwitchSlot() },
    { calls: [], slot: undefined },
  );
});

test("D-RG7-05: while the mark holds a skill's model, a user's pick of that model from another model starts no hook run", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await switchWithMark(
    runtime,
    executor,
    switchTo("claude-haiku-5-5", { previousModel: model("claude-opus-5-5"), source: "cycle" }),
    markHolding("claude-haiku-5-5"),
  );

  // assert
  assert.deepStrictEqual(
    { calls, slot: runtime.peekModelSwitchSlot() },
    { calls: [], slot: undefined },
  );
});

test("D-RG7-05: a switch after the mark ended starts the hooks", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const ownSwitches = markHolding("claude-haiku-5-5");
  ownSwitches.end({ provider: "faux", id: "claude-haiku-5-5" });

  // act
  await switchWithMark(runtime, executor, switchTo("claude-haiku-5-5"), ownSwitches);

  // assert
  assert.deepStrictEqual(
    calls.map(({ pluginId }) => pluginId),
    ["watcher"],
  );
});

for (const { label, target } of [
  { label: "another provider and id", target: { ...model("claude-opus-5-5"), provider: "other" } },
  { label: "the same provider and another id", target: model("claude-opus-5-5") },
  {
    label: "another provider and the same id",
    target: { ...model("claude-haiku-5-5"), provider: "other" },
  },
]) {
  test(`D-RG7-05: while the mark holds a skill's model, a switch to ${label} starts the hooks`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("watcher")]);
    const { executor, calls } = recordingExecutor();

    // act
    await switchWithMark(
      runtime,
      executor,
      { ...switchTo("claude-opus-5-5"), model: target },
      markHolding("claude-haiku-5-5"),
    );

    // assert
    assert.deepStrictEqual(
      calls.map(({ pluginId }) => pluginId),
      ["watcher"],
    );
  });
}

test("D-RG7-05: an own switch after a user's switch keeps the slot of the user's switch", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor } = recordingExecutor(() =>
    Promise.resolve({ kind: "mutate", additionalContext: "user switch" }),
  );
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));
  const users = runtime.peekModelSwitchSlot();

  // act
  await switchWithMark(
    runtime,
    executor,
    switchTo("claude-haiku-5-5"),
    markHolding("claude-haiku-5-5"),
  );

  // assert
  const slot = runtime.peekModelSwitchSlot();
  assert.deepStrictEqual(
    { kept: slot !== undefined && slot === users, values: await slot?.run },
    { kept: true, values: ["user switch"] },
  );
});

// An RPC context and a Pi API that capture the hook notices a switch shows.
function noticeHost(): {
  readonly context: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly capture: ReturnType<typeof createJsonCapture>;
} {
  const capture = createJsonCapture();
  const context = Object.defineProperties(contextOf("rpc"), {
    ui: { get: () => capture.ui },
  });
  const host = { appendEntry: capture.entrySink.appendEntry } as unknown as ExtensionAPI;
  return { context, pi: host, capture };
}

// The texts of the hook notices `capture` holds.
function noticeTexts(capture: ReturnType<typeof createJsonCapture>): unknown[] {
  return capture.entries.map(({ payload }) => (payload as { readonly text?: unknown }).text);
}

// Switches to `id` with `host`'s Pi API and waits for the switch's hook run.
async function switchWithNotices(
  runtime: HooksRuntime,
  executor: HookExecutor,
  id: string,
  host: ReturnType<typeof noticeHost>,
): Promise<void> {
  modelSelectHandlerFor(
    host.pi,
    runtime,
    runtime.currentGeneration(),
    executor,
  )(switchTo(id), host.context);
  await runtime.peekModelSwitchSlot()?.run;
}

for (const [target, notice] of [
  ["us.anthropic.claude-opus-4-6-v1", "PostModelSwitch:claude-opus-4-6 says: switched"],
  ["my-gateway-model", "PostModelSwitch says: switched"],
] as const) {
  test(`HEVT-03: a switch to ${target} shows its hooks' system message as "${notice}"`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("speaker")]);
    const { executor } = recordingExecutor(() =>
      Promise.resolve({ kind: "noop", systemMessage: "switched" }),
    );
    const host = noticeHost();

    // act
    await switchWithNotices(runtime, executor, target, host);

    // assert
    assert.deepStrictEqual(noticeTexts(host.capture), [notice]);
    host.capture.assertValid();
  });
}

test("D-RG3-05: a hook that answers continue false shows nothing and logs one line", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([switchEntry("stopper")]);
  const { executor } = recordingExecutor(() =>
    Promise.resolve({ kind: "stop", stopReason: "halt" }),
  );
  const host = noticeHost();

  // act
  await switchWithNotices(runtime, executor, "claude-opus-4-6", host);

  // assert
  assert.deepStrictEqual(
    { notices: noticeTexts(host.capture), logged },
    { notices: [], logged: ["[hooks] PostModelSwitch: 1 continue false answer(s) ignored"] },
  );
});

test("HEVT-03: a run whose bridge generation went stale shows no notice", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("speaker")]);
  const { executor } = recordingExecutor(() => {
    runtime.advanceGeneration();
    return Promise.resolve({ kind: "noop", systemMessage: "late" });
  });
  const host = noticeHost();

  // act
  await switchWithNotices(runtime, executor, "claude-opus-4-6", host);

  // assert
  assert.deepStrictEqual(noticeTexts(host.capture), []);
});

// A session that switched to `claude-opus-4-6` and resumed on it, with the
// context usage `getContextUsage` gives and the models `scoped` names.
function resumedContext(
  getContextUsage: ExtensionContext["getContextUsage"] = () => undefined,
  scoped: readonly string[] = [],
  models: readonly Model[] = [model("faux-1"), model("claude-opus-4-6")],
): ExtensionContext {
  const sessionManager = SessionManager.inMemory("/sessions");
  sessionManager.appendModelChange("faux", "faux-1");
  sessionManager.appendModelChange("faux", "claude-opus-4-6");
  return {
    mode: "rpc",
    sessionManager,
    model: model("claude-opus-4-6"),
    scopedModels: scoped.map((id) => ({ model: model(id) })),
    modelRegistry: {
      find: (provider: string, id: string) =>
        models.find((candidate) => candidate.provider === provider && candidate.id === id),
      hasConfiguredAuth: () => true,
      getAll: () => [...models],
      getAvailable: () => [...models],
    },
    getContextUsage,
  } as unknown as ExtensionContext;
}

// A Pi API whose settings name `defaultModel` of the faux provider.
function settingsPi(defaultModel: string): ExtensionAPI {
  return {
    getSettings: () => ({ defaultProvider: "faux", defaultModel }),
  } as unknown as ExtensionAPI;
}

async function resumeAndYield(
  host: ExtensionAPI,
  runtime: HooksRuntime,
  executor: HookExecutor,
  ctx: ExtensionContext,
): Promise<unknown> {
  const check: (ctx: ExtensionContext) => unknown = resumeModelSwitchFor(
    host,
    runtime,
    runtime.currentGeneration(),
    executor,
    { env: NO_RETENTION },
  );
  const returned = check(ctx);
  await setImmediate();
  return returned;
}

test("D-RG3-04: a resumed session on another model runs the bucket with source resume from the fresh model", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor(() =>
    Promise.resolve({ kind: "mutate", additionalContext: "resumed" }),
  );

  // act
  const returned = await resumeAndYield(
    settingsPi("faux-1"),
    runtime,
    executor,
    resumedContext(() => ({ tokens: 13, contextWindow: 128_000, percent: 1 })),
  );

  // assert
  assert.deepStrictEqual(
    { returned, calls, values: await runtime.peekModelSwitchSlot()?.run },
    {
      returned: undefined,
      calls: [
        {
          pluginId: "watcher",
          event: {
            from_model: "faux-1",
            to_model: "claude-opus-4-6",
            requested_model: "claude-opus-4-6",
            source: "resume",
            context_tokens: 13,
          },
        },
      ],
      values: ["resumed"],
    },
  );
});

test("D-RG14-05: HTTP and MCP tool hooks wait for an explicit switch after a model restore", async () => {
  // arrange
  const runtime = runtimeWith([
    {
      ...switchEntry("remote"),
      handlerDecl: { type: "http", url: "http://127.0.0.1:1/switch" },
    },
    {
      ...switchEntry("tool"),
      handlerDecl: { type: "mcp_tool", server: "guard", tool: "switched" },
    },
  ]);
  const { executor, calls } = recordingExecutor();

  // act
  await resumeAndYield(settingsPi("faux-1"), runtime, executor, resumedContext());
  const restored = runtime.peekModelSwitchSlot();
  await switchAndYield(runtime, executor, switchTo("claude-opus-4-6"), contextOf("rpc"));

  // assert
  assert.strictEqual(restored, undefined);
  const switched = {
    from_model: "faux-1",
    to_model: "claude-opus-4-6",
    requested_model: "claude-opus-4-6",
    source: "sdk",
  };
  assert.deepStrictEqual(calls, [
    { pluginId: "remote", event: switched },
    { pluginId: "tool", event: switched },
  ]);
});

test("D-RG3-03: a resumed session's input carries the cost fields of both models", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const ctx: ExtensionContext = {
    ...resumedContext(USAGE_2000, [], [cachedModel("faux-1"), cachedModel("claude-opus-4-6")]),
    model: cachedModel("claude-opus-4-6"),
  };

  // act
  await resumeAndYield(settingsPi("faux-1"), runtime, executor, ctx);

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "faux-1",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "resume",
        context_tokens: 2000,
        prompt_cache_warm: false,
        cache_ttl: "5m",
        estimated_cache_write_usd: 0.0075,
      },
    ],
  );
});

test("D-RG3-04: with scoped models a resumed session switches from the first scoped model", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await resumeAndYield(
    settingsPi("faux-1"),
    runtime,
    executor,
    resumedContext(undefined, ["claude-haiku-4-5", "claude-opus-4-6"]),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [
      {
        from_model: "claude-haiku-4-5",
        to_model: "claude-opus-4-6",
        requested_model: "claude-opus-4-6",
        source: "resume",
      },
    ],
  );
});

/** A session that resumed on the plugin agents' model `opus`, with the models `real` beside it. */
function resumedOnAgentModel(real: readonly Model[]): ExtensionContext {
  const sessionManager = SessionManager.inMemory("/sessions");
  sessionManager.appendModelChange("claude-plugins", "opus");
  return {
    ...resumedContext(undefined, [], [agentModel("opus"), agentModel("haiku"), ...real]),
    sessionManager,
    model: agentModel("opus"),
  };
}

// A Pi API whose settings name the plugin agents' model `id`.
function agentSettingsPi(id: string): ExtensionAPI {
  return {
    getSettings: () => ({ defaultProvider: "claude-plugins", defaultModel: id }),
  } as unknown as ExtensionAPI;
}

for (const { label, host, from } of [
  { label: "from another model", host: settingsPi("faux-1"), from: { from_model: "faux-1" } },
  {
    label: "from a model of the plugin agents",
    host: agentSettingsPi("haiku"),
    from: { from_model: "claude-haiku-5-5" },
  },
]) {
  test(`D-CPL4-09: a session that resumes on a model of the plugin agents ${label} names the real models`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("watcher")]);
    const { executor, calls } = recordingExecutor();
    const ctx = resumedOnAgentModel([
      model("faux-1"),
      model("claude-opus-5-6"),
      model("claude-haiku-5-5"),
    ]);

    // act
    await resumeAndYield(host, runtime, executor, ctx);

    // assert
    assert.deepStrictEqual(
      calls.map((call) => call.event),
      [
        {
          ...from,
          to_model: "claude-opus-5-6",
          requested_model: "claude-opus-5-6",
          source: "resume",
        },
      ],
    );
  });
}

test("D-CPL4-09: a resumed session leaves out a fresh model of the plugin agents that no model can run", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await resumeAndYield(
    agentSettingsPi("haiku"),
    runtime,
    executor,
    resumedOnAgentModel([model("claude-opus-5-6")]),
  );

  // assert
  assert.deepStrictEqual(
    calls.map((call) => call.event),
    [{ to_model: "claude-opus-5-6", requested_model: "claude-opus-5-6", source: "resume" }],
  );
});

for (const { label, host, real } of [
  {
    label: "whose real model is the one a fresh start uses",
    host: settingsPi("claude-opus-5-6"),
    real: [model("claude-opus-5-6")],
  },
  {
    label: "that no model can run",
    host: settingsPi("faux-1"),
    real: [model("faux-1")],
  },
]) {
  test(`D-CPL4-09: a session that resumes on a model of the plugin agents ${label} runs no hook`, async () => {
    // arrange
    const runtime = runtimeWith([switchEntry("watcher")]);
    const { executor, calls } = recordingExecutor();

    // act
    await resumeAndYield(host, runtime, executor, resumedOnAgentModel(real));

    // assert
    assert.deepStrictEqual(calls, []);
  });
}

test("D-RG3-04: the resume check returns before the hook run settles", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("slow")]);
  const { executor, calls } = recordingExecutor(() => new Promise<HookExecResult>(() => undefined));

  // act
  const returned = await resumeAndYield(settingsPi("faux-1"), runtime, executor, resumedContext());

  // assert
  assert.deepStrictEqual(
    { returned, started: calls.map((call) => call.pluginId) },
    { returned: undefined, started: ["slow"] },
  );
});

test("HEVT-01: a resumed session on the model a fresh start uses runs no hook and leaves the slot empty", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();

  // act
  await resumeAndYield(settingsPi("claude-opus-4-6"), runtime, executor, resumedContext());

  // assert
  assert.deepStrictEqual(
    { calls, slot: runtime.peekModelSwitchSlot() },
    { calls: [], slot: undefined },
  );
});

test("D-RG3-04: with no routed hook the resume check reads nothing", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([]);
  const { executor, calls } = recordingExecutor();
  const unreadable = {
    getSettings: (): never => {
      throw new Error("settings read");
    },
  } as unknown as ExtensionAPI;

  // act
  await resumeAndYield(unreadable, runtime, executor, resumedContext());

  // assert
  assert.deepStrictEqual({ calls, logged }, { calls: [], logged: [] });
});

test("NFR-2: a failure while reading a stale context is logged and leaves the resume check", async (t) => {
  // arrange
  const logged = captureDebugLog(t);
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const stale = {
    getSettings: (): never => {
      throw new Error("stale context");
    },
  } as unknown as ExtensionAPI;

  // act
  const returned = await resumeAndYield(stale, runtime, executor, resumedContext());

  // assert
  assert.deepStrictEqual(
    { returned, calls, logged },
    {
      returned: undefined,
      calls: [],
      logged: ["[hooks] PostModelSwitch: resume check failed: stale context"],
    },
  );
});

test("HEVT-01: a resume check of an earlier bridge generation runs no hook", async () => {
  // arrange
  const runtime = runtimeWith([switchEntry("watcher")]);
  const { executor, calls } = recordingExecutor();
  const check = resumeModelSwitchFor(
    settingsPi("faux-1"),
    runtime,
    runtime.currentGeneration(),
    executor,
  );
  runtime.advanceGeneration();
  runtime.setRoutingBucket("PostModelSwitch", [switchEntry("watcher")]);

  // act
  check(resumedContext());
  await setImmediate();

  // assert
  assert.deepStrictEqual(calls, []);
});
