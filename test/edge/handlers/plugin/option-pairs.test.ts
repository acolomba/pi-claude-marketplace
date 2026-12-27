// Owner for edge/handlers/plugin/option-pairs.ts (D-PO1-07, D-PO3-03).

import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  quotesEncloseWholeValues,
  splitOptionPair,
  takeConfigPairs,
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

const PAIR_FAULT =
  "Each --config value must be a KEY=VALUE pair. Put quotes around a value with spaces.";

describe("takeConfigPairs", () => {
  for (const { label, args, residualArgs, pairs, faults } of [
    {
      label: "pairs on both sides of the reference",
      args: "--config a=1 demo@tools --config b=2 --scope project",
      residualArgs: "demo@tools --scope project",
      pairs: [
        { key: "a", text: "1" },
        { key: "b", text: "2" },
      ],
      faults: [],
    },
    {
      label: "a key typed twice, in the order typed",
      args: "demo@tools --config a=1 --config a=2",
      residualArgs: "demo@tools",
      pairs: [
        { key: "a", text: "1" },
        { key: "a", text: "2" },
      ],
      faults: [],
    },
    {
      label: "a quoted value, a quoted pair, and a value with an equals sign",
      args: `demo@tools --config a="two words" --config 'b=it is' --config c=x=y`,
      residualArgs: "demo@tools",
      pairs: [
        { key: "a", text: "two words" },
        { key: "b", text: "it is" },
        { key: "c", text: "x=y" },
      ],
      faults: [],
    },
    {
      label: "a value that starts like a flag",
      args: "demo@tools --config a=--config",
      residualArgs: "demo@tools",
      pairs: [{ key: "a", text: "--config" }],
      faults: [],
    },
    {
      label: "one fault for two arguments that are no pair",
      args: "demo@tools --config a --config =1 --config b=2",
      residualArgs: "demo@tools",
      pairs: [{ key: "b", text: "2" }],
      faults: [PAIR_FAULT],
    },
    {
      label: "the quotes of the other arguments as typed",
      args: `"demo@tools" --config a=1 '--partial'`,
      residualArgs: `"demo@tools" '--partial'`,
      pairs: [{ key: "a", text: "1" }],
      faults: [],
    },
    {
      label: "a pair that follows no flag as an argument that stays",
      args: "demo@tools a=1",
      residualArgs: "demo@tools a=1",
      pairs: [],
      faults: [],
    },
  ]) {
    test(`D-PO3-03: reads ${label}`, () => {
      // act
      const taken = takeConfigPairs(args);

      // assert
      assert.deepStrictEqual(taken, { kind: "read", residualArgs, pairs, faults });
    });
  }

  for (const args of ["demo@tools --scope project", "it's demo@tools", ""]) {
    test(`D-PO3-03: finds no pair in ${JSON.stringify(args)}`, () => {
      // act
      const taken = takeConfigPairs(args);

      // assert
      assert.deepStrictEqual(taken, { kind: "none" });
    });
  }

  for (const { label, args, message } of [
    {
      label: "a flag at the end of the line",
      args: "demo@tools --config",
      message: "--config needs a KEY=VALUE pair after it.",
    },
    {
      label: "a flag before another flag",
      args: "demo@tools --config --config a=1",
      message: "--config needs a KEY=VALUE pair after it.",
    },
    {
      label: "a pair joined to its flag",
      args: "demo@tools --config=a=1",
      message: "Write --config and its KEY=VALUE pair as two words, with a space between them.",
    },
    {
      label: "a pair in one pair of quotes with its flag",
      args: `demo@tools "--config a=1"`,
      message: "Write --config and its KEY=VALUE pair as two words, with a space between them.",
    },
    {
      label: "a quote inside a value",
      args: `demo@tools --config a=x"y z"`,
      message:
        "Quotes must enclose a whole value. " +
        `To type a value that holds a quote, enclose it in the other kind, such as KEY="it's".`,
    },
  ]) {
    test(`D-PO3-03: refuses ${label}`, () => {
      // act
      const taken = takeConfigPairs(args);

      // assert
      assert.deepStrictEqual(taken, { kind: "refused", message });
    });
  }
});
