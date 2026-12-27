import assert from "node:assert/strict";
import { test } from "node:test";

import {
  fitsEnvironment,
  longTextRefusal,
  savedOptionText,
  savedSecretText,
  typedOptionValue,
  unreadFilesOf,
  type OptionRule,
  type OptionValue,
  type RefusedOption,
  type SavedPluginOptions,
  type SavedSecrets,
} from "../../extensions/pi-claude-marketplace/domain/option-values.ts";

void ({ cause: "length", reason: "mode is too long." } satisfies RefusedOption);
// @ts-expect-error D-PO4-02: a refusal for a file that cannot be read names the file.
void ({ cause: "store", reason: "a reason" } satisfies RefusedOption);
void ({
  kind: "unreadable",
  reason: "claude-plugins.json cannot be read",
} satisfies SavedPluginOptions);
// @ts-expect-error Values that cannot be read carry the reason.
void ({ kind: "unreadable" } satisfies SavedPluginOptions);
void ({
  kind: "none",
  secrets: { kind: "values", values: new Map() },
} satisfies SavedPluginOptions);
// @ts-expect-error Secrets that cannot be read carry the reason.
void ({ kind: "unreadable" } satisfies SavedSecrets);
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
  {
    label: "a text for a sensitive option",
    option: { type: "string", sensitive: true },
    value: "slow",
    text: "slow",
  },
  {
    label: "a list for a sensitive option with multiple",
    option: { type: "string", sensitive: true, multiple: true },
    value: ["a", "b"],
    text: "a,b",
  },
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
] as const) {
  test(`does not repeat the refused value in the reason for ${label} (D-PO1-09)`, () => {
    // act
    const saved = savedOptionText("mode", option, value);

    // assert
    assert.ok(!saved.ok);
    assert.strictEqual(saved.reason.includes(MARKED), false);
  });
}

for (const { label, option, text } of [
  { label: "a text", option: { type: "string", sensitive: true }, text: "slow" },
  { label: "a text for an option that is not sensitive", option: { type: "string" }, text: "slow" },
  { label: "an empty text", option: { type: "string" }, text: "" },
  { label: "a number as a text", option: { type: "number", min: 1, max: 7 }, text: "7" },
  { label: "a boolean as a text", option: { type: "boolean" }, text: "true" },
  {
    label: "one text with commas for an option with multiple",
    option: { type: "string", multiple: true },
    text: "a,b",
  },
] satisfies readonly { label: string; option: OptionRule; text: string }[]) {
  test(`gives the text of ${label} in the secrets file (D-PO4-01)`, () => {
    // act
    const saved = savedSecretText("token", option, text);

    // assert
    assert.deepStrictEqual(saved, { ok: true, text });
  });
}

const NO_TEXT_SENTENCE = "mode must be a text in claude-plugins.secrets.json.";

for (const { label, option, value, reason } of [
  { label: "a number", option: { type: "number" }, value: 7, reason: NO_TEXT_SENTENCE },
  { label: "a boolean", option: { type: "boolean" }, value: true, reason: NO_TEXT_SENTENCE },
  {
    label: "a list for an option with multiple",
    option: { type: "string", multiple: true },
    value: [MARKED],
    reason: NO_TEXT_SENTENCE,
  },
  {
    label: "an object",
    option: { type: "string" },
    value: { a: MARKED },
    reason: NO_TEXT_SENTENCE,
  },
  { label: "null", option: { type: "string" }, value: null, reason: NO_TEXT_SENTENCE },
  {
    label: "a text that is no number",
    option: { type: "number" },
    value: MARKED,
    reason: "mode: It takes a number.",
  },
  {
    label: "a number outside the limits",
    option: LIMITED,
    value: "9321",
    reason: "mode: It takes a number between 1 and 5.",
  },
  {
    label: "a text that is no boolean",
    option: { type: "boolean" },
    value: MARKED,
    reason: "mode must be true or false (or 1/0, yes/no, on/off).",
  },
  { label: "a text that is no choice", option: CHOICES, value: MARKED, reason: CHOICE_SENTENCE },
  {
    label: "a text with a line end",
    option: { type: "string" },
    value: `${MARKED}\n`,
    reason: LINE_SENTENCE,
  },
  {
    label: "a text with a null character",
    option: { type: "string" },
    value: `${MARKED}\0`,
    reason: NULL_CHARACTER_SENTENCE,
  },
  {
    label: "a text over the longest length",
    option: { type: "string" },
    value: `${LONGEST_TEXT}a`,
    reason: LENGTH_SENTENCE,
  },
] satisfies readonly { label: string; option: OptionRule; value: unknown; reason: string }[]) {
  test(`refuses ${label} in the secrets file and does not repeat it (D-PO4-02, D-PO1-09)`, () => {
    // act
    const saved = savedSecretText("mode", option, value);

    // assert
    assert.deepStrictEqual(saved, { ok: false, reason });
  });
}

const EMPTY_SENTENCE =
  "mode must not be empty. To remove a saved value, delete its key from the entry of the " +
  'plugin in "pluginConfigs" in claude-plugins.json.';

const EMPTY_SECRET_SENTENCE =
  "mode must not be empty. To remove a saved value, delete its key from the entry of the " +
  'plugin in "pluginSecrets" in claude-plugins.secrets.json.';

for (const { label, option, text, value } of [
  { label: "the text without the spaces around it", option: {}, text: " x ", value: "x" },
  { label: "a text with spaces inside", option: {}, text: "a  b", value: "a  b" },
  { label: "a text that reads as a boolean", option: {}, text: "on", value: "on" },
  { label: "a text that reads as a number", option: {}, text: "3.0", value: "3.0" },
  { label: "a path with a tilde", option: { type: "directory" }, text: "~/x", value: "~/x" },
  { label: "a file path", option: { type: "file" }, text: "/a/b.txt", value: "/a/b.txt" },
  {
    label: "a list with commas as one text",
    option: { multiple: true },
    text: "a,b",
    value: "a,b",
  },
  { label: "a choice", option: CHOICES, text: " slow", value: "slow" },
  { label: "a text of the longest length", option: {}, text: LONGEST_TEXT, value: LONGEST_TEXT },
  { label: "a decimal number", option: { type: "number" }, text: "3.0", value: 3 },
  { label: "a hexadecimal number", option: { type: "number" }, text: "0x10", value: 16 },
  { label: "a number with an exponent", option: { type: "number" }, text: "1e3", value: 1000 },
  { label: "a negative number", option: { type: "number" }, text: " -2.5 ", value: -2.5 },
  { label: "the lowest number of the limits", option: LIMITED, text: "1", value: 1 },
  { label: "the highest number of the limits", option: LIMITED, text: "5", value: 5 },
  ...["true", "1", "YES", " on "].map((text) => ({
    label: `the boolean word "${text}"`,
    option: { type: "boolean" as const },
    text,
    value: true,
  })),
  ...["false", "0", "No", "Off"].map((text) => ({
    label: `the boolean word "${text}"`,
    option: { type: "boolean" as const },
    text,
    value: false,
  })),
] satisfies ReadonlyArray<{
  readonly label: string;
  readonly option: Partial<OptionRule>;
  readonly text: string;
  readonly value: OptionValue;
}>) {
  test(`gives ${label} in the JSON type of the option (D-PO1-02)`, () => {
    // act
    const typed = typedOptionValue("mode", { type: "string", ...option }, text, [
      "claude-plugins.json",
    ]);

    // assert
    assert.deepStrictEqual(typed, { ok: true, value });
  });

  test(`gives ${label} for a sensitive option too (D-PO4-03)`, () => {
    // act
    const typed = typedOptionValue("mode", { type: "string", ...option, sensitive: true }, text, [
      "claude-plugins.secrets.json",
    ]);

    // assert
    assert.deepStrictEqual(typed, { ok: true, value });
  });
}

for (const { label, option, text, reason } of [
  { label: "a line end inside", option: {}, text: "a\nb", reason: LINE_SENTENCE },
  { label: "a line end after it", option: {}, text: "a\n", reason: LINE_SENTENCE },
  { label: "a carriage return before it", option: {}, text: "\ra", reason: LINE_SENTENCE },
  { label: "a null character", option: {}, text: "a\0", reason: NULL_CHARACTER_SENTENCE },
  { label: "too many characters", option: {}, text: `${LONGEST_TEXT}x`, reason: LENGTH_SENTENCE },
  {
    label: "too many characters before the spaces go",
    option: {},
    text: `${LONGEST_TEXT} `,
    reason: LENGTH_SENTENCE,
  },
  { label: "no characters", option: {}, text: "", reason: EMPTY_SENTENCE },
  { label: "only spaces", option: { type: "number" }, text: "  ", reason: EMPTY_SENTENCE },
  { label: "a word outside the choices", option: CHOICES, text: "Slow", reason: CHOICE_SENTENCE },
  {
    label: "a word for a number",
    option: { type: "number" },
    text: "abc",
    reason: "mode: It takes a number.",
  },
  {
    label: "a number under the limits",
    option: LIMITED,
    text: "0",
    reason: "mode: It takes a number between 1 and 5.",
  },
  {
    label: "a number over the limits",
    option: LIMITED,
    text: "6",
    reason: "mode: It takes a number between 1 and 5.",
  },
  {
    label: "a word that is no boolean",
    option: { type: "boolean" },
    text: "maybe",
    reason: "mode must be true or false (or 1/0, yes/no, on/off).",
  },
] satisfies ReadonlyArray<{
  readonly label: string;
  readonly option: Partial<OptionRule>;
  readonly text: string;
  readonly reason: string;
}>) {
  test(`refuses a typed text with ${label} and says why (D-PO1-02)`, () => {
    // act
    const typed = typedOptionValue("mode", { type: "string", ...option }, text, [
      "claude-plugins.json",
    ]);

    // assert
    assert.deepStrictEqual(typed, { ok: false, reason });
  });

  test(`refuses a typed text with ${label} for a sensitive option (D-PO4-03)`, () => {
    // arrange
    const secretReason = reason === EMPTY_SENTENCE ? EMPTY_SECRET_SENTENCE : reason;

    // act
    const typed = typedOptionValue("mode", { type: "string", ...option, sensitive: true }, text, [
      "claude-plugins.secrets.json",
    ]);

    // assert
    assert.deepStrictEqual(typed, { ok: false, reason: secretReason });
  });
}

for (const { label, sensitive, files, reason } of [
  {
    label: "the secrets file for an option that is not sensitive",
    sensitive: false,
    files: ["claude-plugins.secrets.json"],
    reason: EMPTY_SECRET_SENTENCE,
  },
  {
    label: "claude-plugins.json for a sensitive option",
    sensitive: true,
    files: ["claude-plugins.json"],
    reason: EMPTY_SENTENCE,
  },
  {
    label: "both files",
    sensitive: false,
    files: ["claude-plugins.json", "claude-plugins.secrets.json"],
    reason:
      "mode must not be empty. To remove a saved value, delete its key from the entry of the " +
      'plugin in "pluginConfigs" in claude-plugins.json and in "pluginSecrets" in ' +
      "claude-plugins.secrets.json.",
  },
] as const) {
  test(`sends the user with an empty text to ${label} when the value stands there (D-PO4-02)`, () => {
    // act
    const typed = typedOptionValue("mode", { type: "string", sensitive }, "", files);

    // assert
    assert.deepStrictEqual(typed, { ok: false, reason });
  });
}

for (const { label, option, text } of [
  { label: "a number option", option: { type: "number" }, text: MARKED },
  { label: "a boolean option", option: { type: "boolean" }, text: MARKED },
  { label: "an option with choices", option: CHOICES, text: MARKED },
  { label: "a text with a line end", option: { type: "string" }, text: `${MARKED}\n` },
  { label: "a text that is too long", option: { type: "string" }, text: MARKED.repeat(6000) },
  {
    label: "a sensitive option",
    option: { type: "number", sensitive: true },
    text: MARKED,
  },
] as const) {
  test(`does not repeat the typed value in the reason for ${label} (D-PO1-09)`, () => {
    // act
    const typed = typedOptionValue("mode", option, text, ["claude-plugins.json"]);

    // assert
    assert.ok(!typed.ok);
    assert.strictEqual(typed.reason.includes(MARKED), false);
  });
}

for (const { label, nameLength, text, fits } of [
  { label: "a text that fills the variable", nameLength: 4, text: "x".repeat(131_066), fits: true },
  { label: "one byte more", nameLength: 4, text: "x".repeat(131_067), fits: false },
  { label: "one byte more in the name", nameLength: 5, text: "x".repeat(131_066), fits: false },
  { label: "few characters of many bytes", nameLength: 4, text: "漢".repeat(43_689), fits: false },
]) {
  test(`${fits ? "fits" : "does not fit"} ${label} into the environment, counted in bytes with the name, = and the null byte (D-PO1-05)`, () => {
    // act
    const fitted = fitsEnvironment(nameLength, text);

    // assert
    assert.strictEqual(fitted, fits);
  });
}

test("refuses a text that is too long for a variable with a reason that names the key (D-PO1-05)", () => {
  // act
  const refusal = longTextRefusal("note");

  // assert
  assert.deepStrictEqual(refusal, {
    cause: "length",
    reason: "note is too long for an environment variable (over 128 KB).",
  });
});

for (const { label, saved, files } of [
  { label: "no file for a plugin without a saved value", saved: { kind: "none" }, files: [] },
  {
    label: "no file when both can be read",
    saved: {
      kind: "values",
      values: new Map(),
      secrets: { kind: "values", values: new Map() },
    },
    files: [],
  },
  {
    label: "the secrets file",
    saved: { kind: "none", secrets: { kind: "unreadable", reason: "broken" } },
    files: ["claude-plugins.secrets.json"],
  },
  {
    label: "claude-plugins.json",
    saved: { kind: "unreadable", reason: "broken" },
    files: ["claude-plugins.json"],
  },
  {
    label: "claude-plugins.json before the secrets file",
    saved: {
      kind: "unreadable",
      reason: "broken",
      secrets: { kind: "unreadable", reason: "broken" },
    },
    files: ["claude-plugins.json", "claude-plugins.secrets.json"],
  },
] satisfies readonly {
  label: string;
  saved: SavedPluginOptions;
  files: readonly string[];
}[]) {
  test(`names ${label} as what cannot be read (D-PO4-02)`, () => {
    // act
    const unread = unreadFilesOf(saved);

    // assert
    assert.deepStrictEqual(unread, files);
  });
}
