/**
 * @fileoverview The instructions and saved notes that a child gets at startup.
 */

import assert from "node:assert/strict";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { numberedModelCall } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

async function writeFixture(world: ScenarioWorld, file: string, text: string): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
  world.onRelease(() => rm(file, { force: true }));
  assert.strictEqual(await readFile(file, "utf8"), text);
}

Given(
  "the user and project instructions read {string} and {string} and git has an untracked file named {string}",
  async function (this: ScenarioWorld, user: string, project: string, file: string) {
    const { agentDir, projectDir } = this.tokens;
    await writeFixture(this, path.join(agentDir, "AGENTS.md"), user);
    await writeFixture(this, path.join(projectDir, "AGENTS.md"), project);
    await writeFixture(this, path.join(projectDir, file), "");
  },
);

Given(
  "the agent {string} has the user note {string} and the project note {string}",
  async function (this: ScenarioWorld, agent: string, user: string, project: string) {
    const { agentDir, projectDir } = this.tokens;
    const file = path.join("agent-memory", agent, "MEMORY.md");
    await writeFixture(this, path.join(agentDir, file), user);
    await writeFixture(this, path.join(projectDir, ".pi", file), project);
  },
);

Then(
  "the system prompt of model call {int} has these counts of the given texts:",
  function (this: ScenarioWorld, number: number, table: DataTable) {
    const { systemPrompt } = numberedModelCall(this.requireTurn().logs, number);
    const counts = table.rows().map(([text]) => {
      assert.ok(text);
      return [text, String(systemPrompt.split(text).length - 1)];
    });
    assert.deepStrictEqual([["text", "count"], ...counts], table.raw());
  },
);
