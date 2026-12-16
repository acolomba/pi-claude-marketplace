// platform/subagent-bus.ts
//
// HEVT-07: the extension's reader of pi-subagents' `subagent:async-started`
// channel on Pi's shared event bus. pi-subagents announces there each run it
// starts in a background runner, a workflow child's run included. A child in
// a runner runs its own SubagentStart and SubagentStop, so the parent's
// observer stands aside for a run id that this reader recorded.
//
// pi-subagents is a soft dependency and is never imported: the channel name
// is a string literal here, and only the run id of a payload is kept (T-04-33).
// At most `MAX_RUN_IDS` ids are kept, oldest first out (T-04-34). One reader
// lives for one extension load, as `mcp-status.ts` describes for its tracker.
// The handler never throws: Pi's bus prints a handler throw to stderr (IL-2).

import Type from "typebox";
import { Compile } from "typebox/compile";

import type { PiEventSource } from "./pi-api.ts";

const ASYNC_STARTED_CHANNEL = "subagent:async-started";

const MAX_RUN_IDS = 256;

const ASYNC_STARTED_VALIDATOR = Compile(
  Type.Object({
    id: Type.String(),
    toolCallId: Type.Optional(Type.String()),
    workflowKey: Type.Optional(Type.String()),
    parentWorkflowRunId: Type.Optional(Type.String()),
  }),
);

/** What the parent knows of pi-subagents' background runs. */
export interface SubagentBus {
  /** Whether pi-subagents announced `runId` as a run in a background runner. */
  readonly isBackgroundRun: (runId: string) => boolean;
}

// The run id of a payload, or undefined; a throwing getter reads as none.
function runIdOf(payload: unknown): string | undefined {
  try {
    return ASYNC_STARTED_VALIDATOR.Check(payload) ? payload.id : undefined;
  } catch {
    return undefined;
  }
}

/** Subscribes once to `subagent:async-started` and records each run id. */
export function createSubagentBus(events: PiEventSource): SubagentBus {
  const runIds: string[] = [];
  events.on(ASYNC_STARTED_CHANNEL, (payload) => {
    const runId = runIdOf(payload);
    if (runId === undefined || runIds.includes(runId)) {
      return;
    }

    runIds.push(runId);
    runIds.splice(0, runIds.length - MAX_RUN_IDS);
  });
  return {
    isBackgroundRun: (runId) => runIds.includes(runId),
  };
}
