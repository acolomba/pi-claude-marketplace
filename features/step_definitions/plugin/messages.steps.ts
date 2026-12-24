/** @fileoverview The Messages tab of the plugin browser and what its strip says about it. */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { Then, When } from "@cucumber/cucumber";

import { stripMessages } from "../../lib/plugin-picker.ts";
import { rewritePublishedManifest } from "../../lib/published-marketplace.ts";

import type { ScenarioWorld } from "../../support/world.ts";

Then("the tab strip names {string}", function (this: ScenarioWorld, label: string) {
  assert.equal(stripMessages(this.requireTuiSession().screenLines()), label);
});

When(
  "the marketplace {string} stops offering the plugin {string}",
  async function (this: ScenarioWorld, marketplace: string, plugin: string) {
    const published = this.requirePublished(marketplace);
    const file = path.join(published.root, ".claude-plugin", "marketplace.json");
    const manifest = JSON.parse(await readFile(file, "utf8")) as {
      readonly plugins: readonly { readonly name: string }[];
    };
    const plugins = manifest.plugins.filter(({ name }) => name !== plugin);
    assert.equal(plugins.length, manifest.plugins.length - 1);
    await rewritePublishedManifest(published, JSON.stringify({ ...manifest, plugins }));
  },
);
