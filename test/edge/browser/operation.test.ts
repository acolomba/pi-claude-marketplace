import assert from "node:assert/strict";
import { test } from "node:test";
import { stripVTControlCharacters } from "node:util";

import {
  words,
  workRow,
} from "../../../extensions/pi-claude-marketplace/edge/browser/operation.ts";

for (const [action, target, row] of [
  ["install", "app", "Installing app…"],
  ["enable", "app", "Enabling app…"],
  ["disable", "app", "Disabling app…"],
  ["uninstall", "app", "Uninstalling app…"],
  ["install", "a-plugin-with-a-very-long-name", "Installing a-plugin-wit…"],
] as const) {
  test("PBO-02: names the operation that runs as " + row, () => {
    // arrange
    const work = { verb: words[action].now, target, place: "", start: {} };

    // act
    const shown = stripVTControlCharacters(workRow(work, 24));

    // assert
    assert.equal(shown, row);
  });
}
