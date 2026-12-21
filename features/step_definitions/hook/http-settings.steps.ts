/** @fileoverview HTTP hook policies in the scenario's configs and their refusal notices. */

import assert from "node:assert/strict";
import path from "node:path";

import { type DataTable, Given, Then } from "@cucumber/cucumber";

import { parseRecordingHooks, publishRecordingHooks } from "../../lib/hook-files.ts";
import { writeLayerText } from "../../lib/layer-config.ts";
import { claudePluginPayloads } from "../../lib/pi-commands.ts";

import type { ScenarioWorld } from "../../support/world.ts";

function expandServer(world: ScenarioWorld, text: string): string {
  assert.ok(world.httpHookServer);
  return text.replaceAll("{http hook server}", world.httpHookServer.origin);
}

Given(
  "the published plugin {string} of the marketplace {string} has these http hooks on localhost:",
  async function (this: ScenarioWorld, plugin: string, name: string, table: DataTable) {
    assert.ok(this.httpHookServer);
    const origin = new URL(this.httpHookServer.origin);
    origin.hostname = "localhost";
    const hooks = parseRecordingHooks(table.raw(), origin.origin);
    await publishRecordingHooks(this.requirePublished(name), plugin, hooks);
  },
);

Given(
  "the {word} scope's {word} config lists the http hook pattern {string}",
  async function (this: ScenarioWorld, scope: string, layer: string, pattern: string) {
    assert.ok(layer === "base" || layer === "local");
    const file = layer === "base" ? "claude-plugins.json" : "claude-plugins.local.json";
    await writeLayerText(
      path.join(this.scopeRoot(scope), file),
      JSON.stringify({ allowedHttpHookUrls: [expandServer(this, pattern)] }),
    );
  },
);

Then("the http hook server has received no requests", function (this: ScenarioWorld) {
  assert.ok(this.httpHookServer);
  assert.deepStrictEqual(this.httpHookServer.requests, []);
});

Then("the user sees this http hook refusal:", function (this: ScenarioWorld, message: string) {
  const entries = this.requireTurn().records.flatMap(({ type, entry }) =>
    type === "entry_appended" &&
    entry &&
    typeof entry === "object" &&
    "customType" in entry &&
    entry.customType === "claude-plugin" &&
    "data" in entry
      ? [{ customType: entry.customType, data: entry.data }]
      : [],
  );
  assert.deepStrictEqual(claudePluginPayloads(entries), [
    {
      schemaVersion: 1,
      origin: { kind: "hook" },
      kind: "hook-notice",
      severity: "info",
      needsReload: false,
      text: expandServer(this, message),
    },
  ]);
  this.markTurnCompared();
});
