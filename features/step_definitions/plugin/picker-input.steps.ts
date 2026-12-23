/** @fileoverview Typing, pasting and searching in the browser, keys that change nothing, and what the field, hints and scrollbar show. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import {
  currentPickerScreen,
  markedRows,
  pickerControls,
  pickerHints,
  pickerPaste,
  pickerText,
  pressFieldKey,
  pressIgnoredKey,
  scrollbar,
  searchField,
  typeIgnoredText,
  typePickerText,
} from "../../lib/plugin-picker.ts";

import type { ScenarioWorld } from "../../support/world.ts";

When(
  "the user presses {string} in the plugin browser, which changes nothing",
  async function (this: ScenarioWorld, key: string) {
    await pressIgnoredKey(this.requireTuiSession(), key);
  },
);

When(
  "the user types {string} in the plugin browser, which changes nothing",
  async function (this: ScenarioWorld, text: string) {
    await typeIgnoredText(this.requireTuiSession(), pickerText(text));
  },
);

When(
  "the user types {string} in the plugin browser",
  async function (this: ScenarioWorld, text: string) {
    await typePickerText(this.requireTuiSession(), pickerText(text));
  },
);

When(
  "the user types {string} one key at a time in the plugin browser",
  async function (this: ScenarioWorld, text: string) {
    for (const character of pickerText(text)) {
      await typePickerText(this.requireTuiSession(), character);
    }
  },
);

When(
  "the user pastes {string} in the plugin browser",
  async function (this: ScenarioWorld, text: string) {
    await typePickerText(this.requireTuiSession(), pickerPaste(pickerText(text)));
  },
);

When(
  "the user pastes {string} in the plugin browser, which changes nothing",
  async function (this: ScenarioWorld, text: string) {
    await typeIgnoredText(this.requireTuiSession(), pickerPaste(pickerText(text)));
  },
);

When(
  "the user presses {string} in the search field",
  async function (this: ScenarioWorld, key: string) {
    await pressFieldKey(this.requireTuiSession(), key);
  },
);

Then("the plugin browser marks the row {string}", function (this: ScenarioWorld, row: string) {
  assert.deepStrictEqual(markedRows(currentPickerScreen(this.requireTuiSession())), ["❯ " + row]);
});

Then("the search field shows {string}", async function (this: ScenarioWorld, text: string) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.deepStrictEqual(await searchField(events), { focused: true, text: pickerText(text) });
});

Then("the search field keeps {string}", async function (this: ScenarioWorld, text: string) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.deepStrictEqual(await searchField(events), { focused: false, text: pickerText(text) });
});

Then("the plugin browser has no search field", async function (this: ScenarioWorld) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.equal(await searchField(events), undefined);
});

Then("the plugin browser shows these controls:", function (this: ScenarioWorld, expected: string) {
  assert.deepStrictEqual(
    pickerControls(this.requireTuiSession().screenLines()),
    expected.split("\n"),
  );
});

Then("the plugin browser shows these hints:", function (this: ScenarioWorld, expected: string) {
  assert.deepStrictEqual(pickerHints(this.requireTuiSession()), expected.split("\n"));
});

Then("the scrollbar shows {string}", async function (this: ScenarioWorld, glyphs: string) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.equal(await scrollbar(events), glyphs);
});

Then("the plugin browser has no scrollbar", async function (this: ScenarioWorld) {
  const { events } = await this.requireTuiSession().snapshot();
  assert.equal(await scrollbar(events), "");
});
