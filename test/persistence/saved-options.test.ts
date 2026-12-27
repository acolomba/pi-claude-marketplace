import assert from "node:assert/strict";
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";

import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  readSavedOptions,
  savedOptionsIn,
} from "../../extensions/pi-claude-marketplace/persistence/saved-options.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type {
  OptionOwner,
  SavedPluginOptions,
} from "../../extensions/pi-claude-marketplace/domain/option-values.ts";

/** The plugin `demo` of the marketplace `fixtures`, which stands in a folder. */
const DEMO: OptionOwner = {
  id: "demo@fixtures",
  key: "demo@/marketplaces/fixtures",
  marketplace: "fixtures",
};

const OTHER: OptionOwner = {
  id: "other@fixtures",
  key: "other@/marketplaces/fixtures",
  marketplace: "fixtures",
};

const NOTHING_SAVED: SavedPluginOptions = { kind: "none" };

const STORE_UNREADABLE: SavedPluginOptions = {
  kind: "unreadable",
  reason: "claude-plugins.json cannot be read",
};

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

test("gives the saved values of a plugin in the order of the file, as the file holds them (D-PO1-01)", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "saved-options-");
  const user = locationsFor("user", cwd);
  await writeFile(
    user.baseConfigJsonPath,
    '{"pluginConfigs":{"demo@/marketplaces/fixtures":{"options":' +
      '{"mode":"slow","count":3,"flag":true,"list":["a","b"],"bad":null,"__proto__":"p"}}}}',
  );

  // act
  const saved = (await readSavedOptions(user)).of(DEMO);

  // assert
  assert.deepStrictEqual(saved, {
    kind: "values",
    values: new Map<string, unknown>([
      ["mode", "slow"],
      ["count", 3],
      ["flag", true],
      ["list", ["a", "b"]],
      ["bad", null],
      ["__proto__", "p"],
    ]),
  });
  assert.ok(saved.kind === "values");
  assert.deepStrictEqual(
    [...saved.values.keys()],
    ["mode", "count", "flag", "list", "bad", "__proto__"],
  );
});

for (const { label, text } of [
  { label: "a file with no pluginConfigs", text: '{"plugins":{}}' },
  { label: "a pluginConfigs with no entry", text: '{"pluginConfigs":{}}' },
  {
    label: "an entry with no options",
    text: '{"pluginConfigs":{"demo@/marketplaces/fixtures":{"mcpServers":{}}}}',
  },
  {
    label: "an entry whose key names the marketplace by its name",
    text: '{"pluginConfigs":{"demo@fixtures":{"marketplace":"fixtures","options":{"mode":"slow"}}}}',
  },
  {
    label: "an entry of a marketplace with the same name in another folder",
    text:
      '{"pluginConfigs":{"demo@/other/fixtures":' +
      '{"marketplace":"fixtures","options":{"mode":"slow"}}}}',
  },
  {
    label: "a plugin name in another letter case",
    text: '{"pluginConfigs":{"Demo@/marketplaces/fixtures":{"options":{"mode":"slow"}}}}',
  },
]) {
  test(`gives nothing saved for ${label} (D-PO1-01)`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "saved-options-none-");
    const user = locationsFor("user", cwd);
    await writeFile(user.baseConfigJsonPath, text);

    // act
    const saved = (await readSavedOptions(user)).of(DEMO);

    // assert
    assert.deepStrictEqual(saved, NOTHING_SAVED);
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

test("gives nothing saved for a missing file and creates none (D-PO1-01)", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "saved-options-missing-");
  const user = locationsFor("user", cwd);

  // act
  const saved = (await readSavedOptions(user)).of(DEMO);

  // assert
  assert.deepStrictEqual(saved, NOTHING_SAVED);
  await assert.rejects(() => readFile(user.baseConfigJsonPath), { code: "ENOENT" });
});

test("takes own keys only, so a key or a member that every object inherits saves nothing (D-PO1-02)", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "saved-options-own-");
  const user = locationsFor("user", cwd);
  await writeFile(
    user.baseConfigJsonPath,
    '{"pluginConfigs":{"__proto__":{"options":{"mode":"slow"}}}}',
  );

  // act
  const saved = await readSavedOptions(user);

  // assert
  assert.deepStrictEqual(saved.of({ ...DEMO, key: "__proto__" }), {
    kind: "values",
    values: new Map([["mode", "slow"]]),
  });
  assert.deepStrictEqual(saved.of({ ...DEMO, key: "constructor" }), NOTHING_SAVED);
});

for (const { label, text, expected } of [
  {
    label: "a file that is not JSON",
    text: '{"pluginConfigs": marked',
    expected: STORE_UNREADABLE,
  },
  { label: "an empty file", text: "", expected: STORE_UNREADABLE },
  {
    label: "a file that the config schema refuses",
    text: '{"plugins":[],"pluginConfigs":{"demo@/marketplaces/fixtures":{"options":{"mode":"marked"}}}}',
    expected: STORE_UNREADABLE,
  },
  {
    label: "a pluginConfigs that is a text",
    text: '{"pluginConfigs":"marked"}',
    expected: CONFIGS_NOT_AN_OBJECT,
  },
  {
    label: "a pluginConfigs that is a list",
    text: '{"pluginConfigs":["marked"]}',
    expected: CONFIGS_NOT_AN_OBJECT,
  },
  {
    label: "a pluginConfigs that is null",
    text: '{"pluginConfigs":null}',
    expected: CONFIGS_NOT_AN_OBJECT,
  },
]) {
  test(`refuses the values of every plugin for ${label} and leaves the file as it is (D-PO1-01, D-PO1-03)`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "saved-options-store-");
    const user = locationsFor("user", cwd);
    await writeFile(user.baseConfigJsonPath, text);
    const before = await readFile(user.baseConfigJsonPath);

    // act
    const saved = await readSavedOptions(user);

    // assert
    assert.deepStrictEqual(saved.of(DEMO), expected);
    assert.deepStrictEqual(saved.of(OTHER), expected);
    assert.deepStrictEqual(await readFile(user.baseConfigJsonPath), before);
  });
}

test("refuses the values of every plugin for a file that cannot be read (D-PO1-01)", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "saved-options-folder-");
  const user = locationsFor("user", cwd);
  await mkdir(user.baseConfigJsonPath);

  // act
  const saved = (await readSavedOptions(user)).of(DEMO);

  // assert
  assert.deepStrictEqual(saved, STORE_UNREADABLE);
});

test("refuses the values of every plugin while the link to the file has no target (D-PO1-01)", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "saved-options-link-");
  const user = locationsFor("user", cwd);
  const target = path.join(cwd, "synced.json");
  await writeFile(
    target,
    '{"pluginConfigs":{"demo@/marketplaces/fixtures":{"options":{"mode":"slow"}}}}',
  );
  await symlink(target, user.baseConfigJsonPath);

  // act
  const linked = (await readSavedOptions(user)).of(DEMO);
  await rm(target);
  const broken = (await readSavedOptions(user)).of(DEMO);

  // assert
  assert.deepStrictEqual(linked, { kind: "values", values: new Map([["mode", "slow"]]) });
  assert.deepStrictEqual(broken, STORE_UNREADABLE);
});

for (const { label, entry, expected } of [
  { label: "an entry that is a text", entry: '"marked"', expected: DEMO_ENTRY_NOT_AN_OBJECT },
  { label: "an entry that is a list", entry: '["marked"]', expected: DEMO_ENTRY_NOT_AN_OBJECT },
  { label: "an entry that is null", entry: "null", expected: DEMO_ENTRY_NOT_AN_OBJECT },
  {
    label: "an options member that is a text",
    entry: '{"options":"marked"}',
    expected: DEMO_OPTIONS_NOT_AN_OBJECT,
  },
  {
    label: "an options member that is a list",
    entry: '{"options":["marked"]}',
    expected: DEMO_OPTIONS_NOT_AN_OBJECT,
  },
  {
    label: "an options member that is null",
    entry: '{"options":null}',
    expected: DEMO_OPTIONS_NOT_AN_OBJECT,
  },
]) {
  test(`refuses the values of only that plugin for ${label} (D-PO1-01)`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "saved-options-entry-");
    const user = locationsFor("user", cwd);
    await writeFile(
      user.baseConfigJsonPath,
      `{"pluginConfigs":{"demo@/marketplaces/fixtures":${entry},"other@/marketplaces/fixtures":{"options":{"mode":"slow"}}}}`,
    );

    // act
    const saved = await readSavedOptions(user);

    // assert
    assert.deepStrictEqual(saved.of(DEMO), expected);
    assert.deepStrictEqual(saved.of(OTHER), {
      kind: "values",
      values: new Map([["mode", "slow"]]),
    });
  });
}

const DEMO_SECRETS = '{"pluginSecrets":{"demo@fixtures":{"token":"dummy-value-7"}}}';
const DEMO_VALUES = '{"pluginConfigs":{"demo@/marketplaces/fixtures":{"options":{"mode":"slow"}}}}';
const SLOW_MODE = { kind: "values", values: new Map([["mode", "slow"]]) } as const;
const TOKEN_SECRET = { kind: "values", values: new Map([["token", "dummy-value-7"]]) } as const;
const SECRETS_UNREADABLE = {
  kind: "unreadable",
  reason: "claude-plugins.secrets.json cannot be read",
} as const;

for (const { label, config, secrets, demo, other } of [
  {
    label: "the secrets of a plugin beside its values",
    config: DEMO_VALUES,
    secrets: DEMO_SECRETS,
    demo: { ...SLOW_MODE, secrets: TOKEN_SECRET },
    other: NOTHING_SAVED,
  },
  {
    label: "the secrets of a plugin with no values",
    config: "{}",
    secrets: DEMO_SECRETS,
    demo: { ...NOTHING_SAVED, secrets: TOKEN_SECRET },
    other: NOTHING_SAVED,
  },
  {
    label: "the secrets of a plugin whose values cannot be read",
    config: "marked",
    secrets: DEMO_SECRETS,
    demo: { ...STORE_UNREADABLE, secrets: TOKEN_SECRET },
    other: STORE_UNREADABLE,
  },
  {
    label: "the values of a plugin while the secrets of every plugin cannot be read",
    config: DEMO_VALUES,
    secrets: "marked",
    demo: { ...SLOW_MODE, secrets: SECRETS_UNREADABLE },
    other: { ...NOTHING_SAVED, secrets: SECRETS_UNREADABLE },
  },
] satisfies readonly {
  readonly label: string;
  readonly config: string;
  readonly secrets: string;
  readonly demo: SavedPluginOptions;
  readonly other: SavedPluginOptions;
}[]) {
  test(`gives ${label} (D-PO4-02)`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "saved-options-secrets-");
    const user = locationsFor("user", cwd);
    await writeFile(user.baseConfigJsonPath, config);
    await writeFile(user.secretsJsonPath, secrets);

    // act
    const saved = await readSavedOptions(user);

    // assert
    assert.deepStrictEqual(saved.of(DEMO), demo);
    assert.deepStrictEqual(saved.of(OTHER), other);
  });
}

describe("savedOptionsIn", () => {
  for (const { label, config, expected } of [
    {
      label: "nothing saved for a config with no pluginConfigs",
      config: {},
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
});
