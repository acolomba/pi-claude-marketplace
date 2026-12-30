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
function draw(tab: Tab, width: number, messages = 0) {
  const opened: Tab[] = [];
  const pieces = tabStrip({
    tab,
    width,
    messages,
    theme,
    open: (name) => opened.push(name),
  });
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
    assert.deepStrictEqual(text, [
      " Browse ",
      "[ Installed ]",
      " Marketplaces ",
      " Pending ",
      " Messages ",
      " Settings ",
    ]);
    assert.deepStrictEqual(opened, tabs);
  });
}

for (const [tab, place, before, after] of [
  ["Browse", "1/6", "Settings", "Installed"],
  ["Installed", "2/6", "Browse", "Marketplaces"],
  ["Marketplaces", "3/6", "Installed", "Pending"],
  ["Pending", "4/6", "Marketplaces", "Messages"],
  ["Messages", "5/6", "Pending", "Settings"],
  ["Settings", "6/6", "Messages", "Browse"],
] as const) {
  test(`shows only ${tab} below 80 columns, between arrows to its neighbors`, () => {
    // act
    const { text, opened } = draw(tab, 79);

    // assert
    assert.deepStrictEqual(text, [" ", "<muted>\u2039 ", `[${tab}] ${place}`, "<muted> \u203a"]);
    assert.deepStrictEqual(opened, [before, after]);
  });
}

for (const [count, label] of [
  [1, "Messages (1)"],
  [100, "Messages (100)"],
  [101, "Messages (100+)"],
] as const) {
  test(`TUI-S15: the strip counts ${count} messages as ${label}`, () => {
    // act
    const full = draw("Browse", 80, count);
    const beside = draw("Browse", 79, count);
    const current = draw("Messages", 79, count);

    // assert
    assert.equal(full.text[4], ` ${label} `);
    assert.deepStrictEqual(beside.text.slice(-2), ["  ", `<muted>${label}`]);
    assert.deepStrictEqual(beside.opened, ["Settings", "Installed", "Messages"]);
    assert.deepStrictEqual(current.text.slice(-2), [`[${label}] 5/6`, "<muted> \u203a"]);
  });
}
