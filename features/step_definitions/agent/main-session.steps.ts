/** @fileoverview The complete tool list of the main agent. */

import assert from "node:assert/strict";

import { type DataTable, Then } from "@cucumber/cucumber";

import { numberedModelCall } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then(
  "the main agent's model call {int} receives exactly these tools:",
  function (this: ScenarioWorld, number: number, table: DataTable) {
    const call = numberedModelCall(this.requireTurn().logs, number);
    assert.deepStrictEqual([["tool"], ...call.tools.map((tool) => [tool.name])], table.raw());
    this.markTurnCompared();
  },
);
