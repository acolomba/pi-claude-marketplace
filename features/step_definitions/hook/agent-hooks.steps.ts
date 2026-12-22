/** @fileoverview Scripts and observations for checks run by pi-subagents. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import {
  parseScriptTable,
  readAgentActivity,
  writeAgentScript,
} from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the agent hook {string} on {string} plays these steps:",
  async function (this: ScenarioWorld, key: string, model: string, table: DataTable) {
    const harness = this.profileHarness();
    await writeAgentScript(harness, model, key, parseScriptTable(table.raw()));
    assert.deepStrictEqual(readAgentActivity(harness), { bus: [], calls: [] });
  },
);

Then("the agent hooks have no child activity", function (this: ScenarioWorld) {
  assert.deepStrictEqual(readAgentActivity(this.profileHarness()), { bus: [], calls: [] });
});
