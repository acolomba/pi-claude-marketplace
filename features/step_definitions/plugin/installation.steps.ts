/**
 * @fileoverview Steps about what a plugin install leaves in a scope.
 *
 * A result can report a failure after the install already reached disk. These
 * steps look at what the install leaves behind: the plugins the scope's
 * installation record holds, with the version and enabled state of each, the
 * skill and agent names and the declared options it records for one plugin, the
 * files a plugin's data directory
 * holds, the skills and prompts it stages, and the git clones of plugins and
 * marketplaces the scope keeps. A clone is shown
 * by its origin URL and, when pinned, by its revision, never by its directory
 * name, which hashes a URL with the git host's random port.
 * The setup steps change files as a user can: they plant a file in an
 * installed plugin's data directory, delete a plugin's installed skills or an
 * agent file, delete the cached clones of git plugins, write a file of the
 * user's own in the scope's shared `agents/` directory, where an install
 * writes the agents of every plugin, plant an agents index entry that claims
 * a file there, move a plugin's recorded plugin root outside its
 * marketplace, leave a plugin's recorded options unreadable, and set the scope
 * a marketplace's record names, as a hand edit of the installation record can.
 * One leaves the installation record readable but not saveable, by holding it
 * in a read-only directory, so a command fails at its save.
 * Another leaves it as text that is not valid JSON, so no command can read it.
 * One action moves that record of the project in the home folder aside, as a
 * refused reset asks the user to.
 * One also writes a file as a plugin does at run time, creating the data
 * directory that a dependency install does not create. Others rewrite the whole installation record
 * as an earlier release wrote it, or with a schema version newer than this
 * release reads, as an upgrade or a downgrade leaves it (D-BG-13); the one
 * for release 0.4.3 also deletes the scope's configs, which that release did
 * not write. The other steps
 * only read; one of them lists the files of that `agents/` directory, one
 * checks that the user scope holds no record of project installs, and one
 * checks that the scope holds no plugin data.
 *
 * A missing installation record fails the step; it never reads as no plugins.
 * A scope that has a marketplace added always has one.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, readlink, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import {
  rewriteStateAsRelease,
  rewriteStateWithNewerSchema,
} from "../../lib/earlier-version-state.ts";
import { isPlainObject } from "../../lib/field-rows.ts";
import { readGitClones } from "../../lib/git-clones.ts";
import {
  holdInstallationRecordReadOnly,
  readMarketplaceRecord,
  readPluginRecord,
  relocatePluginRoot,
  rewriteMarketplaceRecord,
  rewritePluginRecord,
} from "../../lib/installation-record.ts";
import { INSTALLATION_RECORD_SAVE_ERROR_TOKEN, projectTokens } from "../../lib/run-tokens.ts";

import type { ScenarioWorld } from "../../support/world.ts";

/** One plugin of a scope's installation record. */
interface RecordedPlugin {
  /** The `plugin@marketplace` id. */
  readonly id: string;
  readonly version: string;
  readonly enabled: boolean;
  /** The names of the plugin's installed skill directories. */
  readonly skills: readonly string[];
  /** The generated names of the plugin's installed agents. */
  readonly agents: readonly string[];
}

// The directory where the extension keeps the scope's record, staged resources, and data.
function extensionRoot(world: ScenarioWorld, scope: string): string {
  return path.join(world.scopeRoot(scope), "pi-claude-marketplace");
}

// Whether `name` names one entry of a directory: no separator, and not `.` or `..`.
function isEntryName(name: string): boolean {
  return name !== "" && name !== "." && name !== ".." && !/[/\\]/u.test(name);
}

// The `resources.<kind>` list of names of the plugin `id`'s record in `file`.
function recordedNames(
  id: string,
  record: object,
  kind: string,
  file: string,
  content: string,
): readonly string[] {
  const names: unknown =
    "resources" in record && isPlainObject(record.resources)
      ? Reflect.get(record.resources, kind)
      : undefined;
  if (!Array.isArray(names) || !names.every((name): name is string => typeof name === "string")) {
    assert.fail(`the plugin ${id} in ${file} has no resources.${kind} list of names: ${content}`);
  }

  return names;
}

// The plugin `id` as its record in `file` holds it; `content` is the file's text.
function recordedPlugin(
  id: string,
  record: unknown,
  file: string,
  content: string,
): RecordedPlugin {
  if (
    !isPlainObject(record) ||
    !("version" in record) ||
    typeof record.version !== "string" ||
    !("enabled" in record) ||
    typeof record.enabled !== "boolean"
  ) {
    assert.fail(
      `the plugin ${id} in ${file} has no string version and boolean enabled: ${content}`,
    );
  }

  return {
    id,
    version: record.version,
    enabled: record.enabled,
    skills: recordedNames(id, record, "skills", file, content),
    agents: recordedNames(id, record, "agents", file, content),
  };
}

// The plugins the scope's installation record holds, in record order.
async function recordedPlugins(root: string): Promise<readonly RecordedPlugin[]> {
  const file = path.join(root, "state.json");
  assert.ok(existsSync(file), `${file} does not exist, which is not an empty record`);
  const content = await readFile(file, "utf8");
  const state: unknown = JSON.parse(content);
  if (!isPlainObject(state) || !("marketplaces" in state) || !isPlainObject(state.marketplaces)) {
    assert.fail(`${file} has no marketplaces object: ${content}`);
  }

  return Object.entries(state.marketplaces).flatMap(([marketplace, entry]) => {
    if (!isPlainObject(entry) || !("plugins" in entry) || !isPlainObject(entry.plugins)) {
      assert.fail(`the marketplace ${marketplace} in ${file} has no plugins object: ${content}`);
    }

    return Object.entries(entry.plugins).map(([plugin, record]) =>
      recordedPlugin(`${plugin}@${marketplace}`, record, file, content),
    );
  });
}

// The plugin `id` of the scope's installation record, which must hold it.
async function recordedPluginOf(
  world: ScenarioWorld,
  scope: string,
  id: string,
): Promise<RecordedPlugin> {
  const recorded = await recordedPlugins(extensionRoot(world, scope));
  return (
    recorded.find((candidate) => candidate.id === id) ??
    assert.fail(`the installation record of the ${scope} scope holds no plugin ${id}`)
  );
}

// The schema version each earlier release wrote, from its `state.json` schema.
const RELEASE_SCHEMA_VERSIONS: ReadonlyMap<string, number> = new Map([
  ["0.6.0", 1],
  ["0.19.2", 2],
  ["0.23.0", 3],
]);

// The JSON object the scope's installation record file holds.
async function readRecordFile(world: ScenarioWorld, scope: string): Promise<object> {
  const file = path.join(extensionRoot(world, scope), "state.json");
  const state: unknown = JSON.parse(await readFile(file, "utf8"));
  assert.ok(isPlainObject(state), `${file} is not a JSON object`);
  return state;
}

// The data directory of the plugin `id` (`plugin@marketplace`) in the scope.
function pluginDataDirectory(world: ScenarioWorld, scope: string, id: string): string {
  const [plugin, marketplace, ...rest] = id.split("@");
  if (
    plugin === undefined ||
    marketplace === undefined ||
    rest.length > 0 ||
    !isEntryName(plugin) ||
    !isEntryName(marketplace)
  ) {
    assert.fail(`${id} is not a plugin@marketplace id`);
  }

  return path.join(extensionRoot(world, scope), "data", marketplace, plugin);
}

// The scope's shared directory of Pi agents.
function agentsDirectory(world: ScenarioWorld, scope: string): string {
  return path.join(world.scopeRoot(scope), "agents");
}

// Writes the user's file `name` holding `text` in `directory`, which must not
// hold it yet, and removes it on release.
async function writeUserFile(
  world: ScenarioWorld,
  directory: string,
  name: string,
  text: string,
): Promise<void> {
  assert.ok(isEntryName(name), `${name} is not a file name`);
  const file = path.join(directory, name);
  await writeFile(file, text, { flag: "wx" });
  world.onRelease(() => rm(file, { force: true }));
  assert.equal(await readFile(file, "utf8"), text);
}

// Writes the user's file `name` holding `text` into the scope's agents directory.
async function writeOwnAgent(
  world: ScenarioWorld,
  scope: string,
  name: string,
  text: string,
): Promise<void> {
  const directory = agentsDirectory(world, scope);
  await mkdir(directory, { recursive: true });
  await writeUserFile(world, directory, name, text);
}

// The `| file | text |` rows of every entry under `directory`, which must
// exist, sorted by the entry's `/`-separated path inside it. A directory's
// name ends in `/`; a symlink's text is its target prefixed by `-> `.
async function fileRows(directory: string): Promise<string[][]> {
  assert.ok(existsSync(directory), `${directory} does not exist`);
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  const listed = await Promise.all(
    entries.map(async (entry) => {
      const entryPath = path.join(entry.parentPath, entry.name);
      const name = path.relative(directory, entryPath).split(path.sep).join("/");
      if (entry.isDirectory()) {
        return { name: `${name}/`, text: "" };
      }

      if (entry.isSymbolicLink()) {
        return { name, text: `-> ${await readlink(entryPath)}` };
      }

      assert.ok(entry.isFile(), `${entryPath} is not a file, directory, or symbolic link`);
      return { name, text: await readFile(entryPath, "utf8") };
    }),
  );
  const rows = listed
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((file) => [file.name, file.text]);
  return [["file", "text"], ...rows];
}

// The entries a staged-resource directory holds; an absent directory holds none.
async function stagedEntries(directory: string): Promise<readonly string[]> {
  return existsSync(directory) ? readdir(directory) : [];
}

Given(
  "the data directory of {string} in the {word} scope holds the file {string} with the text {string}",
  async function (this: ScenarioWorld, id: string, scope: string, name: string, text: string) {
    const directory = pluginDataDirectory(this, scope, id);
    assert.ok(
      existsSync(directory),
      `${directory} does not exist, so the install did not create it`,
    );
    assert.ok((await stat(directory)).isDirectory(), `${directory} is not a directory`);
    await writeUserFile(this, directory, name, text);
  },
);

// A plugin creates its data directory when it first writes there, as Claude
// Code does; only the root plugin of an install gets one eagerly (AS-6).
Given(
  "the plugin {string} has written the file {string} with the text {string} to its data directory in the {word} scope",
  async function (this: ScenarioWorld, id: string, name: string, text: string, scope: string) {
    const directory = pluginDataDirectory(this, scope, id);
    await mkdir(directory, { recursive: true });
    await writeUserFile(this, directory, name, text);
  },
);

Given(
  "the agents directory of the {word} scope holds the file {string} with the text {string}",
  async function (this: ScenarioWorld, scope: string, name: string, text: string) {
    await writeOwnAgent(this, scope, name, text);
  },
);

// An agent that the user wrote. pi-subagents reads it beside the installed ones.
// The doc string holds the text without the line feed that ends the file.
Given(
  "the agents directory of the {word} scope holds the user's own agent file {string} with this text:",
  async function (this: ScenarioWorld, scope: string, name: string, text: string) {
    await writeOwnAgent(this, scope, name, `${text}\n`);
  },
);

Given(
  "the agents index of the {word} scope records generated name {string} for {string} at {string}",
  async function (
    this: ScenarioWorld,
    scope: string,
    generatedName: string,
    id: string,
    fileName: string,
  ) {
    const [plugin, marketplace, ...rest] = id.split("@");
    assert.ok(plugin !== undefined && marketplace !== undefined && rest.length === 0, id);
    const agentsDir = agentsDirectory(this, scope);
    const targetPath = path.join(agentsDir, fileName);
    await mkdir(agentsDir, { recursive: true });
    await writeFile(targetPath, "User-owned agent notes.\n", { flag: "wx" });
    const indexPath = path.join(extensionRoot(this, scope), "agents-index.json");
    await writeFile(
      indexPath,
      `${JSON.stringify(
        {
          schemaVersion: 1,
          agents: [
            {
              plugin,
              marketplace,
              sourceAgent: "foreign",
              generatedName,
              sourcePath: "/previous/foreign.md",
              targetPath,
              sourceHash: "foreign-hash",
              droppedFields: [],
              droppedTools: [],
              warnings: [],
              mcpImplementation: "adapter",
              mcpForms: {
                adapter: {
                  frontmatter: "---\nname: foreign\n---\n",
                  warnings: [],
                  droppedTools: [],
                },
              },
            },
          ],
        },
        null,
        2,
      )}\n`,
    );
  },
);

Given(
  "the user has deleted the agent file {string} in the {word} scope",
  async function (this: ScenarioWorld, fileName: string, scope: string) {
    assert.ok(isEntryName(fileName), `${fileName} is not a file name`);
    const targetPath = path.join(agentsDirectory(this, scope), fileName);
    await rm(targetPath);
    await assert.rejects(stat(targetPath), { code: "ENOENT" });
  },
);

Given(
  "the cached clones of git plugins in the {word} scope are deleted",
  async function (this: ScenarioWorld, scope: string) {
    await rm(path.join(extensionRoot(this, scope), "plugin-clones"), {
      recursive: true,
      force: true,
    });
  },
);

Given(
  "the user has deleted the installed skills of {string} in the {word} scope",
  async function (this: ScenarioWorld, id: string, scope: string) {
    const root = extensionRoot(this, scope);
    const recorded = (await recordedPlugins(root)).find((plugin) => plugin.id === id);
    assert.ok(
      recorded !== undefined,
      `the installation record of the ${scope} scope holds no ${id}`,
    );
    assert.notDeepStrictEqual(
      recorded.skills,
      [],
      `the installation record of ${id} lists no skill`,
    );
    const directories = recorded.skills.map((name) => {
      assert.ok(isEntryName(name), `the installation record of ${id} lists the skill ${name}`);
      return path.join(root, "resources", "skills", name);
    });
    // Without force, a skill the install did not stage fails the removal.
    await Promise.all(directories.map((directory) => rm(directory, { recursive: true })));
    await Promise.all(
      directories.map((directory) =>
        assert.rejects(stat(directory), { code: "ENOENT" }, `${directory} still exists`),
      ),
    );
  },
);

Given(
  "the installation record of the plugin {string} in the {word} scope names a plugin root outside its marketplace",
  async function (this: ScenarioWorld, id: string, scope: string) {
    const scopeRoot = this.scopeRoot(scope);
    assert.ok(isEntryName(id), `${id} is not a plugin@marketplace id`);
    // A directory of the sandbox home that no marketplace or clone root holds.
    const copy = path.join(this.tokens.home, "relocated-plugins", id);
    this.onRelease(() => rm(copy, { recursive: true, force: true }));
    await relocatePluginRoot(scopeRoot, id, copy);
    const record = await readPluginRecord(scopeRoot, id);
    assert.equal(record.resolvedSource, copy);
  },
);

// D-PG10-25: a hand edit leaves the record's `userConfig` a string, which the
// manifest parser refuses.
Given(
  "the installation record of the plugin {string} in the {word} scope holds plugin options that do not parse",
  async function (this: ScenarioWorld, pluginId: string, scope: string) {
    const scopeRoot = this.scopeRoot(scope);
    await rewritePluginRecord(scopeRoot, pluginId, (record) => ({
      ...record,
      userConfig: "token=secret",
    }));
    const record = await readPluginRecord(scopeRoot, pluginId);
    assert.strictEqual(record.userConfig, "token=secret");
  },
);

// D-PO3-01: release 0.24.0 recorded a plugin with an unset required option as
// partial, with the kind `userConfig` and one note that names the option.
Given(
  "the installation record of the plugin {string} in the {word} scope is partial for the unset required option {string}, as an earlier release wrote it",
  async function (this: ScenarioWorld, pluginId: string, scope: string, option: string) {
    const scopeRoot = this.scopeRoot(scope);
    const { compatibility } = await readPluginRecord(scopeRoot, pluginId);
    assert.ok(
      isPlainObject(compatibility) && "supported" in compatibility,
      `the record of ${pluginId} holds no supported kinds`,
    );
    const earlier = {
      installable: false,
      notes: [`required userConfig options have no default: ${option}`],
      supported: compatibility.supported,
      unsupported: ["userConfig"],
    };
    await rewritePluginRecord(scopeRoot, pluginId, (record) => ({
      ...record,
      compatibility: earlier,
    }));
    const record = await readPluginRecord(scopeRoot, pluginId);
    assert.deepStrictEqual(record.compatibility, earlier);
  },
);

Given(
  "the installation record of the plugin {string} in the {word} scope lacks its {string} member",
  async function (this: ScenarioWorld, pluginId: string, scope: string, member: string) {
    const scopeRoot = this.scopeRoot(scope);
    assert.strictEqual(Object.hasOwn(await readPluginRecord(scopeRoot, pluginId), member), true);
    await rewritePluginRecord(scopeRoot, pluginId, (record) =>
      Object.fromEntries(Object.entries(record).filter(([name]) => name !== member)),
    );
    assert.strictEqual(Object.hasOwn(await readPluginRecord(scopeRoot, pluginId), member), false);
  },
);

Given(
  "the {word} scope's record of the marketplace {string} names the {word} scope",
  async function (this: ScenarioWorld, scope: string, marketplace: string, named: string) {
    const scopeRoot = this.scopeRoot(scope);
    assert.ok(named === "user" || named === "project", `${named} is not a scope`);
    await rewriteMarketplaceRecord(scopeRoot, marketplace, (record) => ({
      ...record,
      scope: named,
    }));
    const record = await readMarketplaceRecord(scopeRoot, marketplace);
    assert.equal(record.scope, named);
  },
);

Given(
  "the installation record of the {word} scope is rewritten as release {string} wrote it",
  async function (this: ScenarioWorld, scope: string, release: string) {
    const schemaVersion = RELEASE_SCHEMA_VERSIONS.get(release);
    assert.ok(schemaVersion !== undefined, `${release} is not a release with a known record`);
    const written = await rewriteStateAsRelease({ scopeRoot: this.scopeRoot(scope), release });
    const state = await readRecordFile(this, scope);
    assert.deepStrictEqual(state, written);
    assert.strictEqual(Reflect.get(state, "schemaVersion"), schemaVersion);
  },
);

Given(
  "the {word} scope holds what release 0.4.3 left: its installation record and no config",
  async function (this: ScenarioWorld, scope: string) {
    const scopeRoot = this.scopeRoot(scope);
    const written = await rewriteStateAsRelease({ scopeRoot, release: "0.4.3" });
    const state = await readRecordFile(this, scope);
    assert.deepStrictEqual(state, written);
    assert.strictEqual(Reflect.get(state, "schemaVersion"), 1);
    for (const config of ["claude-plugins.json", "claude-plugins.local.json"]) {
      assert.strictEqual(existsSync(path.join(scopeRoot, config)), false, `${config} exists`);
    }
  },
);

Given(
  "the installation record of the {word} scope is rewritten with a schema version this release does not read",
  async function (this: ScenarioWorld, scope: string) {
    const schemaVersion = await rewriteStateWithNewerSchema(this.scopeRoot(scope));
    const state = await readRecordFile(this, scope);
    assert.strictEqual(Reflect.get(state, "schemaVersion"), schemaVersion);
  },
);

// The folder of a scope that has no record yet is made first, so a scope that
// never installed anything can hold the broken record too.
Given(
  "the installation record of the {word} scope is not valid json",
  async function (this: ScenarioWorld, scope: string) {
    const root = extensionRoot(this, scope);
    const file = path.join(root, "state.json");
    await mkdir(root, { recursive: true });
    await writeFile(file, "{");
    assert.strictEqual(await readFile(file, "utf8"), "{");
  },
);

// The record still loads through the link, but its save is refused, so a
// command fails after its ledger ran. The release makes the held directory
// writable again before the sandbox is removed.
Given(
  "the installation record of the {word} scope can be read but no longer saved",
  async function (this: ScenarioWorld, scope: string) {
    const before = await readRecordFile(this, scope);
    const held = await holdInstallationRecordReadOnly(this.scopeRoot(scope));
    this.onRelease(held.release);
    assert.deepStrictEqual(await readRecordFile(this, scope), before);
    this.recordErrorMessage(INSTALLATION_RECORD_SAVE_ERROR_TOKEN, held.saveError);
  },
);

// D-SI-02: what a reset asks of the user for a record it cannot read. Pi can run
// in another project now, so the record is the home folder's and not the
// project scope's.
When(
  "the user moves the installation record of the project in the home folder aside",
  async function (this: ScenarioWorld) {
    const file = path.join(this.tokens.home, ".pi", "pi-claude-marketplace", "state.json");
    await rename(file, `${file}.aside`);
  },
);

When(
  "the user moves the installation record of the {word} scope aside",
  async function (this: ScenarioWorld, scope: string) {
    const file = path.join(extensionRoot(this, scope), "state.json");
    await rename(file, `${file}.aside`);
  },
);

Then(
  "the {word} scope has no installed plugins",
  async function (this: ScenarioWorld, scope: string) {
    const root = extensionRoot(this, scope);
    const resources = path.join(root, "resources");
    const recorded = await recordedPlugins(root);
    assert.deepStrictEqual(
      {
        recorded: recorded.map((plugin) => plugin.id),
        skills: await stagedEntries(path.join(resources, "skills")),
        prompts: await stagedEntries(path.join(resources, "prompts")),
      },
      { recorded: [], skills: [], prompts: [] },
    );
  },
);

Then(
  "the {word} scope stages these skills and prompts:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const resources = path.join(extensionRoot(this, scope), "resources");
    const staged = async (kind: string): Promise<string[][]> =>
      [...(await stagedEntries(path.join(resources, `${kind}s`)))]
        .sort((left, right) => left.localeCompare(right))
        .map((name) => [kind, name]);
    const rows = [...(await staged("skill")), ...(await staged("prompt"))];
    assert.deepStrictEqual([["kind", "name"], ...rows], table.raw());
  },
);

Then(
  "the installation record of the {word} scope holds these plugins:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const recorded = await recordedPlugins(extensionRoot(this, scope));
    const rows = [...recorded]
      .sort((left, right) => left.id.localeCompare(right.id))
      .map((plugin) => [
        plugin.id,
        projectTokens("version", plugin.version, this.tokens),
        String(plugin.enabled),
      ]);
    assert.deepStrictEqual([["id", "version", "enabled"], ...rows], table.raw());
  },
);

Then(
  "the installation record of the {word} scope holds these skills of {string}:",
  async function (this: ScenarioWorld, scope: string, id: string, table: DataTable) {
    const plugin = await recordedPluginOf(this, scope, id);
    assert.deepStrictEqual([["skill"], ...plugin.skills.map((skill) => [skill])], table.raw());
  },
);

// An option field's text: a string as it is, any other value as its JSON.
function optionCell(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}

// One row per option the record holds: its key, then each field the table
// names, empty when the option lacks it. A field the table does not name fails.
Then(
  "the installation record of the {word} scope holds these options of {string}:",
  async function (this: ScenarioWorld, scope: string, id: string, table: DataTable) {
    const fields = (table.raw()[0] ?? []).slice(1);
    const record = await readPluginRecord(this.scopeRoot(scope), id);
    const options = isPlainObject(record.userConfig) ? Object.entries(record.userConfig) : [];
    const rows = options.map(([key, option]: [string, unknown]) => {
      const declared = isPlainObject(option) ? option : {};
      const unnamed = Object.keys(declared).filter((field) => !fields.includes(field));
      assert.deepStrictEqual(unnamed, [], `the option ${key} of ${id} has unnamed fields`);
      return [
        key,
        ...fields.map((field) =>
          Object.hasOwn(declared, field) ? optionCell(Reflect.get(declared, field)) : "",
        ),
      ];
    });
    assert.deepStrictEqual([["option", ...fields], ...rows], table.raw());
  },
);

Then(
  "the installation record of the {word} scope holds these agents of {string}:",
  async function (this: ScenarioWorld, scope: string, id: string, table: DataTable) {
    const plugin = await recordedPluginOf(this, scope, id);
    assert.deepStrictEqual([["agent"], ...plugin.agents.map((agent) => [agent])], table.raw());
  },
);

Then(
  "the installation record of the {word} scope holds no plugins",
  async function (this: ScenarioWorld, scope: string) {
    const recorded = await recordedPlugins(extensionRoot(this, scope));
    assert.deepStrictEqual(
      recorded.map((plugin) => plugin.id),
      [],
    );
  },
);

Then(
  "the installation record of the {word} scope has schema version {int}",
  async function (this: ScenarioWorld, scope: string, schemaVersion: number) {
    const state = await readRecordFile(this, scope);
    assert.strictEqual(Reflect.get(state, "schemaVersion"), schemaVersion);
  },
);

Then(
  "the data directory of {string} in the {word} scope holds these files:",
  async function (this: ScenarioWorld, id: string, scope: string, table: DataTable) {
    assert.deepStrictEqual(await fileRows(pluginDataDirectory(this, scope, id)), table.raw());
  },
);

// A staged SKILL.md records the plugin's root and data directories (D-CF2-02,
// D-CF2-06), so the text shows the sandbox directories as run tokens.
Then(
  "the staged skills directory of the {word} scope holds these files:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const directory = path.join(extensionRoot(this, scope), "resources", "skills");
    const rows = (await fileRows(directory)).map((row) =>
      row.map((cell) => projectTokens("text", cell, this.tokens)),
    );
    assert.deepStrictEqual(rows, table.raw());
  },
);

// The skill file of a staged skill records the plugin root, which for a git
// plugin lies under a clone key that hashes the git host's random port, so the
// step lists every other file of the one skill. The skills a session offers
// show the skill file's description.
Then(
  "the staged skill {string} of the {word} scope holds these supporting files:",
  async function (this: ScenarioWorld, skill: string, scope: string, table: DataTable) {
    const directory = path.join(extensionRoot(this, scope), "resources", "skills", skill);
    const [header = [], ...rows] = await fileRows(directory);
    assert.deepStrictEqual([header, ...rows.filter(([file]) => file !== "SKILL.md")], table.raw());
  },
);

// D-LOC-01: a project-scope install writes nothing outside its project, so the
// user's pi directory holds no `pi-claude-marketplace/project-installs/` record.
Then("the user scope holds no record of project installs", async function (this: ScenarioWorld) {
  await assert.rejects(stat(path.join(extensionRoot(this, "user"), "project-installs")), {
    code: "ENOENT",
  });
});

Then(
  "the agents directory of the {word} scope holds these files:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    assert.deepStrictEqual(await fileRows(agentsDirectory(this, scope)), table.raw());
  },
);

// The file names alone, under a `file` heading: the files step above also
// compares whole texts.
Then(
  "the agents directory of the {word} scope holds these file names:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const names = (await fileRows(agentsDirectory(this, scope))).map(([name]) => [name ?? ""]);
    assert.deepStrictEqual(names, table.raw());
  },
);

Then(
  "the agents directory of the {word} scope holds no files",
  async function (this: ScenarioWorld, scope: string) {
    assert.deepStrictEqual(await readdir(agentsDirectory(this, scope)), []);
  },
);

Then(
  "the agents index of the {word} scope holds these rows:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const indexPath = path.join(extensionRoot(this, scope), "agents-index.json");
    // The extension wrote this file, so its shape is known; the row comparison below checks the values.
    const index = JSON.parse(await readFile(indexPath, "utf8")) as {
      agents: Array<{ generatedName: string; targetPath: string }>;
    };
    const rows = index.agents.map((entry) => [
      entry.generatedName,
      path.basename(entry.targetPath),
    ]);
    assert.deepStrictEqual([["generated name", "target file"], ...rows], table.raw());
  },
);

Then(
  "the {word} scope holds these git clones:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const clones = (await readGitClones(extensionRoot(this, scope), this.gitHost.gitHome)).map(
      (clone) => ({
        clone: clone.clone,
        origin: projectTokens("origin", clone.origin, this.tokens),
        revision:
          clone.revision === undefined
            ? ""
            : projectTokens("revision", clone.revision, this.tokens),
      }),
    );
    const rows = clones
      .sort(
        (left, right) =>
          left.clone.localeCompare(right.clone) ||
          left.origin.localeCompare(right.origin) ||
          left.revision.localeCompare(right.revision),
      )
      .map((clone) => [clone.clone, clone.origin, clone.revision]);
    assert.deepStrictEqual([["clone", "origin", "revision"], ...rows], table.raw());
  },
);

Then("the {word} scope holds no git clones", async function (this: ScenarioWorld, scope: string) {
  assert.deepStrictEqual(await readGitClones(extensionRoot(this, scope), this.gitHost.gitHome), []);
});

// The data directory of every plugin lives under `data`; an absent one holds none.
Then("the {word} scope holds no plugin data", async function (this: ScenarioWorld, scope: string) {
  const directory = path.join(extensionRoot(this, scope), "data");
  const entries = existsSync(directory) ? await readdir(directory) : [];
  assert.deepStrictEqual(entries, []);
});

Then(
  "the installation record of the {word} scope gives {string} the provenance {string}",
  async function (this: ScenarioWorld, scope: string, id: string, provenance: string) {
    const record = await readPluginRecord(this.scopeRoot(scope), id);
    assert.strictEqual(record.provenance, provenance);
  },
);
