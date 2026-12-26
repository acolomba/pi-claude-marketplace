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

for (const { type, value } of [
  { type: "string", value: "slow" },
  { type: "string", value: "" },
  { type: "directory", value: "~/work" },
  { type: "file", value: "/tmp/a.txt" },
] as const) {
  test(`gives the saved text ${JSON.stringify(value)} of a ${type} option as it is (D-PO1-02)`, () => {
    // act
    const saved = savedOptionText("mode", { type }, value);

    // assert
    assert.deepStrictEqual(saved, { ok: true, text: value });
  });
}

const refusedValues: ReadonlyArray<{
  readonly label: string;
  readonly option: OptionRule;
  readonly value: unknown;
  readonly reason: string;
}> = [
  {
    label: "a value that is not a text",
    option: { type: "string" },
    value: 3,
    reason: "mode cannot take the saved value.",
  },
  {
    label: "a text for a number option",
    option: { type: "number" },
    value: "marked",
    reason: "mode cannot take the saved value.",
  },
  {
    label: "a text for an option with choices",
    option: { type: "string", options: ["slow", "fast"] },
    value: "marked",
    reason: "mode cannot take the saved value.",
  },
  {
    label: "a value of a sensitive option",
    option: { type: "string", sensitive: true },
    value: "marked",
    reason: "mode is sensitive, and claude-plugins.json cannot hold its value.",
  },
];

for (const { label, option, value, reason } of refusedValues) {
  test(`refuses ${label} without repeating the value (D-PO1-02, D-PO1-09)`, () => {
    // act
    const saved = savedOptionText("mode", option, value);

    // assert
    assert.deepStrictEqual(saved, { ok: false, reason });
  });
}
