/**
 * @fileoverview Steps about where a plugin declares its hooks: inline in the
 * `hooks` field of its `plugin.json` (HSRC-01), in a file that field names
 * (HSRC-02), or inline in its marketplace entry (HSRC-03, HSRC-04), each hook
 * recording its runs as the hooks of `runs.steps.ts` do, and a hooks file
 * that is a symbolic link (D-14).
 */

import assert from "node:assert/strict";
import { readFile, readlink } from "node:fs/promises";

import { type DataTable, Given } from "@cucumber/cucumber";

import {
  parseRecordingHooks,
  publishEntryRecordingHooks,
  publishInlineRecordingHooks,
  publishRecordingHooksFile,
  recordingHooksText,
} from "../../lib/hook-files.ts";
import { linkPublishedPluginFile } from "../../lib/published-marketplace.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Given(
  "the published plugin {string} of the marketplace {string} declares these hooks inline in its plugin.json, each recording its runs:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const hooks = parseRecordingHooks(table.raw());
    await publishInlineRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);

Given(
  "the marketplace entry of the plugin {string} of the marketplace {string} declares these hooks inline, each recording its runs:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    const hooks = parseRecordingHooks(table.raw());
    await publishEntryRecordingHooks(this.requirePublished(name), plugin, hooks);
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

Given(
  "the hooks file {string} of the published plugin {string} of the marketplace {string} is a symbolic link to {string}",
  async function (this: ScenarioWorld, file: string, plugin: string, name: string, target: string) {
    const link = await linkPublishedPluginFile(this.requirePublished(name), plugin, file, target);
    assert.strictEqual(await readlink(link), target);
  },
);
