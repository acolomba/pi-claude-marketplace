// bridges/hooks/subagent-start.ts
//
// Runs the SubagentStart hooks of one child (HEVT-05, HEVT-08, D-RG4-04). The
// matcher of each group is tested against the child's agent type, and the
// hooks' `additionalContext` values go back to the lane, which decides where
// they reach the child's model.
//
// SubagentStart cannot stop a child, so no answer changes the start. The stderr
// of an exit 2 shows to the user, as Claude Code shows it, and so does the
// failure of a hook (D-PG5-10). A JSON block decision and a `continue: false`
// are ignored with a debug line.

import { matcherFiresOnCommandName } from "../../domain/components/hooks/matcher.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notifyHookNotice } from "../../shared/notification-dispatch.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";

import {
  collectBucketOutcomes,
  contextValues,
  failureNotices,
  showHookNotice,
} from "./dispatch.ts";
import { hookDisplayName, hookErrorText, hookMatchLabel } from "./hook-labels.ts";

import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { BucketOutcome, HookExecutor, HookNotice } from "./dispatch.ts";
import type { SubagentStartEvent } from "./payloads/subagent-start.ts";
import type { HooksRuntime } from "./runtime.ts";

/**
 * The child whose start runs the hooks: the id of its Pi session and
 * pi-subagents' name of its agent (D-RG4-05).
 */
export interface SubagentStart {
  readonly agentId: string;
  readonly agentType: string;
}

// The notices of the run, in routing order: each exit 2's stderr as a hook
// error, then the failures.
function startNotices(label: string, outcomes: readonly BucketOutcome[]): HookNotice[] {
  const exitTwos = outcomes.flatMap(({ entry, result }) =>
    result.kind === "block" && result.fromStderr === true
      ? [{ text: hookErrorText(label, result.reason, hookDisplayName(entry.handlerDecl), true) }]
      : [],
  );
  return [...exitTwos, ...failureNotices("SubagentStart", label, outcomes)];
}

// D-FCH-02: the main session shows the notices of a foreground child.
function showStartNotices(
  runtime: HooksRuntime,
  ctx: ExtensionContext,
  pi: ExtensionAPI,
  notices: readonly HookNotice[],
): void {
  if (notices.length === 0) {
    return;
  }

  try {
    const host = runtime.host({ pi, ctx });
    const run = openNotificationRun(host.pi, { kind: "hook" });
    for (const notice of notices) {
      showHookNotice(runtime, notice, (text) => {
        notifyHookNotice(host.ctx, run, text, "error");
      });
    }
  } catch (error: unknown) {
    hookDebugLog(`SubagentStart: hook notice failed: ${errorMessage(error)}`);
  }
}

/**
 * Runs the SubagentStart groups whose matcher fires on the child's agent type
 * and returns the hooks' non-empty `additionalContext` values in routing
 * order. A bucket with no group runs nothing.
 */
export async function runSubagentStart(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  executor: HookExecutor | undefined,
  start: SubagentStart,
): Promise<readonly string[]> {
  const bucket = runtime.getRoutingBucket("SubagentStart");
  if (bucket.length === 0) {
    return [];
  }

  const event: SubagentStartEvent = { agent_id: start.agentId, agent_type: start.agentType };
  const outcomes = await collectBucketOutcomes(
    runtime,
    bucket,
    event,
    ctx,
    pi,
    (entry) => matcherFiresOnCommandName(entry.matcher, start.agentType),
    executor,
  );
  const ignored = outcomes.filter(
    ({ result }) =>
      result.kind === "stop" || (result.kind === "block" && result.fromStderr !== true),
  ).length;
  if (ignored > 0) {
    hookDebugLog(`SubagentStart: ${ignored} block or stop answer(s) ignored`);
  }

  const label = hookMatchLabel("SubagentStart", start.agentType);
  showStartNotices(runtime, ctx, pi, startNotices(label, outcomes));
  return contextValues(outcomes);
}
