/** @fileoverview The startup option and the complete tool list of the main agent. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { numberedModelCall } from "../../lib/scripted-model/script.ts";
import { PROFILE_PI_START_TIMEOUT_MS } from "../../support/world.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "pi runs with the scripted model and main agent {string}",
  { timeout: PROFILE_PI_START_TIMEOUT_MS },
  async function (this: ScenarioWorld, mainAgent: string) {
    await this.usePiWithProfile({ companions: [], mainAgent });
  },
);

Then(
  "the main agent's model call {int} receives exactly these tools:",
  function (this: ScenarioWorld, number: number, table: DataTable) {
    const call = numberedModelCall(this.requireTurn().logs, number);
    assert.deepStrictEqual([["tool"], ...call.tools.map((tool) => [tool.name])], table.raw());
    this.markTurnCompared();
  },
);
