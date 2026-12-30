import assert from "node:assert/strict";
import { ChildProcess } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import test from "node:test";
import { isDeepStrictEqual } from "node:util";

import { SessionManager } from "@earendil-works/pi-coding-agent";

import {
  readPidTable,
  type PidTableEntry,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/async-rewake/pid-table.ts";
import {
  shutdownInMemoryChildren,
  spawnAndRegister,
} from "../../extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts";
import { dispatchHookExec } from "../../extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts";
import { PLUGIN_HOOK_ORIGIN } from "../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import { createHooksRuntime } from "../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import { asAbsolutePluginRoot } from "../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";

import type { SpawnDeps } from "../../extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts";
import type { RoutingEntry } from "../../extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts";
import type {
  ExtensionAPI,
  ExtensionContext,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { SpawnOptions } from "node:child_process";

interface SpawnCall {
  readonly command: string;
  readonly args: readonly string[];
  readonly options: SpawnOptions;
}

interface ChildHarness {
  readonly child: ChildProcess;
  readonly stdin: PassThrough;
  readonly stdout: PassThrough;
  readonly stderr: PassThrough;
  readonly signals: NodeJS.Signals[];
  emitClose(code?: number | null, signal?: NodeJS.Signals | null): void;
  emitExit(code: number | null, signal?: NodeJS.Signals | null): void;
}

interface SpawnHarness {
  readonly calls: SpawnCall[];
  readonly children: ChildHarness[];
  readonly spawnImpl: NonNullable<SpawnDeps["spawnImpl"]>;
}

function createChild(pid: number): ChildHarness {
  const events = new ChildProcess();
  const stdin = new PassThrough();
  const stdout = new PassThrough();
  const stderr = new PassThrough();
  const signals: NodeJS.Signals[] = [];
  let exitCode: number | null = null;
  let signalCode: NodeJS.Signals | null = null;
  const child = Object.assign(events, {
    stdin,
    stdout,
    stderr,
    stdio: [stdin, stdout, stderr, undefined, undefined] satisfies ChildProcess["stdio"],
    connected: false,
    pid,
    get exitCode(): number | null {
      return exitCode;
    },
    get signalCode(): NodeJS.Signals | null {
      return signalCode;
    },
    killed: false,
    spawnargs: [],
    spawnfile: "",
    kill(signal?: NodeJS.Signals): boolean {
      signals.push(signal ?? "SIGTERM");
      return true;
    },
    disconnect(): void {
      return;
    },
    send(): boolean {
      return false;
    },
    ref(): void {
      return;
    },
    unref(): void {
      return;
    },
    [Symbol.dispose](): void {
      return;
    },
  }) satisfies ChildProcess;

  return {
    child,
    stdin,
    stdout,
    stderr,
    signals,
    emitClose(code = exitCode, signal = signalCode): void {
      events.emit("close", code, signal);
    },
    emitExit(code, signal = null): void {
      exitCode = code;
      signalCode = signal;
      events.emit("exit", code, signal);
    },
  };
}

function createSpawnHarness(autoClose: boolean): SpawnHarness {
  const calls: SpawnCall[] = [];
  const children: ChildHarness[] = [];
  const spawnImpl = ((command: string, args: readonly string[], options: SpawnOptions) => {
    const child = createChild(41_000 + children.length);
    calls.push({ command, args: [...args], options });
    children.push(child);
    if (autoClose) {
      queueMicrotask(() => {
        child.stdout.end();
        child.stderr.end();
        child.child.emit("close", 0, null);
      });
    }

    return child.child;
  }) as NonNullable<SpawnDeps["spawnImpl"]>;

  return { calls, children, spawnImpl };
}

function createContext(
  root: string,
  sessionId: string,
): {
  readonly context: ExtensionContext;
  readonly notifications: Array<{
    readonly text: string;
    readonly severity: "info" | "warning" | "error" | undefined;
  }>;
} {
  const notifications: Array<{
    readonly text: string;
    readonly severity: "info" | "warning" | "error" | undefined;
  }> = [];
  const context = {
    ui: {
      notify(text: string, severity?: "info" | "warning" | "error"): void {
        notifications.push({ text, severity });
      },
    } as ExtensionContext["ui"],
    mode: "print",
    hasUI: false,
    cwd: root,
    sessionManager: SessionManager.inMemory(root, { id: sessionId }),
    get modelRegistry(): ExtensionContext["modelRegistry"] {
      throw new Error("async architecture contract must not read modelRegistry");
    },
    model: undefined,
    scopedModels: [],
    isIdle: () => true,
    isProjectTrusted: () => true,
    signal: undefined,
    abort(): never {
      throw new Error("async architecture contract must not abort");
    },
    hasPendingMessages: () => false,
    shutdown(): never {
      throw new Error("async architecture contract must not shut down Pi");
    },
    getContextUsage(): never {
      throw new Error("async architecture contract must not inspect context usage");
    },
    compact(): never {
      throw new Error("async architecture contract must not compact");
    },
    getSystemPrompt(): never {
      throw new Error("async architecture contract must not read the system prompt");
    },
  } satisfies ExtensionContext;

  return { context, notifications };
}

function createPi(): {
  readonly pi: ExtensionAPI;
  readonly messages: Array<{ readonly message: unknown; readonly options: unknown }>;
} {
  const messages: Array<{ readonly message: unknown; readonly options: unknown }> = [];
  const pi = {
    sendMessage(message: unknown, options: unknown): void {
      messages.push({ message, options });
    },
  } as ExtensionAPI;

  return { pi, messages };
}

function createEntry(
  root: string,
  event: "PreToolUse" | "SessionStart",
  asyncRewake: boolean,
): RoutingEntry {
  return {
    scope: "project",
    marketplace: "catalog-parity",
    pluginId: "plugin-parity",
    resolvedSource: asAbsolutePluginRoot(path.join(root, "plugin-source")),
    claudeEvent: event,
    matcher: { kind: "match-all" },
    rawMatcher: "",
    handlerDecl: asyncRewake
      ? {
          type: "command",
          command: "/opt/hooks/parity",
          args: ["--exact"],
          timeout: 600,
          asyncRewake: true,
        }
      : {
          type: "command",
          command: "/opt/hooks/parity",
          args: ["--exact"],
          timeout: 600,
        },
    declarationIndex: 0,
    origin: PLUGIN_HOOK_ORIGIN,
    ifPredicate: { kind: "match-all" },
    options: resolveOptions(undefined),
  } satisfies RoutingEntry;
}

function destroyChildren(children: readonly ChildHarness[]): void {
  for (const child of children) {
    child.child.removeAllListeners();
    child.stdin.destroy();
    child.stdout.destroy();
    child.stderr.destroy();
  }
}

function assertLaneParity(syncEnv: NodeJS.ProcessEnv, asyncEnv: NodeJS.ProcessEnv): void {
  const marker = "PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH";
  assert.strictEqual(typeof syncEnv[marker], "string");
  assert.notStrictEqual(syncEnv[marker], asyncEnv[marker]);
  assert.deepStrictEqual({ ...syncEnv, [marker]: asyncEnv[marker] }, asyncEnv);
}

async function waitForPidTable(
  loc: ReturnType<typeof locationsFor>,
  expected: readonly PidTableEntry[],
): Promise<void> {
  // The registry persists the table after `close` through async file
  // operations it does not await, so the test reads the file until it
  // settles. Wall-clock time is the only bound: a count of attempts is not,
  // because a fast runner exhausts it in a fraction of the deadline.
  const deadline = process.hrtime.bigint() + 2_000_000_000n;
  while (process.hrtime.bigint() < deadline) {
    const entries = await readPidTable(loc);
    if (isDeepStrictEqual(entries, expected)) {
      return;
    }

    await new Promise<void>((resolve) => {
      setImmediate(resolve);
    });
  }

  assert.deepStrictEqual(await readPidTable(loc), expected, "PID table did not reach exact state");
}

test("keeps PreToolUse hook environments equal across sync and async lanes except the marker", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const root = await mkdtemp(path.join(tmpdir(), "async-architecture-pretool-parity-"));
  shutdownInMemoryChildren(runtime);
  const locations = locationsFor("project", root);
  const context = createContext(root, "session-pretool-parity");
  const pi = createPi();
  const syncEntry = createEntry(root, "PreToolUse", false);
  const asyncEntry = createEntry(root, "PreToolUse", true);
  const processes = createSpawnHarness(true);

  try {
    // act
    await dispatchHookExec(
      syncEntry,
      { toolName: "bash", input: {} },
      context.context,
      pi.pi,
      runtime,
      { spawnImpl: processes.spawnImpl },
    );
    await spawnAndRegister(
      runtime,
      asyncEntry,
      { toolName: "bash", input: {} },
      context.context,
      pi.pi,
      locations,
      {
        spawnImpl: processes.spawnImpl,
        dispatchId: () => "dispatch-pretool-parity",
      },
    );
    const syncEnvironment = processes.calls[0]?.options.env ?? {};
    const asyncEnvironment = processes.calls[1]?.options.env ?? {};

    // assert
    // D-07-03: the parity claims below read `processes.calls`, and an empty
    // harness would satisfy every one of them vacuously. Pin the spawn count
    // first so the gate cannot report parity over two environments it never saw.
    assert.strictEqual(
      processes.calls.length,
      2,
      "D-07-03: expected one sync and one async spawn; lane parity over an unspawned lane proves nothing",
    );
    assertLaneParity(syncEnvironment, asyncEnvironment);
    assert.deepStrictEqual(
      {
        CLAUDE_CODE_CHILD_SESSION: syncEnvironment.CLAUDE_CODE_CHILD_SESSION,
        CLAUDE_PID: syncEnvironment.CLAUDE_PID,
      },
      { CLAUDE_CODE_CHILD_SESSION: "1", CLAUDE_PID: String(process.pid) },
    );
    assert.strictEqual(
      asyncEnvironment["PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH"],
      "dispatch-pretool-parity",
    );
    assert.strictEqual(Object.hasOwn(syncEnvironment, "CLAUDE_ENV_FILE"), false);
    assert.strictEqual(Object.hasOwn(asyncEnvironment, "CLAUDE_ENV_FILE"), false);
  } finally {
    shutdownInMemoryChildren(runtime);
    destroyChildren(processes.children);
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});

test("keeps SessionStart env-file identity equal across sync and async lanes", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const root = await mkdtemp(path.join(tmpdir(), "async-architecture-session-parity-"));
  shutdownInMemoryChildren(runtime);
  const locations = locationsFor("project", root);
  const context = createContext(root, "session-start-parity");
  const pi = createPi();
  const syncEntry = createEntry(root, "SessionStart", false);
  const asyncEntry = createEntry(root, "SessionStart", true);
  const processes = createSpawnHarness(true);

  try {
    // act
    await dispatchHookExec(syncEntry, { reason: "startup" }, context.context, pi.pi, runtime, {
      spawnImpl: processes.spawnImpl,
    });
    await spawnAndRegister(
      runtime,
      asyncEntry,
      { reason: "startup" },
      context.context,
      pi.pi,
      locations,
      {
        spawnImpl: processes.spawnImpl,
        dispatchId: () => "dispatch-session-parity",
      },
    );
    const syncEnvironment = processes.calls[0]?.options.env ?? {};
    const asyncEnvironment = processes.calls[1]?.options.env ?? {};

    // assert
    // D-07-03: same visitation obligation as the PreToolUse lane -- an empty
    // spawn harness would green every parity assertion below.
    assert.strictEqual(
      processes.calls.length,
      2,
      "D-07-03: expected one sync and one async spawn; lane parity over an unspawned lane proves nothing",
    );
    assertLaneParity(syncEnvironment, asyncEnvironment);
    assert.strictEqual(
      asyncEnvironment["PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH"],
      "dispatch-session-parity",
    );
    assert.strictEqual(
      syncEnvironment.CLAUDE_ENV_FILE,
      path.join(
        root,
        ".pi",
        "pi-claude-marketplace",
        "data",
        "_shared",
        "claude-env-session-start-parity.env",
      ),
    );
    assert.strictEqual(asyncEnvironment.CLAUDE_ENV_FILE, syncEnvironment.CLAUDE_ENV_FILE);
  } finally {
    shutdownInMemoryChildren(runtime);
    destroyChildren(processes.children);
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});

test("prevents a pre-reload async child from affecting the advanced routing epoch", async () => {
  // arrange
  const runtime = createHooksRuntime();
  const root = await mkdtemp(path.join(tmpdir(), "async-architecture-reload-"));
  shutdownInMemoryChildren(runtime);
  const locations = locationsFor("project", root);
  const context = createContext(root, "session-reload");
  const pi = createPi();
  const entry = createEntry(root, "PreToolUse", true);
  const processes = createSpawnHarness(false);

  try {
    await spawnAndRegister(
      runtime,
      entry,
      { toolName: "bash", input: {} },
      context.context,
      pi.pi,
      locations,
      {
        spawnImpl: processes.spawnImpl,
        dispatchId: () => "dispatch-before-reload",
      },
    );
    const child = processes.children[0];
    child?.stderr.write("stale body");
    runtime.advanceGeneration();

    // act
    child?.emitExit(2);
    child?.emitClose();
    await waitForPidTable(locations, []);
    shutdownInMemoryChildren(runtime);

    // assert
    // D-07-03: "the pre-reload child raised nothing" is trivially true when no
    // child was ever spawned. Pin the spawn before concluding the advanced
    // epoch suppressed it.
    assert.strictEqual(
      processes.calls.length,
      1,
      "D-07-03: no pre-reload child was spawned, so the epoch-isolation claim below holds over nothing",
    );
    assert.notStrictEqual(child, undefined, "D-07-03: the spawn harness recorded no child process");
    assert.deepStrictEqual(pi.messages, []);
    assert.deepStrictEqual(context.notifications, []);
    assert.deepStrictEqual(child?.signals, []);
  } finally {
    shutdownInMemoryChildren(runtime);
    destroyChildren(processes.children);
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
});
