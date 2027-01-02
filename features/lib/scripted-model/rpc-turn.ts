/**
 * @fileoverview A prompt to a profile Pi over RPC, run to its end (HAR-03).
 *
 * Pi answers the prompt with its disposition before the turn runs. `handled`
 * means no turn runs; otherwise the turn waits for `agent_settled`, never for
 * a fixed time. The turn keeps every record from its start on and the lines
 * each stand-in log gained since then. A step that acts before it prompts,
 * such as a model switch, reads the start before that action, so the turn
 * holds what the action added too.
 */

import assert from "node:assert/strict";

import { DIALOG_METHODS } from "../pi-process.ts";
import { promptDisposition } from "../pi-rpc.ts";
import { readLogLengths, readLogLinesSince } from "../turn-records.ts";
import { projectTurnFault } from "../upstream/pi.ts";

import { modelCallsOf } from "./script.ts";

import type { PiProcess, RpcRecord } from "../pi-process.ts";

// A scripted turn takes well under a second; the margin covers a loaded CI
// runner and stays below the 30-second step timeout, so a turn that never
// settles fails here with Pi's stderr.
const MODEL_TURN_TIMEOUT_MS = 20_000;

/** Where a turn starts: the log line counts and Pi's record count before it. */
export interface TurnStart {
  readonly lengths: ReadonlyMap<string, number>;
  readonly from: number;
}

/** One prompt turn, in the shape the world keeps as the last model turn. */
export interface PromptTurn {
  readonly prompt: string;
  readonly disposition: string;
  readonly records: readonly RpcRecord[];
  readonly logs: ReadonlyMap<string, readonly unknown[]>;
}

/** Reads where a turn of `pi`, whose harness directory is `harness`, starts now. */
export async function readTurnStart(pi: PiProcess, harness: string): Promise<TurnStart> {
  return { lengths: await readLogLengths(harness), from: pi.recordCount() };
}

// An extension error or a dialog during a turn is never expected.
function isTurnFault(record: RpcRecord): boolean {
  return (
    record.type === "extension_error" ||
    (record.type === "extension_ui_request" &&
      typeof record.method === "string" &&
      DIALOG_METHODS.has(record.method))
  );
}

/**
 * Sends `prompt` to `pi` and returns its turn from `start` on. Fails when Pi
 * refuses the prompt, when the turn ends aborted, faults, or calls the model
 * past the end of its script.
 */
export async function runPromptTurn(
  pi: PiProcess,
  harness: string,
  prompt: string,
  start: TurnStart,
  images?: { type: "image"; data: string; mimeType: string }[],
  expectedAbort = false,
): Promise<PromptTurn> {
  const { response } = await pi.request({
    type: "prompt",
    message: prompt,
    ...(images ? { images } : {}),
  });
  const disposition = promptDisposition(response);
  if (disposition === undefined) {
    assert.fail(`Pi refused the prompt: ${JSON.stringify(response)}`);
  }

  if (expectedAbort) {
    assert.strictEqual(disposition, "started", JSON.stringify(response));
  }

  return finishPromptTurn(pi, harness, prompt, disposition, start, [], expectedAbort);
}

/**
 * Waits for the end of the turn of `prompt`, which Pi took with
 * `disposition`, and returns the turn from `start` on. Fails when the turn
 * ends unexpectedly, faults, or calls the model past the end of its script.
 * `expected` names the faults that the turn must hold, one record for each.
 * A hook that stops the run sets `expectedAbort` and must leave no fault.
 */
export async function finishPromptTurn(
  pi: PiProcess,
  harness: string,
  prompt: string,
  disposition: string,
  start: TurnStart,
  expected: readonly string[] = [],
  expectedAbort = false,
): Promise<PromptTurn> {
  if (disposition !== "handled") {
    const settled = await pi.waitForRecord(
      start.from,
      (record) => record.type === "agent_settled",
      MODEL_TURN_TIMEOUT_MS,
    );
    assert.strictEqual(settled.aborted, expectedAbort, JSON.stringify(settled));
  }

  const records = pi.recordsSince(start.from);
  const faults = records.filter(isTurnFault);
  assert.deepStrictEqual(
    faults.map((record) =>
      typeof record.error === "string" ? projectTurnFault(record.error) : record,
    ),
    expected,
  );
  const logs = await readLogLinesSince(harness, start.lengths);
  const overflow = modelCallsOf(logs).filter((call) => call.overflow);
  assert.deepStrictEqual(
    overflow.map((call) => `call ${call.index + 1}`),
    [],
    "the model was called past the end of its script",
  );
  return { prompt, disposition, records, logs };
}
