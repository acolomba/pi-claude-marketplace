/**
 * @fileoverview The debug-log window of the scenario's own Pi.
 *
 * Each `When` step opens a new window on the stderr of the Pi the scenario
 * started, so a debug-log step reads only the lines of the last command, and
 * a line that a `Given` command wrote is never part of it (D-SG-35). The run's
 * shared Pi never has the debug log on, so it gets no window.
 */

import { BeforeStep, type ITestStepHookParameter } from "@cucumber/cucumber";

import type { ScenarioWorld } from "./world.ts";

BeforeStep(function (this: ScenarioWorld, { pickleStep }: ITestStepHookParameter): void {
  // The step type is an enum of `@cucumber/messages`, which is not a direct dependency.
  if (String(pickleStep.type) === "Action") {
    this.debugLogWindow = this.ownPiStarted ? this.pi.stderrText.length : undefined;
  }
});
