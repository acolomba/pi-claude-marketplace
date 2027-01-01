/** The option form replaces Pi's editor until the user saves or cancels. */
import assert from "node:assert/strict";

import { Then } from "@cucumber/cucumber";

import type { ScenarioWorld } from "../../support/world.ts";

const FORM_TIMEOUT_MS = 20_000;

Then(
  "pi's terminal has never printed {string}",
  function (this: ScenarioWorld, value: string): void {
    assert.strictEqual(this.requireTuiSession().textAfter(0).includes(value), false);
  },
);

Then(
  "the plugin options show the selection {string}",
  async function (this: ScenarioWorld, label: string): Promise<void> {
    const tui = this.requireTuiSession();
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.trimStart().startsWith(`❯ ${label}`)),
      FORM_TIMEOUT_MS,
      `the selected option ${label}`,
    );
  },
);
