/**
 * @fileoverview Steps about the reset verb: the user's own saved workflow file
 * in the project, which a reset keeps with its bytes, and the scope's
 * extension folder, where the steps plant a file in the shared data and a
 * leftover file before the reset, then list what the reset left there
 * (RST-02, RST-04, D-NBC-02), or which they replace with a symbolic link
 * that the reset refuses to follow (NFR-10).
 *
 * The text of each step names the reset, so no other verb module defines the
 * same text (D-08).
 */

import assert from "node:assert/strict";
import { lstat, mkdir, readdir, readFile, rm, symlink } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { writeScenarioFile } from "../../lib/scenario-file.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// The project's saved workflows directory, where the workflow engine reads
// the user's workflows beside the ones an install saves.
function savedWorkflowsDirectory(world: ScenarioWorld): string {
  return path.join(world.tokens.projectDir, ".pi", "workflows", "saved");
}

// The folder where the extension keeps everything it writes for the scope.
function extensionFolder(world: ScenarioWorld, scope: string): string {
  return path.join(world.scopeRoot(scope), "pi-claude-marketplace");
}

// The data that every plugin of the scope shares, which a reset always keeps.
function sharedData(world: ScenarioWorld, scope: string): string {
  return path.join(extensionFolder(world, scope), "data", "_shared");
}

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
    const entries = await readdir(folder, { recursive: true, withFileTypes: true });
    const listed = entries
      .map((entry) => {
        const relative = path.relative(folder, path.join(entry.parentPath, entry.name));
        const shown = relative.split(path.sep).join("/");
        return entry.isDirectory() ? `${shown}/` : shown;
      })
      .sort((left, right) => left.localeCompare(right));
    assert.deepStrictEqual([["entry"], ...listed.map((entry) => [entry])], table.raw());
  },
);
