/**
 * @fileoverview Steps about plugins whose support changes: a new revision of a
 * git plugin repository that changes what Pi can install.
 */

import assert from "node:assert/strict";

import { When } from "@cucumber/cucumber";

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
