/**
 * @fileoverview Steps about the project directory of the session, the folder
 * Pi runs in: a git repository in it, and whether it holds any file or a named one. A git
 * repository in it is made with the suite's hermetic git, so the developer's
 * git configuration never reaches it.
 *
 * The release removes the repository data the step made. The reset of the
 * next scenario empties the project as well, which also removes what a
 * companion added to the repository, such as a worktree of the workflow
 * engine.
 */

import assert from "node:assert/strict";
import { readdir, readFile, realpath, rm, stat, symlink } from "node:fs/promises";
import path from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import { runGit } from "../lib/hermetic-git.ts";

import type { ScenarioWorld } from "../support/world.ts";

Given("the project is a git repository with one commit", async function (this: ScenarioWorld) {
  const { projectDir, home } = this.tokens;
  await runGit(projectDir, home, "init", "-q");
  this.onRelease(() => rm(path.join(projectDir, ".git"), { recursive: true, force: true }));
  await runGit(projectDir, home, "commit", "-q", "--allow-empty", "-m", "start");
  assert.strictEqual(await runGit(projectDir, home, "rev-list", "--count", "HEAD"), "1");
});

Given(
  "the project link {string} points to {string}",
  async function (this: ScenarioWorld, name: string, target: string) {
    const root = await realpath(this.tokens.projectDir);
    const destination = await realpath(path.join(root, target));
    assert.strictEqual(path.basename(name), name);
    assert.ok(destination.startsWith(root + path.sep));
    const link = path.join(root, name);
    await symlink(destination, link, (await stat(destination)).isDirectory() ? "dir" : "file");
    assert.strictEqual(await realpath(link), destination);
  },
);

// WR-05: each scenario's reset empties the project, so a project that is
// empty after a command shows that the command left nothing in it.
Then("the project directory is empty", async function (this: ScenarioWorld) {
  assert.deepStrictEqual(await readdir(this.tokens.projectDir), []);
});

Then("the project has no file {string}", async function (this: ScenarioWorld, name: string) {
  await assert.rejects(readFile(path.join(this.tokens.projectDir, name)), { code: "ENOENT" });
});
