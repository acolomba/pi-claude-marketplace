import { appendFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import Type from "typebox";

import { harnessDirectory } from "./turn-records.ts";

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

/**
 * A harness extension that stands in for a background run of pi-subagents
 * (D-RG9-01). Its tool `start_background_run` announces a run on Pi's event
 * bus and returns at once; a timer ends the run `releaseAfterMs` later.
 *
 * It emits only the two channels that the extension's bus reads, with the
 * payload fields that pi-subagents 0.89.2 emits and the bus reads: `id` on
 * `subagent:async-started`, and `runId` or `id` on `subagent:async-complete`.
 * Given `parentWorkflowRunId`, the run is a workflow's child that its workflow
 * does not await: pi-subagents puts that field on its start and, through the
 * runner's result, on its end, and the tool returns at once, as the
 * workflow's call does.
 * It logs each start and end to its own log, and it logs the end, with the
 * time it was written, `at`, before it emits it, so a step that sees the end
 * line acts before the bus wakes the idle clock. The timer is unref'd, so it
 * never keeps Pi alive.
 */
export const SUBAGENT_BACKGROUND_RUN_STAND_IN_EXTENSION = fileURLToPath(import.meta.url);
export const BACKGROUND_RUN_LOG = "background-run.jsonl";

function appendLine(line: Readonly<Record<string, unknown>>): void {
  const file = path.join(harnessDirectory(process.env.HOME ?? ""), BACKGROUND_RUN_LOG);
  appendFileSync(file, `${JSON.stringify(line)}\n`);
}

// fallow-ignore-next-line unused-export -- Pi's --extension loader reads this default.
export default function subagentBackgroundRunStandIn(pi: ExtensionAPI): void {
  pi.registerTool({
    name: "start_background_run",
    label: "Start background run",
    description: "Starts a background run that ends on its own after a delay.",
    parameters: Type.Object({
      id: Type.String(),
      releaseAfterMs: Type.Number(),
      parentWorkflowRunId: Type.Optional(Type.String()),
    }),
    execute: (_toolCallId, { id, releaseAfterMs, parentWorkflowRunId }) => {
      const workflow = parentWorkflowRunId === undefined ? {} : { parentWorkflowRunId };
      appendLine({ kind: "started", id });
      pi.events.emit("subagent:async-started", { id, ...workflow });
      const timer = setTimeout(() => {
        appendLine({ kind: "completed", id, at: Date.now() });
        pi.events.emit("subagent:async-complete", {
          id,
          runId: id,
          agent: "worker",
          success: true,
          triggerTurn: false,
          ...workflow,
        });
      }, releaseAfterMs);
      timer.unref();
      return Promise.resolve({
        content: [{ type: "text", text: `started the background run ${id}` }],
        details: undefined,
      });
    },
  });
}
