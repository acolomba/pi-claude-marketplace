import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { pluginMirrorKey } from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import {
  pluginFactReader,
  type PluginFactSource,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { initGitTestCheckout } from "../../platform/git-test-repository.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ManifestPluginEntry } from "../../../extensions/pi-claude-marketplace/domain/manifest-lookup.ts";

/** A `third-party` marketplace with an empty folder, read for pi-mcp-adapter. */
async function thirdPartySource(testContext: TestContext): Promise<PluginFactSource> {
  const { cwd } = await createHermeticEnvironment(testContext, "candidate-facts-");
  const marketplaceRoot = path.join(cwd, "marketplace");
  await mkdir(marketplaceRoot, { recursive: true });
  return {
    locations: locationsFor("project", cwd),
    marketplace: { name: "third-party", marketplaceRoot, source: undefined },
    mcpImplementation: "adapter",
  };
}

async function writePluginJson(pluginRoot: string, manifest: object): Promise<void> {
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(path.join(pluginRoot, ".claude-plugin", "plugin.json"), JSON.stringify(manifest));
}

/** Makes the mirror folder of `canonicalUrl` a repository whose one commit holds `filepath`. */
async function commitMirror(mirrorDirectory: string, filepath: string): Promise<string> {
  const mirror = await initGitTestCheckout(mirrorDirectory);
  return mirror.commitPaths("initial", [filepath]);
}

describe("pluginFactReader", () => {
  test("reads an empty plugin folder as installable with the entry's version", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await mkdir(path.join(source.marketplace.marketplaceRoot, "bare"));
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({ name: "bare", source: "./bare", version: "1.0.0" });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      notes: [],
      version: "1.0.0",
    });
  });

  test("names the unsupported kind of a partially available plugin and no version when none is declared", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await mkdir(path.join(source.marketplace.marketplaceRoot, "alpha", "skills"), {
      recursive: true,
    });
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({ name: "alpha", source: "./alpha", lspServers: { alpha: {} } });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "partially-available",
      unsupported: ["lspServers"],
      notes: ["contains lspServers"],
    });
  });

  test("reads a missing plugin folder as unavailable", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const missingFolder = path.join(source.marketplace.marketplaceRoot, "missing");
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({ name: "missing", source: "./missing", defaultEnabled: false });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "unavailable",
      unsupported: [],
      notes: [`source dir does not exist: ${missingFolder}`],
    });
  });

  test("VER-02: an installable path plugin has the version of its plugin.json over the entry's", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await writePluginJson(path.join(source.marketplace.marketplaceRoot, "alpha"), {
      name: "alpha",
      version: "2.0.0",
    });
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({ name: "alpha", source: "./alpha", version: "1.0.0" });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      notes: [],
      version: "2.0.0",
    });
  });

  test("VER-02: a partially available path plugin has the version of its plugin.json", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const pluginRoot = path.join(source.marketplace.marketplaceRoot, "alpha");
    await writePluginJson(pluginRoot, { name: "alpha", version: "2.0.0" });
    await mkdir(path.join(pluginRoot, "skills"));
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({
      name: "alpha",
      source: "./alpha",
      version: "1.0.0",
      lspServers: { alpha: {} },
    });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "partially-available",
      unsupported: ["lspServers"],
      notes: ["contains lspServers"],
      version: "2.0.0",
    });
  });

  test("VER-02: an unavailable path plugin has no version, also when the entry names one", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const missingFolder = path.join(source.marketplace.marketplaceRoot, "ghost");
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({ name: "ghost", source: "./ghost", version: "1.0.0" });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "unavailable",
      unsupported: [],
      notes: [`source dir does not exist: ${missingFolder}`],
    });
  });

  for (const mcpImplementation of ["adapter", "builtin"] as const) {
    test(`turns a read that throws into a failed fact without the error text under ${mcpImplementation}`, async (testContext) => {
      // arrange
      const source = await thirdPartySource(testContext);
      const factOf = pluginFactReader({ ...source, mcpImplementation });

      // act
      const fact = await factOf({ name: "bad/name", source: "./bad" });

      // assert
      assert.deepStrictEqual(fact, { kind: "failed", reason: "unreadable" });
    });
  }

  test("VER-01: a cloned plugin that declares no version has 12 characters of its commit", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const canonicalUrl = "https://example.com/warm-plugin";
    const mirrorDirectory = await source.locations.pluginCloneDir(pluginMirrorKey(canonicalUrl));
    await writePluginJson(mirrorDirectory, { name: "warm-plugin" });
    const head = await commitMirror(mirrorDirectory, ".claude-plugin/plugin.json");
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({ name: "warm-plugin", source: canonicalUrl });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      notes: [],
      version: head.slice(0, 12),
    });
  });

  test("VER-01: a cloned plugin has the version of its plugin.json over the entry's", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const canonicalUrl = "https://example.com/warm-plugin";
    const mirrorDirectory = await source.locations.pluginCloneDir(pluginMirrorKey(canonicalUrl));
    await writePluginJson(mirrorDirectory, { name: "warm-plugin", version: "2.0.0" });
    await commitMirror(mirrorDirectory, ".claude-plugin/plugin.json");
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({ name: "warm-plugin", source: canonicalUrl, version: "1.0.0" });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      notes: [],
      version: "2.0.0",
    });
  });

  test("VER-01: a git-subdir clone that lacks the folder is unavailable with no version", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const canonicalUrl = "https://example.com/mono";
    const mirrorDirectory = await source.locations.pluginCloneDir(pluginMirrorKey(canonicalUrl));
    await mkdir(mirrorDirectory, { recursive: true });
    await writeFile(path.join(mirrorDirectory, "README.md"), "no plugins here");
    await commitMirror(mirrorDirectory, "README.md");
    const factOf = pluginFactReader(source);

    // act
    const fact = await factOf({
      name: "sub-plugin",
      source: { source: "git-subdir", url: canonicalUrl, path: "plugins/sub" },
      version: "1.0.0",
    });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "unavailable",
      unsupported: [],
      notes: ['git-subdir path "plugins/sub" does not exist in the plugin clone'],
    });
  });

  for (const entry of [
    { name: "url-plugin", source: "https://example.com/url-plugin.git", version: "1.0.0" },
    { name: "github-plugin", source: { source: "github", repo: "owner/repo" } },
    {
      name: "subdir-plugin",
      source: { source: "git-subdir", url: "https://example.com/repo.git", path: "plugins/sub" },
    },
  ] satisfies readonly ManifestPluginEntry[]) {
    test(`reads ${entry.name} with no clone as not downloaded`, async (testContext) => {
      // arrange
      const factOf = pluginFactReader(await thirdPartySource(testContext));

      // act
      const fact = await factOf(entry);

      // assert
      assert.deepStrictEqual(fact, { kind: "cold" });
    });
  }

  test("MREC-03: a git source with no clone stays not downloaded under Pi's built-in MCP", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const factOf = pluginFactReader({ ...source, mcpImplementation: "builtin" });

    // act
    const fact = await factOf({ name: "cold-plugin", source: "https://example.com/cold" });

    // assert
    assert.deepStrictEqual(fact, { kind: "cold" });
  });

  test("names binaries as unsupported for an official marketplace name", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await mkdir(path.join(source.marketplace.marketplaceRoot, "alpha", "skills"), {
      recursive: true,
    });
    const factOf = pluginFactReader({
      ...source,
      marketplace: { ...source.marketplace, name: "claude-plugins-official" },
    });
    const entry: ManifestPluginEntry = {
      name: "alpha",
      source: "./alpha",
      ...{ binaries: { tool: "https://example.com/tool" } },
    };

    // act
    const fact = await factOf(entry);

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "partially-available",
      unsupported: ["binaries"],
      notes: ["contains binaries"],
    });
  });

  for (const { mcpImplementation, server, state, unsupported } of [
    {
      mcpImplementation: "adapter",
      server: { type: "sse", url: "https://mcp.example.com/sse" },
      state: "installable",
      unsupported: [],
    },
    {
      mcpImplementation: "none",
      server: { type: "sse", url: "https://mcp.example.com/sse" },
      state: "installable",
      unsupported: [],
    },
    {
      mcpImplementation: "builtin",
      server: { type: "sse", url: "https://mcp.example.com/sse" },
      state: "partially-available",
      unsupported: ["mcpServers"],
    },
    {
      mcpImplementation: "adapter",
      server: { command: "node", bareElicitationCapability: true },
      state: "partially-available",
      unsupported: ["mcpServers"],
    },
    {
      mcpImplementation: "builtin",
      server: { command: "node", bareElicitationCapability: true },
      state: "installable",
      unsupported: [],
    },
  ] as const) {
    test(`MREC-03: a plugin whose server is ${JSON.stringify(server)} is ${state} under ${mcpImplementation}`, async (testContext) => {
      // arrange
      const source = await thirdPartySource(testContext);
      const pluginRoot = path.join(source.marketplace.marketplaceRoot, "alpha");
      await mkdir(pluginRoot);
      await writeFile(
        path.join(pluginRoot, ".mcp.json"),
        JSON.stringify({ mcpServers: { server } }),
      );
      const factOf = pluginFactReader({ ...source, mcpImplementation });

      // act
      const fact = await factOf({ name: "alpha", source: "./alpha", version: "1.0.0" });

      // assert
      assert.deepStrictEqual(fact, {
        kind: "resolved",
        state,
        unsupported,
        notes: [],
        version: "1.0.0",
      });
    });
  }
});
