import assert from "node:assert/strict";
import test from "node:test";

import {
  tabAfter,
  tabs,
  tabStrip,
} from "../../../extensions/pi-claude-marketplace/edge/browser/tab-strip.ts";

import type { Tab } from "../../../extensions/pi-claude-marketplace/edge/browser/tab-strip.ts";

const theme = {
  fg: (color: string, text: string) => "<" + color + ">" + text,
  inverse: (text: string) => "[" + text + "]",
};

/** Draws the strip and runs each of its targets once. */
function draw(tab: Tab, width: number) {
  const opened: Tab[] = [];
  const pieces = tabStrip({ tab, width, theme, open: (name) => opened.push(name) });
  for (const piece of pieces) {
    if (typeof piece !== "string") {
      piece.run();
    }
  }

  return { text: pieces.map((p) => (typeof p === "string" ? p : p.text)), opened };
}

test("TUI-S5: the steps between the tabs meet at both ends", () => {
  // arrange
  const first = tabs[0];
  const last = tabs[tabs.length - 1]!;

  // act
  const forward = tabs.map((tab) => tabAfter(tab, 1));
  const back = tabs.map((tab) => tabAfter(tab, -1));

  // assert
  assert.deepStrictEqual(forward, [...tabs.slice(1), first]);
  assert.deepStrictEqual(back, [last, ...tabs.slice(0, -1)]);
});

for (const width of [80, 120]) {
  test(`shows every tab as a target at ${width} columns, the current one inverse`, () => {
    // act
    const { text, opened } = draw("Installed", width);

    // assert
    assert.deepStrictEqual(text, [" Browse ", "[ Installed ]", " Marketplaces ", " Settings "]);
    assert.deepStrictEqual(opened, ["Browse", "Installed", "Marketplaces", "Settings"]);
  });
}

for (const [tab, place, before, after] of [
  ["Browse", "1/4", "Settings", "Installed"],
  ["Installed", "2/4", "Browse", "Marketplaces"],
  ["Marketplaces", "3/4", "Installed", "Settings"],
  ["Settings", "4/4", "Marketplaces", "Browse"],
] as const) {
  test(`shows only ${tab} below 80 columns, between arrows to its neighbors`, () => {
    // act
    const { text, opened } = draw(tab, 79);

    // assert
    assert.deepStrictEqual(text, [" ", "<muted>\u2039 ", `[${tab}] ${place}`, "<muted> \u203a"]);
    assert.deepStrictEqual(opened, [before, after]);
  });
}
