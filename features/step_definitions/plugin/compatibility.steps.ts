/**
 * @fileoverview Steps about plugins whose support changes: a new revision of a
 * git plugin repository that changes what Pi can install, and what a partial
 * installation leaves out.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";

import { Then, When } from "@cucumber/cucumber";

import { runGit } from "../../lib/hermetic-git.ts";
import { pushPluginFile } from "../../lib/mcp-verdict-git.ts";

import type { ScenarioWorld } from "../../support/world.ts";

When(
  "the git repository {string} adds this file {string} to the plugin {string}:",
  async function (this: ScenarioWorld, name: string, file: string, plugin: string, text: string) {
    const pushed = await pushPluginFile(this.requireGitRepository(name), plugin, file, text);
    const { bareRepository, gitHome } = pushed.repository;
    this.recordGitRepository(pushed.repository);
    assert.equal(
      await runGit(bareRepository, gitHome, "show", "main:" + pushed.pushedPath),
      text.trim(),
    );
  },
);

Then(
  "the {word} scope stages no hooks and writes no mcp servers",
  function (this: ScenarioWorld, scope: string) {
    const files = ["pi-claude-marketplace/hooks", "mcp-adapter.json"];
    const written = files.filter((file) => existsSync(path.join(this.scopeRoot(scope), file)));
    assert.deepStrictEqual(written, []);
  },
);
