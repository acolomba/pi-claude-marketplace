import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test, { type TestContext } from "node:test";

import { pluginFactReader } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts";
import {
  classifyInstalledForImplementation,
  composeInstalledListRow,
  type ComposeInstalledListRowOptions,
  type InstalledListRow,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import { advanceWarmMirror, seedWarmMirror } from "./warm-mirror-seed.ts";

import type { ManifestPluginEntry } from "../../../extensions/pi-claude-marketplace/domain/manifest-lookup.ts";
import type { SavedPluginOptions } from "../../../extensions/pi-claude-marketplace/domain/option-values.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

type InstalledRowOptions = Parameters<typeof composeInstalledListRow>[0];

/**
 * The options of one case, which names `factOf` only when it gives the fact
 * itself, and `saved` only when the user saved option values.
 */
type InstalledRowCase = Omit<ComposeInstalledListRowOptions, "factOf"> &
  Partial<Pick<InstalledRowOptions, "factOf" | "saved">>;

/** Reads each fact from the real folders, for the record and the implementation of the case. */
function withFacts(options: InstalledRowCase): InstalledRowOptions {
  const { cwd, marketplace, mcpImplementation, pluginScope } = options;
  const locations = locationsFor(pluginScope, cwd);
  return {
    factOf: pluginFactReader({ locations, marketplace, mcpImplementation }),
    saved: { kind: "none" },
    ...options,
  };
}

type ComposeInstalledListRow = (options: InstalledRowCase) => Promise<InstalledListRow>;

function loadComposeInstalledListRow(): Promise<ComposeInstalledListRow> {
  return Promise.resolve((options) => composeInstalledListRow(withFacts(options)));
}

interface PluginRecordOverrides {
  readonly compatibility?: PluginInstallRecord["compatibility"];
  readonly enabled?: boolean;
  readonly forkCount?: number;
  readonly hookEntries?: PluginInstallRecord["hookEntries"];
  readonly resources?: PluginInstallRecord["resources"];
  readonly resolvedSha?: string;
  readonly resolvedVersion?: string;
  readonly version?: string;
}

function pluginRecord(overrides: PluginRecordOverrides = {}): PluginInstallRecord {
  return {
    version: "1.0.0",
    resolvedSource: "/plugin",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { agents: [], hooks: [], mcpServers: [], prompts: [], skills: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    ...overrides,
  };
}

interface ManifestEntryOverrides {
  readonly binaries?: Record<string, string>;
  readonly lspServers?: ManifestPluginEntry["lspServers"];
  readonly name?: string;
  readonly version?: string;
}

function manifestEntry(overrides: ManifestEntryOverrides = {}): ManifestPluginEntry {
  return {
    name: "alpha",
    source: "./alpha",
    version: "1.0.0",
    description: "Alpha plugin.",
    ...overrides,
  };
}

type MarketplaceRecord = ExtensionState["marketplaces"][string];

/** Which plugin a test marketplace record lists, the scope it names, and its name. */
interface MarketplaceRecordOverrides {
  readonly plugin?: string;
  readonly scope?: Scope;
  readonly name?: string;
}

interface InstalledEnvironment {
  readonly cwd: string;
  readonly marketplaceRoot: string;
  /**
   * The marketplace record `third-party` of `scope` (default `user`), which
   * lists `record` as `plugin` (default `alpha`).
   */
  readonly marketplaceFor: (
    record: PluginInstallRecord,
    overrides?: MarketplaceRecordOverrides,
  ) => MarketplaceRecord;
  readonly mcpImplementation: "adapter";
}

async function installedEnvironment(testContext: TestContext): Promise<InstalledEnvironment> {
  const environment = await createHermeticEnvironment(testContext, "list-installed-row-");
  // UF-1: the undefined `source` reads as a cloned marketplace, whose root
  // lies in the scope's checkout.
  const marketplaceRoot = path.join(
    locationsFor("user", environment.cwd).sourcesDir,
    "third-party",
  );
  await mkdir(marketplaceRoot, { recursive: true });
  return {
    cwd: environment.cwd,
    marketplaceRoot,
    marketplaceFor: (record, { plugin = "alpha", scope = "user", name = "third-party" } = {}) => ({
      name,
      scope,
      source: undefined,
      addedFromCwd: environment.cwd,
      manifestPath: path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
      marketplaceRoot,
      lastSuccessfulManifest: JSON.stringify({ name, owner: { name: "fixtures" }, plugins: [] }),
      plugins: { [plugin]: record },
    }),
    mcpImplementation: "adapter",
  };
}

test("composes a same-scope installed row with exact dependencies and description", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const entry = manifestEntry();
  const record = pluginRecord({
    resources: {
      agents: ["alpha-agent"],
      hooks: [],
      mcpServers: ["alpha-server"],
      prompts: [],
      skills: [],
      workflows: ["alpha:greet"],
    },
  });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }, "workflows"],
    version: "1.0.0",
    description: "Alpha plugin.",
    severity: "info",
    needsReload: false,
  });
});

for (const { label, scope, flags } of [
  { label: "plugin", scope: "user", flags: { agentHook: true } },
  { label: "skill", scope: "project", flags: { skillAgentHook: true } },
  { label: "plugin and skill", scope: "user", flags: { agentHook: true, skillAgentHook: true } },
] as const) {
  test(`a ${scope} record with ${label} agent hooks lists agents once before MCP and workflows`, async (t) => {
    // arrange
    const environment = await installedEnvironment(t);
    const record: PluginInstallRecord = {
      ...pluginRecord(),
      ...flags,
      hookEntries: "agentHook" in flags ? [{ event: "PreToolUse", matcher: "Bash" }] : [],
      resources: {
        agents: [],
        hooks: "agentHook" in flags ? ["alpha"] : [],
        mcpServers: ["alpha-server"],
        prompts: [],
        skills: "skillAgentHook" in flags ? ["alpha-check"] : [],
        workflows: ["alpha:greet"],
      },
    };
    const before = structuredClone(record);

    // act
    const row = await composeInstalledListRow(
      withFacts({
        ...environment,
        pluginName: "alpha",
        pluginScope: scope,
        marketplaceScope: scope,
        marketplace: environment.marketplaceFor(record, { scope }),
        lookup: { kind: "declared", entry: manifestEntry() },
      }),
    );

    // assert
    assert.deepStrictEqual(row, {
      status: "installed",
      name: "alpha",
      dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }, "workflows"],
      version: "1.0.0",
      description: "Alpha plugin.",
      severity: "info",
      needsReload: false,
    });
    assert.deepStrictEqual(record, before);
  });
}

for (const { label, hookEntries, dependencies } of [
  {
    label: "a SubagentStop hook needs",
    hookEntries: [{ event: "SubagentStop" }],
    dependencies: ["agents"],
  },
  {
    label: "a tool hook on Agent|Bash needs no",
    hookEntries: [{ event: "PreToolUse", matcher: "Agent|Bash" }],
    dependencies: [],
  },
]) {
  test(`HMAT-01 / HMAT-02: a record with no agent whose ${label} companion`, async (testContext) => {
    // arrange
    const composeInstalledListRow = await loadComposeInstalledListRow();
    const environment = await installedEnvironment(testContext);
    const record = pluginRecord({ hookEntries });

    // act
    const row = await composeInstalledListRow({
      ...environment,
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor(record),
      lookup: { kind: "declared", entry: manifestEntry() },
    });

    // assert
    assert.deepStrictEqual(row, {
      status: "installed",
      name: "alpha",
      dependencies,
      version: "1.0.0",
      description: "Alpha plugin.",
      severity: "info",
      needsReload: false,
    });
  });
}

for (const { label, overrides, dependencies } of [
  { label: "a fork count of 1 needs", overrides: { forkCount: 1 }, dependencies: ["agents"] },
  { label: "no fork count, as an old record has, needs no", overrides: {}, dependencies: [] },
]) {
  test(`D-RG6-07: a record with no agent and no hook whose ${label} companion`, async (testContext) => {
    // arrange
    const composeInstalledListRow = await loadComposeInstalledListRow();
    const environment = await installedEnvironment(testContext);
    const record = pluginRecord(overrides);

    // act
    const row = await composeInstalledListRow({
      ...environment,
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor(record),
      lookup: { kind: "declared", entry: manifestEntry() },
    });

    // assert
    assert.deepStrictEqual(row, {
      status: "installed",
      name: "alpha",
      dependencies,
      version: "1.0.0",
      description: "Alpha plugin.",
      severity: "info",
      needsReload: false,
    });
  });
}

for (const [status, overrides] of [
  ["installed", {}],
  ["disabled", { enabled: false }],
  [
    "partially-installed",
    {
      compatibility: { installable: false, notes: [], supported: [], unsupported: ["lspServers"] },
    },
  ],
] satisfies [string, PluginRecordOverrides][]) {
  test(`shows the catalog cause on an absent ${status} row`, async (t) => {
    // arrange
    const composeInstalledListRow = await loadComposeInstalledListRow();
    const environment = await installedEnvironment(t);
    const catalogNote = 'Removed from the "mp" marketplace';

    // act
    const row = await composeInstalledListRow({
      ...environment,
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor(pluginRecord(overrides)),
      lookup: { kind: "absent" },
      catalogNote,
    });

    // assert
    assert.equal(row.status, status);
    assert.ok("cause" in row);
    assert.deepEqual(row.cause, new Error(catalogNote));
  });
}

test("composes a cross-scope state-only row with the exact absence reason", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "project",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord(), { scope: "project" }),
    lookup: { kind: "absent" },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: [],
    version: "1.0.0",
    scope: "project",
    reasons: ["not in manifest"],
    severity: "info",
    needsReload: false,
  });
});

test("does not claim manifest absence when the manifest is unverified", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord()),
    lookup: { kind: "unverified" },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: [],
    version: "1.0.0",
    severity: "info",
    needsReload: false,
  });
});

test("composes a disabled row before version drift and partial state", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const entry = manifestEntry({ version: "9.0.0" });
  const record = pluginRecord({
    enabled: false,
    compatibility: {
      installable: false,
      notes: ["unsupported lspServers"],
      supported: [],
      unsupported: ["lspServers"],
    },
  });
  record.agentHook = true;

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "disabled",
    name: "alpha",
    version: "1.0.0",
    description: "Alpha plugin.",
    severity: "info",
    needsReload: false,
  });
});

test("composes a manifest-absent disabled row with no suspended reasons", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record = pluginRecord({
    enabled: false,
    compatibility: {
      installable: false,
      notes: ["unsupported lspServers"],
      supported: [],
      unsupported: ["lspServers"],
    },
  });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "absent" },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "disabled",
    name: "alpha",
    version: "1.0.0",
    reasons: ["not in manifest"],
    severity: "info",
    needsReload: false,
  });
});

test("D-PG10-25: composes an installed row whose stored options do not parse with the unreadable reason", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record: PluginInstallRecord = { ...pluginRecord(), userConfig: "token=secret" };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "absent" },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: [],
    version: "1.0.0",
    reasons: ["not in manifest", "unreadable"],
    severity: "info",
    needsReload: false,
  });
});

test("D-PG10-25: composes a disabled row whose stored options do not parse with the unreadable reason", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record: PluginInstallRecord = {
    ...pluginRecord({ enabled: false }),
    userConfig: "token=secret",
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "disabled",
    name: "alpha",
    version: "1.0.0",
    description: "Alpha plugin.",
    reasons: ["unreadable"],
    severity: "info",
    needsReload: false,
  });
});

const COUNT_OPTION = {
  count: { type: "number", title: "Count", description: "The count.", min: 1, max: 5, default: 2 },
};

for (const { title, userConfig, saved, optionReasons } of [
  {
    title: "a required option with no saved value or default",
    userConfig: {
      token: { type: "string", title: "Token", description: "The token.", required: true },
    },
    saved: { kind: "none" },
    optionReasons: ["requires config"],
  },
  {
    title: "an invalid saved value and a missing required option",
    userConfig: {
      ...COUNT_OPTION,
      token: { type: "string", title: "Token", description: "The token.", required: true },
    },
    saved: { kind: "values", values: new Map([["count", 9]]) },
    optionReasons: ["invalid options", "requires config"],
  },
  {
    title: "a saved value that does not fit",
    userConfig: COUNT_OPTION,
    saved: { kind: "values", values: new Map([["count", 9]]) },
    optionReasons: ["invalid options"],
  },
  {
    title: "saved values that cannot be read",
    userConfig: COUNT_OPTION,
    saved: { kind: "unreadable", reason: "claude-plugins.json cannot be read" },
    optionReasons: ["unreadable"],
  },
  {
    title: "options that do not parse and saved values that cannot be read",
    userConfig: "token=secret",
    saved: { kind: "unreadable", reason: "claude-plugins.json cannot be read" },
    optionReasons: ["unreadable"],
  },
  {
    title: "a saved value that fits",
    userConfig: COUNT_OPTION,
    saved: { kind: "values", values: new Map([["count", 3]]) },
    optionReasons: [],
  },
  {
    title: "no options and saved values that cannot be read",
    userConfig: null,
    saved: { kind: "unreadable", reason: "claude-plugins.json cannot be read" },
    optionReasons: [],
  },
] satisfies readonly {
  title: string;
  userConfig: unknown;
  saved: SavedPluginOptions;
  optionReasons: readonly string[];
}[]) {
  for (const enabled of [true, false]) {
    test(`D-PO1-08: the row of ${enabled ? "an enabled" : "a disabled"} record with ${title} has the option reasons [${optionReasons.join(", ")}] last`, async (testContext) => {
      // arrange
      const composeInstalledListRow = await loadComposeInstalledListRow();
      const environment = await installedEnvironment(testContext);
      const record: PluginInstallRecord = { ...pluginRecord({ enabled }), userConfig };

      // act
      const row = await composeInstalledListRow({
        ...environment,
        pluginName: "alpha",
        pluginScope: "user",
        marketplaceScope: "user",
        marketplace: environment.marketplaceFor(record),
        lookup: { kind: "absent" },
        saved,
      });

      // assert
      assert.deepStrictEqual(row, {
        status: enabled ? "installed" : "disabled",
        name: "alpha",
        ...(enabled && { dependencies: [] }),
        version: "1.0.0",
        reasons: ["not in manifest", ...optionReasons],
        severity: "info",
        needsReload: false,
      });
    });
  }
}

test("composes a degraded row with exact ordered reasons", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record = pluginRecord({
    compatibility: {
      installable: false,
      notes: ["unsupported lspServers", "unsupported hooks"],
      supported: [],
      unsupported: ["lspServers", "hooks"],
    },
  });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "absent" },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-installed",
    name: "alpha",
    reasons: ["not in manifest", "lsp", "unsupported hooks"],
    version: "1.0.0",
  });
});

test("keeps a degraded row partially installed when a newer candidate is clean", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await mkdir(path.join(environment.marketplaceRoot, "alpha"), { recursive: true });
  const entry = manifestEntry({ version: "2.0.0" });
  const record = pluginRecord({
    compatibility: {
      installable: false,
      notes: ["unsupported lspServers"],
      supported: [],
      unsupported: ["lspServers"],
    },
  });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-installed",
    name: "alpha",
    reasons: ["lsp"],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

test("composes a partially upgradable row from a newly degraded candidate", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await mkdir(path.join(environment.marketplaceRoot, "alpha", "skills"), { recursive: true });
  const entry = manifestEntry({ version: "2.0.0", lspServers: { alpha: {} } });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord()),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-upgradable",
    name: "alpha",
    reasons: ["lsp"],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

test("composes an upgradable row for a clean newer candidate", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await mkdir(path.join(environment.marketplaceRoot, "alpha"), { recursive: true });
  const entry = manifestEntry({ version: "2.0.0" });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord()),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "alpha",
    reasons: [],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

test("degrades a candidate probe failure to an upgradable row", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const entry = manifestEntry({ name: "bad/name", version: "2.0.0" });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "bad/name",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord(), { plugin: "bad/name" }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "bad/name",
    reasons: [],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

async function writePluginVersion(pluginRoot: string, version: string): Promise<void> {
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "alpha", version }),
  );
}

test("SCACHE-02: a failed fact gives an upgradable row from the entry's version, and the row reads no plugin file", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await mkdir(path.join(environment.marketplaceRoot, "alpha", "skills"), { recursive: true });
  const entry = manifestEntry({ version: "2.0.0", lspServers: { alpha: {} } });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord()),
    lookup: { kind: "declared", entry },
    factOf: () => Promise.resolve({ kind: "failed", reason: "unreadable" }),
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "alpha",
    reasons: [],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

test("VER-02: a path plugin at its plugin.json version lists as installed although the entry differs", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await writePluginVersion(path.join(environment.marketplaceRoot, "alpha"), "2.0.0");
  const entry = manifestEntry({ version: "1.0.0" });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord({ version: "2.0.0" })),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: [],
    version: "2.0.0",
    description: "Alpha plugin.",
    severity: "info",
    needsReload: false,
  });
});

test("VER-02: a path plugin whose plugin.json moved past the record lists as upgradable although the entry matches", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await writePluginVersion(path.join(environment.marketplaceRoot, "alpha"), "2.1.0");
  const entry = manifestEntry({ version: "2.0.0" });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord({ version: "2.0.0" })),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "alpha",
    reasons: [],
    version: "2.0.0",
    description: "Alpha plugin.",
  });
});

test("flags binaries on an upgrade candidate of an official marketplace", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await mkdir(path.join(environment.marketplaceRoot, "alpha", "skills"), { recursive: true });
  const entry = manifestEntry({ version: "2.0.0", binaries: { tool: "https://example.com/tool" } });

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord(), { name: "claude-plugins-official" }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-upgradable",
    name: "alpha",
    reasons: ["unsupported component"],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

const WARM_URL = "https://example.com/warm-plugin";

test("VER-01: a git plugin at its warm tree's plugin.json version lists as installed although the entry differs", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  await seedWarmMirror(locationsFor("project", environment.cwd), WARM_URL, {
    name: "warm-plugin",
    version: "1.0.0",
  });
  const entry: ManifestPluginEntry = {
    name: "warm-plugin",
    source: { source: "url", url: WARM_URL },
    version: "0.9.0",
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "warm-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(pluginRecord({ version: "1.0.0" }), {
      plugin: "warm-plugin",
      scope: "project",
    }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "warm-plugin",
    dependencies: [],
    version: "1.0.0",
    severity: "info",
    needsReload: false,
  });
});

test("VER-01: an undeclared git plugin whose warm mirror moved to a new commit lists as upgradable", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const { mirrorDirectory, head } = await seedWarmMirror(
    locationsFor("project", environment.cwd),
    WARM_URL,
    { name: "warm-plugin" },
  );
  await advanceWarmMirror(mirrorDirectory);
  const entry: ManifestPluginEntry = {
    name: "warm-plugin",
    source: { source: "url", url: WARM_URL },
  };
  const recordedVersion = head.slice(0, 12);

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "warm-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(pluginRecord({ version: recordedVersion }), {
      plugin: "warm-plugin",
      scope: "project",
    }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "warm-plugin",
    reasons: [],
    version: recordedVersion,
  });
});

test("a git plugin with no mirror and no entry version lists as installed", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const entry: ManifestPluginEntry = {
    name: "cold-plugin",
    source: { source: "url", url: WARM_URL },
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "cold-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(pluginRecord({ version: "0123456789ab" }), {
      plugin: "cold-plugin",
      scope: "project",
    }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "cold-plugin",
    dependencies: [],
    version: "0123456789ab",
    severity: "info",
    needsReload: false,
  });
});

test("GV-01: a pinned plugin directory entry with no mirror matches its record's pinned version", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const pin = "0123456789abcdef0123456789abcdef01234567";
  const entry: ManifestPluginEntry = {
    name: "cold-plugin",
    source: { source: "url", url: WARM_URL, sha: pin },
    version: "1.0.0",
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "cold-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(pluginRecord({ version: "1.0.0-0123456789ab" }), {
      plugin: "cold-plugin",
      scope: "project",
      name: "anthropic-plugin-directory",
    }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "cold-plugin",
    dependencies: [],
    version: "1.0.0-0123456789ab",
    severity: "info",
    needsReload: false,
  });
});

test("GV-01: a plugin directory entry pinned at the commit its record holds lists as installed, though the record's version lacks the pin", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const pin = "0123456789abcdef0123456789abcdef01234567";
  const entry: ManifestPluginEntry = {
    name: "cold-plugin",
    source: { source: "url", url: WARM_URL, sha: pin },
    version: "1.0.0",
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "cold-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(pluginRecord({ version: "1.0.0", resolvedSha: pin }), {
      plugin: "cold-plugin",
      scope: "project",
      name: "anthropic-plugin-directory",
    }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "cold-plugin",
    dependencies: [],
    version: "1.0.0",
    severity: "info",
    needsReload: false,
  });
});

test("GV-01: a plugin directory entry pinned at another commit than its record holds lists as upgradable", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const entry: ManifestPluginEntry = {
    name: "cold-plugin",
    source: { source: "url", url: WARM_URL, sha: "0123456789abcdef0123456789abcdef01234567" },
    version: "1.0.0",
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "cold-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(
      pluginRecord({ version: "1.0.0", resolvedSha: "fedcba9876543210fedcba9876543210fedcba98" }),
      { plugin: "cold-plugin", scope: "project", name: "anthropic-plugin-directory" },
    ),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "cold-plugin",
    reasons: [],
    version: "1.0.0",
  });
});

test("GV-01: a git plugin recorded at a release tag's commit is upgradable to its entry version without the commit", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const tagCommit = "0123456789abcdef0123456789abcdef01234567";
  const entry: ManifestPluginEntry = {
    name: "cold-plugin",
    source: { source: "url", url: WARM_URL },
    version: "2.0.0",
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "cold-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(
      pluginRecord({
        version: "2.0.0-0123456789ab",
        resolvedSha: tagCommit,
        resolvedVersion: "2.0.0",
      }),
      { plugin: "cold-plugin", scope: "project" },
    ),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "cold-plugin",
    reasons: [],
    version: "2.0.0-0123456789ab",
  });
});

test("a git plugin with no mirror falls back to the entry version and lists as upgradable", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const entry: ManifestPluginEntry = {
    name: "cold-plugin",
    source: { source: "url", url: WARM_URL },
    version: "2.0.0",
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "cold-plugin",
    pluginScope: "project",
    marketplaceScope: "project",
    marketplace: environment.marketplaceFor(pluginRecord({ version: "1.0.0" }), {
      plugin: "cold-plugin",
      scope: "project",
    }),
    lookup: { kind: "declared", entry },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "upgradable",
    name: "cold-plugin",
    reasons: [],
    version: "1.0.0",
  });
});

const EVENTS = { type: "sse", url: "https://mcp.example.com/sse" };

/** D-P3-02: a record an install stored with the neutral verdict and its one sse server. */
function neutralSseRecord(overrides: PluginRecordOverrides = {}): PluginInstallRecord {
  return {
    ...pluginRecord({
      resources: {
        agents: [],
        hooks: [],
        mcpServers: ["events"],
        prompts: [],
        skills: [],
        workflows: [],
      },
      ...overrides,
    }),
    compatibilityBasis: "neutral",
    mcpServerConfigs: [{ name: "events", config: EVENTS }],
  };
}

test("MREC-03: lists a neutral sse record as installed under pi-mcp-adapter", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor({
      ...neutralSseRecord(),
      resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
    }),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: [{ kind: "mcp", runEvery: "adapter" }],
    version: "1.0.0",
    description: "Alpha plugin.",
    severity: "info",
    needsReload: false,
  });
});

test("MREC-03 / D-P3-05: lists the same record as partially installed under Pi's built-in MCP", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);

  // act
  const row = await composeInstalledListRow({
    ...environment,
    mcpImplementation: "builtin",
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor({
      ...neutralSseRecord(),
      resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
    }),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-installed",
    name: "alpha",
    reasons: ["unsupported mcp"],
    dependencies: [{ kind: "mcp", runEvery: "adapter" }],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

test("MREC-03: lists a disabled sse record as disabled under Pi's built-in MCP", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);

  // act
  const row = await composeInstalledListRow({
    ...environment,
    mcpImplementation: "builtin",
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(neutralSseRecord({ enabled: false })),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "disabled",
    name: "alpha",
    version: "1.0.0",
    description: "Alpha plugin.",
    severity: "info",
    needsReload: false,
  });
});

test("D-P6-22 / ENBL-04: classifies a disabled record without reading its MCP verdict or a fact", async (testContext) => {
  // arrange
  const environment = await installedEnvironment(testContext);
  const debugLines = captureDebugLog(testContext);

  // act
  const view = await classifyInstalledForImplementation(
    withFacts({
      ...environment,
      mcpImplementation: "builtin",
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor(
        pluginRecord({
          enabled: false,
          resources: {
            agents: [],
            hooks: [],
            mcpServers: ["events"],
            prompts: [],
            skills: [],
            workflows: [],
          },
        }),
      ),
      lookup: { kind: "declared", entry: manifestEntry({ version: "2.0.0" }) },
      factOf: () => assert.fail("a disabled record asks for no fact"),
    }),
  );

  // assert
  assert.deepStrictEqual(view, { kind: "disabled" });
  assert.deepStrictEqual(debugLines, []);
});

test("D-P6-22: classifies an enabled record with the MCP verdict and candidate it read", async (testContext) => {
  // arrange
  const environment = await installedEnvironment(testContext);

  // act
  const view = await classifyInstalledForImplementation(
    withFacts({
      ...environment,
      mcpImplementation: "builtin",
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor({
        ...neutralSseRecord(),
        resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
      }),
      lookup: { kind: "declared", entry: manifestEntry() },
    }),
  );

  // assert
  assert.deepStrictEqual(view, {
    kind: "enabled",
    status: "partially-installed",
    effective: {
      installable: false,
      unsupported: ["mcpServers"],
      blocked: [{ server: "events", feature: "sse" }],
    },
    recorded: { kind: "recorded", servers: [{ name: "events", config: EVENTS }], bundle: false },
    candidate: { upgradable: false },
  });
});

for (const { mcpImplementation, expectedRow } of [
  {
    mcpImplementation: "adapter",
    expectedRow: {
      status: "upgradable",
      name: "alpha",
      reasons: [],
      version: "1.0.0",
      description: "Alpha plugin.",
    },
  },
  {
    mcpImplementation: "builtin",
    expectedRow: {
      status: "partially-upgradable",
      name: "alpha",
      reasons: ["unsupported mcp"],
      version: "1.0.0",
      description: "Alpha plugin.",
    },
  },
] as const) {
  test(`D-P3-03: a newer candidate with an sse server lists as ${expectedRow.status} under ${mcpImplementation}`, async (testContext) => {
    // arrange
    const composeInstalledListRow = await loadComposeInstalledListRow();
    const environment = await installedEnvironment(testContext);
    const pluginRoot = path.join(environment.marketplaceRoot, "alpha");
    await mkdir(pluginRoot, { recursive: true });
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { events: EVENTS } }),
    );

    // act
    const row = await composeInstalledListRow({
      ...environment,
      mcpImplementation,
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor(pluginRecord()),
      lookup: { kind: "declared", entry: manifestEntry({ version: "2.0.0" }) },
    });

    // assert
    assert.deepStrictEqual(row, expectedRow);
  });
}

test("D-P3-10 / D-MB-07: an installed row under Pi's built-in MCP carries the server the adapter did not stage", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record: PluginInstallRecord = {
    ...pluginRecord(),
    resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
    compatibilityBasis: "neutral",
    mcpServerConfigs: [
      { name: "asker", config: { command: "node", bareElicitationCapability: true } },
    ],
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    mcpImplementation: "builtin",
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: [{ kind: "mcp", runEvery: "builtin" }],
    version: "1.0.0",
    description: "Alpha plugin.",
    severity: "info",
    needsReload: false,
  });
});

test("D-P3-07 / D-MB-07: a partially-installed row under pi-mcp-adapter carries the server only Pi's built-in MCP runs", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record: PluginInstallRecord = {
    ...pluginRecord(),
    resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
    compatibilityBasis: "neutral",
    mcpServerConfigs: [
      { name: "asker", config: { command: "node", bareElicitationCapability: true } },
    ],
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-installed",
    name: "alpha",
    reasons: ["unsupported mcp"],
    dependencies: [{ kind: "mcp", runEvery: "builtin" }],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

test("MREC-07: a partially-installed row over a ws server neither implementation runs carries no dependency", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record: PluginInstallRecord = {
    ...pluginRecord({
      compatibility: {
        installable: false,
        notes: ["unsupported mcpServers"],
        supported: [],
        unsupported: ["mcpServers"],
      },
    }),
    resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
    compatibilityBasis: "neutral",
    mcpServerConfigs: [{ name: "live", config: { type: "ws", url: "ws://127.0.0.1:9/" } }],
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    mcpImplementation: "builtin",
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-installed",
    name: "alpha",
    reasons: ["unsupported mcp"],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

test("D-P3-07: a partially-installed row carries only its MCP dependency, never agents or workflows", async (testContext) => {
  // arrange
  const composeInstalledListRow = await loadComposeInstalledListRow();
  const environment = await installedEnvironment(testContext);
  const record: PluginInstallRecord = {
    ...pluginRecord({
      compatibility: {
        installable: false,
        notes: ["unsupported lspServers"],
        supported: [],
        unsupported: ["lspServers"],
      },
      resources: {
        agents: ["bot"],
        hooks: [],
        mcpServers: ["tools"],
        prompts: [],
        skills: [],
        workflows: ["flow"],
      },
    }),
    resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
    compatibilityBasis: "neutral",
    skillAgentHook: true,
    mcpServerConfigs: [{ name: "tools", config: { command: "node" } }],
  };

  // act
  const row = await composeInstalledListRow({
    ...environment,
    mcpImplementation: "none",
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(record),
    lookup: { kind: "declared", entry: manifestEntry() },
  });

  // assert
  assert.deepStrictEqual(row, {
    status: "partially-installed",
    name: "alpha",
    reasons: ["lsp"],
    dependencies: [{ kind: "mcp", runEvery: "both" }],
    version: "1.0.0",
    description: "Alpha plugin.",
  });
});

for (const { mcpImplementation, verdict } of [
  {
    mcpImplementation: "builtin",
    verdict: { status: "partially-installed", reasons: ["unsupported hooks"] },
  },
  {
    mcpImplementation: "none",
    verdict: { status: "installed", severity: "info", needsReload: false },
  },
] as const) {
  test(`D-RG14-04: the ${verdict.status} row of a record whose only MCP part is a skill's MCP tool hook needs the adapter under ${mcpImplementation}`, async (t) => {
    // arrange
    const environment = await installedEnvironment(t);
    const record: PluginInstallRecord = {
      ...pluginRecord(),
      resolvedSource: path.join(environment.marketplaceRoot, "alpha"),
      skillMcpToolHook: true,
    };

    // act
    const row = await composeInstalledListRow(
      withFacts({
        ...environment,
        mcpImplementation,
        pluginName: "alpha",
        pluginScope: "user",
        marketplaceScope: "user",
        marketplace: environment.marketplaceFor(record),
        lookup: { kind: "declared", entry: manifestEntry() },
      }),
    );

    // assert
    assert.deepStrictEqual(row, {
      ...verdict,
      name: "alpha",
      dependencies: [{ kind: "mcp", runEvery: "adapter" }],
      version: "1.0.0",
      description: "Alpha plugin.",
    });
  });
}

for (const [status, version, partial] of [
  ["installed", "1.0.0", false],
  ["disabled", "2.0.0", false],
  ["upgradable", "2.0.0", false],
  ["partially-upgradable", "2.0.0", true],
  ["partially-installed", "1.0.0", false],
] as const) {
  test(`D-CPL5-05: a ${status} row reads both texts with one fact`, async (t) => {
    // arrange
    const environment = await installedEnvironment(t);
    const record = pluginRecord({
      enabled: status !== "disabled",
      compatibility: {
        installable: true,
        notes: [],
        supported: [],
        unsupported: status === "partially-installed" ? ["lspServers"] : [],
      },
    });
    const reads: string[] = [];

    // act
    const row = await composeInstalledListRow({
      ...environment,
      saved: { kind: "none" },
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor(record),
      lookup: { kind: "declared", entry: { name: "alpha", source: "./alpha" } },
      factOf: (entry) => {
        reads.push(entry.name);
        return Promise.resolve({
          kind: "resolved",
          state: partial ? "partially-available" : "installable",
          version,
          unsupported: partial ? ["lspServers"] : [],
          reasons: [],
          displayName: "Label",
          description: "Body",
        });
      },
    });

    // assert
    assert.deepStrictEqual(
      [row.status, row.name, row.displayName, row.description, reads],
      [status, "alpha", "Label", "Body", ["alpha"]],
    );
  });
}

test("D-CPL5-05: a disabled row with both catalog texts skips the fact", async (t) => {
  // arrange
  const environment = await installedEnvironment(t);

  // act
  const row = await composeInstalledListRow({
    ...environment,
    saved: { kind: "none" },
    pluginName: "alpha",
    pluginScope: "user",
    marketplaceScope: "user",
    marketplace: environment.marketplaceFor(pluginRecord({ enabled: false })),
    lookup: { kind: "declared", entry: { ...manifestEntry(), displayName: "Label" } },
    factOf: () => assert.fail("unexpected file read"),
  });

  // assert
  assert.deepStrictEqual(
    [row.status, row.displayName, row.description],
    ["disabled", "Label", "Alpha plugin."],
  );
});

test("fills missing catalog text from the owned snapshot", async (t) => {
  // arrange
  const environment = await installedEnvironment(t);
  const locations = locationsFor("user", environment.cwd);
  const key = "snapshot-" + "a".repeat(20) + "123456789abc";
  const root = path.join(locations.pluginClonesDir, key);
  await mkdir(root, { recursive: true });
  await writeFile(
    path.join(root, "plugin.json"),
    JSON.stringify({ name: "alpha", description: "Installed text", displayName: "Local" }),
  );
  const record = {
    ...pluginRecord(),
    resolvedSource: root,
    snapshot: { key, revision: "hash-123456789abc", identity: "a".repeat(64) },
  };
  const entry = {
    name: "alpha",
    source: { source: "command", command: "echo private" },
    version: "1.0.0",
    displayName: "Catalog",
  };

  // act
  const row = await composeInstalledListRow(
    withFacts({
      ...environment,
      pluginName: "alpha",
      pluginScope: "user",
      marketplaceScope: "user",
      marketplace: environment.marketplaceFor(record),
      lookup: { kind: "declared", entry },
    }),
  );

  // assert
  assert.deepStrictEqual(row, {
    status: "installed",
    name: "alpha",
    dependencies: [],
    severity: "info",
    needsReload: false,
    version: "1.0.0",
    displayName: "Catalog",
    description: "Installed text",
  });
});
