// extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
//
// Bridge-owned registry of background hooks: `asyncRewake` and plain `async`
// (D-BG-205). Spawns each hook child as the leader of its own process group
// (`detached` off Windows, ../process-group.ts), holds them in an in-memory
// Map keyed by a UUID dispatchId, and watches each child. A plain async child gives its JSON
// answer to the model with the user's next prompt; an asyncRewake child that exits 2
// wakes the model with Claude Code's rewake text through pi.sendMessage with
// `display: false` matching Claude Code's <system-reminder> semantic: an idle
// Pi starts a turn with it, and a running turn reads it at its next turn
// boundary (D-BG-201, D-BG-202). An asyncRewake child is stopped at its
// timeout. A declared async hook runs until it ends, a reload, or the next
// start (D-PG5-17). A child that requested async on stdout has its own deadline.
//
// This is one of exactly FIVE sanctioned `node:child_process` import
// sites in the extension tree (closed-set whitelist at
// test/architecture/no-shell-out.test.ts). Adding a SIXTH site requires
// amending the whitelist set AND the sibling assertion in the SAME commit
// (D-58-01 atomic-supersession). The other sites are
// platform/git-process.ts (D-SG-01, which starts every git process),
// bridges/hooks/dispatch-exec.ts (EXEC-01..04 sync path),
// platform/package-manager.ts (D-PL9-11), and platform/prompt-shell.ts
// (D-CF1-02). This
// site (HOOK-06 / EXEC-05 / D-62-01) diverges from the sync site:
// the parent does NOT await child exit; a per-child
// handler watches for code 2 and triggers the HOOK-06 injection contract via
// `pi.sendMessage({ customType: "claude-hook-rewake", display: false, ... },
// { triggerTurn: true, deliverAs: "steer" })`.
//
// Responsibility boundary: this module owns the synchronous spawn +
// register step, the per-child exit handler (HOOK-06 inject + IL-2
// EXEMPTION notify), the `/reload` SIGKILL walk, and the orphan-reap
// pass that drains the persisted PID table at factory entry (D-62-05).
// It does NOT own the dispatcher decision to take the async branch -- the
// composite handler in `dispatch.ts` calls
// `spawnAndRegister` once per `async: true` or `asyncRewake: true` entry and
// folds `{ kind: "noop" }` into its reducer.
//
// IL-2 EXEMPTION (T-62-09): the single sanctioned runtime notify call
// in the entire `bridges/hooks/async-rewake/` subtree is the
// `rewakeSummary` surface of the exit-2 handler, routed through
// `notifyAsyncRewakeSummary` in `shared/notification-dispatch.ts` so the fallow
// rule `architecture/notify-chokepoint` stays green here.
// Runtime notify is otherwise forbidden in bridge code; the exemption
// exists because `rewakeSummary` is the upstream-mandated UI status
// surface declared in the plugin author's hook handler. Every other
// failure / completion path routes through `hookDebugLog` (OBS-01).

import { spawn, type ChildProcess } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { open, opendir, readFile, rm } from "node:fs/promises";
import path from "node:path";

import { atomicWriteJson } from "../../../shared/atomic-json.ts";
import { hookDebugLog } from "../../../shared/debug-log.ts";
import { errorMessage } from "../../../shared/errors.ts";
import { notifyAsyncRewakeSummary } from "../../../shared/notification-dispatch.ts";
import { openNotificationRun, requireNotificationMode } from "../../../shared/notification-run.ts";
import { assertPathInside } from "../../../shared/path-safety.ts";
import { capHookContext } from "../context-cap.ts";
import {
  INERT_TIMER_LADDER,
  installTimerLadder,
  type ChildLike,
  type TimerLadder,
} from "../exec-timer.ts";
import { hookPathVars, prepareHookEnv } from "../hook-env.ts";
import { saveHookOutput } from "../hook-output-files.ts";
import { buildPayload } from "../hook-payload.ts";
import { asGroupLeader, type SignalGroup } from "../process-group.ts";
import {
  ASYNC_RESPONSE_CUSTOM_TYPE,
  asyncAnswerHeld,
  type AsyncAnswerHook,
  type AsyncSessionStartDetails,
} from "../session-start-context.ts";
import { planSpawn, serializeWithTruncation } from "../spawn-helpers.ts";
import { startErrorText } from "../start-error.ts";
import {
  ceilingBound,
  collectStreamText,
  type StreamTextBound,
  type StreamText,
} from "../stream-text.ts";
import { resolveTimeoutSeconds } from "../timeout.ts";
import {
  buildTranslationContext,
  childHookIdentityOf,
  type HookDispatchContext,
} from "../translation-context.ts";

import { asyncAnswerTexts } from "./async-answer.ts";
import {
  pidTablePath,
  readPidTable,
  unlinkPidTable,
  writePidTable,
  type PidTableEntry,
} from "./pid-table.ts";
import { rewakeBody, rewakeLabel, rewakeSummaryText } from "./rewake-text.ts";

import type { ScopedLocations } from "../../../persistence/locations.ts";
import type { ExtensionAPI, ExtensionContext } from "../../../platform/pi-api.ts";
import type { RoutingEntry } from "../routing-state.ts";
import type { ChildJournalOwner, HooksRuntime, HooksRuntimeChildEntry } from "../runtime.ts";

// ──────────────────────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────────────────────

/**
 * D-62-05 marker env var. Mirrored into every spawned child's env so the
 * orphan-reap pass can probe `/proc/<pid>/environ` on Linux and refuse
 * to SIGKILL a stranger process that may have inherited a recycled pid.
 */
export const MARKER_ENV = "PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH" as const;
const MAX_CHILD_JOURNAL_BYTES = 1024 * 1024;
const MAX_CHILD_JOURNAL_ROWS = 4096;
const MAX_CHILD_JOURNALS_SCANNED = 1024;
const MAX_OWNER_TEXT = 256;

/**
 * The UTF-16 code units a plain `async` hook keeps of its stdout. Nothing stops the
 * hook (D-PG5-17), so its output is bounded instead; the bound is far past
 * the 10,000-character cap that its answer then passes (D-PG5-14).
 */
const PLAIN_ASYNC_STREAM_LIMIT = 8 * 1024 * 1024;

/**
 * The UTF-16 code units of the end of its stdout that a plain `async` hook
 * keeps past `PLAIN_ASYNC_STREAM_LIMIT`, so an answer on its last line, after
 * many progress lines, still reaches the model (D-BG-205).
 */
const PLAIN_ASYNC_STREAM_TAIL = 64 * 1024;

/**
 * HOOK-06: custom-message type for the exit-2 injection. The hooks bridge also
 * reads it to recognize the run that a rewake wakes (D-BG-210).
 */
export const REWAKE_CUSTOM_TYPE = "claude-hook-rewake" as const;

// ──────────────────────────────────────────────────────────────────────────
// Types
// ──────────────────────────────────────────────────────────────────────────

/**
 * Per-child in-memory registry row: the bridge-facing name for
 * `HooksRuntimeChildEntry`. The one value built here is handed straight to
 * `runtime.registerChild`, whose parameter is that row, so the two are one
 * declaration rather than two that happen to match structurally.
 */
// fallow-ignore-next-line unused-type -- WR-01 compatibility: preserve the published registry row type; it remains internally consumed and has no replacement public binding.
export type AsyncRewakeEntry = HooksRuntimeChildEntry;

/**
 * What the exit handler of one child needs from its dispatch: the event's
 * context and API, the runtime that records a sent wake (D-PG5-06), the
 * hook's Claude label for the default rewake prefix, the command the hook
 * declares, which names the hook of a SessionStart answer
 * (HOOKASYNCRESUME-01), and the writer that saves an answer's text over the
 * model's limit (D-PG5-15).
 */
interface RewakeExit {
  readonly ctx: ExtensionContext;
  readonly pi: ExtensionAPI;
  readonly runtime: HooksRuntime;
  readonly label: string;
  readonly lane: BackgroundLane;
  readonly command: string | undefined;
  readonly saveHookOutput: typeof saveHookOutput;
}

/**
 * The two background lanes: an `asyncRewake` hook wakes the model on exit 2
 * (D-BG-201); a plain `async` hook gives its answer to the model with the
 * user's next prompt (D-BG-205). `asyncRewake` implies async, as upstream.
 */
type BackgroundLane = "rewake" | "plain";

function laneOf(entry: RoutingEntry): BackgroundLane {
  return entry.handlerDecl.asyncRewake === true ? "rewake" : "plain";
}

// The bound of one output stream of a background hook. An `asyncRewake` hook
// keeps each stream whole (EXEC-02) up to the collector's NFR-2 ceiling,
// because its declared `timeout` can let it print for days. A plain async
// hook has no timer, so it keeps less: the first `PLAIN_ASYNC_STREAM_LIMIT`
// UTF-16 code units of its stdout and the last `PLAIN_ASYNC_STREAM_TAIL`, and
// none of its stderr, which nothing reads. The collector still reads the
// stderr pipe to its end, so the hook never blocks on a full pipe.
function streamBoundFor(
  entry: RoutingEntry,
  lane: BackgroundLane,
  stream: "stdout" | "stderr",
): StreamTextBound {
  const label = `${entry.pluginId}/${entry.claudeEvent}`;
  if (lane !== "plain") {
    return ceilingBound(stream, label);
  }

  if (stream === "stderr") {
    return {
      limit: 0,
      onLimit: () => {
        hookDebugLog(
          `async-hook: stderr not kept; a plain async hook's stderr is unread (${label})`,
        );
      },
    };
  }

  return {
    limit: PLAIN_ASYNC_STREAM_LIMIT,
    tail: PLAIN_ASYNC_STREAM_TAIL,
    onLimit: () => {
      hookDebugLog(
        `async-hook: stdout past ${PLAIN_ASYNC_STREAM_LIMIT} UTF-16 code units dropped; ` +
          `the last ${PLAIN_ASYNC_STREAM_TAIL} kept (${label})`,
      );
    },
  };
}

/**
 * Chooses the timer of a background child before it spawns, and returns what
 * installs it on the child. An `asyncRewake` hook keeps its declared
 * `timeout`, or 600 s, and the SIGTERM and SIGKILL ladder. A plain `async`
 * hook runs until it ends, as in Claude Code, so it gets no timer, and a
 * `timeout` it declares is ignored with one debug line (D-PG5-17).
 */
function ladderFor(entry: RoutingEntry, lane: BackgroundLane): (child: ChildLike) => TimerLadder {
  const label = `${entry.pluginId}/${entry.claudeEvent}`;
  if (lane === "plain") {
    if (entry.handlerDecl.timeout !== undefined) {
      hookDebugLog(
        `async-hook: timeout ${JSON.stringify(entry.handlerDecl.timeout)} ignored (${label}); ` +
          `a plain async hook runs until it ends`,
      );
    }

    return () => INERT_TIMER_LADDER;
  }

  const timeoutSeconds = resolveTimeoutSeconds({
    raw: entry.handlerDecl.timeout,
    event: entry.claudeEvent,
    pluginId: entry.pluginId,
    // This lane returns as soon as the child is registered, so upstream's
    // turn-blocking reductions do not apply -- see ../timeout.ts.
    lane: "background",
    // The router sends this executor command hooks only (HTYP-01).
    handlerType: "command",
  });
  return (child) => installTimerLadder(child, timeoutSeconds, label);
}

// ──────────────────────────────────────────────────────────────────────────
// Production dependency contracts
// ──────────────────────────────────────────────────────────────────────────

/**
 * The two process probes the orphan reap needs: a liveness/kill signal and a
 * `/proc/<pid>/environ` reader. Injected rather than called directly so a test
 * can drive the D-62-05 reap deterministically -- SIGKILL against a live
 * stranger pid, and a `/proc` read on a non-Linux host, are both unavailable
 * to a unit test. Production never passes them: `reapOrphans`, `isPidAlive`
 * and `readProcEnvironMarker` all default to `DEFAULT_ORPHAN_PROBES`, and
 * `event-router.ts`'s sole `reapOrphans(runtime, loc)` call takes that default.
 *
 * Exported because `reapOrphans` names it in its signature (a caller that
 * substitutes probes has to be able to name the shape it is passing).
 */
export interface OrphanProbes {
  readonly killProbe: (pid: number, sig: number | NodeJS.Signals) => void;
  readonly environReader: (pid: number) => Promise<string>;
}

const DEFAULT_ORPHAN_PROBES: OrphanProbes = {
  killProbe: (pid, sig) => {
    process.kill(pid, sig);
  },
  environReader: (pid) => readFile(`/proc/${pid}/environ`, "utf8"),
};

// ──────────────────────────────────────────────────────────────────────────
// Public surface: spawnAndRegister
// ──────────────────────────────────────────────────────────────────────────

/**
 * Dependencies the spawn path takes from its caller. Both default to the
 * production implementation; tests supply their own instead of rewriting
 * module state.
 */
export interface SpawnDeps {
  readonly spawnImpl?: typeof spawn;
  /**
   * Signals the process group a hook leads. With Node's `spawn` it defaults
   * to Node's group signal; with a `spawnImpl` of the caller's it defaults to
   * none, so each signal reaches the child alone (../process-group.ts).
   */
  readonly signalGroup?: SignalGroup;
  readonly dispatchId?: () => string;
  readonly pidTableWriter?: typeof writePidTable;
  /**
   * Saves a hook's context string over the model's limit and resolves to its
   * path (D-PG5-15). Defaults to `saveHookOutput` of ../hook-output-files.ts.
   */
  readonly saveHookOutput?: typeof saveHookOutput;
}

export interface HookIdentity {
  readonly capturedGeneration: number;
  readonly sessionId: string;
  readonly dispatchId: string;
}

interface HookLaunch extends HookIdentity {
  readonly start: () => ChildProcess | undefined;
  readonly label: string;
  readonly stdinJson: string;
}

export interface RunningHook extends HookIdentity {
  readonly child: ChildProcess;
  readonly stdout: StreamText;
  readonly stderr: StreamText;
  readonly seconds: number;
}

async function prepareLaunch(
  runtime: HooksRuntime,
  entry: RoutingEntry,
  event: unknown,
  ctx: ExtensionContext,
  loc: ScopedLocations,
  deps: SpawnDeps,
): Promise<HookLaunch> {
  const spawnImpl = deps.spawnImpl ?? spawn;
  const dispatchId = (deps.dispatchId ?? randomUUID)();
  const capturedGeneration = runtime.currentGeneration();
  const identity = runtime.childIdentityFor(ctx.sessionManager.getSessionId());
  const transCtx = buildTranslationContext(ctx, childHookIdentityOf(identity));
  const stdinPayload = buildPayload(entry.claudeEvent, event, transCtx);
  const env = await prepareAsyncEnv(entry, transCtx, loc, dispatchId);
  const plan = planSpawn(entry, hookPathVars(entry, transCtx, loc));

  return {
    dispatchId,
    capturedGeneration,
    sessionId: transCtx.ownSessionId,
    stdinJson: serializeWithTruncation(stdinPayload),
    label: rewakeLabel(entry.claudeEvent, stdinPayload),
    start() {
      try {
        return spawnImpl(plan.command, [...plan.args], {
          cwd: env.CLAUDE_PROJECT_DIR,
          env,
          stdio: ["pipe", "pipe", "pipe"],
          shell: plan.shell,
          detached: process.platform !== "win32",
        });
      } catch (err) {
        hookDebugLog(
          `async-rewake: spawn threw (${entry.pluginId}/${entry.claudeEvent}): ${startErrorText(entry, err)}`,
        );
        return undefined;
      }
    },
  };
}

/**
 * EXEC-05 / HOOK-06 / D-62-01 spawn + register seam. Resolves once the
 * in-memory entry is recorded AND the PID-table write has been issued;
 * the child's exit is observed asynchronously by the per-child handler
 * installed inside this function. Never throws -- every error arm
 * resolves with `hookDebugLog` so the composite-handler reducer's
 * `{ kind: "noop" }` arm is the only observable downstream effect.
 * Resolves `true` when the hook's process started and still runs, and `false`
 * otherwise, so a skill's background `once` hook is spent only after its
 * spawn (D-RG10-03).
 *
 * The signature accepts the dispatching `pi: ExtensionAPI` alongside
 * `ctx: ExtensionContext` because `sendMessage` lives on `ExtensionAPI`
 * in the installed peer-dep snapshot; passing both lets the exit handler
 * close over `pi.sendMessage` while keeping `notifyAsyncRewakeSummary`
 * (the IL-2-exempt notify seam) and `ctx.mode` available on `ctx`. On exit 2
 * the user sees the summary and the model wakes; any other exit shows and
 * sends nothing (D-BG-201, D-BG-204).
 */
export async function spawnAndRegister(
  runtime: HooksRuntime,
  entry: RoutingEntry,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  loc: ScopedLocations,
  deps: SpawnDeps & { readonly running?: RunningHook } = {},
): Promise<boolean> {
  const { running } = deps;
  const pidTableWriter = deps.pidTableWriter ?? writePidTable;

  try {
    const processInfo = running ?? (await prepareLaunch(runtime, entry, event, ctx, loc, deps));
    // Start and attach the listeners in the same tick. A failed launch
    // can emit its error before an awaited spawn returns.
    const child = "child" in processInfo ? processInfo.child : processInfo.start();
    if (child === undefined) {
      return false;
    }

    const { sessionId, dispatchId, capturedGeneration } = processInfo;
    const persistenceOwner = runtime.childSession()
      ? runtime.persistenceOwner(loc, sessionId, dispatchId)
      : undefined;
    const exit: RewakeExit = {
      ctx,
      pi,
      runtime,
      label: "label" in processInfo ? processInfo.label : entry.claudeEvent,
      lane: laneOf(entry),
      command: entry.handlerDecl.command,
      saveHookOutput: deps.saveHookOutput ?? saveHookOutput,
    };
    const pid = child.pid;
    if (pid === undefined) {
      stopPidlessChild(child, entry);
      return false;
    }

    const { stdout, stderr } = running ?? hookStreams(child, entry, exit.lane);
    const hookProcess = asGroupLeader(child, deps);
    const ladder =
      running === undefined
        ? ladderFor(entry, exit.lane)(hookProcess)
        : installTimerLadder(
            hookProcess,
            running.seconds,
            `${entry.pluginId}/${entry.claudeEvent}`,
          );

    const rewakeMessageField = entry.handlerDecl.rewakeMessage;
    const rewakeSummaryField = entry.handlerDecl.rewakeSummary;
    const asyncEntry: AsyncRewakeEntry = {
      dispatchId,
      pid,
      scope: entry.scope,
      marketplace: entry.marketplace,
      pluginId: entry.pluginId,
      claudeEvent: entry.claudeEvent,
      spawnedAt: new Date().toISOString(),
      rewakeMessage: typeof rewakeMessageField === "string" ? rewakeMessageField : undefined,
      rewakeSummary: typeof rewakeSummaryField === "string" ? rewakeSummaryField : undefined,
      child: hookProcess,
      ladder,
      stdout,
      stderr,
      capturedGeneration,
      loc,
      ...(persistenceOwner === undefined ? {} : { persistenceOwner }),
    };

    runtime.registerChild(asyncEntry);

    watchChild(child, asyncEntry, exit, pidTableWriter);

    if ("stdinJson" in processInfo) {
      sendInput(child, entry, processInfo.stdinJson);
    }

    // Persist the PID table snapshot so a parent crash mid-spawn leaves
    // a recoverable record. Fire-and-forget at the body's tail -- the
    // sync spawn + register has already completed; awaiting here only
    // bounds the resolve latency on the I/O.
    return await persistSpawnedChild(
      runtime,
      entry,
      loc,
      dispatchId,
      persistenceOwner,
      pidTableWriter,
    );
  } catch (err) {
    hookDebugLog(
      `async-rewake: spawnAndRegister threw (${entry.pluginId}/${entry.claudeEvent}): ${errorMessage(err)}`,
    );
    return false;
  }
}

function hookStreams(child: ChildProcess, entry: RoutingEntry, lane: BackgroundLane) {
  // Each `ChildProcess` is its own EventEmitter; its lifecycle listeners and
  // the owned-stream listeners live on their respective emitters. Node's default
  // `defaultMaxListeners = 10` applies per-instance, not across the
  // bridge, so no `setMaxListeners` adjustment is needed even for
  // large fan-ins.
  // EXEC-02: an asyncRewake hook keeps the whole of each stream up to the
  // NFR-2 ceiling, as Claude Code keeps every byte a hook prints; a plain
  // async hook keeps only the start and the end of its stdout (`streamBoundFor`).
  // The collectors attach their `end` listeners before the finalize
  // listeners below, so the decoder tail is in the text first.
  const stderr = collectStreamText(
    child.stderr,
    (err) => {
      hookDebugLog(
        `async-rewake: stderr error (${entry.pluginId}/${entry.claudeEvent}): ${errorMessage(err)}`,
      );
    },
    streamBoundFor(entry, lane, "stderr"),
  );
  const stdout = collectStreamText(
    child.stdout,
    (err) => {
      hookDebugLog(
        `async-rewake: stdout error (${entry.pluginId}/${entry.claudeEvent}): ${errorMessage(err)}`,
      );
    },
    streamBoundFor(entry, lane, "stdout"),
  );

  return { stderr, stdout };
}

function sendInput(child: ChildProcess, entry: RoutingEntry, stdinJson: string): void {
  // EPIPE defense: attach the stdin error listener BEFORE the write
  // so a child that exits before reading stdin cannot surface as an
  // unhandled exception. Mirrors the sync dispatch-exec.ts pattern.
  child.stdin?.on("error", (err) => {
    hookDebugLog(
      `async-rewake: stdin error (${entry.pluginId}/${entry.claudeEvent}): ${errorMessage(err)}`,
    );
  });
  child.stdin?.end(stdinJson);
}

function watchChild(
  child: ChildProcess,
  owned: AsyncRewakeEntry,
  exit: RewakeExit,
  pidTableWriter: typeof writePidTable,
): void {
  const { dispatchId, persistenceOwner, ladder } = owned;
  const { runtime } = exit;
  let exitOutcome:
    { readonly code: number | null; readonly signal: NodeJS.Signals | null } | undefined;
  let finalized = false;
  let drain: NodeJS.Timeout | undefined;
  let stderrEnded = child.stderr === null || child.stderr.readableEnded;
  let stdoutEnded = child.stdout === null || child.stdout.readableEnded;

  const finalizeOnce = (
    outcome: { readonly code: number | null; readonly signal: NodeJS.Signals | null } | undefined,
  ): void => {
    if (finalized) {
      return;
    }

    finalized = true;
    child.removeListener("exit", exited);
    clearTimeout(drain);
    finalizeChild(
      runtime,
      dispatchId,
      persistenceOwner,
      ladder.fired() ? undefined : outcome,
      exit,
      pidTableWriter,
    );
  };

  const finalizeAfterOwnedStreams = (): void => {
    if (exitOutcome !== undefined && stdoutEnded && stderrEnded) {
      finalizeOnce(exitOutcome);
    }
  };

  child.stderr?.once("end", () => {
    stderrEnded = true;
    finalizeAfterOwnedStreams();
  });
  child.stdout?.once("end", () => {
    stdoutEnded = true;
    finalizeAfterOwnedStreams();
  });
  function exited(code: number | null, signal: NodeJS.Signals | null): void {
    ladder.cancel();
    exitOutcome = { code, signal };
    finalizeAfterOwnedStreams();
    if (!finalized) {
      // A descendant can keep either pipe open after the hook exits.
      drain = setTimeout(() => {
        finalizeOnce(exitOutcome);
        for (const pipe of [child.stdout, child.stderr]) {
          pipe?.destroy();
        }
      }, 10_000).unref();
    }
  }

  // A hook can exit while the first async line is being handed over.
  if (child.exitCode !== null || child.signalCode !== null) {
    exited(child.exitCode, child.signalCode);
  } else {
    child.once("exit", exited);
  }

  child.once("close", (code, signal) => {
    ladder.cancel();
    finalizeOnce(exitOutcome ?? { code, signal });
  });
  child.once("error", (err) => {
    ladder.cancel();
    hookDebugLog(`async-rewake: child error dispatchId=${dispatchId}: ${errorMessage(err)}`);
    finalizeOnce(undefined);
  });
}

/**
 * Records a spawned hook in its table. A child session stops a hook its
 * journal could not record, so no background process of a child runs
 * unrecorded. A main session keeps the hook running, as before child journals
 * existed, and its next table write records the hook again. Resolves whether
 * the hook still runs.
 */
async function persistSpawnedChild(
  runtime: HooksRuntime,
  entry: RoutingEntry,
  loc: ScopedLocations,
  dispatchId: string,
  persistenceOwner: ChildJournalOwner | undefined,
  pidTableWriter: typeof writePidTable,
): Promise<boolean> {
  try {
    await persistPidTableForLoc(runtime, loc, persistenceOwner, pidTableWriter);
    return true;
  } catch (error: unknown) {
    if (persistenceOwner === undefined) {
      hookDebugLog(
        `async-rewake: pid table persistence failed (${entry.pluginId}/${entry.claudeEvent}): ${errorMessage(error)}`,
      );
      return true;
    }

    stopUnrecordedChild(runtime, dispatchId);
    hookDebugLog(`async-rewake: child journal persistence failed: ${errorMessage(error)}`);
    return false;
  }
}

function stopPidlessChild(child: ChildProcess, entry: RoutingEntry): void {
  const onSpawnError = (error: Error): void => {
    hookDebugLog(
      `async-rewake: spawn failed (${entry.pluginId}/${entry.claudeEvent}): ${startErrorText(entry, error)}`,
    );
  };

  child.once("error", onSpawnError);
  child.once("close", () => {
    child.removeListener("error", onSpawnError);
  });
  hookDebugLog(`async-rewake: child has no pid (${entry.pluginId}/${entry.claudeEvent})`);
  try {
    const killed = child.kill("SIGKILL");
    if (!killed) {
      hookDebugLog(
        `async-rewake: kill(SIGKILL) returned false for pid-less child (${entry.pluginId}/${entry.claudeEvent})`,
      );
    }
  } catch {
    // Best effort: the child may already have exited.
  }
}

function stopUnrecordedChild(runtime: HooksRuntime, dispatchId: string): void {
  const unrecorded = runtime.takeChild(dispatchId);
  if (unrecorded === undefined) {
    return;
  }

  unrecorded.ladder.cancel();
  try {
    unrecorded.child.kill("SIGKILL");
  } catch {
    // The hook may already have exited.
  }
}

// ──────────────────────────────────────────────────────────────────────────
// Per-child exit / error handlers
// ──────────────────────────────────────────────────────────────────────────

interface ChildOutcome {
  readonly code: number | null;
  readonly signal: NodeJS.Signals | null;
}

/** The exit handler of each background lane. */
const EXIT_HANDLERS: Record<
  BackgroundLane,
  (entry: HooksRuntimeChildEntry, exit: RewakeExit, outcome: ChildOutcome) => void
> = {
  rewake: (entry, exit, outcome) => {
    if (outcome.code !== 2) {
      hookDebugLog(
        `async-rewake: silent completion code=${outcome.code ?? "null"} signal=${outcome.signal ?? "null"} ` +
          `dispatchId=${entry.dispatchId} plugin=${entry.pluginId}`,
      );
      return;
    }

    wakeOnExitTwo(entry, exit);
  },
  plain: (entry, exit) => {
    void sendAsyncAnswer(entry, exit);
  },
};

function finalizeChild(
  runtime: HooksRuntime,
  dispatchId: string,
  persistenceOwner: ChildJournalOwner | undefined,
  outcome: { readonly code: number | null; readonly signal: NodeJS.Signals | null } | undefined,
  exit: RewakeExit,
  pidTableWriter: typeof writePidTable,
): void {
  const entry = runtime.takeChild(dispatchId);
  if (entry === undefined) {
    // Defensive guard for cleanup paths that removed the entry before a
    // terminal child event reached this closure.
    if (persistenceOwner !== undefined) {
      void removeCapturedChildRow(runtime, persistenceOwner, dispatchId).catch(() => {
        hookDebugLog("async-rewake: retired child journal cleanup failed");
      });
    }

    return;
  }

  void persistPidTableForLoc(runtime, entry.loc, entry.persistenceOwner, pidTableWriter).catch(
    (err: unknown) => {
      hookDebugLog(
        `async-rewake: terminal pid-table persistence failed dispatchId=${dispatchId}: ${errorMessage(err)}`,
      );
    },
  );

  if (outcome === undefined) {
    return;
  }

  // D-62-03 / D-59-03 captured-generation zombie defense. A slow child from
  // a prior `/reload` cycle must not inject into the freshly-hydrated
  // session.
  if (entry.capturedGeneration !== runtime.currentGeneration()) {
    hookDebugLog(
      `async-rewake: stale exit from prior load -- dispatchId=${dispatchId} ` +
        `capturedGeneration=${entry.capturedGeneration} ` +
        `currentGeneration=${runtime.currentGeneration()}`,
    );
    return;
  }

  try {
    requireNotificationMode(exit.ctx.mode);
  } catch (err: unknown) {
    hookDebugLog(`async-rewake: mode unavailable (${entry.pluginId}): ${errorMessage(err)}`);
    return;
  }

  // D-RG9-02: Claude Code ignores every output of a Notification hook, so a
  // background one gives no answer and its exit 2 wakes nothing. A wake would
  // start a run whose end arms the idle clock again. The two exit handlers are
  // the only paths that deliver a background hook's result, so this return
  // drops them all; the child is already retired above.
  if (entry.claudeEvent === "Notification") {
    hookDebugLog(
      `async-hook: answer and wake of a background Notification hook dropped ` +
        `(${entry.pluginId}/${entry.claudeEvent})`,
    );
    return;
  }

  EXIT_HANDLERS[exit.lane](entry, exit, outcome);
}

async function removeCapturedChildRow(
  runtime: HooksRuntime,
  owner: ChildJournalOwner,
  dispatchId: string,
): Promise<void> {
  const filePath = childJournalPath(owner);
  await runtime.runPidTableOperation(filePath, async () => {
    const journal = await readChildJournal(filePath, owner.loc);
    if (journal === undefined) {
      return;
    }

    const remaining = journal.entries.filter((row) => row.dispatchId !== dispatchId);
    if (remaining.length !== journal.entries.length) {
      await writeChildJournal(owner, remaining);
    }
  });
}

/**
 * D-BG-205: a plain async hook that ended, whatever its code, gives the model
 * its answer's texts with the user's next prompt, never waking it; the user sees
 * nothing. Claude Code can also give them while a turn runs. Each text passes
 * the 10,000-character cap alone, and the texts keep their order,
 * `systemMessage` first (D-PG5-14, D-PG5-16). In production a
 * reload during a save makes the old `pi` stale, so its `sendMessage` throws
 * and the answer is dropped; the generation check after the save covers a
 * runtime that is registered twice. A file the save wrote stays until the
 * 30-day sweep. A SessionStart answer whose every text the conversation
 * already holds is not sent and saves no file, as Claude Code decides
 * it, and each message of a SessionStart answer keeps the hook and every
 * uncapped text in its details (HOOKASYNCRESUME-01). Never rejects.
 */
async function sendAsyncAnswer(entry: HooksRuntimeChildEntry, exit: RewakeExit): Promise<void> {
  const { pi, runtime, saveHookOutput: save } = exit;
  const answer = asyncAnswerTexts(entry.stdout.text(), entry.claudeEvent);
  if (answer.length === 0) {
    hookDebugLog(`async-hook: no answer on stdout (${entry.pluginId}/${entry.claudeEvent})`);
  }

  const values = answer.map(({ text }) => text);
  const hook: AsyncAnswerHook = {
    pluginId: entry.pluginId,
    marketplace: entry.marketplace,
    command: exit.command,
  };
  if (
    entry.claudeEvent === "SessionStart" &&
    sessionStartAnswerHeld(entry, exit.ctx, hook, values)
  ) {
    hookDebugLog(
      `async-hook: answer not added, the conversation holds its text (${entry.pluginId}/${entry.claudeEvent})`,
    );
    return;
  }

  const details = answerDetails(entry, hook, values);
  const texts = await Promise.all(
    answer.map(({ source, text }) =>
      capHookContext(text, source, (whole) => save(entry.loc, entry.dispatchId, source, whole)),
    ),
  );
  if (entry.capturedGeneration !== runtime.currentGeneration()) {
    hookDebugLog(
      `async-hook: answer dropped after a reload (${entry.pluginId}/${entry.claudeEvent})`,
    );
    return;
  }

  for (const content of texts) {
    try {
      pi.sendMessage(
        {
          customType: ASYNC_RESPONSE_CUSTOM_TYPE,
          content,
          display: false,
          details,
        },
        { deliverAs: "nextTurn" },
      );
    } catch (err) {
      hookDebugLog(`async-hook: sendMessage threw (${entry.pluginId}): ${errorMessage(err)}`);
    }
  }
}

// HOOKASYNCRESUME-01: whether the conversation that the session holds has
// every text of the SessionStart answer `values` (`asyncAnswerHeld`). The
// projection, never the branch, as the synchronous resume check reads it. A
// read that throws holds nothing, so the answer is sent (NFR-2).
function sessionStartAnswerHeld(
  entry: HooksRuntimeChildEntry,
  ctx: ExtensionContext,
  hook: AsyncAnswerHook,
  values: readonly string[],
): boolean {
  try {
    return asyncAnswerHeld(ctx.sessionManager.buildSessionProjection().messages, hook, values);
  } catch (err: unknown) {
    hookDebugLog(`async-hook: session read failed (${entry.pluginId}): ${errorMessage(err)}`);
    return false;
  }
}

// The details of each message of an answer: a SessionStart answer also keeps
// its hook and every one of its texts (HOOKASYNCRESUME-01).
function answerDetails(
  entry: HooksRuntimeChildEntry,
  hook: AsyncAnswerHook,
  values: readonly string[],
): AsyncSessionStartDetails | { readonly pluginId: string; readonly dispatchId: string } {
  return entry.claudeEvent === "SessionStart"
    ? { ...hook, dispatchId: entry.dispatchId, event: "SessionStart", values }
    : { pluginId: entry.pluginId, dispatchId: entry.dispatchId };
}

/**
 * D-BG-201 / D-BG-202 / D-BG-204: an exit 2 shows the user the summary, then
 * wakes the model with Claude Code's rewake text. One `triggerTurn` send
 * starts a turn when Pi is idle and steers a running turn, as Claude Code's
 * `next`-priority notification does; the summary goes first, so its record
 * precedes the woken run's. Any other exit shows and sends nothing. A wake
 * sent while the Stop hooks run at the boundary continues that run, so the
 * runtime records the sent wake for `stop_hook_active` (D-BG-210, D-PG5-06).
 * The main session shows the summary of a foreground child, and the wake goes
 * to the child itself (D-FCH-02).
 *
 * IL-2 EXEMPTION (T-62-09): `rewakeSummary` is the single sanctioned runtime
 * notify call originating from `bridges/hooks/async-rewake/`, routed through
 * the canonical `shared/notification-dispatch.ts` seam.
 */
function wakeOnExitTwo(
  entry: HooksRuntimeChildEntry,
  { ctx, pi, runtime, label }: RewakeExit,
): void {
  try {
    const host = runtime.host({ pi, ctx });
    const run = openNotificationRun(host.pi, { kind: "hook" });
    notifyAsyncRewakeSummary(host.ctx, run, rewakeSummaryText(entry.rewakeSummary));
  } catch (err) {
    hookDebugLog(`async-rewake: notify failed (${entry.pluginId}): ${errorMessage(err)}`);
  }

  const content = rewakeBody(entry.rewakeMessage, label, entry.stderr.text(), entry.stdout.text());
  try {
    pi.sendMessage(
      {
        customType: REWAKE_CUSTOM_TYPE,
        content,
        display: false,
        details: {
          pluginId: entry.pluginId,
          dispatchId: entry.dispatchId,
        },
      },
      { triggerTurn: true, deliverAs: "steer" },
    );
    runtime.recordRewakeSent();
  } catch (err) {
    hookDebugLog(`async-rewake: sendMessage threw (${entry.pluginId}): ${errorMessage(err)}`);
  }
}

// ──────────────────────────────────────────────────────────────────────────
// /reload cleanup + orphan reap
// ──────────────────────────────────────────────────────────────────────────

/**
 * D-62-05 `/reload` cleanup walk. Iterates the in-memory registry,
 * cancels each timer ladder, and SIGKILLs the process group of each tracked
 * child best-effort. Idempotent: repeated calls on an empty registry are
 * no-ops. The persisted PID table is NOT touched here -- the orphan
 * reap path is responsible for draining that surface. Each child journal of
 * this runtime drops the rows of the hooks the walk stopped, and is removed
 * once it holds none: a child runner may exit before the stopped hooks'
 * `close` events would remove their rows.
 */
export async function shutdownInMemoryChildren(runtime: HooksRuntime): Promise<void> {
  const stoppedIds = new Set(runtime.shutdownChildren().map((entry) => entry.dispatchId));
  const owners = runtime.persistenceOwners();
  try {
    await Promise.all(
      owners.map(async (owner) => {
        const filePath = childJournalPath(owner);
        await runtime.runPidTableOperation(filePath, async () => {
          const journal = await readChildJournal(filePath, owner.loc);
          if (journal !== undefined) {
            await writeChildJournal(
              owner,
              journal.entries.filter((row) => !stoppedIds.has(row.dispatchId)),
            );
          }
        });
      }),
    );
  } finally {
    runtime.forgetPersistenceOwners();
  }
}

/**
 * D-62-05 / D-BG-207 orphan reap. Reads the per-scope PID table; for each
 * recorded PID this runtime does not own, probes liveness via `kill(pid, 0)`;
 * on Linux, verifies `/proc/<pid>/environ` carries our marker matching the
 * recorded `dispatchId`; SIGKILLs the process group of each owned PID and
 * soft-skips strangers. On
 * non-Linux, soft-skips every alive PID (the conservative path -- NEVER kill a
 * stranger). The rows of children this runtime still owns -- hooks the live
 * load started -- are kept and written back; the table is unlinked only when
 * this runtime owns no row of it, so the next process starts from a clean
 * slate.
 *
 * `probes` is the injection point for that walk (see `OrphanProbes`): the
 * production callers in `event-router.ts` pass nothing and get
 * `DEFAULT_ORPHAN_PROBES`, while a test supplies recording stubs so the
 * kill / marker-match / soft-skip arms are observable without a real child.
 */
export async function reapOrphans(
  runtime: HooksRuntime,
  loc: ScopedLocations,
  probes: OrphanProbes = DEFAULT_ORPHAN_PROBES,
): Promise<void> {
  if (runtime.childSession()) {
    return;
  }

  await runtime.runPidTableOperation(pidTablePath(loc), async () => {
    const owned = runtime.pidTableEntries(loc);
    const ownedIds = new Set(owned.map((entry) => entry.dispatchId));
    const entries = await readPidTable(loc);
    for (const tableEntry of entries) {
      if (!ownedIds.has(tableEntry.dispatchId)) {
        // eslint-disable-next-line no-await-in-loop -- bounded by the PID table's live orphans, one /proc read each
        await reapOrphan(tableEntry, probes);
      }
    }

    await (owned.length > 0
      ? writePidTable(
          loc,
          owned.map((entry) => ({ ...entry })),
        )
      : unlinkPidTable(loc));
  });
  await reapChildJournals(runtime, loc, probes);
}

/** D-62-05: SIGKILLs one table row's process group when it is alive and ours. */
async function reapOrphan(tableEntry: PidTableEntry, probes: OrphanProbes): Promise<void> {
  if (!isPidAlive(tableEntry.pid, probes)) {
    return;
  }

  if (process.platform !== "linux") {
    hookDebugLog(
      `async-rewake: orphan ${tableEntry.pid} marker-check skipped (platform=${process.platform})`,
    );
    return;
  }

  const marker = await readProcEnvironMarker(tableEntry.pid, probes);
  if (marker !== tableEntry.dispatchId) {
    hookDebugLog(
      `async-rewake: orphan ${tableEntry.pid} marker mismatch -- skipping ` +
        `(got=${marker ?? "(none)"} want=${tableEntry.dispatchId})`,
    );
    return;
  }

  try {
    killOrphanGroup(tableEntry.pid, probes);
  } catch (err) {
    hookDebugLog(`async-rewake: orphan ${tableEntry.pid} kill failed: ${errorMessage(err)}`);
  }
}

/**
 * SIGKILLs the process group an orphan leads, so the kill also reaches what
 * the hook's shell started (../process-group.ts). Its callers kill only a
 * process whose marker names the recorded dispatch, which they read on Linux
 * alone; off Windows every async hook is spawned `detached` and starts as a
 * group leader. A marked process that no longer leads a group, because it
 * moved itself with setpgid, is left alone, and its row stays until it exits
 * (D-62-05).
 */
function killOrphanGroup(pid: number, probes: OrphanProbes): void {
  probes.killProbe(-pid, "SIGKILL");
}

// ──────────────────────────────────────────────────────────────────────────
// Internal helpers (prepareEnv + persistence + probes)
//
// `planSpawn` and `serializeWithTruncation` live in `../spawn-helpers.ts`
// alongside the synchronous dispatch-exec path; the two execution sites
// share the same `RoutingEntry` shape and the same EXEC-02 stdin cap, so
// keeping a single source of truth prevents the exec-form discriminator
// and the truncation-marker placement from drifting.
// ──────────────────────────────────────────────────────────────────────────

/**
 * HOOK-05 env construction with the asyncRewake marker added on top.
 * Delegates to the shared `prepareHookEnv` and adds the
 * `PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH=<dispatchId>` entry the
 * orphan-reap probe matches against.
 *
 * Per-scope `loc` is supplied by the caller rather than derived from
 * `locationsFor(entry.scope, transCtx.cwd)` so user-scope (where `cwd`
 * is irrelevant) and project-scope agree on the same containment root
 * the dispatcher already chose.
 */
async function prepareAsyncEnv(
  entry: RoutingEntry,
  transCtx: HookDispatchContext,
  loc: ScopedLocations,
  dispatchId: string,
): Promise<NodeJS.ProcessEnv> {
  // The MARKER_ENV stamp is the only per-lane addition: async-rewake tags the
  // spawned child so a later reap can recognise its own dispatch.
  return prepareHookEnv(entry, transCtx, loc, { [MARKER_ENV]: dispatchId });
}

/**
 * Build a snapshot of the persisted PID table from the in-memory
 * registry filtered to the supplied scope/loc. Writes via the
 * `writePidTable` leaf (NFR-1 atomic). Never throws -- the leaf already
 * traps and `hookDebugLog`s its own failures.
 *
 * The shared `_shared/` dir gets a defensive `mkdir({ recursive: true })`
 * indirectly through `atomicWriteJson`'s own internal directory creation,
 * so a cold-start where the directory does not yet exist is handled
 * without an explicit `ensureSharedDataDir` call here.
 */
async function persistPidTableForLoc(
  runtime: HooksRuntime,
  loc: ScopedLocations,
  owner?: ChildJournalOwner,
  pidTableWriter: typeof writePidTable = writePidTable,
): Promise<void> {
  const journalPath = owner === undefined ? pidTablePath(loc) : childJournalPath(owner);
  await runtime.runPidTableOperation(journalPath, async () => {
    const snapshot: PidTableEntry[] = runtime
      .pidTableEntries(loc, owner)
      .map((entry) => ({ ...entry }));
    if (owner === undefined) {
      await pidTableWriter(loc, snapshot);
    } else {
      await writeChildJournal(owner, snapshot);
    }
  });
}

interface ChildJournal {
  readonly version: 1;
  readonly ownerPid: number;
  readonly sessionId: string;
  readonly ownerToken: string;
  readonly entries: readonly PidTableEntry[];
}

function validJournalText(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= MAX_OWNER_TEXT;
}

function childJournalPath(owner: ChildJournalOwner): string {
  const key = createHash("sha256")
    .update(JSON.stringify([owner.ownerPid, owner.sessionId, owner.ownerToken]))
    .digest("hex");
  return path.join(owner.loc.dataRoot, "_shared", "async-rewake-children", `${key}.json`);
}

function validPidRow(value: unknown): value is PidTableEntry {
  if (value === null || typeof value !== "object") {
    return false;
  }

  const row = value as Record<string, unknown>;
  return (
    Number.isSafeInteger(row.pid) &&
    typeof row.pid === "number" &&
    row.pid > 0 &&
    validJournalText(row.dispatchId) &&
    (row.scope === "user" || row.scope === "project") &&
    validJournalText(row.marketplace) &&
    validJournalText(row.plugin) &&
    typeof row.spawnedAt === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(row.spawnedAt)
  );
}

async function writeChildJournal(
  owner: ChildJournalOwner,
  entries: readonly PidTableEntry[],
): Promise<void> {
  if (
    !validJournalText(owner.sessionId) ||
    !validJournalText(owner.ownerToken) ||
    entries.length > MAX_CHILD_JOURNAL_ROWS ||
    entries.some((entry) => !validPidRow(entry))
  ) {
    throw new Error("child journal capacity or shape exceeded");
  }

  const filePath = childJournalPath(owner);
  await assertPathInside(owner.loc.dataRoot, filePath, "child journal write");
  if (entries.length === 0) {
    await rm(filePath, { force: true });
    return;
  }

  const envelope: ChildJournal = {
    version: 1,
    ownerPid: owner.ownerPid,
    sessionId: owner.sessionId,
    ownerToken: owner.ownerToken,
    entries,
  };
  if (Buffer.byteLength(JSON.stringify(envelope, null, 2) + "\n") > MAX_CHILD_JOURNAL_BYTES) {
    throw new Error("child journal capacity exceeded");
  }

  await atomicWriteJson(filePath, envelope);
}

async function readChildJournal(
  filePath: string,
  loc: ScopedLocations,
): Promise<
  { readonly owner: ChildJournalOwner; readonly entries: readonly PidTableEntry[] } | undefined
> {
  try {
    await assertPathInside(loc.dataRoot, filePath, "child journal read");
    const handle = await open(filePath, "r");
    let raw: string;
    try {
      const info = await handle.stat();
      if (!info.isFile()) {
        hookDebugLog("async-rewake: child journal is not regular");
        return undefined;
      }

      const bytes = Buffer.allocUnsafe(MAX_CHILD_JOURNAL_BYTES + 1);
      const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
      if (bytesRead > MAX_CHILD_JOURNAL_BYTES) {
        hookDebugLog("async-rewake: child journal oversized");
        return undefined;
      }

      raw = bytes.toString("utf8", 0, bytesRead);
    } finally {
      await handle.close();
    }

    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object") {
      hookDebugLog("async-rewake: child journal malformed");
      return undefined;
    }

    const envelope = parsed as Record<string, unknown>;
    if (
      envelope.version !== 1 ||
      !Number.isSafeInteger(envelope.ownerPid) ||
      typeof envelope.ownerPid !== "number" ||
      envelope.ownerPid <= 0 ||
      !validJournalText(envelope.sessionId) ||
      !validJournalText(envelope.ownerToken) ||
      !Array.isArray(envelope.entries) ||
      envelope.entries.length > MAX_CHILD_JOURNAL_ROWS ||
      !envelope.entries.every(validPidRow)
    ) {
      hookDebugLog("async-rewake: child journal malformed");
      return undefined;
    }

    const owner: ChildJournalOwner = {
      ownerPid: envelope.ownerPid,
      sessionId: envelope.sessionId,
      ownerToken: envelope.ownerToken,
      loc,
    };
    if (childJournalPath(owner) !== filePath) {
      hookDebugLog("async-rewake: child journal filename mismatch");
      return undefined;
    }

    return { owner, entries: envelope.entries };
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      hookDebugLog("async-rewake: child journal unreadable");
    }

    return undefined;
  }
}

function ownerIsDead(ownerPid: number, probes: OrphanProbes): boolean {
  try {
    probes.killProbe(ownerPid, 0);
    return false;
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException).code === "ESRCH";
  }
}

async function reapChildJournal(
  runtime: HooksRuntime,
  loc: ScopedLocations,
  filePath: string,
  probes: OrphanProbes,
): Promise<void> {
  await runtime.runPidTableOperation(filePath, async () => {
    const journal = await readChildJournal(filePath, loc);
    if (journal === undefined || !ownerIsDead(journal.owner.ownerPid, probes)) {
      return;
    }

    const unresolved: PidTableEntry[] = [];
    for (const row of journal.entries) {
      // eslint-disable-next-line no-await-in-loop -- bounded recovery checks each process in order
      if (!(await recoverChildRow(journal.owner, row, probes))) {
        unresolved.push(row);
      }
    }

    if (
      unresolved.length !== journal.entries.length &&
      ownerIsDead(journal.owner.ownerPid, probes)
    ) {
      await writeChildJournal(journal.owner, unresolved);
    }
  });
}

async function recoverChildRow(
  owner: ChildJournalOwner,
  row: PidTableEntry,
  probes: OrphanProbes,
): Promise<boolean> {
  if (!ownerIsDead(owner.ownerPid, probes)) {
    return false;
  }

  try {
    probes.killProbe(row.pid, 0);
  } catch (error: unknown) {
    return (error as NodeJS.ErrnoException).code === "ESRCH" && ownerIsDead(owner.ownerPid, probes);
  }

  if (process.platform !== "linux") {
    return false;
  }

  const marker = await readProcEnvironMarker(row.pid, probes);
  if (marker !== row.dispatchId || !ownerIsDead(owner.ownerPid, probes)) {
    return false;
  }

  try {
    killOrphanGroup(row.pid, probes);
    return true;
  } catch {
    return false;
  }
}

async function reapChildJournals(
  runtime: HooksRuntime,
  loc: ScopedLocations,
  probes: OrphanProbes,
): Promise<void> {
  const dirPath = path.join(loc.dataRoot, "_shared", "async-rewake-children");
  try {
    await assertPathInside(loc.dataRoot, dirPath, "child journal scan");
    const dir = await opendir(dirPath);
    let scanned = 0;
    for await (const entry of dir) {
      if (!entry.isFile() || !/^[a-f0-9]{64}\.json$/.test(entry.name)) {
        continue;
      }

      if (scanned === MAX_CHILD_JOURNALS_SCANNED) {
        hookDebugLog("async-rewake: child journal scan limit reached; work remains");
        break;
      }

      scanned += 1;

      await reapChildJournal(runtime, loc, path.join(dirPath, entry.name), probes);
    }
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      hookDebugLog("async-rewake: child journal scan unavailable");
    }
  }
}

/**
 * Probe whether `pid` is alive without delivering a signal. `kill(pid,
 * 0)` returns silently on success, throws ESRCH for a dead/missing pid,
 * and throws EPERM for an alive-but-not-ours pid. EPERM returns `true`
 * because the marker-check step downstream will refuse to SIGKILL a
 * stranger anyway -- the net effect is "alive but won't be touched".
 */
function isPidAlive(pid: number, probes: OrphanProbes = DEFAULT_ORPHAN_PROBES): boolean {
  try {
    probes.killProbe(pid, 0);
    return true;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if (code === "ESRCH") {
      return false;
    }

    if (code === "EPERM") {
      return true;
    }

    hookDebugLog(
      `async-rewake: isPidAlive unrecognized errno for pid ${pid}: ${errorMessage(err)}`,
    );
    return false;
  }
}

/**
 * Read the `PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH` marker from
 * `/proc/<pid>/environ` on Linux. Returns `undefined` on non-Linux, on
 * read failure, or when the marker is absent. Used by `reapOrphans`
 * to confirm a pid actually belongs to a child this extension spawned
 * (defense against pid recycling -- the OS may reuse a numeric pid for
 * an unrelated process between the table write and the reap).
 */
async function readProcEnvironMarker(
  pid: number,
  probes: OrphanProbes = DEFAULT_ORPHAN_PROBES,
): Promise<string | undefined> {
  try {
    const raw = await probes.environReader(pid);
    for (const pair of raw.split("\0")) {
      const eq = pair.indexOf("=");
      if (eq === -1) {
        continue;
      }

      if (pair.slice(0, eq) === MARKER_ENV) {
        return pair.slice(eq + 1);
      }
    }

    return undefined;
  } catch (err) {
    hookDebugLog(`async-rewake: /proc/${pid}/environ read failed: ${errorMessage(err)}`);
    return undefined;
  }
}
