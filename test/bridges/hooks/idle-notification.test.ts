import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { setImmediate } from "node:timers/promises";

import { createHooksHydration } from "../../../extensions/pi-claude-marketplace/bridges/hooks/event-router.ts";
import {
  idleNotificationDelayMs,
  registerIdleNotification,
  startUnrefIdleTimer,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts";
import { MATCH_ALL_IF } from "../../../extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { readHooksJson } from "../../../extensions/pi-claude-marketplace/bridges/hooks/stage.ts";
import { parseNameMatcher } from "../../../extensions/pi-claude-marketplace/domain/components/hooks.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { HookExecutor } from "../../../extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts";
import type { HookExecResult } from "../../../extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts";
import type { IdleTimer } from "../../../extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts";
import type { IdleNotificationOptions } from "../../../extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts";
import type { RoutingEntry } from "../../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type { HooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { SavedOptions } from "../../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
  ExtensionMode,
} from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { TestContext } from "node:test";

const IDLE_EVENT = {
  message: "Claude is waiting for your input",
  notification_type: "idle_prompt",
};

// A timer that keeps each started callback, its delay, and the index of each
// cancelled one; the case runs a callback when it wants the timer to fire.
interface TimerRecord {
  readonly timer: IdleTimer;
  readonly callbacks: Array<() => void>;
  readonly delays: number[];
  readonly cancelled: number[];
}

/** D-PO1-03: a reader of a store in which the user saved no option value. */
function readNoSavedOptions(): Promise<SavedOptions> {
  return Promise.resolve({ of: () => ({ kind: "none" }) });
}

function timerRecord(cancelThrows = false): TimerRecord {
  const callbacks: Array<() => void> = [];
  const delays: number[] = [];
  const cancelled: number[] = [];
  const timer: IdleTimer = (fire, delayMs) => {
    const index = callbacks.push(fire) - 1;
    delays.push(delayMs);
    return () => {
      cancelled.push(index);
      if (cancelThrows) {
        throw new Error("timer cancel refused");
      }
    };
  };

  return { timer, callbacks, delays, cancelled };
}

function runCallback(timers: TimerRecord, index: number): void {
  const callback = timers.callbacks[index];
  if (callback === undefined) {
    throw new Error(`no timer callback ${index.toString()}`);
  }

  callback();
}

// The two members of the subagent bus the clock reads, with a flag the case
// sets, an error that a read throws while the case sets one, and a wake-up
// that calls every listener, as the bus does when the last background run
// ends.
interface BackgroundRunsRecord {
  readonly backgroundRuns: IdleNotificationOptions["backgroundRuns"];
  readonly setRunning: (running: boolean) => void;
  readonly setReadError: (error: Error | undefined) => void;
  readonly wake: () => void;
  readonly listeners: () => number;
}

function backgroundRunsRecord(): BackgroundRunsRecord {
  let running = false;
  let readError: Error | undefined;
  const idleListeners = new Set<() => void>();
  return {
    backgroundRuns: {
      backgroundRunning: () => {
        if (readError !== undefined) {
          throw readError;
        }

        return running;
      },
      onBackgroundIdle: (listener) => {
        idleListeners.add(listener);
        return () => {
          idleListeners.delete(listener);
        };
      },
    },
    setRunning: (next) => {
      running = next;
    },
    setReadError: (error) => {
      readError = error;
    },
    wake: () => {
      for (const listener of idleListeners) {
        listener();
      }
    },
    listeners: () => idleListeners.size,
  };
}

interface Registration {
  readonly event: string;
  readonly handler: unknown;
}

// Pi's registration and its two message calls, each recorded.
function recordingPi(): {
  readonly pi: ExtensionAPI;
  readonly registrations: Registration[];
  readonly messages: unknown[];
} {
  const registrations: Registration[] = [];
  const messages: unknown[] = [];
  const pi = {
    on(event: string, handler: unknown): void {
      registrations.push({ event, handler });
    },
    sendMessage(message: unknown): void {
      messages.push(message);
    },
    sendUserMessage(message: unknown): void {
      messages.push(message);
    },
  } as ExtensionAPI;
  return { pi, registrations, messages };
}

function handlerOf(
  registrations: readonly Registration[],
  event: string,
  occurrence = 0,
): (...args: unknown[]) => unknown {
  const handler = registrations.filter((registration) => registration.event === event)[occurrence]
    ?.handler;
  if (typeof handler !== "function") {
    throw new Error(`no ${event} handler ${occurrence.toString()}`);
  }

  return handler as (...args: unknown[]) => unknown;
}

function notificationHook(rawMatcher: string, pluginId: string): RoutingEntry {
  return {
    claudeEvent: "Notification",
    rawMatcher,
    matcher: parseNameMatcher(rawMatcher),
    pluginId,
    marketplace: "catalog",
    scope: "user",
    handlerDecl: { type: "command", command: `notify-${pluginId}` },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    resolvedSource: asAbsolutePluginRoot("/test/notify-root"),
    options: resolveOptions(undefined),
    ifPredicate: MATCH_ALL_IF,
  };
}

interface HookRun {
  readonly pluginId: string;
  readonly event: unknown;
}

function recordingHooks(
  result: () => Promise<HookExecResult> = () => Promise.resolve({ kind: "noop" }),
): { executor: HookExecutor; runs: HookRun[] } {
  const runs: HookRun[] = [];
  const executor: HookExecutor = (entry, event) => {
    runs.push({ pluginId: entry.pluginId, event });
    return result();
  };

  return { executor, runs };
}

type TerminalInputHandler = Parameters<ExtensionContext["ui"]["onTerminalInput"]>[0];

// Pi's raw terminal input: it keeps each added listener until its remover
// runs, counts the removals, and gives a typed chunk to every listener.
interface TerminalRecord {
  readonly onTerminalInput: (handler: TerminalInputHandler) => () => void;
  readonly listening: () => number;
  readonly removals: () => number;
  readonly type: (data: string) => unknown[];
}

function terminalRecord(): TerminalRecord {
  const handlers = new Set<TerminalInputHandler>();
  let removals = 0;
  return {
    onTerminalInput: (handler) => {
      handlers.add(handler);
      return () => {
        removals += 1;
        handlers.delete(handler);
      };
    },
    listening: () => handlers.size,
    removals: () => removals,
    type: (data) => [...handlers].map((handler) => handler(data)),
  };
}

function sessionContext(
  mode: ExtensionMode = "tui",
  isIdle: () => boolean = () => true,
  notices: string[] = [],
  terminal: Pick<TerminalRecord, "onTerminalInput"> = terminalRecord(),
): ExtensionContext {
  return {
    mode,
    isIdle,
    ui: {
      notify: (message: string) => {
        notices.push(message);
      },
      onTerminalInput: terminal.onTerminalInput,
    },
  } as ExtensionContext;
}

function terminalContext(terminal: TerminalRecord): ExtensionContext {
  return sessionContext("tui", () => true, [], terminal);
}

// One glue registration over a runtime whose Notification bucket holds one
// idle_prompt hook, with doubles for every collaborator.
interface GlueUnderTest {
  readonly runtime: HooksRuntime;
  readonly registrations: Registration[];
  readonly timers: TimerRecord;
  readonly bus: BackgroundRunsRecord;
  readonly runs: HookRun[];
  readonly messages: unknown[];
  readonly setCurrent: (current: boolean) => void;
}

function glueUnderTest(
  options: {
    readonly inCurrentSession?: boolean;
    readonly result?: () => Promise<HookExecResult>;
    readonly cancelThrows?: boolean;
  } = {},
): GlueUnderTest {
  const runtime = createHooksRuntime();
  runtime.setRoutingBucket("Notification", [notificationHook("idle_prompt", "idle-watcher")]);
  const { pi, registrations, messages } = recordingPi();
  const timers = timerRecord(options.cancelThrows);
  const bus = backgroundRunsRecord();
  const { executor, runs } = recordingHooks(options.result);
  let current = true;
  registerIdleNotification(
    pi,
    {
      runtime,
      isCurrent: () => current,
      inCurrentSession: () => options.inCurrentSession ?? true,
      executor,
    },
    { delayMs: 250, timer: timers.timer, backgroundRuns: bus.backgroundRuns },
  );
  return {
    runtime,
    registrations,
    timers,
    bus,
    runs,
    messages,
    setCurrent: (next) => {
      current = next;
    },
  };
}

function settle(
  glue: GlueUnderTest,
  ctx: ExtensionContext = sessionContext(),
  aborted = false,
): unknown {
  return handlerOf(glue.registrations, "agent_settled")({ type: "agent_settled", aborted }, ctx);
}

// An argument whose every read throws, so a handler that reads it fails.
const UNREADABLE = new Proxy(
  {},
  {
    get(_target, property): never {
      throw new Error(`argument read ${String(property)}`);
    },
  },
);

describe("registerIdleNotification", () => {
  test("D-RG9-01: a run that ends in the terminal runs the routed idle_prompt hook once after the delay, through the bridge", async (t) => {
    // arrange
    const { root } = await createHermeticEnvironment(t, "hooks-idle-tracer-");
    restoreChildFlag(t);
    process.env.PI_SUBAGENT_CHILD = "0";
    const runtime = createHooksRuntime();
    const { pi, registrations } = recordingPi();
    const timers = timerRecord();
    const bus = backgroundRunsRecord();
    const { executor, runs } = recordingHooks();
    await createHooksHydration(runtime, {
      loadState: () => Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
      readHooksJson,
      readMcpServerNames: () => Promise.resolve([]),
      readSavedOptions: readNoSavedOptions,
    }).registerHooksBridge(pi, {
      cwd: root,
      executor,
      idleNotification: {
        delayMs: 60_000,
        timer: timers.timer,
        backgroundRuns: bus.backgroundRuns,
      },
    });
    runtime.setRoutingBucket("Notification", [
      notificationHook("idle_prompt", "idle-watcher"),
      notificationHook("permission_prompt", "permission-watcher"),
    ]);

    // act
    handlerOf(registrations, "agent_settled")(
      { type: "agent_settled", aborted: false },
      sessionContext(),
    );
    const runsBeforeFire = runs.length;
    runCallback(timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(timers.delays, [60_000]);
    assert.strictEqual(runsBeforeFire, 0);
    assert.deepStrictEqual(runs, [{ pluginId: "idle-watcher", event: IDLE_EVENT }]);
  });

  test("D-RG9-01: before the first prompt, session_start and a background run's end start no timer", async (t) => {
    // arrange
    const { root } = await createHermeticEnvironment(t, "hooks-idle-first-prompt-");
    restoreChildFlag(t);
    process.env.PI_SUBAGENT_CHILD = "0";
    const runtime = createHooksRuntime();
    const { pi, registrations } = recordingPi();
    const timers = timerRecord();
    const bus = backgroundRunsRecord();
    const { executor, runs } = recordingHooks();
    await createHooksHydration(runtime, {
      loadState: () => Promise.resolve({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
      readHooksJson,
      readMcpServerNames: () => Promise.resolve([]),
      readSavedOptions: readNoSavedOptions,
    }).registerHooksBridge(pi, {
      cwd: root,
      executor,
      idleNotification: {
        delayMs: 60_000,
        timer: timers.timer,
        backgroundRuns: bus.backgroundRuns,
      },
    });
    runtime.setRoutingBucket("Notification", [notificationHook("idle_prompt", "idle-watcher")]);
    const startContext = {
      mode: "tui",
      hasUI: true,
      cwd: root,
      isIdle: () => true,
      isProjectTrusted: () => true,
    } as ExtensionContext;

    // act
    await handlerOf(registrations, "session_start")(
      { type: "session_start", reason: "new" },
      startContext,
    );
    bus.wake();

    // assert
    assert.deepStrictEqual(timers.delays, []);
    assert.deepStrictEqual(runs, []);
  });

  test("D-RG9-01: registers the arm and its three cancels in order and subscribes once to the bus", () => {
    // arrange
    const glue = glueUnderTest();

    // act
    const events = glue.registrations.map(({ event }) => event);

    // assert
    assert.deepStrictEqual(events, ["agent_settled", "agent_start", "input", "session_shutdown"]);
    assert.strictEqual(glue.bus.listeners(), 1);
    assert.deepStrictEqual(glue.timers.delays, []);
  });

  test("D-RG9-01: with no idleNotification option the glue registers nothing", () => {
    // arrange
    const { pi, registrations } = recordingPi();
    const runtime = createHooksRuntime();

    // act
    registerIdleNotification(
      pi,
      { runtime, isCurrent: () => true, inCurrentSession: () => true, executor: undefined },
      undefined,
    );

    // assert
    assert.deepStrictEqual(registrations, []);
  });

  test("D-RG9-01: a terminal run's end starts one timer whose fire runs the idle_prompt hook with the idle event", async () => {
    // arrange
    const glue = glueUnderTest();

    // act
    const returned = settle(glue);
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.strictEqual(returned, undefined);
    assert.deepStrictEqual(glue.timers.delays, [250]);
    assert.deepStrictEqual(glue.runs, [{ pluginId: "idle-watcher", event: IDLE_EVENT }]);
  });

  test("D-RG9-02: a hook's block, context, and message reach neither the model nor the user", async () => {
    // arrange
    const notices: string[] = [];
    const glue = glueUnderTest({
      result: () =>
        Promise.resolve({
          kind: "block",
          reason: "stay",
          additionalContext: "idle context",
          systemMessage: "idle message",
        }),
    });
    settle(
      glue,
      sessionContext("tui", () => true, notices),
    );

    // act
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(glue.runs, [{ pluginId: "idle-watcher", event: IDLE_EVENT }]);
    assert.deepStrictEqual(glue.messages, []);
    assert.deepStrictEqual(notices, []);
    assert.deepStrictEqual(glue.runtime.pendingPromptContextEntries(), []);
  });

  test("D-RG9-01: a run that the user stopped starts no timer", () => {
    // arrange
    const glue = glueUnderTest();

    // act
    settle(glue, sessionContext(), true);

    // assert
    assert.deepStrictEqual(glue.timers.delays, []);
  });

  for (const mode of ["rpc", "json", "print"] as const) {
    test(`D-RG9-01: a run that ends in ${mode} mode starts no timer and adds no key listener`, () => {
      // arrange
      const glue = glueUnderTest();
      const terminal = terminalRecord();

      // act
      settle(
        glue,
        sessionContext(mode, () => true, [], terminal),
      );

      // assert
      assert.deepStrictEqual(glue.timers.delays, []);
      assert.strictEqual(terminal.listening(), 0);
    });
  }

  test("D-RG9-01: a run that ends in a pi-subagents child starts no timer", () => {
    // arrange
    const glue = glueUnderTest({ inCurrentSession: false });

    // act
    settle(glue);

    // assert
    assert.deepStrictEqual(glue.timers.delays, []);
  });

  test("D-RG9-01: a run that ends with no routed Notification hook starts no timer", () => {
    // arrange
    const glue = glueUnderTest();
    glue.runtime.setRoutingBucket("Notification", []);

    // act
    settle(glue);

    // assert
    assert.deepStrictEqual(glue.timers.delays, []);
  });

  test("D-RG9-01: a stale generation's run end starts no timer and reads no argument", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest();
    glue.setCurrent(false);

    // act
    const returned = handlerOf(glue.registrations, "agent_settled")(UNREADABLE, UNREADABLE);

    // assert
    assert.strictEqual(returned, undefined);
    assert.deepStrictEqual(glue.timers.delays, []);
    assert.deepStrictEqual(logged, []);
  });

  test("D-RG9-01: a context whose mode cannot be read starts no timer and writes one debug line", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest();
    const staleContext = {
      get mode(): ExtensionMode {
        throw new Error("context is stale");
      },
    } as ExtensionContext;

    // act
    settle(glue, staleContext);

    // assert
    assert.deepStrictEqual(glue.timers.delays, []);
    assert.deepStrictEqual(logged, [
      "[hooks] Notification: idle clock not armed: context is stale",
    ]);
  });

  test("D-RG9-01: a run end that does not arm cancels the timer of the run before", () => {
    // arrange
    const glue = glueUnderTest();
    settle(glue);

    // act
    settle(glue, sessionContext(), true);
    runCallback(glue.timers, 0);

    // assert
    assert.deepStrictEqual(glue.timers.cancelled, [0]);
    assert.deepStrictEqual(glue.runs, []);
  });

  test("D-RG9-01: a new run cancels the timer, and agent_start reads no argument", () => {
    // arrange
    const glue = glueUnderTest();
    settle(glue);

    // act
    const returned = handlerOf(glue.registrations, "agent_start")(UNREADABLE, UNREADABLE);
    runCallback(glue.timers, 0);

    // assert
    assert.strictEqual(returned, undefined);
    assert.deepStrictEqual(glue.timers.cancelled, [0]);
    assert.deepStrictEqual(glue.runs, []);
  });

  for (const source of ["interactive", "rpc", "extension"] as const) {
    test(`D-RG9-01: a submitted line from ${source} cancels the timer and lets the line continue`, () => {
      // arrange
      const glue = glueUnderTest();
      settle(glue);

      // act
      const returned = handlerOf(glue.registrations, "input")(
        { type: "input", text: "next", source },
        sessionContext(),
      );
      runCallback(glue.timers, 0);

      // assert
      assert.strictEqual(returned, undefined);
      assert.deepStrictEqual(glue.timers.cancelled, [0]);
      assert.deepStrictEqual(glue.runs, []);
    });
  }

  for (const reason of ["quit", "reload", "new", "resume", "fork"] as const) {
    test(`D-RG9-01: a session shutdown for ${reason} stops the clock for the rest of the load`, () => {
      // arrange
      const glue = glueUnderTest();
      settle(glue);

      // act
      handlerOf(glue.registrations, "session_shutdown")({ type: "session_shutdown", reason });
      settle(glue);
      glue.bus.wake();
      runCallback(glue.timers, 0);

      // assert
      assert.deepStrictEqual(glue.timers.delays, [250]);
      assert.deepStrictEqual(glue.timers.cancelled, [0]);
      assert.strictEqual(glue.bus.listeners(), 0);
      assert.deepStrictEqual(glue.runs, []);
    });
  }

  test("D-RG9-01: the cancel handlers read no argument and survive a timer cancel that throws", () => {
    // arrange
    const glue = glueUnderTest({ cancelThrows: true });
    settle(glue);

    // act
    const returns = ["agent_start", "input", "session_shutdown"].map((event) =>
      handlerOf(glue.registrations, event)(UNREADABLE, UNREADABLE),
    );

    // assert
    assert.deepStrictEqual(returns, [undefined, undefined, undefined]);
    assert.deepStrictEqual(glue.timers.cancelled, [0]);
    assert.strictEqual(glue.bus.listeners(), 0);
  });

  test("D-RG9-01: a run that ends while a background run is running starts no timer until the bus reports the end", async () => {
    // arrange
    const glue = glueUnderTest();
    glue.bus.setRunning(true);
    settle(glue);
    const delaysWhileHeld = [...glue.timers.delays];

    // act
    glue.bus.setRunning(false);
    glue.bus.wake();
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(delaysWhileHeld, []);
    assert.deepStrictEqual(glue.timers.delays, [250]);
    assert.deepStrictEqual(glue.runs, [{ pluginId: "idle-watcher", event: IDLE_EVENT }]);
  });

  test("D-RG9-01: a background run's end while the timer waits starts a fresh timer and cancels the old one", () => {
    // arrange
    const glue = glueUnderTest();
    settle(glue);

    // act
    glue.bus.wake();

    // assert
    assert.deepStrictEqual(glue.timers.delays, [250, 250]);
    assert.deepStrictEqual(glue.timers.cancelled, [0]);
  });

  test("D-RG9-01: a background run that never ends holds the clock and runs no hook", () => {
    // arrange
    const glue = glueUnderTest();
    glue.bus.setRunning(true);

    // act
    settle(glue);
    settle(glue);

    // assert
    assert.deepStrictEqual(glue.timers.delays, []);
    assert.deepStrictEqual(glue.runs, []);
  });

  for (const event of ["input", "agent_start"] as const) {
    test(`D-RG9-01: ${event} while a background run holds the clock cancels for that run, so the run's end starts no timer`, () => {
      // arrange
      const glue = glueUnderTest();
      glue.bus.setRunning(true);
      settle(glue);

      // act
      handlerOf(glue.registrations, event)(UNREADABLE, UNREADABLE);
      glue.bus.setRunning(false);
      glue.bus.wake();

      // assert
      assert.deepStrictEqual(glue.timers.delays, []);
      assert.deepStrictEqual(glue.runs, []);
    });
  }

  test("NFR-2: a background run read that throws at a run's end holds the clock and writes one debug line", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest();
    glue.bus.setReadError(new Error("bus read refused"));

    // act
    const returned = settle(glue);
    const delaysWhileHeld = [...glue.timers.delays];
    glue.bus.setReadError(undefined);
    glue.bus.wake();

    // assert
    assert.strictEqual(returned, undefined);
    assert.deepStrictEqual(delaysWhileHeld, []);
    assert.deepStrictEqual(glue.timers.delays, [250]);
    assert.deepStrictEqual(logged, [
      "[hooks] Notification: background runs not read: bus read refused",
    ]);
  });

  test("NFR-2: a background run read that throws at the fire runs no hook, throws nothing, and writes one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest();
    settle(glue);
    glue.bus.setReadError(new Error("bus read refused"));

    // act
    runCallback(glue.timers, 0);
    await setImmediate();
    glue.bus.setReadError(undefined);
    glue.bus.wake();

    // assert
    assert.deepStrictEqual(glue.runs, []);
    assert.deepStrictEqual(glue.timers.delays, [250, 250]);
    assert.deepStrictEqual(logged, [
      "[hooks] Notification: background runs not read: bus read refused",
    ]);
  });

  test("D-RG9-01: a background run's end with no run end before it starts no timer", () => {
    // arrange
    const glue = glueUnderTest();

    // act
    glue.bus.wake();

    // assert
    assert.deepStrictEqual(glue.timers.delays, []);
  });

  test("D-RG9-01: a fire after the generation went stale runs no hook", async () => {
    // arrange
    const glue = glueUnderTest();
    settle(glue);
    glue.setCurrent(false);

    // act
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(glue.runs, []);
  });

  test("D-RG9-01: a fire while the session is busy runs no hook", async () => {
    // arrange
    const glue = glueUnderTest();
    settle(
      glue,
      sessionContext("tui", () => false),
    );

    // act
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(glue.runs, []);
  });

  test("D-RG9-01: a fire on a replaced context runs no hook, throws nothing, and writes one debug line", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest();
    settle(
      glue,
      sessionContext("tui", () => {
        throw new Error("context is stale");
      }),
    );

    // act
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(glue.runs, []);
    assert.deepStrictEqual(logged, ["[hooks] Notification: idle hooks not run: context is stale"]);
  });

  test("D-RG9-01: a fire with no routed Notification hook left runs no hook", async () => {
    // arrange
    const glue = glueUnderTest();
    settle(glue);
    glue.runtime.setRoutingBucket("Notification", []);

    // act
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(glue.runs, []);
  });

  test("D-RG9-01: a hook run that rejects writes one debug line and throws nothing", async (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest({
      result: () => Promise.reject(new Error("hook process failed")),
    });
    settle(glue);

    // act
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(glue.runs, [{ pluginId: "idle-watcher", event: IDLE_EVENT }]);
    assert.deepStrictEqual(logged, [
      "[hooks] Notification: idle hook run failed: hook process failed",
    ]);
  });

  test("D-RG9-01: a terminal run's end adds one key listener", () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();

    // act
    settle(glue, terminalContext(terminal));

    // assert
    assert.strictEqual(terminal.listening(), 1);
    assert.deepStrictEqual(glue.timers.delays, [250]);
  });

  test("D-RG9-01: a key listener that cannot be added arms nothing and writes one debug line", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest();
    const refusingTerminal = {
      onTerminalInput: (): never => {
        throw new Error("terminal input refused");
      },
    };

    // act
    const returned = settle(
      glue,
      sessionContext("tui", () => true, [], refusingTerminal),
    );
    glue.bus.wake();

    // assert
    assert.strictEqual(returned, undefined);
    assert.deepStrictEqual(glue.timers.delays, []);
    assert.deepStrictEqual(logged, [
      "[hooks] Notification: idle clock not armed: terminal input refused",
    ]);
  });

  test("D-RG9-01: the first user key cancels the timer, removes the listener, and passes the key on", async () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();
    settle(glue, terminalContext(terminal));

    // act
    const returns = terminal.type("a");
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(returns, [undefined]);
    assert.deepStrictEqual(glue.timers.cancelled, [0]);
    assert.strictEqual(terminal.listening(), 0);
    assert.deepStrictEqual(glue.runs, []);
  });

  test("D-RG9-01: a user key writes none of its data to the debug log", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest({ cancelThrows: true });
    const terminal = terminalRecord();
    settle(glue, terminalContext(terminal));

    // act
    const returns = terminal.type("typed secret");

    // assert
    assert.deepStrictEqual(returns, [undefined]);
    assert.strictEqual(terminal.listening(), 0);
    assert.deepStrictEqual(logged, [
      "[hooks] Notification: idle clock not cancelled: timer cancel refused",
    ]);
  });

  test("D-RG9-01: a terminal report keeps the timer and the listener", async () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();
    settle(glue, terminalContext(terminal));

    // act
    const returns = terminal.type("\u001b[I");
    const listeningAfterReport = terminal.listening();
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(returns, [undefined]);
    assert.deepStrictEqual(glue.timers.cancelled, []);
    assert.strictEqual(listeningAfterReport, 1);
    assert.deepStrictEqual(glue.runs, [{ pluginId: "idle-watcher", event: IDLE_EVENT }]);
  });

  test("D-RG9-01: a user key while a background run holds the clock cancels for that run, so the run's end starts no timer", async () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();
    glue.bus.setRunning(true);
    settle(glue, terminalContext(terminal));

    // act
    terminal.type("a");
    glue.bus.setRunning(false);
    glue.bus.wake();
    await setImmediate();

    // assert
    assert.deepStrictEqual(glue.timers.delays, []);
    assert.strictEqual(terminal.listening(), 0);
    assert.deepStrictEqual(glue.runs, []);
  });

  for (const event of ["agent_start", "input", "session_shutdown"] as const) {
    test(`D-RG9-01: ${event} removes the key listener, and a second ${event} removes nothing`, () => {
      // arrange
      const glue = glueUnderTest();
      const terminal = terminalRecord();
      settle(glue, terminalContext(terminal));

      // act
      handlerOf(glue.registrations, event)(UNREADABLE, UNREADABLE);
      handlerOf(glue.registrations, event)(UNREADABLE, UNREADABLE);

      // assert
      assert.strictEqual(terminal.listening(), 0);
      assert.strictEqual(terminal.removals(), 1);
    });
  }

  test("D-RG9-01: the fire removes the key listener, so a later key changes nothing", async () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();
    settle(glue, terminalContext(terminal));

    // act
    runCallback(glue.timers, 0);
    const returns = terminal.type("a");
    await setImmediate();

    // assert
    assert.deepStrictEqual(returns, []);
    assert.strictEqual(terminal.removals(), 1);
    assert.deepStrictEqual(glue.timers.cancelled, []);
    assert.deepStrictEqual(glue.runs, [{ pluginId: "idle-watcher", event: IDLE_EVENT }]);
  });

  test("D-RG9-01: a second run end replaces the key listener", () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();
    settle(glue, terminalContext(terminal));

    // act
    settle(glue, terminalContext(terminal));

    // assert
    assert.strictEqual(terminal.listening(), 1);
    assert.strictEqual(terminal.removals(), 1);
    assert.deepStrictEqual(glue.timers.delays, [250, 250]);
  });

  test("D-RG9-01: a run end that does not arm removes the key listener of the run before", () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();
    settle(glue, terminalContext(terminal));

    // act
    settle(glue, terminalContext(terminal), true);

    // assert
    assert.strictEqual(terminal.listening(), 0);
    assert.strictEqual(terminal.removals(), 1);
  });

  test("D-RG9-01: a key listener whose removal throws writes one debug line and stays forgotten", (t) => {
    // arrange
    const logged = captureDebugLog(t);
    const glue = glueUnderTest();
    const terminal = {
      onTerminalInput: () => (): never => {
        throw new Error("listener removal refused");
      },
    };
    settle(
      glue,
      sessionContext("tui", () => true, [], terminal),
    );

    // act
    const returns = ["agent_start", "input"].map((event) =>
      handlerOf(glue.registrations, event)(UNREADABLE, UNREADABLE),
    );

    // assert
    assert.deepStrictEqual(returns, [undefined, undefined]);
    assert.deepStrictEqual(glue.timers.cancelled, [0]);
    assert.deepStrictEqual(logged, [
      "[hooks] Notification: idle key listener not removed: listener removal refused",
    ]);
  });

  test("D-RG9-01: a typed line that the typed refusal handles cancels through its keys, so no hook runs", async () => {
    // arrange
    const glue = glueUnderTest();
    const terminal = terminalRecord();
    settle(glue, terminalContext(terminal));

    // act
    const returns = ["/", "h", "i", "d", "d", "e", "n", "\r"].flatMap((key) => terminal.type(key));
    runCallback(glue.timers, 0);
    await setImmediate();

    // assert
    assert.deepStrictEqual(returns, [undefined]);
    assert.deepStrictEqual(glue.timers.cancelled, [0]);
    assert.deepStrictEqual(glue.runs, []);
  });
});

describe("idleNotificationDelayMs", () => {
  for (const { label, knob, delayMs } of [
    { label: "an unset variable", knob: undefined, delayMs: 60_000 },
    { label: "an empty value", knob: "", delayMs: 60_000 },
    { label: "0", knob: "0", delayMs: 60_000 },
    { label: "a leading space", knob: " 100", delayMs: 60_000 },
    { label: "1e3", knob: "1e3", delayMs: 60_000 },
    { label: "-5", knob: "-5", delayMs: 60_000 },
    { label: "100.5", knob: "100.5", delayMs: 60_000 },
    { label: "2147483648", knob: "2147483648", delayMs: 60_000 },
    { label: "a 400-digit value", knob: "9".repeat(400), delayMs: 60_000 },
    { label: "1", knob: "1", delayMs: 1 },
    { label: "2147483647", knob: "2147483647", delayMs: 2_147_483_647 },
    { label: "0100", knob: "0100", delayMs: 100 },
  ]) {
    test(`D-RG9-04: reads ${label} as ${delayMs.toString()} ms`, () => {
      // arrange
      const env = { PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS: knob };

      // act
      const read = idleNotificationDelayMs(env);

      // assert
      assert.strictEqual(read, delayMs);
    });
  }
});

describe("startUnrefIdleTimer", () => {
  test("D-RG9-01: starts an unref'd timer that fires at the delay and not one millisecond before", (t) => {
    // arrange
    const unrefs = observeUnref(t);
    let fired = 0;

    // act
    startUnrefIdleTimer(() => {
      fired += 1;
    }, 1000);
    t.mock.timers.tick(999);
    const firedBefore = fired;
    t.mock.timers.tick(1);

    // assert
    assert.deepStrictEqual(unrefs, [1000]);
    assert.strictEqual(firedBefore, 0);
    assert.strictEqual(fired, 1);
  });

  test("D-RG9-01: the returned cancel clears the timer", (t) => {
    // arrange
    observeUnref(t);
    let fired = 0;
    const cancel = startUnrefIdleTimer(() => {
      fired += 1;
    }, 1000);

    // act
    cancel();
    t.mock.timers.tick(1000);

    // assert
    assert.strictEqual(fired, 0);
  });
});

/** Mocks `setTimeout` and records the delay of each timer whose `unref` runs. */
function observeUnref(t: TestContext): number[] {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const mockedSetTimeout = globalThis.setTimeout;
  const unrefs: number[] = [];
  t.mock.method(
    globalThis,
    "setTimeout",
    (callback: () => void, delay: number): ReturnType<typeof setTimeout> => {
      const handle = mockedSetTimeout(callback, delay);
      const unref = handle.unref.bind(handle);
      t.mock.method(handle, "unref", () => {
        unrefs.push(delay);
        return unref();
      });
      return handle;
    },
  );
  return unrefs;
}

/** Restores `PI_SUBAGENT_CHILD` after a case that sets it. */
function restoreChildFlag(t: TestContext): void {
  const previous = process.env.PI_SUBAGENT_CHILD;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.PI_SUBAGENT_CHILD;
    } else {
      process.env.PI_SUBAGENT_CHILD = previous;
    }
  });
}
