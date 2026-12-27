import assert from "node:assert/strict";
import { test } from "node:test";

import {
  optionStatesOf,
  unsetOptionsOf,
} from "../../extensions/pi-claude-marketplace/domain/option-state.ts";

import type {
  SavedPluginOptions,
  SavedSecrets,
} from "../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type {
  UserConfigOption,
  UserConfigSchema,
} from "../../extensions/pi-claude-marketplace/domain/user-config.ts";
import type {
  PluginOptionStanding,
  UnsetOptionCount,
} from "../../extensions/pi-claude-marketplace/shared/notification-types.ts";

function option(fields: Partial<UserConfigOption> = {}): UserConfigOption {
  return { type: "string", title: "Title", description: "The option.", ...fields };
}

function savedValues(values: Readonly<Record<string, unknown>>): SavedPluginOptions {
  return { kind: "values", values: new Map(Object.entries(values)) };
}

/** What the secrets file holds, beside a `claude-plugins.json` with these values. */
function savedSecrets(
  secrets: Readonly<Record<string, unknown>>,
  values: Readonly<Record<string, unknown>> = {},
): SavedPluginOptions {
  return {
    ...savedValues(values),
    secrets: { kind: "values", values: new Map(Object.entries(secrets)) },
  };
}

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };
const UNREADABLE: SavedPluginOptions = {
  kind: "unreadable",
  reason: "claude-plugins.json cannot be read",
};
const UNREADABLE_SECRETS: SavedSecrets = {
  kind: "unreadable",
  reason: "claude-plugins.secrets.json cannot be read",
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
  {
    label: "sensitive options with a value in either file",
    schema: {
      token: option({ sensitive: true, required: true }),
      key: option({ sensitive: true }),
    },
    saved: savedSecrets({ token: "dummy" }, { key: "dummy" }),
  },
  {
    label: "a secret while the values of claude-plugins.json cannot be read",
    schema: { token: option({ sensitive: true, required: true }) },
    saved: { ...UNREADABLE, secrets: { kind: "values", values: new Map([["token", "dummy"]]) } },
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
    label: "an empty secret, one that does not fit, and one that is missing",
    schema: {
      token: option({ sensitive: true, required: true }),
      pin: option({ sensitive: true, type: "number" }),
      key: option({ sensitive: true }),
    },
    saved: savedSecrets({ token: "", pin: "many" }),
    expected: { count: 3, required: 1 },
  },
  {
    label: "only the sensitive option while the secrets cannot be read",
    schema: { token: option({ sensitive: true, required: true }), mode: option() },
    saved: { ...savedValues({ mode: "slow" }), secrets: UNREADABLE_SECRETS },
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

const stateCases: ReadonlyArray<{
  readonly label: string;
  readonly declared: Partial<UserConfigOption>;
  readonly saved: SavedPluginOptions | undefined;
  readonly expected: PluginOptionStanding;
}> = [
  {
    label: "a saved value that fits as set",
    declared: {},
    saved: savedValues({ level: "marked" }),
    expected: { state: "set" },
  },
  {
    label: "an option with a default and nothing saved as not set",
    declared: { default: "marked" },
    saved: NOTHING_SAVED,
    expected: { state: "not-set" },
  },
  {
    label: "an option of a plugin with no saved values as not set",
    declared: {},
    saved: undefined,
    expected: { state: "not-set" },
  },
  {
    label: "a default that is too long for a variable as not set",
    declared: { default: "x".repeat(140_000) },
    saved: NOTHING_SAVED,
    expected: { state: "not-set" },
  },
  {
    label: "a saved empty text as not set, also beside a default",
    declared: { default: "marked" },
    saved: savedValues({ level: "" }),
    expected: { state: "not-set" },
  },
  {
    label: "a value saved under the key in another letter case as not set",
    declared: {},
    saved: savedValues({ LEVEL: "marked" }),
    expected: { state: "not-set" },
  },
  {
    label: "a saved value outside the limits as not usable",
    declared: { type: "number", min: 1, max: 5, default: 2 },
    saved: savedValues({ level: 9321 }),
    expected: { state: "not-usable", reason: "level: It takes a number between 1 and 5." },
  },
  {
    label: "a saved list that is too long for a variable as not usable",
    declared: { multiple: true },
    saved: savedValues({ level: ["x".repeat(65_000), "x".repeat(65_000), "x".repeat(65_000)] }),
    expected: { state: "not-usable", reason: "level is too long (over 64 KB)." },
  },
  {
    label: "a sensitive option with a value in claude-plugins.json as set",
    declared: { sensitive: true },
    saved: savedValues({ level: "marked" }),
    expected: { state: "set" },
  },
  {
    label: "a secret as set",
    declared: { sensitive: true },
    saved: savedSecrets({ level: "marked" }),
    expected: { state: "set" },
  },
  {
    label:
      "an option that is not declared as sensitive and has its value in the secrets file as set",
    declared: {},
    saved: savedSecrets({ level: "marked" }),
    expected: { state: "set" },
  },
  {
    label: "an empty secret as not set, also beside a default and a value in the other file",
    declared: { sensitive: true, default: "marked" },
    saved: savedSecrets({ level: "" }, { level: "marked" }),
    expected: { state: "not-set" },
  },
  {
    label: "a secret that does not fit as not usable, also beside a value that fits",
    declared: { sensitive: true, type: "number", min: 1, max: 5 },
    saved: savedSecrets({ level: "9321" }, { level: 3 }),
    expected: { state: "not-usable", reason: "level: It takes a number between 1 and 5." },
  },
  {
    label: "a secret that is no text as not usable",
    declared: { sensitive: true },
    saved: savedSecrets({ level: 9321 }),
    expected: {
      state: "not-usable",
      reason: "level must be a text in claude-plugins.secrets.json.",
    },
  },
  {
    label: "a sensitive option as unreadable while the secrets cannot be read",
    declared: { sensitive: true, default: "marked" },
    saved: { ...NOTHING_SAVED, secrets: UNREADABLE_SECRETS },
    expected: {
      state: "unreadable",
      reason: "claude-plugins.secrets.json cannot be read",
      file: "claude-plugins.secrets.json",
    },
  },
  {
    label:
      "a sensitive option with a value in claude-plugins.json as set while the secrets cannot be read",
    declared: { sensitive: true },
    saved: { ...savedValues({ level: "marked" }), secrets: UNREADABLE_SECRETS },
    expected: { state: "set" },
  },
  {
    label: "an option that is not sensitive as not set while the secrets cannot be read",
    declared: {},
    saved: { ...NOTHING_SAVED, secrets: UNREADABLE_SECRETS },
    expected: { state: "not-set" },
  },
  {
    label: "saved values that cannot be read as unreadable",
    declared: { default: "marked" },
    saved: UNREADABLE,
    expected: {
      state: "unreadable",
      reason: "claude-plugins.json cannot be read",
      file: "claude-plugins.json",
    },
  },
];

for (const { label, declared, saved, expected } of stateCases) {
  test(`D-PO3-05: gives ${label}`, () => {
    // arrange and act
    const states = optionStatesOf({ level: option(declared) }, saved);

    // assert
    assert.deepStrictEqual(states, [
      {
        key: "level",
        title: "Title",
        required: false,
        sensitive: declared.sensitive === true,
        ...expected,
      },
    ]);
  });
}

test("D-PO3-05: gives the options in the order of the declaration and no undeclared key", () => {
  // arrange
  const schema: UserConfigSchema = {
    url: option({ title: "Server URL", required: true }),
    api: option({ title: "", sensitive: true }),
  };

  // act
  const states = optionStatesOf(schema, savedValues({ region: "north", url: "marked" }));

  // assert
  assert.deepStrictEqual(states, [
    { key: "url", title: "Server URL", required: true, sensitive: false, state: "set" },
    { key: "api", title: "", required: false, sensitive: true, state: "not-set" },
  ]);
});
