/**
 * @fileoverview Steps about a skill's own hooks: the skill of a published
 * plugin whose frontmatter declares hooks that each record their runs, and
 * may hold more keys.
 */

import { type DataTable, Given } from "@cucumber/cucumber";

import { parseRecordingHooks, publishSkillRecordingHooks } from "../../lib/hook-files.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the published plugin {string} of the marketplace {string} has the skill {string} with these hooks, each recording its runs:",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    skill: string,
    table: DataTable,
  ) {
    const hooks = parseRecordingHooks(table.raw(), this.httpHookServer?.origin);
    await publishSkillRecordingHooks(this.requirePublished(name), plugin, skill, hooks);
  },
);

// Each item of the comma-separated list is one more line of the frontmatter.
Given(
  "the published plugin {string} of the marketplace {string} has the skill {string} with the frontmatter {string} and these hooks, each recording its runs:",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    skill: string,
    frontmatter: string,
    table: DataTable,
  ) {
    const hooks = parseRecordingHooks(table.raw());
    await publishSkillRecordingHooks(
      this.requirePublished(name),
      plugin,
      skill,
      hooks,
      frontmatter.split(", "),
    );
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has the skill {string} with a recording {string} hook whose {int}-character matcher matches {string}",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    skill: string,
    event: string,
    length: number,
    tool: string,
  ) {
    const matcher = `${tool}|${"x".repeat(length - tool.length - 1)}`;
    await publishSkillRecordingHooks(this.requirePublished(name), plugin, skill, [
      { name: skill, event, matcher },
    ]);
  },
);
