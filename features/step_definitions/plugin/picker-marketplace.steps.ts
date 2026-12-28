/** @fileoverview The controls and pages of the marketplaces in the plugin browser. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import { pickerControls, pickerText, pressFieldKey, sourceField } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then("the plugin browser shows no control", function (this: ScenarioWorld) {
  assert.deepStrictEqual(pickerControls(this.requireTuiSession().screenLines()), []);
});

When(
  "the user presses {string} in the source field",
  async function (this: ScenarioWorld, key: string) {
    await pressFieldKey(this.requireTuiSession(), key);
  },
);

Then("the source field shows {string}", async function (this: ScenarioWorld, text: string) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.deepStrictEqual(await sourceField(events), { focused: true, text: pickerText(text) });
});
