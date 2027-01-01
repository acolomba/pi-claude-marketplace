/**
 * @fileoverview Steps about the reset verb: the user's own saved workflow file
 * in the project, which a reset keeps with its bytes, and the scope's
 * extension folder, where the steps plant a file in the shared data and a
 * leftover file before the reset, then list what the reset left there
 * (RST-02, RST-04, D-NBC-02), or which they replace with a symbolic link
 * that the reset refuses to follow (NFR-10). They also plant the former saved
 * workflows directory of the project as releases 0.20.0 to 0.21.0 left it,
 * with the workflows the installation record names and a file of the user's,
 * then read what the reset left there (RST-05, D-LOC-01). Last, they remember
 * what a scope holds before the reset, its records, base config, staged
 * artifacts, agent files, saved workflows, and adapter servers, and compare
 * it after, so a reset that turns the scope into what a fresh install gave
 * shows nothing changed (RST-05, RST-06).
 *
 * The text of each step names the reset, so no other verb module defines the
 * same text (D-08).
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import {
  link as hardLink,
  lstat,
  mkdir,
  readdir,
  readFile,
  rename,
  rm,
  symlink,
} from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { jsonObject, rewriteStateAsRelease } from "../../lib/earlier-version-state.ts";
import {
  formerSavedWorkflowsDirectory,
  plantFormerSavedWorkflows,
} from "../../lib/former-saved-workflows.ts";
import { waitForPickerSettlement } from "../../lib/plugin-picker.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { writeScenarioFile } from "../../lib/scenario-file.ts";

import type { ScenarioWorld, ScopeInventory } from "../../support/world.ts";

// One entry under a folder: its `/`-separated path, with a `/` after a
// directory's, and its absolute path.
interface FolderEntry {
  readonly shown: string;
  readonly file: string;
  readonly isDirectory: boolean;
}

function byText(left: string, right: string): number {
  return left.localeCompare(right);
}

// The project's saved workflows directory, where the workflow engine reads
// the user's workflows beside the ones an install saves.
function savedWorkflowsDirectory(world: ScenarioWorld): string {
  return path.join(world.tokens.projectDir, ".pi", "workflows", "saved");
}

// The saved workflows directory of the scope: the project's, or the
// workflow engine's own for the user scope.
function scopeSavedWorkflowsDirectory(world: ScenarioWorld, scope: string): string {
  return scope === "project"
    ? savedWorkflowsDirectory(world)
    : path.join(world.tokens.agentDir, "workflows", "saved");
}

// The file names in `directory`, sorted, or none when it does not exist.
async function fileNames(directory: string): Promise<readonly string[]> {
  return existsSync(directory) ? (await readdir(directory)).sort(byText) : [];
}

// The file names in the former saved workflows directory of the project, sorted.
async function formerSavedWorkflowFiles(world: ScenarioWorld): Promise<readonly string[]> {
  return fileNames(
    await formerSavedWorkflowsDirectory(world.tokens.agentDir, world.tokens.projectDir),
  );
}

// Every entry under `folder`, at any depth, shown by its path inside `base`,
// in path order, or none when `folder` does not exist.
async function folderEntries(base: string, folder: string): Promise<readonly FolderEntry[]> {
  if (!existsSync(folder)) {
    return [];
  }

  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  return entries
    .map((entry): FolderEntry => {
      const file = path.join(entry.parentPath, entry.name);
      const relative = path.relative(base, file).split(path.sep).join("/");
      const isDirectory = entry.isDirectory();
      return { shown: isDirectory ? `${relative}/` : relative, file, isDirectory };
    })
    .sort((left, right) => byText(left.shown, right.shown));
}

// The folder where the extension keeps everything it writes for the scope.
function extensionFolder(world: ScenarioWorld, scope: string): string {
  return path.join(world.scopeRoot(scope), "pi-claude-marketplace");
}

// The marketplace names of the scope's `state.json`, which must exist, and
// each plugin record as `<id> enabled <value>`, each list sorted.
async function recordedInstallations(
  world: ScenarioWorld,
  scope: string,
): Promise<Pick<ScopeInventory, "marketplaces" | "plugins">> {
  const file = path.join(extensionFolder(world, scope), "state.json");
  const state = jsonObject(JSON.parse(await readFile(file, "utf8")), file);
  const marketplaces = Object.entries(jsonObject(state.marketplaces, file));
  const plugins = marketplaces.flatMap(([marketplace, record]) =>
    Object.entries(jsonObject(jsonObject(record, file).plugins, file)).map(
      ([plugin, pluginRecord]) =>
        `${plugin}@${marketplace} enabled ${JSON.stringify(jsonObject(pluginRecord, file).enabled)}`,
    ),
  );
  return {
    marketplaces: marketplaces.map(([name]) => name).sort(byText),
    plugins: plugins.sort(byText),
  };
}

// Each entry under the extension's `resources/` and `hooks/` folders of the
// scope, a file beside its bytes in base64.
async function stagedArtifacts(world: ScenarioWorld, scope: string): Promise<readonly string[]> {
  const folder = extensionFolder(world, scope);
  const entries = [
    ...(await folderEntries(folder, path.join(folder, "resources"))),
    ...(await folderEntries(folder, path.join(folder, "hooks"))),
  ];
  return Promise.all(
    entries.map(async (entry) =>
      entry.isDirectory
        ? entry.shown
        : `${entry.shown} ${(await readFile(entry.file)).toString("base64")}`,
    ),
  );
}

// The server names of the scope's `mcp-adapter.json`, none when it does not exist.
async function adapterServerNames(world: ScenarioWorld, scope: string): Promise<readonly string[]> {
  const file = path.join(world.scopeRoot(scope), "mcp-adapter.json");
  if (!existsSync(file)) {
    return [];
  }

  const servers = jsonObject(JSON.parse(await readFile(file, "utf8")), file).mcpServers;
  return servers === undefined ? [] : Object.keys(jsonObject(servers, file)).sort(byText);
}

// What a reset must rebuild in the scope (RST-05, RST-06).
async function scopeInventory(world: ScenarioWorld, scope: string): Promise<ScopeInventory> {
  const config = path.join(world.scopeRoot(scope), "claude-plugins.json");
  return {
    ...(await recordedInstallations(world, scope)),
    config: existsSync(config) ? await readFile(config, "utf8") : undefined,
    artifacts: await stagedArtifacts(world, scope),
    agents: await fileNames(path.join(world.scopeRoot(scope), "agents")),
    workflows: await fileNames(scopeSavedWorkflowsDirectory(world, scope)),
    adapterServers: await adapterServerNames(world, scope),
  };
}

Given(
  "the local config links to a file outside the project scope before the reset",
  async function (this: ScenarioWorld) {
    const root = this.scopeRoot("project");
    const link = path.join(root, "claude-plugins.local.json");
    const target = path.join(root, "..", "outside.json");
    await rename(link, target);
    await symlink(target, link);
    this.onRelease(() => rm(link, { force: true }));
    this.onRelease(() => rm(target, { force: true }));
    assert.strictEqual((await lstat(link)).isSymbolicLink(), true);
  },
);

When(
  "the user moves the local config back into the project scope after the failed reset",
  async function (this: ScenarioWorld) {
    const root = this.scopeRoot("project");
    await rename(
      path.join(root, "..", "outside.json"),
      path.join(root, "claude-plugins.local.json"),
    );
  },
);

// The data that every plugin of the scope shares, which a reset always keeps.
function sharedData(world: ScenarioWorld, scope: string): string {
  return path.join(extensionFolder(world, scope), "data", "_shared");
}

Given(
  "the project and user scopes share a hard-linked data file before the reset",
  async function (this: ScenarioWorld) {
    const project = path.join(extensionFolder(this, "project"), "data", "one");
    const user = path.join(extensionFolder(this, "user"), "data", "two");
    await mkdir(path.dirname(project), { recursive: true });
    await mkdir(path.dirname(user), { recursive: true });
    await writeScenarioFile(this, project, "Saved.");
    await hardLink(project, user);
    this.onRelease(() => rm(user, { force: true }));
    assert.strictEqual((await lstat(user)).nlink, 2);
  },
);

Given(
  "the shared data of the {word} scope holds the file {string} with the text {string} before the reset",
  async function (this: ScenarioWorld, scope: string, name: string, text: string) {
    const directory = sharedData(this, scope);
    await mkdir(directory, { recursive: true });
    await writeScenarioFile(this, path.join(directory, name), text);
  },
);

Given(
  "the extension folder of the {word} scope holds the leftover file {string} before the reset",
  async function (this: ScenarioWorld, scope: string, name: string) {
    await writeScenarioFile(this, path.join(extensionFolder(this, scope), name), "Left over.");
  },
);

// A folder that a cloned repository can commit as a link, such as one to a
// folder of the repository the reset must not touch (NFR-10).
Given(
  "the extension folder of the {word} scope is a symbolic link to the folder {string} beside it, which holds the file {string} with the text {string}",
  async function (this: ScenarioWorld, scope: string, folder: string, name: string, text: string) {
    const target = path.join(this.scopeRoot(scope), folder);
    const link = extensionFolder(this, scope);
    await mkdir(target, { recursive: true });
    await writeScenarioFile(this, path.join(target, name), text);
    await symlink(folder, link);
    this.onRelease(() => rm(link, { force: true }));
    assert.strictEqual((await lstat(link)).isSymbolicLink(), true);
  },
);

Given(
  "the user has saved the workflow file {string} with the text {string} in the project before the reset",
  async function (this: ScenarioWorld, name: string, text: string) {
    const directory = savedWorkflowsDirectory(this);
    await mkdir(directory, { recursive: true });
    await writeScenarioFile(this, path.join(directory, name), text);
  },
);

Given(
  "the former saved workflows directory of the project holds the workflows the installation record names, and the user's file {string} with the text {string}, before the reset",
  async function (this: ScenarioWorld, name: string, text: string) {
    const names = await plantFormerSavedWorkflows({
      world: this,
      scopeRoot: this.scopeRoot("project"),
      agentDir: this.tokens.agentDir,
      projectDir: this.tokens.projectDir,
      userFile: name,
      userText: text,
    });
    const planted = [...names.map((workflow) => `${workflow}.json`), name];
    assert.deepStrictEqual(await formerSavedWorkflowFiles(this), planted.sort(byText));
  },
);

Given(
  "what the {word} scope holds is remembered before the reset",
  async function (this: ScenarioWorld, scope: string) {
    this.rememberedScopeInventories.set(scope, await scopeInventory(this, scope));
  },
);

Given(
  "the installation record of the project scope is rewritten with a nonnumeric schema version before the reset",
  async function (this: ScenarioWorld) {
    const file = path.join(extensionFolder(this, "project"), "state.json");
    const state = jsonObject(JSON.parse(await readFile(file, "utf8")), file);
    const replacement = { ...state, schemaVersion: "unrecognized" };
    await writeScenarioFile(this, file + ".tmp", JSON.stringify(replacement));
    await rename(file + ".tmp", file);
    assert.deepStrictEqual(JSON.parse(await readFile(file, "utf8")), replacement);
  },
);

When(
  "another session prepares these installation records before reset:",
  async function (this: ScenarioWorld, table: DataTable) {
    const [records] = table.hashes();
    assert.ok(records);
    for (const [scope, generation] of Object.entries(records)) {
      if (generation === "earlier") {
        const original = await readFile(
          path.join(extensionFolder(this, scope), "state.json"),
          "utf8",
        );
        await writeScenarioFile(this, path.join(this.tokens.home, scope + ".before"), original);
        await rewriteStateAsRelease({ scopeRoot: this.scopeRoot(scope), release: "0.23.0" });
      } else {
        assert.equal(generation, "current");
      }
    }
  },
);

When(
  "another session damages this project file before reset:",
  async function (this: ScenarioWorld, table: DataTable) {
    const file = table.rows()[0]?.[0];
    assert.ok(file);
    const root =
      file === "state.json" ? extensionFolder(this, "project") : this.scopeRoot("project");
    await writeScenarioFile(this, path.join(root, file + ".tmp"), '{"PRIVATE8":');
    await rename(path.join(root, file + ".tmp"), path.join(root, file));
  },
);

When(
  "another session changes the reset target by {string}",
  async function (this: ScenarioWorld, change: string) {
    const folder = extensionFolder(this, "project");
    const state = path.join(folder, "state.json");
    switch (change) {
      case "repairing the record":
        await rename(path.join(this.tokens.home, "project.before"), state);
        break;
      case "downgrading user":
        await rewriteStateAsRelease({ scopeRoot: this.scopeRoot("user"), release: "0.23.0" });
        break;
      case "adding data":
        await writeScenarioFile(this, path.join(folder, "data", "late"), "New data.");
        break;
      case "changing the declarations":
        await rm(path.join(this.scopeRoot("project"), "claude-plugins.json"));
        break;
      default: {
        assert.equal(change, "replacing a plugin");
        const original = await readFile(state, "utf8");
        const changed = original.replaceAll('"app"', '"another"');
        assert.notEqual(changed, original);
        await writeScenarioFile(this, state + ".tmp", changed);
        await rename(state + ".tmp", state);
      }
    }
  },
);

When("the user confirms the reset twice in one burst", async function (this: ScenarioWorld) {
  const tui = this.requireTuiSession();
  const mark = tui.markOutput();
  tui.typeText("\r\r");
  await tui.waitForScreen(
    (lines, output) =>
      output.length > mark && lines.some((line) => line.includes("Resetting User scope")),
    10000,
    "Reset in progress",
  );
  await waitForPickerSettlement(tui);
});

When(
  "the user moves the {word} installation record to the home folder before the reset",
  async function (this: ScenarioWorld, scope: string) {
    const backup = path.join(this.tokens.home, "state.json");
    assert.equal(existsSync(backup), false);
    await rename(path.join(extensionFolder(this, scope), "state.json"), backup);
    this.onRelease(() => rm(backup, { force: true }));
  },
);

When(
  "the user reloads pi in the same terminal after the reset",
  async function (this: ScenarioWorld) {
    await this.requireTuiSession().reload();
  },
);

Then(
  "pi's terminal shows this startup warning and refusal before the reset:",
  async function (this: ScenarioWorld, expected: string) {
    const tui = this.requireTuiSession();
    await tui.waitForText("scope refused:", 10_000);
    assert.doesNotMatch(tui.text, /Search plugins…|Plugin browser/u);
    const lines = tui.screenLines().map((line) => line.trim());
    const notices = lines
      .join("\n")
      .split(/\n{2,}/u)
      .filter((block) => /scope (?:skipped|refused):/u.test(block))
      .map((block) => projectTokens("", block.replaceAll("\n", " "), this.tokens));
    assert.deepStrictEqual(notices, expected.split("\n"));
  },
);

Then(
  "the reset has {word} the notes of {string} in the {word} scope",
  async function (this: ScenarioWorld, effect: string, id: string, scope: string) {
    const [plugin, marketplace] = id.split("@");
    assert.ok(plugin && marketplace);
    const folder = path.join(extensionFolder(this, scope), "data", marketplace, plugin);
    assert.ok(effect === "kept" || effect === "deleted");
    assert.deepEqual(await fileNames(folder), effect === "kept" ? ["notes.txt"] : []);
    if (effect === "kept") {
      assert.equal(await readFile(path.join(folder, "notes.txt"), "utf8"), "Saved.");
    }
  },
);

Then(
  "the reset has left the {word} installation record in the home folder unchanged",
  async function (this: ScenarioWorld, scope: string) {
    const files = this.rememberedScopeFiles.get(scope);
    assert.ok(files);
    const original = new Map(files).get(path.join("pi-claude-marketplace", "state.json"));
    assert.ok(original);
    assert.equal(await readFile(path.join(this.tokens.home, "state.json"), "base64"), original);
  },
);

Then(
  "the reset has kept the user's workflow file {string} with the text {string} in the project",
  async function (this: ScenarioWorld, name: string, text: string) {
    const file = path.join(savedWorkflowsDirectory(this), name);
    assert.strictEqual(await readFile(file, "utf8"), text);
  },
);

Then(
  "the reset has kept the file {string} with the text {string} in the shared data of the {word} scope",
  async function (this: ScenarioWorld, name: string, text: string, scope: string) {
    const file = path.join(sharedData(this, scope), name);
    assert.strictEqual(await readFile(file, "utf8"), text);
  },
);

// Every entry under the extension folder, at any depth, by its `/`-separated
// path inside the folder, with a `/` after a directory's path.
Then(
  "the reset has left these entries in the extension folder of the {word} scope:",
  async function (this: ScenarioWorld, scope: string, table: DataTable) {
    const folder = extensionFolder(this, scope);
    const listed = await folderEntries(folder, folder);
    assert.deepStrictEqual([["entry"], ...listed.map((entry) => [entry.shown])], table.raw());
  },
);

Then(
  "the reset has left only the user's file {string} with the text {string} in the former saved workflows directory of the project",
  async function (this: ScenarioWorld, name: string, text: string) {
    assert.deepStrictEqual(await formerSavedWorkflowFiles(this), [name]);
    const directory = await formerSavedWorkflowsDirectory(
      this.tokens.agentDir,
      this.tokens.projectDir,
    );
    assert.strictEqual(await readFile(path.join(directory, name), "utf8"), text);
  },
);

Then(
  "the {word} scope holds what it held before the reset",
  async function (this: ScenarioWorld, scope: string) {
    const remembered = this.rememberedScopeInventories.get(scope);
    assert.ok(remembered !== undefined, `what the ${scope} scope held was not remembered`);
    assert.deepStrictEqual(await scopeInventory(this, scope), remembered);
  },
);
