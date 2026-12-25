// bridges/hooks/workflow-status.ts
//
// The status of one background workflow of pi-subagents, read from the
// `status.json` of its run directory (HEVT-07). A background workflow's call
// ends at once, so its updates name no child, but pi-subagents rewrites the
// file, with an atomic rename, each time a child launches, reports progress,
// or ends. A step whose `async` is `false` runs in pi's own process, and the
// read keeps, for each such step, the row that pi-subagents' own
// `workflowChildren` gives the child: its key, state, run id, agent, and
// session file. A step in a runner, or one whose `async` is not yet set, gives
// no row, and every other field of the file stays out. The file holds the
// children's output, so the read is bounded, and a file that does not read
// gives no status.

import path from "node:path";

import { hookDebugLog } from "../../shared/debug-log.ts";

import { readFileHead } from "./bounded-read.ts";

const STATUS_FILE = "status.json";

// The file holds each step's recent output lines and tool calls: 8 MiB keeps
// a workflow of many children readable and bounds what one read holds.
const MAX_STATUS_BYTES = 8 * 1024 * 1024;

// The wait between two reads of one run's status.
const STATUS_READ_MS = 500;

/** One child in pi's process, in the shape of a `workflowChildren` row. */
export type WorkflowChildRow = Readonly<{
  childId: string;
  state: string;
  runId?: string;
  agent?: string;
  sessionFile?: string;
}>;

/** The state of a background workflow and the rows of its children in pi's process. */
export interface WorkflowStatus {
  readonly state: string;
  readonly rows: readonly WorkflowChildRow[];
}

/**
 * How the observer reads a run's status, and how it waits before it calls
 * `next`, the next read with the handling of its rows.
 */
export interface WorkflowStatusReader {
  readonly read: (runDirectory: string) => Promise<WorkflowStatus | undefined>;
  readonly wait: (next: () => Promise<void>) => void;
}

type Fields = Readonly<Record<string, unknown>>;

function fieldsOf(value: unknown): Fields {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Fields)
    : {};
}

function fieldRecords(value: unknown): Fields[] {
  return Array.isArray(value) ? value.map(fieldsOf) : [];
}

function textOf(fields: Fields, key: string): string | undefined {
  const value = fields[key];
  return typeof value === "string" && value !== "" ? value : undefined;
}

function optionalText(fields: Fields, key: "runId" | "agent" | "sessionFile"): Fields {
  const value = textOf(fields, key);
  return value === undefined ? {} : { [key]: value };
}

function rowOf(child: Fields, inProcess: ReadonlySet<string>): WorkflowChildRow[] {
  const childId = textOf(child, "childId");
  const state = textOf(child, "state");
  if (childId === undefined || state === undefined || !inProcess.has(childId)) {
    return [];
  }

  return [
    {
      childId,
      state,
      ...optionalText(child, "runId"),
      ...optionalText(child, "agent"),
      ...optionalText(child, "sessionFile"),
    },
  ];
}

function statusOf(value: unknown): WorkflowStatus | undefined {
  const status = fieldsOf(value);
  const state = textOf(status, "state");
  if (state === undefined) {
    return undefined;
  }

  // A relaunched workflow marks the step of a child whose earlier result it
  // took over. That child does not run again, so it gives no row.
  const inProcess = new Set(
    fieldRecords(status.steps)
      .filter((step) => step.async === false && step.reused !== true)
      .flatMap((step) => textOf(step, "workflowKey") ?? []),
  );
  const rows = fieldRecords(fieldsOf(status.workflowChildren).children).flatMap((child) =>
    rowOf(child, inProcess),
  );
  return { state, rows };
}

/**
 * Reads the status of the background workflow whose run directory is
 * `runDirectory`, or `undefined` when the file is missing, not a regular
 * file, over the bound, not JSON, or has no state. It never rejects.
 */
async function readWorkflowStatus(runDirectory: string): Promise<WorkflowStatus | undefined> {
  const head = await readFileHead(path.join(runDirectory, STATUS_FILE), MAX_STATUS_BYTES);
  if (head.kind !== "read" || head.truncated) {
    return undefined;
  }

  try {
    return statusOf(JSON.parse(head.text));
  } catch {
    return undefined;
  }
}

/**
 * Calls `next` after the wait between two reads, on a timer that keeps no
 * process alive. A rejection of `next` ends there, since nothing awaits a
 * timer's callback (NFR-2).
 */
function waitForNextRead(next: () => Promise<void>): void {
  setTimeout(() => {
    next().catch((error: unknown) => {
      // OBS-01: the message can quote a child's output, so only the class.
      const failure = error instanceof Error ? error.name : typeof error;
      hookDebugLog(`SubagentStart: a timed status read failed (${failure})`);
    });
  }, STATUS_READ_MS).unref();
}

/** The reader that the observer uses unless a test gives its own. */
export const WORKFLOW_STATUS_READER: WorkflowStatusReader = {
  read: readWorkflowStatus,
  wait: waitForNextRead,
};
