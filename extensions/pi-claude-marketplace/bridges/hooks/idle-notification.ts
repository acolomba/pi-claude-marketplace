// bridges/hooks/idle-notification.ts
//
// Runs the Notification hooks whose matcher fires on `idle_prompt`, once, a
// delay after a run ends in the terminal and the user does nothing (HEVT-09).
// Pi raises no idle event, so the extension times the idle itself with the
// clock of `idle-clock.ts` (D-RG9-01).
//
// The clock arms at `agent_settled` when the run was not stopped by the user,
// the session is Pi's terminal (`tui`), the session is not a pi-subagents
// child, and a Notification hook is routed. The first user key after the run
// ends (`terminal-key.ts`), a new run (`agent_start`), and a submitted line
// (`input`) cancel it for that run; `session_shutdown` (a quit, a reload, or
// a session switch) stops it for the rest of the load. While a
// background child of pi-subagents runs, the clock holds, and the end of the
// last such child starts the delay from that end.
//
// At the fire the hooks run with Claude Code's idle input and nothing waits
// for them. Claude Code ignores every output of this hook, so the bridge
// discards their outcomes: no message, no notice, no context, no block
// (D-RG9-02). The matcher rule is the one of D-RG9-03. The delay comes from
// `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` (D-RG9-04).
//
// The four `pi.on` sites live here, not in `event-router.ts`, so the router
// stays under the complexity ceilings; the router calls this module once.
// Each guard that cannot decide arms nothing or runs nothing, and no handler
// throws past a Pi event (NFR-2).

import { IDLE_NOTIFICATION_TYPE } from "../../domain/components/hook-events.ts";
import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";

import { collectBucketOutcomes } from "./dispatch.ts";
import { createIdleClock } from "./idle-clock.ts";
import { isUserKey } from "./terminal-key.ts";

import type { AgentSettledEvent, ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { SubagentBus } from "../../platform/subagent-bus.ts";
import type { HookExecutor } from "./dispatch.ts";
import type { IdleTimer } from "./idle-clock.ts";
import type { NotificationEvent } from "./payloads/notification.ts";
import type { HooksRuntime } from "./runtime.ts";

/** Claude Code's idle delay. */
const DEFAULT_DELAY_MS = 60_000;

/** Node runs a longer delay after 1 ms and prints a TimeoutOverflowWarning on stderr. */
const TIMER_MAX_DELAY_MS = 2_147_483_647;

const IDLE_EVENT: NotificationEvent = {
  message: "Claude is waiting for your input",
  notification_type: IDLE_NOTIFICATION_TYPE,
};

/**
 * D-RG9-04: the idle delay in whole milliseconds from 1 to 2147483647, read
 * from `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS`; any other value
 * gives Claude Code's 60000.
 */
export function idleNotificationDelayMs(env: Readonly<Record<string, string | undefined>>): number {
  const knob = env.PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS;
  if (knob === undefined || !/^\d+$/.test(knob)) {
    return DEFAULT_DELAY_MS;
  }

  const delay = Number(knob);
  return delay >= 1 && delay <= TIMER_MAX_DELAY_MS ? delay : DEFAULT_DELAY_MS;
}

/** D-RG9-01: the clock's timer; it never keeps Pi alive. */
export function startUnrefIdleTimer(fire: () => void, delayMs: number): () => void {
  const handle = setTimeout(fire, delayMs);
  handle.unref();
  return () => {
    clearTimeout(handle);
  };
}

/** What the extension factory gives the idle clock (D-RG9-01, D-RG9-04). */
export interface IdleNotificationOptions {
  readonly delayMs: number;
  readonly timer: IdleTimer;
  readonly backgroundRuns: Pick<SubagentBus, "backgroundRunning" | "onBackgroundIdle">;
}

/** What the bridge gives the idle clock of one generation. */
export interface IdleNotificationDeps {
  readonly runtime: HooksRuntime;
  readonly isCurrent: () => boolean;
  readonly inCurrentSession: () => boolean;
  readonly executor: HookExecutor | undefined;
}

function attempt(failure: string, act: () => void): void {
  try {
    act();
  } catch (error: unknown) {
    hookDebugLog(`Notification: ${failure}: ${errorMessage(error)}`);
  }
}

function armsOn(
  deps: IdleNotificationDeps,
  event: AgentSettledEvent,
  ctx: ExtensionContext,
): boolean {
  return (
    !event.aborted &&
    ctx.mode === "tui" &&
    deps.inCurrentSession() &&
    deps.runtime.getRoutingBucket("Notification").length > 0
  );
}

// The key listener of the clock's wait. It reads each chunk once, keeps and
// logs none of it, and returns nothing, so the editor gets every byte.
function keyWatch(): {
  readonly listen: (ctx: ExtensionContext, onKey: () => void) => void;
  readonly stop: () => void;
} {
  let removeListener: (() => void) | undefined;
  const stop = (): void => {
    const remove = removeListener;
    removeListener = undefined;
    attempt("idle key listener not removed", () => {
      remove?.();
    });
  };

  return {
    listen: (ctx, onKey) => {
      stop();
      removeListener = ctx.ui.onTerminalInput((data) => {
        attempt("idle key not read", () => {
          if (isUserKey(data)) {
            stop();
            onKey();
          }
        });
        return undefined;
      });
    },
    stop,
  };
}

// The clock's read of the background runs. The clock reads it at a run's end
// and in its timer callback, where a throw would reach Node, so a read that
// throws counts as a running child: the clock holds and no hook runs.
function readsBackgroundRunning(
  backgroundRuns: IdleNotificationOptions["backgroundRuns"],
): () => boolean {
  return () => {
    try {
      return backgroundRuns.backgroundRunning();
    } catch (error: unknown) {
      hookDebugLog(`Notification: background runs not read: ${errorMessage(error)}`);
      return true;
    }
  };
}

// Starts the idle hooks of the kept context and returns before they finish.
function runIdleHooks(
  pi: ExtensionAPI,
  deps: IdleNotificationDeps,
  ctx: ExtensionContext | undefined,
): void {
  if (!deps.isCurrent() || ctx?.isIdle() !== true) {
    return;
  }

  collectBucketOutcomes(
    deps.runtime,
    deps.runtime.getRoutingBucket("Notification"),
    IDLE_EVENT,
    ctx,
    pi,
    (entry) => matcherFiresOnCommandName(entry.matcher, IDLE_NOTIFICATION_TYPE),
    deps.executor,
  ).catch((error: unknown) => {
    hookDebugLog(`Notification: idle hook run failed: ${errorMessage(error)}`);
  });
}

/**
 * D-RG9-01: registers the idle clock's four `pi.on` sites, in the order
 * `agent_settled`, `agent_start`, `input`, `session_shutdown`, and subscribes
 * the clock to the end of the last background run. With no options it
 * registers nothing.
 */
export function registerIdleNotification(
  pi: ExtensionAPI,
  deps: IdleNotificationDeps,
  options: IdleNotificationOptions | undefined,
): void {
  if (options === undefined) {
    return;
  }

  let context: ExtensionContext | undefined;
  const keys = keyWatch();
  const clock = createIdleClock({
    delayMs: options.delayMs,
    timer: options.timer,
    backgroundRunning: readsBackgroundRunning(options.backgroundRuns),
    onFire: () => {
      keys.stop();
      attempt("idle hooks not run", () => {
        runIdleHooks(pi, deps, context);
      });
    },
  });
  const cancel = (): void => {
    attempt("idle clock not cancelled", clock.cancel);
  };

  const cancelWait = (): void => {
    keys.stop();
    cancel();
  };

  const removeIdleListener = options.backgroundRuns.onBackgroundIdle(clock.backgroundIdle);
  pi.on("agent_settled", (event, ctx) => {
    try {
      if (!deps.isCurrent()) {
        return;
      }

      if (!armsOn(deps, event, ctx)) {
        cancelWait();
        return;
      }

      context = ctx;
      keys.listen(ctx, cancel);
      clock.runEnded();
    } catch (error: unknown) {
      cancelWait();
      hookDebugLog(`Notification: idle clock not armed: ${errorMessage(error)}`);
    }
  });
  pi.on("agent_start", cancelWait);
  pi.on("input", cancelWait);
  pi.on("session_shutdown", () => {
    keys.stop();
    attempt("idle clock not stopped", clock.stop);
    context = undefined;
    attempt("idle wake-up not removed", removeIdleListener);
  });
}
