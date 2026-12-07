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
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  makeLocationsResolver,
  type MarketplaceStateRecordLike,
} from "../../extensions/pi-claude-marketplace/orchestrators/edge-deps.ts";
import {
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { ManifestSoftFailError } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { InvalidMarketplaceManifestError } from "../../extensions/pi-claude-marketplace/shared/errors.ts";
import { captureDebugLog } from "../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../platform/hermetic-environment.ts";

import type { ActiveMcpImplementation } from "../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type { ExtensionState } from "../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { PluginIndexRow } from "../../extensions/pi-claude-marketplace/shared/completion-cache.ts";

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
  readonly unsupported?: readonly string[];
  /** MREC-01: the servers the record holds, as an install writes them. */
  readonly mcpServerConfigs?: PluginRecord["mcpServerConfigs"];
  /**
   * MREC-02: the members a record written before them lacks, for the cases
   * that pin the reader fallback RMV-04 removes. The flip that makes the
   * members required deletes those cases and this option together.
   */
  readonly earlierRecordOmits?: readonly "mcpServerConfigs"[];
}

interface FixturePlugin {
  readonly name: string;
  /** Manifest `source` string. Defaults to the sibling `./plugins/<name>` tree. */
  readonly source?: string;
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
    resolvedSource,
    ...(installed.resolvedSha !== undefined && { resolvedSha: installed.resolvedSha }),
    ...(installed.earlierRecordOmits?.includes("mcpServerConfigs") !== true && {
      mcpServerConfigs: installed.mcpServerConfigs ?? [],
    }),
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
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
): MarketplaceRecord {
  const marketplaceRoot = marketplaceRootIn(cwd, marketplaceName);
  return {
    name: marketplaceName,
    scope: "project",
    source: { kind: "path", raw: marketplaceRoot },
    addedFromCwd: cwd,
    manifestPath: manifestPathIn(cwd, marketplaceName),
    marketplaceRoot,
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
 * Lay out a path-source marketplace inside the case's own working directory:
 * `marketplace.json`, the declared plugin trees, and the state record that names
 * them. Everything lives under `cwd`, so the case's removal covers it.
 */
async function layoutMarketplace(
  cwd: string,
  marketplaceName: string,
  plugins: readonly FixturePlugin[],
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
    JSON.stringify({ name: marketplaceName, plugins: manifestEntries }),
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

  await writeStateFile(cwd, [marketplaceRecord(cwd, marketplaceName, records)]);
}

describe("pluginCachePath", () => {
  test("derives the project-scope per-marketplace cache file", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "index-project");
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const expectedCachePath = path.join(
      scope.cwd,
      ".pi",
      "pi-claude-marketplace",
      "cache",
      "plugins",
      "team-mp.json",
    );

    // act
    const cachePath = await resolver.pluginCachePath("project", "team-mp");

    // assert
    assert.strictEqual(cachePath, expectedCachePath);
  });

  test("derives the user-scope per-marketplace cache file", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "index-user");
    const resolver = makeLocationsResolver(scope.cwd, "adapter");
    const expectedCachePath = path.join(
      scope.home,
      ".pi",
      "agent",
      "pi-claude-marketplace",
      "cache",
      "plugins",
      "team-mp.json",
    );

    // act
    const cachePath = await resolver.pluginCachePath("user", "team-mp");

    // assert
    assert.strictEqual(cachePath, expectedCachePath);
  });
});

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
    rows: [{ name: "plug", status: "installed", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "upgradable", version: "1.0.0-0123456789ab" }],
  },
  {
    title: "marks an installed record with a newer manifest version upgradable",
    marketplace: "upgradable-mp",
    plugins: () => [{ name: "plug", manifestVersion: "2.0.0", installed: { version: "1.0.0" } }],
    rows: [{ name: "plug", status: "upgradable", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "installed", version: "1.0.0" }],
  },
  {
    title: "GLK-07: marks a record upgradable to a newer plugin.json version the entry omits",
    marketplace: "plugin-json-newer-mp",
    plugins: () => [{ name: "plug", pluginJsonVersion: "2.0.0", installed: { version: "1.0.0" } }],
    rows: [{ name: "plug", status: "upgradable", version: "1.0.0" }],
  },
  {
    title: "GLK-07: marks a git record with no mirror upgradable to a newer entry version",
    marketplace: "cold-git-upgrade-mp",
    plugins: () => [
      {
        name: "plug",
        source: "https://example.com/plugin.git",
        manifestVersion: "2.0.0",
        pluginTree: false,
        installed: { version: "1.0.0" },
      },
    ],
    rows: [{ name: "plug", status: "upgradable", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "partially-upgradable", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "partially-installed", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "partially-installed-upgradable", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "partially-installed-upgradable", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "partially-installed", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "installed", version: "1.0.0" }],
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
    rows: [{ name: "plug", status: "installed", version: "1.0.0" }],
  },
  {
    title: "keeps an installed record that the manifest no longer declares installed",
    marketplace: "unlisted-install-mp",
    plugins: () => [{ name: "plug", inManifest: false, installed: { version: "1.0.0" } }],
    rows: [{ name: "plug", status: "installed", version: "1.0.0" }],
  },
  {
    title: "offers a not-installed entry with a plugin tree as available",
    marketplace: "available-mp",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0" }],
    rows: [{ name: "plug", status: "available", version: "3.0.0" }],
  },
  {
    title: "omits the version of a not-installed entry that declares none",
    marketplace: "unversioned-mp",
    plugins: () => [{ name: "plug" }],
    rows: [{ name: "plug", status: "available" }],
  },
  {
    title: "marks a not-installed binaries entry of an official marketplace partially available",
    marketplace: "claude-plugins-official",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0", declaresBinaries: true }],
    rows: [{ name: "plug", status: "partially-available", version: "3.0.0" }],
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
    rows: [{ name: "plug", status: "partially-upgradable", version: "1.0.0" }],
  },
  {
    title: "marks a not-installed entry with an unsupported component partially available",
    marketplace: "unsupported-mp",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0", declaresUnsupported: true }],
    rows: [{ name: "plug", status: "partially-available", version: "3.0.0" }],
  },
  {
    title: "marks a not-installed entry without a plugin tree unavailable",
    marketplace: "missing-tree-mp",
    plugins: () => [{ name: "plug", manifestVersion: "3.0.0", pluginTree: false }],
    rows: [{ name: "plug", status: "unavailable", version: "3.0.0" }],
  },
  {
    title: "marks every not-fetched git-source entry remote (RSTA-01)",
    marketplace: "git-source-mp",
    plugins: () => [
      {
        name: "url-plug",
        source: "https://example.com/plugin.git",
        manifestVersion: "1.0.0",
        pluginTree: false,
      },
      {
        name: "subdir-plug",
        source: "https://example.com/repo.git#main:packages/plug",
        manifestVersion: "1.0.0",
        pluginTree: false,
      },
      {
        name: "github-plug",
        source: "owner/repo",
        manifestVersion: "1.0.0",
        pluginTree: false,
      },
    ],
    rows: [
      { name: "url-plug", status: "remote", version: "1.0.0" },
      { name: "subdir-plug", status: "remote", version: "1.0.0" },
      { name: "github-plug", status: "remote", version: "1.0.0" },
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
      { name: "beta", status: "installed", version: "1.0.0" },
      { name: "alpha", status: "available", version: "2.0.0" },
      { name: "gamma", status: "available", version: "3.0.0" },
    ],
  },
] satisfies readonly BucketizerCase[];

describe("loadManifestForMarketplace", () => {
  for (const { title, marketplace, plugins, rows } of bucketizerCases) {
    test(title, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, marketplace);
      await layoutMarketplace(scope.cwd, marketplace, plugins());
      const resolver = makeLocationsResolver(scope.cwd, "adapter");
      const expectedRows = rows;

      // act
      const indexRows = await resolver.loadManifestForMarketplace("project", marketplace);

      // assert
      assert.deepStrictEqual(indexRows, expectedRows);
    });
  }

  test("reports a soft failure when the scope has no record for the marketplace", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "absent-record");
    const resolver = makeLocationsResolver(scope.cwd, "adapter");

    // act
    const rejection = resolver.loadManifestForMarketplace("project", "absent-mp");

    // assert
    await assert.rejects(rejection, (error: unknown) => {
      assert.ok(error instanceof ManifestSoftFailError);
      assert.ok(error.cause instanceof Error);
      assert.strictEqual(
        error.cause.message,
        'Marketplace "absent-mp" has no state record in scope "project".',
      );
      return true;
    });
  });

  test("reports a soft failure when the marketplace manifest is not valid JSON", async (t) => {
    // arrange
    const scope = await createHermeticScope(t, "broken-manifest");
    const manifestPath = manifestPathIn(scope.cwd, "broken-mp");
    await mkdir(path.dirname(manifestPath), { recursive: true });
    await writeFile(manifestPath, "{", "utf8");
    await writeStateFile(scope.cwd, [marketplaceRecord(scope.cwd, "broken-mp", {})]);
    const resolver = makeLocationsResolver(scope.cwd, "adapter");

    // act
    const rejection = resolver.loadManifestForMarketplace("project", "broken-mp");

    // assert
    await assert.rejects(rejection, (error: unknown) => {
      assert.ok(error instanceof ManifestSoftFailError);
      assert.ok(error.cause instanceof InvalidMarketplaceManifestError);
      assert.ok(error.cause.cause instanceof SyntaxError);
      return true;
    });
  });

  // The servers of a legacy record that names `mcpServers` and that the
  // manifest no longer declares cannot be re-resolved, so a verdict read of it
  // logs one `mcp` debug line. `list` reads no verdict of a disabled record.
  const legacyCases = [
    {
      enabled: true,
      status: "partially-installed",
      logged: [
        "[mcp] recorded MCP servers unreadable: cannot read the MCP servers of events@legacy-mp: not-in-manifest",
      ],
    },
    { enabled: false, status: "installed", logged: [] },
  ] satisfies readonly {
    readonly enabled: boolean;
    readonly status: PluginIndexRow["status"];
    readonly logged: readonly string[];
  }[];

  for (const { enabled, status, logged } of legacyCases) {
    const recordLabel = enabled ? "an enabled" : "a disabled";
    test(`classifies ${recordLabel} legacy record as ${status} with ${logged.length} verdict read(s)`, async (t) => {
      // arrange
      const scope = await createHermeticScope(t, `legacy-${String(enabled)}`);
      await layoutMarketplace(scope.cwd, "legacy-mp", [
        {
          name: "events",
          inManifest: false,
          installed: {
            version: "1.0.0",
            enabled,
            unsupported: ["mcpServers"],
            earlierRecordOmits: ["mcpServerConfigs"],
          },
        },
      ]);
      const resolver = makeLocationsResolver(scope.cwd, "builtin");
      const debugLines = captureDebugLog(t);
      const expectedRows = [{ name: "events", status, version: "1.0.0" }];

      // act
      const indexRows = await resolver.loadManifestForMarketplace("project", "legacy-mp");

      // assert
      assert.deepStrictEqual(indexRows, expectedRows);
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
        { name: "events", status: sseStatus, version: "1.0.0" },
        { name: "plain", status: "available", version: "1.0.0" },
      ];

      // act
      const indexRows = await resolver.loadManifestForMarketplace("project", "sse-mp");

      // assert
      assert.deepStrictEqual(indexRows, expectedRows);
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
      const expectedRows = [{ name: "events", status, version: "1.0.0" }];

      // act
      const indexRows = await resolver.loadManifestForMarketplace("project", "sse-record-mp");

      // assert
      assert.deepStrictEqual(indexRows, expectedRows);
    });
  }
});
