/** @fileoverview The option editor in Pi's live terminal. */
import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import { pickerKeys, pickerText } from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

const DEADLINE = 10_000;

When(
  "the user types {string} in the plugin options",
  async function (this: ScenarioWorld, text: string) {
    const tui = this.requireTuiSession();
    tui.typeText(text);
    await tui.waitForQuiet(150, DEADLINE);
  },
);

When(
  "the user presses {string} in the plugin options",
  async function (this: ScenarioWorld, keys: string) {
    const tui = this.requireTuiSession();
    for (const key of keys.split(" ")) {
      assert.ok(Object.hasOwn(pickerKeys, key));
      tui.typeText(pickerKeys[key as keyof typeof pickerKeys]);
      await tui.waitForQuiet(150, DEADLINE);
    }
  },
);

Then("the plugin options show these rows:", async function (this: ScenarioWorld, expected: string) {
  const tui = this.requireTuiSession();
  const rows = pickerText(expected).split("\n");
  await tui.waitForScreen(
    (lines) => lines.some((line) => line.trim() === rows[0] || line.includes("Set values with")),
    DEADLINE,
    "plugin options",
  );
  assert.deepStrictEqual(
    tui
      .screenLines()
      .map((line) => line.trim())
      .filter(Boolean),
    rows,
  );
});

Then("the plugin options close", async function (this: ScenarioWorld) {
  const tui = this.requireTuiSession();
  await tui.waitForScreen(
    (lines) => !lines.some((line) => line.trim().startsWith("Configure ")),
    DEADLINE,
    "closed plugin options",
  );
});
