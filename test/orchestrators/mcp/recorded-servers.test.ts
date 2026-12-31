import assert from "node:assert/strict";
import { mkdir, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import {
  recordedServersSourceFor,
  recordedMcpServerNames,
  recordedMcpServers,
} from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";

import type { RecordedServersSource } from "../../../extensions/pi-claude-marketplace/orchestrators/mcp/recorded-servers.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";

const RESOLVED_SHA = "a".repeat(40);

/** A `pluginCloneKey` output: the clone entry of a git-source plugin. */
const CLONE_KEY = "0123456789ab-0123456789ab";

const GITHUB_MARKETPLACE = { kind: "github", raw: "owner/mp" } as const;
const MP_BASELINE = JSON.stringify({ name: "mp", owner: { name: "fixtures" }, plugins: [] });

function installRecord(resolvedSource = "/abs/plugin-root"): PluginInstallRecord {
  return {
    version: "1.0.0",
    resolvedSource,
    compatibility: { installable: true, notes: [], supported: ["mcpServers"], unsupported: [] },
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
  };
}

function gitRecord(resolvedSource: string): PluginInstallRecord {
  return { ...installRecord(resolvedSource), resolvedSha: RESOLVED_SHA };
}

interface MarketplaceFixture {
  readonly root: string;
  readonly marketplaceRoot: string;
  readonly locations: ScopedLocations;
  /** The marketplace record `mp`, which lists `record` as `p1`. */
  readonly marketplaceFor: (record: PluginInstallRecord) => ExtensionState["marketplaces"][string];
  /** The servers source of `record`, which the marketplace record `mp` lists as `p1`. */
  readonly sourceFor: (record: PluginInstallRecord) => RecordedServersSource;
}

/** Where a cloned fixture marketplace's recorded root lies. */
type ClonedPlacement = "checkout" | "outside-checkout";

/**
 * A marketplace `mp` in a fresh hermetic environment, with no manifest file,
 * read with the user scope's locations, the scope its marketplace record
 * names. A path-source marketplace lives in a directory of its own. A cloned
 * marketplace (`cloned`) records its root in the scope's `sources/mp/`
 * checkout, or outside it.
 */
async function marketplaceListing(
  t: TestContext,
  cloned?: ClonedPlacement,
): Promise<MarketplaceFixture> {
  const environment = await createHermeticEnvironment(t, "recorded-servers-");
  const locations = locationsFor("user", environment.cwd);
  const marketplaceRoot =
    cloned === "checkout"
      ? path.join(locations.sourcesDir, "mp")
      : path.join(environment.root, "mp");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(marketplaceRoot, { recursive: true });

  const marketplaceFor = (record: PluginInstallRecord): ExtensionState["marketplaces"][string] => ({
    name: "mp",
    scope: "user",
    addedFromCwd: environment.cwd,
    manifestPath,
    marketplaceRoot,
    lastSuccessfulManifest: MP_BASELINE,
    source: cloned === undefined ? { kind: "path", raw: marketplaceRoot } : GITHUB_MARKETPLACE,
    plugins: { p1: record },
  });
  return {
    root: environment.root,
    marketplaceRoot,
    locations,
    marketplaceFor,
    sourceFor: (record) => recordedServersSourceFor(locations, marketplaceFor(record), "p1"),
  };
}

/** A marketplace record `mp` of the user scope that lists `plugins`. */
function marketplaceRecord(
  plugins: ExtensionState["marketplaces"][string]["plugins"],
): ExtensionState["marketplaces"][string] {
  return {
    name: "mp",
    scope: "user",
    source: GITHUB_MARKETPLACE,
    addedFromCwd: "/abs/cwd",
    manifestPath: "/abs/mp/.claude-plugin/marketplace.json",
    marketplaceRoot: "/abs/mp",
    lastSuccessfulManifest: MP_BASELINE,
    plugins,
  };
}

/**
 * The servers source of `record` over a path-source marketplace record `mp`
 * that names the project scope, read with the fixture's user-scope locations.
 */
function projectMarketplaceSource(
  marketplace: MarketplaceFixture,
  record: PluginInstallRecord,
): RecordedServersSource {
  return recordedServersSourceFor(
    marketplace.locations,
    {
      name: "mp",
      scope: "project",
      manifestPath: path.join(marketplace.marketplaceRoot, ".claude-plugin", "marketplace.json"),
      marketplaceRoot: marketplace.marketplaceRoot,
      source: { kind: "path", raw: marketplace.marketplaceRoot },
      plugins: { p1: record },
    },
    "p1",
  );
}

describe("recordedServersSourceFor", () => {
  test("UF-1: builds a plugin's servers source from the record its marketplace record lists", async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "recorded-servers-");
    const locations = locationsFor("user", environment.cwd);
    const record = installRecord();
    const marketplace = marketplaceRecord({ p1: record });

    // act
    const source = recordedServersSourceFor(locations, marketplace, "p1");

    // assert
    assert.equal(source.record, record);
    assert.equal(source.marketplace, marketplace);
    assert.equal(source.marketplace.name, "mp");
    assert.equal(source.pluginName, "p1");
    assert.equal(source.locations, locations);
  });

  test("UF-1: refuses to build the servers source of a plugin its marketplace record does not list", async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "recorded-servers-");
    const locations = locationsFor("user", environment.cwd);
    const marketplace = marketplaceRecord({ p1: installRecord() });

    // act & assert
    assert.throws(() => recordedServersSourceFor(locations, marketplace, "p9"), {
      name: "Error",
      message: "the marketplace record mp lists no plugin p9",
    });
  });
});

describe("recordedMcpServers", () => {
  test("MREC-01: returns the recorded servers and bundle", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t);
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.marketplaceRoot, "plugin")),
      mcpServerConfigs: [
        { name: "a", config: { command: "node", args: ["a.js"] } },
        { name: "b", config: { type: "http", url: "https://mcp.example.com" } },
      ],
      mcpBundle: true,
    };

    // act
    const recorded = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(recorded, {
      kind: "recorded",
      servers: [
        { name: "a", config: { command: "node", args: ["a.js"] } },
        { name: "b", config: { type: "http", url: "https://mcp.example.com" } },
      ],
      bundle: true,
    });
  });

  test("MREC-01: reads a present empty list as no servers", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t);
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.marketplaceRoot, "plugin")),
      mcpServerConfigs: [],
    };

    // act
    const recorded = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(recorded, { kind: "recorded", servers: [], bundle: false });
  });

  test("UF-1 / NFR-10: reads the stored servers of a record whose plugin root is outside its marketplace as unreadable", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t);
    const logged = captureDebugLog(t);
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.root, "outside", "plugin")),
      mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
    };

    // act
    const recorded = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(recorded, { kind: "unreadable" });
    assert.deepStrictEqual(logged, [
      "[mcp] recorded MCP servers unreadable: cannot read the MCP servers of p1@mp: uncontained",
    ]);
  });

  test("UF-1: reads the stored servers of a record whose plugin root runs through a symlink out of its marketplace as unreadable", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t);
    const outside = path.join(marketplace.root, "outside");
    await mkdir(path.join(outside, "plugin"), { recursive: true });
    await symlink(outside, path.join(marketplace.marketplaceRoot, "linked"));
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.marketplaceRoot, "linked", "plugin")),
      mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
    };

    // act
    const recorded = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(recorded, { kind: "unreadable" });
  });

  test("returns the stored servers of an owned snapshot", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t, "checkout");
    const key = "snapshot-" + "a".repeat(20) + "123456789abc";
    const resolvedSource = path.join(marketplace.locations.pluginClonesDir, key);
    await mkdir(resolvedSource, { recursive: true });
    const record: PluginInstallRecord = {
      ...installRecord(resolvedSource),
      snapshot: { key, revision: "hash-123456789abc", identity: "a".repeat(64) },
      mcpServerConfigs: [{ name: "tool", config: { command: "node" } }],
    };

    // act
    const servers = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(servers, {
      kind: "recorded",
      servers: [{ name: "tool", config: { command: "node" } }],
      bundle: false,
    });
  });

  test("UF-1: returns the stored servers of a git record inside its own plugin clone", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t, "checkout");
    const record: PluginInstallRecord = {
      ...gitRecord(path.join(marketplace.locations.pluginClonesDir, CLONE_KEY)),
      mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
    };

    // act
    const recorded = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(recorded, {
      kind: "recorded",
      servers: [{ name: "a", config: { command: "node" } }],
      bundle: false,
    });
  });

  test("UF-1, D-SG-36: returns the stored servers of a git record inside its copy whose submodules are filled", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t, "checkout");
    const record: PluginInstallRecord = {
      ...gitRecord(path.join(marketplace.locations.pluginClonesDir, `${CLONE_KEY}-submodules`)),
      mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
    };

    // act
    const recorded = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(recorded, {
      kind: "recorded",
      servers: [{ name: "a", config: { command: "node" } }],
      bundle: false,
    });
  });

  test("UF-1 / NFR-10: reads the stored servers of a record whose marketplace record names another scope as unreadable", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t);
    const logged = captureDebugLog(t);
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.marketplaceRoot, "plugin")),
      mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
    };

    // act
    const recorded = await recordedMcpServers(projectMarketplaceSource(marketplace, record));

    // assert
    assert.deepStrictEqual(recorded, { kind: "unreadable" });
    assert.deepStrictEqual(logged, [
      "[mcp] recorded MCP servers unreadable: cannot read the MCP servers of p1@mp: uncontained",
    ]);
  });
  for (const { title, pluginRoot, kind } of [
    { title: "reads the servers of a project record", pluginRoot: "plugin", kind: "recorded" },
    {
      title: "refuses the servers of a project record outside its marketplace",
      pluginRoot: "../elsewhere",
      kind: "unreadable",
    },
  ]) {
    test(`D-SI-01 / NFR-10: ${title} in a store that both scopes share`, async (t) => {
      // arrange
      const marketplace = await marketplaceListing(t);
      process.env.PI_CODING_AGENT_DIR = path.join(marketplace.locations.cwd, ".pi");
      const record: PluginInstallRecord = {
        ...installRecord(path.join(marketplace.marketplaceRoot, pluginRoot)),
        mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
      };

      // act
      const recorded = await recordedMcpServers(projectMarketplaceSource(marketplace, record));

      // assert
      assert.deepStrictEqual(
        recorded,
        kind === "recorded"
          ? {
              kind: "recorded",
              servers: [{ name: "a", config: { command: "node" } }],
              bundle: false,
            }
          : { kind: "unreadable" },
      );
    });
  }

  test("UF-1: returns the stored servers of a path record of a cloned marketplace inside its checkout", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t, "checkout");
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.marketplaceRoot, "plugin")),
      mcpServerConfigs: [{ name: "cloned", config: { command: "cloned" } }],
    };

    // act
    const recorded = await recordedMcpServers(marketplace.sourceFor(record));

    // assert
    assert.deepStrictEqual(recorded, {
      kind: "recorded",
      servers: [{ name: "cloned", config: { command: "cloned" } }],
      bundle: false,
    });
  });

  for (const { title, cloned, record } of [
    {
      title: "a snapshot naming a sibling",
      cloned: undefined,
      record: ({ locations }: MarketplaceFixture) =>
        Promise.resolve({
          ...installRecord(
            path.join(locations.pluginClonesDir, "snapshot-" + "b".repeat(20) + "123456789abc"),
          ),
          snapshot: {
            key: "snapshot-" + "a".repeat(20) + "123456789abc",
            revision: "hash-123456789abc",
            identity: "a".repeat(64),
          },
        }),
    },
    {
      title: "a snapshot naming a file",
      cloned: undefined,
      record: async ({ locations }: MarketplaceFixture) => {
        const key = "snapshot-" + "b".repeat(20) + "123456789abc";
        const file = path.join(locations.pluginClonesDir, key);
        await mkdir(locations.pluginClonesDir, { recursive: true });
        await writeFile(file, "unexpected");
        return {
          ...installRecord(file),
          snapshot: { key, revision: "hash-123456789abc", identity: "a".repeat(64) },
        };
      },
    },
    {
      title: "a git record whose plugin root runs through a symlink out of its clone",
      cloned: undefined,
      record: async ({ root, locations }: MarketplaceFixture) => {
        const clone = path.join(locations.pluginClonesDir, CLONE_KEY);
        const outside = path.join(root, "outside");
        await mkdir(clone, { recursive: true });
        await mkdir(path.join(outside, "p1"), { recursive: true });
        await symlink(outside, path.join(clone, "linked"));
        return gitRecord(path.join(clone, "linked", "p1"));
      },
    },
    {
      title: "a plugin root whose `..` segments climb out of its marketplace",
      cloned: undefined,
      record: ({ marketplaceRoot }: MarketplaceFixture) =>
        Promise.resolve(
          installRecord([marketplaceRoot, "plugin", "..", "..", "elsewhere"].join(path.sep)),
        ),
    },
    {
      title: "a git record under the plugin clones whose clone key is malformed",
      cloned: undefined,
      record: ({ locations }: MarketplaceFixture) =>
        Promise.resolve(gitRecord(path.join(locations.pluginClonesDir, "shared", "p1"))),
    },
    {
      title: "a record without a commit whose plugin root lies in the plugin clones",
      cloned: undefined,
      record: ({ locations }: MarketplaceFixture) =>
        Promise.resolve(installRecord(path.join(locations.pluginClonesDir, CLONE_KEY, "p1"))),
    },
    {
      title: "a cloned marketplace whose recorded root is outside its checkout",
      cloned: "outside-checkout",
      record: ({ marketplaceRoot }: MarketplaceFixture) =>
        Promise.resolve(installRecord(path.join(marketplaceRoot, "plugin"))),
    },
  ] as const) {
    test(`UF-1: reads the stored servers of ${title} as unreadable`, async (t) => {
      // arrange
      const marketplace = await marketplaceListing(t, cloned);
      captureDebugLog(t);
      const source = marketplace.sourceFor({
        ...(await record(marketplace)),
        mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
      });

      // act
      const recorded = await recordedMcpServers(source);

      // assert
      assert.deepStrictEqual(recorded, { kind: "unreadable" });
    });
  }
});

describe("recordedMcpServerNames", () => {
  test("D-PG6-07: names the stored servers of a contained record in their order", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t);
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.marketplaceRoot, "plugin")),
      mcpServerConfigs: [
        { name: "b", config: { command: "node" } },
        { name: "a", config: { type: "http", url: "https://mcp.example.com" } },
      ],
    };

    // act
    const names = await recordedMcpServerNames(
      marketplace.locations,
      marketplace.marketplaceFor(record),
      "p1",
    );

    // assert
    assert.deepStrictEqual(names, ["b", "a"]);
  });

  test("UF-1 / NFR-10: names no server of a record whose plugin root is outside its marketplace", async (t) => {
    // arrange
    const marketplace = await marketplaceListing(t);
    captureDebugLog(t);
    const record: PluginInstallRecord = {
      ...installRecord(path.join(marketplace.root, "outside", "plugin")),
      mcpServerConfigs: [{ name: "a", config: { command: "node" } }],
    };

    // act
    const names = await recordedMcpServerNames(
      marketplace.locations,
      marketplace.marketplaceFor(record),
      "p1",
    );

    // assert
    assert.deepStrictEqual(names, []);
  });
});
