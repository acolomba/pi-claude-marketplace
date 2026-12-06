/**
 * @fileoverview Steps about the reset verb: the user's own saved workflow file
 * in the project, which a reset keeps with its bytes (RST-02).
 *
 * The text of each step names the reset, so no other verb module defines the
 * same text (D-08).
 */

import assert from "node:assert/strict";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import { writeScenarioFile } from "../../lib/scenario-file.ts";

import type { ScenarioWorld } from "../../support/world.ts";

// The project's saved workflows directory, where the workflow engine reads
// the user's workflows beside the ones an install saves.
function savedWorkflowsDirectory(world: ScenarioWorld): string {
  return path.join(world.tokens.projectDir, ".pi", "workflows", "saved");
}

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
