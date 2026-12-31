/** The option form replaces Pi's editor until the user saves or cancels. */
import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import type { ScenarioWorld } from "../../support/world.ts";

const FORM_TIMEOUT_MS = 20_000;

When(
  "the user types {string} in the plugin options form",
  async function (this: ScenarioWorld, text: string): Promise<void> {
    const tui = this.requireTuiSession();
    tui.typeText(text);
    await tui.waitForQuiet(300, FORM_TIMEOUT_MS);
  },
);

Then(
  "the plugin options form shows:",
  async function (this: ScenarioWorld, expected: string): Promise<void> {
    const tui = this.requireTuiSession();
    const [title] = expected.split("\n");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.trim() === title),
      FORM_TIMEOUT_MS,
      "the plugin options form",
    );
    await tui.waitForQuiet(300, FORM_TIMEOUT_MS);
    const lines = tui
      .screenLines()
      .map((line) => line.trim().replace(/ +/gu, " "))
      .filter(Boolean);
    const start = lines.findIndex((line) => line === title);
    const end = lines.findIndex((line, index) => index >= start && line.endsWith("esc to cancel"));
    assert.deepStrictEqual(lines.slice(start, end + 1), expected.split("\n"));
  },
);

Then("the plugin options form closes", async function (this: ScenarioWorld): Promise<void> {
  const tui = this.requireTuiSession();
  await tui.waitForScreen(
    (lines) => lines.every((line) => line.trim() !== "Plugin options"),
    FORM_TIMEOUT_MS,
    "the plugin options form to close",
  );
  await tui.waitForQuiet(300, FORM_TIMEOUT_MS);
});

Then(
  "pi's terminal has never printed {string}",
  function (this: ScenarioWorld, value: string): void {
    assert.strictEqual(this.requireTuiSession().textAfter(0).includes(value), false);
  },
);

Then(
  "the plugin options form shows the selection {string}",
  async function (this: ScenarioWorld, label: string): Promise<void> {
    const tui = this.requireTuiSession();
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.trimStart().startsWith(`❯ ${label}`)),
      FORM_TIMEOUT_MS,
      `the selected option ${label}`,
    );
  },
);
