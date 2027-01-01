/** @fileoverview The option editor in Pi's live terminal. */
import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import { hasTuiFrame } from "../../lib/pi-tui.ts";
import { pickerKeys, pickerText, waitForPickerSettlement } from "../../lib/plugin-picker.ts";
import { TuiScreen } from "../../lib/tui-screen.ts";

import type { ScenarioWorld } from "../../support/world.ts";

const DEADLINE = 10_000;

interface OptionWorld extends ScenarioWorld {
  optionMark?: number;
}

When("the user presses enter to open the plugin options", function (this: ScenarioWorld) {
  this.requireTuiSession().typeText(pickerKeys.Enter);
});

When("the user starts recording the plugin options", async function (this: OptionWorld) {
  const tui = this.startedTuiSession() ?? (await this.startTuiSession());
  this.optionMark = tui.markOutput();
});

When(
  "the user pastes {string} in the plugin options",
  async function (this: ScenarioWorld, text: string) {
    const tui = this.requireTuiSession();
    tui.typeText("\x1b[200~" + pickerText(text) + "\x1b[201~");
    await tui.waitForQuiet(150, DEADLINE);
  },
);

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
    (lines, output) => hasTuiFrame(output, 0) && lines.some((line) => line.trim() === rows[0]),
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

Then("the plugin options return to the browser", async function (this: ScenarioWorld) {
  const tui = this.requireTuiSession();
  await waitForPickerSettlement(tui);
  assert.ok(tui.screenLines()[1]?.startsWith("  Plugins  "));
});

Then("the plugin options close", async function (this: ScenarioWorld) {
  const tui = this.requireTuiSession();
  await tui.waitForScreen(
    (lines) => !lines.some((line) => line.trim().startsWith("Configure ")),
    DEADLINE,
    "closed plugin options",
  );
});

Then(
  "no terminal frame or output contains {string}",
  async function (this: OptionWorld, fragments: string) {
    const tui = this.requireTuiSession();
    assert.ok(this.optionMark !== undefined);
    function check(text: string) {
      for (const fragment of fragments.split(" ")) {
        assert.equal(text.includes(fragment), false, "private input reached the terminal");
      }
    }

    check(tui.textAfter(this.optionMark));
    const { events, columns, rows } = await tui.snapshot();
    const screen = new TuiScreen(columns, rows);
    try {
      for (const event of events) {
        if (event.kind === "resize") {
          await screen.resize(event.columns, event.rows);
        } else if (event.kind === "output") {
          await screen.write(event.text);
          check(screen.lines().join("\n"));
        }
      }
    } finally {
      await screen.dispose();
    }
  },
);
