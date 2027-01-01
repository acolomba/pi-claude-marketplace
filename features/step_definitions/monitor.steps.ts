/** @fileoverview Checks each start and stop of the plugin's monitor command. */

import assert from "node:assert/strict";

import { Given, Then, When } from "@cucumber/cucumber";

import { isRunning, waitForLogLines } from "../lib/turn-records.ts";

import type { ScenarioWorld } from "../support/world.ts";

// A monitor records its shell's pid before replacing the shell with sleep.
// Keep every start across reloads so a second live copy fails the comparison.
async function assertMonitorRuns(world: ScenarioWorld, running: readonly boolean[]): Promise<void> {
  const logs = await waitForLogLines(
    world.profileHarness(),
    new Map<string, number>(),
    (lines) => (lines.get("monitor.jsonl")?.length ?? 0) >= running.length,
    "the monitor did not start",
    /* timeoutMs= */ 5000,
  );
  const runs = logs.get("monitor.jsonl") ?? [];
  assert.deepStrictEqual(
    runs.map((pid) => {
      assert.ok(typeof pid === "number");
      return isRunning(pid);
    }),
    running,
  );
}

Given("the monitor is running for the first time", async function (this: ScenarioWorld) {
  await assertMonitorRuns(this, [true]);
});

When("the user quits pi", async function (this: ScenarioWorld) {
  await this.pi.stop();
});

Then(
  "the previous monitor has stopped and its replacement is running",
  async function (this: ScenarioWorld) {
    await assertMonitorRuns(this, [false, true]);
  },
);

Then("the monitor has stopped", async function (this: ScenarioWorld) {
  await assertMonitorRuns(this, [false]);
});

Then("the monitor has never started", async function (this: ScenarioWorld) {
  await assertMonitorRuns(this, []);
});

Then("the monitor has started once and is running", async function (this: ScenarioWorld) {
  await assertMonitorRuns(this, [true]);
});
