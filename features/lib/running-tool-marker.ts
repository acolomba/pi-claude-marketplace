/**
 * @fileoverview The marker file that a scripted tool creates while it runs.
 * A step sends a prompt whose tool creates the marker and then waits on it,
 * so it acts on a run whose tool is still running, with no racing sleep. The
 * tool's command loops while the marker exists, so removing the marker ends
 * the tool.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

import { promptDisposition } from "./pi-rpc.ts";

import type { PiProcess } from "./pi-process.ts";

// The scripted tool call starts well within a second; the margin covers a
// loaded CI runner and leaves the step room below its 30-second timeout, so
// a tool that never runs fails here.
const MARKER_DEADLINE_MS = 10_000;

const MARKER_POLL_MS = 50;

/** Polls until `file` exists, and fails once the deadline passes. */
export async function awaitMarker(file: string): Promise<void> {
  const deadline = Date.now() + MARKER_DEADLINE_MS;
  while (!existsSync(file)) {
    if (Date.now() > deadline) {
      assert.fail(`the running tool did not create ${file} within ${MARKER_DEADLINE_MS} ms`);
    }

    await delay(MARKER_POLL_MS);
  }
}

/**
 * Sends `prompt` to `pi`, checks that the run started, and waits until the
 * running tool has created `markerFile`.
 */
export async function promptUntilToolMarker(
  pi: PiProcess,
  prompt: string,
  markerFile: string,
): Promise<void> {
  const started = await pi.request({ type: "prompt", message: prompt });
  assert.strictEqual(
    promptDisposition(started.response),
    "started",
    JSON.stringify(started.response),
  );
  await awaitMarker(markerFile);
}
