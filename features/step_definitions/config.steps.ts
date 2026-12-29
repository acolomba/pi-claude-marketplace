/**
 * @fileoverview Steps about the configs a user owns in a scope: the base config
 * `claude-plugins.json` and the local config `claude-plugins.local.json`.
 *
 * Setup steps each write one layer config, to model a hand edit or a
 * version-control update. One writes the `plugins` member and one the
 * `marketplaces` member, each keeping the config's other members; the
 * marketplaces step expands the run tokens in each source. The third writes
 * the whole text, which can leave the file broken. A fourth delays that edit
 * until an npm response, so an install sees a config edit between dependency
 * transactions. A fifth changes one top-level member and keeps the rest of the
 * file as the commands wrote it. The third and the fifth, and the two steps that
 * compare a stated text or member, expand `{home}`, `{project dir}`,
 * `{agent dir}`, and `{git host}` in it, because a saved option stands under the
 * source of its marketplace (D-PO-06). One more deletes both configs of a scope, as a user can under
 * a current release, so the next load finds no base config (D-NBC-06).
 * Every other step only reads, so this module writes nothing else and deletes
 * nothing else. `holds this text` compares the raw text of a
 * config, and `holds this member` the JSON of one top-level member, in the
 * order of its keys and without its layout, while the byte snapshot steps prove a no-op leaves both the base
 * config and installation record untouched, or the installation record alone
 * when the command writes the base config, also of the home folder's project
 * while Pi runs in another project. The config byte steps remember both
 * configs of a scope, a missing file as missing, and prove that a command
 * which rewrites the installation record, such as reset, leaves both configs
 * as they were, and creates neither (RST-07).
 *
 * A missing file fails every step that reads one; it never reads as zero
 * declarations. A file whose `marketplaces` map is empty declares that no
 * marketplace is wanted. `declares these plugins` lists each plugin declaration
 * under its `<plugin>@<marketplace>` key, in an `id` column, beside the fields of
 * its entry. `declares no marketplaces` and `declares no plugins`
 * pass on an empty or an absent map, because the configuration schema reads an
 * absent map as no declarations (CFG-01). `declares no plugins` is how a
 * scenario shows that a refused command wrote no plugin declaration to either
 * config (FIX-03). `does not exist` is the step that asserts a file is absent:
 * after a load, a missing `claude-plugins.json` means no command wrote it
 * (FIX-02, D-NBC-06).
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { fieldRecord, flatten, isPlainObject, recordTable } from "../lib/field-rows.ts";
import {
  readLayerMarketplaces,
  readLayerPlugins,
  writeLayerMarketplaces,
  writeLayerPlugins,
  writeLayerText,
} from "../lib/layer-config.ts";
import { expandFolders, expandTokens } from "../lib/run-tokens.ts";

import type { ConfigBytes, ScenarioWorld, ScopeBytes } from "../support/world.ts";

const CONFIG_FILES: ReadonlySet<string> = new Set([
  "claude-plugins.json",
  "claude-plugins.local.json",
]);

/**
 * Returns the config text `text` with each folder token and each `{git host}`
 * replaced. A text can hold other braces, such as `${CLAUDE_PLUGIN_ROOT}`, and
 * they stay.
 */
function expandConfigText(text: string, { tokens }: ScenarioWorld): string {
  return expandFolders(text, tokens).replaceAll("{git host}", tokens.gitHost);
}

function recordBytes(world: ScenarioWorld, scope: string): Promise<Buffer> {
  return recordBytesUnder(world.scopeRoot(scope));
}

function recordBytesUnder(scopeRoot: string): Promise<Buffer> {
  return readFile(path.join(scopeRoot, "pi-claude-marketplace", "state.json"));
}

async function scopeBytes(world: ScenarioWorld, scope: string): Promise<ScopeBytes> {
  return {
    config: await readFile(path.join(world.scopeRoot(scope), "claude-plugins.json")),
    state: await recordBytes(world, scope),
  };
}

function configFilePath(world: ScenarioWorld, fileName: string, scope: string): string {
  if (!CONFIG_FILES.has(fileName)) {
    throw new Error(`${fileName} is not a config of a scope`);
  }

  return path.join(world.scopeRoot(scope), fileName);
}

async function configBytes(world: ScenarioWorld, scope: string): Promise<ConfigBytes> {
  return Promise.all(
    [...CONFIG_FILES].map(async (fileName) => {
      const file = configFilePath(world, fileName, scope);
      return [fileName, existsSync(file) ? await readFile(file) : undefined] as const;
    }),
  );
}

// The file of each layer word a scenario names.
const LAYER_CONFIGS: ReadonlyMap<string, string> = new Map([
  ["base", "claude-plugins.json"],
  ["local", "claude-plugins.local.json"],
]);

function layerConfigPath(world: ScenarioWorld, scope: string, layer: string): string {
  const fileName = LAYER_CONFIGS.get(layer);
  if (fileName === undefined) {
    throw new Error(`unknown layer ${layer}; expected base or local`);
  }

  return path.join(world.scopeRoot(scope), fileName);
}

// Reads the file as a JSON object, failing on a missing file or other content.
async function readConfigObject(file: string): Promise<{ config: object; content: string }> {
  assert.ok(existsSync(file), `${file} does not exist, which is not an empty declaration`);
  const content = await readFile(file, "utf8");
  const config: unknown = JSON.parse(content);
  if (!isPlainObject(config)) {
    assert.fail(`${file} is not a JSON object: ${content}`);
  }

  return { config, content };
}

// The names one declaration map of the file holds; an absent map holds none.
async function declaredNames(
  file: string,
  member: "marketplaces" | "plugins",
): Promise<{ names: readonly string[]; content: string }> {
  const { config, content } = await readConfigObject(file);
  const declarations: unknown = Object.hasOwn(config, member) ? Reflect.get(config, member) : {};
  if (!isPlainObject(declarations)) {
    assert.fail(`${file} has a ${member} member that is not an object: ${content}`);
  }

  return { names: Object.keys(declarations), content };
}

// Compares the declarations of one map of the file with the table: one record
// per declaration, its key in `keyColumn` beside the fields of its entry. A
// missing map or a non-object entry fails.
async function compareDeclarations(
  world: ScenarioWorld,
  file: string,
  table: DataTable,
  member: "marketplaces" | "plugins",
  keyColumn: "name" | "id",
): Promise<void> {
  const { config, content } = await readConfigObject(file);
  const declarations: unknown = Object.hasOwn(config, member)
    ? Reflect.get(config, member)
    : undefined;
  if (!isPlainObject(declarations)) {
    assert.fail(`${file} has no ${member} object: ${content}`);
  }

  const records = Object.entries(declarations).map(([key, entry]) => {
    if (!isPlainObject(entry)) {
      assert.fail(`the ${member} entry ${key} in ${file} is not an object: ${content}`);
    }

    return fieldRecord([[keyColumn, key], ...flatten(entry, world.tokens)]);
  });
  const [stated = []] = table.raw();
  assert.deepStrictEqual(recordTable(stated, records), table.raw());
}

// Reads the file back and asserts that one declaration map holds exactly
// `declarations`, so a broken write fails in the step that made it.
async function assertDeclared(
  file: string,
  member: "marketplaces" | "plugins",
  declarations: ReadonlyArray<readonly [string, object]>,
): Promise<void> {
  const { config, content } = await readConfigObject(file);
  assert.deepStrictEqual(
    Reflect.get(config, member),
    Object.fromEntries(declarations),
    `${file} does not declare the ${member} of the table: ${content}`,
  );
}

Given(
  "a config in scope {word} and layer {word}, with these plugins:",
  async function (this: ScenarioWorld, scope: string, layer: string, table: DataTable) {
    const file = layerConfigPath(this, scope, layer);
    const plugins = readLayerPlugins(table);
    await writeLayerPlugins(file, plugins);
    await assertDeclared(
      file,
      "plugins",
      plugins.map(({ key, entry }) => [key, entry]),
    );
  },
);

Given(
  "the config and installation record bytes of the {word} scope are remembered",
  async function (this: ScenarioWorld, scope: string) {
    this.rememberedScopeBytes.set(scope, await scopeBytes(this, scope));
  },
);

Given(
  "the installation record bytes of the {word} scope are remembered",
  async function (this: ScenarioWorld, scope: string) {
    this.rememberedRecordBytes.set(scope, await recordBytes(this, scope));
  },
);

Given(
  "the config bytes of the {word} scope are remembered",
  async function (this: ScenarioWorld, scope: string) {
    this.rememberedConfigBytes.set(scope, await configBytes(this, scope));
  },
);

Given(
  "a config in scope {word} and layer {word}, with these marketplaces:",
  async function (this: ScenarioWorld, scope: string, layer: string, table: DataTable) {
    const file = layerConfigPath(this, scope, layer);
    const marketplaces = readLayerMarketplaces(table).map(({ name, entry }) => ({
      name,
      entry: { ...entry, source: expandTokens(entry.source, this.tokens) },
    }));
    await writeLayerMarketplaces(file, marketplaces);
    await assertDeclared(
      file,
      "marketplaces",
      marketplaces.map(({ name, entry }) => [name, entry]),
    );
  },
);

Given(
  "a config in scope {word} and layer {word}, with this text:",
  async function (this: ScenarioWorld, scope: string, layer: string, text: string) {
    const file = layerConfigPath(this, scope, layer);
    const written = expandConfigText(text, this);
    await writeLayerText(file, written);
    assert.strictEqual(await readFile(file, "utf8"), written, `${file} does not hold the text`);
  },
);

Given(
  "the user has edited the {string} file of the {word} scope by hand to hold this {string} member:",
  async function (
    this: ScenarioWorld,
    fileName: string,
    scope: string,
    member: string,
    text: string,
  ) {
    const file = configFilePath(this, fileName, scope);
    const { config } = await readConfigObject(file);
    const stated: unknown = JSON.parse(expandConfigText(text, this));
    const edited = `${JSON.stringify({ ...config, [member]: stated }, null, 2)}\n`;
    await writeLayerText(file, edited);
    assert.strictEqual(await readFile(file, "utf8"), edited);
  },
);

// A user's deletion under a current release, not an earlier release's shape:
// the installation record keeps today's schema, `enabled` included.
Given(
  "the user has deleted the config files of the {word} scope",
  async function (this: ScenarioWorld, scope: string) {
    const files = [...CONFIG_FILES].map((fileName) => configFilePath(this, fileName, scope));
    await Promise.all(files.map((file) => rm(file, { force: true })));
    for (const file of files) {
      assert.strictEqual(existsSync(file), false, `${file} exists`);
    }
  },
);

Given(
  "the local config of the project scope changes to this text while the npm registry serves {string}:",
  function (this: ScenarioWorld, name: string, text: string) {
    const file = layerConfigPath(this, "project", "local");
    this.requireNpmRegistry().beforeNextResponse(name, async () => {
      await writeLayerText(file, text);
      assert.strictEqual(await readFile(file, "utf8"), text);
    });
  },
);

Then(
  "the {string} file of the {word} scope declares these marketplaces:",
  async function (this: ScenarioWorld, fileName: string, scope: string, table: DataTable) {
    await compareDeclarations(
      this,
      configFilePath(this, fileName, scope),
      table,
      "marketplaces",
      "name",
    );
  },
);

Then(
  "the config and installation record bytes of the {word} scope are unchanged",
  async function (this: ScenarioWorld, scope: string) {
    const remembered = this.rememberedScopeBytes.get(scope);
    assert.ok(remembered !== undefined, `the ${scope} scope bytes were not remembered`);
    assert.deepStrictEqual(await scopeBytes(this, scope), remembered);
  },
);

Then(
  "the installation record bytes of the {word} scope are unchanged",
  async function (this: ScenarioWorld, scope: string) {
    const remembered = this.rememberedRecordBytes.get(scope);
    assert.ok(remembered !== undefined, `the ${scope} record bytes were not remembered`);
    assert.deepStrictEqual(await recordBytes(this, scope), remembered);
  },
);

// WISO-03: the record was remembered as the project scope's while Pi ran in the
// home folder, and Pi runs in another project now.
Then(
  "the installation record bytes of the project in the home folder are unchanged",
  async function (this: ScenarioWorld) {
    const remembered = this.rememberedRecordBytes.get("project");
    assert.ok(remembered !== undefined, "the project record bytes were not remembered");
    const homeProjectRoot = path.join(this.tokens.home, ".pi");
    assert.notStrictEqual(this.scopeRoot("project"), homeProjectRoot);
    assert.deepStrictEqual(await recordBytesUnder(homeProjectRoot), remembered);
  },
);

Then(
  "the config bytes of the {word} scope are unchanged",
  async function (this: ScenarioWorld, scope: string) {
    const remembered = this.rememberedConfigBytes.get(scope);
    assert.ok(remembered !== undefined, `the ${scope} config bytes were not remembered`);
    assert.deepStrictEqual(await configBytes(this, scope), remembered);
  },
);

Then(
  "the {string} file of the {word} scope declares these plugins:",
  async function (this: ScenarioWorld, fileName: string, scope: string, table: DataTable) {
    await compareDeclarations(this, configFilePath(this, fileName, scope), table, "plugins", "id");
  },
);

Then(
  "the {string} file of the {word} scope holds this text:",
  async function (this: ScenarioWorld, fileName: string, scope: string, text: string) {
    const file = configFilePath(this, fileName, scope);
    assert.ok(existsSync(file), `${file} does not exist`);
    const stated = expandConfigText(text, this);
    assert.strictEqual(await readFile(file, "utf8"), stated, `${file} does not hold the text`);
  },
);

Then(
  "the {string} file of the {word} scope holds this {string} member:",
  async function (
    this: ScenarioWorld,
    fileName: string,
    scope: string,
    member: string,
    text: string,
  ) {
    const { config, content } = await readConfigObject(configFilePath(this, fileName, scope));
    assert.ok(Object.hasOwn(config, member), `${fileName} has no ${member}: ${content}`);
    const stated: unknown = JSON.parse(expandConfigText(text, this));
    assert.strictEqual(JSON.stringify(Reflect.get(config, member)), JSON.stringify(stated));
  },
);

Then(
  "the {string} file of the {word} scope does not exist",
  function (this: ScenarioWorld, fileName: string, scope: string) {
    const file = configFilePath(this, fileName, scope);
    assert.strictEqual(existsSync(file), false, `${file} exists`);
  },
);

Then(
  "the {string} file of the {word} scope declares no marketplaces",
  async function (this: ScenarioWorld, fileName: string, scope: string) {
    const file = configFilePath(this, fileName, scope);
    const { names, content } = await declaredNames(file, "marketplaces");
    assert.deepStrictEqual(names, [], `${file} declares marketplaces: ${content}`);
  },
);

Then(
  "the {string} file of the {word} scope declares no plugins",
  async function (this: ScenarioWorld, fileName: string, scope: string) {
    const file = configFilePath(this, fileName, scope);
    const { names, content } = await declaredNames(file, "plugins");
    assert.deepStrictEqual(names, [], `${file} declares plugins: ${content}`);
  },
);
