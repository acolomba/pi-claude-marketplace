/** @fileoverview Keys that must leave the browser as it is, and the row that has the cursor. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import { currentPickerScreen, pressIgnoredKey } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

When(
  "the user presses {string} in the plugin browser, which changes nothing",
  async function (this: ScenarioWorld, key: string) {
    await pressIgnoredKey(this.requireTuiSession(), key);
  },
);

Then("the plugin browser marks the row {string}", function (this: ScenarioWorld, row: string) {
  assert.deepStrictEqual(
    currentPickerScreen(this.requireTuiSession()).filter((line) => line.startsWith("❯ ")),
    ["❯ " + row],
  );
});
