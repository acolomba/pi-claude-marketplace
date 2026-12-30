import assert from "node:assert/strict";
import path from "node:path";
import test, { type TestContext } from "node:test";

import { recordedServersSourceFor } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts";
import {
  readRecordMcpDependency,
  readRecordMcpVerdict,
  recordDegradeBaselineReader,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/mcp-verdict-read.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { RecordedServersSource } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";

const EVENTS = { type: "sse", url: "https://mcp.example.com/sse" };
const LIVE = { type: "ws", url: "wss://mcp.example.com/ws" };

/** GEN-05: a record that holds every field a current install writes. */
function completeRecord(
  resolvedSource: string,
  overrides: Partial<PluginInstallRecord> = {},
): PluginInstallRecord {
  return {
    version: "1.0.0",
    resolvedSource,
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-11-04T00:00:00.000Z",
    updatedAt: "2026-11-04T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    ...overrides,
  };
}

type MarketplaceRecord = ExtensionState["marketplaces"][string];

interface MarketplaceFixture {
  readonly root: string;
  readonly pluginRoot: string;
  readonly locations: ScopedLocations;
  /** The user scope's marketplace record `mp`, which lists `record` as `p1`. */
  readonly marketplaceFor: (record: PluginInstallRecord) => MarketplaceRecord;
  /** The servers source of `record`, which the marketplace record `mp` lists as `p1`. */
  readonly sourceFor: (record: PluginInstallRecord) => RecordedServersSource;
}

/**
 * A path-source marketplace `mp` in a fresh hermetic environment, with no
 * manifest file, read with the user scope's locations, the scope its
 * marketplace record names.
 */
async function marketplaceFixture(t: TestContext): Promise<MarketplaceFixture> {
  const environment = await createHermeticEnvironment(t, "mcp-verdict-read-");
  const root = environment.root;
  const marketplaceRoot = path.join(root, "mp");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const pluginRoot = path.join(marketplaceRoot, "plugin");
  const locations = locationsFor("user", environment.cwd);
  const marketplaceFor = (record: PluginInstallRecord): MarketplaceRecord => ({
    name: "mp",
    scope: "user",
    source: { kind: "path", raw: marketplaceRoot },
    addedFromCwd: environment.cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: JSON.stringify({
      name: "mp",
      owner: { name: "fixtures" },
      plugins: [],
    }),
    plugins: { p1: record },
  });
  return {
    root,
    pluginRoot,
    locations,
    marketplaceFor,
    sourceFor: (record) => recordedServersSourceFor(locations, marketplaceFor(record), "p1"),
  };
}

test("MREC-03: reads a record's own server configs without the manifest", async (t) => {
  // arrange
  const marketplace = await marketplaceFixture(t);
  const record = completeRecord(marketplace.pluginRoot, {
    compatibilityBasis: "neutral",
    mcpServerConfigs: [{ name: "events", config: EVENTS }],
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: ["events"],
      hooks: [],
      workflows: [],
    },
  });

  // act
  const verdict = await readRecordMcpVerdict(marketplace.sourceFor(record), "builtin");

  // assert
  assert.deepStrictEqual(verdict, {
    effective: {
      installable: false,
      unsupported: ["mcpServers"],
      blocked: [{ server: "events", feature: "sse" }],
    },
    recorded: { kind: "recorded", servers: [{ name: "events", config: EVENTS }], bundle: false },
  });
});

test("UF-1: keeps the stored verdict when the record's plugin root is outside its sources", async (t) => {
  // arrange
  const marketplace = await marketplaceFixture(t);
  const record = completeRecord(path.join(marketplace.root, "outside"), {
    mcpServerConfigs: [{ name: "events", config: EVENTS }],
    compatibility: {
      installable: false,
      notes: [],
      supported: [],
      unsupported: ["hooks"],
    },
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: ["events"],
      hooks: [],
      workflows: [],
    },
  });

  // act
  const verdict = await readRecordMcpVerdict(marketplace.sourceFor(record), "builtin");

  // assert
  assert.deepStrictEqual(verdict, {
    effective: { installable: false, unsupported: ["hooks"], blocked: [] },
    recorded: { kind: "unreadable" },
  });
});

test("UF-1: keeps the stored verdict of a git record whose plugin root is outside its clones", async (t) => {
  // arrange
  const marketplace = await marketplaceFixture(t);
  const record = completeRecord(path.join(marketplace.root, "outside"), {
    resolvedSha: "a".repeat(40),
    mcpServerConfigs: [{ name: "events", config: EVENTS }],
    compatibility: {
      installable: false,
      notes: [],
      supported: [],
      unsupported: ["hooks"],
    },
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: ["events"],
      hooks: [],
      workflows: [],
    },
  });

  // act
  const verdict = await readRecordMcpVerdict(marketplace.sourceFor(record), "builtin");

  // assert
  assert.deepStrictEqual(verdict, {
    effective: { installable: false, unsupported: ["hooks"], blocked: [] },
    recorded: { kind: "unreadable" },
  });
});

for (const { active, unsupported, blocked } of [
  {
    active: "adapter",
    unsupported: ["mcpServers"],
    blocked: [{ server: "live", feature: "ws" }],
  },
  {
    active: "builtin",
    unsupported: ["mcpServers"],
    blocked: [
      { server: "events", feature: "sse" },
      { server: "live", feature: "ws" },
    ],
  },
  {
    active: "none",
    unsupported: ["mcpServers"],
    blocked: [{ server: "live", feature: "ws" }],
  },
] as const) {
  test(`D-P3-04: reads a neutral record's verdict for the ${active} implementation`, async (t) => {
    // arrange
    const marketplace = await marketplaceFixture(t);
    const record = completeRecord(marketplace.pluginRoot, {
      compatibility: { installable: false, notes: [], supported: [], unsupported: ["mcpServers"] },
      compatibilityBasis: "neutral",
      mcpServerConfigs: [
        { name: "events", config: EVENTS },
        { name: "live", config: LIVE },
      ],
    });

    // act
    const verdict = await readRecordMcpVerdict(marketplace.sourceFor(record), active);

    // assert
    assert.deepStrictEqual(verdict.effective, { installable: false, unsupported, blocked });
  });
}

test("UF-1 / P3-DC-24: reads an uncontained record that staged a server as the adapter's dependency", async (t) => {
  // arrange
  const marketplace = await marketplaceFixture(t);
  const record = completeRecord(path.join(marketplace.root, "outside"), {
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: ["events"],
      hooks: [],
      workflows: [],
    },
    mcpServerConfigs: [{ name: "events", config: EVENTS }],
  });

  // act
  const dependency = await readRecordMcpDependency(marketplace.sourceFor(record));

  // assert
  assert.deepStrictEqual(dependency, { kind: "mcp", runEvery: "adapter" });
});

test("D-P3-10: reads a neutral record's dependency from its recorded servers", async (t) => {
  // arrange
  const marketplace = await marketplaceFixture(t);
  const record = completeRecord(marketplace.pluginRoot, {
    compatibilityBasis: "neutral",
    mcpServerConfigs: [
      { name: "events", config: EVENTS },
      { name: "live", config: LIVE },
    ],
  });

  // act
  const dependency = await readRecordMcpDependency(marketplace.sourceFor(record));

  // assert
  assert.deepStrictEqual(dependency, { kind: "mcp", runEvery: "adapter" });
});

for (const { title, pluginDir, active, baseline } of [
  {
    title: "a neutral record's sse drop under Pi's built-in MCP as readable",
    pluginDir: "mp/plugin",
    active: "builtin",
    baseline: { unsupported: ["mcpServers"], stored: [], readable: true },
  },
  {
    title: "an uncontained record's stored verdict as unreadable",
    pluginDir: "outside",
    active: "builtin",
    baseline: { unsupported: [], stored: [], readable: false },
  },
] as const) {
  test(`D-P3-13: the degrade baseline reader gives ${title}`, async (t) => {
    // arrange
    const marketplace = await marketplaceFixture(t);
    const record = completeRecord(path.join(marketplace.root, pluginDir), {
      resources: {
        skills: [],
        prompts: [],
        agents: [],
        mcpServers: ["events"],
        hooks: [],
        workflows: [],
      },
      mcpServerConfigs: [{ name: "events", config: EVENTS }],
    });
    const readBaseline = recordDegradeBaselineReader(active, marketplace.locations);

    // act
    const degradeBaseline = await readBaseline(marketplace.marketplaceFor(record), "p1");

    // assert
    assert.deepStrictEqual(degradeBaseline, baseline);
  });
}

test("UF-1: the degrade baseline reader reads a git record from the clone its locations name", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "mcp-verdict-read-");
  const locations = locationsFor("project", environment.cwd);
  const marketplaceRoot = path.join(environment.root, "mp");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  const pluginRoot = path.join(locations.pluginClonesDir, "0123456789ab-0123456789ab");
  const record = completeRecord(pluginRoot, {
    resolvedSha: "a".repeat(40),
    mcpServerConfigs: [{ name: "events", config: EVENTS }],
    resources: {
      skills: [],
      prompts: [],
      agents: [],
      mcpServers: ["events"],
      hooks: [],
      workflows: [],
    },
  });
  const readBaseline = recordDegradeBaselineReader("builtin", locations);

  // act
  const degradeBaseline = await readBaseline(
    {
      name: "mp",
      scope: "project",
      source: { kind: "path", raw: marketplaceRoot },
      addedFromCwd: environment.cwd,
      manifestPath,
      marketplaceRoot,
      lastSuccessfulManifest: JSON.stringify({
        name: "mp",
        owner: { name: "fixtures" },
        plugins: [],
      }),
      plugins: { p1: record },
    },
    "p1",
  );

  // assert
  assert.deepStrictEqual(degradeBaseline, {
    unsupported: ["mcpServers"],
    stored: [],
    readable: true,
  });
});

for (const { title, pluginDir, unsupported, recorded, readable } of [
  {
    title: "whose servers can be read",
    pluginDir: "mp/plugin",
    unsupported: ["lspServers", "mcpServers", "hooks"],
    recorded: { kind: "recorded", servers: [{ name: "events", config: EVENTS }], bundle: false },
    readable: true,
  },
  {
    title: "whose servers cannot be read",
    pluginDir: "outside",
    unsupported: ["lspServers", "hooks"],
    recorded: { kind: "unreadable" },
    readable: false,
  },
] as const) {
  test(`D-RG14-04: reads the MCP tool hook of a record ${title} as unsupported and in need of the adapter`, async (t) => {
    // arrange
    const marketplace = await marketplaceFixture(t);
    const record = completeRecord(path.join(marketplace.root, pluginDir), {
      compatibility: { installable: false, notes: [], supported: [], unsupported: ["lspServers"] },
      mcpServerConfigs: [{ name: "events", config: EVENTS }],
      mcpToolHook: true,
    });
    const source = marketplace.sourceFor(record);
    const readBaseline = recordDegradeBaselineReader("builtin", marketplace.locations);

    // act
    const verdict = await readRecordMcpVerdict(source, "builtin");
    const dependency = await readRecordMcpDependency(source);
    const baseline = await readBaseline(marketplace.marketplaceFor(record), "p1");

    // assert
    assert.deepStrictEqual(
      { unsupported: verdict.effective.unsupported, recorded: verdict.recorded, dependency },
      { unsupported, recorded, dependency: { kind: "mcp", runEvery: "adapter" } },
    );
    assert.deepStrictEqual(baseline, { unsupported, stored: ["lspServers"], readable });
  });
}
