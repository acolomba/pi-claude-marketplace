// bridges/hooks/ended-result.ts
//
// How a hook that waits for its answer ends, whatever its type: the mark that
// spends a skill's `once` hook (D-RG10-03), and the line of a PostCompact hook
// in the notice after `/compact` (D-BG-503).

import { onFailureBlock } from "./on-failure.ts";
import { postCompactRunOf } from "./payloads/post-compact.ts";

import type { BucketAEvent } from "../../domain/components/hook-events.ts";
import type { HookExecResult } from "./exec-result.ts";
import type { HookExitFacts } from "./on-failure.ts";
import type { RoutingEntry } from "./routing-state.ts";

/**
 * D-RG10-03: `result`, marked `succeeded` when the run removes a skill's
 * `once` hook: it started, ended within its time, exited with 0, and neither
 * failed, blocked, nor stopped the run. A plugin hook's run is never marked
 * (D-CF5-17).
 */
function withOnceSuccess(
  entry: RoutingEntry,
  facts: HookExitFacts,
  result: HookExecResult,
): HookExecResult {
  if (
    entry.origin.kind !== "skill" ||
    facts.startFailed ||
    facts.timedOut ||
    facts.exitCode !== 0
  ) {
    return result;
  }

  if (result.kind === "mutate" || (result.kind === "noop" && result.failure === undefined)) {
    return { ...result, succeeded: true };
  }

  return result;
}

/**
 * The result a sync hook settles with: the onFailure block when there is one,
 * else what the wire protocol read, marked when it removes a `once` hook
 * (D-RG10-03). A PostCompact result also carries how the hook ended, for the
 * notice after `/compact` (D-BG-503); every other event's result is returned
 * as it is.
 */
export function endedResult(
  entry: RoutingEntry,
  facts: HookExitFacts,
  answer: HookExecResult,
  failure: HookExecResult | undefined,
): HookExecResult {
  // A timed-out model decision cannot grant permission. Commands and requests
  // report different failure objects, but both record the timeout here.
  if (entry.claudeEvent === "PreModelSwitch" && facts.timedOut) {
    return failure ?? { kind: "block", reason: "A hook timed out before it could answer." };
  }

  const result = withOnceSuccess(entry, facts, failure ?? answer);
  if (entry.claudeEvent !== "PostCompact") {
    return result;
  }

  return { ...result, postCompactRun: postCompactRunOf(facts, answer, failure !== undefined) };
}

// A failed request never blocks these events, whatever `onFailure` says.
const NEVER_BLOCKED: ReadonlySet<BucketAEvent> = new Set<BucketAEvent>([
  "Notification",
  "FileChanged",
  "InstructionsLoaded",
  "StopFailure",
  "SessionEnd",
  "SubagentStart",
  "PostModelSwitch",
  "SessionStart",
]);

/**
 * The result of a hook whose request failed: `failure`, or the block that
 * `onFailure: "block"` makes of it on an event that can block (D-CF5-18).
 */
export function requestFailure(
  entry: RoutingEntry,
  facts: HookExitFacts,
  failure: HookExecResult,
): HookExecResult {
  const block = NEVER_BLOCKED.has(entry.claudeEvent)
    ? undefined
    : onFailureBlock(entry, facts, failure);
  return endedResult(entry, facts, failure, block);
}
