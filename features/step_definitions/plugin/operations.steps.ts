/** @fileoverview Input while an operation of the plugin browser runs, and the row that names the operation. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import {
  holdPickerRead,
  pickerKeys,
  pickerText,
  pointerCell,
  pointerCodes,
  pointerReport,
  sendWhileWorking,
} from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

/** The step "the pending browser read finishes" of picker.steps.ts ends the read. */
interface HeldWorld extends ScenarioWorld {
  releaseRead?: () => Promise<void>;
}

function inputOf(key: string): string {
  assert.ok(Object.hasOwn(pickerKeys, key), key);
  return pickerKeys[key as keyof typeof pickerKeys];
}

When(
  "the user presses {string} while the browser works and sees {string}",
  async function (this: ScenarioWorld, key: string, row: string) {
    await sendWhileWorking(this.requireTuiSession(), inputOf(key), pickerText(row));
  },
);

When(
  "the user types {string} while the browser works and sees {string}",
  async function (this: ScenarioWorld, text: string, row: string) {
    await sendWhileWorking(this.requireTuiSession(), pickerText(text), pickerText(row));
  },
);

When(
  "the user clicks {string} while the browser works and sees {string}",
  async function (this: ScenarioWorld, text: string, row: string) {
    const tui = this.requireTuiSession();
    const cell = pointerCell(tui.screenLines(), text);
    const click = pointerReport(pointerCodes.left, cell);
    const release = pointerReport(pointerCodes.left, cell, "release");
    await sendWhileWorking(tui, click + release, pickerText(row));
  },
);

When(
  "the user presses {string} while the read of the plugin is pending",
  async function (this: HeldWorld, key: string) {
    const { manifestPath } = this.requirePublished("tools");
    this.releaseRead = await holdPickerRead(this.requireTuiSession(), manifestPath, inputOf(key));
    this.onRelease(async () => this.releaseRead?.());
  },
);

Then("the browser says {string} above its hints", function (this: ScenarioWorld, row: string) {
  assert.equal(this.requireTuiSession().screenLines().at(-4)?.trim(), row);
});
