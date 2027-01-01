/**
 * @fileoverview Steps about where a plugin declares its MCP servers: its
 * marketplace entry, which Claude Code reads as the manifest of a plugin
 * without its own plugin.json (D-CF6-01).
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { Given, Then } from "@cucumber/cucumber";

import {
  publishMcpBundle,
  setPublishedEntryMcpServers,
  withStubServers,
} from "../../lib/mcp-server-files.ts";

import type { ScenarioWorld } from "../../support/world.ts";

function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The `mcpServers` of the entry named `plugin` in the marketplace manifest
// text, or undefined when the manifest offers no such entry.
function entryMcpServers(manifestText: string, plugin: string): unknown {
  const manifest: unknown = JSON.parse(manifestText);
  const entries: unknown = isRecord(manifest) ? manifest.plugins : undefined;
  const offered: readonly unknown[] = Array.isArray(entries) ? entries : [];
  const entry = offered.find((item) => isRecord(item) && item.name === plugin);
  return isRecord(entry) ? entry.mcpServers : undefined;
}

// D-CF6-06: the doc string is the entry's `mcpServers` value, whose stub
// markers become stub servers of the plugin.
Given(
  "the marketplace entry of the published plugin {string} of the marketplace {string} declares these stub mcp servers:",
  async function (this: ScenarioWorld, plugin: string, name: string, text: string) {
    const published = this.requirePublished(name);
    const mcpServers = withStubServers(plugin, JSON.parse(text));
    await setPublishedEntryMcpServers(published, plugin, mcpServers);
    assert.deepStrictEqual(
      entryMcpServers(await readFile(published.manifestPath, "utf8"), plugin),
      mcpServers,
    );
  },
);

Given(
  "demo declares the bundled stub server at {string}",
  async function (this: ScenarioWorld, reference: string) {
    const zip = await publishMcpBundle(this.requirePublished("fixtures"), reference);
    if (reference !== "./server.mcpb") {
      assert.strictEqual(reference, "https://github.com/acme/plugins/server.dxt");
      this.gitHost.serveFile("plugins", "server.dxt", zip);
    }

    assert.ok(zip.length > 0);
  },
);

Given(
  "demo bundles a stub server whose tag requires a sensitive token",
  async function (this: ScenarioWorld) {
    const zip = await publishMcpBundle(this.requirePublished("fixtures"), "./server.mcpb", "tag");
    assert.ok(zip.length > 0);
  },
);

Then(
  "the bundled server's token {string} stays out of the user adapter file",
  async function (this: ScenarioWorld, token: string) {
    const file = await readFile(join(this.scopeRoot("user"), "mcp-adapter.json"), "utf8");
    assert.ok(file.includes("plugin_demo_stub_"));
    assert.strictEqual(file.includes(token), false);
  },
);

Given(
  "demo bundles a stub server that requires a token absent from its launch fields",
  async function (this: ScenarioWorld) {
    const zip = await publishMcpBundle(
      this.requirePublished("fixtures"),
      "./server.mcpb",
      "unused",
    );
    assert.ok(zip.length > 0);
  },
);
