import assert from "node:assert/strict";
import { test } from "node:test";

import {
  savedOptionText,
  type OptionRule,
  type RefusedOption,
  type SavedPluginOptions,
} from "../../extensions/pi-claude-marketplace/domain/option-values.ts";

void ({
  kind: "unreadable",
  reason: "claude-plugins.json cannot be read",
} satisfies SavedPluginOptions);
// @ts-expect-error Values that cannot be read carry the reason.
void ({ kind: "unreadable" } satisfies SavedPluginOptions);
// @ts-expect-error A refused option says whether the store or the value is the cause.
void ({ reason: "mode must be a single line." } satisfies RefusedOption);

const LIMITED: OptionRule = { type: "number", min: 1, max: 5 };
const CHOICES: OptionRule = { type: "string", options: ["slow", "fast"] };
const LONGEST_TEXT = "x".repeat(65_536);

const NUMBER_SENTENCE = "count: It takes a number.";
const LIMITED_SENTENCE = "count: It takes a number between 1 and 5.";
const BOOLEAN_SENTENCE = "flag must be true or false (or 1/0, yes/no, on/off).";
const CHOICE_SENTENCE = "mode must be one of: slow, fast";
const LINE_SENTENCE = "mode must be a single line.";
const NULL_CHARACTER_SENTENCE = "mode must not hold a null character.";
const LENGTH_SENTENCE = "mode is too long (over 64 KB).";
const SHAPE_SENTENCE = "mode must be a text, a number, or a boolean.";
const LIST_SENTENCE = "mode takes one value, not a list.";

const fittingValues: ReadonlyArray<{
  readonly label: string;
  readonly option: OptionRule;
  readonly value: unknown;
  readonly text: string;
}> = [
  { label: "a text for a string option", option: { type: "string" }, value: "slow", text: "slow" },
  {
    label: "a text with spaces around it for a string option",
    option: { type: "string" },
    value: " slow ",
    text: " slow ",
  },
  { label: "an empty text for a string option", option: { type: "string" }, value: "", text: "" },
  { label: "a number for a string option", option: { type: "string" }, value: 3.5, text: "3.5" },
  { label: "a boolean for a string option", option: { type: "string" }, value: true, text: "true" },
  {
    label: "a text for a string option with number limits",
    option: { type: "string", min: 1, max: 2 },
    value: "slow",
    text: "slow",
  },
  {
    label: "a text of the longest length",
    option: { type: "string" },
    value: LONGEST_TEXT,
    text: LONGEST_TEXT,
  },
  {
    label: "a path under the home folder for a directory option",
    option: { type: "directory" },
    value: "~/work",
    text: "~/work",
  },
  {
    label: "an empty text for a directory option",
    option: { type: "directory" },
    value: "",
    text: "",
  },
  {
    label: "a path for a file option",
    option: { type: "file" },
    value: "/tmp/a.txt",
    text: "/tmp/a.txt",
  },
  { label: "an empty text for a file option", option: { type: "file" }, value: "", text: "" },
  { label: "a whole number for a number option", option: { type: "number" }, value: 3, text: "3" },
  {
    label: "a decimal number for a number option",
    option: { type: "number" },
    value: 3.5,
    text: "3.5",
  },
  { label: "the text of a number", option: { type: "number" }, value: "3", text: "3" },
  {
    label: "the text of a number with spaces around it",
    option: { type: "number" },
    value: " 3 ",
    text: " 3 ",
  },
  {
    label: "the text of a hexadecimal number",
    option: { type: "number" },
    value: "0x10",
    text: "0x10",
  },
  {
    label: "the text of a number with an exponent",
    option: { type: "number" },
    value: "1e3",
    text: "1e3",
  },
  { label: "a number equal to the lower limit", option: LIMITED, value: 1, text: "1" },
  { label: "a number equal to the upper limit", option: LIMITED, value: 5, text: "5" },
  {
    label: "a high number for an option with only a lower limit",
    option: { type: "number", min: 2 },
    value: 900,
    text: "900",
  },
  {
    label: "a low number for an option with only an upper limit",
    option: { type: "number", max: 9 },
    value: -900,
    text: "-900",
  },
  { label: "the JSON value for true", option: { type: "boolean" }, value: true, text: "true" },
  { label: "the JSON value for false", option: { type: "boolean" }, value: false, text: "false" },
  {
    label: "the number one for a boolean option",
    option: { type: "boolean" },
    value: 1,
    text: "1",
  },
  {
    label: "the number zero for a boolean option",
    option: { type: "boolean" },
    value: 0,
    text: "0",
  },
  {
    label: "the word yes for a boolean option",
    option: { type: "boolean" },
    value: "yes",
    text: "yes",
  },
  {
    label: "the word no in capitals for a boolean option",
    option: { type: "boolean" },
    value: "NO",
    text: "NO",
  },
  {
    label: "the word on in mixed letter case for a boolean option",
    option: { type: "boolean" },
    value: "On",
    text: "On",
  },
  {
    label: "the word off for a boolean option",
    option: { type: "boolean" },
    value: "off",
    text: "off",
  },
  {
    label: "the word true in capitals for a boolean option",
    option: { type: "boolean" },
    value: "TRUE",
    text: "TRUE",
  },
  {
    label: "the word false in mixed letter case for a boolean option",
    option: { type: "boolean" },
    value: "False",
    text: "False",
  },
  {
    label: "the text of the digit one for a boolean option",
    option: { type: "boolean" },
    value: "1",
    text: "1",
  },
  {
    label: "the text of the digit zero for a boolean option",
    option: { type: "boolean" },
    value: "0",
    text: "0",
  },
  { label: "a declared choice", option: CHOICES, value: "slow", text: "slow" },
  {
    label: "a declared choice with spaces around it",
    option: CHOICES,
    value: " fast ",
    text: " fast ",
  },
  {
    label: "an empty list for a multiple option",
    option: { type: "string", multiple: true },
    value: [],
    text: "",
  },
  {
    label: "a list of a text, a number, and a boolean for a multiple option",
    option: { type: "string", multiple: true },
    value: ["a", 3, true],
    text: "a,3,true",
  },
  {
    label: "one text for a multiple option",
    option: { type: "string", multiple: true },
    value: "a",
    text: "a",
  },
  {
    label: "a list of numbers for a multiple number option",
    option: { type: "number", multiple: true },
    value: [1, "2"],
    text: "1,2",
  },
];

for (const { label, option, value, text } of fittingValues) {
  test(`takes ${label} and gives its text (D-PO1-02)`, () => {
    // act
    const saved = savedOptionText("mode", option, value);

    // assert
    assert.deepStrictEqual(saved, { ok: true, text });
  });
}

const refusedValues: ReadonlyArray<{
  readonly label: string;
  readonly key: string;
  readonly option: OptionRule;
  readonly value: unknown;
  readonly reason: string;
}> = [
  {
    label: "an empty text for a number option",
    key: "count",
    option: { type: "number" },
    value: "",
    reason: NUMBER_SENTENCE,
  },
  {
    label: "a text of spaces for a number option",
    key: "count",
    option: { type: "number" },
    value: "  ",
    reason: NUMBER_SENTENCE,
  },
  {
    label: "a text that is no number for a number option",
    key: "count",
    option: { type: "number" },
    value: "abc",
    reason: NUMBER_SENTENCE,
  },
  {
    label: "a boolean for a number option",
    key: "count",
    option: { type: "number" },
    value: true,
    reason: NUMBER_SENTENCE,
  },
  {
    label: "the text of NaN for a number option",
    key: "count",
    option: { type: "number" },
    value: "NaN",
    reason: NUMBER_SENTENCE,
  },
  {
    label: "a number too large for JavaScript",
    key: "count",
    option: { type: "number" },
    value: JSON.parse("1e999"),
    reason: NUMBER_SENTENCE,
  },
  {
    label: "a number under the lower limit",
    key: "count",
    option: LIMITED,
    value: 0.999,
    reason: LIMITED_SENTENCE,
  },
  {
    label: "a number over the upper limit",
    key: "count",
    option: LIMITED,
    value: 5.5,
    reason: LIMITED_SENTENCE,
  },
  {
    label: "a text that is no number for an option with limits",
    key: "count",
    option: LIMITED,
    value: "abc",
    reason: LIMITED_SENTENCE,
  },
  {
    label: "a number under the only limit",
    key: "count",
    option: { type: "number", min: 2 },
    value: 1,
    reason: "count: It takes a number between 2 and ∞.",
  },
  {
    label: "a number over the only limit",
    key: "count",
    option: { type: "number", max: 9 },
    value: 10,
    reason: "count: It takes a number between -∞ and 9.",
  },
  {
    label: "another word for a boolean option",
    key: "flag",
    option: { type: "boolean" },
    value: "maybe",
    reason: BOOLEAN_SENTENCE,
  },
  {
    label: "an empty text for a boolean option",
    key: "flag",
    option: { type: "boolean" },
    value: "",
    reason: BOOLEAN_SENTENCE,
  },
  {
    label: "the number two for a boolean option",
    key: "flag",
    option: { type: "boolean" },
    value: 2,
    reason: BOOLEAN_SENTENCE,
  },
  {
    label: "a choice in another letter case",
    key: "mode",
    option: CHOICES,
    value: "Slow",
    reason: CHOICE_SENTENCE,
  },
  {
    label: "an empty text for an option with choices",
    key: "mode",
    option: CHOICES,
    value: "",
    reason: CHOICE_SENTENCE,
  },
  {
    label: "a text with a line feed",
    key: "mode",
    option: { type: "string" },
    value: "a\nb",
    reason: LINE_SENTENCE,
  },
  {
    label: "a text that ends with a carriage return",
    key: "mode",
    option: { type: "directory" },
    value: "a\r",
    reason: LINE_SENTENCE,
  },
  {
    label: "a text with a null character",
    key: "mode",
    option: { type: "file" },
    value: "a\0b",
    reason: NULL_CHARACTER_SENTENCE,
  },
  {
    label: "a text one character over the longest length",
    key: "mode",
    option: { type: "string" },
    value: `${LONGEST_TEXT}x`,
    reason: LENGTH_SENTENCE,
  },
  { label: "null", key: "mode", option: { type: "string" }, value: null, reason: SHAPE_SENTENCE },
  {
    label: "an object",
    key: "mode",
    option: { type: "directory" },
    value: { path: "a" },
    reason: SHAPE_SENTENCE,
  },
  {
    label: "a list for an option that takes one value",
    key: "mode",
    option: { type: "string" },
    value: ["a"],
    reason: LIST_SENTENCE,
  },
  {
    label: "an empty list for an option that takes one value",
    key: "mode",
    option: { type: "string" },
    value: [],
    reason: LIST_SENTENCE,
  },
  {
    label: "a list that holds null",
    key: "mode",
    option: { type: "string", multiple: true },
    value: ["a", null],
    reason: SHAPE_SENTENCE,
  },
  {
    label: "a list that holds a list",
    key: "mode",
    option: { type: "string", multiple: true },
    value: [["a"]],
    reason: SHAPE_SENTENCE,
  },
  {
    label: "a list with an item that does not fit",
    key: "count",
    option: { type: "number", multiple: true },
    value: [1, "x"],
    reason: NUMBER_SENTENCE,
  },
  {
    label: "a list whose joined text is over the longest length",
    key: "mode",
    option: { type: "string", multiple: true },
    value: [LONGEST_TEXT, "a"],
    reason: LENGTH_SENTENCE,
  },
  {
    label: "a value of a sensitive option",
    key: "token",
    option: { type: "string", sensitive: true },
    value: "a",
    reason: "token is sensitive, and claude-plugins.json cannot hold its value.",
  },
];

for (const { label, key, option, value, reason } of refusedValues) {
  test(`refuses ${label} and says why (D-PO1-02)`, () => {
    // act
    const saved = savedOptionText(key, option, value);

    // assert
    assert.deepStrictEqual(saved, { ok: false, reason });
  });
}

const MARKED = "marked-value";

for (const { label, option, value } of [
  { label: "a number option", option: { type: "number" }, value: MARKED },
  { label: "a number option with limits", option: LIMITED, value: MARKED },
  { label: "a boolean option", option: { type: "boolean" }, value: MARKED },
  { label: "an option with choices", option: CHOICES, value: MARKED },
  { label: "a text with a line end", option: { type: "string" }, value: `${MARKED}\n` },
  { label: "a text with a null character", option: { type: "string" }, value: `${MARKED}\0` },
  { label: "a text that is too long", option: { type: "string" }, value: MARKED.repeat(6000) },
  { label: "an object", option: { type: "string" }, value: { [MARKED]: MARKED } },
  { label: "a list", option: { type: "string" }, value: [MARKED] },
  { label: "an item of a list", option: { type: "number", multiple: true }, value: [MARKED] },
  { label: "a sensitive option", option: { type: "string", sensitive: true }, value: MARKED },
] as const) {
  test(`does not repeat the refused value in the reason for ${label} (D-PO1-09)`, () => {
    // act
    const saved = savedOptionText("mode", option, value);

    // assert
    assert.ok(!saved.ok);
    assert.strictEqual(saved.reason.includes(MARKED), false);
  });
}
