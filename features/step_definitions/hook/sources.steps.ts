/**
 * @fileoverview Steps about where a plugin declares its hooks: inline in the
 * `hooks` field of its `plugin.json` (HSRC-01), or in a file that field names
 * (HSRC-02), each hook recording its runs as the hooks of `runs.steps.ts` do.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import { type DataTable, Given } from "@cucumber/cucumber";

import {
  parseRecordingHooks,
  publishInlineRecordingHooks,
  publishRecordingHooksFile,
  recordingHooksText,
} from "../../lib/hook-files.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the published plugin {string} of the marketplace {string} declares these hooks inline in its plugin.json, each recording its runs:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const hooks = parseRecordingHooks(table.raw());
    await publishInlineRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);

Given(
  "the published plugin {string} of the marketplace {string} has these hooks in the file {string}, each recording its runs:",
  async function (
    this: ScenarioWorld,
    plugin: string,
    name: string,
    file: string,
    table: DataTable,
  ) {
    const hooks = parseRecordingHooks(table.raw());
    const written = await publishRecordingHooksFile(
      this.requirePublished(name),
      plugin,
      file,
      hooks,
    );
    assert.strictEqual(await readFile(written, "utf8"), recordingHooksText(hooks));
  },
);
