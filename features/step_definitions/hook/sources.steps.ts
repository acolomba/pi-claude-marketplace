/**
 * @fileoverview Steps about where a plugin declares its hooks: inline in the
 * `hooks` field of its `plugin.json`, each hook recording its runs as the
 * hooks of `runs.steps.ts` do (HSRC-01).
 */

import { type DataTable, Given } from "@cucumber/cucumber";

import { parseRecordingHooks, publishInlineRecordingHooks } from "../../lib/hook-files.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the published plugin {string} of the marketplace {string} declares these hooks inline in its plugin.json, each recording its runs:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const hooks = parseRecordingHooks(table.raw());
    await publishInlineRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);
