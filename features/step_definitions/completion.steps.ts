/** @fileoverview Steps that capture and compare complete plugin command completion sets. */

import assert from "node:assert/strict";

import { type DataTable, Given, Then, When } from "@cucumber/cucumber";

import { type PluginCompletion, pluginCompletions } from "../lib/plugin-completions.ts";

import type { ScenarioWorld } from "../support/world.ts";

async function requestCompletions(
  world: ScenarioWorld,
  prefix: string,
): Promise<readonly PluginCompletion[]> {
  return pluginCompletions(prefix, world.tokens.projectDir, await world.runningMcpImplementation());
}

Given(
  "the user has requested plugin completions for {string}, which had no suggestions",
  async function (this: ScenarioWorld, prefix: string): Promise<void> {
    assert.deepStrictEqual(await requestCompletions(this, prefix), []);
  },
);

When(
  "the user requests plugin completions for {string}",
  async function (this: ScenarioWorld, prefix: string): Promise<void> {
    this.recordCompletions(prefix, await requestCompletions(this, prefix));
  },
);

Then(
  "the plugin completion set for {string} contains these suggestions:",
  function (this: ScenarioWorld, prefix: string, table: DataTable): void {
    const rows = this.completionsFor(prefix).map(({ label, value, description }) => [
      label,
      JSON.stringify(value),
      description ?? "",
    ]);
    assert.deepStrictEqual([["label", "value", "description"], ...rows], table.raw());
    this.markCompletionsCompared(prefix);
  },
);

Then(
  "the plugin completion set for {string} has no suggestions",
  function (this: ScenarioWorld, prefix: string): void {
    assert.deepStrictEqual(this.completionsFor(prefix), []);
    this.markCompletionsCompared(prefix);
  },
);
