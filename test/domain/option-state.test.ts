import assert from "node:assert/strict";
import { test } from "node:test";

import { unsetOptionsOf } from "../../extensions/pi-claude-marketplace/domain/option-state.ts";

import type { SavedPluginOptions } from "../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type {
  UserConfigOption,
  UserConfigSchema,
} from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type { UnsetOptionCount } from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

function option(fields: Partial<UserConfigOption> = {}): UserConfigOption {
  return { type: "string", title: "Title", description: "The option.", ...fields };
}

function savedValues(values: Readonly<Record<string, unknown>>): SavedPluginOptions {
  return { kind: "values", values: new Map(Object.entries(values)) };
}

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };
const UNREADABLE: SavedPluginOptions = {
  kind: "unreadable",
  reason: "claude-plugins.json cannot be read",
};

const setCases: ReadonlyArray<{
  readonly label: string;
  readonly schema: UserConfigSchema | undefined;
  readonly saved: SavedPluginOptions;
}> = [
  { label: "a plugin without a userConfig", schema: undefined, saved: NOTHING_SAVED },
  {
    label: "a plugin without a userConfig while the saved values cannot be read",
    schema: undefined,
    saved: UNREADABLE,
  },
  { label: "a plugin that declares no option", schema: {}, saved: NOTHING_SAVED },
  {
    label: "a saved key that the plugin does not declare",
    schema: {},
    saved: savedValues({ region: "north" }),
  },
  {
    label: "options that all have a saved value that fits",
    schema: {
      token: option({ required: true }),
      count: option({ type: "number", min: 1, max: 5 }),
      flag: option({ type: "boolean" }),
      teams: option({ multiple: true }),
    },
    saved: savedValues({ token: "dummy", count: 3, flag: false, teams: ["core", "docs"] }),
  },
];

for (const { label, schema, saved } of setCases) {
  test(`D-PO3-02: finds no unset option for ${label}`, () => {
    // arrange and act
    const unset = unsetOptionsOf(schema, saved);

    // assert
    assert.strictEqual(unset, undefined);
  });
}

const unsetCases: ReadonlyArray<{
  readonly label: string;
  readonly schema: UserConfigSchema;
  readonly saved: SavedPluginOptions;
  readonly expected: UnsetOptionCount;
}> = [
  {
    label: "an option with neither a value nor a default",
    schema: { mode: option() },
    saved: NOTHING_SAVED,
    expected: { count: 1, required: 0 },
  },
  {
    label: "a required option with neither a value nor a default",
    schema: { token: option({ required: true }) },
    saved: NOTHING_SAVED,
    expected: { count: 1, required: 1 },
  },
  {
    label: "an option with only a declared default",
    schema: { mode: option({ default: "fast" }) },
    saved: savedValues({}),
    expected: { count: 1, required: 0 },
  },
  {
    label: "a required option with only a declared default",
    schema: { mode: option({ default: "fast", required: true }) },
    saved: NOTHING_SAVED,
    expected: { count: 1, required: 1 },
  },
  {
    label: "a saved empty text",
    schema: { token: option({ required: true, default: "fast" }) },
    saved: savedValues({ token: "" }),
    expected: { count: 1, required: 1 },
  },
  {
    label: "a saved empty list for a multiple option",
    schema: { teams: option({ multiple: true }) },
    saved: savedValues({ teams: [] }),
    expected: { count: 1, required: 0 },
  },
  {
    label: "a saved value that does not fit an option with a default",
    schema: { count: option({ type: "number", min: 1, max: 5, default: 2 }) },
    saved: savedValues({ count: 9 }),
    expected: { count: 1, required: 0 },
  },
  {
    label: "a saved list that is too long for a variable",
    schema: { teams: option({ multiple: true }) },
    saved: savedValues({ teams: ["x".repeat(65_000), "x".repeat(65_000), "x".repeat(65_000)] }),
    expected: { count: 1, required: 0 },
  },
  {
    label: "a sensitive option with a value in the file",
    schema: { token: option({ sensitive: true, required: true }) },
    saved: savedValues({ token: "dummy" }),
    expected: { count: 1, required: 1 },
  },
  {
    label: "every option while the saved values cannot be read",
    schema: { token: option({ required: true }), mode: option({ default: "fast" }) },
    saved: UNREADABLE,
    expected: { count: 2, required: 1 },
  },
  {
    label: "a declared option beside a saved key that the plugin does not declare",
    schema: { mode: option() },
    saved: savedValues({ region: "north" }),
    expected: { count: 1, required: 0 },
  },
  {
    label: "only the options without a value that fits",
    schema: {
      token: option({ required: true }),
      mode: option(),
      count: option({ type: "number" }),
    },
    saved: savedValues({ mode: "slow", count: "many" }),
    expected: { count: 2, required: 1 },
  },
  {
    label: "the same options in another order",
    schema: {
      count: option({ type: "number" }),
      mode: option(),
      token: option({ required: true }),
    },
    saved: savedValues({ count: "many", mode: "slow" }),
    expected: { count: 2, required: 1 },
  },
];

for (const { label, schema, saved, expected } of unsetCases) {
  test(`D-PO3-02: counts ${label}`, () => {
    // arrange and act
    const unset = unsetOptionsOf(schema, saved);

    // assert
    assert.deepStrictEqual(unset, expected);
  });
}
