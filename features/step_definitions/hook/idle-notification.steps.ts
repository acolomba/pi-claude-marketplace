/**
 * @fileoverview Steps about the idle notification in Pi's terminal: the idle
 * witness that gives each scenario its end, and the terminal turns that wait
 * for it (D-RG9-01).
 *
 * A turn that proves the `idle_prompt` hook ran once, or not at all, waits
 * for the hook's runs and for the witness line, which the witness writes four
 * delays after the last chance to run, so a run that was due, or a second
 * run, would have shown by then. No step waits a fixed time.
 */

import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import path from "node:path";

import { Given, When } from "@cucumber/cucumber";

import { HOOK_RUNS_LOG } from "../../lib/hook-recorder.ts";
import { IDLE_WITNESS_EXTENSION, IDLE_WITNESS_LOG } from "../../lib/idle-witness.ts";
import { awaitMarker } from "../../lib/running-tool-marker.ts";
import { readLogLengths, waitForLogLines } from "../../lib/turn-records.ts";

import type { PiTuiSession } from "../../lib/pi-tui.ts";
import type { ScenarioWorld } from "../../support/world.ts";

// The witness writes its line four delays after the run's end, at most eight
// seconds with the scenarios' delays of 1000 and 2000 ms; the margin covers a
// loaded CI runner and stays below the step timeout.
const IDLE_WITNESS_TIMEOUT_MS = 20_000;
const IDLE_STEP_TIMEOUT_MS = IDLE_WITNESS_TIMEOUT_MS + 10_000;

const ESCAPE_KEY = "\u001b";

// A printable key with no carriage return, so the line is not submitted.
const PRINTABLE_KEY = "x";

type Logs = ReadonlyMap<string, readonly unknown[]>;

interface WitnessLine {
  readonly kind?: unknown;
  readonly aborted?: unknown;
}

function witnessLines(logs: Logs, kind: "settled" | "witness"): WitnessLine[] {
  return (logs.get(IDLE_WITNESS_LOG) ?? []).filter(
    (line) => (line as WitnessLine).kind === kind,
  ) as WitnessLine[];
}

function witnessed(logs: Logs): boolean {
  return witnessLines(logs, "witness").length > 0;
}

function settled(logs: Logs): boolean {
  return witnessLines(logs, "settled").length > 0;
}

function hookRuns(count: number): string {
  return count === 1 ? "1 hook run" : `${count} hook runs`;
}

// Waits until the witness logged the end of the one run of `line` and asserts
// whether the user stopped it.
async function awaitSettle(
  harness: string,
  lengths: ReadonlyMap<string, number>,
  line: string,
  aborted: boolean,
): Promise<void> {
  const logs = await waitForLogLines(
    harness,
    lengths,
    settled,
    `the run of "${line}" did not end`,
    IDLE_WITNESS_TIMEOUT_MS,
  );
  assert.deepStrictEqual(witnessLines(logs, "settled"), [{ kind: "settled", aborted }]);
}

function awaitWitness(
  harness: string,
  lengths: ReadonlyMap<string, number>,
  line: string,
): Promise<Logs> {
  return waitForLogLines(
    harness,
    lengths,
    witnessed,
    `the idle witness line did not come after "${line}"`,
    IDLE_WITNESS_TIMEOUT_MS,
  );
}

function recordInteractiveTurn(world: ScenarioWorld, line: string, logs: Logs): void {
  world.recordTurn({ prompt: line, disposition: "interactive", records: [], logs });
}

async function typeLine(
  world: ScenarioWorld,
  line: string,
): Promise<{ tui: PiTuiSession; harness: string; lengths: ReadonlyMap<string, number> }> {
  const tui = world.requireTuiSession();
  const harness = world.profileHarness();
  const lengths = await readLogLengths(harness);
  tui.sendLine(line);
  return { tui, harness, lengths };
}

Given("the idle witness watches pi's terminal", function (this: ScenarioWorld): void {
  this.addTuiExtension(IDLE_WITNESS_EXTENSION);
});

When(
  "the user types {string} in pi's terminal and waits for {int} hook run(s) and the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, count: number): Promise<void> {
    const { harness, lengths } = await typeLine(this, line);
    const logs = await waitForLogLines(
      harness,
      lengths,
      (gained) => (gained.get(HOOK_RUNS_LOG) ?? []).length >= count && witnessed(gained),
      `${hookRuns(count)} and the idle witness line did not come after "${line}"`,
      IDLE_WITNESS_TIMEOUT_MS,
    );
    recordInteractiveTurn(this, line, logs);
  },
);

// The marker's removal is a release first, so a failed step leaves no marker
// for the next scenario. Escape stops the run while its tool still runs.
When(
  "the user types {string} in pi's terminal, presses escape once the running tool has created {string}, and waits for the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, marker: string): Promise<void> {
    const markerFile = path.join(this.tokens.projectDir, marker);
    this.onRelease(() => rm(markerFile, { force: true }));
    const { tui, harness, lengths } = await typeLine(this, line);
    await awaitMarker(markerFile);
    tui.typeText(ESCAPE_KEY);
    await awaitSettle(harness, lengths, line, true);
    recordInteractiveTurn(this, line, await awaitWitness(harness, lengths, line));
  },
);

// The witness logs the run's end after the idle clock armed, so the key
// lands inside the wait.
When(
  "the user types {string} in pi's terminal, presses a key once the run has ended, and waits for the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string): Promise<void> {
    const { tui, harness, lengths } = await typeLine(this, line);
    await awaitSettle(harness, lengths, line, false);
    tui.typeText(PRINTABLE_KEY);
    recordInteractiveTurn(this, line, await awaitWitness(harness, lengths, line));
  },
);
