/**
 * @fileoverview Writes an agent with carriage returns and reads the skills
 * in the agent's system prompt.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { writePublishedPluginFile } from "../../lib/published-marketplace.ts";
import { projectTokens } from "../../lib/run-tokens.ts";
import { numberedModelCall } from "../../lib/scripted-model/script.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the published plugin {string} of the marketplace {string} has the agent file {string} with lone carriage returns between these lines:",
  async function (this: ScenarioWorld, plugin: string, name: string, file: string, text: string) {
    const source = text.replaceAll("\n", "\r");
    const target = await writePublishedPluginFile(
      this.requirePublished(name),
      plugin,
      path.join("agents", file),
      source,
    );
    assert.strictEqual(await readFile(target, "utf8"), source);
  },
);

Then(
  "the agent's model call {int} has these preloaded skills and their first lines:",
  function (this: ScenarioWorld, number: number, table: DataTable) {
    const { systemPrompt } = numberedModelCall(this.requireTurn().logs, number);
    const sections = projectTokens("text", systemPrompt, this.tokens)
      .split("Base directory for this skill: ")
      .slice(1);
    const skills = sections.map((section) => {
      const [directory, , first] = section.split("\n");
      return [directory, first];
    });
    assert.deepStrictEqual([["directory", "first line"], ...skills], table.raw());
  },
);
