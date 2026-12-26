import assert from "node:assert/strict";
import test from "node:test";

import {
  chosenOptions,
  needsPartial,
  openingItem,
} from "../../../extensions/pi-claude-marketplace/edge/browser/install-form.ts";

for (const { status, needs, item } of [
  { status: "available", needs: false, item: 4 },
  { status: "partially-available", needs: true, item: 0 },
  { status: "partially-installed", needs: false, item: 4 },
  { status: "unavailable", needs: false, item: 4 },
] as const) {
  test(`PBL-03: the form of a plugin that is ${status} opens on item ${item} of 5`, () => {
    // act
    const actual = { needs: needsPartial(status), item: openingItem(status, 5) };

    // assert
    assert.deepStrictEqual(actual, { needs, item });
  });
}

for (const { options, expected } of [
  { options: { partial: false, mapModel: false }, expected: {} },
  { options: { partial: true, mapModel: false }, expected: { partial: true } },
  { options: { partial: false, mapModel: true }, expected: { mapModel: true } },
  {
    options: { partial: true, mapModel: true },
    expected: { partial: true, mapModel: true },
  },
]) {
  test(`PBL-01: a selection names the options ${JSON.stringify(expected)}`, () => {
    // act
    const chosen = chosenOptions(options);

    // assert
    assert.deepStrictEqual(chosen, expected);
  });
}
