/** @fileoverview Typing, pasting, searching and pointing in the browser, input that changes nothing, and what the field, hints, range and scrollbar show. */

import assert from "node:assert/strict";

import { Then, When } from "@cucumber/cucumber";

import {
  clickIgnored,
  clickPicker,
  currentPickerScreen,
  markedRows,
  pickerControls,
  pickerHints,
  pickerPaste,
  pickerRange,
  pickerText,
  pointerCell,
  pointerCodes,
  pointerReport,
  pressFieldKey,
  pressIgnoredKey,
  scrollbar,
  searchField,
  sendIgnoredInput,
  turnWheel,
  typeIgnoredText,
  typePickerText,
  useScrollbar,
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
    await typePickerText(this.requireTuiSession(), pickerText(text, this.tokens));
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
    await typePickerText(this.requireTuiSession(), pickerPaste(pickerText(text, this.tokens)));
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

When(
  "the user clicks {string} in the plugin browser",
  async function (this: ScenarioWorld, text: string) {
    await clickPicker(this.requireTuiSession(), text);
  },
);

When(
  "the user clicks {string} in the plugin browser, which changes nothing",
  async function (this: ScenarioWorld, text: string) {
    await clickIgnored(this.requireTuiSession(), text);
  },
);

When(
  "the user clicks {string} with the {word} button, which changes nothing",
  async function (this: ScenarioWorld, text: string, button: string) {
    assert.ok(button === "middle" || button === "right", button);
    await clickIgnored(this.requireTuiSession(), text, button);
  },
);

When(
  "the user moves the pointer over {string}, which changes nothing",
  async function (this: ScenarioWorld, text: string) {
    const tui = this.requireTuiSession();
    const cell = pointerCell(tui.screenLines(), text);
    await typeIgnoredText(tui, pointerReport(pointerCodes.motion, cell));
  },
);

// These three send one report each, so a scenario can put another event between them.
When(
  "the user presses the pointer on {string}",
  async function (this: ScenarioWorld, text: string) {
    const tui = this.requireTuiSession();
    const cell = pointerCell(tui.screenLines(), text);
    await typeIgnoredText(tui, pointerReport(pointerCodes.left, cell));
  },
);

When("the user drags the pointer to {string}", async function (this: ScenarioWorld, text: string) {
  const tui = this.requireTuiSession();
  const cell = pointerCell(tui.screenLines(), text);
  await sendIgnoredInput(tui, pointerReport(pointerCodes.drag, cell));
});

When(
  "the user releases the pointer on {string}",
  async function (this: ScenarioWorld, text: string) {
    const tui = this.requireTuiSession();
    const cell = pointerCell(tui.screenLines(), text);
    await sendIgnoredInput(tui, pointerReport(pointerCodes.left, cell, "release"));
  },
);

When(
  "the user turns the wheel {word} over the plugin browser",
  async function (this: ScenarioWorld, direction: string) {
    await turnWheel(this.requireTuiSession(), direction);
  },
);

When(
  "the user turns the wheel {word} over the plugin browser, which changes nothing",
  async function (this: ScenarioWorld, direction: string) {
    await turnWheel(this.requireTuiSession(), direction, false);
  },
);

When(
  "the user drags the scrollbar thumb to the {word}",
  async function (this: ScenarioWorld, place: string) {
    await useScrollbar(this.requireTuiSession(), "thumb", place);
  },
);

When("the user presses the scrollbar {word}", async function (this: ScenarioWorld, part: string) {
  await useScrollbar(this.requireTuiSession(), part);
});

Then("the list shows the range {string}", function (this: ScenarioWorld, range: string) {
  assert.equal(pickerRange(this.requireTuiSession().screenLines()), pickerText(range));
});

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

// The press alone clears the notice and draws a frame. The release stays on the same cell.
When(
  "the user clicks {string} in the plugin browser while a notice shows",
  async function (this: ScenarioWorld, text: string) {
    const tui = this.requireTuiSession();
    const cell = pointerCell(tui.screenLines(), text);
    await sendIgnoredInput(tui, pointerReport(pointerCodes.left, cell));
    await sendIgnoredInput(tui, pointerReport(pointerCodes.left, cell, "release"));
  },
);
