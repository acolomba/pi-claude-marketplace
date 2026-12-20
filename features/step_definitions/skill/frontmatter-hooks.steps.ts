/**
 * @fileoverview Steps about a skill's own hooks: the skill of a published
 * plugin whose frontmatter declares hooks that each record their runs.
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
    const hooks = parseRecordingHooks(table.raw());
    await publishSkillRecordingHooks(this.requirePublished(name), plugin, skill, hooks);
  },
);
