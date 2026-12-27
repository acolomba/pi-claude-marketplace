import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, test } from "node:test";

import {
  declaredOptions,
  HOOK_VARIABLE_PREFIX,
  hookOptionVariableName,
  hookVariableRefusals,
  OWNED_VARIABLE_PREFIX,
  ownedOptions,
  ownedOptionVariableName,
  parseUserConfig,
  refusalsOf,
  replaceUserConfigReferences,
  resolveOptions,
  undeclaredKeysOf,
  unsetHookVariables,
  unsetOptionError,
  withoutLongMcpValues,
  type OwnedOptionAddress,
  type ResolvedOptions,
  type UserConfigOption,
  type UserConfigParse,
  type UserConfigSchema,
} from "../../extensions/pi-claude-marketplace/domain/user-config.ts";

import type {
  RefusedOption,
  SavedPluginOptions,
  SavedSecrets,
} from "../../extensions/pi-claude-marketplace/domain/option-values.ts";

void ({ type: "string", title: "Mode", description: "The mode." } satisfies UserConfigOption);
// @ts-expect-error An option always carries a title and a description.
void ({ type: "string", default: "fast" } satisfies UserConfigOption);
void ({ kind: "malformed", detail: "userConfig is not an object" } satisfies UserConfigParse);
// @ts-expect-error A malformed result carries its detail.
void ({ kind: "malformed" } satisfies UserConfigParse);
// @ts-expect-error A parsed result carries its schema.
void ({ kind: "ok" } satisfies UserConfigParse);

function modeOption(): UserConfigOption {
  return { type: "string", title: "Mode", description: "The mode.", default: "fast" };
}

function savedValues(entries: ReadonlyArray<readonly [string, unknown]>): SavedPluginOptions {
  return { kind: "values", values: new Map(entries) };
}

function secretValues(entries: ReadonlyArray<readonly [string, unknown]>): SavedSecrets {
  return { kind: "values", values: new Map(entries) };
}

/** What the secrets file holds, beside a `claude-plugins.json` with `entries`. */
function savedSecrets(
  secrets: ReadonlyArray<readonly [string, unknown]>,
  entries: ReadonlyArray<readonly [string, unknown]> = [],
): SavedPluginOptions {
  return { ...savedValues(entries), secrets: secretValues(secrets) };
}

function pickedOption(extra: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> {
  return { type: "string", title: "Pick", description: "A pick.", options: ["a", "b"], ...extra };
}

describe("parseUserConfig", () => {
  test("parses a full-shape option (D-PG10-05)", () => {
    // arrange
    const declared = { mode: modeOption() };

    // act
    const parsed = parseUserConfig(declared);

    // assert
    assert.deepStrictEqual(parsed, { kind: "ok", schema: { mode: modeOption() } });
  });

  test("parses an empty object as a userConfig with no option", () => {
    // arrange
    const declared = {};

    // act
    const parsed = parseUserConfig(declared);

    // assert
    assert.deepStrictEqual(parsed, { kind: "ok", schema: {} });
  });

  test("accepts a default whose type differs from the option type (D-PG10-20)", () => {
    // arrange
    const declared = {
      count: { type: "number", title: "Count", description: "A count.", default: "abc" },
    };

    // act
    const parsed = parseUserConfig(declared);

    // assert
    assert.deepStrictEqual(parsed, {
      kind: "ok",
      schema: {
        count: { type: "number", title: "Count", description: "A count.", default: "abc" },
      },
    });
  });

  test("parses options named __proto__ and constructor as own keys and changes no prototype", () => {
    // arrange
    const declared: unknown = JSON.parse(
      '{"__proto__": {"type": "string", "title": "P", "description": "D."},' +
        ' "constructor": {"type": "boolean", "title": "C", "description": "D.", "default": true}}',
    );
    const expectedSchema: unknown = JSON.parse(
      '{"__proto__": {"type": "string", "title": "P", "description": "D."},' +
        ' "constructor": {"type": "boolean", "title": "C", "description": "D.", "default": true}}',
    );

    // act
    const parsed = parseUserConfig(declared);

    // assert
    assert.deepStrictEqual(parsed, { kind: "ok", schema: expectedSchema });
    assert.ok(parsed.kind === "ok");
    assert.deepStrictEqual(Object.keys(parsed.schema), ["__proto__", "constructor"]);
    assert.strictEqual(Object.getPrototypeOf(parsed.schema), Object.prototype);
    assert.strictEqual(Object.getPrototypeOf(Object.prototype), null);
  });

  for (const { label, declared, detail } of [
    { label: "null", declared: null, detail: "userConfig is not an object" },
    { label: "an array", declared: [], detail: "userConfig is not an object" },
    { label: "a string", declared: "x", detail: "userConfig is not an object" },
    { label: "false", declared: false, detail: "userConfig is not an object" },
    {
      label: "a key with a leading digit",
      declared: { "1a": modeOption() },
      detail: 'userConfig key "1a" is not an identifier',
    },
    {
      label: "a key with a hyphen",
      declared: { "a-b": modeOption() },
      detail: 'userConfig key "a-b" is not an identifier',
    },
    {
      label: "an option that is not an object",
      declared: { mode: 3 },
      detail: 'userConfig option "mode" is not an object',
    },
    {
      label: "an option without title and description",
      declared: { mode: { type: "string", default: "fast" } },
      detail: 'userConfig option "mode": field "title" is missing, field "description" is missing',
    },
    {
      label: "an option with an unknown field",
      declared: { mode: { ...modeOption(), color: "red" } },
      detail: 'userConfig option "mode": field "color" is not a known field',
    },
    {
      label: "an option with an unknown type",
      declared: { mode: { ...modeOption(), type: "date" } },
      detail: 'userConfig option "mode": field "type" is not valid',
    },
    {
      label: "an option with a non-boolean required",
      declared: { mode: { ...modeOption(), required: "yes" } },
      detail: 'userConfig option "mode": field "required" is not valid',
    },
    {
      label: "an option whose fields fail in declaration order",
      declared: { mode: { sensitive: 1, type: "string", title: "M", zz: 0 } },
      detail:
        'userConfig option "mode": field "sensitive" is not valid, field "zz" is not a known field, field "description" is missing',
    },
    {
      label: "a bad option after a good one",
      declared: { good: modeOption(), bad: { type: "string" }, "2x": modeOption() },
      detail: 'userConfig option "bad": field "title" is missing, field "description" is missing',
    },
    {
      label: "an empty options list",
      declared: { pick: pickedOption({ options: [], required: true }) },
      detail: 'userConfig option "pick": field "options": options needs at least one value',
    },
    {
      label: "an empty options value",
      declared: { pick: pickedOption({ options: ["", "b"], default: "b" }) },
      detail: 'userConfig option "pick": field "options" value 0: An option cannot be empty',
    },
    {
      label: "an options value longer than 64 characters",
      declared: { pick: pickedOption({ options: ["b", "x".repeat(65)], default: "b" }) },
      detail:
        'userConfig option "pick": field "options" value 1: An option can be at most 64 characters',
    },
    {
      label: "an options value with an invisible character",
      declared: { pick: pickedOption({ options: ["a\u200Bb"], default: "a\u200Bb" }) },
      detail:
        'userConfig option "pick": field "options" value 0: An option cannot contain control, invisible or bidirectional-formatting characters',
    },
    {
      label: "an options value with a bidirectional-formatting character",
      declared: { pick: pickedOption({ options: ["a\u202Eb"], default: "a\u202Eb" }) },
      detail:
        'userConfig option "pick": field "options" value 0: An option cannot contain control, invisible or bidirectional-formatting characters',
    },
    {
      label: "an options value with a lone surrogate",
      declared: { pick: pickedOption({ options: ["a\uD800"], default: "a\uD800" }) },
      detail:
        'userConfig option "pick": field "options" value 0: An option cannot contain control, invisible or bidirectional-formatting characters',
    },
    {
      label: "an options value with a leading space",
      declared: { pick: pickedOption({ options: [" a"], default: " a" }) },
      detail:
        'userConfig option "pick": field "options" value 0: An option cannot start or end with a space',
    },
    {
      label: "an options list that repeats a value in another letter case",
      declared: { pick: pickedOption({ options: ["a", "A"], default: "a" }) },
      detail:
        'userConfig option "pick": field "options": options cannot repeat a value (in any letter case)',
    },
    {
      label: "options on a number field",
      declared: { pick: pickedOption({ type: "number", default: "a" }) },
      detail:
        'userConfig option "pick": field "options": options is only for a field of type "string" that is neither multiple nor sensitive',
    },
    {
      label: "options on a multiple field",
      declared: { pick: pickedOption({ multiple: true, default: "a" }) },
      detail:
        'userConfig option "pick": field "options": options is only for a field of type "string" that is neither multiple nor sensitive',
    },
    {
      label: "options on a sensitive field",
      declared: { pick: pickedOption({ sensitive: true, default: "a" }) },
      detail:
        'userConfig option "pick": field "options": options is only for a field of type "string" that is neither multiple nor sensitive',
    },
    {
      label: "options with no default on a field that is not required",
      declared: { pick: pickedOption({}) },
      detail:
        'userConfig option "pick": field "default": a field with options needs a default among them, or required: true',
    },
    {
      label: "options with a default outside them",
      declared: { pick: pickedOption({ default: "c" }) },
      detail: 'userConfig option "pick": field "default": default must be one of the options: a, b',
    },
    {
      label: "options with a default that is not a string",
      declared: { pick: pickedOption({ default: ["a"] }) },
      detail: 'userConfig option "pick": field "default": default must be one of the options: a, b',
    },
  ]) {
    test(`gives malformed for ${label}, naming the first bad key or field (D-PG10-05)`, () => {
      // arrange
      const value: unknown = declared;

      // act
      const parsed = parseUserConfig(value);

      // assert
      assert.deepStrictEqual(parsed, { kind: "malformed", detail });
    });
  }

  for (const { label, extra } of [
    { label: "a default among them", extra: { default: "b" } },
    { label: "required and no default", extra: { required: true } },
  ]) {
    test(`parses options with ${label} (D-PG10-05)`, () => {
      // arrange
      const declared = { pick: pickedOption(extra) };

      // act
      const parsed = parseUserConfig(declared);

      // assert
      assert.deepStrictEqual(parsed, { kind: "ok", schema: { pick: pickedOption(extra) } });
    });
  }
});

describe("resolveOptions", () => {
  test("gives hooks and content each default as text and MCP fields the empty string for an unset optional (D-PG10-06, D-PG10-07, D-PG10-19, D-PG10-21)", () => {
    // arrange
    const schema = {
      mode: modeOption(),
      count: { type: "number", title: "Count", description: "D.", default: 3 },
      flag: { type: "boolean", title: "Flag", description: "D.", default: true },
      list: {
        type: "string",
        title: "List",
        description: "D.",
        multiple: true,
        default: ["a", "b"],
      },
      blank: { type: "string", title: "Blank", description: "D.", default: "" },
      loose: { type: "string", title: "Loose", description: "D." },
      needed: { type: "string", title: "Needed", description: "D.", required: true },
      secret: { type: "string", title: "Secret", description: "D.", sensitive: true, default: "s" },
      later: { type: "directory", title: "Later", description: "D.", required: true },
      given: { type: "file", title: "Given", description: "D.", required: true, default: "~/f" },
    } satisfies UserConfigSchema;
    const expectedValues = new Map([
      ["mode", "fast"],
      ["count", "3"],
      ["flag", "true"],
      ["list", "a,b"],
      ["blank", ""],
      ["secret", "s"],
      ["given", "~/f"],
    ]);

    // act
    const resolved = resolveOptions(schema);

    // assert
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: expectedValues,
      mcpValues: new Map([
        ["mode", "fast"],
        ["count", "3"],
        ["flag", "true"],
        ["list", "a,b"],
        ["blank", ""],
        ["loose", ""],
        ["secret", "s"],
        ["given", "~/f"],
      ]),
      unsetRequired: ["needed", "later"],
      sensitive: new Set(["secret"]),
    } satisfies ResolvedOptions);
  });

  test("lists the unset required keys in declaration order at every call", () => {
    // arrange
    const schema = {
      zeta: { type: "string", title: "Z", description: "D.", required: true },
      alpha: { type: "string", title: "A", description: "D.", required: true },
    } satisfies UserConfigSchema;

    // act
    const first = resolveOptions(schema);
    const second = resolveOptions(schema);

    // assert
    assert.deepStrictEqual(first.unsetRequired, ["zeta", "alpha"]);
    assert.deepStrictEqual(second.unsetRequired, ["zeta", "alpha"]);
  });

  test("resolves a plugin with no userConfig to no option", () => {
    // arrange
    const schema = undefined;

    // act
    const resolved = resolveOptions(schema);

    // assert
    assert.deepStrictEqual(resolved, {
      declared: false,
      values: new Map(),
      mcpValues: new Map(),
      unsetRequired: [],
      sensitive: new Set(),
    } satisfies ResolvedOptions);
  });

  test("resolves an empty userConfig to a declared userConfig with no option", () => {
    // arrange
    const schema = {} satisfies UserConfigSchema;

    // act
    const resolved = resolveOptions(schema);

    // assert
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: new Map(),
      mcpValues: new Map(),
      unsetRequired: [],
      sensitive: new Set(),
    } satisfies ResolvedOptions);
  });

  test("resolves options named __proto__ and constructor like any other key", () => {
    // arrange
    const schema: UserConfigSchema = Object.fromEntries([
      ["__proto__", { type: "string", title: "P", description: "D.", default: "p" }],
      ["constructor", { type: "string", title: "C", description: "D.", sensitive: true }],
    ] satisfies [string, UserConfigOption][]);

    // act
    const resolved = resolveOptions(schema);

    // assert
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: new Map([["__proto__", "p"]]),
      mcpValues: new Map([
        ["__proto__", "p"],
        ["constructor", ""],
      ]),
      unsetRequired: [],
      sensitive: new Set(["constructor"]),
    } satisfies ResolvedOptions);
    assert.strictEqual(Object.getPrototypeOf(schema), Object.prototype);
  });

  test("gives a saved value in place of the default, after the defaults and in the order of the file (D-PO1-02, D-PO1-03)", () => {
    // arrange
    const schema = {
      mode: modeOption(),
      note: { type: "string", title: "Note", description: "D." },
      root: { type: "directory", title: "Root", description: "D.", required: true },
      later: { type: "file", title: "Later", description: "D.", required: true },
      level: { type: "string", title: "Level", description: "D.", default: "low" },
    } satisfies UserConfigSchema;
    const saved = savedValues([
      ["root", "~/work"],
      ["note", ""],
      ["mode", "slow"],
    ]);

    // act
    const resolved = resolveOptions(schema, saved);

    // assert
    const expectedValues = [
      ["level", "low"],
      ["root", "~/work"],
      ["note", ""],
      ["mode", "slow"],
    ];
    assert.deepStrictEqual(
      { ...resolved, values: [...resolved.values], mcpValues: [...resolved.mcpValues] },
      {
        declared: true,
        values: expectedValues,
        mcpValues: expectedValues,
        unsetRequired: ["later"],
        sensitive: new Set(),
      },
    );
  });

  test("gives an option whose saved value does not fit a reason and neither the value nor the default (D-PO1-03)", () => {
    // arrange
    const schema = {
      mode: modeOption(),
      token: {
        type: "string",
        title: "Token",
        description: "D.",
        required: true,
        sensitive: true,
      },
      level: { type: "string", title: "Level", description: "D.", default: "low" },
    } satisfies UserConfigSchema;
    const saved = savedValues([
      ["mode", null],
      ["token", ["marked"]],
    ]);

    // act
    const resolved = resolveOptions(schema, saved);

    // assert
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: new Map([["level", "low"]]),
      mcpValues: new Map([["level", "low"]]),
      unsetRequired: [],
      sensitive: new Set(["token"]),
      refused: new Map([
        ["mode", { cause: "value", reason: "mode must be a text, a number, or a boolean." }],
        ["token", { cause: "value", reason: "token takes one value, not a list." }],
      ]),
    } satisfies ResolvedOptions);
  });

  test("refuses every declared option of a plugin whose saved values cannot be read (D-PO1-03)", () => {
    // arrange
    const schema = {
      mode: modeOption(),
      note: { type: "string", title: "Note", description: "D." },
      root: { type: "directory", title: "Root", description: "D.", required: true },
      token: { type: "string", title: "Token", description: "D.", sensitive: true },
    } satisfies UserConfigSchema;
    const reason = "claude-plugins.json cannot be read";

    // act
    const resolved = resolveOptions(schema, { kind: "unreadable", reason });

    // assert
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: new Map(),
      mcpValues: new Map(),
      unsetRequired: [],
      sensitive: new Set(["token"]),
      refused: new Map([
        ["mode", { cause: "store", reason, file: "claude-plugins.json" }],
        ["note", { cause: "store", reason, file: "claude-plugins.json" }],
        ["root", { cause: "store", reason, file: "claude-plugins.json" }],
        ["token", { cause: "store", reason, file: "claude-plugins.json" }],
      ]),
      unread: ["claude-plugins.json"],
    } satisfies ResolvedOptions);
  });

  test("compares a saved key as it is written, own keys such as __proto__ included (D-PO1-02)", () => {
    // arrange
    const schema: UserConfigSchema = Object.fromEntries([
      ["__proto__", { type: "string", title: "P", description: "D.", default: "p" }],
      ["mode", modeOption()],
    ] satisfies [string, UserConfigOption][]);
    const saved = savedValues([["__proto__", "saved"]]);

    // act
    const resolved = resolveOptions(schema, saved);

    // assert
    assert.deepStrictEqual(
      [...resolved.values],
      [
        ["mode", "fast"],
        ["__proto__", "saved"],
      ],
    );
  });

  test("gives the text of each saved value that fits and refuses the one that does not (D-PO1-02)", () => {
    // arrange
    const schema = {
      count: { type: "number", title: "Count", description: "D.", default: 1, min: 1, max: 5 },
      flag: { type: "boolean", title: "Flag", description: "D.", default: false },
      list: { type: "string", title: "List", description: "D.", multiple: true },
    } satisfies UserConfigSchema;
    const saved = savedValues([
      ["flag", "yes"],
      ["list", ["a", "b"]],
      ["count", 9],
    ]);

    // act
    const resolved = resolveOptions(schema, saved);

    // assert
    const expectedValues = new Map([
      ["flag", "yes"],
      ["list", "a,b"],
    ]);
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: expectedValues,
      mcpValues: expectedValues,
      unsetRequired: [],
      sensitive: new Set(),
      refused: new Map([
        ["count", { cause: "value", reason: "count: It takes a number between 1 and 5." }],
      ]),
    } satisfies ResolvedOptions);
  });

  test("gives an undeclared saved key its text and leaves out a bad name and a value that has no text (D-PO1-02)", () => {
    // arrange
    const schema = { mode: modeOption() } satisfies UserConfigSchema;
    const saved = savedValues([
      ["extra", "x"],
      ["mode", "slow"],
      ["Mode", 3.5],
      ["list", ["a", 1]],
      ["bad-name", "x"],
      ["empty", null],
      ["nested", { a: 1 }],
      ["lines", "a\nb"],
      ["zero", "a\0b"],
      ["long", "x".repeat(65_537)],
    ]);

    // act
    const resolved = resolveOptions(schema, saved);

    // assert
    const expectedValues = [
      ["extra", "x"],
      ["mode", "slow"],
      ["Mode", "3.5"],
      ["list", "a,1"],
    ];
    assert.deepStrictEqual(
      { ...resolved, values: [...resolved.values], mcpValues: [...resolved.mcpValues] },
      {
        declared: true,
        values: expectedValues,
        mcpValues: expectedValues,
        unsetRequired: [],
        sensitive: new Set(),
        undeclared: new Set(["extra", "Mode", "list"]),
      },
    );
  });

  test("gives the saved keys of a plugin that declares no userConfig to its hooks only (D-PO1-02)", () => {
    // arrange
    const saved = savedValues([["mode", "slow"]]);

    // act
    const resolved = resolveOptions(undefined, saved);

    // assert
    assert.deepStrictEqual(resolved, {
      declared: false,
      values: new Map([["mode", "slow"]]),
      mcpValues: new Map(),
      unsetRequired: [],
      sensitive: new Set(),
      undeclared: new Set(["mode"]),
    } satisfies ResolvedOptions);
  });

  test("keeps two keys that differ in letter case apart, in the order of the file (D-PO1-02)", () => {
    // arrange
    const schema = {
      AB: { type: "number", title: "Upper", description: "D." },
      ab: { type: "number", title: "Lower", description: "D." },
    } satisfies UserConfigSchema;
    const saved = savedValues([
      ["ab", 1],
      ["AB", 2],
    ]);

    // act
    const resolved = resolveOptions(schema, saved);

    // assert
    assert.deepStrictEqual(
      [...resolved.values],
      [
        ["ab", "1"],
        ["AB", "2"],
      ],
    );
  });

  test("refuses a saved value and a default that are too long for the hook variable, an undeclared key included (D-PO1-05)", () => {
    // arrange
    const tooLong = "x".repeat(131_072);
    const manyBytes = "漢".repeat(50_000);
    const schema = {
      note: { type: "string", title: "Note", description: "The note.", default: "short" },
      page: { type: "string", title: "Page", description: "The page.", default: tooLong },
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    } satisfies UserConfigSchema;

    // act
    const options = resolveOptions(
      schema,
      savedValues([
        ["note", manyBytes],
        ["extra", manyBytes],
        ["bad-name", manyBytes],
      ]),
    );

    // assert
    assert.deepStrictEqual(options, {
      declared: true,
      values: new Map([["mode", "fast"]]),
      mcpValues: new Map([["mode", "fast"]]),
      unsetRequired: [],
      sensitive: new Set(),
      refused: new Map([
        [
          "page",
          {
            cause: "length",
            reason: "page is too long for an environment variable (over 128 KB).",
          },
        ],
        [
          "note",
          {
            cause: "length",
            reason: "note is too long for an environment variable (over 128 KB).",
          },
        ],
      ]),
      refusedUndeclared: new Map([
        [
          "extra",
          {
            cause: "length",
            reason: "extra is too long for an environment variable (over 128 KB).",
          },
        ],
      ]),
      undeclared: new Set(["extra"]),
    });
  });

  test("gives equal results for the same schema and saved values (D-PO1-03)", () => {
    // arrange
    const schema = {
      mode: modeOption(),
      level: { type: "string", title: "Level", description: "D.", default: "low" },
    } satisfies UserConfigSchema;
    const saved = savedValues([
      ["mode", "slow"],
      ["level", null],
    ]);
    const first = resolveOptions(schema, saved);

    // act
    const second = resolveOptions(schema, saved);

    // assert
    assert.deepStrictEqual(second, first);
    assert.deepStrictEqual(second.values, new Map([["mode", "slow"]]));
  });

  const TOKEN = { type: "string", title: "Token", description: "D.", sensitive: true } as const;
  const CONFIG_UNREADABLE = {
    kind: "unreadable",
    reason: "claude-plugins.json cannot be read",
  } satisfies SavedPluginOptions;
  const SECRETS_UNREADABLE = {
    kind: "unreadable",
    reason: "claude-plugins.secrets.json cannot be read",
  } satisfies SavedSecrets;
  const CONFIG_REFUSAL = {
    cause: "store",
    reason: CONFIG_UNREADABLE.reason,
    file: "claude-plugins.json",
  } satisfies RefusedOption;
  const SECRETS_REFUSAL = {
    cause: "store",
    reason: SECRETS_UNREADABLE.reason,
    file: "claude-plugins.secrets.json",
  } satisfies RefusedOption;
  const NO_SECRET = secretValues([]);
  const TOKEN_SECRET = secretValues([["token", "from-secrets"]]);
  const DEFAULT_MODE = [["mode", "fast"]] as const;

  for (const { name, token, saved, unread, values, mcpValues, unsetRequired, refused } of [
    {
      name: "gives hooks alone the text of the secrets file over the one in claude-plugins.json",
      saved: savedSecrets([["token", "from-secrets"]], [["token", "from-config"]]),
      values: [...DEFAULT_MODE, ["token", "from-secrets"]],
      mcpValues: DEFAULT_MODE,
    },
    {
      name: "gives hooks alone a secret while claude-plugins.json cannot be read",
      saved: { ...CONFIG_UNREADABLE, secrets: TOKEN_SECRET },
      unread: ["claude-plugins.json"],
      values: [["token", "from-secrets"]],
      mcpValues: [],
      refused: [["mode", CONFIG_REFUSAL]],
    },
    {
      name: "gives hooks alone an empty secret and not the default",
      token: { default: "public" },
      saved: savedSecrets([["token", ""]]),
      values: [...DEFAULT_MODE, ["token", ""]],
      mcpValues: DEFAULT_MODE,
    },
    {
      name: "refuses a secret that does not fit and leaves the value in claude-plugins.json unused",
      token: { type: "number" },
      saved: savedSecrets([["token", "many"]], [["token", 7]]),
      values: DEFAULT_MODE,
      mcpValues: DEFAULT_MODE,
      refused: [["token", { cause: "value", reason: "token: It takes a number." }]],
    },
    {
      name: "refuses a secret that is too long for a variable",
      saved: savedSecrets([["token", "漢".repeat(50_000)]]),
      values: DEFAULT_MODE,
      mcpValues: DEFAULT_MODE,
      refused: [
        [
          "token",
          {
            cause: "length",
            reason: "token is too long for an environment variable (over 128 KB).",
          },
        ],
      ],
    },
    {
      name: "takes one text for an option with multiple",
      token: { multiple: true },
      saved: savedSecrets([["token", "a,b"]]),
      values: [...DEFAULT_MODE, ["token", "a,b"]],
      mcpValues: DEFAULT_MODE,
    },
    {
      name: "gives hooks alone the value in claude-plugins.json",
      saved: { ...savedValues([["token", "from-config"]]), secrets: NO_SECRET },
      values: [...DEFAULT_MODE, ["token", "from-config"]],
      mcpValues: DEFAULT_MODE,
    },
    {
      name: "joins a list in claude-plugins.json for an option with multiple",
      token: { multiple: true },
      saved: savedValues([["token", ["a", "b"]]]),
      values: [...DEFAULT_MODE, ["token", "a,b"]],
      mcpValues: DEFAULT_MODE,
    },
    {
      name: "gives hooks alone the value in claude-plugins.json while the secrets cannot be read",
      saved: { ...savedValues([["token", "from-config"]]), secrets: SECRETS_UNREADABLE },
      unread: ["claude-plugins.secrets.json"],
      values: [...DEFAULT_MODE, ["token", "from-config"]],
      mcpValues: DEFAULT_MODE,
    },
    {
      name: "refuses an option with no value while the secrets cannot be read, also one with a default",
      token: { default: "public" },
      saved: { ...savedValues([["mode", "slow"]]), secrets: SECRETS_UNREADABLE },
      unread: ["claude-plugins.secrets.json"],
      values: [["mode", "slow"]],
      mcpValues: [["mode", "slow"]],
      refused: [["token", SECRETS_REFUSAL]],
    },
    {
      name: "names the secrets file while neither file can be read",
      saved: { ...CONFIG_UNREADABLE, secrets: SECRETS_UNREADABLE },
      unread: ["claude-plugins.json", "claude-plugins.secrets.json"],
      values: [],
      mcpValues: [],
      refused: [
        ["mode", CONFIG_REFUSAL],
        ["token", SECRETS_REFUSAL],
      ],
    },
    {
      name: "names claude-plugins.json when it cannot be read and the secrets file holds no value",
      saved: { ...CONFIG_UNREADABLE, secrets: NO_SECRET },
      unread: ["claude-plugins.json"],
      values: [],
      mcpValues: [],
      refused: [
        ["mode", CONFIG_REFUSAL],
        ["token", CONFIG_REFUSAL],
      ],
    },
    {
      name: "gives everyone the declared default when no file holds a value",
      token: { default: "public" },
      saved: savedSecrets([]),
      values: [...DEFAULT_MODE, ["token", "public"]],
      mcpValues: [...DEFAULT_MODE, ["token", "public"]],
    },
    {
      name: "lists a required option that no file holds",
      token: { required: true },
      saved: savedSecrets([]),
      values: DEFAULT_MODE,
      mcpValues: DEFAULT_MODE,
      unsetRequired: ["token"],
    },
  ] satisfies readonly {
    readonly name: string;
    readonly token?: Partial<UserConfigOption>;
    readonly saved: SavedPluginOptions;
    readonly unread?: ResolvedOptions["unread"];
    readonly values: ReadonlyArray<readonly [string, string]>;
    readonly mcpValues: ReadonlyArray<readonly [string, string]>;
    readonly unsetRequired?: readonly string[];
    readonly refused?: ReadonlyArray<readonly [string, RefusedOption]>;
  }[]) {
    test(`${name} (D-PO4-02, D-PO4-04)`, () => {
      // arrange
      const schema: UserConfigSchema = { mode: modeOption(), token: { ...TOKEN, ...token } };

      // act
      const resolved = resolveOptions(schema, saved);

      // assert
      assert.deepStrictEqual(resolved, {
        declared: true,
        values: new Map(values),
        mcpValues: new Map(mcpValues),
        unsetRequired: unsetRequired ?? [],
        sensitive: new Set(["token"]),
        ...(refused === undefined ? {} : { refused: new Map<string, RefusedOption>(refused) }),
        ...(unread === undefined ? {} : { unread }),
      });
    });
  }

  for (const { label, secret, reason } of [
    { label: "a number", secret: 7 },
    { label: "a boolean", secret: true },
    { label: "a list", secret: ["marked"] },
    { label: "an object", secret: { marked: "marked" } },
    { label: "null", secret: null },
    { label: "a text with a line end", secret: "marked\n", reason: "token must be a single line." },
    {
      label: "a text with a null character",
      secret: "marked\0",
      reason: "token must not hold a null character.",
    },
    {
      label: "a text over the longest length",
      secret: "x".repeat(65_537),
      reason: "token is too long (over 64 KB).",
    },
  ]) {
    test(`refuses only the option whose entry in the secrets file is ${label} (D-PO4-02)`, () => {
      // arrange
      const schema: UserConfigSchema = {
        key: TOKEN,
        token: { ...TOKEN, multiple: true, default: "public" },
      };

      // act
      const resolved = resolveOptions(
        schema,
        savedSecrets([
          ["token", secret],
          ["key", "from-secrets"],
        ]),
      );

      // assert
      assert.deepStrictEqual(resolved, {
        declared: true,
        values: new Map([["key", "from-secrets"]]),
        mcpValues: new Map(),
        unsetRequired: [],
        sensitive: new Set(["key", "token"]),
        refused: new Map([
          [
            "token",
            {
              cause: "value",
              reason: reason ?? "token must be a text in claude-plugins.secrets.json.",
            },
          ],
        ]),
      } satisfies ResolvedOptions);
    });
  }

  test("puts the secrets after the other values, those of the secrets file last (D-PO4-04)", () => {
    // arrange
    const schema: UserConfigSchema = {
      first: TOKEN,
      second: TOKEN,
      mode: modeOption(),
      note: { ...TOKEN, sensitive: false },
    };

    // act
    const resolved = resolveOptions(
      schema,
      savedSecrets(
        [["first", "from-secrets"]],
        [
          ["second", "from-config"],
          ["note", "plain"],
        ],
      ),
    );

    // assert
    assert.deepStrictEqual(
      [...resolved.values],
      [
        ["mode", "fast"],
        ["note", "plain"],
        ["second", "from-config"],
        ["first", "from-secrets"],
      ],
    );
  });
});

describe("resolveOptions for a key of the secrets file that is not declared as sensitive", () => {
  const NUMBER = { type: "number", title: "Count", description: "D.", default: 3 } as const;

  for (const { name, schema, saved, expected } of [
    {
      name: "gives hooks alone a value that only the secrets file holds",
      schema: { count: NUMBER },
      saved: savedSecrets([["count", "7"]]),
      expected: { values: new Map([["count", "7"]]), fileSecrets: new Set(["count"]) },
    },
    {
      name: "leaves the value in claude-plugins.json unused",
      schema: { count: NUMBER },
      saved: savedSecrets([["count", "7"]], [["count", 5]]),
      expected: { values: new Map([["count", "7"]]), fileSecrets: new Set(["count"]) },
    },
    {
      name: "refuses a secret that does not fit and leaves the value in claude-plugins.json unused",
      schema: { count: NUMBER },
      saved: savedSecrets([["count", "many"]], [["count", 5]]),
      expected: {
        refused: new Map([["count", { cause: "value", reason: "count: It takes a number." }]]),
        fileSecrets: new Set(["count"]),
      },
    },
    {
      name: "gives hooks alone an undeclared key of a plugin with options",
      schema: {},
      saved: savedSecrets([["count", "7"]], [["count", 5]]),
      expected: { values: new Map([["count", "7"]]), undeclared: new Set(["count"]) },
    },
    {
      name: "gives hooks alone an undeclared key of a plugin with no options",
      schema: undefined,
      saved: savedSecrets([["count", "7"]]),
      expected: {
        declared: false,
        values: new Map([["count", "7"]]),
        undeclared: new Set(["count"]),
      },
    },
    {
      name: "keeps an undeclared key with no text out of content and refuses nothing",
      schema: {},
      saved: savedSecrets([["count", 7]], [["count", "marked"]]),
      expected: {},
    },
    {
      name: "keeps an undeclared key with a list out of content and refuses nothing",
      schema: {},
      saved: savedSecrets([["count", ["marked"]]]),
      expected: {},
    },
    {
      name: "keeps an undeclared key with a text too long for a variable out of content and refuses nothing",
      schema: {},
      saved: savedSecrets([["count", "漢".repeat(50_000)]]),
      expected: {},
    },
  ] satisfies readonly {
    readonly name: string;
    readonly schema: UserConfigSchema | undefined;
    readonly saved: SavedPluginOptions;
    readonly expected: Partial<ResolvedOptions>;
  }[]) {
    test(`${name} (D-PO4-02, D-PO4-04)`, () => {
      // act
      const resolved = resolveOptions(schema, saved);

      // assert
      assert.deepStrictEqual(resolved, {
        declared: true,
        values: new Map(),
        mcpValues: new Map(),
        unsetRequired: [],
        sensitive: new Set(["count"]),
        ...expected,
      });
    });
  }

  test("names no option as a secret of the file alone when the plugin marks it as sensitive (D-PO4-02)", () => {
    // arrange
    const schema: UserConfigSchema = {
      token: { type: "string", title: "Token", description: "D.", sensitive: true },
    };

    // act
    const resolved = resolveOptions(schema, savedSecrets([["token", "dummy-value-7"]]));

    // assert
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: new Map([["token", "dummy-value-7"]]),
      mcpValues: new Map(),
      unsetRequired: [],
      sensitive: new Set(["token"]),
    } satisfies ResolvedOptions);
  });

  test("keeps a key that no option can have out of content and refuses nothing (D-PO4-02)", () => {
    // act
    const resolved = resolveOptions({}, savedSecrets([["not an identifier", "marked"]]));

    // assert
    assert.deepStrictEqual(resolved, {
      declared: true,
      values: new Map(),
      mcpValues: new Map(),
      unsetRequired: [],
      sensitive: new Set(["not an identifier"]),
    } satisfies ResolvedOptions);
  });

  test("keeps the values and the defaults while the secrets cannot be read (D-PO4-02)", () => {
    // arrange
    const schema: UserConfigSchema = { count: NUMBER, mode: modeOption() };
    const reason = "claude-plugins.secrets.json cannot be read";

    // act
    const resolved = resolveOptions(schema, {
      ...savedValues([
        ["count", 5],
        ["extra", "x"],
      ]),
      secrets: { kind: "unreadable", reason },
    });

    // assert
    const values = new Map([
      ["mode", "fast"],
      ["count", "5"],
      ["extra", "x"],
    ]);
    assert.deepStrictEqual(resolved, {
      declared: true,
      values,
      mcpValues: values,
      unsetRequired: [],
      unread: ["claude-plugins.secrets.json"],
      sensitive: new Set(),
      undeclared: new Set(["extra"]),
    } satisfies ResolvedOptions);
  });

  for (const { label, sensitive, saved } of [
    {
      label: "ab in the secrets file and AB in claude-plugins.json",
      saved: savedSecrets([["ab", "secret"]], [["AB", "plain"]]),
    },
    {
      label: "AB in the secrets file and ab in claude-plugins.json",
      saved: savedSecrets([["AB", "secret"]], [["ab", "plain"]]),
    },
    {
      label: "a sensitive ab before AB in claude-plugins.json",
      sensitive: true,
      saved: savedValues([
        ["ab", "secret"],
        ["AB", "plain"],
      ]),
    },
    {
      label: "AB in the secrets file and a sensitive ab in claude-plugins.json",
      sensitive: true,
      saved: savedSecrets([["AB", "secret"]], [["ab", "older"]]),
    },
  ]) {
    test(`gives the shared variable of two keys the secret with ${label} (D-PO4-04)`, () => {
      // arrange
      const text = { type: "string", title: "Text", description: "D.", default: "d" } as const;
      const schema: UserConfigSchema = {
        ab: { ...text, sensitive: sensitive === true },
        AB: text,
      };

      // act
      const resolved = resolveOptions(schema, saved);

      // assert
      const variables = Array.from(
        resolved.values,
        ([key, value]) => [hookOptionVariableName(key), value] as const,
      );
      assert.deepStrictEqual(Object.fromEntries(variables), {
        CLAUDE_PLUGIN_OPTION_AB: "secret",
      });
    });
  }
});

describe("undeclaredKeysOf", () => {
  test("names the keys that the plugin does not declare, in the given order (D-PO1-07)", () => {
    // arrange
    const text = { type: "string", title: "Text", description: "A text." } as const;
    const options = resolveOptions(
      {
        mode: modeOption(),
        note: text,
        pick: { ...text, options: ["a"] },
        need: { ...text, required: true },
        token: { ...text, required: true, sensitive: true },
      },
      savedValues([
        ["extra", "x"],
        ["pick", "b"],
      ]),
    );

    // act
    const undeclared = undeclaredKeysOf(
      ["missing", "mode", "token", "note", "extra", "pick", "need"],
      options,
    );

    // assert
    assert.deepStrictEqual(undeclared, ["missing", "extra"]);
  });

  const secret = {
    type: "number",
    title: "Pin",
    description: "The pin.",
    sensitive: true,
  } as const;

  for (const { situation, saved } of [
    { situation: "a value in the secrets file", saved: savedSecrets([["pin", "7"]]) },
    { situation: "a value in claude-plugins.json", saved: savedValues([["pin", 7]]) },
    { situation: "a refused value", saved: savedSecrets([["pin", "many"]]) },
    { situation: "no value", saved: savedValues([]) },
  ]) {
    test(`names no sensitive option with ${situation} (D-PO4-03)`, () => {
      // arrange
      const options = resolveOptions({ pin: secret }, saved);

      // act
      const undeclared = undeclaredKeysOf(["pin"], options);

      // assert
      assert.deepStrictEqual(undeclared, []);
    });
  }

  test("names a key of the secrets file that the plugin does not declare (D-PO4-02)", () => {
    // arrange
    const options = resolveOptions({ pin: secret }, savedSecrets([["extra", "dummy-value-7"]]));

    // act
    const undeclared = undeclaredKeysOf(["pin", "extra"], options);

    // assert
    assert.deepStrictEqual(undeclared, ["extra"]);
  });

  test("names no key while the options do not parse (D-PG10-25)", () => {
    // arrange
    const options: ResolvedOptions = { ...resolveOptions({}), unreadable: true };

    // act
    const undeclared = undeclaredKeysOf(["mode"], options);

    // assert
    assert.deepStrictEqual(undeclared, []);
  });
});

describe("refusalsOf", () => {
  test("gives each refused key, the declared options before the others (D-PO1-05)", () => {
    // arrange
    const options = resolveOptions(
      { count: { type: "number", title: "Count", description: "The count." } },
      savedValues([
        ["extra", "漢".repeat(50_000)],
        ["count", "many"],
      ]),
    );

    // act
    const refusals = refusalsOf(options);

    // assert
    assert.deepStrictEqual(
      [...refusals],
      [
        ["count", { cause: "value", reason: "count: It takes a number." }],
        [
          "extra",
          {
            cause: "length",
            reason: "extra is too long for an environment variable (over 128 KB).",
          },
        ],
      ],
    );
  });

  test("gives nothing when no option is refused (D-PO1-05)", () => {
    // arrange
    const options = resolveOptions({ mode: modeOption() });

    // act
    const refusals = refusalsOf(options);

    // assert
    assert.deepStrictEqual(refusals, new Map());
  });
});

describe("hookVariableRefusals", () => {
  const long = "漢".repeat(50_000);
  const text = { type: "string", title: "Text", description: "A text." } as const;

  test("leaves out an undeclared key that shares the variable of a declared option (D-PO1-04)", () => {
    // arrange
    const options = resolveOptions(
      { MODE: text, NEED: { ...text, required: true }, count: { ...text, type: "number" } },
      savedValues([
        ["MODE", "good"],
        ["mode", long],
        ["need", long],
        ["extra", long],
        ["count", "many"],
      ]),
    );

    // act
    const refused = hookVariableRefusals(options);

    // assert
    assert.deepStrictEqual(refused, ["count", "extra"]);
  });

  test("leaves out an undeclared key that shares the variable of a declared option with a secret (D-PO4-04)", () => {
    // arrange
    const options = resolveOptions(
      { token: { ...text, sensitive: true } },
      savedSecrets([["token", "dummy-value-7"]], [["TOKEN", long]]),
    );

    // act
    const refused = hookVariableRefusals(options);

    // assert
    assert.deepStrictEqual(refused, []);
  });

  test("names an undeclared key that shares the variable of another undeclared key (D-PO1-04)", () => {
    // arrange
    const options = resolveOptions(
      { note: text },
      savedValues([
        ["MODE", "good"],
        ["mode", long],
      ]),
    );

    // act
    const refused = hookVariableRefusals(options);

    // assert
    assert.deepStrictEqual(refused, ["mode"]);
  });

  test("names no key when no option is refused (D-PO1-04)", () => {
    // arrange
    const options = resolveOptions({ mode: modeOption() });

    // act
    const refused = hookVariableRefusals(options);

    // assert
    assert.deepStrictEqual(refused, []);
  });
});

describe("unsetHookVariables", () => {
  const required = {
    type: "string",
    title: "Text",
    description: "A text.",
    required: true,
  } as const;

  for (const { name, schema, saved, keys } of [
    {
      name: "a required key with no value, and not an optional one",
      schema: { token: required, note: { ...required, required: false } },
      saved: [],
      keys: ["token"],
    },
    { name: "no key with a saved empty text", schema: { token: required }, saved: [["token", ""]] },
    {
      name: "no key whose variable another declared key fills",
      schema: { Token: required, token: { ...required, default: "" } },
      saved: [],
    },
    {
      name: "no key whose variable a saved key that is not declared fills",
      schema: { token: required },
      saved: [["TOKEN", "x"]],
    },
    {
      name: "both of two unset keys with one variable",
      schema: { Token: required, token: required },
      saved: [],
      keys: ["Token", "token"],
    },
  ] satisfies readonly {
    name: string;
    schema: UserConfigSchema;
    saved: ReadonlyArray<readonly [string, unknown]>;
    keys?: readonly string[];
  }[]) {
    test(`names ${name} (D-PO3-04)`, () => {
      // arrange
      const options = resolveOptions(schema, savedValues(saved));

      // act
      const unset = unsetHookVariables(options);

      // assert
      assert.deepStrictEqual(unset, keys ?? []);
    });
  }
});

describe("unsetOptionError", () => {
  const text = { type: "string", title: "Text", description: "A text." } as const;

  for (const { name, key, remedy } of [
    {
      name: "the command for a required option",
      key: "url",
      remedy:
        "Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      name: "the command for an optional option",
      key: "note",
      remedy:
        "Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      name: "the command for a sensitive option",
      key: "token",
      remedy:
        "Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.",
    },
    {
      name: "the way by hand for a key that the plugin does not declare",
      key: "Url",
      remedy:
        "/claude:plugin configure cannot save Url, because the plugin does not declare it. You can " +
        'write or correct the value by hand in the entry of demo@fixtures in "pluginConfigs" in ' +
        "the user's claude-plugins.json, and then run /reload.",
    },
    {
      name: "the secrets file for a key that the plugin does not declare and that stands there",
      key: "extra",
      remedy:
        "/claude:plugin configure cannot save extra, because the plugin does not declare it. You can " +
        'write or correct the value by hand in the entry of demo@fixtures in "pluginSecrets" in ' +
        "the user's claude-plugins.secrets.json, and then run /reload.",
    },
    {
      name: "no way out for a name that no option can have",
      key: "a-b",
      remedy: "The plugin does not declare a-b, and no saved option can have this name.",
    },
  ]) {
    test(`gives ${name} (D-PO3-04)`, () => {
      // arrange
      const options = resolveOptions(
        {
          url: { ...text, required: true },
          note: text,
          token: { ...text, required: true, sensitive: true },
        },
        savedSecrets([["extra", ["dummy-value-7"]]]),
      );

      // act
      const error = unsetOptionError("demo@fixtures", key, options);

      // assert
      assert.deepStrictEqual(
        { name: error.name, key: error.key, message: error.message },
        {
          name: "UnsetPluginOptionError",
          key,
          message: `Plugin option "${key}" isn't set. ${remedy}`,
        },
      );
    });
  }

  test("says to correct the secrets file before the command while it cannot be read (D-PO4-02)", () => {
    // arrange
    const options = resolveOptions(
      { url: { ...text, required: true } },
      {
        ...savedValues([]),
        secrets: { kind: "unreadable", reason: "claude-plugins.secrets.json cannot be read" },
      },
    );

    // act
    const error = unsetOptionError("demo@fixtures", "url", options);

    // assert
    assert.strictEqual(
      error.message,
      "Plugin option \"url\" isn't set. Correct the user's claude-plugins.secrets.json first, " +
        "because its values cannot be read. Run /claude:plugin configure demo@fixtures KEY=VALUE " +
        "to save a new value, and then run /reload.",
    );
  });
});

describe("withoutLongMcpValues", () => {
  test("keeps an undeclared key whose written text is too long apart from the declared options (D-PO1-05)", () => {
    // arrange
    const options = resolveOptions(
      { mode: modeOption() },
      savedValues([
        ["other", "漢".repeat(50_000)],
        ["extra", "x"],
      ]),
    );
    const longRefusal = (key: string) =>
      [
        key,
        {
          cause: "length",
          reason: `${key} is too long for an environment variable (over 128 KB).`,
        },
      ] as const;

    // act
    const kept = withoutLongMcpValues(options, (value) =>
      value === "x" ? "x".repeat(200_000) : value,
    );

    // assert
    assert.deepStrictEqual(kept, {
      ...options,
      mcpValues: new Map([["mode", "fast"]]),
      refusedUndeclared: new Map([longRefusal("other"), longRefusal("extra")]),
    });
  });

  test("gives back the options when every written value fits its process variable (D-PO1-05)", () => {
    // arrange
    const options = resolveOptions(undefined);

    // act
    const kept = withoutLongMcpValues(options, () => "x".repeat(200_000));

    // assert
    assert.strictEqual(kept, options);
  });

  test("refuses an MCP value whose written text is too long when no option was refused before (D-PO1-05)", () => {
    // arrange
    const options = resolveOptions({ mode: modeOption() });

    // act
    const kept = withoutLongMcpValues(options, () => "x".repeat(200_000));

    // assert
    assert.deepStrictEqual(kept, {
      ...options,
      mcpValues: new Map(),
      refused: new Map([
        [
          "mode",
          {
            cause: "length",
            reason: "mode is too long for an environment variable (over 128 KB).",
          },
        ],
      ]),
    });
  });

  test("refuses each MCP value whose written text is too long, beside the options refused before (D-PO1-05)", () => {
    // arrange
    const options = resolveOptions(
      {
        count: { type: "number", title: "Count", description: "The count." },
        note: { type: "string", title: "Note", description: "The note.", default: "long" },
        mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
      },
      savedValues([["count", "many"]]),
    );

    // act
    const kept = withoutLongMcpValues(options, (value) =>
      value === "long" ? "x".repeat(131_026) : "x".repeat(131_025),
    );

    // assert
    assert.deepStrictEqual(kept, {
      ...options,
      mcpValues: new Map([["mode", "fast"]]),
      refused: new Map([
        ["count", { cause: "value", reason: "count: It takes a number." }],
        [
          "note",
          {
            cause: "length",
            reason: "note is too long for an environment variable (over 128 KB).",
          },
        ],
      ]),
    });
  });
});

describe("declaredOptions", () => {
  test("gives back the options of a plugin that declares userConfig (D-PG10-21)", () => {
    // arrange
    const options = resolveOptions({ mode: modeOption() });

    // act
    const passed = declaredOptions(options);

    // assert
    assert.strictEqual(passed, options);
  });

  test("gives back the options of an empty declared userConfig (D-PG10-21)", () => {
    // arrange
    const options = resolveOptions({});

    // act
    const passed = declaredOptions(options);

    // assert
    assert.strictEqual(passed, options);
  });

  test("gives no options for a plugin that declares no userConfig (D-PG10-21)", () => {
    // arrange
    const options = resolveOptions(undefined);

    // act
    const passed = declaredOptions(options);

    // assert
    assert.strictEqual(passed, undefined);
  });
});

describe("replaceUserConfigReferences", () => {
  test("calls the replacer once for each reference, in order", () => {
    // arrange
    const calls: [string, string][] = [];
    const replace = (key: string, matched: string): string => {
      calls.push([key, matched]);
      return key.toUpperCase();
    };

    // act
    const replaced = replaceUserConfigReferences("a ${user_config.x} b ${user_config.y}", replace);

    // assert
    assert.strictEqual(replaced, "a X b Y");
    assert.deepStrictEqual(calls, [
      ["x", "${user_config.x}"],
      ["y", "${user_config.y}"],
    ]);
  });

  test("does not scan a spliced value again", () => {
    // arrange
    const calls: string[] = [];
    const replace = (key: string): string => {
      calls.push(key);
      return "${user_config.z}";
    };

    // act
    const replaced = replaceUserConfigReferences("${user_config.x}", replace);

    // assert
    assert.strictEqual(replaced, "${user_config.z}");
    assert.deepStrictEqual(calls, ["x"]);
  });

  test("passes a key that is not an identifier to the replacer", () => {
    // arrange
    const calls: string[] = [];
    const replace = (key: string): string => {
      calls.push(key);
      return "v";
    };

    // act
    const replaced = replaceUserConfigReferences("-${user_config.a-b}-", replace);

    // assert
    assert.strictEqual(replaced, "-v-");
    assert.deepStrictEqual(calls, ["a-b"]);
  });

  test("leaves a reference with an empty key as text", () => {
    // arrange
    const calls: string[] = [];
    const replace = (key: string): string => {
      calls.push(key);
      return "v";
    };

    // act
    const replaced = replaceUserConfigReferences("${user_config.}", replace);

    // assert
    assert.strictEqual(replaced, "${user_config.}");
    assert.deepStrictEqual(calls, []);
  });
});

describe("HOOK_VARIABLE_PREFIX", () => {
  test("is the start of Claude Code's option variables", () => {
    // arrange
    const expectedPrefix = "CLAUDE_PLUGIN_OPTION_";

    // act
    const prefix = HOOK_VARIABLE_PREFIX;

    // assert
    assert.strictEqual(prefix, expectedPrefix);
  });
});

describe("hookOptionVariableName", () => {
  for (const { key, name } of [
    { key: "mode", name: "CLAUDE_PLUGIN_OPTION_MODE" },
    { key: "MODE", name: "CLAUDE_PLUGIN_OPTION_MODE" },
    { key: "my_key2", name: "CLAUDE_PLUGIN_OPTION_MY_KEY2" },
    { key: "a-b.c", name: "CLAUDE_PLUGIN_OPTION_A_B_C" },
  ]) {
    test(`names the hook variable of ${key} ${name}`, () => {
      // arrange
      const optionKey = key;

      // act
      const variable = hookOptionVariableName(optionKey);

      // assert
      assert.strictEqual(variable, name);
    });
  }
});

describe("OWNED_VARIABLE_PREFIX", () => {
  test("uses the exact prefix of every owned option variable (D-PG10-23)", () => {
    // arrange
    const expectedPrefix = "PI_CLAUDE_MARKETPLACE_OPTION_";

    // act
    const prefix = OWNED_VARIABLE_PREFIX;

    // assert
    assert.strictEqual(prefix, expectedPrefix);
  });
});

describe("ownedOptions", () => {
  const owner = { id: "demo@mp", key: "demo@/marketplaces/mp", marketplace: "mp" };

  test("D-PO5-02 / D-PO-06: adds the key of the saved entry to the options", () => {
    // arrange
    const options = resolveOptions({});

    // act
    const owned = ownedOptions(options, owner);

    // assert
    assert.deepStrictEqual(owned, { ...options, savedKey: "demo@/marketplaces/mp" });
  });

  test("D-PG10-21: gives nothing for a plugin that declares no options", () => {
    // act
    const owned = ownedOptions(undefined, owner);

    // assert
    assert.strictEqual(owned, undefined);
  });
});

describe("ownedOptionVariableName", () => {
  function address(): OwnedOptionAddress {
    return { scope: "user", marketplace: "mp", plugin: "plug", key: "mode" };
  }

  test("names the variable from the SHA-256 of scope, marketplace, plugin, and key joined by NUL (D-PG10-23)", () => {
    // arrange
    const hex = createHash("sha256").update("user\0mp\0plug\0mode").digest("hex").slice(0, 16);

    // act
    const variable = ownedOptionVariableName(address());

    // assert
    assert.strictEqual(variable, `PI_CLAUDE_MARKETPLACE_OPTION_${hex}`);
    assert.match(variable, /^PI_CLAUDE_MARKETPLACE_OPTION_[0-9a-f]{16}$/);
  });

  test("gives equal names for equal inputs (D-PG10-23)", () => {
    // arrange
    const first = address();
    const second = address();

    // act
    const firstName = ownedOptionVariableName(first);
    const secondName = ownedOptionVariableName(second);

    // assert
    assert.strictEqual(firstName, secondName);
  });

  for (const { label, changed, joined } of [
    { label: "scope", changed: { scope: "project" }, joined: "project\0mp\0plug\0mode" },
    { label: "marketplace", changed: { marketplace: "other" }, joined: "user\0other\0plug\0mode" },
    { label: "plugin", changed: { plugin: "other" }, joined: "user\0mp\0other\0mode" },
    { label: "key letter case", changed: { key: "MODE" }, joined: "user\0mp\0plug\0MODE" },
  ] satisfies { label: string; changed: Partial<OwnedOptionAddress>; joined: string }[]) {
    test(`gives a different name when the ${label} differs (D-PG10-23)`, () => {
      // arrange
      const other = { ...address(), ...changed };
      const hex = createHash("sha256").update(joined).digest("hex").slice(0, 16);
      const baseHex = createHash("sha256")
        .update("user\0mp\0plug\0mode")
        .digest("hex")
        .slice(0, 16);

      // act
      const otherName = ownedOptionVariableName(other);

      // assert
      assert.strictEqual(otherName, `PI_CLAUDE_MARKETPLACE_OPTION_${hex}`);
      assert.notStrictEqual(hex, baseHex);
    });
  }
});
