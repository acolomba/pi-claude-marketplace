/** @fileoverview The Messages tab of the plugin browser and what its strip says about it. */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { Given, Then, When } from "@cucumber/cucumber";

import {
  currentPickerScreen,
  messageActions,
  messageText,
  pickerText,
  pressPickerKey,
  stripMessages,
} from "../../lib/plugin-picker.ts";
import { rewritePublishedManifest } from "../../lib/published-marketplace.ts";

import type { ScenarioWorld } from "../../support/world.ts";

/** One step can wait for the results of a hundred operations. */
const PRESSES_STEP_TIMEOUT_MS = 120_000;

/** A result stays for ten seconds. The other five are for the frame after it. */
const RESULT_GONE_MS = 15_000;

Given(
  "the address of the plugin {string} of the marketplace {string} carries a user, a password and a token",
  async function (this: ScenarioWorld, plugin: string, marketplace: string) {
    const published = this.requirePublished(marketplace);
    const manifest = JSON.parse(await readFile(published.manifestPath, "utf8")) as {
      readonly plugins: readonly { readonly name: string; readonly source: { url: string } }[];
    };
    const entry = manifest.plugins.find(({ name }) => name === plugin);
    assert.ok(entry);
    // The words that "the terminal has exposed no source credentials" looks for.
    const address = new URL(entry.source.url);
    address.username = "alice";
    address.password = "HIDDEN71";
    address.search = "?token=DEMO42";
    entry.source.url = address.href;
    await rewritePublishedManifest(published, JSON.stringify(manifest));
  },
);

Then("the tab strip names {string}", function (this: ScenarioWorld, label: string) {
  assert.equal(stripMessages(this.requireTuiSession().screenLines()), label);
});

When(
  "the user presses {string} {int} times in the plugin browser",
  { timeout: PRESSES_STEP_TIMEOUT_MS },
  async function (this: ScenarioWorld, key: string, count: number) {
    for (let i = 0; i < count; i++) {
      // Each press changes the result of the one before, so none is lost.
      await pressPickerKey(this.requireTuiSession(), key);
    }
  },
);

Then("the result of the browser disappears without input", async function (this: ScenarioWorld) {
  const tui = this.requireTuiSession();
  const hasResult = (lines: readonly string[]) => lines.some((line) => line.startsWith("  ✓ "));
  assert.ok(hasResult(tui.screenLines()));
  await tui.waitForScreen((lines) => !hasResult(lines), RESULT_GONE_MS, "the end of a result");
});

Then(
  "the last warning about {string} completes this message:",
  function (this: ScenarioWorld, warning: string, expected: string) {
    const lines = pickerText(expected).split("\n");
    const text = messageText(currentPickerScreen(this.requireTuiSession()));
    assert.ok(lines.at(-1)?.includes(warning));
    assert.equal(text, lines.join(" "));
  },
);

Then("the message offers these actions:", function (this: ScenarioWorld, expected: string) {
  assert.deepEqual(
    messageActions(currentPickerScreen(this.requireTuiSession())),
    pickerText(expected).split("\n"),
  );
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
