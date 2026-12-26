/** @fileoverview The boxes of the plugins that the plugin browser can install together. */

import assert from "node:assert/strict";

import { Then } from "@cucumber/cucumber";

import { pickerBoxes } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then("the plugin browser shows these boxes:", function (this: ScenarioWorld, expected: string) {
  assert.deepEqual(pickerBoxes(this.requireTuiSession().screenLines()), expected.split("\n"));
});
