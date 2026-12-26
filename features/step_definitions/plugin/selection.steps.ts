/** @fileoverview The boxes of the plugins that the browser can install together, and quick keys. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import { pickerBoxes, pickerKeys, typePickerText } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then("the plugin browser shows these boxes:", function (this: ScenarioWorld, expected: string) {
  assert.deepEqual(pickerBoxes(this.requireTuiSession().screenLines()), expected.split("\n"));
});

// Pi draws at most one frame for the keys of one write.
When(
  "the user presses {string} before the next frame of the plugin browser",
  async function (this: ScenarioWorld, keys: string) {
    const inputs = keys.split(" ").map((key) => {
      assert.ok(Object.hasOwn(pickerKeys, key), key);
      return pickerKeys[key as keyof typeof pickerKeys];
    });
    await typePickerText(this.requireTuiSession(), inputs.join(""));
  },
);
