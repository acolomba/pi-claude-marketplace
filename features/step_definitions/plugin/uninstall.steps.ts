/**
 * @fileoverview Steps about plugin uninstall and reinstall: what each leaves of a plugin's data directory.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

import { Then } from "@cucumber/cucumber";

import type { ScenarioWorld } from "../../support/world.ts";

/** The directory of a scope that holds the saved data of a plugin, and that of its marketplace. */
function dataDirectories(world: ScenarioWorld, id: string, scope: string) {
  const match = /^(?<plugin>[^/\\@]+)@(?<marketplace>[^/\\@]+)$/u.exec(id);
  const { plugin, marketplace } = match?.groups ?? {};
  if (plugin === undefined || marketplace === undefined) {
    assert.fail(`${id} is not a plugin@marketplace id`);
  }

  const parent = path.join(world.scopeRoot(scope), "pi-claude-marketplace", "data", marketplace);
  return { parent, directory: path.join(parent, plugin) };
}

Then(
  "the uninstall/reinstall/prune has removed the data directory of {string} from the {word} scope",
  async function (this: ScenarioWorld, id: string, scope: string) {
    const { parent, directory } = dataDirectories(this, id, scope);
    assert.ok((await stat(parent)).isDirectory(), `${parent} is not a directory`);
    await assert.rejects(stat(directory), { code: "ENOENT" }, `${directory} still exists`);
  },
);

Then(
  "the uninstall/reinstall/prune has {word} the file {string} with the text {string} of {string} in the {word} scope",
  async function (
    this: ScenarioWorld,
    fate: string,
    name: string,
    text: string,
    id: string,
    scope: string,
  ) {
    const { parent, directory } = dataDirectories(this, id, scope);
    assert.ok(existsSync(parent), `${parent} does not exist`);
    if (fate === "deleted") {
      assert.ok(!existsSync(directory), `${directory} still exists`);
      return;
    }

    assert.equal(fate, "kept");
    const file = path.join(directory, name);
    assert.ok(existsSync(file), `${file} does not exist`);
    assert.equal(await readFile(file, "utf8"), text);
  },
);
