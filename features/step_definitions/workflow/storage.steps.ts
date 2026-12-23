/**
 * @fileoverview Steps about where an install saves a plugin's workflows: the
 * project's own saved workflows directory, the files there that an operation
 * must leave alone (WISO-02), there and in the home folder's project while Pi
 * runs in another project (WISO-03), the file a stopped enable left there
 * (WISO-06), the links that can redirect it (D-SI-02), and the user's workflow
 * directory, which a project install leaves alone (D-LOC-01) and which keeps its
 * own copy of a workflow both scopes install (WISO-06).
 *
 * The profile Pi runs with `PI_CODING_AGENT_DIR` set to the sandbox agent
 * directory, so the workflow engine's directory of the user is
 * `<agent dir>/workflows`. A Pi that runs with the variable unset has the
 * user's directory at `.pi/workflows` under the sandbox home.
 */

import assert from "node:assert/strict";
import {
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  stat,
  symlink,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import type { ScenarioWorld } from "../../support/world.ts";

// Every file under `dir`, relative to it with `/` separators; none when `dir`
// does not exist.
async function filesUnder(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    return entries
      .filter((entry) => !entry.isDirectory())
      .map((entry) => path.relative(dir, path.join(entry.parentPath, entry.name)))
      .map((file) => file.split(path.sep).join("/"))
      .sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

// The saved workflows directory of the project in the sandbox home, whatever
// folder Pi runs in. It is the user's too while PI_CODING_AGENT_DIR is unset.
function homeSavedDirectory(world: ScenarioWorld): string {
  return path.join(world.tokens.home, ".pi", "workflows", "saved");
}

function projectSavedDirectory(world: ScenarioWorld): string {
  return path.join(projectWorkflowsFolder(world), "saved");
}

function projectWorkflowsFolder(world: ScenarioWorld): string {
  return path.join(world.tokens.projectDir, ".pi", "workflows");
}

// Every file in the saved workflows directory `dir`, with its bytes.
async function savedWorkflows(dir: string): Promise<ReadonlyMap<string, Buffer>> {
  const files = await filesUnder(dir);
  return new Map(
    await Promise.all(
      files.map(async (file) => [file, await readFile(path.join(dir, file))] as const),
    ),
  );
}

function missingWorkflowsFolder(world: ScenarioWorld): string {
  return path.join(world.tokens.home, "missing-workflows");
}

// A cloned repository can commit such a link (WISO-01).
Given(
  "this project's .pi\\/workflows folder is a symbolic link to the user's workflow folder",
  async function (this: ScenarioWorld) {
    const target = path.join(this.tokens.home, ".pi", "workflows");
    const link = projectWorkflowsFolder(this);
    await mkdir(target, { recursive: true });
    await symlink(target, link);
    assert.strictEqual(await realpath(link), await realpath(target));
  },
);

// WISO-01: whether the two workflow folders are one cannot be told, so their
// relation is uncertain.
Given(
  "this project's .pi\\/workflows folder is a symbolic link to a folder that does not exist",
  async function (this: ScenarioWorld) {
    const link = projectWorkflowsFolder(this);
    await symlink(missingWorkflowsFolder(this), link);
    assert.strictEqual((await lstat(link)).isSymbolicLink(), true);
    await assert.rejects(stat(link), { code: "ENOENT" });
  },
);

// WISO-02: no record names the file, so it is the user's own.
Given(
  "the user has saved the workflow file {string} in the project by hand, with this text:",
  async function (this: ScenarioWorld, file: string, text: string) {
    const dir = projectSavedDirectory(this);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, file), text, { flag: "wx" });
  },
);

// WISO-06: an enable places the workflow before it saves its record, so one that
// stops in between leaves a file that only a disabled record names.
Given(
  "an enable that stopped early has left the workflow file {string} in the project",
  async function (this: ScenarioWorld, file: string) {
    const envelope = { name: path.basename(file, ".json"), description: "", script: "return 1;" };
    const dir = projectSavedDirectory(this);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, file), JSON.stringify(envelope), { flag: "wx" });
  },
);

Given(
  "the saved workflow files of the project are remembered",
  async function (this: ScenarioWorld) {
    const files = await savedWorkflows(projectSavedDirectory(this));
    assert.notStrictEqual(files.size, 0);
    this.rememberedSavedWorkflows = files;
  },
);

Then(
  "the folder that this project's .pi\\/workflows link names still does not exist",
  async function (this: ScenarioWorld) {
    await assert.rejects(lstat(missingWorkflowsFolder(this)), { code: "ENOENT" });
  },
);

Then(
  "the saved workflows directory of the project holds these files:",
  async function (this: ScenarioWorld, table: DataTable) {
    const files = await filesUnder(projectSavedDirectory(this));
    assert.deepStrictEqual([["file"], ...files.map((file) => [file])], table.raw());
  },
);

Then(
  "the saved workflows directory of the project holds no files",
  async function (this: ScenarioWorld) {
    assert.deepStrictEqual(await filesUnder(projectSavedDirectory(this)), []);
  },
);

// WISO-03: the whole text, so a file that another scope's operation replaced
// fails here, even when its name is the same.
Then(
  "the saved workflow file {string} of the project holds this text:",
  async function (this: ScenarioWorld, file: string, text: string) {
    const saved = await readFile(path.join(projectSavedDirectory(this), file), "utf8");
    assert.strictEqual(saved, `${text}\n`);
  },
);

// WISO-06: a Pi with PI_CODING_AGENT_DIR set keeps the user's workflows in its
// agent folder.
Then(
  "the saved workflow file {string} of the user holds this text:",
  async function (this: ScenarioWorld, file: string, text: string) {
    const directory = path.join(this.tokens.agentDir, "workflows", "saved");
    assert.strictEqual(await readFile(path.join(directory, file), "utf8"), `${text}\n`);
  },
);

Then("the saved workflow files of the project are unchanged", async function (this: ScenarioWorld) {
  assert.ok(this.rememberedSavedWorkflows !== undefined, "no saved workflows were remembered");
  assert.deepStrictEqual(
    await savedWorkflows(projectSavedDirectory(this)),
    this.rememberedSavedWorkflows,
  );
});

// WISO-03: the files were remembered while Pi ran in the home folder, and Pi
// runs in another project now.
Then(
  "the saved workflow files of the project in the home folder are unchanged",
  async function (this: ScenarioWorld) {
    assert.ok(this.rememberedSavedWorkflows !== undefined, "no saved workflows were remembered");
    assert.deepStrictEqual(
      await savedWorkflows(homeSavedDirectory(this)),
      this.rememberedSavedWorkflows,
    );
  },
);

// A saved workflow sits under a `saved` directory, the user's own or one of a
// project, and a staged one under this extension's staging directory.
Then(
  "the user's workflow directory holds no saved or staged workflows",
  async function (this: ScenarioWorld) {
    const files = await filesUnder(path.join(this.tokens.agentDir, "workflows"));
    assert.deepStrictEqual(
      files.filter((file) =>
        file
          .split("/")
          .some((segment) => segment === "saved" || segment === ".pi-claude-marketplace-staging"),
      ),
      [],
    );
  },
);
