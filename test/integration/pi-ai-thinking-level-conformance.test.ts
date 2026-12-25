// test/integration/pi-ai-thinking-level-conformance.test.ts
//
// Peer conformance (ITSCOPE-01) against pi-ai's own thinking level rule.
// D-RG5-02: the extension may not import pi-ai, so `platform/pi-api.ts`
// holds a copy of `getSupportedThinkingLevels`. This test compares the copy
// with pi-ai's function, and checks that the down-first choice is a level
// pi-ai reports and never `off`. pi-ai is a devDependency of this package, so
// the test imports it directly. No scenario can show that the copy agrees
// with pi-ai for every kind of model and level.

import assert from "node:assert/strict";
import test from "node:test";

import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";

import {
  supportedThinkingLevels,
  thinkingLevelAtOrBelow,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import { piModel } from "../platform/pi-model-seed.ts";

import type {
  PiModel,
  ThinkingLevel,
} from "../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const LEVELS: readonly ThinkingLevel[] = [
  "off",
  "minimal",
  "low",
  "medium",
  "high",
  "xhigh",
  "max",
];

const MODEL_CASES: readonly { readonly words: string; readonly model: PiModel }[] = [
  { words: "a model that does not reason", model: piModel(false) },
  { words: "a model that reasons with no map", model: piModel(true) },
  { words: "a model whose map nulls one level", model: piModel(true, { medium: null }) },
  {
    words: "a model whose map nulls minimal and low",
    model: piModel(true, { minimal: null, low: null }),
  },
  { words: "a model whose map leaves xhigh undefined", model: piModel(true, { xhigh: undefined }) },
  {
    words: "a model whose map gives xhigh and max",
    model: piModel(true, { xhigh: "x", max: "m" }),
  },
];

for (const { words, model } of MODEL_CASES) {
  test(`D-RG5-02: lists the levels pi-ai lists for ${words}`, () => {
    // act
    const copied = supportedThinkingLevels(model);

    // assert
    assert.deepStrictEqual(copied, getSupportedThinkingLevels(model));
  });

  for (const level of LEVELS) {
    test(`D-RG5-02: chooses for ${level} on ${words} the highest level above off that pi-ai lists at or below it`, () => {
      // arrange
      const listedAtOrBelow = getSupportedThinkingLevels(model).filter(
        (candidate) => candidate !== "off" && LEVELS.indexOf(candidate) <= LEVELS.indexOf(level),
      );

      // act
      const chosen = thinkingLevelAtOrBelow(model, level);

      // assert
      assert.strictEqual(chosen, listedAtOrBelow.at(-1));
      assert.notStrictEqual(chosen, "off");
    });
  }
}
