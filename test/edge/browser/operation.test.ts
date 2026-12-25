import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import { visibleWidth } from "@earendil-works/pi-tui";

import {
  stillRow,
  words,
  workRow,
} from "../../../extensions/pi-claude-marketplace/edge/browser/operation.ts";

const longName = "a-plugin-with-a-very-long-name";

for (const { action, target = "app", width = 57, row, still } of [
  {
    action: "install",
    row: "Installing app…",
    still: "Still installing app. Wait for it to finish.",
  },
  {
    action: "enable",
    row: "Enabling app…",
    still: "Still enabling app. Wait for it to finish.",
  },
  {
    action: "disable",
    row: "Disabling app…",
    still: "Still disabling app. Wait for it to finish.",
  },
  {
    action: "uninstall",
    row: "Uninstalling app…",
    still: "Still uninstalling app. Wait for it to finish.",
  },
  {
    action: "fetch",
    row: "Fetching app…",
    still: "Still fetching app. Wait for it to finish.",
  },
  {
    action: "uninstall",
    target: longName + longName,
    row: "Uninstalling a-plugin-with-a-very-long-namea-plugin-with…",
    still: "Still uninstalling a-plugin-with…. Wait for it to finish.",
  },
  {
    action: "install",
    target: "東京東京東京",
    width: 48,
    row: "Installing 東京東京東京…",
    still: "Still installing 東京東…. Wait for it to finish.",
  },
] satisfies {
  action: keyof typeof words;
  target?: string;
  width?: number;
  row: string;
  still: string;
}[]) {
  test("PBO-02: says " + row + " and " + still, () => {
    // arrange
    const work = { verb: words[action].now, target, place: "", start: {} };

    // act
    const rows = [workRow(work, width), stillRow(work, width)].map(stripVTControlCharacters);

    // assert
    assert.deepStrictEqual(rows, [row, still]);
    assert.ok(rows.every((shown) => visibleWidth(shown) <= width));
  });
}
