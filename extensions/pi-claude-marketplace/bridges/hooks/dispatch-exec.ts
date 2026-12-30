// bridges/hooks/dispatch-exec.ts -- hooks-bridge execution layer
// (EXEC-01..04 + PAYL-01 wiring + HOOK-05 env vars + D-60-01 / D-60-06).
//
// `dispatchHookExec(entry, event, ctx)` is the seam the composite handler
// in `dispatch.ts` fires once per routing-entry that survives the matcher
// filter. The body:
//
//   1. Build a `TranslationContext` from the dispatch-time `ExtensionContext`
//      and the payload of `entry.claudeEvent` through `buildPayload`
//      (`./hook-payload.ts`, PAYL-01 / D-60-04, HTYP-01).
//   2. Serialize the translated payload to JSON, truncating at 256 KB with a
//      top-level `_truncated: true` marker (EXEC-02 stdin cap).
//   3. Prepare the env: `process.env` without the token and telemetry
//      variables (D-CPL4-08) + `CLAUDE_PROJECT_DIR`,
//      `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA` (HOOK-05; containment-
//      guarded via `assertPathInside` per NFR-10) + (SessionStart only)
//      `CLAUDE_ENV_FILE = <dataRoot>/_shared/claude-env-<sessionId>.env`
//      (D-60-06). `CLAUDE_CODE_REMOTE` is intentionally UNSET (Pi runs
//      locally).
//   4. Pick exec-form vs shell-form per EXEC-04: `entry.handlerDecl.args
//      !== undefined` -> `spawn(command, args, { ..., shell: false })`;
//      otherwise -> `spawn(command, [], { ..., shell: entry.handlerDecl.shell
//      ?? true })`. Note: `args: []` is exec-form -- the discriminator is
//      "args defined" not "args non-empty". The exec form gets the three
//      path variables substituted into `command` and `args` (D-CF5-15).
//      Off Windows the hook is spawned `detached`, so it leads its own
//      process group.
//   5. Arm the SIGTERM -> 5s -> SIGKILL ladder (EXEC-02) against that
//      process group (`./process-group.ts`). `ladder.cancel()`
//      runs from the shared `claim()` closure, which both `child.once(
//      "close", ...)` and `child.once("error", ...)` call synchronously, to
//      close the TOCTOU window against the timer firing on a recycled pid;
//      the first call claims the one settle.
//   6. Collect the whole of stdout and stderr through `./stream-text.ts`. As
//      in Claude Code, a JSON answer of any size decides (EXEC-02); only the
//      collector's NFR-2 ceiling, far past what a hook prints, bounds it.
//      A SubagentStart hook of a foreground child also ends when the child's
//      session does: it settles at once as a noop, and a second ladder sends
//      the SIGTERM and, 5s later, the SIGKILL (D-FCH-02).
//   7. Stream stdin: attach `child.stdin.on("error", hookDebugLog)` BEFORE
//      `child.stdin.end(payload)` so an EPIPE from a fast-exiting child
//      cannot escape as an unhandled exception.
//   8. On `close`, write stderr to `hookDebugLog` (EXEC-03) and return
//      `parseHookStdout(code, stdout, stderr, entry.claudeEvent)`. A failed
//      exit carries its stderr as a failure, which the dispatch notices show
//      (D-PG5-10); the exec layer shows nothing itself, and a hook that its
//      own timeout ended discards the output and exit code. A failed hook that sets
//      `onFailure: "block"` blocks instead (D-CF5-18, `./on-failure.ts`): a
//      start failure (`error`), an exit other than 0 and 2, a timeout, or
//      broken JSON stdout. A JSON deny still wins over that block. At every
//      end of the process, a PostCompact result also carries how the hook
//      ended (D-BG-503). Before the result settles, its `additionalContext`
//      passes the 10,000-character cap of `./context-cap.ts`, which saves a
//      longer string to a file and sends a preview in its place (D-PG5-14,
//      D-PG5-15); only the resolve of the `close` path waits for the save.
//
// Never-throws contract: every error path resolves to a noop +
// `hookDebugLog`, or to the onFailure block when the hook asks for one. The
// outer `try/catch` wraps the setup (containment violation, etc.), and a
// `try/catch` of its own wraps the spawn call, so the composite handler never
// crashes against malformed configs; a hook that cannot start blocks under
// `onFailure: "block"`, and otherwise its noop carries a `spawn` failure (a
// child `error` event) or a `run` failure (an exception in the runner)
// (D-PG5-10). `startErrorText` (./start-error.ts) gives the text of a child
// `error` event and of an exception of the spawn call, so neither repeats a
// saved option value (D-PO1-09). Every other exception keeps its own text,
// with absolute paths redacted.
//
// Whitelist note: this is one of exactly FIVE sanctioned
// `node:child_process` import sites in the extension tree (the others are
// `platform/git-process.ts`, which starts every git process, the async-rewake
// registry at `bridges/hooks/async-rewake/registry.ts`,
// `platform/package-manager.ts`, and `platform/prompt-shell.ts`).
// The architecture-test gate at `test/architecture/no-shell-out.test.ts`
// enforces the 5-element set; adding a sixth file requires an explicit edit
// there + an update to the sibling "exactly five files" assertion, with
// justification in the docstring header.

import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";

import { locationsFor } from "../../persistence/locations.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";

import { MARKER_ENV, spawnAndRegister } from "./async-rewake/registry.ts";
import { capHookContext } from "./context-cap.ts";
import { endedResult } from "./ended-result.ts";
import { installTimerLadder } from "./exec-timer.ts";
import { hookPathVars, prepareHookEnv } from "./hook-env.ts";
import { saveHookOutput } from "./hook-output-files.ts";
import { buildPayload } from "./hook-payload.ts";
import { MissingGuardShellError } from "./hook-shell.ts";
import { onFailureBlock } from "./on-failure.ts";
import { asGroupLeader } from "./process-group.ts";
import { planSpawn, serializeWithTruncation } from "./spawn-helpers.ts";
import { startErrorText } from "./start-error.ts";
import { ceilingBound, collectStreamText } from "./stream-text.ts";
import { resolveTimeoutSeconds } from "./timeout.ts";
import { buildTranslationContext, childHookIdentityOf } from "./translation-context.ts";
import { parseHookStdout } from "./wire-protocol.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { ClaudePluginVars } from "../../shared/vars.ts";
import type { HookIdentity, RunningHook, SpawnDeps } from "./async-rewake/registry.ts";
import type { HookContextSource } from "./context-cap.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { HookExitFacts } from "./on-failure.ts";
import type { RoutingEntry } from "./routing-state.ts";
import type { HooksRuntime } from "./runtime.ts";

// ──────────────────────────────────────────────────────────────────────────
// Constants
// ──────────────────────────────────────────────────────────────────────────

// planSpawn + serializeWithTruncation are shared with
// `async-rewake/registry.ts` via ./spawn-helpers.ts -- both sites build the
// same `child_process.spawn` invocation against the same `RoutingEntry` shape
// and both serialize stdin under the same EXEC-02 cap, so a single source of
// truth keeps the two execution paths from drifting. The cap itself
// (`STDIN_TRUNCATION_BYTES`) is module-private to spawn-helpers.ts, applied
// only inside `serializeWithTruncation`; neither execution site names it.

// ──────────────────────────────────────────────────────────────────────────
// Public surface
// ──────────────────────────────────────────────────────────────────────────

/**
 * EXEC-01..04 + PAYL-01 + HOOK-05 + D-60-01 + D-60-06 execution layer.
 *
 * NEVER throws. Every error / timeout / parse failure path resolves to a
 * noop + `hookDebugLog`, which carries the failure of a failed exit or start
 * (D-PG5-10), except that a hook with `onFailure: "block"` turns a start
 * failure, an unexpected exit, a timeout, or broken JSON stdout into a block
 * (D-CF5-18). The composite handler
 * runs the bucket in parallel, folds the returned arms in
 * routing order (D-CF5-09), and dispatches to the per-Pi-event adapter
 * (D-60-03).
 *
 * `deps` is the spawn injection point, shared verbatim with
 * `spawnAndRegister` (see `SpawnDeps` in `async-rewake/registry.ts`) and
 * forwarded to it unchanged on the async branch. Production callers omit it
 * and take `child_process.spawn` plus `randomUUID`; a test passes a recording
 * stub so the exec arms are observable without spawning anything. Injection is
 * deliberate: CONVENTIONS.md rules out a module-global `_set*ForTest` seam,
 * which is what this parameter replaced.
 */
export async function dispatchHookExec(
  entry: RoutingEntry,
  event: unknown,
  ctx: ExtensionContext,
  pi: ExtensionAPI | undefined,
  runtime: HooksRuntime,
  deps: SpawnDeps = {},
): Promise<HookExecResult> {
  // HOOK-06 / EXEC-05 / D-62-01 / D-BG-205: background delegation of an
  // `asyncRewake` or a plain `async` hook, which Claude Code runs in the
  // background, so its exit code and decisions decide nothing. Strict `=== true`
  // discriminator (HOOK-03 lenient stance: any non-`true` value -- including
  // a string `"yes"` -- flows to the sync EXEC-01..04 path). The fold
  // cannot distinguish a sync `{kind:"noop"}` from this async-spawned
  // `{kind:"noop"}`, so the D-CF5-09 fold (stop, then first block, then first
  // ask, then mutation) is preserved across mixed declaration-order interleave
  // (D-62-02). `spawnAndRegister` is itself fire-and-forget -- the
  // spawn + register step is awaited; the child's exit is NOT.
  //
  // `pi` is optional in the signature for in-tree test ergonomics (the
  // 4 pre-existing test harnesses that call `dispatchHookExec` directly
  // never exercise the async arm), but production callers in
  // `dispatch.ts` always thread the live `ExtensionAPI` through. When
  // the async arm fires without `pi`, the registry call is skipped and
  // the noop arm logged -- never throw.
  if (entry.handlerDecl.asyncRewake === true || entry.handlerDecl.async === true) {
    if (pi === undefined) {
      hookDebugLog(
        `async-rewake: pi missing on async dispatch (${entry.pluginId}/${entry.claudeEvent}); skipping spawn`,
      );
      return { kind: "noop" };
    }

    let spawned = false;
    try {
      const loc = locationsFor(entry.scope, runtime.projectFolder(ctx.cwd));
      spawned = await spawnAndRegister(runtime, entry, event, ctx, pi, loc, deps);
    } catch (err) {
      hookDebugLog(
        `async-rewake: spawnAndRegister threw (${entry.pluginId}/${entry.claudeEvent}): ${errorMessage(err)}`,
      );
    }

    return spawnedResult(entry, spawned);
  }

  try {
    const identity = runtime.childIdentityFor(ctx.sessionManager.getSessionId());
    const transCtx = buildTranslationContext(ctx, childHookIdentityOf(identity));
    const stdinPayload = buildPayload(entry.claudeEvent, event, transCtx);
    const stdinJson = serializeWithTruncation(stdinPayload);
    // D-FCH-02: a foreground child keeps its files in the main session's
    // project. The hook itself still runs in the child's own folder.
    const loc = locationsFor(entry.scope, runtime.projectFolder(transCtx.cwd));
    // A command can opt into the background on stdout. The orphan reaper
    // needs its marker in the environment before the process starts.
    const background =
      pi === undefined
        ? undefined
        : {
            pi,
            runtime,
            event,
            ctx,
            dispatchId: randomUUID(),
            capturedGeneration: runtime.currentGeneration(),
            sessionId: transCtx.ownSessionId,
          };
    const env = await prepareHookEnv(
      entry,
      transCtx,
      loc,
      background && { [MARKER_ENV]: background.dispatchId },
    );
    const vars = hookPathVars(entry, transCtx, loc);
    // D-FCH-02: a foreground child that ended starts no start hook, and its
    // running one ends with it.
    const stop = entry.claudeEvent === "SubagentStart" ? runtime.startSignal : undefined;
    return stop?.aborted === true
      ? { kind: "noop" }
      : await spawnAndCollect(entry, vars, env, stdinJson, loc, deps, { stop, background });
  } catch (err) {
    return runFailed(
      entry,
      redactAbsolutePaths(errorMessage(err)),
      err instanceof MissingGuardShellError,
    );
  }
}

/**
 * The result of a run that failed before the hook had a process, with `error`
 * as its text, which is shown as it is. D-CF5-18: such a hook blocks when it
 * sets onFailure "block". The text goes in as stderr, so the block reason ends
 * with it; without the block, the noop carries the text as a runner failure
 * (D-PG5-10).
 */
function runFailed(entry: RoutingEntry, error: string, blockWithoutBash?: boolean): HookExecResult {
  hookDebugLog(`exec: caught (${entry.pluginId}/${entry.claudeEvent}): ${error}`);
  const noop: HookExecResult = { kind: "noop", failure: { kind: "run", error } };
  const facts: HookExitFacts = {
    blockWithoutBash,
    startFailed: true,
    timedOut: false,
    exitCode: null,
    stdout: "",
    stderr: error,
  };
  return endedResult(entry, facts, noop, onFailureBlock(entry, facts, noop));
}

/**
 * D-RG10-03: the result of a background hook. A skill's background hook is a
 * success once its spawn started it, and its end is not waited for. Claude
 * Code's handling of a background `once` hook is not verified.
 */
function spawnedResult(entry: RoutingEntry, spawned: boolean): HookExecResult {
  return spawned && entry.origin.kind === "skill"
    ? { kind: "noop", succeeded: true }
    : { kind: "noop" };
}

/**
 * D-PG5-14 / D-PG5-16: the parsed result with its `additionalContext` capped
 * alone, before any join with another hook's. The string saves as `stdout`
 * when it is the trimmed plain stdout, and as `additionalContext` otherwise.
 * Never rejects, because the cap never does.
 */
async function withCappedContext(
  parsed: HookExecResult,
  stdout: string,
  loc: ScopedLocations,
  deps: SpawnDeps,
): Promise<HookExecResult> {
  const context = parsed.additionalContext;
  if (context === undefined) {
    return parsed;
  }

  const source: HookContextSource = context === stdout.trim() ? "stdout" : "additionalContext";
  const save = deps.saveHookOutput ?? saveHookOutput;
  const makeId = deps.dispatchId ?? randomUUID;
  const capped = await capHookContext(context, source, (text) => save(loc, makeId(), source, text));
  return { ...parsed, additionalContext: capped };
}

interface BackgroundDispatch extends HookIdentity {
  readonly pi: ExtensionAPI;
  readonly runtime: HooksRuntime;
  readonly ctx: ExtensionContext;
  readonly event: unknown;
}

function asyncSeconds(line: string): number | undefined {
  let answer: unknown;
  try {
    answer = JSON.parse(line);
  } catch {
    return undefined;
  }

  if (
    typeof answer !== "object" ||
    answer === null ||
    !("async" in answer) ||
    answer.async !== true
  ) {
    return undefined;
  }

  const ms = "asyncTimeout" in answer ? answer.asyncTimeout : undefined;
  return typeof ms === "number" && Number.isFinite(ms) && ms >= 0 ? ms / 1_000 : 15;
}

function timeoutResult(entry: RoutingEntry, seconds: number): HookExecResult {
  return entry.claudeEvent === "UserPromptSubmit"
    ? { kind: "noop", failure: { kind: "timeout", seconds } }
    : { kind: "noop" };
}

async function spawnAndCollect(
  entry: RoutingEntry,
  vars: ClaudePluginVars,
  env: NodeJS.ProcessEnv,
  stdinJson: string,
  loc: ScopedLocations,
  deps: SpawnDeps,
  {
    stop,
    background,
  }: { stop: AbortSignal | undefined; background: BackgroundDispatch | undefined },
): Promise<HookExecResult> {
  const spawnImpl = deps.spawnImpl ?? spawn;
  const plan = planSpawn(entry, vars);
  const timeoutSeconds = resolveTimeoutSeconds({
    raw: entry.handlerDecl.timeout,
    event: entry.claudeEvent,
    pluginId: entry.pluginId,
    // This lane awaits the child, so the turn waits with it.
    lane: "blocking",
    // The router sends this executor command hooks only (HTYP-01).
    handlerType: "command",
  });
  const ladderLabel = `${entry.pluginId}/${entry.claudeEvent}`;

  let child: ChildProcessWithoutNullStreams;
  try {
    child = spawnImpl(plan.command, [...plan.args], {
      cwd: env.CLAUDE_PROJECT_DIR,
      env,
      stdio: ["pipe", "pipe", "pipe"],
      shell: plan.shell,
      // The hook leads its own process group, which the ladder signals
      // (./process-group.ts). A detached Windows process would open a console
      // window of its own.
      detached: process.platform !== "win32",
    });
  } catch (err) {
    // Node's text can hold a saved value (D-PO1-09), so the error does not
    // reach the outer catch.
    return runFailed(entry, startErrorText(entry, err), plan.blockWithoutBash);
  }

  return await new Promise<HookExecResult>((resolve) => {
    let settled = false;

    const leader = asGroupLeader(child, deps);
    let drain: NodeJS.Timeout | undefined;
    const ladder = installTimerLadder(
      leader,
      timeoutSeconds,
      ladderLabel,
      entry.claudeEvent === "SessionEnd" ? finishDrain : undefined,
    );

    function finishDrain(): void {
      finish(child.exitCode);
      child.stdout.destroy();
      child.stderr.destroy();
    }

    // A descendant can hold a pipe open after the hook itself has exited.
    function waitForPipes(): void {
      drain = setTimeout(finishDrain, 10_000).unref();
    }

    child.once("exit", waitForPipes);

    // The first end of the process claims the one settle and stops the timer
    // at once; a later end finds it claimed.
    const claim = (): boolean => {
      if (settled) {
        return false;
      }

      settled = true;
      ladder.cancel();
      clearTimeout(drain);
      child.removeListener("exit", waitForPipes);
      stop?.removeEventListener("abort", end);
      return true;
    };

    // The session does not wait for the process, which gets the SIGTERM now.
    function end(): void {
      if (claim()) {
        installTimerLadder(leader, 0, ladderLabel);
        resolve({ kind: "noop" });
      }
    }

    stop?.addEventListener("abort", end);

    const stdout = collectStreamText(
      child.stdout,
      (err) => {
        hookDebugLog(`exec: stdout error (${ladderLabel}): ${errorMessage(err)}`);
      },
      ceilingBound("stdout", ladderLabel),
    );
    const stderr = collectStreamText(
      child.stderr,
      (err) => {
        hookDebugLog(`exec: stderr error (${ladderLabel}): ${errorMessage(err)}`);
      },
      ceilingBound("stderr", ladderLabel),
    );

    if (background !== undefined) {
      const { pi, runtime, event, ctx, dispatchId, capturedGeneration, sessionId } = background;
      function checkFirstLine(chunk: Buffer | string): void {
        if (!chunk.includes("\n")) {
          return;
        }

        child.stdout.removeListener("data", checkFirstLine);
        const text = stdout.text();
        const seconds = asyncSeconds(text.split("\n", 1).join(""));
        if (seconds !== undefined && !ladder.fired() && claim()) {
          const running: RunningHook = {
            child,
            dispatchId,
            stdout,
            stderr,
            seconds,
            capturedGeneration,
            sessionId,
          };
          resolve(
            spawnAndRegister(runtime, entry, event, ctx, pi, loc, { ...deps, running }).then(
              (started) => spawnedResult(entry, started),
            ),
          );
        }
      }

      child.stdout.on("data", checkFirstLine);
    }

    child.once("error", (err) => {
      const error = startErrorText(entry, err);
      hookDebugLog(`exec: spawn error (${entry.pluginId}/${entry.claudeEvent}): ${error}`);
      // D-CF5-18: a hook that cannot start blocks when it sets onFailure "block";
      // without the block, the noop carries the spawn failure (D-PG5-10).
      const noop: HookExecResult = { kind: "noop", failure: { kind: "spawn", error } };
      const facts: HookExitFacts = {
        blockWithoutBash: plan.blockWithoutBash,
        startFailed: true,
        timedOut: false,
        exitCode: null,
        stdout: "",
        stderr: stderr.text(),
      };
      const failure = onFailureBlock(entry, facts, noop);
      // A PostCompact run reads the start error, not the stderr.
      const started = { ...facts, stderr: error };
      const result = endedResult(entry, started, noop, failure);
      if (claim()) {
        resolve(result);
      }
    });

    function finish(code: number | null): void {
      if (!claim()) {
        return;
      }

      const timedOut = ladder.fired();
      const errText = timedOut ? "" : stderr.text();
      // EXEC-03: stderr goes to hookDebugLog; a failed exit also carries it to
      // the dispatch notices (D-PG5-10).
      if (errText.length > 0) {
        hookDebugLog(`exec: stderr (${entry.pluginId}/${entry.claudeEvent}): ${errText.trim()}`);
      }

      const outText = timedOut ? "" : stdout.text();
      const parsed = timedOut
        ? timeoutResult(entry, timeoutSeconds)
        : parseHookStdout(code, outText, errText, entry.claudeEvent);
      const facts: HookExitFacts = {
        blockWithoutBash: plan.blockWithoutBash,
        startFailed: false,
        timedOut,
        exitCode: timedOut ? null : code,
        stdout: outText,
        stderr: errText,
      };
      // Only the resolve waits for the cap, which never rejects.
      void withCappedContext(parsed, outText, loc, deps).then((capped) => {
        resolve(endedResult(entry, facts, capped, onFailureBlock(entry, facts, capped)));
      });
    }

    child.once("close", finish);

    // EPIPE defense: attach the error listener BEFORE write so a child
    // that exits before reading stdin doesn't surface as an unhandled
    // exception. `child.stdin` is non-null because the dispatcher opens
    // stdio: ["pipe", "pipe", "pipe"].
    child.stdin.on("error", (err) => {
      hookDebugLog(
        `exec: stdin error (${entry.pluginId}/${entry.claudeEvent}): ${errorMessage(err)}`,
      );
    });
    child.stdin.end(stdinJson);
  });
}
