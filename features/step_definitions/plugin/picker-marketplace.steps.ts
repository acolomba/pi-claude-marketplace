/** @fileoverview The controls and pages of the marketplaces in the plugin browser. */

import assert from "node:assert/strict";

import { Then } from "@cucumber/cucumber";

import { pickerControls } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then("the plugin browser shows no control", function (this: ScenarioWorld) {
  assert.deepStrictEqual(pickerControls(this.requireTuiSession().screenLines()), []);
});
