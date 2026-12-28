/** @fileoverview The controls and pages of the marketplaces in the plugin browser. */

import assert from "node:assert/strict";

import { Then } from "@cucumber/cucumber";

import { pickerControls, pickerText, sourceField } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then("the plugin browser shows no control", function (this: ScenarioWorld) {
  assert.deepStrictEqual(pickerControls(this.requireTuiSession().screenLines()), []);
});

Then("the source field shows {string}", async function (this: ScenarioWorld, text: string) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.deepStrictEqual(await sourceField(events), { focused: true, text: pickerText(text) });
});
