/**
 * @fileoverview Steps about the idle notification in Pi's terminal: the idle
 * witness that gives each scenario its end, and the terminal turns that wait
 * for it (D-RG9-01).
 *
 * A turn that proves the `idle_prompt` hook ran once waits for the hook's run
 * and for the witness line, which the witness writes four delays after the
 * run's end, so a second run would have shown by then. No step waits a fixed
 * time.
 */

import { Given, When } from "@cucumber/cucumber";

import { HOOK_RUNS_LOG } from "../../lib/hook-recorder.ts";
import { IDLE_WITNESS_EXTENSION, IDLE_WITNESS_LOG } from "../../lib/idle-witness.ts";
import { readLogLengths, waitForLogLines } from "../../lib/turn-records.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// The witness writes its line four delays after the run's end, four seconds
// with the scenarios' delay of 1000 ms; the margin covers a loaded CI runner
// and stays below the step timeout.
const IDLE_WITNESS_TIMEOUT_MS = 20_000;
const IDLE_STEP_TIMEOUT_MS = IDLE_WITNESS_TIMEOUT_MS + 10_000;

function witnessed(logs: ReadonlyMap<string, readonly unknown[]>): boolean {
  return (logs.get(IDLE_WITNESS_LOG) ?? []).some(
    (line) => (line as { readonly kind?: unknown }).kind === "witness",
  );
}

Given("the idle witness watches pi's terminal", function (this: ScenarioWorld): void {
  this.addTuiExtension(IDLE_WITNESS_EXTENSION);
});

When(
  "the user types {string} in pi's terminal and waits for {int} hook run(s) and the idle witness",
  { timeout: IDLE_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, line: string, count: number): Promise<void> {
    const tui = this.requireTuiSession();
    const harness = this.profileHarness();
    const lengths = await readLogLengths(harness);
    tui.sendLine(line);
    const logs = await waitForLogLines(
      harness,
      lengths,
      (gained) => (gained.get(HOOK_RUNS_LOG) ?? []).length >= count && witnessed(gained),
      `${count} hook runs and the idle witness line did not come after "${line}"`,
      IDLE_WITNESS_TIMEOUT_MS,
    );
    this.recordTurn({ prompt: line, disposition: "interactive", records: [], logs });
  },
);
