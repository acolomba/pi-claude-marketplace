import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  isJsonObject,
  savedOptionsIn,
  secretsOf,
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

const CONFIGS_NOT_AN_OBJECT: SavedPluginOptions = {
  kind: "unreadable",
  reason: '"pluginConfigs" in claude-plugins.json is not an object',
};

const DEMO_ENTRY_NOT_AN_OBJECT: SavedPluginOptions = {
  kind: "unreadable",
  reason: 'the entry of demo@fixtures in "pluginConfigs" in claude-plugins.json is not an object',
};

const DEMO_OPTIONS_NOT_AN_OBJECT: SavedPluginOptions = {
  kind: "unreadable",
  reason: '"options" of demo@fixtures in claude-plugins.json is not an object',
};

const UNREADABLE_FILE = {
  kind: "unreadable",
  reason: "claude-plugins.secrets.json cannot be read",
} satisfies SecretsFile;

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

describe("savedOptionsIn", () => {
  for (const { label, config, expected } of [
    {
      label: "nothing saved for a config with no pluginConfigs",
      config: {},
      expected: NOTHING_SAVED,
    },
    {
      label: "nothing saved for a pluginConfigs without the entry",
      config: { pluginConfigs: { "other@/marketplaces/fixtures": { options: { mode: "slow" } } } },
      expected: NOTHING_SAVED,
    },
    {
      label: "nothing saved for an entry with no options",
      config: { pluginConfigs: { "demo@/marketplaces/fixtures": { mcpServers: {} } } },
      expected: NOTHING_SAVED,
    },
    {
      label: "the saved values",
      config: { pluginConfigs: { "demo@/marketplaces/fixtures": { options: { mode: "slow" } } } },
      expected: { kind: "values", values: new Map([["mode", "slow"]]) },
    },
    {
      label: "the refusal of the whole store",
      config: { pluginConfigs: ["marked"] },
      expected: CONFIGS_NOT_AN_OBJECT,
    },
    {
      label: "the refusal of one entry",
      config: { pluginConfigs: { "demo@/marketplaces/fixtures": "marked" } },
      expected: DEMO_ENTRY_NOT_AN_OBJECT,
    },
    {
      label: "the refusal of the options of one entry",
      config: { pluginConfigs: { "demo@/marketplaces/fixtures": { options: null } } },
      expected: DEMO_OPTIONS_NOT_AN_OBJECT,
    },
  ] satisfies readonly {
    label: string;
    config: Readonly<Record<string, unknown>>;
    expected: SavedPluginOptions;
  }[]) {
    test(`gives ${label} from a loaded config (D-PO1-01)`, () => {
      // act
      const saved = savedOptionsIn(config).of(DEMO);

      // assert
      assert.deepStrictEqual(saved, expected);
    });
  }

  for (const { label, marketplace } of [
    { label: "the name of another marketplace", marketplace: "renamed" },
    { label: "no text", marketplace: ["marked"] },
  ]) {
    test(`gives the values of an entry whose member marketplace holds ${label} (D-PO-06)`, () => {
      // arrange
      const config = { pluginConfigs: { [DEMO.key]: { marketplace, options: { mode: "slow" } } } };

      // act
      const saved = savedOptionsIn(config).of(DEMO);

      // assert
      assert.deepStrictEqual(saved, { kind: "values", values: new Map([["mode", "slow"]]) });
    });
  }
});

function fileWith(content: Readonly<Record<string, unknown>>): SecretsFile {
  return { kind: "read", content };
}

const MEMBER_NOT_AN_OBJECT: SavedSecrets = {
  kind: "unreadable",
  reason: '"pluginSecrets" in claude-plugins.secrets.json is not an object',
};

const ENTRY_NOT_AN_OBJECT: SavedSecrets = {
  kind: "unreadable",
  reason:
    'the entry "demo@fixtures" of "pluginSecrets" in claude-plugins.secrets.json is not an object',
};

describe("secretsOf", () => {
  for (const { label, file, pluginId, secrets } of [
    { label: "nothing for a missing file", file: { kind: "absent" }, secrets: undefined },
    {
      label: "the reason of a file that cannot be read",
      file: UNREADABLE_FILE,
      secrets: UNREADABLE_FILE,
    },
    { label: "nothing for a missing pluginSecrets", file: fileWith({}), secrets: undefined },
    {
      label: "a refusal of a pluginSecrets that is a text",
      file: fileWith({ pluginSecrets: SECRET }),
      secrets: MEMBER_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of a pluginSecrets that is a list",
      file: fileWith({ pluginSecrets: [SECRET] }),
      secrets: MEMBER_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of a pluginSecrets that is null",
      file: fileWith({ pluginSecrets: null }),
      secrets: MEMBER_NOT_AN_OBJECT,
    },
    {
      label: "nothing for a missing entry",
      file: fileWith({ pluginSecrets: { "other@fixtures": { token: SECRET } } }),
      secrets: undefined,
    },
    {
      label: "a refusal of an entry that is a text",
      file: fileWith({ pluginSecrets: { "demo@fixtures": SECRET } }),
      secrets: ENTRY_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of an entry that is a list",
      file: fileWith({ pluginSecrets: { "demo@fixtures": [SECRET] } }),
      secrets: ENTRY_NOT_AN_OBJECT,
    },
    {
      label: "a refusal of an entry that is null",
      file: fileWith({ pluginSecrets: { "demo@fixtures": null } }),
      secrets: ENTRY_NOT_AN_OBJECT,
    },
    {
      label: "each key as the file holds it, a key such as __proto__ included",
      file: fileWith({
        pluginSecrets: {
          "demo@fixtures": JSON.parse(`{"token":"${SECRET}","__proto__":7}`) as unknown,
        },
      }),
      secrets: {
        kind: "values",
        values: new Map<string, unknown>([
          ["token", SECRET],
          ["__proto__", 7],
        ]),
      },
    },
    {
      label: "nothing for an id that every object inherits",
      file: fileWith({ pluginSecrets: {} }),
      pluginId: "constructor",
      secrets: undefined,
    },
  ] satisfies readonly {
    readonly label: string;
    readonly file: SecretsFile;
    readonly pluginId?: string;
    readonly secrets: SavedSecrets | undefined;
  }[]) {
    test(`gives ${label} (D-PO4-02)`, () => {
      // act
      const found = secretsOf(file, { ...DEMO, id: pluginId ?? DEMO.id });

      // assert
      assert.deepStrictEqual(found, secrets);
    });
  }
});
