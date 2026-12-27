// Owner for edge/handlers/plugin/option-pairs.ts (D-PO1-07, D-PO3-03).

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  quotesEncloseWholeValues,
  splitOptionPair,
} from "../../../../extensions/pi-claude-marketplace/edge/handlers/plugin/option-pairs.ts";

describe("quotesEncloseWholeValues", () => {
  for (const { label, args, encloses } of [
    { label: "no quote", args: "demo@tools a=b", encloses: true },
    { label: "a quoted value", args: `demo@tools a="two words" b='3"'`, encloses: true },
    { label: "a quoted pair", args: "demo@tools 'a=two words'", encloses: true },
    { label: "a quote with no partner", args: "demo@tools a=mark'ed b=c", encloses: false },
    { label: "a quoted part of a value", args: 'demo@tools a=mar"ked"', encloses: false },
    { label: "a quoted key", args: "demo@tools 'a'=b", encloses: false },
  ]) {
    test(`D-PO1-07: gives ${encloses} for ${label}`, () => {
      // act
      const isWhole = quotesEncloseWholeValues(args);

      // assert
      assert.strictEqual(isWhole, encloses);
    });
  }
});

describe("splitOptionPair", () => {
  for (const { argument, pair } of [
    {
      argument: "url=https://a.example/?q=1",
      pair: { key: "url", text: "https://a.example/?q=1" },
    },
    { argument: "mode=", pair: { key: "mode", text: "" } },
    { argument: "mode", pair: undefined },
    { argument: "=slow", pair: undefined },
  ]) {
    test(`D-PO1-07: splits ${JSON.stringify(argument)} at its first equals sign`, () => {
      // act
      const split = splitOptionPair(argument);

      // assert
      assert.deepStrictEqual(split, pair);
    });
  }
});
