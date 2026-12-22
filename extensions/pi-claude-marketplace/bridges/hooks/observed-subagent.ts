// bridges/hooks/observed-subagent.ts
//
// The subagent events of a child that the main session observes and does not
// run: a foreground child of pi-subagents (D-RG4-04) and a waiting fork of a
// typed skill or command (D-RG6-03). Both run SubagentStop through
// `runObservedSubagentStop`, with Claude Code's payload (HEVT-06, D-RG4-05).
//
// A fork's child is pi-subagents' own, so its SubagentStart runs once the
// delegation is answered, when its additional context can no longer reach the
// child. `agent_id` is the fork's request id in both events, the one id that
// pi-subagents' `started` event and its response share.

import path from "node:path";

import { hookDebugLog } from "../../shared/debug-log.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { openNotificationRun } from "../../shared/notification-run.ts";

import { collectBucketOutcomes } from "./dispatch.ts";
import { classifyStopFailure } from "./payloads/stop-failure.ts";
import { laneFires, runStopFailureEvent, showStopNotices } from "./settle.ts";
import { runSubagentStart } from "./subagent-start.ts";

import type { ExtensionAPI, ExtensionContext } from "../../platform/pi-api.ts";
import type { HookExecutor } from "./dispatch.ts";
import type { SubagentStopEvent } from "./payloads/subagent-stop.ts";
import type { HooksRuntime } from "./runtime.ts";
import type { StopLane } from "./settle.ts";

/** A child the main session observes, as its subagent events name it. */
export interface ObservedChild {
  readonly agentId: string;
  readonly agentType: string;
}

/** The end of an observed child that SubagentStop reports. */
export interface ObservedSubagentStop extends ObservedChild {
  readonly transcriptPath: string | undefined;
  readonly finalOutput: string | undefined;
}

/**
 * Runs the SubagentStop hooks of a child that has ended. Its notices show as
 * in a background child, and an answer that would continue the child writes
 * one debug line, since the child has already ended. `origin` names the child
 * in that line.
 */
export async function runObservedSubagentStop(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  ctx: ExtensionContext,
  executor: HookExecutor | undefined,
  child: ObservedSubagentStop,
  isCurrent: () => boolean,
  origin: string,
): Promise<void> {
  // An ended child cannot act on a model verdict (D-RG12-04, D-RG13-04).
  const bucket = runtime
    .getRoutingBucket("SubagentStop")
    .filter(({ handlerDecl }) => handlerDecl.type !== "prompt" && handlerDecl.type !== "agent");
  if (bucket.length === 0) {
    return;
  }

  const { agentId, agentType, transcriptPath } = child;
  const lane: StopLane = {
    event: "SubagentStop",
    agentId,
    agentType,
    ...(transcriptPath === undefined ? {} : { agentTranscriptPath: transcriptPath }),
  };
  const event: SubagentStopEvent = {
    agent_id: agentId,
    agent_type: agentType,
    stop_hook_active: false,
    ...(transcriptPath === undefined ? {} : { agent_transcript_path: transcriptPath }),
    ...(child.finalOutput === undefined ? {} : { last_assistant_message: child.finalOutput }),
  };
  const outcomes = await collectBucketOutcomes(
    runtime,
    bucket,
    event,
    ctx,
    pi,
    laneFires(lane),
    executor,
  );
  if (!isCurrent()) {
    return;
  }

  showStopNotices(runtime, ctx, openNotificationRun(pi, { kind: "hook" }), lane, outcomes);
  const unreached = outcomes.filter(
    ({ result }) =>
      result.kind === "block" ||
      result.kind === "stop" ||
      (result.additionalContext !== undefined && result.additionalContext !== ""),
  ).length;
  if (unreached > 0) {
    hookDebugLog(
      `SubagentStop: ${unreached} block, stop, or context answer(s) cannot reach the foreground child of ${origin}`,
    );
  }
}

// A run id that names one directory, as pi-subagents makes them.
const RUN_ID = /^[\w-]+$/u;

// The session file of a fork's child: pi-subagents keeps it under a
// directory named after the main session's file, one per run. A session with
// no file, or a run with no id, has none.
function forkTranscriptPath(
  sessionFile: string | undefined,
  runId: string | undefined,
): string | undefined {
  if (sessionFile === undefined || runId === undefined || !RUN_ID.test(runId)) {
    return undefined;
  }

  const runs = path.join(path.dirname(sessionFile), path.basename(sessionFile, ".jsonl"));
  return path.join(runs, runId, "run-0", "session.jsonl");
}

/** The subagent events of a waiting fork, which the fork's runner calls. */
export interface ForkHookObserver {
  readonly started: (ctx: ExtensionContext, child: ObservedChild) => Promise<void>;
  readonly stopped: (
    ctx: ExtensionContext,
    child: ObservedChild & { readonly finalOutput: string; readonly runId: string | undefined },
  ) => Promise<void>;
  readonly failed: (
    ctx: ExtensionContext,
    child: ObservedChild & { readonly error: string },
  ) => Promise<void>;
}

/**
 * Creates the observer of the forks of one extension load. A stop sends the
 * child's session file only when the file exists as the hooks run, and
 * leaves the key out otherwise (T-06-11).
 */
export function createForkHookObserver(
  runtime: HooksRuntime,
  pi: ExtensionAPI,
  executor?: HookExecutor,
  fileExists: (file: string) => Promise<boolean> = pathExists,
): ForkHookObserver {
  return {
    started: async (ctx, child) => {
      const contexts = await runSubagentStart(runtime, pi, ctx, executor, child);
      if (contexts.length > 0) {
        hookDebugLog(
          `SubagentStart: ${contexts.length} additionalContext value(s) cannot reach the child of fork ${child.agentId}`,
        );
      }
    },
    stopped: async (ctx, { agentId, agentType, finalOutput, runId }) => {
      const generation = runtime.currentGeneration();
      const file = forkTranscriptPath(ctx.sessionManager.getSessionFile(), runId);
      const transcriptPath = file !== undefined && (await fileExists(file)) ? file : undefined;
      await runObservedSubagentStop(
        runtime,
        pi,
        ctx,
        executor,
        { agentId, agentType, transcriptPath, finalOutput },
        () => runtime.currentGeneration() === generation,
        `fork ${agentId}`,
      );
    },
    failed: async (ctx, { agentId, agentType, error }) => {
      await runStopFailureEvent(
        {
          error: classifyStopFailure(error, "error"),
          ...(error === "" ? {} : { last_assistant_message: error }),
          agent_id: agentId,
          agent_type: agentType,
        },
        runtime,
        runtime.currentGeneration(),
        ctx,
        pi,
        executor,
      );
    },
  };
}
