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

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import {
  cancelPicker,
  checkPickerClosed,
  confirmPickerTwice,
  focusPickerRow,
  pickerResult,
  projectLockAttempts,
  choosePickerRow,
  currentPickerScreen,
  openPicker,
} from "../../lib/plugin-picker.ts";
import { expandTokens, projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

interface PickerWorld extends ScenarioWorld {
  previousInvocationId?: string;
  confirmation?: Awaited<ReturnType<typeof confirmPickerTwice>>;
}

function browseInvocation(world: ScenarioWorld): string {
  const { origin, schemaVersion } = world.lastResult();
  assert.equal(schemaVersion, 1);
  assert.equal(origin.kind, "command");
  const { invocationId } = origin;
  assert.match(invocationId, /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/u);
  assert.deepStrictEqual(origin, { kind: "command", commandId: "plugin browse", invocationId });
  return invocationId;
}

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

Given("pi traces plugin picker file operations", function (this: ScenarioWorld) {
  this.setTuiVariable(
    "NODE_OPTIONS",
    "--trace-event-categories=node.fs.async --trace-event-file-pattern=picker-trace.json",
  );
});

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

When(
  "the user focuses {string} in the plugin picker",
  async function (this: ScenarioWorld, label: string) {
    await focusPickerRow(this.requireTuiSession(), label);
  },
);

When(
  "the user confirms {string} twice in one burst in the plugin picker",
  async function (this: PickerWorld, label: string) {
    this.confirmation = await confirmPickerTwice(this.requireTuiSession(), label);
  },
);

When(
  "the user runs {string} in the same terminal after closing the plugin picker",
  async function (this: ScenarioWorld, command: string) {
    const tui = this.requireTuiSession();
    checkPickerClosed(tui);
    const mark = tui.markOutput();
    tui.sendLine(expandTokens(command, this.tokens));
    await tui.waitForTextAfter("Plugin list", mark, 20_000);
  },
);

When("the user notes the browse invocation id", function (this: PickerWorld) {
  this.previousInvocationId = browseInvocation(this);
});

When("the user cancels the plugin picker", async function (this: ScenarioWorld): Promise<void> {
  await cancelPicker(this.requireTuiSession());
});

When("the user quits pi after browsing", async function (this: ScenarioWorld) {
  await this.requireTuiSession().stop();
});

Then(
  "the plugin picker attempts to lock the project scope {int} time(s) during confirmation",
  async function (this: PickerWorld, expected: number) {
    assert.ok(this.confirmation);
    assert.equal(await projectLockAttempts(this.tokens.projectDir, this.confirmation), expected);
  },
);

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

Then("the result identifies the browse invocation", function (this: ScenarioWorld) {
  browseInvocation(this);
});

Then("the result identifies a new browse invocation", function (this: PickerWorld) {
  assert.ok(this.previousInvocationId);
  assert.notEqual(browseInvocation(this), this.previousInvocationId);
});

Then(
  "pi's {word} mode reports this browse argument rejection:",
  function (this: ScenarioWorld, mode: string, message: string) {
    if (mode === "print") {
      assert.equal(message, "");
      assert.deepStrictEqual(this.printModeRun, { exitCode: 0, stdout: "", stderr: "" });
      return;
    }

    assert.equal(mode, "json");
    const invocationId = browseInvocation(this);
    assert.deepStrictEqual(this.lastResult(), {
      schemaVersion: 1,
      origin: { kind: "command", commandId: "plugin browse", invocationId },
      kind: "usage-error",
      severity: "error",
      needsReload: false,
      message,
      usage: "Usage: /claude:plugin browse",
    });
    this.markResultsCompared();
  },
);

Then("the plugin picker shows this result:", function (this: ScenarioWorld, expected: string) {
  assert.equal(pickerResult(this.requireTuiSession()), expected);
});

Then("the plugin picker is closed without a duplicate notice", function (this: ScenarioWorld) {
  checkPickerClosed(this.requireTuiSession());
});
