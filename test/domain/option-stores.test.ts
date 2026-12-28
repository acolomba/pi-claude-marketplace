import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  changedStore,
  isJsonObject,
  jsonObjectIn,
  savedOptionsIn,
  savedSecretIn,
  secretTextsIn,
  secretsOf,
  type EntryChange,
  type SecretsFile,
} from "../../extensions/pi-claude-marketplace/domain/option-stores.ts";

import type {
  OptionOwner,
  SavedPluginOptions,
  SavedSecrets,
} from "../../extensions/pi-claude-marketplace/domain/option-values.ts";

const SECRET = "dummy-value-7";

/** The plugin `demo` of the marketplace `fixtures`, which stands in a folder. */
const DEMO: OptionOwner = {
  id: "demo@fixtures",
  key: "demo@/marketplaces/fixtures",
  marketplace: "fixtures",
};

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

/** The two files, and the member of each one that holds an entry for each plugin. */
const STORES = [
  { file: "claude-plugins.json", member: "pluginConfigs" },
  { file: "claude-plugins.secrets.json", member: "pluginSecrets" },
] as const;

/** What stands under the member of all plugins, and holds nothing for the plugin of `DEMO`. */
const NOTHING_FOR_DEMO: readonly { readonly label: string; readonly plugins: unknown }[] = [
  { label: "no entry", plugins: {} },
  {
    label: "an entry of another plugin",
    plugins: { "other@/marketplaces/fixtures": { options: { token: SECRET } } },
  },
  {
    label: "an entry with only a marketplace",
    plugins: { [DEMO.key]: { marketplace: "fixtures" } },
  },
  { label: "an entry with the values directly in it", plugins: { [DEMO.key]: { token: SECRET } } },
  {
    label: "an entry under the name of the marketplace",
    plugins: {
      "demo@fixtures": { marketplace: "fixtures", options: { token: SECRET }, token: SECRET },
    },
  },
  {
    label: "an entry of a marketplace with the same name from another source",
    plugins: {
      "demo@/other/fixtures": { marketplace: "fixtures", options: { token: SECRET } },
    },
  },
];

/** What stands under the member of all plugins, and holds a token for the plugin of `DEMO`. */
const TOKEN_FOR_DEMO: readonly { readonly label: string; readonly plugins: unknown }[] = [
  { label: "an entry with only options", plugins: { [DEMO.key]: { options: { token: SECRET } } } },
  {
    label: "an entry with another marketplace name",
    plugins: { [DEMO.key]: { marketplace: "renamed", options: { token: SECRET } } },
  },
  {
    label: "an entry whose marketplace is no text",
    plugins: { [DEMO.key]: { marketplace: ["marked"], options: { token: SECRET } } },
  },
];

/** The levels that are no object, each with the reason in the file `file`. */
function wrongLevels(
  file: string,
  member: string,
): readonly { readonly label: string; readonly plugins: unknown; readonly reason: string }[] {
  const memberReason = `"${member}" in ${file} is not an object`;
  const entryReason = `the entry of demo@fixtures in "${member}" in ${file} is not an object`;
  const optionsReason = `"options" of demo@fixtures in ${file} is not an object`;
  return [
    { label: `a ${member} that is a text`, plugins: SECRET, reason: memberReason },
    { label: `a ${member} that is a list`, plugins: [SECRET], reason: memberReason },
    { label: `a ${member} that is null`, plugins: null, reason: memberReason },
    { label: "an entry that is a text", plugins: { [DEMO.key]: SECRET }, reason: entryReason },
    { label: "an entry that is a list", plugins: { [DEMO.key]: [SECRET] }, reason: entryReason },
    { label: "an entry that is null", plugins: { [DEMO.key]: null }, reason: entryReason },
    {
      label: "options that are a text",
      plugins: { [DEMO.key]: { options: SECRET } },
      reason: optionsReason,
    },
    {
      label: "options that are a list",
      plugins: { [DEMO.key]: { options: [SECRET] } },
      reason: optionsReason,
    },
    {
      label: "options that are null",
      plugins: { [DEMO.key]: { options: null } },
      reason: optionsReason,
    },
  ];
}

describe("isJsonObject", () => {
  for (const { label, parsed, isObject } of [
    { label: "an object", parsed: { a: 1 }, isObject: true },
    { label: "a list", parsed: [1], isObject: false },
    { label: "null", parsed: null, isObject: false },
    { label: "a text", parsed: "text", isObject: false },
  ]) {
    test(`answers ${String(isObject)} for ${label} (D-PO4-02)`, () => {
      // act
      const answer = isJsonObject(parsed);

      // assert
      assert.strictEqual(answer, isObject);
    });
  }
});

describe("jsonObjectIn", () => {
  for (const { label, text, object } of [
    { label: "the object of a JSON text", text: '{ "a": [1] }', object: { a: [1] } },
    { label: "nothing for a list", text: "[1]", object: undefined },
    { label: "nothing for null", text: "null", object: undefined },
    { label: "nothing for a JSON text that is no object", text: '"a"', object: undefined },
    {
      label: "nothing for a text that is no JSON",
      text: `{ "token": ${SECRET} }`,
      object: undefined,
    },
    { label: "nothing for an empty text", text: "", object: undefined },
  ]) {
    test(`gives ${label} and never throws (D-PO4-05)`, () => {
      // act
      const found = jsonObjectIn(text);

      // assert
      assert.deepStrictEqual(found, object);
    });
  }
});

describe("savedOptionsIn", () => {
  for (const { label, config } of [
    { label: "a config with no pluginConfigs", config: {} },
    ...NOTHING_FOR_DEMO.map(({ label, plugins }) => ({
      label,
      config: { pluginConfigs: plugins },
    })),
  ]) {
    test(`gives nothing saved for ${label} (D-PO1-01, D-PO-06)`, () => {
      // act
      const saved = savedOptionsIn(config).of(DEMO);

      // assert
      assert.deepStrictEqual(saved, NOTHING_SAVED);
    });
  }

  for (const { label, plugins } of TOKEN_FOR_DEMO) {
    test(`gives the values of ${label} (D-PO-06)`, () => {
      // act
      const saved = savedOptionsIn({ pluginConfigs: plugins }).of(DEMO);

      // assert
      assert.deepStrictEqual(saved, { kind: "values", values: new Map([["token", SECRET]]) });
    });
  }

  for (const { label, plugins, reason } of wrongLevels("claude-plugins.json", "pluginConfigs")) {
    test(`refuses ${label}, and repeats no value (D-PO1-01, D-PO1-09)`, () => {
      // act
      const saved = savedOptionsIn({ pluginConfigs: plugins }).of(DEMO);

      // assert
      assert.deepStrictEqual(saved, { kind: "unreadable", reason });
    });
  }
});

describe("secretsOf", () => {
  const unreadable = {
    kind: "unreadable",
    reason: "claude-plugins.secrets.json cannot be read",
  } satisfies SecretsFile;

  test("gives nothing for a missing file (D-PO4-01)", () => {
    // act
    const secrets = secretsOf({ kind: "absent" }, DEMO);

    // assert
    assert.strictEqual(secrets, undefined);
  });

  test("gives the reason of a file that cannot be read (D-PO4-01)", () => {
    // act
    const secrets = secretsOf(unreadable, DEMO);

    // assert
    assert.deepStrictEqual(secrets, unreadable);
  });

  for (const { label, content } of [
    { label: "a file with no pluginSecrets", content: {} },
    ...NOTHING_FOR_DEMO.map(({ label, plugins }) => ({
      label,
      content: { pluginSecrets: plugins },
    })),
  ]) {
    test(`gives nothing for ${label} (OPTST-06, D-PO-06)`, () => {
      // act
      const secrets = secretsOf({ kind: "read", content }, DEMO);

      // assert
      assert.strictEqual(secrets, undefined);
    });
  }

  test("gives nothing for a key that every object inherits (D-PO4-02)", () => {
    // arrange
    const content = { pluginSecrets: {} };

    // act
    const secrets = secretsOf({ kind: "read", content }, { ...DEMO, key: "constructor" });

    // assert
    assert.strictEqual(secrets, undefined);
  });

  for (const { label, plugins } of TOKEN_FOR_DEMO) {
    test(`gives the secrets of ${label} (D-PO-06)`, () => {
      // act
      const secrets = secretsOf({ kind: "read", content: { pluginSecrets: plugins } }, DEMO);

      // assert
      assert.deepStrictEqual(secrets, { kind: "values", values: new Map([["token", SECRET]]) });
    });
  }

  test("gives each key as the file holds it, a key such as __proto__ included (D-PO4-02)", () => {
    // arrange
    const options = JSON.parse(`{"token":"${SECRET}","__proto__":7}`) as unknown;
    const content = { pluginSecrets: { [DEMO.key]: { options } } };
    const expectedSecrets: SavedSecrets = {
      kind: "values",
      values: new Map<string, unknown>([
        ["token", SECRET],
        ["__proto__", 7],
      ]),
    };

    // act
    const secrets = secretsOf({ kind: "read", content }, DEMO);

    // assert
    assert.deepStrictEqual(secrets, expectedSecrets);
  });

  for (const { label, plugins, reason } of wrongLevels(
    "claude-plugins.secrets.json",
    "pluginSecrets",
  )) {
    test(`refuses ${label}, and repeats no text (D-PO4-02, D-PO4-05)`, () => {
      // act
      const secrets = secretsOf({ kind: "read", content: { pluginSecrets: plugins } }, DEMO);

      // assert
      assert.deepStrictEqual(secrets, { kind: "unreadable", reason });
    });
  }
});

/** One save: the entry under the member of all plugins before it and after it, as JSON texts. */
interface SavedChange extends EntryChange<unknown> {
  readonly label: string;
  readonly before: string;
  readonly after: string;
}

const CHANGES: readonly SavedChange[] = [
  {
    label: "puts the marketplace first in a new entry",
    before: "{}",
    set: new Map<string, unknown>([
      ["token", SECRET],
      ["count", 3],
    ]),
    remove: [],
    after: `{"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"token":"${SECRET}","count":3}}}`,
  },
  {
    label: "puts the marketplace last in an entry that has none",
    before: '{"demo@/marketplaces/fixtures":{"options":{"mode":"fast"}}}',
    set: new Map([["mode", "slow"]]),
    remove: [],
    after: '{"demo@/marketplaces/fixtures":{"options":{"mode":"slow"},"marketplace":"fixtures"}}',
  },
  {
    label: "corrects the marketplace in its place",
    before: '{"demo@/marketplaces/fixtures":{"marketplace":"older","options":{"mode":"fast"}}}',
    set: new Map([["mode", "slow"]]),
    remove: [],
    after: '{"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"mode":"slow"}}}',
  },
  {
    label: "keeps the place of a key, takes another one out, and adds a new one last",
    before:
      '{"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"size":3,"mode":"fast","old":"x","note":null}}}',
    set: new Map([
      ["token", SECRET],
      ["mode", "slow"],
    ]),
    remove: ["old"],
    after: `{"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"size":3,"mode":"slow","note":null,"token":"${SECRET}"}}}`,
  },
  {
    label: "keeps another member of an entry, and takes its marketplace out with the last option",
    before:
      '{"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"mode":"fast"},"future":[1]}}',
    set: new Map(),
    remove: ["mode"],
    after: '{"demo@/marketplaces/fixtures":{"future":[1]}}',
  },
  {
    label: "takes an entry out with its last option, and keeps the entries of other plugins",
    before:
      '{"other@/marketplaces/fixtures":{"options":{}},"demo@/marketplaces/fixtures":{"options":{"mode":"fast"}},"lib@/marketplaces/fixtures":7}',
    set: new Map(),
    remove: ["mode", "absent"],
    after: '{"other@/marketplaces/fixtures":{"options":{}},"lib@/marketplaces/fixtures":7}',
  },
  {
    label: "leaves the entries under the marketplace name and of another source alone",
    before: `{"demo@fixtures":{"token":"${SECRET}"},"demo@/other/fixtures":{"marketplace":"fixtures","options":{"mode":"fast"}}}`,
    set: new Map([["mode", "slow"]]),
    remove: ["token"],
    after: `{"demo@fixtures":{"token":"${SECRET}"},"demo@/other/fixtures":{"marketplace":"fixtures","options":{"mode":"fast"}},"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"mode":"slow"}}}`,
  },
  {
    label: "saves the names __proto__ and constructor as keys of their own",
    before: "{}",
    set: new Map([
      ["__proto__", "slow"],
      ["constructor", "fast"],
    ]),
    remove: [],
    after:
      '{"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"__proto__":"slow","constructor":"fast"}}}',
  },
];

describe("changedStore", () => {
  for (const { file, member } of STORES) {
    for (const { label, before, set, remove, after } of CHANGES) {
      test(`${label}, in ${file} (D-PO4-02, D-PO5-07)`, () => {
        // arrange
        const text = `{"note":1,"${member}":${before},"future":[null]}`;
        const content = JSON.parse(text) as Record<string, unknown>;

        // act
        const changed = changedStore(content, file, DEMO, { set, remove });
        const again = changedStore(changed, file, DEMO, { set, remove });

        // assert
        const expectedText = `{"note":1,"${member}":${after},"future":[null]}`;
        assert.strictEqual(JSON.stringify(changed), expectedText);
        assert.strictEqual(JSON.stringify(again), expectedText);
        assert.strictEqual(JSON.stringify(content), text);
      });
    }

    test(`adds ${member} last to a content of ${file} that has none (D-PO4-01)`, () => {
      // arrange
      const change = { set: new Map([["token", SECRET]]), remove: [] };

      // act
      const changed = changedStore({ note: 1 }, file, DEMO, change);

      // assert
      assert.strictEqual(
        JSON.stringify(changed),
        `{"note":1,"${member}":{"demo@/marketplaces/fixtures":{"marketplace":"fixtures","options":{"token":"${SECRET}"}}}}`,
      );
    });

    test(`takes ${member} out of ${file} with its last entry (D-PO4-02)`, () => {
      // arrange
      const content = { note: 1, [member]: { [DEMO.key]: { options: { token: SECRET } } } };

      // act
      const changed = changedStore(content, file, DEMO, { set: new Map(), remove: ["token"] });

      // assert
      assert.deepStrictEqual(changed, { note: 1 });
    });

    for (const { label, plugins, reason } of wrongLevels(file, member)) {
      test(`refuses ${label} in ${file}, and repeats no value (D-PO1-09, D-PO4-05)`, () => {
        // arrange
        const change = { set: new Map([["mode", "slow"]]), remove: ["token"] };

        // act & assert
        assert.throws(
          () => changedStore({ [member]: plugins }, file, DEMO, change),
          new TypeError(reason),
        );
      });
    }
  }
});

describe("secretTextsIn", () => {
  for (const { title, secretsFile, expected } of [
    { title: "none for an absent file", secretsFile: { kind: "absent" }, expected: [] },
    {
      title: "nothing for a file that cannot be read",
      secretsFile: { kind: "unreadable", reason: "broken" },
      expected: undefined,
    },
    {
      title: "none for a file without the member of the secrets",
      secretsFile: { kind: "read", content: { other: SECRET } },
      expected: [],
    },
    {
      title: "each text under options of each plugin, and no other text or value",
      secretsFile: {
        kind: "read",
        content: {
          pluginSecrets: {
            [DEMO.key]: { marketplace: "fixtures", options: { token: SECRET, port: 7 } },
            "other@/marketplaces/fixtures": { options: { key: "dummy-value-8" } },
            "third@/marketplaces/fixtures": { token: "beside the options" },
          },
        },
      },
      expected: [SECRET, "dummy-value-8"],
    },
    {
      title: "nothing when the member of the secrets is no object",
      secretsFile: { kind: "read", content: { pluginSecrets: [SECRET] } },
      expected: undefined,
    },
    {
      title: "nothing when the entry of one plugin is no object",
      secretsFile: {
        kind: "read",
        content: { pluginSecrets: { [DEMO.key]: { options: { token: SECRET } }, other: SECRET } },
      },
      expected: undefined,
    },
    {
      title: "nothing when the options of one plugin are no object",
      secretsFile: { kind: "read", content: { pluginSecrets: { [DEMO.key]: { options: null } } } },
      expected: undefined,
    },
  ] satisfies readonly {
    readonly title: string;
    readonly secretsFile: SecretsFile;
    readonly expected: readonly string[] | undefined;
  }[]) {
    test(`D-PO5-06: gives ${title}`, () => {
      // act
      const texts = secretTextsIn(secretsFile);

      // assert
      assert.deepStrictEqual(texts, expected);
    });
  }
});

describe("savedSecretIn", () => {
  const inSecrets = (key: string, value: unknown, owner: string = DEMO.key): string =>
    `{ "pluginSecrets": { ${JSON.stringify(owner)}: { "options": { ${JSON.stringify(key)}: ${JSON.stringify(value)} } } } }`;
  const inConfig = (key: string, value: unknown): string =>
    `{ "pluginConfigs": { ${JSON.stringify(DEMO.key)}: { "options": { ${JSON.stringify(key)}: ${JSON.stringify(value)} } } } }`;
  const rows: readonly {
    readonly label: string;
    readonly key?: string;
    readonly secrets?: string;
    readonly config?: string;
    readonly text: string | undefined;
  }[] = [
    { label: "the value of the secrets file", secrets: inSecrets("token", SECRET), text: SECRET },
    {
      label: "nothing for the same plugin from another source",
      secrets: inSecrets("token", SECRET, "demo@/another/source"),
      text: undefined,
    },
    {
      label: "nothing for an entry under the marketplace name",
      secrets: inSecrets("token", SECRET, DEMO.id),
      text: undefined,
    },
    {
      label: "the value of the secrets file when both files hold one",
      secrets: inSecrets("token", SECRET),
      config: inConfig("token", "of-the-config"),
      text: SECRET,
    },
    {
      label: "the value of the config when only that file holds one",
      secrets: inSecrets("other", SECRET),
      config: inConfig("token", "of-the-config"),
      text: "of-the-config",
    },
    { label: "a number of the config as text", config: inConfig("token", 42), text: "42" },
    {
      label: "the value of the config while the secrets file is no JSON",
      secrets: `{ "token": ${SECRET} }`,
      config: inConfig("token", "of-the-config"),
      text: "of-the-config",
    },
    {
      label: "nothing for a value of the secrets file that is no text",
      secrets: inSecrets("token", 42),
      config: inConfig("token", "of-the-config"),
      text: undefined,
    },
    {
      label: "nothing for a value of the secrets file with a line end",
      secrets: inSecrets("token", `${SECRET}\n`),
      config: inConfig("token", "of-the-config"),
      text: undefined,
    },
    {
      label: "nothing for a key that every object inherits",
      key: "constructor",
      secrets: inSecrets("token", SECRET),
      text: undefined,
    },
    {
      label: "the value of a key such as __proto__",
      key: "__proto__",
      secrets: inSecrets("__proto__", SECRET),
      text: SECRET,
    },
    { label: "nothing without either file", text: undefined },
  ];
  for (const { label, key = "token", secrets, config, text } of rows) {
    test(`gives ${label} (D-PO5-02, D-PO4-02, D-PO-06)`, () => {
      // act
      const found = savedSecretIn({ secrets, config }, DEMO.key, key);

      // assert
      assert.strictEqual(found, text);
    });
  }
});
