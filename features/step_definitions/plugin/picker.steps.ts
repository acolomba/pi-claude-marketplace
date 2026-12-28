/**
 * @fileoverview Steps about the plugin picker in a real terminal: opening it,
 * the rows of each screen, choosing a row, and cancelling it.
 *
 * The steps read the picker from the terminal's current screen, so a row the
 * picker redrew reads as its last value.
 *
 * The picker cuts a row at the terminal's right edge. A row that names a path
 * of the sandbox is as long as the system's temporary folder makes it, which
 * is long on macOS, so a scenario with such a row opens the picker in a
 * terminal of a width it states, wide enough to show the row whole.
 */

import assert from "node:assert/strict";

import { type DataTable, Then, When } from "@cucumber/cucumber";

import {
  cancelPicker,
  choosePickerRow,
  currentPickerScreen,
  openPicker,
  waitForPickerText,
} from "../../lib/plugin-picker.ts";
import { expandTokens, projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

async function openPickerInTerminal(
  world: ScenarioWorld,
  command: string,
  columns?: number,
): Promise<void> {
  const existing = world.startedTuiSession();
  const tui = existing ?? (await world.startTuiSession("none", columns));
  if (existing !== undefined && columns !== undefined) {
    const snapshot = await tui.snapshot();
    await tui.resize(columns, snapshot.rows);
  }

  await openPicker(tui, expandTokens(command, world.tokens));
}

When(
  "the user opens the plugin picker with {string} in pi's terminal",
  async function (this: ScenarioWorld, command: string): Promise<void> {
    await openPickerInTerminal(this, command);
  },
);

When(
  "the user opens the plugin picker with {string} in pi's terminal, {int} columns wide",
  async function (this: ScenarioWorld, command: string, columns: number): Promise<void> {
    await openPickerInTerminal(this, command, columns);
  },
);

When(
  "the user chooses {string} in the plugin picker",
  async function (this: ScenarioWorld, label: string): Promise<void> {
    await choosePickerRow(this.requireTuiSession(), label);
  },
);

When(
  "the user opens the selected plugin in the picker and sees {string}",
  async function (this: ScenarioWorld, title: string): Promise<void> {
    const tui = this.requireTuiSession();
    tui.typeText("\r");
    await tui.waitForScreen(
      (lines) => lines.some((line) => line.trim() === title),
      20_000,
      "selected plugin action screen",
    );
    await tui.waitForQuiet(500, 20_000);
  },
);

When("the user cancels the plugin picker", async function (this: ScenarioWorld): Promise<void> {
  await cancelPicker(this.requireTuiSession());
});

Then(
  "the plugin picker terminal is {int} columns by {int} rows",
  async function (this: ScenarioWorld, columns: number, rows: number): Promise<void> {
    const snapshot = await this.requireTuiSession().snapshot();
    assert.deepStrictEqual({ columns: snapshot.columns, rows: snapshot.rows }, { columns, rows });
  },
);

Then(
  "the plugin picker shows the screen {string} with these rows:",
  function (this: ScenarioWorld, title: string, table: DataTable): void {
    const screen = currentPickerScreen(this.requireTuiSession());
    const rows = screen.rows.map((row) => [
      row.label,
      projectTokens("", row.description, this.tokens),
    ]);
    assert.deepStrictEqual(
      { title: screen.title, rows: [["label", "description"], ...rows] },
      { title, rows: table.raw() },
    );
  },
);

Then(
  "the plugin picker shows this text above its rows:",
  async function (this: ScenarioWorld, expected: string): Promise<void> {
    await waitForPickerText(this.requireTuiSession(), expected);
  },
);
