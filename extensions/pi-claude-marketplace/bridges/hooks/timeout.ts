// bridges/hooks/timeout.ts
//
// The hook-handler `timeout` field, in SECONDS.
//
// Claude Code's hooks reference declares `timeout` in seconds, and documents
// the per-event defaults below (https://code.claude.com/docs/en/hooks, Common
// fields). EXEC-02 owns the ladder semantics this feeds -- SIGTERM, 5 s grace,
// SIGKILL -- but predates the per-event table and describes a single
// bridge-wide default, so the unit and the table are cited to upstream rather
// than to it.
//
// The bridge speaks seconds everywhere above `./exec-timer.ts`, which owns the
// single conversion to the milliseconds `setTimeout` demands. Reading the field
// as milliseconds is what made a handler's `timeout: 2` fire SIGTERM at 2 ms;
// every declared timeout was 1000x shorter than written.
//
// HOOK_HANDLER_SCHEMA admits `timeout` at any type, the same lenient stance it
// takes with the asyncRewake family, so this module is the sole narrowing
// point. One exported function resolves the field, its lane, its per-event
// default, and the default of its handler type together: both exec lanes call
// it, so neither can pair a value with the wrong default.
//
// Lives beside its two consumers rather than in `shared/` because the default
// table keys on `BucketAEvent`, and `.fallowrc.json` allows the `shared` zone
// to import `platform` only.

import { hookDebugLog } from "../../shared/debug-log.ts";

import type { BucketAEvent } from "../../domain/components/hook-events.ts";
import type { ClaudeHandlerType } from "../../domain/components/hooks/handler-types.ts";

/**
 * HTYP-02: Claude Code's default for each handler type, which applies when
 * neither the handler nor a turn-blocking event sets a timeout.
 * `docs/research/claude-hook-handler-types.md` holds the upstream evidence.
 */
const HANDLER_TYPE_DEFAULT_SECONDS: Readonly<Record<ClaudeHandlerType, number>> = {
  command: 600,
  http: 600,
  mcp_tool: 600,
  prompt: 30,
  agent: 60,
};

/**
 * Claude Code's SessionEnd budget, in seconds. A plugin hook's own `timeout`
 * does not raise it (D-BG-604).
 */
function sessionEndSeconds(): number {
  const milliseconds = Number(process.env.CLAUDE_CODE_SESSIONEND_HOOKS_TIMEOUT_MS);
  return Number.isFinite(milliseconds) && milliseconds > 0 ? milliseconds / 1_000 : 1.5;
}

/**
 * The per-event defaults Claude Code applies to a TURN-BLOCKING handler.
 *
 * Total rather than `Partial` on purpose: a new `BucketAEvent` is a compile
 * error at this literal, which forces a decision about its budget instead of
 * silently inheriting the type default. `undefined` reads as "upstream does
 * not lower this one". The same argument is made for `MATCHER_RULES` in
 * `domain/components/hook-events.ts`.
 *
 * `UserPromptSubmit` is an exact match for upstream's 30 s. `SessionEnd` takes
 * upstream's 1.5 s budget, and a declared turn-blocking value above it is
 * capped at it, because a plugin hook's `timeout` does not raise Claude Code's
 * budget (D-BG-604). The matching hooks of one event start together
 * (D-CF5-09), so each takes the same budget.
 *
 * Upstream additionally lowers `MessageDisplay` to 10 s. The bridge does not
 * route that event, so it has no entry here.
 */
const BLOCKING_EVENT_DEFAULT_SECONDS: Record<BucketAEvent, number | undefined> = {
  SessionStart: undefined,
  UserPromptSubmit: 30,
  PreToolUse: undefined,
  PostToolUse: undefined,
  PostToolUseFailure: undefined,
  PreCompact: undefined,
  PostCompact: undefined,
  get SessionEnd() {
    return sessionEndSeconds();
  },
  Stop: undefined,
  StopFailure: undefined,
  UserPromptExpansion: undefined,
  PreModelSwitch: 30,
  PostModelSwitch: 30,
  WorktreeCreate: undefined,
  SubagentStart: undefined,
  SubagentStop: undefined,
  PostToolBatch: undefined,
  Interrupt: 30,
  PermissionRequest: undefined,
  Notification: undefined,
  FileChanged: undefined,
  InstructionsLoaded: undefined,
  PreSkillShellCommand: undefined,
};

function timeoutLabel(handlerType: ClaudeHandlerType, raw: unknown): string {
  return handlerType === "prompt" || handlerType === "agent"
    ? `${handlerType} timeout`
    : `timeout ${JSON.stringify(raw)}`;
}

/**
 * A declared turn-blocking SessionEnd value above the budget, capped at it
 * with a debug line (D-BG-604); any other value as declared.
 */
function capSessionEndTimeout(
  seconds: number,
  event: BucketAEvent,
  pluginId: string,
  lane: "blocking" | "background",
  handlerType: ClaudeHandlerType,
): number {
  const budget = sessionEndSeconds();
  if (lane !== "blocking" || event !== "SessionEnd" || seconds <= budget) {
    return seconds;
  }

  hookDebugLog(
    `resolveTimeoutSeconds: ${timeoutLabel(handlerType, seconds)} on ${pluginId}/${event} (${lane}) ` +
      `exceeds the ${budget}s SessionEnd budget; using the budget`,
  );
  return budget;
}

/**
 * Resolve a hook handler's timeout, in SECONDS.
 *
 * A positive, finite `raw` is the handler's own declared value, and it wins
 * over every default. Prompt and agent hooks get at least one second
 * (D-RG12-01, D-RG13-02). Anything else -- absent, non-number, zero, negative,
 * non-finite -- yields the default, so malformed config degrades rather than
 * breaking dispatch. On the `blocking` lane the default is the event's
 * turn-blocking default when it has one, else the default of `handlerType`
 * (HTYP-02). An agent hook on `UserPromptSubmit` takes the default of its
 * type there, not the event's.
 *
 * `lane` decides which default applies, and it matters. Upstream lowers the
 * budget on `UserPromptSubmit` and `SessionEnd` because the handler holds up
 * the turn; a `background` handler (an `asyncRewake` hook, which Claude Code
 * also runs in the background) is registered and left to run while
 * dispatch returns immediately, so those budgets have no rationale there and
 * would silently truncate long-running background work, and `background`
 * keeps the default of its handler type on every event. A plain `async` hook
 * has no timer at all and does not reach this function (D-PG5-17).
 *
 * A value that was DECLARED but cannot be used emits a `hookDebugLog` line
 * that names it, except for a prompt or agent hook. Absence is not a degrade
 * and stays quiet -- most handlers declare no timeout at all. Note this fires
 * per dispatch, not per config load, so a handler with a bad value repeats the
 * line on every dispatch it survives;
 * that is the site holding the plugin, event, and lane needed to attribute it.
 *
 * The general upper bound lives with the timer, not here:
 * `installTimerLadder` clamps to what `setTimeout` can represent, which is a
 * property of the timer API rather than of the config field. The SessionEnd
 * ceiling is different: it is upstream's budget, so it is applied here.
 */
export function resolveTimeoutSeconds(opts: {
  readonly raw: unknown;
  readonly event: BucketAEvent;
  readonly pluginId: string;
  readonly lane: "blocking" | "background";
  readonly handlerType: ClaudeHandlerType;
}): number {
  const { raw, event, pluginId, lane, handlerType } = opts;
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) {
    const seconds = handlerType === "prompt" || handlerType === "agent" ? Math.max(raw, 1) : raw;
    return capSessionEndTimeout(seconds, event, pluginId, lane, handlerType);
  }

  const typeDefault = HANDLER_TYPE_DEFAULT_SECONDS[handlerType];
  const useEventDefault =
    lane === "blocking" && !(handlerType === "agent" && event === "UserPromptSubmit");
  const fallback = useEventDefault
    ? (BLOCKING_EVENT_DEFAULT_SECONDS[event] ?? typeDefault)
    : typeDefault;

  if (raw !== undefined) {
    hookDebugLog(
      `resolveTimeoutSeconds: unusable ${timeoutLabel(handlerType, raw)} on ` +
        `${pluginId}/${event} (${lane}); using the ${fallback}s default`,
    );
  }

  return fallback;
}
