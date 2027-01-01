import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";

import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";

import type {
  ChildLike,
  TimerLadder,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-timer.ts";
import type { McpServerEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/mcp-server-table.ts";
import type {
  CacheEntry,
  PendingFollowUpContext,
  PendingPromptContext,
  RoutingEntry,
  SkillHookShare,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type {
  ChildReports,
  ForegroundChild,
  HooksHost,
  HooksRuntime,
  HooksRuntimeChildEntry,
  SkillHookChange,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { McpToolIdentity } from "../../../extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts";
import type {
  AssistantMessage,
  BeforeAgentStartEvent,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

function cacheEntry(pluginId: string): CacheEntry {
  return {
    scope: "project",
    marketplace: "catalog",
    pluginId,
    prefix: pluginId,
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot(`/plugins/${pluginId}`),
    config: {
      PreToolUse: [
        {
          hooks: [{ type: "command", command: `echo ${pluginId}` }],
        },
      ],
    },
    ifPredicates: new Map([["PreToolUse|0|0", { kind: "match-all" }]]),
    options: resolveOptions(undefined),
  };
}

function routingEntry(pluginId: string, declarationIndex: number): RoutingEntry {
  return {
    scope: "project",
    marketplace: "catalog",
    pluginId,
    resolvedSource: asAbsolutePluginRoot(`/plugins/${pluginId}`),
    claudeEvent: "PreToolUse",
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: { type: "command", command: `echo ${pluginId}` },
    declarationIndex,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  };
}

function assistantMessage(text: string): AssistantMessage {
  return {
    role: "assistant",
    content: [{ type: "text", text }],
    api: "anthropic-messages",
    provider: "anthropic",
    model: "test-model",
    usage: {
      input: 0,
      output: 0,
      cacheRead: 0,
      cacheWrite: 0,
      totalTokens: 0,
      cost: {
        input: 0,
        output: 0,
        cacheRead: 0,
        cacheWrite: 0,
        total: 0,
      },
    },
    stopReason: "stop",
    timestamp: 1,
  };
}

function runtimeChildEntry(
  dispatchId: string,
  pid: number,
  calls: string[],
  loc: ReturnType<typeof locationsFor>,
): HooksRuntimeChildEntry {
  const child = {
    kill(signal?: NodeJS.Signals): boolean {
      calls.push(`kill:${dispatchId}:${signal ?? "none"}`);
      return true;
    },
  } satisfies ChildLike;
  const ladder = {
    cancel(): void {
      calls.push(`cancel:${dispatchId}`);
    },
    fired(): boolean {
      return false;
    },
  } satisfies TimerLadder;

  return {
    dispatchId,
    pid,
    scope: "project",
    marketplace: "catalog",
    pluginId: `plugin-${dispatchId}`,
    claudeEvent: "PreToolUse",
    spawnedAt: `2026-09-07T00:00:0${pid}.000Z`,
    rewakeMessage: undefined,
    rewakeSummary: undefined,
    child,
    ladder,
    stdout: { text: () => "" },
    stderr: { text: () => "" },
    capturedGeneration: 1,
    loc,
  };
}

for (const { title, records, expected } of [
  { title: "no answer was recorded", records: [], expected: false },
  { title: "Pi trusts the project", records: [["/work", true]], expected: true },
  { title: "Pi does not trust the project", records: [["/work", false]], expected: false },
  { title: "Pi trusts only another project", records: [["/other", true]], expected: false },
  {
    title: "a later answer for the project says no",
    records: [
      ["/work", true],
      ["/work", false],
    ],
    expected: false,
  },
] as const) {
  test(`D-LOC-01: the project is trusted only by the last recorded answer for it when ${title}`, () => {
    // arrange
    const runtime = createHooksRuntime();

    // act
    for (const [cwd, trusted] of records) {
      runtime.recordProjectTrust(cwd, trusted);
    }

    // assert
    assert.strictEqual(runtime.isProjectTrusted("/work"), expected);
  });
}

test("an agent check belongs to one runtime generation", () => {
  // arrange
  const runtime = createHooksRuntime();
  const first = runtime.agentCheckSignal;
  const other = createHooksRuntime();

  // act
  runtime.advanceGeneration();
  const next = runtime.agentCheckSignal;
  const renewed = !next.aborted;
  runtime.cancelAgentChecks();

  // assert
  assert.strictEqual(first.aborted, true);
  assert.notStrictEqual(first, next);
  assert.strictEqual(renewed, true);
  assert.strictEqual(next.aborted, true);
  assert.strictEqual(runtime.agentCheckSignal, next);
  assert.strictEqual(other.agentCheckSignal.aborted, false);
});

test("agent check options belong to the load that supplied them", () => {
  // arrange
  const acquireAgentGuard = () => undefined;

  // act
  const runtime = createHooksRuntime({ acquireAgentGuard });
  const child = createHooksRuntime({ backgroundChild: true });

  // assert
  assert.strictEqual(runtime.acquireAgentGuard, acquireAgentGuard);
  assert.strictEqual(runtime.backgroundChild, false);
  assert.strictEqual(child.backgroundChild, true);
  assert.strictEqual(child.acquireAgentGuard, undefined);
});

test("keeps every state family isolated between runtime instances", () => {
  // arrange
  const firstRuntime = createHooksRuntime();
  const secondRuntime = createHooksRuntime();
  const firstCacheEntry = cacheEntry("first-plugin");
  const firstRoutingEntry = routingEntry("first-plugin", 0);
  const firstPendingEntry = {
    context: "first context",
    pluginId: "first-plugin",
    marketplace: "catalog",
    scope: "project",
    event: "UserPromptSubmit",
  } satisfies PendingPromptContext;
  const calls: string[] = [];
  const loc = locationsFor("project", "/workspace");
  const childEntry = runtimeChildEntry("dispatch-first", 1, calls, loc);

  // act
  firstRuntime.advanceGeneration();
  firstRuntime.setParsedConfig("first-key", firstCacheEntry);
  firstRuntime.setRoutingBucket("PreToolUse", [firstRoutingEntry]);
  firstRuntime.appendPendingPromptContext(firstPendingEntry);
  firstRuntime.recordLastAssistant(assistantMessage("first message"));
  firstRuntime.recordStopReentry();
  firstRuntime.holdStopReason("first reason");
  firstRuntime.registerChild(childEntry);
  const secondState = {
    generation: secondRuntime.currentGeneration(),
    parsed: Array.from(secondRuntime.parsedConfigEntries()),
    routes: Array.from(secondRuntime.routingTableEntries()),
    promptPending: secondRuntime.pendingPromptContextEntries(),
    assistant: secondRuntime.takeLastAssistant(),
    stopHookActive: secondRuntime.isStopHookActive(),
    stopReason: secondRuntime.takeHeldStopReason(),
    pidEntries: secondRuntime.pidTableEntries(loc),
    child: secondRuntime.takeChild("dispatch-first"),
  };

  // assert
  assert.deepStrictEqual(secondState, {
    generation: 0,
    parsed: [],
    routes: [],
    promptPending: [],
    assistant: undefined,
    stopHookActive: false,
    stopReason: undefined,
    pidEntries: [],
    child: undefined,
  });
  assert.deepStrictEqual(calls, []);
});

test("D-RG10-03: numbers the skill hook starts of one load from 1, and of a new load from 1 again", () => {
  // arrange
  const firstRuntime = createHooksRuntime();
  const secondRuntime = createHooksRuntime();

  // act
  const firstStarts = [
    firstRuntime.nextSkillHookStart(),
    firstRuntime.nextSkillHookStart(),
    firstRuntime.nextSkillHookStart(),
  ];
  const secondStarts = [secondRuntime.nextSkillHookStart(), secondRuntime.nextSkillHookStart()];

  // assert
  assert.deepStrictEqual(
    { firstStarts, secondStarts },
    { firstStarts: [1, 2, 3], secondStarts: [1, 2] },
  );
});

test("D-RG10-02: counts the plugin hook drops of one load from 0, apart from another load", () => {
  // arrange
  const firstRuntime = createHooksRuntime();
  const secondRuntime = createHooksRuntime();

  // act
  firstRuntime.countPluginHookDrop();
  firstRuntime.countPluginHookDrop();

  // assert
  assert.deepStrictEqual([firstRuntime.pluginHookDrops(), secondRuntime.pluginHookDrops()], [2, 0]);
});

test("D-RG10-01: keeps the skill hook shares of one runtime out of another", () => {
  // arrange
  const firstRuntime = createHooksRuntime();
  const secondRuntime = createHooksRuntime();
  const share = {
    ...cacheEntry("skill-plugin"),
    counts: { hooks: 1, matcherCharacters: 0 },
    skill: "review",
    start: firstRuntime.nextSkillHookStart(),
    spent: new Set<string>(),
  } satisfies SkillHookShare;

  // act
  firstRuntime.skillHookShares.set("skill-key", share);

  // assert
  assert.deepStrictEqual(Array.from(firstRuntime.skillHookShares), [["skill-key", share]]);
  assert.deepStrictEqual(Array.from(secondRuntime.skillHookShares), []);
});

test("preserves replacement order and returns collection snapshots", () => {
  // arrange
  const runtime = createHooksRuntime();
  const firstCacheEntry = cacheEntry("first-plugin");
  const replacementCacheEntry = cacheEntry("replacement-plugin");
  const firstRoute = routingEntry("first-plugin", 0);
  const secondRoute = routingEntry("second-plugin", 1);

  // act
  runtime.setParsedConfig("first-key", firstCacheEntry);
  runtime.setParsedConfig("second-key", cacheEntry("second-plugin"));
  runtime.setParsedConfig("first-key", replacementCacheEntry);
  runtime.deleteParsedConfig("missing-key");
  const parsedSnapshot = runtime.parsedConfigEntries();
  runtime.deleteParsedConfig("second-key");
  runtime.setRoutingBucket("PreToolUse", [firstRoute, secondRoute]);
  const bucketSnapshot = runtime.getRoutingBucket("PreToolUse");
  const tableSnapshot = runtime.routingTableEntries();
  runtime.setRoutingBucket("PreToolUse", [secondRoute]);

  // assert
  assert.deepStrictEqual(Array.from(parsedSnapshot), [
    ["first-key", replacementCacheEntry],
    ["second-key", cacheEntry("second-plugin")],
  ]);
  assert.deepStrictEqual(Array.from(runtime.parsedConfigEntries()), [
    ["first-key", replacementCacheEntry],
  ]);
  assert.deepStrictEqual(bucketSnapshot, [firstRoute, secondRoute]);
  assert.deepStrictEqual(Array.from(tableSnapshot), [["PreToolUse", [firstRoute, secondRoute]]]);
  assert.deepStrictEqual(runtime.getRoutingBucket("PreToolUse"), [secondRoute]);
  assert.deepStrictEqual(runtime.getRoutingBucket("SessionEnd"), []);
});

test("disableAllHooks hides routes across rebuilds until hooks resume", () => {
  // arrange
  const runtime = createHooksRuntime();
  const first = routingEntry("first", 0);
  const second = routingEntry("second", 1);
  runtime.setRoutingBucket("PreToolUse", [first]);

  // act
  runtime.setHooksDisabled(true);
  const disabled = runtime.getRoutingBucket("PreToolUse");
  runtime.setRoutingBucket("PreToolUse", [second]);
  const rebuilt = runtime.getRoutingBucket("PreToolUse");
  runtime.setHooksDisabled(false);
  const restored = runtime.getRoutingBucket("PreToolUse");

  // assert
  assert.deepStrictEqual(disabled, []);
  assert.deepStrictEqual(rebuilt, []);
  assert.deepStrictEqual(restored, [second]);
});

test("D-RG14-05: only a real turn enables HTTP and MCP tool SessionEnd hooks in its runtime", () => {
  // arrange
  const runtime = createHooksRuntime();
  const other = createHooksRuntime();
  const first: RoutingEntry = { ...routingEntry("first", 0), claudeEvent: "SessionEnd" };
  const remote: RoutingEntry = {
    ...routingEntry("remote", 1),
    claudeEvent: "SessionEnd",
    handlerDecl: { type: "http", url: "http://127.0.0.1:1/end" },
  };
  const tool: RoutingEntry = {
    ...routingEntry("tool", 2),
    claudeEvent: "SessionEnd",
    handlerDecl: { type: "mcp_tool", server: "guard", tool: "end" },
  };
  const last: RoutingEntry = { ...routingEntry("last", 3), claudeEvent: "SessionEnd" };
  const entries = [first, remote, tool, last];
  runtime.setRoutingBucket("SessionEnd", entries);
  other.setRoutingBucket("SessionEnd", entries);
  const stops: RoutingEntry[] = [
    { ...remote, claudeEvent: "Stop" },
    { ...tool, claudeEvent: "Stop" },
  ];
  runtime.setRoutingBucket("Stop", stops);

  // act
  runtime.recordUserInput();
  runtime.recordRunStart(true);
  const afterRewake = runtime.getRoutingBucket("SessionEnd");
  const otherEvent = runtime.getRoutingBucket("Stop");
  runtime.recordRunStart(false);
  runtime.recordRunStart(true);
  const afterTurn = runtime.getRoutingBucket("SessionEnd");
  const otherSession = other.getRoutingBucket("SessionEnd");
  runtime.startSession({ getSessionId: () => "next" }, "new");

  // assert
  assert.deepStrictEqual(afterRewake, [first, last]);
  assert.deepStrictEqual(otherEvent, stops);
  assert.deepStrictEqual(afterTurn, entries);
  assert.deepStrictEqual(runtime.getRoutingBucket("SessionEnd"), [first, last]);
  assert.deepStrictEqual(otherSession, [first, last]);
  assert.deepStrictEqual(other.routingTableEntries().get("SessionEnd"), entries);
});

test("only the same live session can claim a turn once after reload", () => {
  // arrange
  const first = createHooksRuntime();
  const next = createHooksRuntime();
  let id = "saved";
  const manager = { getSessionId: () => id };
  const remote: RoutingEntry = {
    ...routingEntry("remote", 1),
    claudeEvent: "SessionEnd",
    handlerDecl: { type: "http", url: "http://127.0.0.1:1/end" },
  };
  const tool: RoutingEntry = {
    ...routingEntry("tool", 2),
    claudeEvent: "SessionEnd",
    handlerDecl: { type: "mcp_tool", server: "guard", tool: "end" },
  };
  next.setRoutingBucket("SessionEnd", [remote, tool]);
  first.recordRunStart(false);
  first.saveTurnForReload(manager);

  // act
  next.startSession({ ...manager }, "reload");
  const other = next.getRoutingBucket("SessionEnd");
  next.startSession(manager, "reload");
  const same = next.getRoutingBucket("SessionEnd");
  next.startSession(manager, "reload");
  const repeated = next.getRoutingBucket("SessionEnd");
  first.saveTurnForReload(manager);
  next.startSession(manager, "resume");
  const resumed = next.getRoutingBucket("SessionEnd");
  next.startSession(manager, "reload");
  const afterResume = next.getRoutingBucket("SessionEnd");
  first.saveTurnForReload(manager);
  id = "different";
  next.startSession(manager, "reload");

  // assert
  assert.deepStrictEqual(other, []);
  assert.deepStrictEqual(same, [remote, tool]);
  assert.deepStrictEqual(repeated, []);
  assert.deepStrictEqual(resumed, []);
  assert.deepStrictEqual(afterResume, []);
  assert.deepStrictEqual(next.getRoutingBucket("SessionEnd"), []);
});

test("appends and drains pending prompt context once in arrival order (D-CF5-13)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const firstEntry = {
    context: "first prompt context",
    pluginId: "first-plugin",
    event: "UserPromptSubmit",
    marketplace: "catalog",
    scope: "user",
  } satisfies PendingPromptContext;
  const secondEntry = {
    context: "second prompt context",
    pluginId: "second-plugin",
    event: "UserPromptSubmit",
    marketplace: "catalog",
    scope: "project",
  } satisfies PendingPromptContext;

  // act
  runtime.appendPendingPromptContext({ ...firstEntry, context: "" });
  runtime.appendPendingPromptContext(firstEntry);
  runtime.appendPendingPromptContext(secondEntry);
  const readSnapshot = runtime.pendingPromptContextEntries();
  const drainedEntries = runtime.drainPendingPromptContext();
  const secondDrain = runtime.drainPendingPromptContext();

  // assert
  assert.deepStrictEqual(readSnapshot, [firstEntry, secondEntry]);
  assert.deepStrictEqual(drainedEntries, [firstEntry, secondEntry]);
  assert.deepStrictEqual(secondDrain, []);
});

test("empties every pending context buffer at registration (D-CF5-13)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const entry = {
    context: "stale context",
    pluginId: "stale-plugin",
    event: "UserPromptSubmit",
    marketplace: "catalog",
    scope: "project",
  } satisfies PendingPromptContext;
  runtime.appendPendingPromptContext(entry);
  runtime.queueFollowUpContext({ ...entry, prompt: "stale follow-up" });

  // act
  runtime.preparePendingContextForRegistration();

  // assert
  assert.deepStrictEqual(runtime.pendingPromptContextEntries(), []);
  assert.deepStrictEqual(runtime.drainPendingPromptContext(), []);
  assert.deepStrictEqual(runtime.drainFollowUpContext(), []);
});

test("hands the model-switch slot out once, and only while it holds the same run (D-RG3-05)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.beginModelSwitch(Promise.resolve(["earlier"]));
  const earlier = runtime.peekModelSwitchSlot();
  runtime.beginModelSwitch(Promise.resolve(["later"]));
  const later = runtime.peekModelSwitchSlot();

  // act
  const tookEarlier = earlier !== undefined && runtime.takeModelSwitchSlot(earlier);
  const tookLater = later !== undefined && runtime.takeModelSwitchSlot(later);
  const tookAgain = later !== undefined && runtime.takeModelSwitchSlot(later);

  // assert
  assert.deepStrictEqual(
    { tookEarlier, tookLater, tookAgain, left: runtime.peekModelSwitchSlot() },
    { tookEarlier: false, tookLater: true, tookAgain: false, left: undefined },
  );
});

test("reports a model-switch run settled only once it has settled (D-RG3-05)", async () => {
  // arrange
  const runtime = createHooksRuntime();
  let finish: (values: readonly string[]) => void = () => undefined;
  runtime.beginModelSwitch(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const slot = runtime.peekModelSwitchSlot();
  const settledBefore = slot?.settled();

  // act
  finish(["switch"]);
  const values = await slot?.run;

  // assert
  assert.deepStrictEqual(
    { settledBefore, values, settledAfter: slot?.settled() },
    { settledBefore: false, values: ["switch"], settledAfter: true },
  );
});

test("grants the wait for a model-switch run to one run start (D-RG3-05)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.beginModelSwitch(Promise.resolve(["switch"]));
  const slot = runtime.peekModelSwitchSlot();

  // act
  const grants = [slot?.claimWait(), slot?.claimWait()];

  // assert
  assert.deepStrictEqual(grants, [true, false]);
});

test("gives a rejected model-switch run no context values and leaves no rejection unhandled (NFR-2)", async (t) => {
  // arrange
  const runtime = createHooksRuntime();
  const unhandled: unknown[] = [];
  const onUnhandled = (reason: unknown): void => {
    unhandled.push(reason);
  };

  process.on("unhandledRejection", onUnhandled);
  t.after(() => {
    process.off("unhandledRejection", onUnhandled);
  });

  // act
  runtime.beginModelSwitch(Promise.reject(new Error("hook run failed")));
  const slot = runtime.peekModelSwitchSlot();
  const values = await slot?.run;
  await new Promise((resolve) => setImmediate(resolve));

  // assert
  assert.deepStrictEqual(
    { values, settled: slot?.settled(), unhandled },
    { values: [], settled: true, unhandled: [] },
  );
});

test("empties the model-switch slot on request (D-RG3-05)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.beginModelSwitch(Promise.resolve(["earlier"]));

  // act
  runtime.clearModelSwitch();

  // assert
  assert.strictEqual(runtime.peekModelSwitchSlot(), undefined);
});

test("empties the model-switch slot at registration (D-RG3-05)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.beginModelSwitch(Promise.resolve(["stale"]));

  // act
  runtime.preparePendingContextForRegistration();

  // assert
  assert.strictEqual(runtime.peekModelSwitchSlot(), undefined);
});

test("hands out the context of the follow-up Pi reads and drops the ones queued before it (D-CF5-13)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const entry = (name: string): PendingFollowUpContext => ({
    context: `${name} context`,
    pluginId: `${name}-plugin`,
    event: "UserPromptSubmit",
    marketplace: "catalog",
    scope: "user",
    prompt: `${name} follow-up`,
  });
  runtime.queueFollowUpContext({ ...entry("empty"), context: "" });
  runtime.queueFollowUpContext(entry("first"));
  runtime.queueFollowUpContext(entry("second"));
  runtime.queueFollowUpContext(entry("third"));

  // act
  const forUnknown = runtime.takeFollowUpContext("unknown follow-up");
  const forSecond = runtime.takeFollowUpContext("second follow-up");
  const forFirst = runtime.takeFollowUpContext("first follow-up");
  const left = runtime.drainFollowUpContext();
  const leftAfterDrain = runtime.drainFollowUpContext();

  // assert
  assert.strictEqual(forUnknown, undefined);
  assert.deepStrictEqual(forSecond, entry("second"));
  assert.strictEqual(forFirst, undefined);
  assert.deepStrictEqual(left, [entry("third")]);
  assert.deepStrictEqual(leftAfterDrain, []);
  assert.deepStrictEqual(runtime.pendingPromptContextEntries(), []);
});

test("applies settle registration, input, and bounded reentry transitions", () => {
  // arrange
  const runtime = createHooksRuntime();
  const firstMessage = assistantMessage("first message");
  const replacementMessage = assistantMessage("replacement message");

  // act
  runtime.recordLastAssistant(firstMessage);
  runtime.recordLastAssistant(replacementMessage);
  const consumedMessage = runtime.takeLastAssistant();
  const consumedAgain = runtime.takeLastAssistant();
  const allowedTransitions = Array.from({ length: 8 }, () => runtime.recordStopReentry());
  const cappedTransition = runtime.recordStopReentry();
  const repeatedCap = runtime.recordStopReentry();
  const activeAtCap = runtime.isStopHookActive();
  runtime.recordStopNonReentry();
  const allowedAfterNonReentry = runtime.recordStopReentry();
  runtime.recordUserInput();
  const activeAfterInput = runtime.isStopHookActive();
  const allowedAfterInput = runtime.recordStopReentry();
  runtime.recordLastAssistant(firstMessage);
  runtime.prepareSettleForRegistration();

  // assert
  assert.strictEqual(consumedMessage, replacementMessage);
  assert.strictEqual(consumedAgain, undefined);
  assert.deepStrictEqual(
    allowedTransitions,
    Array.from({ length: 8 }, () => ({
      reenter: true,
      notifyCap: false,
    })),
  );
  assert.deepStrictEqual(cappedTransition, { reenter: false, notifyCap: true });
  assert.deepStrictEqual(repeatedCap, { reenter: false, notifyCap: false });
  assert.strictEqual(activeAtCap, true);
  assert.deepStrictEqual(allowedAfterNonReentry, { reenter: true, notifyCap: false });
  assert.strictEqual(activeAfterInput, false);
  assert.deepStrictEqual(allowedAfterInput, { reenter: true, notifyCap: false });
  assert.strictEqual(runtime.takeLastAssistant(), undefined);
  assert.strictEqual(runtime.isStopHookActive(), false);
});

test("gives stop_hook_active only to a run that an async rewake started (D-BG-210)", () => {
  // arrange
  const runtime = createHooksRuntime();

  // act
  runtime.recordRunStart(true);
  const activeInWokenRun = runtime.isStopHookActive();
  runtime.recordUserInput();
  const activeAfterJoiningInput = runtime.isStopHookActive();
  runtime.recordRunStart(false);
  const activeInNextRun = runtime.isStopHookActive();

  // assert
  assert.strictEqual(activeInWokenRun, true);
  assert.strictEqual(activeAfterJoiningInput, true);
  assert.strictEqual(activeInNextRun, false);
});

test("keeps the woken mark outside the STOP-07 re-entry cap (D-BG-210)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordRunStart(true);

  // act
  const allowedTransitions = Array.from({ length: 8 }, () => runtime.recordStopReentry());
  const cappedTransition = runtime.recordStopReentry();
  const repeatedCap = runtime.recordStopReentry();

  // assert
  assert.deepStrictEqual(
    allowedTransitions,
    Array.from({ length: 8 }, () => ({ reenter: true, notifyCap: false })),
  );
  assert.deepStrictEqual(cappedTransition, { reenter: false, notifyCap: true });
  assert.deepStrictEqual(repeatedCap, { reenter: false, notifyCap: false });
});

test("keeps terminal Stop callbacks bounded and notifies only once", () => {
  // arrange
  const runtime = createHooksRuntime();
  const firstEight = Array.from({ length: 8 }, () => runtime.recordStopReentry());

  // act
  const ninth = runtime.recordStopReentry();
  const later = Array.from({ length: 100_000 }, () => runtime.recordStopReentry());

  // assert
  assert.deepStrictEqual(
    firstEight,
    Array.from({ length: 8 }, () => ({ reenter: true, notifyCap: false })),
  );
  assert.deepStrictEqual(ninth, { reenter: false, notifyCap: true });
  assert.deepStrictEqual(
    later,
    Array.from({ length: 100_000 }, () => ({ reenter: false, notifyCap: false })),
  );
});

test("tool calls reset the Stop budget and notice without clearing active or rewake flags", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordRunStart(true);
  for (let index = 0; index < 8; index += 1) {
    runtime.recordStopReentry();
  }

  const firstCap = runtime.recordStopReentry();

  // act
  runtime.recordToolCall();
  runtime.recordToolCall();
  const activeAfterTool = runtime.isStopHookActive();
  const afterTool = runtime.recordStopReentry();
  for (let index = 1; index < 8; index += 1) {
    runtime.recordStopReentry();
  }

  const secondCap = runtime.recordStopReentry();
  runtime.recordUserInput();
  const rewakeAfterInput = runtime.isStopHookActive();

  // assert
  assert.deepStrictEqual(firstCap, { reenter: false, notifyCap: true });
  assert.strictEqual(activeAfterTool, true);
  assert.deepStrictEqual(afterTool, { reenter: true, notifyCap: false });
  assert.deepStrictEqual(secondCap, { reenter: false, notifyCap: true });
  assert.strictEqual(rewakeAfterInput, true);
});

test("keeps a Stop re-entry's flag across the start of a later run", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordRunStart(true);
  runtime.recordStopReentry();

  // act
  runtime.recordRunStart(false);
  const activeInReentryRun = runtime.isStopHookActive();
  runtime.recordUserInput();

  // assert
  assert.strictEqual(activeInReentryRun, true);
  assert.strictEqual(runtime.isStopHookActive(), false);
});

test("clears the woken mark at a bridge load", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordRunStart(true);

  // act
  runtime.prepareSettleForRegistration();

  // assert
  assert.strictEqual(runtime.isStopHookActive(), false);
});

test("takes a cached stop ending once and returns nothing without one (D-PG5-03)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const ending: AssistantMessage = { ...assistantMessage("done"), stopReason: "stop" };
  runtime.recordLastAssistant(ending);

  // act
  const taken = runtime.takeStopEnding();
  const takenAgain = runtime.takeStopEnding();

  // assert
  assert.strictEqual(taken, ending);
  assert.strictEqual(takenAgain, undefined);
  assert.strictEqual(runtime.takeLastAssistant(), undefined);
});

for (const stopReason of ["length", "error"] as const) {
  test(`leaves a cached ${stopReason} ending for the settle (D-PG5-03)`, () => {
    // arrange
    const runtime = createHooksRuntime();
    const ending: AssistantMessage = { ...assistantMessage("cut"), stopReason };
    runtime.recordLastAssistant(ending);

    // act
    const taken = runtime.takeStopEnding();

    // assert
    assert.strictEqual(taken, undefined);
    assert.strictEqual(runtime.takeLastAssistant(), ending);
  });
}

test("hands out a held stop reason once, and the last one held (D-PG5-13)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const before = runtime.takeHeldStopReason();
  runtime.holdStopReason("first");
  runtime.holdStopReason("done for today");

  // act
  const taken = runtime.takeHeldStopReason();
  const takenAgain = runtime.takeHeldStopReason();

  // assert
  assert.deepStrictEqual(
    { before, taken, takenAgain },
    { before: undefined, taken: "done for today", takenAgain: undefined },
  );
});

test("drops a held stop reason at a bridge load (D-PG5-13)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.holdStopReason("done for today");

  // act
  runtime.prepareSettleForRegistration();

  // assert
  assert.strictEqual(runtime.takeHeldStopReason(), undefined);
});

test("marks a wake sent while the stop boundary is open, and no other wake (D-BG-210 / D-PG5-06)", () => {
  // arrange
  const runtime = createHooksRuntime();

  // act
  runtime.recordRewakeSent();
  const activeBeforeBoundary = runtime.isStopHookActive();
  runtime.openStopBoundary();
  const activeAtOpen = runtime.isStopHookActive();
  runtime.recordRewakeSent();
  const activeAfterWake = runtime.isStopHookActive();
  runtime.closeStopBoundary();
  const activeAfterClose = runtime.isStopHookActive();
  runtime.recordRunStart(false);
  const activeAfterRunStart = runtime.isStopHookActive();
  runtime.recordRewakeSent();

  // assert
  assert.deepStrictEqual(
    [activeBeforeBoundary, activeAtOpen, activeAfterWake, activeAfterClose, activeAfterRunStart],
    [false, false, true, true, false],
  );
  assert.strictEqual(runtime.isStopHookActive(), false);
});

test("closes the stop boundary at a bridge load (D-PG5-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.openStopBoundary();

  // act
  runtime.prepareSettleForRegistration();
  runtime.recordRewakeSent();

  // assert
  assert.strictEqual(runtime.isStopHookActive(), false);
});

test("reports a start failure notice as shown only for the key it recorded (D-PG5-12)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const before = runtime.startFailureNoticeShown("UserPromptSubmit:guard.sh");

  // act
  runtime.recordStartFailureNotice("UserPromptSubmit:guard.sh");

  // assert
  assert.deepStrictEqual(
    {
      before,
      recorded: runtime.startFailureNoticeShown("UserPromptSubmit:guard.sh"),
      otherEvent: runtime.startFailureNoticeShown("SessionStart:guard.sh"),
    },
    { before: false, recorded: true, otherEvent: false },
  );
});

test("empties the shown start failure notices at a bridge load (D-PG5-12)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordStartFailureNotice("UserPromptSubmit:guard.sh");

  // act
  runtime.prepareSettleForRegistration();

  // assert
  assert.strictEqual(runtime.startFailureNoticeShown("UserPromptSubmit:guard.sh"), false);
});

test("keeps the shown start failure notices of one runtime from another (D-PG5-12)", () => {
  // arrange
  const firstRuntime = createHooksRuntime();
  const secondRuntime = createHooksRuntime();
  firstRuntime.recordStartFailureNotice("UserPromptSubmit:guard.sh");

  // act
  const shown = secondRuntime.startFailureNoticeShown("UserPromptSubmit:guard.sh");

  // assert
  assert.strictEqual(shown, false);
});

test("takes a call's duration once, from its mark (D-PG6-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordToolCallPrepared("a", undefined, 100);

  // act
  const first = runtime.takeToolDuration("a", 250);
  const second = runtime.takeToolDuration("a", 260);
  const unmarked = runtime.takeToolDuration("b", 260);

  // assert
  assert.deepStrictEqual([first, second, unmarked], [150, undefined, undefined]);
});

test("gives a duration in whole milliseconds and never below zero (D-PG6-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordToolCallPrepared("a", undefined, 100.4);
  runtime.recordToolCallPrepared("b", undefined, 100);

  // act
  const rounded = runtime.takeToolDuration("a", 250.9);
  const early = runtime.takeToolDuration("b", 90);

  // assert
  assert.deepStrictEqual([rounded, early], [151, 0]);
});

test("leaves the time that a call waited for its hooks out of its duration (D-PO5-04, D-PG6-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordToolCallPrepared("a", undefined, 100);
  runtime.recordToolCallPrepared("b", undefined, 120);

  // act
  runtime.leaveOutOfDurations(["a", "unknown"], 50);

  // assert
  assert.deepStrictEqual(
    ["a", "b", "unknown"].map((id) => runtime.takeToolDuration(id, 200)),
    [30, 80, undefined],
  );
});

for (const { name, clear } of [
  {
    name: "a clear",
    clear: (runtime: HooksRuntime): void => {
      runtime.clearToolCallMarks();
    },
  },
  {
    name: "a bridge load",
    clear: (runtime: HooksRuntime): void => {
      runtime.prepareSettleForRegistration();
    },
  },
]) {
  test(`drops every call's mark at ${name} (D-PG6-06)`, () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.recordToolCallPrepared("a", undefined, 100);
    runtime.recordToolCallPrepared("b", undefined, 110);

    // act
    clear(runtime);

    // assert
    assert.deepStrictEqual(
      [runtime.takeToolDuration("a", 200), runtime.takeToolDuration("b", 200)],
      [undefined, undefined],
    );
  });

  test(`drops the last top-level mark at ${name} (D-PG6-06)`, () => {
    // arrange
    const runtime = createHooksRuntime();
    runtime.recordToolCallPrepared("a", undefined, 100);

    // act
    clear(runtime);
    runtime.recordToolCallPrepared("a/1", "a", 50);

    // assert
    assert.strictEqual(runtime.takeToolDuration("a/1", 80), 30);
  });
}

test("keeps the tools that a call can ask a proxy for until the run's calls are cleared (D-PO5-04)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const proxied = [{ serverKey: "plugin_demo_srv_", spelling: "echo" }];
  runtime.recordProxiedCall("a", proxied);

  // act
  const during = [runtime.proxiedCall("a")?.tools, runtime.proxiedCall("b")];
  runtime.clearToolCallMarks();
  const cleared = runtime.proxiedCall("a");

  // assert
  assert.deepStrictEqual([during, cleared], [[proxied, undefined], undefined]);
});

test("notes a nested call only for the call that asked a proxy for a tool (D-PO5-04)", () => {
  // arrange
  const runtime = createHooksRuntime();
  const proxied = [{ serverKey: "plugin_demo_srv_", spelling: "echo" }];
  runtime.recordProxiedCall("a", proxied);
  runtime.recordProxiedCall("b", proxied);

  // act
  runtime.recordNestedCall("a");
  runtime.recordNestedCall("c");

  // assert
  assert.deepStrictEqual(
    ["a", "b", "c"].map((id) => runtime.proxiedCall(id)?.nested),
    [true, false, undefined],
  );
});

test("keeps what the hooks gave for a proxy's call until its second nested call (D-PO5-04)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordProxiedCall("a", [{ serverKey: "plugin_demo_srv_", spelling: "echo" }]);
  const recorded = runtime.proxiedCall("a")?.runs;

  // act
  const kept = [1, 2, 3].map(() => {
    runtime.recordNestedCall("a");
    return runtime.proxiedCall("a")?.runs;
  });

  // assert
  assert.deepStrictEqual(recorded?.usedUp, []);
  assert.deepStrictEqual(kept, [recorded, undefined, undefined]);
});

test("counts each call of a parallel batch from the batch's last top-level mark (D-PG6-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordToolCallPrepared("a", undefined, 100);
  runtime.recordToolCallPrepared("b", undefined, 160);

  // act
  const first = runtime.takeToolDuration("a", 300);
  const second = runtime.takeToolDuration("b", 310);

  // assert
  assert.deepStrictEqual([first, second], [140, 150]);
});

test("counts a call another tool issued from its own mark (D-PG6-06)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordToolCallPrepared("a", undefined, 100);
  runtime.recordToolCallPrepared("a/1", "a", 200);

  // act
  const nested = runtime.takeToolDuration("a/1", 230);
  const parent = runtime.takeToolDuration("a", 400);
  runtime.recordToolCallPrepared("c", undefined, 500);
  const next = runtime.takeToolDuration("c", 520);

  // assert
  assert.deepStrictEqual([nested, parent, next], [30, 300, 20]);
});

function mcpServerEntry(plugin: string): McpServerEntry {
  return {
    builtinServer: `plugin_${plugin}_stub`,
    adapterKey: `plugin_${plugin}_stub_`,
    server: { name: `plugin:${plugin}:stub`, source: "plugin" },
  };
}

function adapterTool(plugin: string): McpToolIdentity {
  return { piName: `mcp__plugin_${plugin}_stub__echo`, builtinServer: undefined };
}

test("finds a tool's server among the servers of both scopes (D-PG6-07)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.setMcpServers("user", [mcpServerEntry("alpha")]);
  runtime.setMcpServers("project", [mcpServerEntry("beta")]);

  // act
  const servers = [
    runtime.mcpServerFor(adapterTool("alpha")),
    runtime.mcpServerFor(adapterTool("beta")),
  ];

  // assert
  assert.deepStrictEqual(servers, [
    { name: "plugin:alpha:stub", source: "plugin" },
    { name: "plugin:beta:stub", source: "plugin" },
  ]);
});

test("empties the project scope's servers and keeps the user scope's (D-PG6-07)", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.setMcpServers("user", [mcpServerEntry("alpha")]);
  runtime.setMcpServers("project", [mcpServerEntry("beta")]);

  // act
  runtime.setMcpServers("project", []);

  // assert
  assert.deepStrictEqual(
    [runtime.mcpServerFor(adapterTool("alpha")), runtime.mcpServerFor(adapterTool("beta"))],
    [{ name: "plugin:alpha:stub", source: "plugin" }, undefined],
  );
});

test("knows no server in a new runtime (D-PG6-07)", () => {
  // arrange
  const firstRuntime = createHooksRuntime();
  firstRuntime.setMcpServers("user", [mcpServerEntry("alpha")]);

  // act
  const server = createHooksRuntime().mcpServerFor(adapterTool("alpha"));

  // assert
  assert.strictEqual(server, undefined);
});

test("D-RG14-05: gives the adapter's key of a declared server in either scope", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.setMcpServers("user", [mcpServerEntry("alpha")]);
  runtime.setMcpServers("project", [mcpServerEntry("beta")]);

  // act
  const keys = ["plugin:alpha:stub", "plugin:beta:stub", "plugin_beta_stub_"].map((server) =>
    runtime.mcpServerKeyFor(server),
  );

  // assert
  assert.deepStrictEqual(keys, ["plugin_alpha_stub_", "plugin_beta_stub_", undefined]);
});

test("D-RG14-05: a runtime with no servers refuses a plugin's name and keeps a user's", () => {
  // arrange
  const runtime = createHooksRuntime();

  // act
  const keys = ["plugin:alpha:stub", "guard"].map((server) => runtime.mcpServerKeyFor(server));

  // assert
  assert.deepStrictEqual(keys, [undefined, "guard"]);
});

test("owns child removal, PID snapshots, and shutdown per runtime", () => {
  // arrange
  const firstRuntime = createHooksRuntime();
  const secondRuntime = createHooksRuntime();
  const calls: string[] = [];
  const loc = locationsFor("project", "/workspace");
  const equivalentLoc = locationsFor("project", "/workspace");
  const otherLoc = locationsFor("project", "/other-workspace");
  const removedEntry = runtimeChildEntry("dispatch-removed", 1, calls, loc);
  const stoppedEntry = runtimeChildEntry("dispatch-stopped", 2, calls, loc);
  const throwingEntry = {
    ...runtimeChildEntry("dispatch-throwing", 4, calls, loc),
    child: {
      kill(signal?: NodeJS.Signals): boolean {
        calls.push(`kill:dispatch-throwing:${signal ?? "none"}`);
        throw new Error("child already exited");
      },
    } satisfies ChildLike,
  } satisfies HooksRuntimeChildEntry;
  const peerEntry = runtimeChildEntry("dispatch-peer", 3, calls, loc);

  // act
  firstRuntime.registerChild(removedEntry);
  firstRuntime.registerChild(stoppedEntry);
  firstRuntime.registerChild(throwingEntry);
  secondRuntime.registerChild(peerEntry);
  const firstPidSnapshot = firstRuntime.pidTableEntries(equivalentLoc);
  const unrelatedPidSnapshot = firstRuntime.pidTableEntries(otherLoc);
  const takenEntry = firstRuntime.takeChild("dispatch-removed");
  const missingEntry = firstRuntime.takeChild("dispatch-missing");
  firstRuntime.shutdownChildren();
  const firstAfterShutdown = firstRuntime.pidTableEntries(loc);
  const secondAfterShutdown = secondRuntime.pidTableEntries(loc);

  // assert
  assert.strictEqual(takenEntry, removedEntry);
  assert.strictEqual(missingEntry, undefined);
  assert.deepStrictEqual(firstPidSnapshot, [
    {
      pid: 1,
      dispatchId: "dispatch-removed",
      scope: "project",
      marketplace: "catalog",
      plugin: "plugin-dispatch-removed",
      spawnedAt: "2026-09-07T00:00:01.000Z",
    },
    {
      pid: 2,
      dispatchId: "dispatch-stopped",
      scope: "project",
      marketplace: "catalog",
      plugin: "plugin-dispatch-stopped",
      spawnedAt: "2026-09-07T00:00:02.000Z",
    },
    {
      pid: 4,
      dispatchId: "dispatch-throwing",
      scope: "project",
      marketplace: "catalog",
      plugin: "plugin-dispatch-throwing",
      spawnedAt: "2026-09-07T00:00:04.000Z",
    },
  ]);
  assert.deepStrictEqual(unrelatedPidSnapshot, []);
  assert.deepStrictEqual(firstAfterShutdown, []);
  assert.deepStrictEqual(secondAfterShutdown, [
    {
      pid: 3,
      dispatchId: "dispatch-peer",
      scope: "project",
      marketplace: "catalog",
      plugin: "plugin-dispatch-peer",
      spawnedAt: "2026-09-07T00:00:03.000Z",
    },
  ]);
  assert.deepStrictEqual(calls, [
    "cancel:dispatch-stopped",
    "kill:dispatch-stopped:SIGKILL",
    "cancel:dispatch-throwing",
    "kill:dispatch-throwing:SIGKILL",
  ]);
});

test("keeps journal owners and PID rows separate by session and runtime", () => {
  // arrange
  const runtime = createHooksRuntime();
  const siblingRuntime = createHooksRuntime();
  const loc = locationsFor("project", "/workspace");
  const calls: string[] = [];
  const firstOwner = runtime.persistenceOwner(loc, "session-a", "token-a");
  const sameOwner = runtime.persistenceOwner(loc, "session-a", "different-token");
  const laterOwner = runtime.persistenceOwner(loc, "session-b", "token-b");
  const siblingOwner = siblingRuntime.persistenceOwner(loc, "session-a", "sibling-token");
  runtime.registerChild({
    ...runtimeChildEntry("first", 11, calls, loc),
    persistenceOwner: firstOwner,
  });
  runtime.registerChild({
    ...runtimeChildEntry("later", 12, calls, loc),
    persistenceOwner: laterOwner,
  });
  siblingRuntime.registerChild({
    ...runtimeChildEntry("sibling", 13, calls, loc),
    persistenceOwner: siblingOwner,
  });

  // act
  const firstRows = runtime.pidTableEntries(loc, firstOwner);
  const laterRows = runtime.pidTableEntries(loc, laterOwner);
  const parentRows = runtime.pidTableEntries(loc);
  const owners = runtime.persistenceOwners();
  runtime.shutdownChildren();
  runtime.forgetPersistenceOwners();

  // assert
  assert.strictEqual(sameOwner, firstOwner);
  assert.notStrictEqual(siblingOwner, firstOwner);
  assert.deepStrictEqual(owners, [firstOwner, laterOwner]);
  assert.deepStrictEqual(
    firstRows.map((row) => row.dispatchId),
    ["first"],
  );
  assert.deepStrictEqual(
    laterRows.map((row) => row.dispatchId),
    ["later"],
  );
  assert.deepStrictEqual(parentRows, []);
  assert.deepStrictEqual(runtime.persistenceOwners(), []);
  assert.deepStrictEqual(
    siblingRuntime.pidTableEntries(loc, siblingOwner).map((row) => row.dispatchId),
    ["sibling"],
  );
});

test("serializes each PID path and continues after an operation rejects", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const calls: string[] = [];
  let releaseFirst: (() => void) | undefined;
  const firstGate = new Promise<void>((resolve) => {
    releaseFirst = resolve;
  });

  // act
  const firstOperation = runtime.runPidTableOperation("first-path", async () => {
    calls.push("first:start");
    await firstGate;
    calls.push("first:end");
  });
  const secondOperation = runtime.runPidTableOperation("first-path", () => {
    calls.push("second");
    return Promise.resolve();
  });
  const otherPathOperation = runtime.runPidTableOperation("other-path", () => {
    calls.push("other");
    return Promise.resolve();
  });
  await otherPathOperation;
  const callsBeforeRelease = [...calls];
  releaseFirst?.();
  await Promise.all([firstOperation, secondOperation]);
  const rejectedOperation = runtime.runPidTableOperation("first-path", () => {
    calls.push("reject");
    return Promise.reject(new Error("pid write failed"));
  });
  await assert.rejects(rejectedOperation, { message: "pid write failed" });
  await runtime.runPidTableOperation("first-path", () => {
    calls.push("after-reject");
    return Promise.resolve();
  });

  // assert
  assert.deepStrictEqual(callsBeforeRelease, ["first:start", "other"]);
  assert.deepStrictEqual(calls, [
    "first:start",
    "other",
    "first:end",
    "second",
    "reject",
    "after-reject",
  ]);
});

function setChildMarker(t: TestContext, value: string): void {
  const previous = process.env.PI_SUBAGENT_CHILD;
  process.env.PI_SUBAGENT_CHILD = value;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.PI_SUBAGENT_CHILD;
    } else {
      process.env.PI_SUBAGENT_CHILD = previous;
    }
  });
}

function identityEvent(customPrompt?: string, appendSystemPrompt?: string): BeforeAgentStartEvent {
  return {
    type: "before_agent_start",
    messageType: "user",
    prompt: "task text may claim another agent",
    systemPrompt: '<active_agent name="rendered-spoof"/>\n\n',
    systemPromptOptions: { customPrompt, appendSystemPrompt },
  } as BeforeAgentStartEvent;
}

test(
  "child identity takes the agent name that the prompt's tag names",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime();

    // act
    runtime.captureChildIdentity(
      identityEvent(undefined, '<active_agent name="demo:runner"/>\n\n'),
      "child-session",
    );

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
      kind: "known",
      agentType: "demo:runner",
      childId: "child-session",
    });
  },
);

test(
  "D-RG6-03: a fork's child identity takes its Claude agent name in place of the tag's name",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime({ claudeAgent: "Explore" });

    // act
    runtime.captureChildIdentity(
      identityEvent(undefined, '<active_agent name="Explore-fork-1a2b3c4d"/>\n\n'),
      "child-session",
    );

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
      kind: "known",
      agentType: "Explore",
      childId: "child-session",
    });
  },
);

test(
  "D-RG6-03: a fork's child whose prompt has no agent tag has no identity",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime({ claudeAgent: "Explore" });

    // act
    runtime.captureChildIdentity(identityEvent("ordinary prompt"), "child-session");

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), { kind: "unavailable" });
  },
);

for (const { title, custom } of [
  { title: "a prompt with no agent tag", custom: "ordinary prompt" },
  { title: "a malformed agent tag", custom: '<active_agent name="demo:runner"/>\nbody' },
] as const) {
  test(`child identity clears on ${title}`, { concurrency: false }, (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime();
    runtime.captureChildIdentity(identityEvent('<active_agent name="old"/>\n\n'), "child-session");

    // act
    runtime.captureChildIdentity(identityEvent(custom), "child-session");

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), { kind: "unavailable" });
  });
}

test(
  "child identity is bound to the current session and isolated by runtime",
  { concurrency: false },
  (t) => {
    setChildMarker(t, "1");
    const first = createHooksRuntime();
    const second = createHooksRuntime();
    first.captureChildIdentity(identityEvent('<active_agent name="first"/>\n\n'), "session-one");
    second.captureChildIdentity(
      identityEvent(undefined, '<active_agent name="second"/>\n\n'),
      "session-two",
    );
    assert.deepStrictEqual(first.childIdentityFor("session-two"), { kind: "unavailable" });
    assert.deepStrictEqual(second.childIdentityFor("session-one"), { kind: "unavailable" });

    first.captureChildIdentity(identityEvent('<active_agent name="third"/>\n\n'), "session-three");
    second.resetChildIdentity();

    assert.deepStrictEqual(first.childIdentityFor("session-one"), { kind: "unavailable" });
    assert.deepStrictEqual(first.childIdentityFor("session-three"), {
      kind: "known",
      agentType: "third",
      childId: "session-three",
    });
    assert.deepStrictEqual(second.childIdentityFor("session-two"), { kind: "unavailable" });
  },
);

const RUNNER_TAG = '<active_agent name="demo:runner"/>\n\n';
const LAUNCHER_ROOT = { sessionId: "main-session", transcriptPath: "/sessions/main.jsonl" };

test(
  "D-PG6-02: a recorded root travels with the child identity of its session",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime();
    runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");

    // act
    runtime.recordChildRoot("child-session", LAUNCHER_ROOT);

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
      kind: "known",
      agentType: "demo:runner",
      childId: "child-session",
      root: LAUNCHER_ROOT,
    });
    assert.strictEqual(runtime.childRootResolved("child-session"), true);
  },
);

test(
  "D-PG6-02: a recorded absence of a root leaves the identity without one",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime();
    runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");

    // act
    runtime.recordChildRoot("child-session", undefined);

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
      kind: "known",
      agentType: "demo:runner",
      childId: "child-session",
    });
    assert.strictEqual(runtime.childRootResolved("child-session"), true);
  },
);

test(
  "D-PG6-02: a root recorded for another session changes nothing",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime();
    runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");

    // act
    runtime.recordChildRoot("other-session", LAUNCHER_ROOT);

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
      kind: "known",
      agentType: "demo:runner",
      childId: "child-session",
    });
    assert.strictEqual(runtime.childRootResolved("child-session"), false);
    assert.strictEqual(runtime.childRootResolved("other-session"), false);
  },
);

test(
  "D-PG6-02: a later capture for the same session keeps its root",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime();
    runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");
    runtime.recordChildRoot("child-session", LAUNCHER_ROOT);

    // act
    runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
      kind: "known",
      agentType: "demo:runner",
      childId: "child-session",
      root: LAUNCHER_ROOT,
    });
    assert.strictEqual(runtime.childRootResolved("child-session"), true);
  },
);

test(
  "D-PG6-02: a root is not returned with an identity that became unavailable",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "1");
    const runtime = createHooksRuntime();
    runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");
    runtime.recordChildRoot("child-session", LAUNCHER_ROOT);

    // act
    runtime.captureChildIdentity(identityEvent(), "child-session");

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), { kind: "unavailable" });
  },
);

test("D-PG6-02: a capture for a new session drops the root", { concurrency: false }, (t) => {
  // arrange
  setChildMarker(t, "1");
  const runtime = createHooksRuntime();
  runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");
  runtime.recordChildRoot("child-session", LAUNCHER_ROOT);

  // act
  runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "next-session");
  runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");

  // assert
  assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
    kind: "known",
    agentType: "demo:runner",
    childId: "child-session",
  });
  assert.strictEqual(runtime.childRootResolved("child-session"), false);
});

test("D-PG6-02: a reset drops the root", { concurrency: false }, (t) => {
  // arrange
  setChildMarker(t, "1");
  const runtime = createHooksRuntime();
  runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");
  runtime.recordChildRoot("child-session", LAUNCHER_ROOT);

  // act
  runtime.resetChildIdentity();
  runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");

  // assert
  assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
    kind: "known",
    agentType: "demo:runner",
    childId: "child-session",
  });
  assert.strictEqual(runtime.childRootResolved("child-session"), false);
});

test("HEVT-05: claims the SubagentStart run once for each session", () => {
  // arrange
  const runtime = createHooksRuntime();

  // act
  const claims = [
    runtime.markSubagentStarted("child-one"),
    runtime.markSubagentStarted("child-one"),
    runtime.markSubagentStarted("child-two"),
    runtime.markSubagentStarted("child-two"),
  ];

  // assert
  assert.deepStrictEqual(claims, [true, false, true, false]);
});

test("HEVT-05: a new bridge load starts with no SubagentStart claim", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.markSubagentStarted("child-session");

  // act
  runtime.resetChildIdentity();

  // assert
  assert.strictEqual(runtime.markSubagentStarted("child-session"), true);
});

test("main session ignores structured active agent tags", { concurrency: false }, (t) => {
  setChildMarker(t, "0");
  const runtime = createHooksRuntime();

  runtime.captureChildIdentity(identityEvent('<active_agent name="spoof"/>\n\n'), "main-session");

  assert.deepStrictEqual(runtime.childIdentityFor("main-session"), { kind: "main" });
});

test("only the latest listener receives skill hook changes", () => {
  // arrange
  const { skillHookChanges } = createHooksRuntime();
  const changes: SkillHookChange[] = [];
  const removal = {
    kind: "removed",
    scope: "user",
    marketplace: "catalog",
    plugin: "demo",
  } as const;
  skillHookChanges.emit(removal);
  skillHookChanges.listen(() => changes.push({ ...removal, plugin: "earlier" }));
  skillHookChanges.listen((change) => changes.push(change));

  // act
  skillHookChanges.emit(removal);

  // assert
  assert.deepStrictEqual(changes, [removal]);
});

test("a listener failure does not interrupt skill hook removal", () => {
  // arrange
  const { skillHookChanges } = createHooksRuntime();
  skillHookChanges.listen(() => {
    throw new Error("session entry failed");
  });

  // act & assert
  assert.doesNotThrow(() => {
    skillHookChanges.emit({
      kind: "removed",
      scope: "user",
      marketplace: "catalog",
      plugin: "demo",
    });
  });
});

const MAIN_ROOT = { sessionId: "main-session", transcriptPath: "/sessions/main.jsonl" };

// What a foreground child takes from the main session `main-session` at `/main`.
function foregroundChild(overrides: Partial<ForegroundChild> = {}): ForegroundChild {
  return {
    root: MAIN_ROOT,
    projectFolder: "/main",
    claudeAgent: () => undefined,
    host: () => undefined,
    isOpen: () => true,
    marks: { started: false, ended: false },
    ended: new AbortController().signal,
    ...overrides,
  };
}

function sessionOf(name: string): HooksHost {
  return {
    pi: { name } as unknown as HooksHost["pi"],
    ctx: { name } as unknown as HooksHost["ctx"],
  };
}

for (const { title, claudeAgent, prompt, agentType } of [
  {
    title: "the agent name of the companion's tag",
    claudeAgent: undefined,
    prompt: RUNNER_TAG,
    agentType: "demo:runner",
  },
  {
    title: "Claude Code's name of a fork's agent",
    claudeAgent: "Explore",
    prompt: '<active_agent name="Explore-fork-1a2b3c4d"/>\n\n',
    agentType: "Explore",
  },
  {
    title: "Claude Code's name of a fork's agent without a tag",
    claudeAgent: "Explore",
    prompt: undefined,
    agentType: "Explore",
  },
]) {
  test(
    `D-FCH-02: without a child marker, a foreground child's identity has ${title} and names the main session`,
    { concurrency: false },
    (t) => {
      // arrange
      setChildMarker(t, "0");
      const runtime = createHooksRuntime({
        foreground: foregroundChild({ claudeAgent: () => claudeAgent }),
      });

      // act
      runtime.captureChildIdentity(identityEvent(prompt), "child-session");

      // assert
      assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
        kind: "known",
        agentType,
        childId: "child-session",
        root: MAIN_ROOT,
      });
    },
  );
}

test(
  "D-FCH-02: a foreground child whose agent has no name has no identity",
  { concurrency: false },
  (t) => {
    // arrange
    setChildMarker(t, "0");
    const runtime = createHooksRuntime({ foreground: foregroundChild() });

    // act
    runtime.captureChildIdentity(identityEvent(), "child-session");

    // assert
    assert.deepStrictEqual(runtime.childIdentityFor("child-session"), { kind: "unavailable" });
  },
);

test("D-FCH-02: a foreground child's root is resolved from the start and no other root replaces it", () => {
  // arrange
  const runtime = createHooksRuntime({ foreground: foregroundChild() });
  runtime.captureChildIdentity(identityEvent(RUNNER_TAG), "child-session");
  const resolvedAtStart = runtime.childRootResolved("child-session");

  // act
  runtime.recordChildRoot("child-session", { sessionId: "launcher", transcriptPath: "" });

  // assert
  assert.strictEqual(resolvedAtStart, true);
  assert.deepStrictEqual(runtime.childIdentityFor("child-session"), {
    kind: "known",
    agentType: "demo:runner",
    childId: "child-session",
    root: MAIN_ROOT,
  });
});

for (const { title, marker, options, kinds } of [
  {
    title: "a main session is no child",
    marker: "0",
    options: {},
    kinds: { childSession: false, foregroundChild: false, backgroundChild: false },
  },
  {
    title: "a session with the companion's marker is a child",
    marker: "1",
    options: {},
    kinds: { childSession: true, foregroundChild: false, backgroundChild: false },
  },
  {
    title: "a background child needs no marker",
    marker: "0",
    options: { backgroundChild: true },
    kinds: { childSession: true, foregroundChild: false, backgroundChild: true },
  },
  {
    title: "a foreground child needs no marker",
    marker: "0",
    options: { foreground: foregroundChild() },
    kinds: { childSession: true, foregroundChild: true, backgroundChild: false },
  },
]) {
  test(`D-FCH-02: ${title}`, { concurrency: false }, (t) => {
    // arrange
    setChildMarker(t, marker);

    // act
    const runtime = createHooksRuntime(options);

    // assert
    assert.deepStrictEqual(
      {
        childSession: runtime.childSession(),
        foregroundChild: runtime.foregroundChild,
        backgroundChild: runtime.backgroundChild,
      },
      kinds,
    );
  });
}

test("D-FCH-02: a foreground child uses the main session's project, with its trust, wherever it works", () => {
  // arrange
  const runtime = createHooksRuntime({ foreground: foregroundChild() });

  // act
  runtime.recordProjectTrust("/main", true);

  // assert
  assert.strictEqual(runtime.projectFolder("/elsewhere"), "/main");
  assert.strictEqual(runtime.isProjectTrusted("/elsewhere"), true);
});

test("D-FCH-02: the trust of a foreground child's own folder says nothing about the main session's project", () => {
  // arrange
  const runtime = createHooksRuntime({ foreground: foregroundChild() });

  // act
  runtime.recordProjectTrust("/elsewhere", true);

  // assert
  assert.strictEqual(runtime.isProjectTrusted("/elsewhere"), false);
});

test("D-FCH-02: a foreground child's host is the main session, and the child itself once that closed", () => {
  // arrange
  const main = sessionOf("main");
  const child = sessionOf("child");
  let open: HooksHost | undefined = main;
  const runtime = createHooksRuntime({ foreground: foregroundChild({ host: () => open }) });
  const whileOpen = runtime.host(child);

  // act
  open = undefined;

  // assert
  assert.strictEqual(whileOpen, main);
  assert.strictEqual(runtime.host(child), child);
});

test("D-FCH-02: a foreground child is open only while its port says so", () => {
  // arrange
  let open = false;
  const runtime = createHooksRuntime({ foreground: foregroundChild({ isOpen: () => open }) });
  const closed = runtime.isOpen();

  // act
  open = true;

  // assert
  assert.deepStrictEqual({ closed, opened: runtime.isOpen() }, { closed: false, opened: true });
});

test("D-FCH-02: any other session is open, is its own host, and uses its own folder", () => {
  // arrange
  const own = sessionOf("own");

  // act
  const runtime = createHooksRuntime();

  // assert
  assert.strictEqual(runtime.isOpen(), true);
  assert.strictEqual(runtime.host(own), own);
  assert.strictEqual(runtime.projectFolder("/work"), "/work");
});

test("D-FCH-04: a foreground child's first start and its end set its marks", () => {
  // arrange
  const { marks } = foregroundChild();
  const runtime = createHooksRuntime({ foreground: foregroundChild({ marks }) });

  // act
  runtime.markSubagentStarted("child-session");
  const afterStart = { ...marks };
  runtime.recordSubagentEnd(true);
  const afterEnd = { ...marks };
  runtime.recordSubagentEnd(false);

  // assert
  assert.deepStrictEqual(
    { afterStart, afterEnd, afterTurn: marks },
    {
      afterStart: { started: true, ended: false },
      afterEnd: { started: true, ended: true },
      afterTurn: { started: true, ended: false },
    },
  );
});

test("D-FCH-04: a session with no marks records no end", () => {
  // arrange
  const runtime = createHooksRuntime();

  // act & assert
  assert.doesNotThrow(() => {
    runtime.recordSubagentEnd(true);
  });
});

test("D-FCH-04: a runtime hands out the child reports it was given", () => {
  // arrange
  const childReports: ChildReports = { expected: () => false, of: () => undefined };

  // act
  const runtime = createHooksRuntime({ childReports });

  // assert
  assert.strictEqual(runtime.childReports, childReports);
  assert.strictEqual(createHooksRuntime().childReports, undefined);
});

test("D-FCH-02: only a foreground child has a signal that ends its start hooks with its session", () => {
  // arrange
  const { signal } = new AbortController();

  // act
  const signals = [
    createHooksRuntime({ foreground: foregroundChild({ ended: signal }) }),
    createHooksRuntime(),
    createHooksRuntime({ backgroundChild: true }),
  ].map(({ startSignal }) => startSignal);

  // assert
  assert.deepStrictEqual(
    signals.map((given) => given === signal),
    [true, false, false],
  );
  assert.deepStrictEqual(signals.slice(1), [undefined, undefined]);
});

test("D-FCH-04: hooks are removed only when a state that was read does not list them", () => {
  // arrange
  const runtime = createHooksRuntime();
  const key = (scope: "user" | "project", plugin: string): string =>
    `${scope}\0fixtures\0${plugin}`;
  const keys = [
    key("user", "guard"),
    key("user", "notes"),
    key("project", "guard"),
    key("project", "notes"),
  ];

  // act
  const unread = keys.map((candidate) => runtime.hooksRemoved(candidate));
  runtime.setListedHooks("user", [key("user", "guard")]);
  runtime.setListedHooks("project", []);
  const read = keys.map((candidate) => runtime.hooksRemoved(candidate));
  runtime.setListedHooks("project", undefined);
  const unreadAgain = keys.map((candidate) => runtime.hooksRemoved(candidate));

  // assert
  assert.deepStrictEqual(
    { unread, read, unreadAgain },
    {
      unread: [false, false, false, false],
      read: [false, true, true, true],
      unreadAgain: [false, true, false, false],
    },
  );
});

for (const [setting, allowed] of [
  ["1", 1],
  ["0", 12],
  ["-1", 8],
  ["bad", 8],
  [" ", 8],
] as const) {
  test(`the Stop cap setting "${setting}" allows ${allowed} consecutive continuations in twelve attempts`, (t) => {
    // arrange
    const previous = process.env.CLAUDE_CODE_STOP_HOOK_BLOCK_CAP;
    t.after(() => {
      if (previous === undefined) {
        delete process.env.CLAUDE_CODE_STOP_HOOK_BLOCK_CAP;
      } else {
        process.env.CLAUDE_CODE_STOP_HOOK_BLOCK_CAP = previous;
      }
    });
    process.env.CLAUDE_CODE_STOP_HOOK_BLOCK_CAP = setting;
    const runtime = createHooksRuntime();

    // act
    const transitions = Array.from({ length: 12 }, () => runtime.recordStopReentry());

    // assert
    assert.deepStrictEqual(
      transitions,
      Array.from({ length: 12 }, (_, index) => ({
        reenter: index < allowed,
        notifyCap: index === allowed,
      })),
    );
  });
}

test("excludes only the time a prompt overlaps each prepared call", () => {
  // arrange
  const runtime = createHooksRuntime();
  runtime.recordToolCallPrepared("a", undefined, 100);

  // act
  runtime.toolPrompt(false, 120);
  runtime.toolPrompt(true, 130);
  runtime.recordToolCallPrepared("a/1", "a", 150);
  runtime.toolPrompt(false, 200);

  // assert
  assert.deepStrictEqual(
    ["a", "a/1"].map((id) => runtime.takeToolDuration(id, 240)),
    [70, 40],
  );
});

test("a project hides user hooks until the next project loads", () => {
  // arrange
  const runtime = createHooksRuntime();
  const user = { ...routingEntry("demo", 0), scope: "user" as const };
  const project = routingEntry("demo", 1);
  const other = { ...user, marketplace: "other" };
  runtime.setRoutingBucket("PreToolUse", [user, project, other]);

  // act
  runtime.recordProjectTrust("/one", true, new Set(["demo@catalog"]));
  const hidden = runtime.getRoutingBucket("PreToolUse");
  runtime.recordProjectTrust("/two", false);

  // assert
  assert.deepEqual(hidden, [project, other]);
  assert.deepEqual(runtime.getRoutingBucket("PreToolUse"), [user, project, other]);
});
