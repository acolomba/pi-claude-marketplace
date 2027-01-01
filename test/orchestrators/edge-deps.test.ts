// Owner suite for `orchestrators/edge-deps.ts::makeLocationsResolver`, the D-04
// registration-glue helper that gives `edge/completions/` a scope-aware reader
// without crossing BLOCK C's edge -> persistence restriction (edge -> domain/
// has been allowed directly (D-21-02)).
//
// The resolver declares no collaborator parameter, so its contract is the value
// it reads back off a real tree. Every case therefore owns one temporary tree,
// restores `HOME` and the agent-directory variable through the test context, and
// installs a fail-fast replacement for the process-wide transport that the
// no-network read surfaces (NFR-5) must never reach.
//
// The status vocabulary this suite pins is owned by
// `test/orchestrators/plugin/plugin-state-classifier.test.ts`; every expected
// status here is a written-out literal, never a value this suite derives by
// re-running the production classification it is checking.

import assert from "node:assert/strict";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import { pluginMirrorKey } from "../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import {
  makeLocationsResolver,
  type MarketplaceStateRecordLike,
  type PluginIndexRow,
} from "../../extensions/pi-claude-marketplace/orchestrators/edge-deps.ts";
import { locationsFor } from "../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { StateGenerationError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { gitTestCheckout, initGitTestCheckout } from "../platform/git-test-repository.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { ActiveMcpImplementation } from "../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { ExtensionState } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";

type IsExact<Actual, Expected> = [Actual] extends [Expected]
  ? [Expected] extends [Actual]
    ? true
    : false
  : false;

// Public rows remain closed even if a future change widens status to string.
void (true satisfies IsExact<
  PluginIndexRow["status"],
  | "installed"
  | "upgradable"
  | "partially-installed"
  | "partially-installed-upgradable"
  | "partially-upgradable"
  | "available"
  | "partially-available"
  | "unavailable"
  | "remote"
>);

type MarketplaceRecord = ExtensionState["marketplaces"][string];
type PluginRecord = MarketplaceRecord["plugins"][string];

interface HermeticScope {
  readonly cwd: string;
  readonly home: string;
}

interface InstalledFixture {
  readonly version: string;
  /** GV-01: the commit a record at a release tag holds. */
  readonly resolvedSha?: string;
  readonly enabled?: boolean;
  /** The options the record declares, when it declares any. */
  readonly userConfig?: PluginRecord["userConfig"];
  readonly unsupported?: readonly string[];
  /** MREC-01: the servers the record holds, as an install writes them. */
  readonly mcpServerConfigs?: PluginRecord["mcpServerConfigs"];
  /** UF-1: the record's plugin root, when it is not the plugin's own tree. */
  readonly resolvedSource?: string;
}

interface FixturePlugin {
  readonly name: string;
  /** Manifest `source`. Defaults to the sibling `./plugins/<name>` tree. */
  readonly source?: unknown;
  /** Declare the plugin in `marketplace.json` (default true). */
  readonly inManifest?: boolean;
  readonly manifestVersion?: string;
  /** The plugin.json version, when it differs from the manifest entry's. */
  readonly pluginJsonVersion?: string;
  /**
   * Declare an unsupported component kind on the manifest entry, beside an
   * empty `skills` folder, so the plugin stays partially available.
   */
  readonly declaresUnsupported?: boolean;
  /**
   * Declare a non-empty `binaries` map, unsupported only for an official
   * marketplace, beside an empty `skills` folder.
   */
  readonly declaresBinaries?: boolean;
  /** Create the on-disk plugin tree (default true). */
  readonly pluginTree?: boolean;
  /** The `.mcp.json` text the plugin tree ships, when it ships one. */
  readonly mcpJson?: string;
  /** The `hooks/hooks.json` text the plugin tree ships, when it ships one. */
  readonly hooksJson?: string;
  readonly installed?: InstalledFixture;
}

interface BucketizerCase {
  readonly title: string;
  /** Marketplace name; doubles as the temporary-directory label. */
  readonly marketplace: string;
  readonly plugins: () => readonly FixturePlugin[];
  readonly rows: readonly PluginIndexRow[];
}

/** One sse server: pi-mcp-adapter runs it, Pi's built-in MCP cannot. */
const SSE_MCP_JSON = JSON.stringify({
  mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } },
});

function refuseNetwork(): Promise<Response> {
  throw new Error("the completion resolver must not reach the network");
}

/**
 * One temporary working directory and one temporary home per case, with the
 * agent-directory variable cleared: `getAgentDir()` reads it before `homedir()`,
 * so an ambient value would defeat a hermetic `HOME` (SC-1). Removal and both
 * environment restores are registered before the resolver runs.
 */
async function createHermeticScope(t: TestContext, label: string): Promise<HermeticScope> {
  const { cwd, home } = await createHermeticEnvironment(t, `edge-deps-${label}-`);
  t.mock.method(globalThis, "fetch", refuseNetwork);
  return { cwd, home };
}

function marketplaceRootIn(cwd: string, marketplaceName: string): string {
  return path.join(cwd, "marketplaces", marketplaceName);
}

function manifestPathIn(cwd: string, marketplaceName: string): string {
  return path.join(marketplaceRootIn(cwd, marketplaceName), ".claude-plugin", "marketplace.json");
}

function pluginRootIn(cwd: string, marketplaceName: string, pluginName: string): string {
  return path.join(marketplaceRootIn(cwd, marketplaceName), "plugins", pluginName);
}

function pluginRecord(resolvedSource: string, installed: InstalledFixture): PluginRecord {
  const unsupported = installed.unsupported ?? [];
  return {
    version: installed.version,
    resolvedSource: installed.resolvedSource ?? resolvedSource,
    ...(installed.resolvedSha !== undefined && { resolvedSha: installed.resolvedSha }),
    mcpServerConfigs: installed.mcpServerConfigs ?? [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: installed.userConfig ?? null,
    compatibilityBasis: "neutral",
    hookEntries: [],
    compatibility: {
      installable: unsupported.length === 0,
      notes: [],
      supported: [],
      unsupported: [...unsupported],
    },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: installed.enabled ?? true,
    provenance: "explicit",
    installedAt: "2026-06-17T00:00:00.000Z",
    updatedAt: "2026-06-17T00:00:00.000Z",
  };
}

function marketplaceRecord(
  cwd: string,
  marketplaceName: string,
  plugins: Record<string, PluginRecord>,
  source?: MarketplaceRecord["source"],
): MarketplaceRecord {
  const marketplaceRoot = marketplaceRootIn(cwd, marketplaceName);
  return {
    name: marketplaceName,
    scope: "project",
    source: source ?? { kind: "path", raw: marketplaceRoot },
    addedFromCwd: cwd,
    manifestPath: manifestPathIn(cwd, marketplaceName),
    marketplaceRoot,
    lastSuccessfulManifest: JSON.stringify({
      name: marketplaceName,
      owner: { name: "fixtures" },
      plugins: [],
    }),
    plugins,
  };
}

async function writeStateFile(cwd: string, records: readonly MarketplaceRecord[]): Promise<void> {
  const extensionRoot = path.join(cwd, ".pi", "pi-claude-marketplace");
  await mkdir(extensionRoot, { recursive: true });
  await saveState(extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: Object.fromEntries(records.map((record) => [record.name, record])),
  });
}

/**
 * Write one plugin's tree under `pluginRoot`: its `plugin.json`, the files the
 * fixture ships, and an empty `skills` folder beside an unsupported kind.
 */
async function writePluginTree(pluginRoot: string, plugin: FixturePlugin): Promise<void> {
  const pluginJsonVersion = plugin.pluginJsonVersion ?? plugin.manifestVersion;
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({
      name: plugin.name,
      ...(pluginJsonVersion === undefined ? {} : { version: pluginJsonVersion }),
    }),
    "utf8",
  );
  if (plugin.mcpJson !== undefined) {
    await writeFile(path.join(pluginRoot, ".mcp.json"), plugin.mcpJson, "utf8");
  }

  if (plugin.hooksJson !== undefined) {
    await mkdir(path.join(pluginRoot, "hooks"), { recursive: true });
    await writeFile(path.join(pluginRoot, "hooks", "hooks.json"), plugin.hooksJson, "utf8");
  }

  if (plugin.declaresUnsupported === true || plugin.declaresBinaries === true) {
    await mkdir(path.join(pluginRoot, "skills"));
  }
}

/**
 * Lay out a marketplace inside the case's own working directory:
 * `marketplace.json`, the declared plugin trees, and the state record that names
 * them. The record names a local folder, or `source`, whose checkout the folder
 * then stands for. Everything lives under `cwd`, so the case's removal covers it.
 */
async function layoutMarketplace(
  cwd: string,
  marketplaceName: string,
  plugins: readonly FixturePlugin[],
  source?: MarketplaceRecord["source"],
): Promise<void> {
  const manifestPath = manifestPathIn(cwd, marketplaceName);
  await mkdir(path.dirname(manifestPath), { recursive: true });
  const manifestEntries = plugins
    .filter((plugin) => plugin.inManifest !== false)
    .map((plugin) => ({
      name: plugin.name,
      source: plugin.source ?? `./plugins/${plugin.name}`,
      ...(plugin.manifestVersion === undefined ? {} : { version: plugin.manifestVersion }),
      ...(plugin.declaresUnsupported === true ? { lspServers: { ls: {} } } : {}),
      ...(plugin.declaresBinaries === true
        ? { binaries: { tool: "https://example.com/tool" } }
        : {}),
    }));
  await writeFile(
    manifestPath,
    JSON.stringify({
      name: marketplaceName,
      owner: { name: "fixtures" },
      plugins: manifestEntries,
    }),
    "utf8",
  );

  const records: Record<string, PluginRecord> = {};
  for (const plugin of plugins) {
    const pluginRoot = pluginRootIn(cwd, marketplaceName, plugin.name);
    if (plugin.pluginTree !== false) {
      await writePluginTree(pluginRoot, plugin);
    }

    if (plugin.installed !== undefined) {
      records[plugin.name] = pluginRecord(pluginRoot, plugin.installed);
    }
  }

  await writeStateFile(cwd, [marketplaceRecord(cwd, marketplaceName, records, source)]);
}

/** The files under the project scope's cache folder, or none when it does not exist. */
async function cacheFilesOf(cwd: string): Promise<readonly string[]> {
  const cacheDirectory = path.join(cwd, ".pi", "pi-claude-marketplace", "cache");
  return readdir(cacheDirectory, { recursive: true }).catch(() => []);
}

describe("loadStateForScope", () => {
  test("projects every recorded marketplace to its plugin records", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "state-projection");
    const pluginRoot = pluginRootIn(scope.cwd, "team-mp", "plug");
    await writeStateFile(scope.cwd, [
      marketplaceRecord(scope.cwd, "team-mp", {
        plug: pluginRecord(pluginRoot, { version: "1.0.0" }),
      }),
      marketplaceRecord(scope.cwd, "empty-mp", {}),
    ]);
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const expectedState = {
      marketplaces: {
        "team-mp": { plugins: { plug: pluginRecord(pluginRoot, { version: "1.0.0" }) } },
        "empty-mp": { plugins: {} },
      },
    } satisfies { readonly marketplaces: Record<string, MarketplaceStateRecordLike> };

    // act
    const scopeState = await resolver.loadStateForScope("project");

    // assert
    assert.deepStrictEqual(scopeState, expectedState);
  });

  test("reports no marketplaces when the scope has no state file", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "state-absent");
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const expectedState = { marketplaces: {} };

    // act
    const scopeState = await resolver.loadStateForScope("project");

    // assert
    assert.deepStrictEqual(scopeState, expectedState);
  });
});

const bucketizerCases = [
  {
    title: "keeps an installed record at the manifest version installed",
    marketplace: "installed-mp",
    plugins: () => [{ name: "plug", manifestVersion: "1.0.0", installed: { version: "1.0.0" } }],
    rows: [{ name: "plug", status: "installed" }],
  },
  {
    title: "GV-01: marks a record at a release tag's commit upgradable to the manifest version",
    marketplace: "tagged-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "1.0.0",
        installed: { version: "1.0.0-0123456789ab", resolvedSha: "0123456789ab".repeat(3) },
      },
    ],
    rows: [{ name: "plug", status: "upgradable" }],
  },
  {
    title: "marks an installed record with a newer manifest version upgradable",
    marketplace: "upgradable-mp",
    plugins: () => [{ name: "plug", manifestVersion: "2.0.0", installed: { version: "1.0.0" } }],
    rows: [{ name: "plug", status: "upgradable" }],
  },
  {
    title: "GLK-07: keeps a record at its plugin.json version installed when the entry differs",
    marketplace: "plugin-json-current-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        pluginJsonVersion: "1.0.0",
        installed: { version: "1.0.0" },
      },
    ],
    rows: [{ name: "plug", status: "installed" }],
  },
  {
    title: "GLK-07: marks a record upgradable to a newer plugin.json version the entry omits",
    marketplace: "plugin-json-newer-mp",
    plugins: () => [{ name: "plug", pluginJsonVersion: "2.0.0", installed: { version: "1.0.0" } }],
    rows: [{ name: "plug", status: "upgradable" }],
  },
  {
    title: "GLK-07: marks a git record with no mirror upgradable to a newer entry version",
    marketplace: "cold-git-upgrade-mp",
    plugins: () => [
      {
        name: "plug",
        source: { source: "url", url: "https://example.com/plugin.git" },
        manifestVersion: "2.0.0",
        pluginTree: false,
        installed: { version: "1.0.0" },
      },
    ],
    rows: [{ name: "plug", status: "upgradable" }],
  },
  {
    title: "marks an installed record whose newer candidate is degraded partially upgradable",
    marketplace: "partial-upgrade-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        declaresUnsupported: true,
        installed: { version: "1.0.0" },
      },
    ],
    rows: [{ name: "plug", status: "partially-upgradable" }],
  },
  {
    title: "marks a degraded record at the manifest version partially installed",
    marketplace: "degraded-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "1.0.0",
        installed: { version: "1.0.0", unsupported: ["lspServers"] },
      },
    ],
    rows: [{ name: "plug", status: "partially-installed" }],
  },
  {
    title:
      "promotes a degraded record with a clean newer candidate to partially installed upgradable",
    marketplace: "degraded-upgrade-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        installed: { version: "1.0.0", unsupported: ["lspServers"] },
      },
    ],
    rows: [{ name: "plug", status: "partially-installed-upgradable" }],
  },
  {
    title: "keeps a degraded record with a degraded newer candidate partially installed upgradable",
    marketplace: "degraded-partial-upgrade-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        declaresUnsupported: true,
        installed: { version: "1.0.0", unsupported: ["lspServers"] },
      },
    ],
    rows: [{ name: "plug", status: "partially-installed-upgradable" }],
  },
  {
    title: "keeps a degraded record whose newer candidate has no plugin tree partially installed",
    marketplace: "degraded-gone-candidate-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        pluginTree: false,
        installed: { version: "1.0.0", unsupported: ["lspServers"] },
      },
    ],
    rows: [{ name: "plug", status: "partially-installed" }],
  },
  {
    title: "freezes a disabled record whose manifest version drifted at installed (ENBL-02)",
    marketplace: "disabled-drift-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        installed: { version: "1.0.0", enabled: false },
      },
    ],
    rows: [{ name: "plug", status: "installed" }],
  },
  {
    title: "freezes a disabled degraded record at installed (ENBL-05)",
    marketplace: "disabled-degraded-mp",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        installed: { version: "1.0.0", enabled: false, unsupported: ["lspServers"] },
      },
    ],
    rows: [{ name: "plug", status: "installed" }],
  },
  {
    title: "keeps an installed record that the manifest no longer declares installed",
    marketplace: "unlisted-install-mp",
    plugins: () => [{ name: "plug", inManifest: false, installed: { version: "1.0.0" } }],
    rows: [{ name: "plug", status: "installed" }],
  },
  {
    title: "offers a not-installed entry with a plugin tree as available",
    marketplace: "available-mp",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0" }],
    rows: [{ name: "plug", status: "available" }],
  },
  {
    title: "marks a not-installed binaries entry of an official marketplace partially available",
    marketplace: "claude-plugins-official",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0", declaresBinaries: true }],
    rows: [{ name: "plug", status: "partially-available" }],
  },
  {
    title:
      "marks an upgrade candidate with binaries of an official marketplace partially upgradable",
    marketplace: "claude-plugins-official",
    plugins: () => [
      {
        name: "plug",
        manifestVersion: "2.0.0",
        declaresBinaries: true,
        installed: { version: "1.0.0" },
      },
    ],
    rows: [{ name: "plug", status: "partially-upgradable" }],
  },
  {
    title: "marks a not-installed entry with an unsupported component partially available",
    marketplace: "unsupported-mp",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0", declaresUnsupported: true }],
    rows: [{ name: "plug", status: "partially-available" }],
  },
  {
    title: "marks a not-installed entry without a plugin tree unavailable",
    marketplace: "missing-tree-mp",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0", pluginTree: false }],
    rows: [{ name: "plug", status: "unavailable" }],
  },
  {
    title: "marks every not-fetched git-source entry remote (RSTA-01)",
    marketplace: "git-source-mp",
    plugins: () => [
      {
        name: "url-plug",
        source: { source: "url", url: "https://example.com/plugin.git" },
        manifestVersion: "1.0.0",
        pluginTree: false,
      },
      {
        name: "subdir-plug",
        source: {
          source: "git-subdir",
          url: "https://example.com/repo.git",
          path: "packages/plug",
          ref: "main",
        },
        manifestVersion: "1.0.0",
        pluginTree: false,
      },
      {
        name: "github-plug",
        source: { source: "github", repo: "owner/repo" },
        manifestVersion: "1.0.0",
        pluginTree: false,
      },
    ],
    rows: [
      { name: "url-plug", status: "remote" },
      { name: "subdir-plug", status: "remote" },
      { name: "github-plug", status: "remote" },
    ],
  },
  {
    title: "lists installed rows before the manifest entries that are not installed",
    marketplace: "ordered-mp",
    plugins: () => [
      { name: "alpha", manifestVersion: "2.0.0" },
      { name: "beta", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
      { name: "gamma", manifestVersion: "3.0.0" },
    ],
    rows: [
      { name: "beta", status: "installed" },
      { name: "alpha", status: "available" },
      { name: "gamma", status: "available" },
    ],
  },
] satisfies readonly BucketizerCase[];

describe("pluginRows", () => {
  for (const { title, marketplace, plugins, rows } of bucketizerCases) {
    test(title, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, marketplace);
      await layoutMarketplace(scope.cwd, marketplace, plugins());
      const resolver = makeLocationsResolver(scope.cwd, "adapter");
      const expectedRows = rows;

      // act
      const pluginRows = await resolver.pluginRows("project", marketplace, createCompletionCache());

      // assert
      assert.deepStrictEqual(pluginRows, expectedRows);
    });
  }

  test("gives no rows and logs nothing when the scope has no record for the marketplace", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "absent-record");
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const debugLines = captureDebugLog(t);

    // act
    const pluginRows = await resolver.pluginRows("project", "absent-mp", createCompletionCache());

    // assert
    assert.deepStrictEqual(pluginRows, []);
    assert.deepStrictEqual(debugLines, []);
  });

  test("SCACHE-05 / TC-8: a broken catalog gives no rows and stores nothing, and its repair gives them at once", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "broken-manifest");
    await layoutMarketplace(scope.cwd, "broken-mp", [{ name: "plug", manifestVersion: "1.0.0" }]);
    const manifestPath = manifestPathIn(scope.cwd, "broken-mp");
    const validManifest = await readFile(manifestPath, "utf8");
    await writeFile(manifestPath, "{", "utf8");
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const completionCache = createCompletionCache();
    const debugLines = captureDebugLog(t);

    // act
    const brokenRows = await resolver.pluginRows("project", "broken-mp", completionCache);
    const cacheFilesWhileBroken = await cacheFilesOf(scope.cwd);
    await writeFile(manifestPath, validManifest, "utf8");
    const repairedRows = await resolver.pluginRows("project", "broken-mp", completionCache);

    // assert
    assert.deepStrictEqual(brokenRows, []);
    assert.deepStrictEqual(cacheFilesWhileBroken, []);
    assert.deepStrictEqual(repairedRows, [{ name: "plug", status: "available" }]);
    assert.deepStrictEqual(await cacheFilesOf(scope.cwd), ["plugins", "plugins/broken-mp.json"]);
    assert.deepStrictEqual(
      debugLines.map((line) => line.split(" is not valid JSON: ")[0]),
      ["[completions] broken-mp in the project scope offers no plugin: marketplace.json"],
    );
  });

  test("NFR-2: a state file that does not load gives no rows and one log line", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "broken-state");
    await layoutMarketplace(scope.cwd, "team-mp", [{ name: "plug", manifestVersion: "1.0.0" }]);
    await writeFile(
      path.join(scope.cwd, ".pi", "pi-claude-marketplace", "state.json"),
      "{",
      "utf8",
    );
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const debugLines = captureDebugLog(t);

    // act
    const pluginRows = await resolver.pluginRows("project", "team-mp", createCompletionCache());

    // assert
    assert.deepStrictEqual(pluginRows, []);
    assert.deepStrictEqual(
      debugLines.map((line) => line.split(" is not valid JSON: ")[0]),
      ["[completions] team-mp in the project scope offers no plugin: state.json at state.json"],
    );
  });

  for (const { sourceLabel, source } of [
    {
      sourceLabel: "a url source",
      source: { kind: "url", raw: "https://example.test/a.git", url: "https://example.test/a.git" },
    },
    { sourceLabel: "a local folder (D-PS-15)", source: undefined },
  ]) {
    test(`SCACHE-01: another cache gives the same rows of ${sourceLabel} after the plugin folders are gone`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, "kept-facts");
      await layoutMarketplace(
        scope.cwd,
        "kept-mp",
        [
          { name: "held", pluginJsonVersion: "2.0.0", installed: { version: "1.0.0" } },
          { name: "fresh", manifestVersion: "1.0.0" },
        ],
        source,
      );
      const resolver = makeLocationsResolver(scope.cwd, "adapter");
      await resolver.pluginRows("project", "kept-mp", createCompletionCache());
      await rm(pluginRootIn(scope.cwd, "kept-mp", "held"), { recursive: true });
      await rm(pluginRootIn(scope.cwd, "kept-mp", "fresh"), { recursive: true });

      // act
      const pluginRows = await resolver.pluginRows("project", "kept-mp", createCompletionCache());

      // assert
      assert.deepStrictEqual(pluginRows, [
        { name: "held", status: "upgradable" },
        { name: "fresh", status: "available" },
      ]);
    });
  }

  test("SCACHE-03: an install record that appears between two lookups of one cache shows in the second", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "new-record");
    await layoutMarketplace(scope.cwd, "team-mp", [{ name: "plug", manifestVersion: "1.0.0" }]);
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const completionCache = createCompletionCache();

    // act
    const rowsBefore = await resolver.pluginRows("project", "team-mp", completionCache);
    await writeStateFile(scope.cwd, [
      marketplaceRecord(scope.cwd, "team-mp", {
        plug: pluginRecord(pluginRootIn(scope.cwd, "team-mp", "plug"), { version: "1.0.0" }),
      }),
    ]);
    const rowsAfter = await resolver.pluginRows("project", "team-mp", completionCache);

    // assert
    assert.deepStrictEqual(rowsBefore, [{ name: "plug", status: "available" }]);
    assert.deepStrictEqual(rowsAfter, [{ name: "plug", status: "installed" }]);
  });

  test("SCACHE-04: a plugin that is cloned between two lookups of one cache is available in the second", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "new-clone");
    const cloneUrl = "https://example.com/plugin";
    const plugin = {
      name: "plug",
      source: { source: "url", url: cloneUrl },
      manifestVersion: "1.0.0",
      pluginTree: false,
    };
    await layoutMarketplace(scope.cwd, "team-mp", [plugin]);
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const completionCache = createCompletionCache();

    // act
    const rowsBefore = await resolver.pluginRows("project", "team-mp", completionCache);
    const clone = await locationsFor("project", scope.cwd).pluginCloneDir(
      pluginMirrorKey(cloneUrl),
    );
    await writePluginTree(clone, plugin);
    await initGitTestCheckout(clone);
    await gitTestCheckout(clone).commitAll("plugin");
    const rowsAfter = await resolver.pluginRows("project", "team-mp", completionCache);

    // assert
    assert.deepStrictEqual(rowsBefore, [{ name: "plug", status: "remote" }]);
    assert.deepStrictEqual(rowsAfter, [{ name: "plug", status: "available" }]);
  });

  test("D-P6-22: one cache gives each MCP implementation its own statuses in turn", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "implementations-in-turn");
    await layoutMarketplace(scope.cwd, "sse-mp", [
      { name: "events", manifestVersion: "1.0.0", mcpJson: SSE_MCP_JSON },
    ]);
    const adapterResolver = makeLocationsResolver(scope.cwd, "adapter");
    const builtinResolver = makeLocationsResolver(scope.cwd, "builtin");
    const completionCache = createCompletionCache();

    // act
    const adapterRows = await adapterResolver.pluginRows("project", "sse-mp", completionCache);
    const builtinRows = await builtinResolver.pluginRows("project", "sse-mp", completionCache);
    const adapterRowsAgain = await adapterResolver.pluginRows("project", "sse-mp", completionCache);

    // assert
    assert.deepStrictEqual(adapterRows, [{ name: "events", status: "available" }]);
    assert.deepStrictEqual(builtinRows, [{ name: "events", status: "partially-available" }]);
    assert.deepStrictEqual(adapterRowsAgain, [{ name: "events", status: "available" }]);
  });

  // The servers of a record whose plugin root is outside its sources cannot
  // be read (UF-1), so a verdict read of it keeps the stored verdict and logs
  // one `mcp` debug line. `list` reads no verdict of a disabled record.
  const uncontainedCases = [
    {
      enabled: true,
      status: "partially-installed",
      logged: [
        "[mcp] recorded MCP servers unreadable: cannot read the MCP servers of events@uncontained-mp: uncontained",
      ],
    },
    { enabled: false, status: "installed", logged: [] },
  ] satisfies readonly {
    readonly enabled: boolean;
    readonly status: PluginIndexRow["status"];
    readonly logged: readonly string[];
  }[];

  for (const { enabled, status, logged } of uncontainedCases) {
    const recordLabel = enabled ? "an enabled" : "a disabled";
    test(`classifies ${recordLabel} uncontained record as ${status} with ${logged.length} verdict read(s)`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, `uncontained-${String(enabled)}`);
      await layoutMarketplace(scope.cwd, "uncontained-mp", [
        {
          name: "events",
          inManifest: false,
          installed: {
            version: "1.0.0",
            enabled,
            unsupported: ["mcpServers"],
            resolvedSource: path.join(scope.cwd, "outside", "events"),
          },
        },
      ]);
      const resolver = makeLocationsResolver(scope.cwd, "builtin");
      const debugLines = captureDebugLog(t);
      const expectedRows = [{ name: "events", status }];

      // act
      const pluginRows = await resolver.pluginRows(
        "project",
        "uncontained-mp",
        createCompletionCache(),
      );

      // assert
      assert.deepStrictEqual(pluginRows, expectedRows);
      assert.deepStrictEqual(debugLines, logged);
    });
  }

  const implementationCases = [
    { mcpImplementation: "adapter", sseStatus: "available" },
    { mcpImplementation: "builtin", sseStatus: "partially-available" },
    { mcpImplementation: "none", sseStatus: "available" },
  ] satisfies readonly {
    readonly mcpImplementation: ActiveMcpImplementation;
    readonly sseStatus: PluginIndexRow["status"];
  }[];

  for (const { mcpImplementation, sseStatus } of implementationCases) {
    test(`classifies a not-installed sse entry as ${sseStatus} for ${mcpImplementation}`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, `sse-${mcpImplementation}`);
      await layoutMarketplace(scope.cwd, "sse-mp", [
        { name: "events", manifestVersion: "1.0.0", mcpJson: SSE_MCP_JSON },
        { name: "plain", manifestVersion: "1.0.0" },
      ]);
      const resolver = makeLocationsResolver(scope.cwd, mcpImplementation);
      const expectedRows = [
        { name: "events", status: sseStatus },
        { name: "plain", status: "available" },
      ];

      // act
      const pluginRows = await resolver.pluginRows("project", "sse-mp", createCompletionCache());

      // assert
      assert.deepStrictEqual(pluginRows, expectedRows);
    });
  }

  /** One recorded sse server: pi-mcp-adapter runs it, Pi's built-in MCP cannot. */
  const sseRecord = (enabled: boolean): InstalledFixture => ({
    version: "1.0.0",
    enabled,
    mcpServerConfigs: [{ name: "events", config: { type: "sse", url: "http://127.0.0.1:9/sse" } }],
  });
  const recordCases = [
    { newerTree: "unavailable", enabled: true, mcpImplementation: "adapter", status: "upgradable" },
    { newerTree: "unavailable", enabled: true, mcpImplementation: "none", status: "upgradable" },
    {
      newerTree: "unavailable",
      enabled: true,
      mcpImplementation: "builtin",
      status: "partially-installed",
    },
    { newerTree: "installable", enabled: true, mcpImplementation: "adapter", status: "upgradable" },
    {
      newerTree: "installable",
      enabled: true,
      mcpImplementation: "builtin",
      status: "partially-installed-upgradable",
    },
    { newerTree: "unavailable", enabled: false, mcpImplementation: "builtin", status: "installed" },
  ] satisfies readonly {
    readonly newerTree: "installable" | "unavailable";
    readonly enabled: boolean;
    readonly mcpImplementation: ActiveMcpImplementation;
    readonly status: PluginIndexRow["status"];
  }[];

  for (const { newerTree, enabled, mcpImplementation, status } of recordCases) {
    const recordLabel = enabled ? "an sse record" : "a disabled sse record";
    test(`classifies ${recordLabel} with an ${newerTree} newer tree as ${status} for ${mcpImplementation}`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, `sse-record-${mcpImplementation}`);
      await layoutMarketplace(scope.cwd, "sse-record-mp", [
        {
          name: "events",
          manifestVersion: "2.0.0",
          mcpJson: SSE_MCP_JSON,
          ...(newerTree === "unavailable" && { hooksJson: "this is not JSON" }),
          installed: sseRecord(enabled),
        },
      ]);
      const resolver = makeLocationsResolver(scope.cwd, mcpImplementation);
      const expectedRows = [{ name: "events", status }];

      // act
      const pluginRows = await resolver.pluginRows(
        "project",
        "sse-record-mp",
        createCompletionCache(),
      );

      // assert
      assert.deepStrictEqual(pluginRows, expectedRows);
    });
  }
});

/** A declared text option, with `extra` fields. */
function textOption(extra: Readonly<Record<string, unknown>> = {}): Record<string, unknown> {
  return { type: "string", title: "Title", description: "Text.", ...extra };
}

describe("configurableOptions", () => {
  test("D-PO3-07 / D-PO4-03: maps each installed plugin with options, a sensitive one too, to its keys, and leaves out the others", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "configurable");
    const installedWith = (userConfig: PluginRecord["userConfig"], enabled = true): PluginRecord =>
      pluginRecord(pluginRootIn(scope.cwd, "team-mp", "plug"), {
        version: "1.0.0",
        userConfig,
        enabled,
      });
    await writeStateFile(scope.cwd, [
      marketplaceRecord(scope.cwd, "team-mp", {
        mixed: installedWith({
          url: textOption({ required: true }),
          token: textOption({ sensitive: true }),
          depth: textOption({ default: "3" }),
          area: textOption(),
        }),
        off: installedWith({ mode: textOption() }, false),
        sealed: installedWith({ token: textOption({ sensitive: true, required: true }) }),
        plain: installedWith(null),
        empty: installedWith({}),
        broken: installedWith({ mode: { type: "string" } }),
      }),
      marketplaceRecord(scope.cwd, "other-mp", { mixed: installedWith({ mode: textOption() }) }),
    ]);
    const resolver = makeLocationsResolver(scope.cwd, "adapter");

    // act
    const configurable = await resolver.configurableOptions("project");

    // assert
    assert.deepStrictEqual(
      [...configurable],
      [
        ["mixed@team-mp", ["url", "token", "depth", "area"]],
        ["off@team-mp", ["mode"]],
        ["sealed@team-mp", ["token"]],
        ["mixed@other-mp", ["mode"]],
      ],
    );
  });

  test("rejects when the state file of the scope does not load", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "configurable-broken-state");
    await writeStateFile(scope.cwd, []);
    await writeFile(
      path.join(scope.cwd, ".pi", "pi-claude-marketplace", "state.json"),
      JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION - 1, marketplaces: {} }),
      "utf8",
    );
    const resolver = makeLocationsResolver(scope.cwd, "adapter");

    // act & assert
    await assert.rejects(() => resolver.configurableOptions("project"), StateGenerationError);
  });
});

type Relate = NonNullable<Parameters<typeof makeLocationsResolver>[2]>;

/** A relation that answers each call with the next of `kinds`, counting the calls. */
function relationsInTurn(...kinds: readonly ("distinct" | "shared")[]): {
  readonly relate: Relate;
  calls(): number;
} {
  let calls = 0;
  return {
    relate: () => {
      const kind = kinds[calls];
      calls += 1;
      if (kind === undefined) {
        throw new Error("the relation was asked more often than the case expected");
      }

      return Promise.resolve({ kind });
    },
    calls: () => calls,
  };
}

describe("ISO-01: completion reads the project scope as empty while the scope roots are not two folders", () => {
  for (const { relation, relate } of [
    { relation: "shared", relate: (): Relate => relationsInTurn("shared").relate },
    {
      relation: "uncertain",
      relate: (): Relate => () => Promise.reject(new Error("relation failed")),
    },
  ]) {
    test(`reads no project marketplace, row, or option while the roots are ${relation}`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, `roots-${relation}`);
      const userConfig = { mode: textOption() };
      await layoutMarketplace(scope.cwd, "team-mp", [
        { name: "plug", manifestVersion: "1.0.0", installed: { version: "1.0.0", userConfig } },
      ]);
      const resolver = makeLocationsResolver(scope.cwd, "adapter", relate());

      // act
      const scopeState = await resolver.loadStateForScope("project");
      const pluginRows = await resolver.pluginRows("project", "team-mp", createCompletionCache());
      const configurable = await resolver.configurableOptions("project");

      // assert
      assert.deepStrictEqual(scopeState, { marketplaces: {} });
      assert.deepStrictEqual(pluginRows, []);
      assert.deepStrictEqual([...configurable], []);
    });
  }

  test("asks the relation once per resolver, and never for the user scope", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "roots-once");
    await layoutMarketplace(scope.cwd, "team-mp", [
      { name: "plug", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
    ]);
    const relation = relationsInTurn("distinct");
    const resolver = makeLocationsResolver(scope.cwd, "adapter", relation.relate);

    // act
    const userState = await resolver.loadStateForScope("user");
    const userRows = await resolver.pluginRows("user", "team-mp", createCompletionCache());
    const projectState = await resolver.loadStateForScope("project");
    const projectRows = await resolver.pluginRows("project", "team-mp", createCompletionCache());

    // assert
    assert.deepStrictEqual(userState, { marketplaces: {} });
    assert.deepStrictEqual(userRows, []);
    assert.deepStrictEqual(Object.keys(projectState.marketplaces), ["team-mp"]);
    assert.deepStrictEqual(projectRows, [{ name: "plug", status: "installed" }]);
    assert.strictEqual(relation.calls(), 1);
  });

  test("gives each resolver its own relation, so the next lookup sees a change of the roots", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "roots-per-lookup");
    await layoutMarketplace(scope.cwd, "team-mp", [
      { name: "plug", manifestVersion: "1.0.0", installed: { version: "1.0.0" } },
    ]);
    const relation = relationsInTurn("shared", "distinct");
    const shared = makeLocationsResolver(scope.cwd, "adapter", relation.relate);
    const distinct = makeLocationsResolver(scope.cwd, "adapter", relation.relate);

    // act
    const sharedRows = await shared.pluginRows("project", "team-mp", createCompletionCache());
    const distinctRows = await distinct.pluginRows("project", "team-mp", createCompletionCache());

    // assert
    assert.deepStrictEqual(sharedRows, []);
    assert.deepStrictEqual(distinctRows, [{ name: "plug", status: "installed" }]);
    assert.strictEqual(relation.calls(), 2);
  });
});
