import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, symlink, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  pluginCloneKey,
  pluginMirrorKey,
} from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import { copyManifestBoundary } from "../../../extensions/pi-claude-marketplace/domain/manifest-containment.ts";
import {
  readCatalogFacts,
  readRowTexts,
  rowTextsOf,
  type CatalogFacts,
  type CatalogFactsOptions,
  type PluginFactSource,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { InvalidMarketplaceManifestError } from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { initGitTestCheckout } from "../../platform/git-test-repository.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { ManifestPluginEntry } from "../../../extensions/pi-claude-marketplace/domain/manifest-lookup.ts";
import type {
  CompletionCache,
  PluginFact,
} from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";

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

/** Reads the source's empty catalog with no cache, so each fact comes from the plugin files. */
async function directReads(source: PluginFactSource): Promise<CatalogFacts["factOf"]> {
  const { name, marketplaceRoot } = source.marketplace;
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }));
  const { factOf } = await readCatalogFacts({
    ...source,
    completionCache: undefined,
    marketplace: {
      scope: "project",
      addedFromCwd: marketplaceRoot,
      manifestPath,
      lastSuccessfulManifest: "",
      plugins: {},
      ...source.marketplace,
    },
  });
  return factOf;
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

const PINNED_COMMIT = "1111111111111111111111111111111111111111";

/** Creates the clone folder of `cloneUrl` at `PINNED_COMMIT` with the folders `folders`. */
async function pinnedClone(
  source: PluginFactSource,
  cloneUrl: string,
  folders: readonly string[],
): Promise<string> {
  const cloneDirectory = await source.locations.pluginCloneDir(
    pluginCloneKey(cloneUrl, PINNED_COMMIT),
  );
  await mkdir(cloneDirectory, { recursive: true });
  for (const folder of folders) {
    await mkdir(path.join(cloneDirectory, folder));
  }

  return cloneDirectory;
}

describe("readCatalogFacts from the plugin files", () => {
  test("reads an empty plugin folder as installable with the entry's version", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await mkdir(path.join(source.marketplace.marketplaceRoot, "bare"));
    const factOf = await directReads(source);

    // act
    const fact = await factOf({ name: "bare", source: "./bare", version: "1.0.0" });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      reasons: [],
      version: "1.0.0",
    });
  });

  test("names the unsupported kind of a partially available plugin and no version when none is declared", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await mkdir(path.join(source.marketplace.marketplaceRoot, "alpha", "skills"), {
      recursive: true,
    });
    const factOf = await directReads(source);

    // act
    const fact = await factOf({ name: "alpha", source: "./alpha", lspServers: { alpha: {} } });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "partially-available",
      unsupported: ["lspServers"],
      reasons: [],
    });
  });

  test("reads a missing plugin folder as unavailable", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const factOf = await directReads(source);

    // act
    const fact = await factOf({ name: "missing", source: "./missing", defaultEnabled: false });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "unavailable",
      unsupported: [],
      reasons: ["source missing"],
    });
  });

  test("VER-02: an installable path plugin has the version of its plugin.json over the entry's", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await writePluginJson(path.join(source.marketplace.marketplaceRoot, "alpha"), {
      name: "alpha",
      displayName: "Label",
      description: "Other",
      version: "2.0.0",
    });
    const factOf = await directReads(source);

    // act
    const fact = await factOf({
      name: "alpha",
      source: "./alpha",
      version: "1.0.0",
      description: "Entry",
    });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      reasons: [],
      displayName: "Label",
      version: "2.0.0",
    });
  });

  test("VER-02: a partially available path plugin has the version of its plugin.json", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const pluginRoot = path.join(source.marketplace.marketplaceRoot, "alpha");
    await writePluginJson(pluginRoot, {
      name: "alpha",
      version: "2.0.0",
      displayName: "Label",
      description: "Text",
    });
    await mkdir(path.join(pluginRoot, "skills"));
    const factOf = await directReads(source);

    // act
    const fact = await factOf({
      name: "alpha",
      source: "./alpha",
      version: "1.0.0",
      displayName: "Entry",
      description: " ",
      lspServers: { alpha: {} },
    });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "partially-available",
      description: "Text",
      unsupported: ["lspServers"],
      reasons: [],
      version: "2.0.0",
    });
  });

  test("VER-02: an unavailable path plugin has no version, also when the entry names one", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const factOf = await directReads(source);

    // act
    const fact = await factOf({ name: "ghost", source: "./ghost", version: "1.0.0" });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "unavailable",
      unsupported: [],
      reasons: ["source missing"],
    });
  });

  test("D-PS-13: the fact of an invalid plugin.json has its reason and its display name", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await writePluginJson(path.join(source.marketplace.marketplaceRoot, "alpha"), {
      name: "alpha",
      displayName: "Tools",
      userConfig: { "not a key": { type: "string", title: "Title", description: "Text" } },
    });
    const factOf = await directReads(source);

    // act
    const fact = await factOf({ name: "alpha", source: "./alpha" });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "unavailable",
      unsupported: [],
      displayName: "Tools",
      reasons: ["invalid manifest"],
    });
  });

  for (const mcpImplementation of ["adapter", "builtin", "none"] as const) {
    test(`turns a read that throws into a failed fact and logs the error text under ${mcpImplementation}`, async (testContext) => {
      // arrange
      const logged = captureDebugLog(testContext);
      const source = await thirdPartySource(testContext);
      const factOf = await directReads({ ...source, mcpImplementation });

      // act
      const fact = await factOf({ name: "bad/name", source: "./bad" });

      // assert
      assert.deepStrictEqual(fact, { kind: "failed", reason: "unreadable" });
      assert.strictEqual(logged.length, 1);
      assert.match(logged[0] ?? "", /^\[cache\] plugin files of bad\/name not read: \S/);
    });
  }

  test("VER-01: a cloned plugin that declares no version has 12 characters of its commit", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const canonicalUrl = "https://example.com/warm-plugin";
    const mirrorDirectory = await source.locations.pluginCloneDir(pluginMirrorKey(canonicalUrl));
    await writePluginJson(mirrorDirectory, { name: "warm-plugin" });
    const head = await commitMirror(mirrorDirectory, ".claude-plugin/plugin.json");
    const factOf = await directReads(source);

    // act
    const fact = await factOf({
      name: "warm-plugin",
      source: { source: "url", url: canonicalUrl },
    });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      reasons: [],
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
    const factOf = await directReads(source);

    // act
    const fact = await factOf({
      name: "warm-plugin",
      source: { source: "url", url: canonicalUrl },
      version: "1.0.0",
    });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "installable",
      unsupported: [],
      reasons: [],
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
    const factOf = await directReads(source);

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
      reasons: ["unsupported source"],
    });
  });

  for (const entry of [
    {
      name: "url-plugin",
      source: { source: "url", url: "https://example.com/url-plugin.git" },
      version: "1.0.0",
    },
    { name: "github-plugin", source: { source: "github", repo: "owner/repo" } },
    {
      name: "subdir-plugin",
      source: { source: "git-subdir", url: "https://example.com/repo.git", path: "plugins/sub" },
    },
  ] satisfies readonly ManifestPluginEntry[]) {
    test(`reads ${entry.name} with no clone as not downloaded`, async (testContext) => {
      // arrange
      const factOf = await directReads(await thirdPartySource(testContext));

      // act
      const fact = await factOf(entry);

      // assert
      assert.deepStrictEqual(fact, { kind: "cold" });
    });
  }

  for (const mcpImplementation of ["builtin", "none"] as const) {
    test(`MREC-03: a git source with no clone stays not downloaded under ${mcpImplementation}`, async (testContext) => {
      // arrange
      const source = await thirdPartySource(testContext);
      const factOf = await directReads({ ...source, mcpImplementation });

      // act
      const fact = await factOf({
        name: "cold-plugin",
        source: { source: "url", url: "https://example.com/cold" },
      });

      // assert
      assert.deepStrictEqual(fact, { kind: "cold" });
    });
  }

  test("names binaries as unsupported for an official marketplace name", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    await mkdir(path.join(source.marketplace.marketplaceRoot, "alpha", "skills"), {
      recursive: true,
    });
    const factOf = await directReads({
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
      reasons: [],
    });
  });

  test("turns a clone whose commit cannot be read into a failed fact", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const cloneUrl = "https://example.com/broken-plugin";
    const mirrorDirectory = await source.locations.pluginCloneDir(pluginMirrorKey(cloneUrl));
    await mkdir(path.join(mirrorDirectory, ".git"), { recursive: true });
    const factOf = await directReads(source);

    // act
    const fact = await factOf({ name: "broken-plugin", source: { source: "url", url: cloneUrl } });

    // assert
    assert.deepStrictEqual(fact, { kind: "failed", reason: "source missing" });
  });

  test("names the unsupported kind of a partially available cloned plugin", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const cloneUrl = "https://example.com/partial-plugin";
    await pinnedClone(source, cloneUrl, ["skills"]);
    const factOf = await directReads(source);

    // act
    const fact = await factOf({
      name: "partial-plugin",
      source: { source: "url", url: cloneUrl, sha: PINNED_COMMIT },
      themes: ["dark"],
    });

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "partially-available",
      unsupported: ["themes"],
      reasons: [],
      version: "111111111111",
    });
  });

  test("names binaries of a cloned plugin as unsupported for an official marketplace name", async (testContext) => {
    // arrange
    const source = await thirdPartySource(testContext);
    const cloneUrl = "https://example.com/official-binaries";
    await pinnedClone(source, cloneUrl, ["skills"]);
    const factOf = await directReads({
      ...source,
      marketplace: { ...source.marketplace, name: "claude-plugins-official" },
    });
    const entry: ManifestPluginEntry = {
      name: "official-binaries",
      source: { source: "url", url: cloneUrl, sha: PINNED_COMMIT },
      ...{ binaries: { tool: "https://example.com/tool" } },
    };

    // act
    const fact = await factOf(entry);

    // assert
    assert.deepStrictEqual(fact, {
      kind: "resolved",
      state: "partially-available",
      unsupported: ["binaries"],
      reasons: [],
      version: "111111111111",
    });
  });

  for (const { mcpImplementation, state, unsupported } of [
    { mcpImplementation: "adapter", state: "installable", unsupported: [] },
    { mcpImplementation: "builtin", state: "partially-available", unsupported: ["mcpServers"] },
    { mcpImplementation: "none", state: "installable", unsupported: [] },
  ] as const) {
    test(`MREC-03: a cloned plugin with an sse server is ${state} under ${mcpImplementation}`, async (testContext) => {
      // arrange
      const source = await thirdPartySource(testContext);
      const cloneUrl = "https://example.com/sse-plugin";
      const cloneDirectory = await pinnedClone(source, cloneUrl, []);
      await writeFile(
        path.join(cloneDirectory, ".mcp.json"),
        JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
      );
      const factOf = await directReads({ ...source, mcpImplementation });

      // act
      const fact = await factOf({
        name: "sse-plugin",
        source: { source: "url", url: cloneUrl, sha: PINNED_COMMIT },
      });

      // assert
      assert.deepStrictEqual(fact, {
        kind: "resolved",
        state,
        unsupported,
        reasons: [],
        version: "111111111111",
      });
    });
  }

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
      const factOf = await directReads({ ...source, mcpImplementation });

      // act
      const fact = await factOf({ name: "alpha", source: "./alpha", version: "1.0.0" });

      // assert
      assert.deepStrictEqual(fact, {
        kind: "resolved",
        state,
        unsupported,
        reasons: [],
        version: "1.0.0",
      });
    });
  }
});

type ClonedMarketplace = Omit<CatalogFactsOptions, "completionCache">;

/** Replaces the catalog as the commands do: a new file renamed over the old one. */
async function writeCatalog(
  manifestPath: string,
  plugins: readonly ManifestPluginEntry[],
): Promise<void> {
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const stagedPath = `${manifestPath}.staged`;
  await writeFile(
    stagedPath,
    JSON.stringify({ name: "tools", owner: { name: "fixtures" }, plugins }),
  );
  await rename(stagedPath, manifestPath);
}

/**
 * A cloned `tools` marketplace whose folder `plugins/good` holds an installable
 * plugin. A case that removes it leaves the check value of the marketplace root
 * as it was (D-PS-14).
 */
async function clonedMarketplace(
  testContext: TestContext,
  plugins: readonly ManifestPluginEntry[],
): Promise<ClonedMarketplace> {
  const { cwd } = await createHermeticEnvironment(testContext, "catalog-facts-");
  const marketplaceRoot = path.join(cwd, "sources", "tools");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await writeCatalog(manifestPath, plugins);
  await writePluginJson(path.join(marketplaceRoot, "plugins", "good"), {
    name: "good",
    version: "1.0.0",
  });
  return {
    locations: locationsFor("project", cwd),
    marketplace: {
      name: "tools",
      scope: "project",
      source: { kind: "url", raw: "https://example.com/tools.git" },
      addedFromCwd: cwd,
      manifestPath,
      marketplaceRoot,
      lastSuccessfulManifest: "",
      plugins: {},
    },
    mcpImplementation: "adapter",
  };
}

/** Reads the fact of every entry of the catalog, in catalog order, and saves. */
async function readAllFacts(
  marketplace: ClonedMarketplace,
  completionCache: CompletionCache | undefined,
): Promise<PluginFact[]> {
  const { manifest, factOf, save } = await readCatalogFacts({ ...marketplace, completionCache });
  const facts: PluginFact[] = [];
  for (const entry of manifest.plugins) {
    facts.push(await factOf(entry));
  }

  await save();
  return facts;
}

const GOOD_FACT: PluginFact = {
  kind: "resolved",
  state: "installable",
  unsupported: [],
  reasons: [],
  version: "1.0.0",
};

test("D-CPL5-05: the entry wins field by field and other metadata stays out of a row", () => {
  // arrange
  const entry = {
    name: "good",
    source: "./good",
    displayName: "Label",
    description: " ",
    license: "MIT",
  };

  // act
  const result = rowTextsOf(entry, { ...GOOD_FACT, displayName: "Other", description: "Text" });
  const remote = rowTextsOf(entry, { kind: "cold" });
  const failed = rowTextsOf(
    { name: "good", source: "./good", description: "Text" },
    { kind: "failed", reason: "unreadable" },
  );

  // assert
  assert.deepStrictEqual(result, { displayName: "Label", description: "Text" });
  assert.deepStrictEqual(remote, { displayName: "Label" });
  assert.deepStrictEqual(failed, { description: "Text" });
});

test("D-CPL5-05: only an incomplete entry needs the fact for display", async () => {
  // arrange
  const entry = { name: "alpha", source: "./alpha", description: "Text", displayName: "Label" };

  // act
  const complete = await readRowTexts(entry, () => assert.fail("unexpected file read"));
  const partial = await readRowTexts({ ...entry, displayName: " " }, () =>
    Promise.resolve({ ...GOOD_FACT, displayName: "Fallback" }),
  );

  // assert
  assert.deepStrictEqual(complete, { displayName: "Label", description: "Text" });
  assert.deepStrictEqual(partial, { displayName: "Fallback", description: "Text" });
});

const MISSING_FOLDER_FACT: PluginFact = {
  kind: "resolved",
  state: "unavailable",
  unsupported: [],
  reasons: ["source missing"],
};

describe("readCatalogFacts", () => {
  for (const cached of [true, false]) {
    test(`reads rename notes from the catalog with cache enabled: ${cached}`, async (t) => {
      // arrange
      const marketplace = await clonedMarketplace(t, []);
      await writeFile(
        marketplace.marketplace.manifestPath,
        JSON.stringify({
          name: "tools",
          owner: { name: "fixtures" },
          plugins: [{ name: "good", source: "./plugins/good" }],
          renames: { old: "good" },
        }),
      );

      // act
      const { noteOf } = await readCatalogFacts({
        ...marketplace,
        completionCache: cached ? createCompletionCache() : undefined,
      });

      // assert
      assert.equal(noteOf("old"), 'Renamed to "good" in the "tools" marketplace');
      assert.equal(noteOf("good"), undefined);
    });
  }

  test("SCACHE-02: serves a fact it read once after the plugin's folder is gone", async (testContext) => {
    // arrange
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
    ]);
    const completionCache = createCompletionCache();
    const firstFacts = await readAllFacts(marketplace, completionCache);
    await rm(path.join(marketplace.marketplace.marketplaceRoot, "plugins", "good"), {
      recursive: true,
    });

    // act
    const sameCacheFacts = await readAllFacts(marketplace, completionCache);
    const otherCacheFacts = await readAllFacts(marketplace, createCompletionCache());

    // assert
    assert.deepStrictEqual(firstFacts, [GOOD_FACT]);
    assert.deepStrictEqual(sameCacheFacts, [GOOD_FACT]);
    assert.deepStrictEqual(otherCacheFacts, [GOOD_FACT]);
  });

  test("SCACHE-04: reads the files again after the catalog was replaced", async (testContext) => {
    // arrange
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
    ]);
    const completionCache = createCompletionCache();
    await readAllFacts(marketplace, completionCache);
    await writeCatalog(marketplace.marketplace.manifestPath, [
      { name: "good", source: "./plugins/renamed" },
    ]);

    // act
    const facts = await readAllFacts(marketplace, completionCache);

    // assert
    assert.deepStrictEqual(facts, [MISSING_FOLDER_FACT]);
  });

  test("SCACHE-04: reads the files again after the plugin was cloned", async (testContext) => {
    // arrange
    const canonicalUrl = "https://example.com/remote-plugin";
    const marketplace = await clonedMarketplace(testContext, [
      { name: "remote-plugin", source: { source: "url", url: canonicalUrl } },
    ]);
    const completionCache = createCompletionCache();
    const factsBefore = await readAllFacts(marketplace, completionCache);
    const mirrorDirectory = await marketplace.locations.pluginCloneDir(
      pluginMirrorKey(canonicalUrl),
    );
    await writePluginJson(mirrorDirectory, { name: "remote-plugin", version: "1.0.0" });
    await commitMirror(mirrorDirectory, ".claude-plugin/plugin.json");

    // act
    const facts = await readAllFacts(marketplace, completionCache);

    // assert
    assert.deepStrictEqual(factsBefore, [{ kind: "cold" }]);
    assert.deepStrictEqual(facts, [GOOD_FACT]);
  });

  for (const { change, marketplaceRecord, mcpImplementation } of [
    {
      change: "under another record source",
      marketplaceRecord: { source: { kind: "url", raw: "https://example.com/other.git" } },
      mcpImplementation: "adapter",
    },
    {
      change: "under another MCP implementation",
      marketplaceRecord: {},
      mcpImplementation: "builtin",
    },
  ] as const) {
    test(`SCACHE-04: reads the files again ${change}`, async (testContext) => {
      // arrange
      const marketplace = await clonedMarketplace(testContext, [
        { name: "good", source: "./plugins/good" },
      ]);
      const completionCache = createCompletionCache();
      await readAllFacts(marketplace, completionCache);
      await rm(path.join(marketplace.marketplace.marketplaceRoot, "plugins", "good"), {
        recursive: true,
      });

      // act
      const facts = await readAllFacts(
        {
          ...marketplace,
          marketplace: { ...marketplace.marketplace, ...marketplaceRecord },
          mcpImplementation,
        },
        completionCache,
      );

      // assert
      assert.deepStrictEqual(facts, [MISSING_FOLDER_FACT]);
    });
  }

  test("SCACHE-04: a catalog replaced between the open and the load is read from its files", async (testContext) => {
    // arrange
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
      { name: "gone", source: "./plugins/gone" },
    ]);
    const cachePath = await marketplace.locations.pluginCacheFile("tools");
    const completionCache = createCompletionCache();
    await readAllFacts(marketplace, completionCache);
    await rm(cachePath);
    const racingCache: CompletionCache = {
      ...completionCache,
      openPluginFacts: async (request) => {
        const facts = await completionCache.openPluginFacts(request);
        await writeCatalog(marketplace.marketplace.manifestPath, [
          { name: "gone", source: "./plugins/gone" },
          { name: "good", source: "./plugins/good" },
        ]);
        return facts;
      },
    };

    // act
    const racedFacts = await readAllFacts(marketplace, racingCache);
    const filesAfterRace = await readdir(path.dirname(cachePath));
    const nextFacts = await readAllFacts(marketplace, completionCache);

    // assert
    const expectedFacts = [MISSING_FOLDER_FACT, GOOD_FACT];
    assert.deepStrictEqual(racedFacts, expectedFacts);
    assert.deepStrictEqual(filesAfterRace, []);
    assert.deepStrictEqual(nextFacts, expectedFacts);
  });

  test("D-PS-14: a run in the same step of a coarse clock as a change has its facts, and only a later run keeps them", async (testContext) => {
    // arrange
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
    ]);
    const cachePath = await marketplace.locations.pluginCacheFile("tools");
    const changedAt = Math.ceil(Date.now() / 1000) + 60;
    await utimes(marketplace.marketplace.marketplaceRoot, changedAt, changedAt);
    const completionCache = createCompletionCache();
    testContext.mock.timers.enable({ apis: ["Date"], now: changedAt * 1000 });

    // act
    const firstFacts = await readAllFacts(marketplace, completionCache);
    const keptAfterFirst = existsSync(cachePath);
    testContext.mock.timers.setTime((changedAt + 2) * 1000);
    const laterFacts = await readAllFacts(marketplace, completionCache);
    const keptAfterLater = existsSync(cachePath);

    // assert
    assert.deepStrictEqual(firstFacts, [GOOD_FACT]);
    assert.deepStrictEqual(laterFacts, [GOOD_FACT]);
    assert.deepStrictEqual(
      { keptAfterFirst, keptAfterLater },
      { keptAfterFirst: false, keptAfterLater: true },
    );
  });

  for (const [field, length, kept] of [
    ["version", 257, false],
    ["displayName", 256, true],
    ["displayName", 257, false],
    ["description", 1024, true],
    ["description", 1025, false],
  ] as const) {
    test(`D-PS-14: ${field} of ${length} characters comes from the ${kept ? "cache" : "plugin files"} on the next run`, async (testContext) => {
      // arrange
      const marketplace = await clonedMarketplace(testContext, [
        { name: "good", source: "./plugins/good" },
      ]);
      const pluginRoot = path.join(marketplace.marketplace.marketplaceRoot, "plugins", "good");
      const value = "1".repeat(length);
      await writePluginJson(pluginRoot, { name: "good", version: "1.0.0", [field]: value });
      const completionCache = createCompletionCache();
      const firstFacts = await readAllFacts(marketplace, completionCache);
      await writePluginJson(pluginRoot, { name: "good", version: "1.0.0" });

      // act
      const facts = await readAllFacts(marketplace, completionCache);

      // assert
      const expected = { ...GOOD_FACT, [field]: value };
      assert.deepStrictEqual(firstFacts, [expected]);
      assert.deepStrictEqual(facts, [kept ? expected : GOOD_FACT]);
    });
  }

  test("reads an entry that is not of the loaded catalog from its files", async (testContext) => {
    // arrange
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
    ]);
    const completionCache = createCompletionCache();
    await readAllFacts(marketplace, completionCache);
    await rm(path.join(marketplace.marketplace.marketplaceRoot, "plugins", "good"), {
      recursive: true,
    });
    const { factOf } = await readCatalogFacts({ ...marketplace, completionCache });

    // act
    const fact = await factOf({ name: "good", source: "./plugins/good" });

    // assert
    assert.deepStrictEqual(fact, MISSING_FOLDER_FACT);
  });

  test("reads the files on every run and keeps nothing without a cache", async (testContext) => {
    // arrange
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
    ]);
    const firstFacts = await readAllFacts(marketplace, undefined);
    await rm(path.join(marketplace.marketplace.marketplaceRoot, "plugins", "good"), {
      recursive: true,
    });

    // act
    const facts = await readAllFacts(marketplace, undefined);

    // assert
    assert.deepStrictEqual(firstFacts, [GOOD_FACT]);
    assert.deepStrictEqual(facts, [MISSING_FOLDER_FACT]);
    await assert.rejects(() => readdir(marketplace.locations.extensionRoot), { code: "ENOENT" });
  });

  for (const linkedFolder of ["cache", path.join("cache", "plugins")]) {
    test(`SCACHE-05 / NFR-10: a linked ${linkedFolder} folder gives the direct facts and no file behind the link`, async (testContext) => {
      // arrange
      const logged = captureDebugLog(testContext);
      const marketplace = await clonedMarketplace(testContext, [
        { name: "good", source: "./plugins/good" },
      ]);
      const elsewhere = path.join(marketplace.marketplace.addedFromCwd, "elsewhere");
      const linkPath = path.join(marketplace.locations.extensionRoot, linkedFolder);
      await mkdir(elsewhere);
      await mkdir(path.dirname(linkPath), { recursive: true });
      await symlink(elsewhere, linkPath);

      // act
      const facts = await readAllFacts(marketplace, createCompletionCache());

      // assert
      assert.deepStrictEqual(facts, [GOOD_FACT]);
      assert.deepStrictEqual(await readdir(elsewhere), []);
      assert.deepStrictEqual(
        logged.map((line) => line.split(": ")[0]),
        ["[cache] plugin cache of tools not used"],
      );
    });
  }

  test("D-PS-14 / NFR-10: a cache folder that became a link during the run gets no file", async (testContext) => {
    // arrange
    const logged = captureDebugLog(testContext);
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
    ]);
    const completionCache = createCompletionCache();
    const elsewhere = path.join(marketplace.marketplace.addedFromCwd, "elsewhere");
    const cacheFolder = path.join(marketplace.locations.extensionRoot, "cache");
    await mkdir(elsewhere);
    const { manifest, factOf, save } = await readCatalogFacts({ ...marketplace, completionCache });
    const facts = await Promise.all(manifest.plugins.map((entry) => factOf(entry)));
    await mkdir(path.dirname(cacheFolder), { recursive: true });
    await symlink(elsewhere, cacheFolder);

    // act
    await save();

    // assert
    assert.deepStrictEqual(facts, [GOOD_FACT]);
    assert.deepStrictEqual(await readdir(elsewhere), []);
    assert.deepStrictEqual(
      logged.map((line) => line.split(": ")[0]),
      ["[cache] plugin cache of tools not saved"],
    );
  });

  test("a catalog that is not JSON throws and leaves the kept facts as they were", async (testContext) => {
    // arrange
    const marketplace = await clonedMarketplace(testContext, [
      { name: "good", source: "./plugins/good" },
    ]);
    const completionCache = createCompletionCache();
    await readAllFacts(marketplace, completionCache);
    const cachePath = await marketplace.locations.pluginCacheFile("tools");
    const savedText = await readFile(cachePath, "utf8");
    await writeFile(marketplace.marketplace.manifestPath, "{");

    // act & assert
    await assert.rejects(
      () => readCatalogFacts({ ...marketplace, completionCache }),
      InvalidMarketplaceManifestError,
    );

    // assert
    assert.strictEqual(await readFile(cachePath, "utf8"), savedText);
  });
});

test("reads installed text only from a verified copy", async (t) => {
  // arrange
  const { locations } = await thirdPartySource(t);
  const root = path.join(locations.pluginClonesDir, "snapshot-" + "a".repeat(32));
  await writePluginJson(root, { description: "From disk", displayName: "Local" });
  const entry = {
    name: "alpha",
    source: { source: "npm", package: "alpha" },
    displayName: "Catalog",
  };
  const boundary = copyManifestBoundary(root);
  const cold = () => Promise.resolve({ kind: "cold" } as const);

  // act
  const owned = await readRowTexts(entry, cold, { boundary, ownerRoot: locations.scopeRoot });
  const refused = await readRowTexts(entry, cold, { boundary, ownerRoot: undefined });

  // assert
  assert.deepStrictEqual(owned, { displayName: "Catalog", description: "From disk" });
  assert.deepStrictEqual(refused, { displayName: "Catalog" });
});
