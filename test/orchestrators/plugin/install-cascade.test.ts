import assert from "node:assert/strict";
import * as fs from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import { cascadeUnstagePlugin } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { probeDependencyTags } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-tag-probe.ts";
import {
  runDependencyCascade,
  createReleaseSearch,
  runDependencyCascadeOrPlanMoves,
  runInstallCascade,
  runInstallCascadeOrPlanMoves,
  walkDependencyGraph,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts";
import { runInstallLedger } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import { probeMarketplaceTags } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/marketplace-tag-probe.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { listLocalTags } from "../../../extensions/pi-claude-marketplace/platform/git.ts";
import {
  DependencyCascadeError,
  EngineRangeError,
  PluginShapeError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createRemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import { runPhases } from "../../../extensions/pi-claude-marketplace/transaction/phase-ledger.ts";
import { gitTestCheckout, initGitTestCheckout } from "../../platform/git-test-repository.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../shared/notification-run-seeds.ts";

import { retryTree } from "./scope-tree-inventory.ts";

import type { DeclaredDependency } from "../../../extensions/pi-claude-marketplace/domain/dependencies.ts";
import type {
  ClosureLookup,
  ClosureLookupResult,
  ClosureMember,
} from "../../../extensions/pi-claude-marketplace/domain/dependency-closure.ts";
import type {
  DependencyTagListingSeam,
  DependencyTagProbeOptions,
  DependencyTagProbeResult,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/dependency-tag-probe.ts";
import type {
  CascadeConstraintFailure,
  CascadeMarketplaceTagProbe,
  CascadeMemberOutcome,
  CascadeTagProbe,
  InstallCascadeLedgerSeam,
  InstallCascadeOptions,
  InstallCascadeResult,
  ResolvedCascadeMember,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts";
import type {
  InstallLedgerOptions,
  InstallLedgerSummary,
  InstallLedgerTransaction,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import type {
  MarketplaceTagListingSeam,
  MarketplaceTagProbeOptions,
  MarketplaceTagProbeResult,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/marketplace-tag-probe.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { ExtensionState } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { RemoteTag } from "../../../extensions/pi-claude-marketplace/platform/git.ts";
import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";

const MARKETPLACE = "marketplace";

/**
 * The repository a git-sourced fixture plugin's release tags live on. One URL
 * for every such plugin, so two constrained members share a listing and the
 * per-URL memo is exercised by the same fixture that exercises the query.
 */
const GIT_SOURCE_URL = "https://example.com/org/repo";

/** The commit a selected release tag resolves to. */
const PINNED_OID = "0123456789abcdef0123456789abcdef01234567";

function notificationContext(): NotificationContext {
  return { mode: "tui", hasUI: true, ui: { notify: () => undefined } };
}

/** A closure member of the fixture marketplace, as the walk would report it. */
function closureMember(name: string, ranges: readonly string[] = []): ClosureMember {
  return {
    key: `${name}@${MARKETPLACE}`,
    name,
    marketplace: MARKETPLACE,
    requiredBy: undefined,
    ranges,
  };
}

/** A synthetic dependency graph keyed by `<plugin>@<marketplace>`. */
type Graph = Readonly<Record<string, readonly DeclaredDependency[]>>;

function catalog(graph: Graph): ClosureLookup {
  return (subject) => {
    const dependencies = graph[subject.key];
    return Promise.resolve<ClosureLookupResult>(
      dependencies === undefined ? { kind: "absent" } : { kind: "found", dependencies },
    );
  };
}

/** What a seeded marketplace records beyond the plugins it declares. */
interface SeedOptions {
  /** Plugins the snapshot already records as installed. */
  readonly preinstalled?: readonly string[];
  /** Plugins whose marketplace entry names the git source rather than a path. */
  readonly gitSourced?: readonly string[];
  /** The version each preinstalled plugin's record carries; `0.0.1` unless named. */
  readonly recordedVersions?: Readonly<Record<string, string>>;
}

/**
 * Seed a path-source marketplace declaring each named plugin, with one empty
 * plugin tree per name, and return the loaded state snapshot. Every plugin is
 * component-free: the cascade's contract is about ORDER and RECORDS, and a
 * component set would only add bridge surface to the same assertion.
 */
async function seedMarketplace(
  cwd: string,
  pluginNames: readonly string[],
  { preinstalled = [], gitSourced = [], recordedVersions = {} }: SeedOptions = {},
): Promise<ExtensionState> {
  const marketplaceRoot = path.join(cwd, MARKETPLACE);
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.dirname(manifestPath), { recursive: true });

  for (const name of pluginNames) {
    const pluginRoot = path.join(marketplaceRoot, "plugins", name);
    await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name, version: "0.0.1" }),
    );
  }

  const manifestText = JSON.stringify({
    name: MARKETPLACE,
    owner: { name: "fixtures" },
    plugins: pluginNames.map((name) => ({
      name,
      // The ENTRY decides where a constrained member's tags are read from; a
      // dependency declaration can name a version and never a source.
      source: gitSourced.includes(name)
        ? { source: "url", url: GIT_SOURCE_URL }
        : `./plugins/${name}`,
    })),
  });
  await writeFile(manifestPath, manifestText);

  // TAGS-01: a path-source member's constraint resolves against its
  // marketplace clone's own local tags, so the fixture marketplace is a real
  // (initially tag-less) git repository, matching what a marketplace root
  // actually is in production.
  const checkout = await initGitTestCheckout(marketplaceRoot);
  await checkout.commitPaths("seed marketplace", [
    ".claude-plugin/marketplace.json",
    ...pluginNames.map((name) => `plugins/${name}/.claude-plugin/plugin.json`),
  ]);

  const locations = locationsFor("project", cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [MARKETPLACE]: {
        name: MARKETPLACE,
        scope: "project",
        source: pathSource(`./${MARKETPLACE}`),
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: manifestText,
        plugins: Object.fromEntries(
          preinstalled.map((name) => [
            name,
            {
              // RESV-05's conflict check reads the RECORDED version, so a case
              // about an unsatisfied constraint has to be able to choose it.
              version: recordedVersions[name] ?? "0.0.1",
              resolvedSource: path.join(marketplaceRoot, "plugins", name),
              compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
              resources: {
                skills: [],
                prompts: [],
                agents: [],
                hooks: [],
                mcpServers: [],
                workflows: [],
              },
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
            },
          ]),
        ),
      },
    },
  });

  return loadState(locations.extensionRoot);
}

/** Overwrites one plugin's `source` field on a `seedMarketplace` fixture's manifest.json. */
async function overwriteManifestPluginSource(
  cwd: string,
  name: string,
  source: unknown,
): Promise<void> {
  const manifestPath = path.join(cwd, MARKETPLACE, ".claude-plugin", "marketplace.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8")) as {
    name: string;
    plugins: { name: string; source: unknown }[];
  };
  manifest.plugins = manifest.plugins.map((entry) =>
    entry.name === name ? { ...entry, source } : entry,
  );
  await writeFile(manifestPath, JSON.stringify(manifest));
}

/**
 * The whole observable footprint of a cascade run: the install records of the
 * snapshot the caller handed in, plus BOTH scope roots' on-disk inventories. A
 * rollback proof compares this one value before and after -- asserting only the
 * returned arm would pass while proving nothing about what stayed on disk.
 */
async function twoScopeFootprint(cwd: string, state: ExtensionState): Promise<unknown> {
  return {
    records: structuredClone(state.marketplaces),
    project: await retryTree(locationsFor("project", cwd).scopeRoot),
    user: await retryTree(locationsFor("user", cwd).scopeRoot),
  };
}

/** A ledger summary for a member no fake seam actually materialized. */
function unmaterializedSummary(
  locations: ScopedLocations,
  cwd: string,
  member: ClosureMember,
): InstallLedgerSummary {
  return {
    stagedWorkflowNames: [],
    forkCount: 0,
    locations,
    cwd,
    marketplace: member.marketplace,
    plugin: member.name,
    resolved: {
      componentPaths: { workflows: [], agents: [], commands: [], skills: [] },
      defaultEnabled: true,
      installable: true,
      mcpServers: {},
      declaredMcpServers: {},
      name: member.name,
      notes: [],
      pluginRoot: path.join(cwd, "unmaterialized"),
      state: "installable",
      supported: [],
      unsupported: [],
    },
    version: "0.0.1",
    pluginDataDir: path.join(cwd, "unmaterialized"),
    frontmatterDegradations: [],
    stagedSkillNames: [],
    stagedCommandNames: [],
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    hookEntries: [],
    bridgeWarnings: [],
    discoveryWarnings: [],
    agentForeignFailures: [],
    mcpConfigNotices: [],
  };
}

/**
 * The per-member ledger options a cascade run needs, bound to one scope.
 *
 * The pin spread mirrors the production builder: the caller's options builder
 * is where a constraint's selected commit enters that member's install, so a
 * case observing `sourcePinOverride` here is observing the real delivery path
 * rather than the cascade's internal bookkeeping.
 */
function ledgerOptionsFor(cwd: string): (member: ResolvedCascadeMember) => InstallLedgerOptions {
  return (member) => ({
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    scope: "project",
    cwd,
    marketplace: member.marketplace,
    plugin: member.name,
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    ...(member.pin !== undefined && { sourcePinOverride: member.pin.oid }),
    ...(member.pin !== undefined && { pinVersionOverride: member.pin.version }),
  });
}

/** A tag probe that records every query it was handed and answers the same way. */
function tagProbeAnswering(
  answer: DependencyTagProbeResult,
  seen: DependencyTagProbeOptions[],
): CascadeTagProbe {
  return (options) => {
    seen.push(options);
    return Promise.resolve(answer);
  };
}

/**
 * A ledger seam that REPORTS an install without performing one, recording the
 * options each member was materialized with.
 */
function recordingLedgerSeam(
  cwd: string,
  locations: ScopedLocations,
  seen: InstallLedgerOptions[],
): InstallCascadeLedgerSeam {
  return {
    runInstallLedger: (_state, _locations, options) => {
      seen.push(options);
      return Promise.resolve({
        kind: "installed",
        summary: unmaterializedSummary(locations, cwd, {
          key: `${options.plugin}@${options.marketplace}`,
          name: options.plugin,
          marketplace: options.marketplace,
          requiredBy: undefined,
          ranges: [],
        }),
      });
    },
    cascadeUnstagePlugin,
  };
}

/** A listing seam advertising a fixed tag set and recording every query URL. */
function advertising(tags: readonly RemoteTag[], queried: string[]): DependencyTagListingSeam {
  return {
    listRemoteTags(options) {
      queried.push(options.url);
      return Promise.resolve([...tags]);
    },
  };
}

test("RESV-01 a cascade records the dependency and the requesting plugin, dependency first", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-linear-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    Object.keys(state.marketplaces[MARKETPLACE]?.plugins ?? {}),
    ["bar", "foo"],
    "the dependency's record is written before the requesting plugin's",
  );
  assert.deepStrictEqual(
    cascade.members.map((member) => member.key),
    [`bar@${MARKETPLACE}`, `foo@${MARKETPLACE}`],
  );
  assert.strictEqual(cascade.root.plugin, "foo");
});

test("a materialized member's outcome carries what its own ledger summary reported", async (t) => {
  // arrange: two summaries that differ on every projected field, so a
  // projection reading the wrong summary, or swapping the two companion flags,
  // fails on both members.
  const environment = await createHermeticEnvironment(t, "install-cascade-outcome-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);
  const barBase = unmaterializedSummary(locations, environment.cwd, closureMember("bar"));
  const barSummary: InstallLedgerSummary = {
    ...barBase,
    engineNote: "bar needs another release",
    version: "1.2.3",
    stagedAgentNames: ["bar-agent"],
    frontmatterDegradations: [
      { kind: "command", generatedName: "bar:run", parseError: "invalid YAML" },
      { kind: "skill", generatedName: "bar-tool", parseError: "invalid YAML" },
      { kind: "skill", generatedName: "bar-other", parseError: "invalid YAML" },
    ],
    discoveryWarnings: [
      {
        kind: "discovery",
        message: "The packages it lists were not installed.",
      },
    ],
    resolved: {
      ...barBase.resolved,
      state: "partially-available",
      unsupported: ["outputStyles"],
      orphanRewake: true,
      hookTypeMismatches: [{ event: "SessionStart", handlerType: "prompt", matcher: "" }],
      hookMatcherMismatches: [{ event: "PostModelSwitch", matcher: "opus" }],
      pluginRoot: path.join(environment.cwd, "bar-root"),
      hooksValue: {
        PreToolUse: [{ matcher: "Edit", hooks: [{ type: "command", command: "/bin/true" }] }],
      },
    },
  };
  const fooBase = unmaterializedSummary(locations, environment.cwd, closureMember("foo"));
  const fooSummary: InstallLedgerSummary = {
    ...fooBase,
    version: "4.5.6",
    stagedMcpServerNames: ["foo-mcp"],
    resolved: {
      ...fooBase.resolved,
      declaredMcpServers: { "foo-mcp": { type: "sse", url: "https://mcp.example.com/sse" } },
    },
  };
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (_state, _locations, options) =>
      Promise.resolve({
        kind: "installed",
        summary: options.plugin === "bar" ? barSummary : fooSummary,
      }),
    cascadeUnstagePlugin,
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.members, [
    {
      key: `bar@${MARKETPLACE}`,
      name: "bar",
      marketplace: MARKETPLACE,
      requiredBy: `foo@${MARKETPLACE}`,
      version: "1.2.3",
      engineNote: "bar needs another release",
      unsupported: ["outputStyles"],
      orphanRewake: true,
      hookTypeMismatch: true,
      hookMatcherMismatch: true,
      degradedKinds: ["command", "skill"],
      declaresAgents: true,
      declaresMcp: false,
      declaresWorkflows: false,
      pluginRoot: path.join(environment.cwd, "bar-root"),
      hasStagedHooks: true,
      options: resolveOptions(undefined),
      discoveryWarnings: [
        {
          kind: "discovery",
          message: "The packages it lists were not installed.",
        },
      ],
      fellBackToCurrentCopy: false,
      reEnabledFromRecord: false,
    },
    {
      key: `foo@${MARKETPLACE}`,
      name: "foo",
      marketplace: MARKETPLACE,
      requiredBy: undefined,
      version: "4.5.6",
      declaresAgents: false,
      declaresMcp: { kind: "mcp", runEvery: "adapter" },
      declaresWorkflows: false,
      pluginRoot: path.join(environment.cwd, "unmaterialized"),
      hasStagedHooks: false,
      options: resolveOptions(undefined),
      fellBackToCurrentCopy: false,
      reEnabledFromRecord: false,
    },
  ]);
  assert.strictEqual(
    cascade.root,
    fooSummary,
    "the root's summary is handed back as the ledger returned it",
  );
});

const MEMBER_NEED_CASES: readonly {
  readonly label: string;
  readonly needs: Partial<InstallLedgerSummary>;
  readonly needsNot: Partial<InstallLedgerSummary>;
  readonly declared?: Partial<CascadeMemberOutcome>;
}[] = [
  {
    label: "HMAT-01: a member whose staged hook guards only the Agent tool needs pi-subagents",
    needs: { hookEntries: [{ event: "PreToolUse", matcher: "Agent" }] },
    needsNot: { hookEntries: [{ event: "PreToolUse", matcher: "Agent|Bash" }] },
  },
  {
    label: "D-RG6-07: a member whose staged skill or command forks needs pi-subagents",
    needs: { forkCount: 1 },
    needsNot: { forkCount: 0 },
  },
  {
    label: "a plugin agent hook requires pi-subagents only on its dependency row",
    needs: { agentHook: true },
    needsNot: {},
  },
  {
    label: "a skill agent hook requires pi-subagents only on its dependency row",
    needs: { skillAgentHook: true },
    needsNot: {},
  },
  {
    label: "two agent hook sources require pi-subagents once on their dependency row",
    needs: { agentHook: true, skillAgentHook: true },
    needsNot: {},
  },
  {
    label: "D-RG14-04: a plugin's MCP tool hook needs the adapter only on its dependency row",
    needs: { mcpToolHook: true },
    needsNot: {},
    declared: { declaresMcp: { kind: "mcp", runEvery: "adapter" } },
  },
  {
    label: "D-RG14-04: a skill's MCP tool hook needs the adapter only on its dependency row",
    needs: { skillMcpToolHook: true },
    needsNot: {},
    declared: { declaresMcp: { kind: "mcp", runEvery: "adapter" } },
  },
];

for (const { label, needs, needsNot, declared = { declaresAgents: true } } of MEMBER_NEED_CASES) {
  test(label, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-hook-need-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
    const locations = locationsFor("project", environment.cwd);
    const barSummary: InstallLedgerSummary = {
      ...unmaterializedSummary(locations, environment.cwd, closureMember("bar")),
      ...needs,
    };
    const fooSummary: InstallLedgerSummary = {
      ...unmaterializedSummary(locations, environment.cwd, closureMember("foo")),
      ...needsNot,
    };
    const seam: InstallCascadeLedgerSeam = {
      runInstallLedger: (_state, _locations, options) =>
        Promise.resolve({
          kind: "installed",
          summary: options.plugin === "bar" ? barSummary : fooSummary,
        }),
      cascadeUnstagePlugin,
    };

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      seam,
    });

    // assert
    assert.ok(cascade.kind === "installed");
    const common = {
      marketplace: MARKETPLACE,
      version: "0.0.1",
      declaresAgents: false,
      declaresMcp: false,
      declaresWorkflows: false,
      pluginRoot: path.join(environment.cwd, "unmaterialized"),
      hasStagedHooks: false,
      options: resolveOptions(undefined),
      fellBackToCurrentCopy: false,
      reEnabledFromRecord: false,
    };
    assert.deepStrictEqual(cascade.members, [
      {
        ...common,
        key: `bar@${MARKETPLACE}`,
        name: "bar",
        requiredBy: `foo@${MARKETPLACE}`,
        ...declared,
      },
      {
        ...common,
        key: `foo@${MARKETPLACE}`,
        name: "foo",
        requiredBy: undefined,
      },
    ]);
    assert.strictEqual(cascade.root, fooSummary);
  });
}

test("D-PG10-10 each materialized member carries the options of its own resolution", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-options-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);
  const declaredUserConfig = {
    mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  } as const;
  const barBase = unmaterializedSummary(locations, environment.cwd, closureMember("bar"));
  const barSummary: InstallLedgerSummary = {
    ...barBase,
    resolved: { ...barBase.resolved, declaredUserConfig },
  };
  const fooSummary = unmaterializedSummary(locations, environment.cwd, closureMember("foo"));
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (_state, _locations, options) =>
      Promise.resolve({
        kind: "installed",
        summary: options.plugin === "bar" ? barSummary : fooSummary,
      }),
    cascadeUnstagePlugin,
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.members.map(({ key, options }) => ({ key, options })),
    [
      { key: `bar@${MARKETPLACE}`, options: resolveOptions(declaredUserConfig) },
      { key: `foo@${MARKETPLACE}`, options: resolveOptions(undefined) },
    ],
  );
});

test("RESV-06 a closure failure materializes nothing and returns the walk's failure", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-closure-");
  const state = await seedMarketplace(environment.cwd, ["foo"]);
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "ghost" }] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "closure-failed",
    failure: {
      ok: false,
      reason: "not-found",
      key: `ghost@${MARKETPLACE}`,
      requiredBy: `foo@${MARKETPLACE}`,
      unmaterialized: [],
    },
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

function key(name: string): string {
  return `${name}@${MARKETPLACE}`;
}

for (const { label, root, plugins, graph, recorded, readThrough, expected } of [
  {
    label: "a walk failure below a found dependency lists that dependency",
    root: "app",
    plugins: ["app", "lib"],
    graph: { [key("app")]: [{ name: "lib" }], [key("lib")]: [{ name: "base" }] },
    recorded: [],
    readThrough: [],
    expected: {
      kind: "closure-failed",
      failure: {
        ok: false,
        reason: "not-found",
        key: key("base"),
        requiredBy: key("lib"),
        unmaterialized: [key("lib")],
      },
    },
  },
  {
    label: "a cycle lists every chain member but the root and the key that closes it",
    root: "helper",
    plugins: ["formatter", "helper", "linter"],
    graph: {
      [key("helper")]: [{ name: "formatter" }],
      [key("formatter")]: [{ name: "linter" }],
      [key("linter")]: [{ name: "formatter" }],
    },
    recorded: [],
    readThrough: [],
    expected: {
      kind: "closure-failed",
      failure: {
        ok: false,
        reason: "cycle",
        chain: [key("helper"), key("formatter"), key("linter"), key("formatter")],
        unmaterialized: [key("linter")],
      },
    },
  },
  {
    label: "a constraint failure lists the dependency that declared the other range",
    root: "app",
    plugins: ["app", "lib", "mid"],
    graph: {
      [key("app")]: [{ name: "lib", version: "^1.0.0" }, { name: "mid" }],
      [key("mid")]: [{ name: "lib", version: "^2.0.0" }],
      [key("lib")]: [],
    },
    recorded: [],
    readThrough: [],
    expected: {
      kind: "constraint-failed",
      failure: {
        kind: "range-conflict",
        why: "contradictory-declarations",
        key: key("lib"),
        range: "^1.0.0, ^2.0.0",
        detail: "no version satisfies all 2 declared ranges",
        unmaterialized: [key("mid")],
      },
    },
  },
  {
    label: "an enabled recorded dependency the walk stops at is not listed",
    root: "app",
    plugins: ["app", "bar", "lib"],
    graph: {
      [key("app")]: [{ name: "bar" }, { name: "lib" }],
      [key("bar")]: [],
      [key("lib")]: [{ name: "base" }],
    },
    recorded: ["bar"],
    readThrough: [],
    expected: {
      kind: "closure-failed",
      failure: {
        ok: false,
        reason: "not-found",
        key: key("base"),
        requiredBy: key("lib"),
        unmaterialized: [key("lib")],
      },
    },
  },
  {
    label: "a recorded dependency a plan moves is not listed",
    root: "app",
    plugins: ["app", "bar", "lib"],
    graph: {
      [key("app")]: [{ name: "bar" }, { name: "lib" }],
      [key("bar")]: [],
      [key("lib")]: [{ name: "base" }],
    },
    recorded: ["bar"],
    readThrough: ["bar"],
    expected: {
      kind: "closure-failed",
      failure: {
        ok: false,
        reason: "not-found",
        key: key("base"),
        requiredBy: key("lib"),
        unmaterialized: [key("lib")],
      },
    },
  },
] satisfies readonly {
  label: string;
  root: string;
  plugins: readonly string[];
  graph: Graph;
  recorded: readonly string[];
  readThrough: readonly string[];
  expected: InstallCascadeResult;
}[]) {
  test(`CAS-01 / D-PL3-01 ${label}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-unmaterialized-");
    const state = await seedMarketplace(environment.cwd, plugins, { preinstalled: recorded });

    // act
    const cascade = await runInstallCascade({
      state,
      locations: locationsFor("project", environment.cwd),
      rootKey: key(root),
      lookup: catalog(graph),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(recorded.map(key)),
      readThrough: new Set(readThrough.map(key)),
      knownMarketplaces: new Set([MARKETPLACE]),
    });

    // assert
    assert.deepStrictEqual(cascade, expected);
  });
}

test("a member whose marketplace is absent reports the marketplace, not a plugin failure", async (t) => {
  // arrange: an empty snapshot, so the requested plugin's own ledger misses its
  // marketplace. The closure exempts the root from the marketplace guard, which
  // is what routes the miss here rather than into a closure failure.
  const environment = await createHermeticEnvironment(t, "install-cascade-mp-absent-");
  const state: ExtensionState = { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} };
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({}),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set(),
  });

  // assert
  assert.deepStrictEqual(cascade, { kind: "marketplace-absent" });
  assert.deepStrictEqual(state, { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} });
});

test("RESV-06 / D-03-07 a failing member restores the whole two-scope footprint", async (t) => {
  // arrange: the requesting plugin is ALREADY recorded, so its own ledger
  // throws after its dependency has materialized.
  const environment = await createHermeticEnvironment(t, "install-cascade-rollback-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  const options: InstallCascadeOptions = {
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  };

  // act
  const cascade = await runInstallCascade(options);

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.strictEqual(cascade.key, `foo@${MARKETPLACE}`);
  assert.ok(cascade.error instanceof PluginShapeError);
  assert.deepStrictEqual(cascade.error.shape, {
    kind: "already-installed",
    plugin: "foo",
    marketplace: MARKETPLACE,
  });
  assert.deepStrictEqual(cascade.rollbackPartials, []);
  assert.deepStrictEqual(
    await twoScopeFootprint(environment.cwd, state),
    before,
    "the dependency this run installed is unwound and the pre-existing record is untouched",
  );

  // NFR-3: replaying the same failing command reaches the same arm and the same
  // footprint.
  const replay = await runInstallCascade(options);
  assert.strictEqual(replay.kind, "member-failed");
  assert.strictEqual(replay.key, `foo@${MARKETPLACE}`);
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("RESV-06 / D-03-07 three members whose LAST fails leave no trace of the first two", async (t) => {
  // arrange: the requesting plugin is already recorded, so it throws only
  // after BOTH of its dependencies have materialized.
  const environment = await createHermeticEnvironment(t, "install-cascade-three-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"], {
    preinstalled: ["foo"],
  });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }, { name: "baz" }],
      [`bar@${MARKETPLACE}`]: [],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.strictEqual(cascade.key, `foo@${MARKETPLACE}`);
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("CAS-01 / D-PL3-03 a member whose ledger fails lists the members rolled back and never reached", async (t) => {
  // arrange: `bbb` is already recorded, so its own ledger throws after `aaa`
  // materialized and before `ccc` runs.
  const environment = await createHermeticEnvironment(t, "install-cascade-middle-fails-");
  const state = await seedMarketplace(environment.cwd, ["aaa", "bbb", "ccc", "foo"], {
    preinstalled: ["bbb"],
  });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "aaa" }, { name: "bbb" }, { name: "ccc" }],
      [`aaa@${MARKETPLACE}`]: [],
      [`bbb@${MARKETPLACE}`]: [],
      [`ccc@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.ok(cascade.kind === "member-failed");
  assert.deepStrictEqual(
    [cascade.key, cascade.unmaterialized],
    [`bbb@${MARKETPLACE}`, [`aaa@${MARKETPLACE}`, `ccc@${MARKETPLACE}`]],
  );
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

/**
 * AFILE-04: give each named fixture plugin one MCP server and put a commented
 * project-scope mcp-adapter.json in place, so the first member to stage
 * rewrites a file whose comments the writer drops.
 */
async function seedCommentedAdapterTarget(
  cwd: string,
  locations: ScopedLocations,
  pluginNames: readonly string[],
): Promise<void> {
  for (const name of pluginNames) {
    await writeFile(
      path.join(cwd, MARKETPLACE, "plugins", name, ".mcp.json"),
      JSON.stringify({ mcpServers: { [`${name}-server`]: { command: "node" } } }),
    );
  }

  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, '// mine\n{"mcpServers":{}}\n');
}

test("AFILE-04 a two-member cascade over a commented mcp-adapter.json reports one comments-dropped notice", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-mcp-notice-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);
  await seedCommentedAdapterTarget(environment.cwd, locations, ["bar", "foo"]);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.mcpConfigNotices, [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
  ]);
});

test("AFILE-04 a later member's failure still reports the comments an earlier member removed", async (t) => {
  // arrange: the requesting plugin is ALREADY recorded, so its own ledger
  // throws after its dependency rewrote the commented file.
  const environment = await createHermeticEnvironment(t, "install-cascade-mcp-notice-failed-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);
  await seedCommentedAdapterTarget(environment.cwd, locations, ["bar"]);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.strictEqual(cascade.key, `foo@${MARKETPLACE}`);
  assert.deepStrictEqual(cascade.mcpConfigNotices, [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
  ]);
});

for (const manifestName of ["bar", "tools"]) {
  test(`AVAR-04 a later member's failure drops the variable notice of the server an earlier member's undo removed with ${manifestName} in plugin.json`, async (t) => {
    // arrange: bar's server references a variable the empty staging environment
    // lacks, and the requesting plugin is ALREADY recorded, so its own ledger throws after bar
    // staged and bar's undo then removes the server.
    const environment = await createHermeticEnvironment(t, "install-cascade-variable-notice-undo-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
    const locations = locationsFor("project", environment.cwd);
    await writeFile(
      path.join(environment.cwd, MARKETPLACE, "plugins", "bar", ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: manifestName, version: "0.0.1" }),
    );
    await writeFile(
      path.join(environment.cwd, MARKETPLACE, "plugins", "bar", ".mcp.json"),
      JSON.stringify({
        mcpServers: { "bar-server": { command: "node", args: ["${BAR_SERVER_SITE}"] } },
      }),
    );

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
    });

    // assert
    assert.strictEqual(cascade.kind, "member-failed");
    assert.strictEqual(cascade.key, `foo@${MARKETPLACE}`);
    assert.deepStrictEqual(cascade.mcpConfigNotices, []);
  });
}

test("AFILE-04 a member undo that unstages from a commented mcp-adapter.json reports the notice on member-failed", async (t) => {
  // arrange: bar stages over a comment-free file, then the user's comment
  // lands before the requesting plugin's ledger throws, so only bar's undo
  // rewrites a commented file.
  const environment = await createHermeticEnvironment(t, "install-cascade-mcp-notice-undo-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);
  await seedCommentedAdapterTarget(environment.cwd, locations, ["bar"]);
  await writeFile(locations.mcpAdapterJsonPath, '{"mcpServers":{}}\n');
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: async (memberState, memberLocations, options, capture, transaction) => {
      const ledgerResult = await runInstallLedger(
        memberState,
        memberLocations,
        options,
        capture,
        transaction,
      );
      const staged = await readFile(memberLocations.mcpAdapterJsonPath, "utf8");
      await writeFile(memberLocations.mcpAdapterJsonPath, `// mine\n${staged}`);
      return ledgerResult;
    },
    cascadeUnstagePlugin,
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.strictEqual(cascade.key, `foo@${MARKETPLACE}`);
  assert.deepStrictEqual(cascade.mcpConfigNotices, [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
  ]);
  assert.strictEqual(
    await readFile(locations.mcpAdapterJsonPath, "utf8"),
    '{\n  "mcpServers": {}\n}\n',
  );
});

/** Saves `state` as the record of the user scope whose agent folder is in `home`. */
function saveUserRecord(home: string, state: ExtensionState): Promise<void> {
  return saveState(locationsFor("user", home).extensionRoot, state);
}

for (const { claim, saveClaim, reader } of [
  { claim: "the user scope claims", saveClaim: saveUserRecord, reader: {} },
  {
    claim: "the caller's reader finds claimed",
    saveClaim: () => Promise.resolve(),
    reader: {
      readWorkflowClaims: () =>
        Promise.resolve({ kind: "read" as const, names: new Set(["bar:greet"]) }),
    },
  },
]) {
  test(`WISO-04: a member undo keeps the workflow file ${claim} and removes the others`, async (t) => {
    // arrange: with the default agent folder at home, both scopes save their
    // workflows in one folder, and one of bar's names is claimed
    const { home } = await createHermeticEnvironment(t, "install-cascade-undo-kept-");
    delete process.env.PI_CODING_AGENT_DIR;
    const state = await seedMarketplace(home, ["bar", "foo"]);
    const locations = locationsFor("project", home);
    await mkdir(locations.workflowsSavedDir, { recursive: true });
    const greetPath = await locations.workflowArtifactPath("bar:greet");
    await writeFile(greetPath, "greet bytes\n");
    await writeFile(await locations.workflowArtifactPath("bar:wave"), "wave bytes\n");
    const refusal = new Error("root ledger refused");
    const seam: InstallCascadeLedgerSeam = {
      runInstallLedger: async (memberState, memberLocations, options, capture, transaction) => {
        if (options.plugin === "foo") {
          throw refusal;
        }

        const ledgerResult = await runInstallLedger(
          memberState,
          memberLocations,
          options,
          capture,
          transaction,
        );
        const record = memberState.marketplaces[MARKETPLACE]?.plugins.bar;
        assert.ok(record !== undefined);
        record.resources.workflows = ["bar:greet"];
        await saveClaim(home, memberState);
        record.resources.workflows = ["bar:greet", "bar:wave"];
        return ledgerResult;
      },
      cascadeUnstagePlugin,
    };

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: (member) => ({ ...ledgerOptionsFor(home)(member), ...reader }),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      seam,
    });

    // assert
    assert.strictEqual(cascade.kind, "member-failed");
    assert.strictEqual(cascade.error, refusal);
    assert.deepStrictEqual(cascade.rollbackPartials, []);
    assert.deepStrictEqual(await readdir(locations.workflowsSavedDir), ["bar:greet.json"]);
    assert.strictEqual(await readFile(greetPath, "utf8"), "greet bytes\n");
    assert.deepStrictEqual(state.marketplaces[MARKETPLACE]?.plugins, {});
  });
}

test("D-03-07 a member installed BEFORE the run survives a later member's failure", async (t) => {
  // arrange: `bar` predates the run and `baz` is declared but absent from the
  // manifest, so its ledger throws while `bar` is only ever skipped.
  const environment = await createHermeticEnvironment(t, "install-cascade-predates-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }, { name: "baz" }],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.strictEqual(cascade.key, `baz@${MARKETPLACE}`);
  assert.deepStrictEqual(
    await twoScopeFootprint(environment.cwd, state),
    before,
    "a skipped member never became a phase, so no undo could reach it",
  );
});

const UNSTAGE_DENIED = new Error("unstage denied");
const UNSTAGE_INCOMPLETE = `Rollback of "bar@${MARKETPLACE}" did not complete.`;
for (const { label, cause, expected } of [
  {
    label: "carrying its cause",
    cause: UNSTAGE_DENIED,
    expected: { msg: "unstage denied", cause: UNSTAGE_DENIED },
  },
  {
    label: "carrying no cause",
    cause: undefined,
    expected: { msg: UNSTAGE_INCOMPLETE, cause: new Error(UNSTAGE_INCOMPLETE) },
  },
]) {
  test(`RESV-06 an undo that itself fails ${label} surfaces a rollback partial without throwing`, async (t) => {
    // arrange: the double REPORTS the failure the way the production primitive
    // does. `cascadeUnstagePlugin` wraps its whole body in a try/catch and
    // returns `{ok: false, dropped, cause?}`, so a double that rejects would
    // exercise a failure mode the real primitive cannot produce -- it would
    // prove the ledger's plumbing and nothing about the path that ships.
    const environment = await createHermeticEnvironment(t, "install-cascade-undo-fault-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
    const locations = locationsFor("project", environment.cwd);
    const seam: InstallCascadeLedgerSeam = {
      runInstallLedger,
      cascadeUnstagePlugin: (plugin, marketplace, memberLocations, installed, memberCwd) =>
        plugin === "bar"
          ? Promise.resolve({
              ok: false,
              dropped: {
                skills: [],
                commands: [],
                agents: [],
                hooks: [],
                mcpServers: [],
                workflows: [],
              },
              ...(cause !== undefined && { cause }),
            })
          : cascadeUnstagePlugin(plugin, marketplace, memberLocations, installed, memberCwd),
    };

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      seam,
    });

    // assert
    assert.strictEqual(cascade.kind, "member-failed");
    assert.deepStrictEqual(cascade.rollbackPartials, [
      { phase: `bar@${MARKETPLACE}`, msg: expected.msg, cause: expected.cause },
    ]);
    assert.deepStrictEqual(
      Object.keys(state.marketplaces[MARKETPLACE]?.plugins ?? {}),
      ["foo", "bar"],
      "the record of a member whose unstage did not finish still owns what is on disk",
    );
  });
}

test("RESV-06 an unstage that dropped part of its inventory keeps the record honest", async (t) => {
  // arrange: the primitive reports the two axes it DID clear before it failed.
  // The surviving record must name only what is still on disk, or a later
  // uninstall walks names nothing owns.
  const environment = await createHermeticEnvironment(t, "install-cascade-undo-partial-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (memberState, memberLocations, options, capture, transaction) =>
      runInstallLedger(memberState, memberLocations, options, capture, transaction).then(
        (ledgerResult) => {
          if (options.plugin === "bar" && ledgerResult.kind === "installed") {
            const record = memberState.marketplaces[MARKETPLACE]?.plugins.bar;
            if (record !== undefined) {
              record.resources.skills = ["bar-kept", "bar-dropped"];
              record.resources.prompts = ["bar-prompt"];
            }
          }

          return ledgerResult;
        },
      ),
    cascadeUnstagePlugin: (plugin, marketplace, memberLocations, installed, memberCwd) =>
      plugin === "bar"
        ? Promise.resolve({
            ok: false,
            dropped: {
              workflows: [],
              skills: ["bar-dropped"],
              commands: ["bar-prompt"],
              agents: [],
              hooks: [],
              mcpServers: [],
            },
            cause: new Error("unstage denied"),
          })
        : cascadeUnstagePlugin(plugin, marketplace, memberLocations, installed, memberCwd),
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.deepStrictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.resources, {
    workflows: [],
    skills: ["bar-kept"],
    prompts: [],
    agents: [],
    hooks: [],
    mcpServers: [],
  });
});

for (const { label, materializedMarketplace } of [
  { label: "wrote no record", materializedMarketplace: MARKETPLACE },
  { label: "names a marketplace the snapshot does not record", materializedMarketplace: "ghost" },
]) {
  test(`an undo whose member ${label} removes nothing and does not throw`, async (t) => {
    // arrange: a seam that REPORTS an install without performing one, so the
    // undo runs against a snapshot carrying nothing to remove.
    const environment = await createHermeticEnvironment(t, "install-cascade-no-record-");
    const state = await seedMarketplace(environment.cwd, ["foo"]);
    const locations = locationsFor("project", environment.cwd);
    const unstaged: string[] = [];
    const refusal = new Error("root ledger refused");
    const seam: InstallCascadeLedgerSeam = {
      runInstallLedger: (_state, _locations, options) =>
        options.plugin === "foo"
          ? Promise.reject(refusal)
          : Promise.resolve({
              kind: "installed",
              summary: unmaterializedSummary(locations, environment.cwd, {
                key: `${options.plugin}@${options.marketplace}`,
                name: options.plugin,
                marketplace: options.marketplace,
                requiredBy: undefined,
                ranges: [],
              }),
            }),
      cascadeUnstagePlugin: (plugin, marketplace, memberLocations, installed, memberCwd) => {
        unstaged.push(`${plugin}@${marketplace}`);
        return cascadeUnstagePlugin(plugin, marketplace, memberLocations, installed, memberCwd);
      },
    };

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({
        [`foo@${MARKETPLACE}`]: [{ name: "bar", marketplace: materializedMarketplace }],
        [`bar@${materializedMarketplace}`]: [],
      }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set([materializedMarketplace]),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE, "ghost"]),
      seam,
    });

    // assert
    assert.strictEqual(cascade.kind, "member-failed");
    assert.strictEqual(cascade.error, refusal);
    assert.deepStrictEqual(unstaged, [], "an unstage is never attempted without a record");
  });
}

test("a scheduler that reports success without running the phases is refused", async (t) => {
  // arrange: the closure always ends at the root, so a clean run always records
  // it. This proves the owner does not hand back a half-built installed arm.
  const environment = await createHermeticEnvironment(t, "install-cascade-no-root-");
  const state = await seedMarketplace(environment.cwd, ["foo"]);
  const locations = locationsFor("project", environment.cwd);
  const transaction: InstallLedgerTransaction = {
    runPhases: () => Promise.resolve({ ok: true, rollbackPartials: [], leaks: [] }),
  };

  // act & assert
  await assert.rejects(
    runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      transaction,
    }),
    {
      name: "Error",
      message: "Install cascade reported success without materializing the root plugin.",
    },
  );
});

test("a scheduler reporting failure with no error names the root and a generic cause", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-bare-failure-");
  const state = await seedMarketplace(environment.cwd, ["foo"]);
  const locations = locationsFor("project", environment.cwd);
  const transaction: InstallLedgerTransaction = {
    runPhases: () => Promise.resolve({ ok: false, rollbackPartials: [], leaks: [] }),
  };

  // act
  const cascade: InstallCascadeResult = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    transaction,
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "member-failed",
    key: `foo@${MARKETPLACE}`,
    error: new Error("Install cascade failed."),
    rollbackPartials: [],
    mcpConfigNotices: [],
    unmaterialized: [],
  });
});

test("CAS-01 / D-PL3-03 a scheduler that fails before any phase runs lists every dependency", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-bare-closure-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"]);
  const transaction: InstallLedgerTransaction = {
    runPhases: () => Promise.resolve({ ok: false, rollbackPartials: [], leaks: [] }),
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations: locationsFor("project", environment.cwd),
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }, { name: "baz" }],
      [`bar@${MARKETPLACE}`]: [],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    transaction,
  });

  // assert
  assert.ok(cascade.kind === "member-failed");
  assert.deepStrictEqual(
    [cascade.key, cascade.unmaterialized],
    [`foo@${MARKETPLACE}`, [`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]],
  );
});

for (const { label, declared } of [
  { label: "no version at all", declared: undefined },
  { label: "the bare wildcard", declared: "*" },
  { label: "an x-range", declared: "x" },
  { label: "a floor every version clears", declared: ">=0.0.0" },
]) {
  test(`RESV-03 a dependency declared with ${label} makes no tag query`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-wildcard-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
    const locations = locationsFor("project", environment.cwd);
    const seen: DependencyTagProbeOptions[] = [];

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({
        [`foo@${MARKETPLACE}`]: [
          { name: "bar", ...(declared !== undefined && { version: declared }) },
        ],
        [`bar@${MARKETPLACE}`]: [],
      }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      seam: recordingLedgerSeam(environment.cwd, locations, []),
      tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
    });

    // assert
    assert.strictEqual(cascade.kind, "installed");
    assert.deepStrictEqual(seen, [], "an unconstrained dependency must stay offline");
  });
}

test("RESV-03 two declarations of one dependency intersect before anything is queried", async (t) => {
  // arrange: a diamond, so `shared` carries one range per declaring branch.
  const environment = await createHermeticEnvironment(t, "install-cascade-intersect-");
  const state = await seedMarketplace(environment.cwd, ["left", "right", "root", "shared"], {
    gitSourced: ["shared"],
  });
  const locations = locationsFor("project", environment.cwd);
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `root@${MARKETPLACE}`,
    lookup: catalog({
      [`root@${MARKETPLACE}`]: [{ name: "left" }, { name: "right" }],
      [`left@${MARKETPLACE}`]: [{ name: "shared", version: "^1.0.0" }],
      [`right@${MARKETPLACE}`]: [{ name: "shared", version: ">=1.2.0" }],
      [`shared@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "shared--v1.3.0", oid: PINNED_OID, version: "1.3.0" },
      seen,
    ),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    seen.map((query) => ({ pluginName: query.pluginName, range: query.range })),
    [{ pluginName: "shared", range: ">=1.0.0 <2.0.0-0 >=1.2.0" }],
    "one query, carrying the intersection rather than either declaration",
  );
});

for (const { label, declared, expected } of [
  {
    label: "a contradictory pair fails as a conflict",
    declared: [
      { name: "bar", version: "^1.0.0" },
      { name: "bar", version: "^2.0.0" },
    ],
    expected: {
      kind: "range-conflict",
      why: "contradictory-declarations",
      key: `bar@${MARKETPLACE}`,
      range: "^1.0.0, ^2.0.0",
      detail: "no version satisfies all 2 declared ranges",
    },
  },
  {
    label: "an unparseable declaration fails as invalid",
    declared: [{ name: "bar", version: "not-a-range" }],
    expected: {
      kind: "range-invalid",
      key: `bar@${MARKETPLACE}`,
      range: "\u201cnot-a-range\u201d",
      detail: "input 1 of 1 is not a valid version range",
    },
  },
] satisfies readonly {
  label: string;
  declared: readonly DeclaredDependency[];
  expected: CascadeConstraintFailure;
}[]) {
  test(`RESV-03 ${label}, and no tag query is made`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-bad-range-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
    const locations = locationsFor("project", environment.cwd);
    const before = await twoScopeFootprint(environment.cwd, state);
    const seen: DependencyTagProbeOptions[] = [];

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: declared, [`bar@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
    });

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "constraint-failed",
      failure: { ...expected, unmaterialized: [] },
    });
    assert.deepStrictEqual(seen, []);
    assert.deepStrictEqual(
      await twoScopeFootprint(environment.cwd, state),
      before,
      "the verdict precedes the phase array, so there is nothing to roll back",
    );
  });
}

test("T-03-19 a declaration past the input-size cap fails as too complex with no query", async (t) => {
  // arrange: a union wide enough to exceed the 4096-character input cap, which
  // the algebra measures before it parses anything.
  const environment = await createHermeticEnvironment(t, "install-cascade-too-complex-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const wide = Array.from({ length: 600 }, (_, index) => `1.0.${index}`).join("||");
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: wide }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
  });

  // assert
  assert.deepStrictEqual(
    cascade,
    {
      kind: "constraint-failed",
      failure: {
        kind: "range-too-complex",
        key: `bar@${MARKETPLACE}`,
        range: `${wide.slice(0, 200)}… (+${(wide.length - 200).toString()} chars)`,
        detail: `total input ${wide.length.toString()} characters exceeds the 4096 character cap`,
        unmaterialized: [],
      },
    },
    "the reported constraint is bounded, so a wide range cannot flood a row",
  );
  assert.deepStrictEqual(seen, []);
});

test("RESV-03 a satisfiable range pins the member and the pin reaches its ledger options", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-pin-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "bar--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
      seen,
    ),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    seen.map((query) => ({ pluginName: query.pluginName, source: query.source.kind })),
    [{ pluginName: "bar", source: "url" }],
    "the query addresses the source the marketplace entry names",
  );
  assert.deepStrictEqual(
    materialized.map((options) => [
      options.plugin,
      options.sourcePinOverride,
      options.pinVersionOverride,
    ]),
    [
      ["bar", PINNED_OID, "1.4.0"],
      ["foo", undefined, undefined],
    ],
    "the constrained member installs the selected commit and records the tag's own version",
  );
});

test("GV-01: a constrained plugin directory member makes no tag query and carries its range to its ledger", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-directory-");
  const state = await seedMarketplace(environment.cwd, ["foo"]);
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];
  const seen: DependencyTagProbeOptions[] = [];
  const directory = "anthropic-plugin-directory";
  const baseOptions = ledgerOptionsFor(environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", marketplace: directory, version: "^1.0.0" }],
      [`bar@${directory}`]: [],
    }),
    ledgerOptionsFor: (member) => ({
      ...baseOptions(member),
      ...(member.directoryPin !== undefined && { directoryPin: member.directoryPin }),
    }),
    rootAllowedMarketplaces: new Set([directory]),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE, directory]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "bar--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
      seen,
    ),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(seen, []);
  assert.deepStrictEqual(
    materialized.map((options) => [
      options.plugin,
      options.sourcePinOverride,
      options.directoryPin,
    ]),
    [
      [
        "bar",
        undefined,
        { range: ">=1.0.0 <2.0.0-0", declared: "^1.0.0", requiredBy: [`foo@${MARKETPLACE}`] },
      ],
      ["foo", undefined, undefined],
    ],
  );
});

const PLUGIN_DIRECTORY = "anthropic-plugin-directory";

for (const { label, graph, materializedPins } of [
  {
    label: "names every member that declared a range on it, in reverse install order",
    graph: {
      [`foo@${MARKETPLACE}`]: [
        { name: "a", marketplace: MARKETPLACE },
        { name: "b", marketplace: MARKETPLACE },
      ],
      [`a@${MARKETPLACE}`]: [{ name: "dirp", marketplace: PLUGIN_DIRECTORY, version: "^1.0.0" }],
      [`b@${MARKETPLACE}`]: [{ name: "dirp", marketplace: PLUGIN_DIRECTORY, version: ">=1.0.0" }],
      [`dirp@${PLUGIN_DIRECTORY}`]: [],
    },
    materializedPins: [
      [
        "dirp",
        {
          range: ">=1.0.0 <2.0.0-0 >=1.0.0",
          declared: "^1.0.0, >=1.0.0",
          requiredBy: [`b@${MARKETPLACE}`, `a@${MARKETPLACE}`],
        },
      ],
      ["a", undefined],
      ["b", undefined],
      ["foo", undefined],
    ],
  },
  {
    label: "does not name a member that declared it with no range",
    graph: {
      [`foo@${MARKETPLACE}`]: [
        { name: "a", marketplace: MARKETPLACE },
        { name: "c", marketplace: MARKETPLACE },
      ],
      [`a@${MARKETPLACE}`]: [{ name: "dirp", marketplace: PLUGIN_DIRECTORY, version: "^1.0.0" }],
      [`c@${MARKETPLACE}`]: [{ name: "dirp", marketplace: PLUGIN_DIRECTORY }],
      [`dirp@${PLUGIN_DIRECTORY}`]: [],
    },
    materializedPins: [
      ["dirp", { range: ">=1.0.0 <2.0.0-0", declared: "^1.0.0", requiredBy: [`a@${MARKETPLACE}`] }],
      ["a", undefined],
      ["c", undefined],
      ["foo", undefined],
    ],
  },
]) {
  test(`GV-01 / D-PL3-08: a plugin directory member's range ${label}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-directory-declarers-");
    const state = await seedMarketplace(environment.cwd, ["foo"]);
    const locations = locationsFor("project", environment.cwd);
    const materialized: InstallLedgerOptions[] = [];
    const seen: DependencyTagProbeOptions[] = [];
    const baseOptions = ledgerOptionsFor(environment.cwd);

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog(graph),
      ledgerOptionsFor: (member) => ({
        ...baseOptions(member),
        ...(member.directoryPin !== undefined && { directoryPin: member.directoryPin }),
      }),
      rootAllowedMarketplaces: new Set([PLUGIN_DIRECTORY]),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE, PLUGIN_DIRECTORY]),
      seam: recordingLedgerSeam(environment.cwd, locations, materialized),
      tagProbe: tagProbeAnswering(
        { kind: "pinned", tag: "dirp--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
        seen,
      ),
    });

    // assert
    assert.strictEqual(cascade.kind, "installed");
    assert.deepStrictEqual(seen, []);
    assert.deepStrictEqual(
      materialized.map((options) => [options.plugin, options.directoryPin]),
      materializedPins,
    );
  });
}

test("GV-01 / D-PL3-09: a plugin directory member's joined ranges are cut once at 120 characters", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-directory-cut-");
  const state = await seedMarketplace(environment.cwd, []);
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];
  const baseOptions = ledgerOptionsFor(environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `dirp@${PLUGIN_DIRECTORY}`,
    rootRanges: Array.from({ length: 20 }, () => ">=2.0.0"),
    lookup: catalog({ [`dirp@${PLUGIN_DIRECTORY}`]: [] }),
    ledgerOptionsFor: (member) => ({
      ...baseOptions(member),
      ...(member.directoryPin !== undefined && { directoryPin: member.directoryPin }),
    }),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([PLUGIN_DIRECTORY]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    materialized.map((options) => [options.plugin, options.directoryPin]),
    [
      [
        "dirp",
        {
          range: Array.from({ length: 20 }, () => ">=2.0.0").join(" "),
          declared: `${">=2.0.0, ".repeat(13)}>=2…`,
          requiredBy: [],
        },
      ],
    ],
  );
});

for (const { label, rootRequiredBy, requiredBy } of [
  { label: "names no requirer", rootRequiredBy: undefined, requiredBy: [] },
  {
    label: "names the caller's requirers (MISS-01)",
    rootRequiredBy: [`app@${MARKETPLACE}`, `tool@${MARKETPLACE}`],
    requiredBy: [`app@${MARKETPLACE}`, `tool@${MARKETPLACE}`],
  },
]) {
  test(`GV-01 / D-09-05: a root range on a plugin directory root makes no tag query and ${label}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-directory-root-");
    const state = await seedMarketplace(environment.cwd, []);
    const locations = locationsFor("project", environment.cwd);
    const materialized: InstallLedgerOptions[] = [];
    const seen: DependencyTagProbeOptions[] = [];
    const directory = "anthropic-plugin-directory";
    const baseOptions = ledgerOptionsFor(environment.cwd);

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `bar@${directory}`,
      rootRanges: ["^1.0.0"],
      ...(rootRequiredBy !== undefined && { rootRequiredBy }),
      lookup: catalog({ [`bar@${directory}`]: [] }),
      ledgerOptionsFor: (member) => ({
        ...baseOptions(member),
        ...(member.directoryPin !== undefined && { directoryPin: member.directoryPin }),
      }),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([directory]),
      seam: recordingLedgerSeam(environment.cwd, locations, materialized),
      tagProbe: tagProbeAnswering(
        { kind: "pinned", tag: "bar--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
        seen,
      ),
    });

    // assert
    assert.strictEqual(cascade.kind, "installed");
    assert.deepStrictEqual(seen, []);
    assert.deepStrictEqual(
      materialized.map((options) => [options.plugin, options.directoryPin]),
      [["bar", { range: ">=1.0.0 <2.0.0-0", declared: "^1.0.0", requiredBy }]],
    );
  });
}

test("D-09-05: a root range pins the root through the tag probe like a constrained member", async (t) => {
  // arrange: `bar` is the ROOT itself, git-sourced and declaring nothing --
  // the caller's `rootRanges` is the only constraint on it.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-pin-");
  const state = await seedMarketplace(environment.cwd, ["bar"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `bar@${MARKETPLACE}`,
    rootRanges: ["^1.0.0"],
    lookup: catalog({ [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "bar--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
      seen,
    ),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    seen.map((query) => ({ pluginName: query.pluginName, source: query.source.kind })),
    [{ pluginName: "bar", source: "url" }],
    "the root is queried through the tag probe like a constrained member",
  );
  assert.deepStrictEqual(
    materialized.map((options) => [
      options.plugin,
      options.sourcePinOverride,
      options.pinVersionOverride,
    ]),
    [["bar", PINNED_OID, "1.4.0"]],
    "the root installs the selected commit and records the tag's own version",
  );
});

test("D-09-05: a root range on a path-source root reaches the marketplace tag probe", async (t) => {
  // arrange: `bar` is the ROOT, path-sourced and declaring nothing.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-path-pin-");
  const state = await seedMarketplace(environment.cwd, ["bar"]);
  const locations = locationsFor("project", environment.cwd);
  const seen: MarketplaceTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `bar@${MARKETPLACE}`,
    rootRanges: ["^2.0.0"],
    lookup: catalog({ [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    marketplaceTagProbe: marketplaceTagProbeAnswering({ kind: "no-matching-tag" }, seen),
  });

  // assert: TAGS-02 -- no satisfying tag, so the root falls back to the
  // marketplace's current copy rather than failing.
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    seen.map((query) => query.pluginName),
    ["bar"],
    "the marketplace tag probe is queried once for the root",
  );
  // D-SG-09: the probe gets the marketplace record's source, which decides
  // where the tags are read.
  assert.deepStrictEqual(
    seen.map((query) => query.marketplaceSource),
    [state.marketplaces[MARKETPLACE]?.source],
  );
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`)?.fellBackToCurrentCopy,
    true,
  );
});

test("D-09-05: a wildcard root range makes no query", async (t) => {
  // arrange: `bar` is the ROOT, git-sourced. Both probe kinds are wired so
  // either one firing would fail this case.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-wildcard-");
  const state = await seedMarketplace(environment.cwd, ["bar"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const seen: DependencyTagProbeOptions[] = [];
  const seenPath: MarketplaceTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `bar@${MARKETPLACE}`,
    rootRanges: ["*"],
    lookup: catalog({ [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
    marketplaceTagProbe: marketplaceTagProbeAnswering({ kind: "no-matching-tag" }, seenPath),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(seen, [], "no git tag query");
  assert.deepStrictEqual(seenPath, [], "no marketplace tag query");
});

test("D-09-05 / T-06-10: contradictory root ranges fail the cascade as a range conflict before anything materializes", async (t) => {
  // arrange: `bar` is the ROOT; the caller's own accumulated ranges conflict.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-conflict-");
  const state = await seedMarketplace(environment.cwd, ["bar"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `bar@${MARKETPLACE}`,
    rootRanges: [">=2.0.0", "<1.0.0"],
    lookup: catalog({ [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "range-conflict",
      why: "contradictory-declarations",
      key: `bar@${MARKETPLACE}`,
      range: ">=2.0.0, <1.0.0",
      detail: "no version satisfies all 2 declared ranges",
      unmaterialized: [],
    },
  });
  assert.deepStrictEqual(seen, [], "the fold fails before any query is made");
  assert.deepStrictEqual(
    await twoScopeFootprint(environment.cwd, state),
    before,
    "the verdict precedes the phase array, so there is nothing to roll back",
  );
});

/** Creates lightweight tags at the fixture marketplace's own current HEAD. */
async function tagMarketplaceRoot(state: ExtensionState, ...tagNames: string[]): Promise<string> {
  const marketplaceRoot = state.marketplaces[MARKETPLACE]?.marketplaceRoot;
  assert.ok(marketplaceRoot !== undefined, "the fixture records the marketplace it seeds");
  const checkout = gitTestCheckout(marketplaceRoot);
  const oid = await checkout.run("rev-parse", "HEAD");
  for (const tagName of tagNames) {
    await checkout.run("tag", tagName, oid);
  }

  return oid;
}

/** A local marketplace-tag probe that records every query it was handed and answers the same way. */
function marketplaceTagProbeAnswering(
  answer: MarketplaceTagProbeResult,
  seen: MarketplaceTagProbeOptions[],
): CascadeMarketplaceTagProbe {
  return (options) => {
    seen.push(options);
    return Promise.resolve(answer);
  };
}

test("TAGS-01 a constrained path-source member pins the highest satisfying marketplace tag", async (t) => {
  // arrange: the REAL local probe, wired through the whole cascade with no
  // injected stand-in -- this is the tracer slice end to end.
  const environment = await createHermeticEnvironment(t, "install-cascade-path-pin-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const oid = await tagMarketplaceRoot(state, "bar--v1.0.0", "bar--v2.1.0", "bar--v3.0.0");
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    materialized.map((options) => [
      options.plugin,
      options.sourcePinOverride,
      options.pinVersionOverride,
    ]),
    [
      ["bar", oid, "2.1.0"],
      ["foo", undefined, undefined],
    ],
    "the path-source member installs at the highest satisfying marketplace tag and records its own semver",
  );
});

test("WR-02: two path-source members constrained against the SAME marketplace clone list its tags once", async (t) => {
  // arrange: `bar` and `baz` are both path-source members of the SAME
  // marketplace clone, each satisfied by a tag on the marketplace's one
  // commit -- the shape `CascadeMarketplaceTagMemo` exists to dedupe.
  const environment = await createHermeticEnvironment(t, "install-cascade-path-memo-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"]);
  await tagMarketplaceRoot(state, "bar--v1.0.0", "baz--v1.0.0");
  const locations = locationsFor("project", environment.cwd);

  // A marketplaceTagProbe that delegates to the REAL probe but counts the
  // underlying `listLocalTags` calls -- the only observable proof that the
  // memo `runInstallCascade` allocates (and threads via `options.tagMemo`
  // below) is actually reaching the probe's own memo parameter.
  const listLocalTagsCalls: { dir: string }[] = [];
  const countingSeam: MarketplaceTagListingSeam = {
    listRemoteTags: () => {
      throw new Error("not expected on a directory marketplace");
    },
    listLocalTags: (opts) => {
      listLocalTagsCalls.push(opts);
      return listLocalTags(opts);
    },
  };
  const countingMarketplaceTagProbe = (options: MarketplaceTagProbeOptions) =>
    probeMarketplaceTags({ ...options, seam: countingSeam });

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [
        { name: "bar", version: "^1.0.0" },
        { name: "baz", version: "^1.0.0" },
      ],
      [`bar@${MARKETPLACE}`]: [],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    marketplaceTagProbe: countingMarketplaceTagProbe,
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.strictEqual(
    listLocalTagsCalls.length,
    1,
    "both members share ONE run's marketplaceTagMemo, so the clone's tags are listed once",
  );
});

test("TAGS-02 / D-07-03 a path-source member with no satisfying tag resolves anyway, with no pin", async (t) => {
  // arrange: the marketplace's only tag is `bar--v1.0.0`, which does not
  // satisfy `^9.0.0`.
  const environment = await createHermeticEnvironment(t, "install-cascade-path-fallback-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  await tagMarketplaceRoot(state, "bar--v1.0.0");
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^9.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, []),
  });

  // assert: installed, both members, the fallback member carries no pin.
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.map((member) => [member.key, member.fellBackToCurrentCopy]),
    [
      [`bar@${MARKETPLACE}`, true],
      [`foo@${MARKETPLACE}`, false],
    ],
  );
  assert.deepStrictEqual(
    materialized.map((options) => [
      options.plugin,
      options.sourcePinOverride,
      options.pinVersionOverride,
    ]),
    [
      ["bar", undefined, undefined],
      ["foo", undefined, undefined],
    ],
  );
});

test("TAGS-02 / D-07-07 a path-source member whose local listing THROWS resolves anyway, identically", async (t) => {
  // arrange: the SAME shape as the no-matching-tag case, but the probe's own
  // listing failed rather than coming back empty of a satisfying candidate.
  // D-07-07: one fallback arm covers both -- an unreadable listing and an
  // empty one are the same user-visible fact.
  const environment = await createHermeticEnvironment(t, "install-cascade-path-throw-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];
  const cause = new Error("cannot read refs/tags");

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, []),
    marketplaceTagProbe: () => Promise.resolve({ kind: "tag-listing-failed", cause }),
  });

  // assert: identical to the no-matching-tag case -- no pin, no failure, no
  // transport classification riding a success row.
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.map((member) => [member.key, member.fellBackToCurrentCopy]),
    [
      [`bar@${MARKETPLACE}`, true],
      [`foo@${MARKETPLACE}`, false],
    ],
  );
  assert.deepStrictEqual(
    materialized.map((options) => options.sourcePinOverride),
    [undefined, undefined],
  );
});

test("TAGS-02 / D-07-07 a path-source member whose marketplace root is not a git repository resolves anyway", async (t) => {
  // arrange: a real, UNMOCKED probe against a marketplace root with no `.git`
  // at all -- `listLocalTags` throws, `probeMarketplaceTags` catches it into
  // `tag-listing-failed`, and the SAME fallback arm applies with no injected
  // seam of any kind.
  const environment = await createHermeticEnvironment(t, "install-cascade-path-no-repo-");
  const marketplaceRoot = path.join(environment.cwd, "not-a-repo");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  for (const plugin of ["bar", "foo"]) {
    await mkdir(path.join(marketplaceRoot, "plugins", plugin, ".claude-plugin"), {
      recursive: true,
    });
    await writeFile(
      path.join(marketplaceRoot, "plugins", plugin, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: plugin, version: "0.0.1" }),
    );
  }

  await mkdir(path.dirname(manifestPath), { recursive: true });
  const manifestText = JSON.stringify({
    name: MARKETPLACE,
    owner: { name: "fixtures" },
    plugins: [
      { name: "bar", source: "./plugins/bar" },
      { name: "foo", source: "./plugins/foo" },
    ],
  });
  await writeFile(manifestPath, manifestText);
  const locations = locationsFor("project", environment.cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [MARKETPLACE]: {
        name: MARKETPLACE,
        scope: "project",
        source: pathSource(`./${MARKETPLACE}`),
        addedFromCwd: environment.cwd,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: manifestText,
        plugins: {},
      },
    },
  });
  const state = await loadState(locations.extensionRoot);
  const materialized: InstallLedgerOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, []),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.map((member) => [member.key, member.fellBackToCurrentCopy]),
    [
      [`bar@${MARKETPLACE}`, true],
      [`foo@${MARKETPLACE}`, false],
    ],
  );
  assert.deepStrictEqual(
    materialized.map((options) => options.sourcePinOverride),
    [undefined, undefined],
  );
});

test("TAGS-02 a path-source member WITH a satisfying tag is unaffected: no fallback, pin present", async (t) => {
  // arrange: a path-source member's own constraint resolution, which the
  // git-backed arm below must not be able to change.
  const environment = await createHermeticEnvironment(t, "install-cascade-path-pinned-still-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const oid = await tagMarketplaceRoot(state, "bar--v1.0.0");
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, []),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.map((member) => [member.key, member.fellBackToCurrentCopy]),
    [
      [`bar@${MARKETPLACE}`, false],
      [`foo@${MARKETPLACE}`, false],
    ],
  );
  assert.deepStrictEqual(
    materialized.map((options) => [
      options.plugin,
      options.sourcePinOverride,
      options.pinVersionOverride,
    ]),
    [
      ["bar", oid, "1.0.0"],
      ["foo", undefined, undefined],
    ],
  );
});

test("RESV-03 a path-source dependency declared with no version makes no local tag listing", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-path-wildcard-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  await tagMarketplaceRoot(state, "bar--v1.0.0");
  const locations = locationsFor("project", environment.cwd);
  const seen: MarketplaceTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    marketplaceTagProbe: marketplaceTagProbeAnswering({ kind: "no-matching-tag" }, seen),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    seen,
    [],
    "an unconstrained path-source member makes no local tag listing",
  );
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`)?.fellBackToCurrentCopy,
    false,
    "an unconstrained member never falls back -- there was no constraint to fail",
  );
});

test("TAGS-02 a cascade run's member outcomes carry fellBackToCurrentCopy per member", async (t) => {
  // arrange: `bar` falls back (no satisfying tag); `foo`, the requesting
  // plugin, does not.
  const environment = await createHermeticEnvironment(t, "install-cascade-outcome-flag-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  await tagMarketplaceRoot(state, "bar--v1.0.0");
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^9.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.map((member) => [member.key, member.fellBackToCurrentCopy]),
    [
      [`bar@${MARKETPLACE}`, true],
      [`foo@${MARKETPLACE}`, false],
    ],
  );
});

for (const { label, source } of [
  { label: "an npm source", source: { source: "npm", package: "bar" } },
  { label: "a text source with no leading ./", source: "acme/bar" },
]) {
  test(`RESV-03 a constrained dependency whose marketplace entry has ${label} makes no tag query and reports no matching tag`, async (t) => {
    // arrange: neither git-backed nor path -- the fallthrough absent arm of
    // resolveMemberTagSource.
    const environment = await createHermeticEnvironment(t, "install-cascade-untagged-source-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
    await overwriteManifestPluginSource(environment.cwd, "bar", source);
    const locations = locationsFor("project", environment.cwd);
    const seen: DependencyTagProbeOptions[] = [];

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({
        [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
        [`bar@${MARKETPLACE}`]: [],
      }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
    });

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "constraint-failed",
      failure: {
        kind: "no-matching-tag",
        key: `bar@${MARKETPLACE}`,
        range: "^1.0.0",
        unmaterialized: [],
      },
    });
    assert.deepStrictEqual(seen, []);
  });
}

test("TAGS-02 a path-source member's local tag-listing failure resolves anyway, not a cascade failure", async (t) => {
  // arrange: a local tag-listing read failure takes the SAME fallback arm the
  // no-matching-tag case does, and is never a cascade failure (D-07-07).
  const environment = await createHermeticEnvironment(t, "install-cascade-path-listing-failed-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);
  const cause = new Error("cannot read tags");

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    marketplaceTagProbe: () => Promise.resolve({ kind: "tag-listing-failed", cause }),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`)?.fellBackToCurrentCopy,
    true,
  );
});

test("RESV-03 one listing serves two members whose sources share a repository", async (t) => {
  // arrange: the REAL probe behind a counting listing seam, so the memo the
  // cascade threads is the thing under test rather than a stand-in for it.
  const environment = await createHermeticEnvironment(t, "install-cascade-memo-");
  const state = await seedMarketplace(environment.cwd, ["alpha", "beta", "foo"], {
    gitSourced: ["alpha", "beta"],
  });
  const locations = locationsFor("project", environment.cwd);
  const queried: string[] = [];
  const seam = advertising(
    [
      { name: "alpha--v1.1.0", oid: `${PINNED_OID.slice(0, 39)}a` },
      { name: "beta--v1.2.0", oid: `${PINNED_OID.slice(0, 39)}b` },
    ],
    queried,
  );

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [
        { name: "alpha", version: "^1.0.0" },
        { name: "beta", version: "^1.0.0" },
      ],
      [`alpha@${MARKETPLACE}`]: [],
      [`beta@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    tagProbe: (options) => probeDependencyTags({ ...options, seam }),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    queried,
    [GIT_SOURCE_URL],
    "the second member is served from the run's own memo, not from a second listing",
  );
});

test("RESV-03 a no-matching-tag answer fails the cascade with the constraint named", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-no-tag-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^3.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, []),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "no-matching-tag",
      key: `bar@${MARKETPLACE}`,
      range: "^3.0.0",
      unmaterialized: [],
    },
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("RESV-03 a listing failure surfaces as its own arm carrying the transport classification", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-listing-fail-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const cause = new Error("getaddrinfo ENOTFOUND example.com");

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    tagProbe: tagProbeAnswering(
      { kind: "tag-listing-failed", cause, classification: "network unreachable" },
      [],
    ),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "tag-listing-failed",
      key: `bar@${MARKETPLACE}`,
      range: "^1.0.0",
      classification: "network unreachable",
      unmaterialized: [],
    },
  });
});

// TAGS-02: this loop covers the "absent" tag-source arm only. A path source's
// no-matching-tag arm falls back to the marketplace's current copy and has its
// own case below.
for (const { label, pluginNames, gitSourced, knownMarketplaces, dependencyMarketplace } of [
  {
    label: "a source the snapshot records no marketplace for",
    pluginNames: ["foo"],
    gitSourced: [],
    knownMarketplaces: [MARKETPLACE, "ghost"],
    dependencyMarketplace: "ghost",
  },
  {
    label: "a plugin its own marketplace manifest does not declare",
    pluginNames: ["foo"],
    gitSourced: [],
    knownMarketplaces: [MARKETPLACE],
    dependencyMarketplace: MARKETPLACE,
  },
]) {
  test(`RESV-03 a constrained dependency resolving to ${label} reports no matching tag`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-no-source-");
    const state = await seedMarketplace(environment.cwd, pluginNames, { gitSourced });
    const locations = locationsFor("project", environment.cwd);
    const seen: DependencyTagProbeOptions[] = [];
    const dependencyKey = `bar@${dependencyMarketplace}`;

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({
        [`foo@${MARKETPLACE}`]: [
          { name: "bar", marketplace: dependencyMarketplace, version: "^1.0.0" },
        ],
        [dependencyKey]: [],
      }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set(
        dependencyMarketplace === MARKETPLACE ? [] : [dependencyMarketplace],
      ),
      installedKeys: new Set(),
      knownMarketplaces: new Set(knownMarketplaces),
      tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
    });

    // assert: D-03-09 -- one no-match answer, with no branch on how the source
    // parsed and no fallthrough to a repository head.
    assert.deepStrictEqual(cascade, {
      kind: "constraint-failed",
      failure: {
        kind: "no-matching-tag",
        key: dependencyKey,
        range: "^1.0.0",
        unmaterialized: [],
      },
    });
    assert.deepStrictEqual(
      seen,
      [],
      "the network tag probe is never reached: the source is absent, or (TAGS-01) a path source routes through the local marketplace-clone probe instead",
    );
  });
}

test("TAGS-02 a path source whose marketplace clone carries no matching release tag installs anyway", async (t) => {
  // arrange: TAGS-01's precedent test --
  // `bar` is path-sourced and its own marketplace clone carries no tag at
  // all, so TAGS-02's fallback applies rather than D-03-09's no-fallthrough
  // rule, which stays reserved for the git-backed and absent-source arms.
  const environment = await createHermeticEnvironment(t, "install-cascade-path-own-no-tag-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" &&
      cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`)?.fellBackToCurrentCopy,
    true,
  );
  assert.deepStrictEqual(
    seen,
    [],
    "the network tag probe is never reached: a path source routes through the local marketplace-clone probe instead",
  );
});

/**
 * Seed `bar` and `baz` as preinstalled, `enabled` records, then disable `bar`
 * and set its provenance to `"dependency"` -- the shape a cascade-installed
 * member actually carries, so a test against this fixture can tell a
 * provenance flip from a provenance that was never touched.
 */
async function seedOneDisabledDependency(
  cwd: string,
): Promise<{ readonly state: ExtensionState; readonly disabledUpdatedAt: string }> {
  const state = await seedMarketplace(cwd, ["bar", "baz", "foo"], { preinstalled: ["bar", "baz"] });
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the fixture pre-installs the dependency");
  bar.enabled = false;
  bar.provenance = "dependency";
  return { state, disabledUpdatedAt: bar.updatedAt };
}

test("EDEP-03 a disabled already-installed dependency's record ends enabled, materialized under the new marker", async (t) => {
  // arrange: `bar` is disabled and pre-installed; `helper`'s own install
  // (`foo`) declares it. The real ledger runs, so a stub could not fake the
  // re-materialization this test proves happened.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, true);
  const bar =
    cascade.kind === "installed" &&
    cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`);
  assert.ok(bar, "the re-enabled dependency appears in the materialized member list");
  assert.strictEqual(bar.reEnabledFromRecord, true);
  assert.strictEqual(bar.version, "0.0.1");
  assert.strictEqual(bar.declaresAgents, false);
  assert.strictEqual(bar.declaresMcp, false);
  assert.strictEqual(bar.fellBackToCurrentCopy, false);
});

test("D-09-04: a disabled record is a wall when the caller says so", async (t) => {
  // arrange: `bar` is disabled and pre-installed; `foo` declares it. `bar`
  // itself declares `baz`, which the catalog would answer if the walk ever
  // reached it.
  const environment = await createHermeticEnvironment(t, "install-cascade-wall-");
  const { state, disabledUpdatedAt } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const queried: string[] = [];
  const baseLookup = catalog({
    [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
    [`bar@${MARKETPLACE}`]: [{ name: "baz" }],
  });

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: (subject) => {
      queried.push(subject.key);
      return baseLookup(subject);
    },
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    treatDisabledAsWall: true,
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, false);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.updatedAt, disabledUpdatedAt);
  assert.deepStrictEqual(
    cascade.kind === "installed" && cascade.members.map((member) => member.key),
    [`foo@${MARKETPLACE}`],
  );
  assert.deepStrictEqual(cascade.kind === "installed" && cascade.alreadyInstalled, [
    { key: `bar@${MARKETPLACE}`, version: "0.0.1" },
  ]);
  assert.ok(
    !queried.includes(`bar@${MARKETPLACE}`),
    "bar's own declarations are never read -- the wall stops the walk at its key",
  );
});

test("D-09-04 / RESV-05: a walled disabled record still answers to the root's constraint", async (t) => {
  // arrange: `foo` declares `bar` at `^2.0.0`; `bar` is disabled and recorded
  // at `0.0.1`.
  const environment = await createHermeticEnvironment(t, "install-cascade-wall-constraint-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    treatDisabledAsWall: true,
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "range-conflict",
      why: "installed-unsatisfied",
      key: `bar@${MARKETPLACE}`,
      range: "^2.0.0",
      recordedVersion: "0.0.1",
      unmaterialized: [],
    },
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("CR-04: a depth-2 disabled dependency chain re-enables transitively", async (t) => {
  // arrange: `foo` declares `bar`; `bar` declares `baz`. Both `bar` and
  // `baz` are recorded and disabled.
  const environment = await createHermeticEnvironment(t, "install-cascade-cr04-transitive-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"], {
    preinstalled: ["bar", "baz"],
  });
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  const baz = state.marketplaces[MARKETPLACE]?.plugins.baz;
  assert.ok(bar !== undefined && baz !== undefined, "the fixture pre-installs both dependencies");
  bar.enabled = false;
  bar.provenance = "dependency";
  baz.enabled = false;
  baz.provenance = "dependency";
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
      [`bar@${MARKETPLACE}`]: [{ name: "baz" }],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: both records end enabled, and both appear in the materialized
  // member list re-enabled through their own record.
  assert.strictEqual(cascade.kind, "installed");
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, true);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.baz?.enabled, true);
  const barMember =
    cascade.kind === "installed" &&
    cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`);
  const bazMember =
    cascade.kind === "installed" &&
    cascade.members.find((member) => member.key === `baz@${MARKETPLACE}`);
  assert.ok(barMember, "bar appears in the materialized member list");
  assert.ok(bazMember, "baz appears in the materialized member list");
  assert.strictEqual(barMember.reEnabledFromRecord, true);
  assert.strictEqual(bazMember.reEnabledFromRecord, true);
});

test("CR-04: a cycle among disabled dependencies fails the cascade closed", async (t) => {
  // arrange: `foo` declares `bar`; `bar` declares `baz`; `baz` declares
  // `bar` back -- a cycle entirely among recorded, disabled members.
  const environment = await createHermeticEnvironment(t, "install-cascade-cr04-cycle-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"], {
    preinstalled: ["bar", "baz"],
  });
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  const baz = state.marketplaces[MARKETPLACE]?.plugins.baz;
  assert.ok(bar !== undefined && baz !== undefined, "the fixture pre-installs both dependencies");
  bar.enabled = false;
  bar.provenance = "dependency";
  baz.enabled = false;
  baz.provenance = "dependency";
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
      [`bar@${MARKETPLACE}`]: [{ name: "baz" }],
      [`baz@${MARKETPLACE}`]: [{ name: "bar" }],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: the cascade fails closed, naming the cycle; neither record is
  // re-enabled.
  assert.strictEqual(cascade.kind, "closure-failed");
  assert.ok(cascade.kind === "closure-failed" && cascade.failure.reason === "cycle");
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, false);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.baz?.enabled, false);
});

test("CR-07: a disabled dependency absent from its own manifest fails closed naming its real dependent", async (t) => {
  // arrange: "foo" declares "bar" and "qux"; "bar" declares "baz". All three
  // are recorded and disabled, and "qux" has no catalog entry at all -- the
  // marketplace-update state ATTR-08 names.
  const environment = await createHermeticEnvironment(t, "install-cascade-cr07-not-found-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"], {
    preinstalled: ["bar", "baz", "qux"],
  });
  const marketplace = state.marketplaces[MARKETPLACE];
  assert.ok(marketplace !== undefined, "the fixture pre-installs the marketplace record");
  for (const name of ["bar", "baz", "qux"]) {
    const record = marketplace.plugins[name];
    assert.ok(record !== undefined, `the fixture pre-installs ${name}`);
    record.enabled = false;
    record.provenance = "dependency";
  }

  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }, { name: "qux" }],
      [`bar@${MARKETPLACE}`]: [{ name: "baz" }],
      [`baz@${MARKETPLACE}`]: [],
      // "qux@marketplace" carries no entry at all: the catalog answers
      // "absent" for it.
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`, `qux@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: the cascade fails closed against "foo", the dependent that
  // declared "qux", and nothing is re-enabled.
  assert.strictEqual(cascade.kind, "closure-failed");
  assert.ok(cascade.kind === "closure-failed");
  assert.deepStrictEqual(cascade.failure, {
    ok: false,
    reason: "not-found",
    key: `qux@${MARKETPLACE}`,
    requiredBy: `foo@${MARKETPLACE}`,
    unmaterialized: [`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`],
  });
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, false);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.baz?.enabled, false);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.qux?.enabled, false);
});

test("WR-11(a): the walk stops at a live (enabled, installed) dependency below a disabled one", async (t) => {
  // arrange: "foo" declares "bar" (disabled); "bar" declares "baz", which is
  // recorded and ENABLED; "baz" declares "qux", which has no catalog entry
  // at all. RESV-05 precedes D-03-08: the walk stops at the live "baz" and
  // never reads what it declares.
  const environment = await createHermeticEnvironment(t, "install-cascade-wr11a-stop-at-live-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"], {
    preinstalled: ["bar", "baz"],
  });
  const marketplace = state.marketplaces[MARKETPLACE];
  assert.ok(marketplace !== undefined, "the fixture pre-installs the marketplace record");
  const bar = marketplace.plugins.bar;
  assert.ok(bar !== undefined, "the fixture pre-installs bar");
  bar.enabled = false;
  bar.provenance = "dependency";
  // "baz" stays enabled -- the live dependency the walk must stop at.
  const locations = locationsFor("project", environment.cwd);
  const queried: string[] = [];
  const baseLookup = catalog({
    [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
    [`bar@${MARKETPLACE}`]: [{ name: "baz" }],
    [`baz@${MARKETPLACE}`]: [{ name: "qux" }],
    // "qux@marketplace" carries no entry at all.
  });

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: (subject) => {
      queried.push(subject.key);
      return baseLookup(subject);
    },
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: the install succeeds; "bar" re-enables and "baz" is left
  // exactly as it was -- neither materialized nor reported as re-enabled --
  // and "qux" is never even queried.
  assert.strictEqual(cascade.kind, "installed");
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, true);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.baz?.enabled, true);
  const barMember =
    cascade.kind === "installed" &&
    cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`);
  assert.ok(barMember, "bar appears in the materialized member list");
  assert.strictEqual(barMember.reEnabledFromRecord, true);
  const bazMember =
    cascade.kind === "installed" &&
    cascade.members.find((member) => member.key === `baz@${MARKETPLACE}`);
  assert.strictEqual(bazMember, undefined, "baz is left alone, never re-enabled");
  assert.ok(!queried.includes(`qux@${MARKETPLACE}`), "qux is never reached past the live baz");
});

test("WR-11(b): a never-installed dependency reached through a re-enabled member installs like any other cascade member", async (t) => {
  // arrange: "foo" declares "bar" (recorded, disabled); "bar" declares
  // "qux", which the snapshot has never installed.
  const environment = await createHermeticEnvironment(t, "install-cascade-wr11b-never-installed-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo", "qux"], {
    preinstalled: ["bar"],
  });
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the fixture pre-installs bar");
  bar.enabled = false;
  bar.provenance = "dependency";
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
      [`bar@${MARKETPLACE}`]: [{ name: "qux" }],
      [`qux@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: both "bar" (re-enabled through its record) and "qux" (a fresh
  // install) appear in the materialized member list with their normal rows,
  // and "qux" installs BEFORE "bar" -- it must be live before the
  // dependency that needs it re-enables.
  assert.strictEqual(cascade.kind, "installed");
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, true);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.qux?.enabled, true);
  const keys = cascade.kind === "installed" ? cascade.members.map((member) => member.key) : [];
  assert.deepStrictEqual(keys, [`qux@${MARKETPLACE}`, `bar@${MARKETPLACE}`, `foo@${MARKETPLACE}`]);
  const quxMember =
    cascade.kind === "installed" &&
    cascade.members.find((member) => member.key === `qux@${MARKETPLACE}`);
  assert.ok(quxMember, "qux appears in the materialized member list");
  assert.strictEqual(quxMember.reEnabledFromRecord, false);
  assert.strictEqual(quxMember.requiredBy, `bar@${MARKETPLACE}`);
  const barMember =
    cascade.kind === "installed" &&
    cascade.members.find((member) => member.key === `bar@${MARKETPLACE}`);
  assert.ok(barMember, "bar appears in the materialized member list");
  assert.strictEqual(barMember.reEnabledFromRecord, true);
});

/**
 * Disable each named record in place, with the `"dependency"` provenance a
 * cascade-installed member carries.
 */
function disableRecordedDependencies(state: ExtensionState, names: readonly string[]): void {
  const marketplace = state.marketplaces[MARKETPLACE];
  assert.ok(marketplace !== undefined, "the fixture records the marketplace");
  for (const name of names) {
    const record = marketplace.plugins[name];
    assert.ok(record !== undefined, `the fixture pre-installs ${name}`);
    record.enabled = false;
    record.provenance = "dependency";
  }
}

/** Each member outcome's key, how it materialized, and the dependent that reached it. */
function memberOrigins(
  members: readonly CascadeMemberOutcome[],
): readonly Pick<CascadeMemberOutcome, "key" | "reEnabledFromRecord" | "requiredBy">[] {
  return members.map(({ key, reEnabledFromRecord, requiredBy }) => ({
    key,
    reEnabledFromRecord,
    requiredBy,
  }));
}

test("CR-08: a never-installed dependency below a disabled one installs exactly once, before the member that needs it", async (t) => {
  // arrange: "foo" declares "bar"; "bar" declares "baz" and "qux". "bar" and
  // "baz" are recorded and disabled; "qux" is never installed.
  const environment = await createHermeticEnvironment(t, "install-cascade-cr08-once-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo", "qux"], {
    preinstalled: ["bar", "baz"],
  });
  disableRecordedDependencies(state, ["bar", "baz"]);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
      [`bar@${MARKETPLACE}`]: [{ name: "baz" }, { name: "qux" }],
      [`baz@${MARKETPLACE}`]: [],
      [`qux@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: one outcome per member, in post order, each naming the dependent
  // that reached it.
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.kind === "installed" && memberOrigins(cascade.members), [
    { key: `baz@${MARKETPLACE}`, reEnabledFromRecord: true, requiredBy: `bar@${MARKETPLACE}` },
    { key: `qux@${MARKETPLACE}`, reEnabledFromRecord: false, requiredBy: `bar@${MARKETPLACE}` },
    { key: `bar@${MARKETPLACE}`, reEnabledFromRecord: true, requiredBy: `foo@${MARKETPLACE}` },
    { key: `foo@${MARKETPLACE}`, reEnabledFromRecord: false, requiredBy: undefined },
  ]);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.qux?.enabled, true);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, true);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.baz?.enabled, true);
});

test("D-P3-13 / D-MB-06: a disabled dependency with an sse server re-enables under Pi's built-in MCP without --partial", async (t) => {
  // arrange: "foo" declares "bar"; "bar" is recorded, disabled, and declares
  // an sse server, which Pi's built-in MCP cannot run.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-sse-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["bar"] });
  disableRecordedDependencies(state, ["bar"]);
  await writeFile(
    path.join(environment.cwd, MARKETPLACE, "plugins", "bar", ".mcp.json"),
    JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
  );
  const locations = locationsFor("project", environment.cwd);
  const builtinOptionsFor = ledgerOptionsFor(environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: (member) => ({
      ...builtinOptionsFor(member),
      run: runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation: "builtin",
        workflowEngineLoaded: false,
      }),
      consentView: "builtin",
    }),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.kind === "installed" && memberOrigins(cascade.members), [
    { key: `bar@${MARKETPLACE}`, reEnabledFromRecord: true, requiredBy: `foo@${MARKETPLACE}` },
    { key: `foo@${MARKETPLACE}`, reEnabledFromRecord: false, requiredBy: undefined },
  ]);
  assert.deepStrictEqual(
    {
      enabled: state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled,
      installable: state.marketplaces[MARKETPLACE]?.plugins.bar?.compatibility.installable,
    },
    { enabled: true, installable: true },
  );
});

test("CR-08: a never-installed dependency reached from the root and from a disabled dependency installs once", async (t) => {
  // arrange: "foo" declares "bar" and "qux"; "bar" declares "baz" and "qux".
  // "bar" and "baz" are recorded and disabled; "qux" is never installed.
  const environment = await createHermeticEnvironment(t, "install-cascade-cr08-diamond-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo", "qux"], {
    preinstalled: ["bar", "baz"],
  });
  disableRecordedDependencies(state, ["bar", "baz"]);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }, { name: "qux" }],
      [`bar@${MARKETPLACE}`]: [{ name: "baz" }, { name: "qux" }],
      [`baz@${MARKETPLACE}`]: [],
      [`qux@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.kind === "installed" && memberOrigins(cascade.members), [
    { key: `baz@${MARKETPLACE}`, reEnabledFromRecord: true, requiredBy: `bar@${MARKETPLACE}` },
    { key: `qux@${MARKETPLACE}`, reEnabledFromRecord: false, requiredBy: `bar@${MARKETPLACE}` },
    { key: `bar@${MARKETPLACE}`, reEnabledFromRecord: true, requiredBy: `foo@${MARKETPLACE}` },
    { key: `foo@${MARKETPLACE}`, reEnabledFromRecord: false, requiredBy: undefined },
  ]);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.qux?.enabled, true);
});

test("RESV-05 / EDEP-03 a disabled dependency's recorded version answers to a constraint another disabled dependency declares", async (t) => {
  // arrange: "foo" declares "bar"; "bar" declares "baz" at `^1.0.0`. Both
  // are recorded and disabled, and "baz" is recorded at `0.0.1`.
  const environment = await createHermeticEnvironment(t, "install-cascade-transitive-conflict-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"], {
    preinstalled: ["bar", "baz"],
  });
  disableRecordedDependencies(state, ["bar", "baz"]);
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
      [`bar@${MARKETPLACE}`]: [{ name: "baz", version: "^1.0.0" }],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "range-conflict",
      why: "installed-unsatisfied",
      key: `baz@${MARKETPLACE}`,
      range: "^1.0.0",
      recordedVersion: "0.0.1",
      unmaterialized: [`bar@${MARKETPLACE}`],
    },
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("RESV-03 / EDEP-03 contradictory ranges two disabled dependencies declare on one never-installed member fail as a conflict", async (t) => {
  // arrange: "foo" declares "bar" and "baz", both recorded and disabled;
  // "bar" declares "qux" at `^1.0.0` and "baz" declares it at `^2.0.0`.
  // "qux" is never installed.
  const environment = await createHermeticEnvironment(t, "install-cascade-disabled-diamond-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo", "qux"], {
    preinstalled: ["bar", "baz"],
  });
  disableRecordedDependencies(state, ["bar", "baz"]);
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }, { name: "baz" }],
      [`bar@${MARKETPLACE}`]: [{ name: "qux", version: "^1.0.0" }],
      [`baz@${MARKETPLACE}`]: [{ name: "qux", version: "^2.0.0" }],
      [`qux@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "range-conflict",
      why: "contradictory-declarations",
      key: `qux@${MARKETPLACE}`,
      range: "^1.0.0, ^2.0.0",
      detail: "no version satisfies all 2 declared ranges",
      unmaterialized: [`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`],
    },
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("EDEP-03 a disabled dependency declaring a plugin its marketplace does not declare fails the install naming that dependency", async (t) => {
  // arrange: "foo" declares "bar" (recorded, disabled); "bar" declares
  // "qux", which has no catalog entry at all.
  const environment = await createHermeticEnvironment(t, "install-cascade-disabled-not-found-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], {
    preinstalled: ["bar"],
  });
  disableRecordedDependencies(state, ["bar"]);
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar" }],
      [`bar@${MARKETPLACE}`]: [{ name: "qux" }],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "closure-failed",
    failure: {
      ok: false,
      reason: "not-found",
      key: `qux@${MARKETPLACE}`,
      requiredBy: `bar@${MARKETPLACE}`,
      unmaterialized: [`bar@${MARKETPLACE}`],
    },
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("XMKT-02 a recorded disabled foreign dependency needs the root marketplace's permission", async (t) => {
  const environment = await createHermeticEnvironment(
    t,
    "install-cascade-disabled-foreign-policy-",
  );
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const rootRecord = state.marketplaces[MARKETPLACE];
  assert.ok(rootRecord !== undefined);
  const bar = rootRecord.plugins.bar;
  assert.ok(bar !== undefined);
  state.marketplaces.beta = { ...rootRecord, name: "beta", plugins: { bar } };
  const before = JSON.stringify(state);
  const treeBefore = await retryTree(locations.scopeRoot);
  const seen: string[] = [];
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (_state, _locations, options) => {
      seen.push(options.plugin);
      throw new Error("a policy refusal must not materialize any member");
    },
    cascadeUnstagePlugin,
  };

  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", marketplace: "beta" }],
      "bar@beta": [{ name: "new-leaf", marketplace: "gamma" }],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set(),
    installedKeys: new Set(["bar@beta"]),
    knownMarketplaces: new Set([MARKETPLACE, "beta", "gamma"]),
    seam,
  });

  assert.deepStrictEqual(cascade, {
    kind: "closure-failed",
    failure: {
      ok: false,
      reason: "cross-marketplace",
      key: "bar@beta",
      requiredBy: `foo@${MARKETPLACE}`,
      marketplace: "beta",
      rootMarketplace: MARKETPLACE,
      unmaterialized: [],
    },
  });
  assert.deepStrictEqual(seen, []);
  assert.strictEqual(JSON.stringify(state), before);
  assert.deepStrictEqual(await retryTree(locations.scopeRoot), treeBefore);
});

test("XMKT-02 a recorded enabled foreign dependency needs no permission and stays a wall", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-enabled-foreign-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const rootRecord = state.marketplaces[MARKETPLACE];
  assert.ok(rootRecord !== undefined);
  const bar = rootRecord.plugins.bar;
  assert.ok(bar !== undefined);
  bar.enabled = true;
  state.marketplaces.beta = { ...rootRecord, name: "beta", plugins: { bar } };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", marketplace: "beta" }],
      "bar@beta": [{ name: "new-leaf", marketplace: "gamma" }],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set(),
    installedKeys: new Set(["bar@beta"]),
    knownMarketplaces: new Set([MARKETPLACE, "beta", "gamma"]),
  });

  // assert
  assert.ok(cascade.kind === "installed");
  assert.deepStrictEqual(
    cascade.members.map((member) => member.key),
    [`foo@${MARKETPLACE}`],
  );
});

test("a requested plugin that is recorded and disabled is refused by its own ledger, not re-enabled as a member", async (t) => {
  // arrange: "foo", the requested plugin, is recorded and disabled; it
  // declares "bar", which is never installed.
  const environment = await createHermeticEnvironment(t, "install-cascade-disabled-root-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const foo = state.marketplaces[MARKETPLACE]?.plugins.foo;
  assert.ok(foo !== undefined, "the fixture pre-installs the requested plugin");
  foo.enabled = false;
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`foo@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: the dependency this run installed is unwound and the root's
  // record stays disabled.
  assert.strictEqual(cascade.kind, "member-failed");
  assert.strictEqual(cascade.key, `foo@${MARKETPLACE}`);
  assert.ok(cascade.error instanceof PluginShapeError);
  assert.deepStrictEqual(cascade.error.shape, {
    kind: "already-installed",
    plugin: "foo",
    marketplace: MARKETPLACE,
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("EDEP-03 a re-enabled dependency keeps its provenance at dependency", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-provenance-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar);
  bar.manifestName = "old";
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert: D-04-02 -- only a by-name install promotes; this is not one.
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.members.find((member) => member.name === "bar")?.componentNames, {
    from: "old",
    to: "bar",
  });
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.provenance, "dependency");
});

test("EDEP-03 / GV-01: a re-enabled dependency keeps the release tag version its record holds", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-tag-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the fixture records the disabled dependency");
  bar.resolvedVersion = "0.0.1";
  const locations = locationsFor("project", environment.cwd);

  // act
  await runInstallCascade({
    state,
    previewRelease: (_state, _locations, opts) => {
      assert.equal(opts.plugin, "foo");
      return Promise.resolve(environment.cwd);
    },
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  const enabled = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.deepStrictEqual([enabled?.enabled, enabled?.resolvedVersion], [true, "0.0.1"]);
});

test("EDEP-03 re-enabling a dependency writes no entry into either config file", async (t) => {
  // arrange: `install-cascade.ts` and `install-outcome.ts` expose no config-write
  // seam at all, so this proves the guarantee the way it can be observed here --
  // neither config file exists after the run.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-no-config-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.strictEqual(fs.existsSync(locations.baseConfigJsonPath), false);
  assert.strictEqual(fs.existsSync(locations.localConfigJsonPath), false);
});

test("EDEP-03 an already-enabled already-installed dependency is left untouched", async (t) => {
  // arrange: `baz` is the control -- an ENABLED record on the same
  // already-installed path, so a partition that re-enabled every already-installed
  // member regardless of state would fail here.
  const environment = await createHermeticEnvironment(t, "install-cascade-enabled-untouched-");
  const state = await seedMarketplace(environment.cwd, ["baz", "foo"], { preinstalled: ["baz"] });
  const bazBefore = state.marketplaces[MARKETPLACE]?.plugins.baz;
  assert.ok(bazBefore !== undefined, "the fixture pre-installs the dependency");
  const bazUpdatedAt = bazBefore.updatedAt;
  const locations = locationsFor("project", environment.cwd);
  const calledFor: string[] = [];
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (memberState, memberLocations, options, capture, transaction) => {
      calledFor.push(options.plugin);
      return runInstallLedger(memberState, memberLocations, options, capture, transaction);
    },
    cascadeUnstagePlugin,
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "baz" }] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.kind === "installed" && cascade.alreadyInstalled, [
    { key: `baz@${MARKETPLACE}`, version: "0.0.1" },
  ]);
  assert.deepStrictEqual(calledFor, ["foo"], "no ledger call was made for the enabled dependency");
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.baz?.updatedAt, bazUpdatedAt);
});

test("EDEP-03 a re-materialization fault unwinds the whole cascade and leaves the record disabled", async (t) => {
  // arrange: `bar`'s own re-enable ledger call throws, so `run.materialized`
  // never records it and the phase's own `undo` gate is a no-op -- the record
  // must be exactly what it was before this run.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-fault-");
  const { state, disabledUpdatedAt } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const refusal = new Error("re-enable ledger refused");
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (memberState, memberLocations, options, capture, transaction) =>
      options.plugin === "bar"
        ? Promise.reject(refusal)
        : runInstallLedger(memberState, memberLocations, options, capture, transaction),
    cascadeUnstagePlugin,
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.strictEqual(cascade.kind === "member-failed" && cascade.key, `bar@${MARKETPLACE}`);
  assert.strictEqual(
    state.marketplaces[MARKETPLACE]?.plugins.foo,
    undefined,
    "the root plugin never installed",
  );
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the dependency's own record still exists");
  assert.strictEqual(bar.enabled, false);
  assert.strictEqual(
    bar.updatedAt,
    disabledUpdatedAt,
    "the record was never touched, not re-disabled",
  );
});

test("EDEP-03 the root's own ledger fault AFTER a successful re-enable puts the dependency back to disabled", async (t) => {
  // arrange: `bar` re-enables for real, then `foo`'s (the root's) own ledger
  // throws -- the reverse walk must reach `bar`'s phase and re-disable it.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-root-fault-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const refusal = new Error("root ledger refused");
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (memberState, memberLocations, options, capture, transaction) =>
      options.plugin === "foo"
        ? Promise.reject(refusal)
        : runInstallLedger(memberState, memberLocations, options, capture, transaction),
    cascadeUnstagePlugin,
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the dependency's own record still exists");
  assert.strictEqual(
    bar.enabled,
    false,
    "the reverse walk put the re-enabled member back to disabled",
  );
  assert.strictEqual(bar.provenance, "dependency");
});

test("EDEP-03 an undo whose re-enabled member's record is gone by rollback time removes nothing and does not throw", async (t) => {
  // arrange: the fake ledger reports `bar` re-enabled and then removes its own
  // record as a side effect -- mirroring `buildMemberPhase`'s own "wrote no
  // record" undo case -- so the undo's early-return guard runs against a
  // snapshot carrying nothing to remove.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-undo-gone-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const refusal = new Error("root ledger refused");
  const unstaged: string[] = [];
  const seam: InstallCascadeLedgerSeam = {
    runInstallLedger: (memberState, _memberLocations, options) => {
      if (options.plugin !== "bar") {
        return Promise.reject(refusal);
      }

      const marketplaceRecord = memberState.marketplaces[MARKETPLACE];
      delete marketplaceRecord?.plugins.bar;
      return Promise.resolve({
        kind: "installed",
        summary: unmaterializedSummary(locations, environment.cwd, closureMember("bar")),
      });
    },
    cascadeUnstagePlugin: (plugin, marketplace, memberLocations, installed, memberCwd) => {
      unstaged.push(`${plugin}@${marketplace}`);
      return cascadeUnstagePlugin(plugin, marketplace, memberLocations, installed, memberCwd);
    },
  };

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam,
  });

  // assert
  assert.strictEqual(cascade.kind, "member-failed");
  assert.deepStrictEqual(
    unstaged,
    [],
    "nothing was unstaged for a member with no record to remove",
  );
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar, undefined);
});

const REENABLE_UNSTAGE_DENIED = new Error("unstage denied");
const REENABLE_UNSTAGE_INCOMPLETE = `Rollback of "bar@${MARKETPLACE}" did not complete.`;
for (const { label, cause, expected } of [
  {
    label: "carrying its cause",
    cause: REENABLE_UNSTAGE_DENIED,
    expected: { msg: "unstage denied", cause: REENABLE_UNSTAGE_DENIED },
  },
  {
    label: "carrying no cause",
    cause: undefined,
    expected: {
      msg: REENABLE_UNSTAGE_INCOMPLETE,
      cause: new Error(REENABLE_UNSTAGE_INCOMPLETE),
    },
  },
]) {
  test(`EDEP-03 an undo whose re-enabled member's own unstage does not finish, ${label}, surfaces a rollback partial without throwing`, async (t) => {
    // arrange: `bar` re-enables for real, `foo`'s ledger then throws, and
    // `bar`'s own unstage reports failure -- the undo must RETHROW after
    // folding what did drop (D-03-07 / T-08-10), not swallow the failure.
    const environment = await createHermeticEnvironment(t, "install-cascade-reenable-undo-fault-");
    const { state } = await seedOneDisabledDependency(environment.cwd);
    const locations = locationsFor("project", environment.cwd);
    const refusal = new Error("root ledger refused");
    const seam: InstallCascadeLedgerSeam = {
      runInstallLedger: (memberState, memberLocations, options, capture, transaction) =>
        options.plugin === "foo"
          ? Promise.reject(refusal)
          : runInstallLedger(memberState, memberLocations, options, capture, transaction),
      cascadeUnstagePlugin: (plugin, marketplace, memberLocations, installed, memberCwd) =>
        plugin === "bar"
          ? Promise.resolve({
              ok: false,
              dropped: {
                skills: [],
                commands: [],
                agents: [],
                hooks: [],
                mcpServers: [],
                workflows: [],
              },
              ...(cause !== undefined && { cause }),
            })
          : cascadeUnstagePlugin(plugin, marketplace, memberLocations, installed, memberCwd),
    };

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set([`bar@${MARKETPLACE}`]),
      knownMarketplaces: new Set([MARKETPLACE]),
      seam,
    });

    // assert
    assert.strictEqual(cascade.kind, "member-failed");
    assert.deepStrictEqual(cascade.kind === "member-failed" && cascade.rollbackPartials, [
      { phase: `bar@${MARKETPLACE}`, msg: expected.msg, cause: expected.cause },
    ]);
    const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
    assert.ok(bar !== undefined, "the record survives an unstage that did not finish");
    assert.strictEqual(
      bar.enabled,
      true,
      "still claims enabled -- the rethrow means it was never reset",
    );
  });
}

test("EDEP-03 a constraint conflict on a disabled already-installed member fails before anything materializes", async (t) => {
  // arrange: `bar`'s recorded version falls outside the constraint AND it is
  // disabled -- the constraint check still runs first and still fails the
  // whole cascade before any phase exists, exactly as the enabled case does.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-conflict-");
  const environmentCwd = environment.cwd;
  const state = await seedMarketplace(environmentCwd, ["bar", "foo"], {
    preinstalled: ["bar"],
    gitSourced: ["bar"],
    recordedVersions: { bar: "1.0.0" },
  });
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the fixture pre-installs the dependency");
  bar.enabled = false;
  const locations = locationsFor("project", environmentCwd);
  const before = await twoScopeFootprint(environmentCwd, state);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environmentCwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "range-conflict",
      why: "installed-unsatisfied",
      key: `bar@${MARKETPLACE}`,
      range: "^2.0.0",
      recordedVersion: "1.0.0",
      unmaterialized: [],
    },
  });
  assert.deepStrictEqual(await twoScopeFootprint(environmentCwd, state), before);
});

test("EDEP-03 the re-enable phase runs before the root's own phase", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-order-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const scheduled: string[] = [];
  const transaction: InstallLedgerTransaction = {
    runPhases: (phases, context) => {
      scheduled.push(...phases.map((phase) => phase.name));
      return runPhases(phases, context);
    },
  };

  // act: `recordingLedgerSeam` reports success without performing a real
  // install, so the inner six-phase ledger never runs its OWN `runPhases`
  // call through this same wrapper -- what this test observes is only the
  // cascade's own outer phase array.
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    transaction,
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(scheduled, [`bar@${MARKETPLACE}`, `foo@${MARKETPLACE}`]);
});

test("EDEP-03 a plugin that declares nothing is byte-identical to today", async (t) => {
  // arrange: no already-installed member at all, so the new partition never
  // fires.
  const environment = await createHermeticEnvironment(t, "install-cascade-reenable-no-deps-");
  const state = await seedMarketplace(environment.cwd, ["foo"]);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    cascade.kind === "installed" && cascade.members.map((member) => member.key),
    [`foo@${MARKETPLACE}`],
  );
  assert.deepStrictEqual(cascade.kind === "installed" && cascade.alreadyInstalled, []);
});

test("CMP-3 a constrained member whose marketplace the snapshot does not record resolves through the caller's lookup", async (t) => {
  // arrange: the snapshot carries the marketplace under its own name, and the
  // member names a SECOND name the snapshot does not record -- the shape a
  // project-scope install off a user-scope marketplace produces. The caller's
  // lookup is the CMP-3-aware resolution, so the pin probe must reach the
  // record through it rather than through the snapshot map.
  const environment = await createHermeticEnvironment(t, "install-cascade-cmp3-source-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const seen: DependencyTagProbeOptions[] = [];
  const record = state.marketplaces[MARKETPLACE];
  assert.ok(record !== undefined, "the fixture records the marketplace it seeds");

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", marketplace: "elsewhere", version: "^1.0.0" }],
      "bar@elsewhere": [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set(["elsewhere"]),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE, "elsewhere"]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    marketplaceRecordFor: (marketplace) =>
      Promise.resolve(marketplace === "elsewhere" ? record : state.marketplaces[marketplace]),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "bar--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
      seen,
    ),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    seen.map((query) => ({ pluginName: query.pluginName, source: query.source.kind })),
    [{ pluginName: "bar", source: "url" }],
    "the query addresses the source the resolved record's manifest names",
  );
});

test("D-03-10 a constraint declared outside this install's graph never reaches a member", async (t) => {
  // arrange: an installed plugin declares a conflicting constraint on the SAME
  // dependency name. It is not in the requested plugin's graph, so the walk
  // never reads its declaration and the accumulator never sees its range.
  const environment = await createHermeticEnvironment(t, "install-cascade-graph-scope-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo", "unrelated"], {
    preinstalled: ["unrelated"],
    gitSourced: ["bar"],
  });
  const locations = locationsFor("project", environment.cwd);
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
      [`unrelated@${MARKETPLACE}`]: [{ name: "bar", version: "^9.0.0" }],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`unrelated@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "bar--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
      seen,
    ),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    seen.map((query) => query.range),
    [">=1.0.0 <2.0.0-0"],
    "the unrelated plugin's ^9.0.0 never joined the intersection",
  );
});

test("RESV-03 the constraint step answers every member, pinning only the constrained one", async (t) => {
  // arrange: one answer per member, in closure order, observed through the
  // ledger options each member's phase receives.
  const environment = await createHermeticEnvironment(t, "resolve-constraints-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { gitSourced: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const materialized: InstallLedgerOptions[] = [];
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, materialized),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "bar--v1.4.0", oid: PINNED_OID, version: "1.4.0" },
      seen,
    ),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(
    materialized.map((options) => [
      options.plugin,
      options.sourcePinOverride,
      options.pinVersionOverride,
    ]),
    [
      ["bar", PINNED_OID, "1.4.0"],
      ["foo", undefined, undefined],
    ],
  );
  assert.deepStrictEqual(
    seen.map((query) => query.pluginName),
    ["bar"],
    "only the constrained member reaches a repository",
  );
});

for (const { label, declared, recorded } of [
  { label: "carries no constraint at all", declared: undefined, recorded: "0.0.1" },
  {
    label: "carries a constraint its recorded version satisfies",
    declared: "^1.0.0",
    recorded: "1.4.0",
  },
  {
    label:
      "carries a constraint a content-hash recorded version satisfies through the unguarded ladder",
    declared: "^123456789.0.0",
    recorded: "hash-123456789abc",
  },
]) {
  test(`RESV-05 an already-installed dependency that ${label} is left exactly as it was`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-installed-ok-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"], {
      preinstalled: ["bar"],
      gitSourced: ["bar"],
      recordedVersions: { bar: recorded },
    });
    const locations = locationsFor("project", environment.cwd);
    const before = await twoScopeFootprint(environment.cwd, state);
    const seen: DependencyTagProbeOptions[] = [];
    const scheduled: string[] = [];
    const transaction: InstallLedgerTransaction = {
      runPhases: (phases, context) => {
        scheduled.push(...phases.map((phase) => phase.name));
        return runPhases(phases, context);
      },
    };

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({
        [`foo@${MARKETPLACE}`]: [
          { name: "bar", ...(declared !== undefined && { version: declared }) },
        ],
      }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set([`bar@${MARKETPLACE}`]),
      knownMarketplaces: new Set([MARKETPLACE]),
      seam: recordingLedgerSeam(environment.cwd, locations, []),
      transaction,
      tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
    });

    // assert
    assert.strictEqual(cascade.kind, "installed");
    assert.deepStrictEqual(
      scheduled,
      [`foo@${MARKETPLACE}`],
      "the already-installed dependency never became a ledger phase",
    );
    assert.deepStrictEqual(seen, [], "what could be fetched is not the question being asked");
    assert.deepStrictEqual(
      cascade.alreadyInstalled,
      [{ key: `bar@${MARKETPLACE}`, version: recorded }],
      "RESV-06: a member that was left alone is reported, not omitted",
    );
    assert.deepStrictEqual(
      await twoScopeFootprint(environment.cwd, state),
      before,
      "it is not reinstalled, not re-pinned and not re-declared",
    );
  });
}

test("RESV-05 / GV-01: an already-installed dependency recorded at a release tag answers by the tag's semver", async (t) => {
  // arrange: the recorded version carries the tag's commit, a semver
  // prerelease that `^1.0.0` rejects; the tag's semver satisfies it.
  const environment = await createHermeticEnvironment(t, "install-cascade-installed-tag-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], {
    preinstalled: ["bar"],
    gitSourced: ["bar"],
    recordedVersions: { bar: "1.4.0-0123456789ab" },
  });
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the fixture records the installed dependency");
  bar.resolvedVersion = "1.4.0";
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
  });

  // assert: the row shows the version the record holds.
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.alreadyInstalled, [
    { key: `bar@${MARKETPLACE}`, version: "1.4.0-0123456789ab" },
  ]);
});

for (const { label, declared, recorded, expectedRange } of [
  {
    label: "a plain recorded version below the constraint",
    declared: "^2.0.0",
    recorded: "1.4.0",
    expectedRange: "^2.0.0",
  },
  {
    label: "a content-hash recorded version whose coerced digits miss the constraint",
    declared: "^1.0.0",
    recorded: "hash-123456789abc",
    expectedRange: "^1.0.0",
  },
  {
    label: "a commit recorded version that normalizes to nothing",
    declared: "^1.0.0",
    recorded: "0123456789ab",
    expectedRange: "^1.0.0",
  },
]) {
  test(`RESV-05 ${label} fails the cascade naming both the version and the constraint`, async (t) => {
    // arrange: the expected outcomes are DERIVED from the unguarded
    // valid-then-coerce ladder (D-03-04), not from a rejection of this
    // project's own fallback version forms -- there is no such rejection.
    const environment = await createHermeticEnvironment(t, "install-cascade-installed-bad-");
    const state = await seedMarketplace(environment.cwd, ["bar", "foo"], {
      preinstalled: ["bar"],
      gitSourced: ["bar"],
      recordedVersions: { bar: recorded },
    });
    const locations = locationsFor("project", environment.cwd);
    const before = await twoScopeFootprint(environment.cwd, state);
    const seen: DependencyTagProbeOptions[] = [];

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar", version: declared }] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set([`bar@${MARKETPLACE}`]),
      knownMarketplaces: new Set([MARKETPLACE]),
      tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
    });

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "constraint-failed",
      failure: {
        kind: "range-conflict",
        why: "installed-unsatisfied",
        key: `bar@${MARKETPLACE}`,
        range: expectedRange,
        recordedVersion: recorded,
        unmaterialized: [],
      },
    });
    assert.deepStrictEqual(seen, [], "an already-installed member is never queried for tags");
    assert.deepStrictEqual(
      await twoScopeFootprint(environment.cwd, state),
      before,
      "the verdict precedes the phase array, so the whole footprint is unchanged",
    );
  });
}

test("RESV-05 an already-installed dependency the snapshot records no version for is left alone", async (t) => {
  // arrange: the caller names a key as installed that its own snapshot does not
  // record, so there is nothing on disk for a constraint to conflict with.
  const environment = await createHermeticEnvironment(t, "install-cascade-installed-none-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    seam: recordingLedgerSeam(environment.cwd, locations, []),
  });

  // assert
  assert.strictEqual(cascade.kind, "installed");
  assert.deepStrictEqual(cascade.alreadyInstalled, [
    { key: `bar@${MARKETPLACE}`, version: undefined },
  ]);
});

test("RESV-05 an already-installed dependency's contradictory declarations fail before any query", async (t) => {
  // arrange: a diamond onto an already-installed member, so its accumulator
  // carries two ranges that cannot both hold.
  const environment = await createHermeticEnvironment(t, "install-cascade-installed-conflict-");
  const state = await seedMarketplace(environment.cwd, ["left", "right", "root", "shared"], {
    preinstalled: ["shared"],
  });
  const locations = locationsFor("project", environment.cwd);
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `root@${MARKETPLACE}`,
    lookup: catalog({
      [`root@${MARKETPLACE}`]: [{ name: "left" }, { name: "right" }],
      [`left@${MARKETPLACE}`]: [{ name: "shared", version: "^1.0.0" }],
      [`right@${MARKETPLACE}`]: [{ name: "shared", version: "^2.0.0" }],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`shared@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "range-conflict",
      why: "contradictory-declarations",
      key: `shared@${MARKETPLACE}`,
      range: "^1.0.0, ^2.0.0",
      detail: "no version satisfies all 2 declared ranges",
      unmaterialized: [`left@${MARKETPLACE}`, `right@${MARKETPLACE}`],
    },
  });
  assert.deepStrictEqual(seen, []);
});

test("INR-05 a conflict names each declared range apart, so a range with || keeps its meaning", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-or-range-conflict-");
  const state = await seedMarketplace(environment.cwd, ["left", "right", "root", "shared"], {
    preinstalled: ["shared"],
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascade({
    state,
    locations,
    rootKey: `root@${MARKETPLACE}`,
    lookup: catalog({
      [`root@${MARKETPLACE}`]: [{ name: "left" }, { name: "right" }],
      [`left@${MARKETPLACE}`]: [{ name: "shared", version: "^1.0.0 || ^2.0.0" }],
      [`right@${MARKETPLACE}`]: [{ name: "shared", version: "^3.0.0" }],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`shared@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "range-conflict",
      why: "contradictory-declarations",
      key: `shared@${MARKETPLACE}`,
      range: "^1.0.0 || ^2.0.0, ^3.0.0",
      detail: "no version satisfies all 2 declared ranges",
      unmaterialized: [`left@${MARKETPLACE}`, `right@${MARKETPLACE}`],
    },
  });
});

for (const { label, probed, failure } of [
  {
    label: "no matching tag",
    probed: { kind: "no-matching-tag" },
    failure: { kind: "no-matching-tag", key: `bar@${MARKETPLACE}`, range: "^1.0.0" },
  },
  {
    label: "a tag listing that failed",
    probed: {
      kind: "tag-listing-failed",
      cause: new Error("connect ECONNREFUSED"),
      classification: "network unreachable",
    },
    failure: {
      kind: "tag-listing-failed",
      key: `bar@${MARKETPLACE}`,
      range: "^1.0.0",
      classification: "network unreachable",
    },
  },
] as const) {
  test(`INR-05 / D-09-05: a root range the probe answers with ${label} names the caller's range`, async (t) => {
    // arrange: the root declares nothing, so the caller's range is its only one.
    const environment = await createHermeticEnvironment(t, "install-cascade-root-range-cause-");
    const state = await seedMarketplace(environment.cwd, ["bar"], { gitSourced: ["bar"] });
    const locations = locationsFor("project", environment.cwd);

    // act
    const cascade = await runInstallCascade({
      state,
      locations,
      rootKey: `bar@${MARKETPLACE}`,
      rootRanges: ["^1.0.0"],
      lookup: catalog({ [`bar@${MARKETPLACE}`]: [] }),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      tagProbe: tagProbeAnswering(probed, []),
    });

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "constraint-failed",
      failure: { ...failure, unmaterialized: [] },
    });
  });
}

test("UPD-DEP-D1 / RESV-05: a cascade that may plan moves answers that a plan must come first for a recorded dependency outside its range, and nothing materializes", async (t) => {
  // arrange: `foo` declares `bar` at `^2.0.0`; `bar` is recorded at `0.0.1`.
  const environment = await createHermeticEnvironment(t, "install-cascade-out-of-range-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["bar"] });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runInstallCascadeOrPlanMoves({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, { kind: "planned" });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("UPD-DEP-D1: a cascade that may plan moves: a fresh member that cannot resolve still fails the cascade before any move", async (t) => {
  // arrange: `bar` is recorded outside its range, and no tag satisfies `baz`'s.
  const environment = await createHermeticEnvironment(t, "install-cascade-out-of-range-fresh-");
  const state = await seedMarketplace(environment.cwd, ["bar", "baz", "foo"], {
    preinstalled: ["bar"],
    gitSourced: ["baz"],
  });
  const locations = locationsFor("project", environment.cwd);
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const cascade = await runInstallCascadeOrPlanMoves({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [
        { name: "bar", version: "^2.0.0" },
        { name: "baz", version: "^1.0.0" },
      ],
      [`bar@${MARKETPLACE}`]: [],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "constraint-failed",
    failure: {
      kind: "no-matching-tag",
      key: `baz@${MARKETPLACE}`,
      range: "^1.0.0",
      unmaterialized: [],
    },
  });
});

for (const { label, declared, failure, unmaterialized } of [
  {
    label: "contradictory declarations",
    declared: [
      { name: "left", version: "^1.0.0" },
      { name: "right", version: "^2.0.0" },
    ],
    failure: {
      kind: "range-conflict",
      why: "contradictory-declarations",
      key: `shared@${MARKETPLACE}`,
      range: "^1.0.0, ^2.0.0",
      detail: "no version satisfies all 2 declared ranges",
    },
    unmaterialized: [`left@${MARKETPLACE}`, `right@${MARKETPLACE}`],
  },
  {
    label: "an unparseable declaration",
    declared: [{ name: "left", version: "not-a-range" }],
    failure: {
      kind: "range-invalid",
      key: `shared@${MARKETPLACE}`,
      range: "\u201cnot-a-range\u201d",
      detail: "input 1 of 1 is not a valid version range",
    },
    unmaterialized: [`left@${MARKETPLACE}`],
  },
] satisfies readonly {
  label: string;
  declared: readonly { readonly name: string; readonly version: string }[];
  failure: CascadeConstraintFailure;
  unmaterialized: readonly string[];
}[]) {
  test(`UPD-DEP-D1: a cascade that may plan moves: a recorded member with ${label} still fails the cascade`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-cascade-out-of-range-bad-");
    const state = await seedMarketplace(environment.cwd, ["left", "right", "root", "shared"], {
      preinstalled: ["shared"],
    });
    const locations = locationsFor("project", environment.cwd);
    const graph: Record<string, readonly DeclaredDependency[]> = {
      [`root@${MARKETPLACE}`]: declared.map((entry) => ({ name: entry.name })),
      [`left@${MARKETPLACE}`]: [],
      [`right@${MARKETPLACE}`]: [],
    };
    for (const entry of declared) {
      graph[`${entry.name}@${MARKETPLACE}`] = [{ name: "shared", version: entry.version }];
    }

    // act
    const cascade = await runInstallCascadeOrPlanMoves({
      state,
      locations,
      rootKey: `root@${MARKETPLACE}`,
      lookup: catalog(graph),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set([`shared@${MARKETPLACE}`]),
      knownMarketplaces: new Set([MARKETPLACE]),
    });

    // assert
    assert.deepStrictEqual(cascade, {
      kind: "constraint-failed",
      failure: { ...failure, unmaterialized },
    });
  });
}

test("UPD-DEP-D1: a recorded root materializes only its closure and reports its members", async (t) => {
  // arrange: `foo` is recorded and now declares `bar`, which is not installed.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-recorded-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);
  const recordedRoot = structuredClone(state.marketplaces[MARKETPLACE]?.plugins.foo);

  // act
  const cascade = await runDependencyCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`foo@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.strictEqual(cascade.kind, "dependencies-installed");
  assert.deepStrictEqual(
    cascade.kind === "dependencies-installed" &&
      cascade.members.map((member) => [member.key, member.reEnabledFromRecord]),
    [[`bar@${MARKETPLACE}`, false]],
  );
  assert.deepStrictEqual(state.marketplaces[MARKETPLACE]?.plugins.foo, recordedRoot);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.version, "0.0.1");
});

test("UPD-DEP-D1: a graph walk resolves a fresh member's pin, materializes nothing, and names who asks for it", async (t) => {
  // arrange: `foo` is recorded and now declares `baz` at `^1.0.0`, a git
  // source a release tag pins; the operation shares its tag memo.
  const environment = await createHermeticEnvironment(t, "install-cascade-plan-only-");
  const state = await seedMarketplace(environment.cwd, ["baz", "foo"], {
    preinstalled: ["foo"],
    gitSourced: ["baz"],
  });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);
  const seen: DependencyTagProbeOptions[] = [];
  const tagMemo = new Map<string, readonly RemoteTag[]>();

  // act
  const graph = await walkDependencyGraph({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "baz", version: "^1.0.0" }],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`foo@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    tagMemo,
    marketplaceTagMemo: new Map(),
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "baz--v1.3.0", oid: PINNED_OID, version: "1.3.0" },
      seen,
    ),
  });

  // assert
  assert.deepStrictEqual(graph, {
    kind: "graph",
    root: undefined,
    rootDependsOn: [`baz@${MARKETPLACE}`],
    nodes: [
      {
        kind: "fresh",
        member: {
          key: `baz@${MARKETPLACE}`,
          name: "baz",
          marketplace: MARKETPLACE,
          requiredBy: `foo@${MARKETPLACE}`,
          ranges: ["^1.0.0"],
          pin: { oid: PINNED_OID, version: "1.3.0" },
        },
        requesters: [{ key: `foo@${MARKETPLACE}`, ranges: ["^1.0.0"] }],
        dependsOn: [],
      },
    ],
  });
  assert.deepStrictEqual(
    seen.map((query) => query.tagMemo === tagMemo),
    [true],
  );
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("UPD-DEP-D1: a graph walk reads through a recorded member a plan moves and stops at one it keeps", async (t) => {
  // arrange: `app` declares `bar`, recorded and moving; `bar`'s new version
  // declares `baz` twice and the recorded `qux`, which stays.
  const environment = await createHermeticEnvironment(t, "install-cascade-read-through-");
  const state = await seedMarketplace(environment.cwd, ["app", "bar", "baz", "qux"], {
    preinstalled: ["bar", "qux"],
    recordedVersions: { bar: "1.0.0" },
  });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const graph = await walkDependencyGraph({
    state,
    locations,
    rootKey: `app@${MARKETPLACE}`,
    lookup: catalog({
      [`app@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }],
      [`bar@${MARKETPLACE}`]: [
        { name: "baz", version: "^0.0.1" },
        { name: "baz", version: "<1.0.0" },
        { name: "qux" },
      ],
      [`baz@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `qux@${MARKETPLACE}`]),
    readThrough: new Set([`bar@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    marketplaceTagProbe: () => Promise.resolve({ kind: "no-matching-tag", range: "<1.0.0" }),
  });

  // assert
  const baz = { ...closureMember("baz", ["^0.0.1", "<1.0.0"]), requiredBy: `bar@${MARKETPLACE}` };
  assert.deepStrictEqual(graph, {
    kind: "graph",
    root: closureMember("app"),
    rootDependsOn: [`bar@${MARKETPLACE}`],
    nodes: [
      {
        kind: "recorded",
        member: { ...closureMember("qux"), requiredBy: `bar@${MARKETPLACE}` },
        requesters: [{ key: `bar@${MARKETPLACE}`, ranges: [] }],
        dependsOn: [],
        version: "0.0.1",
        disabled: false,
        walked: false,
      },
      {
        kind: "fresh",
        member: { ...baz, fellBackToCurrentCopy: true },
        requesters: [{ key: `bar@${MARKETPLACE}`, ranges: ["^0.0.1", "<1.0.0"] }],
        dependsOn: [],
      },
      {
        kind: "recorded",
        member: { ...closureMember("bar", ["^2.0.0"]), requiredBy: `app@${MARKETPLACE}` },
        requesters: [{ key: `app@${MARKETPLACE}`, ranges: ["^2.0.0"] }],
        dependsOn: [`baz@${MARKETPLACE}`, `qux@${MARKETPLACE}`],
        version: "1.0.0",
        disabled: false,
        walked: true,
      },
    ],
  });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("UPD-DEP-D1: a cascade carrying out a plan materializes exactly its members and walks nothing", async (t) => {
  // arrange: `bar` is recorded disabled; the plan installs `baz` and re-enables `bar`.
  const environment = await createHermeticEnvironment(t, "install-cascade-planned-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  await seedMarketplace(environment.cwd, ["bar", "baz", "foo", "qux"]);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runDependencyCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: () => Promise.reject(new Error("a planned cascade reads no catalog")),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    planned: {
      members: [
        { kind: "install", member: closureMember("qux") },
        { kind: "re-enable", member: closureMember("bar") },
      ],
      alreadyInstalled: [closureMember("baz")],
    },
  });

  // assert
  assert.deepStrictEqual(
    cascade.kind === "dependencies-installed" && [
      cascade.members.map((member) => [member.key, member.reEnabledFromRecord]),
      cascade.alreadyInstalled,
    ],
    [
      [
        [`qux@${MARKETPLACE}`, false],
        [`bar@${MARKETPLACE}`, true],
      ],
      [{ key: `baz@${MARKETPLACE}`, version: "0.0.1" }],
    ],
  );
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, true);
});

test("UPD-DEP-D1: a cascade carrying out a plan refuses a re-enable whose record another process changed", async (t) => {
  // arrange: the plan re-enables `baz`, which the scope records enabled.
  const environment = await createHermeticEnvironment(t, "install-cascade-planned-stale-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act & assert
  await assert.rejects(
    runDependencyCascade({
      state,
      locations,
      rootKey: `foo@${MARKETPLACE}`,
      lookup: catalog({}),
      ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
      rootAllowedMarketplaces: new Set<string>(),
      installedKeys: new Set(),
      knownMarketplaces: new Set([MARKETPLACE]),
      planned: {
        members: [{ kind: "re-enable", member: closureMember("baz") }],
        alreadyInstalled: [],
      },
    }),
    (error: unknown) => {
      assert.ok(error instanceof DependencyCascadeError);
      assert.deepStrictEqual(
        [error.message, error.key],
        [
          `Dependency "baz@${MARKETPLACE}" changed since the dependency plan read it; run the command again.`,
          `baz@${MARKETPLACE}`,
        ],
      );
      return true;
    },
  );
});

test("UPD-DEP-D1: a cascade that may plan moves installs the closure when no recorded member is out of range", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-may-plan-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"]);
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runInstallCascadeOrPlanMoves({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(
    cascade.kind === "installed" && [cascade.root.plugin, cascade.members.map((m) => m.key)],
    ["foo", [`bar@${MARKETPLACE}`, `foo@${MARKETPLACE}`]],
  );
  assert.deepStrictEqual(Object.keys(state.marketplaces[MARKETPLACE]?.plugins ?? {}).sort(), [
    "bar",
    "foo",
  ]);
});

test("UPD-DEP-D1: a recorded root's cascade that may plan moves answers that a plan must come first and materializes nothing", async (t) => {
  // arrange: `foo` is recorded and now declares `bar` at `^2.0.0`; `bar` is recorded at `0.0.1`.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-may-plan-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], {
    preinstalled: ["bar", "foo"],
  });
  const locations = locationsFor("project", environment.cwd);
  const before = await twoScopeFootprint(environment.cwd, state);

  // act
  const cascade = await runDependencyCascadeOrPlanMoves({
    state,
    previewRelease: () => assert.fail("a move must be planned first"),
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `foo@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(cascade, { kind: "planned" });
  assert.deepStrictEqual(await twoScopeFootprint(environment.cwd, state), before);
});

test("UPD-DEP-D1: a recorded root's cascade that may plan moves installs its closure when nothing is out of range", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-root-may-plan-none-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);

  // act
  const cascade = await runDependencyCascadeOrPlanMoves({
    state,
    previewRelease: () => assert.fail("a move must be planned first"),
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`foo@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(
    cascade.kind === "dependencies-installed" && cascade.members.map((member) => member.key),
    [`bar@${MARKETPLACE}`],
  );
});

test("UPD-DEP-D1: a recorded root's cascade whose closure fails reports the walk's failure", async (t) => {
  // arrange: `foo` declares `ghost`, which no marketplace offers.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-closure-");
  const state = await seedMarketplace(environment.cwd, ["foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);
  const options: InstallCascadeOptions = {
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "ghost" }] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`foo@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  };

  // act
  const settled = await runDependencyCascade(options);
  const mayPlan = await runDependencyCascadeOrPlanMoves(options);
  const planned = await walkDependencyGraph(options);

  // assert
  assert.deepStrictEqual(
    [settled.kind, mayPlan.kind, planned.kind],
    ["closure-failed", "closure-failed", "closure-failed"],
  );
});

test("WR-1: a failed graph walk names the plugins whose declarations the failure involves", async (t) => {
  // arrange: four walks of `app`, each failing a different way.
  const environment = await createHermeticEnvironment(t, "install-cascade-walk-declarers-");
  const state = await seedMarketplace(environment.cwd, ["app", "bar", "baz"], {
    gitSourced: ["baz"],
  });
  const locations = locationsFor("project", environment.cwd);
  const base = {
    state,
    locations,
    rootKey: `app@${MARKETPLACE}`,
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set<string>(),
    knownMarketplaces: new Set([MARKETPLACE]),
  };
  const walk = async (
    lookup: ClosureLookup,
    tagProbe?: CascadeTagProbe,
  ): Promise<readonly [string, readonly string[]]> => {
    const walked = await walkDependencyGraph({
      ...base,
      lookup,
      ...(tagProbe !== undefined && { tagProbe }),
    });
    return walked.kind === "graph" ? ["graph", []] : [walked.kind, walked.declarers];
  };

  // act
  const answers = [
    await walk(
      catalog({
        [`app@${MARKETPLACE}`]: [{ name: "bar", version: "^1.0.0" }, { name: "baz" }],
        [`baz@${MARKETPLACE}`]: [{ name: "bar", version: "^2.0.0" }],
        [`bar@${MARKETPLACE}`]: [],
      }),
    ),
    await walk(
      catalog({
        [`app@${MARKETPLACE}`]: [{ name: "baz", version: "^1.0.0" }],
        [`baz@${MARKETPLACE}`]: [],
      }),
      tagProbeAnswering(
        {
          kind: "tag-listing-failed",
          cause: new Error("unreachable"),
          classification: undefined,
        },
        [],
      ),
    ),
    await walk(
      catalog({
        [`app@${MARKETPLACE}`]: [{ name: "bar" }],
        [`bar@${MARKETPLACE}`]: [{ name: "app" }],
      }),
    ),
    await walk((subject) =>
      Promise.resolve<ClosureLookupResult>(
        subject.key === `app@${MARKETPLACE}`
          ? { kind: "found", dependencies: [{ name: "bar" }] }
          : { kind: "unusable", detail: "unreadable manifest" },
      ),
    ),
  ];

  // assert
  assert.deepStrictEqual(answers, [
    ["constraint-failed", [`app@${MARKETPLACE}`, `baz@${MARKETPLACE}`]],
    ["constraint-failed", []],
    ["closure-failed", [`app@${MARKETPLACE}`, `bar@${MARKETPLACE}`, `app@${MARKETPLACE}`]],
    ["closure-failed", [`bar@${MARKETPLACE}`, `app@${MARKETPLACE}`]],
  ]);
});

test("CAS-02: a graph walk of a listed root whose id breaks the token rule fails with no declarer", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-cascade-walk-invalid-root-");
  const state = await seedMarketplace(environment.cwd, ["_app"]);

  // act
  const walked = await walkDependencyGraph({
    state,
    locations: locationsFor("project", environment.cwd),
    rootKey: `_app@${MARKETPLACE}`,
    lookup: catalog({ [`_app@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set<string>(),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.ok(walked.kind === "closure-failed");
  assert.deepStrictEqual(
    [walked.kind, walked.declarers, walked.failure],
    [
      "closure-failed",
      [],
      {
        ok: false,
        reason: "invalid-root-id",
        key: `_app@${MARKETPLACE}`,
        invalidPart: "plugin",
        unmaterialized: [],
      },
    ],
  );
});

test("UPD-DEP-D1: a recorded root's cascade whose member fails reports it failed", async (t) => {
  // arrange: the injected scheduler fails the phase array.
  const environment = await createHermeticEnvironment(t, "install-cascade-root-member-");
  const state = await seedMarketplace(environment.cwd, ["bar", "foo"], { preinstalled: ["foo"] });
  const locations = locationsFor("project", environment.cwd);
  const failure = new Error("scheduler failed");

  // act
  const cascade = await runDependencyCascade({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({ [`foo@${MARKETPLACE}`]: [{ name: "bar" }], [`bar@${MARKETPLACE}`]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`foo@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
    transaction: {
      runPhases: () =>
        Promise.resolve({ ok: false, error: failure, rollbackPartials: [], leaks: [] }),
    },
  });

  // assert
  assert.deepStrictEqual(cascade, {
    kind: "member-failed",
    key: `foo@${MARKETPLACE}`,
    error: failure,
    rollbackPartials: [],
    mcpConfigNotices: [],
    unmaterialized: [`bar@${MARKETPLACE}`],
  });
});

test("UPD-DEP-D1: a graph walk reads through a disabled recorded member and names its version", async (t) => {
  // arrange: `foo` is recorded and declares the disabled `bar`.
  const environment = await createHermeticEnvironment(t, "install-cascade-plan-disabled-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act
  const graph = await walkDependencyGraph({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "*" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(graph.kind === "graph" && graph.nodes, [
    {
      kind: "recorded",
      member: { ...closureMember("bar", ["*"]), requiredBy: `foo@${MARKETPLACE}` },
      requesters: [{ key: `foo@${MARKETPLACE}`, ranges: ["*"] }],
      dependsOn: [],
      version: "0.0.1",
      disabled: true,
      walked: true,
    },
  ]);
});

test("UPD-DEP-D1 / GV-01: a graph walk names the release tag version a recorded member holds", async (t) => {
  // arrange: `foo` is recorded and declares the disabled `bar`, recorded at a tag.
  const environment = await createHermeticEnvironment(t, "install-cascade-plan-tag-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the fixture records the disabled dependency");
  bar.resolvedVersion = "0.0.1";
  const locations = locationsFor("project", environment.cwd);

  // act
  const graph = await walkDependencyGraph({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "*" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(graph.kind === "graph" && graph.nodes, [
    {
      kind: "recorded",
      member: { ...closureMember("bar", ["*"]), requiredBy: `foo@${MARKETPLACE}` },
      requesters: [{ key: `foo@${MARKETPLACE}`, ranges: ["*"] }],
      dependsOn: [],
      version: "0.0.1",
      resolvedVersion: "0.0.1",
      disabled: true,
      walked: true,
    },
  ]);
});

test("UPD-DEP-D1 / GV-01: a graph walk names a pinned plugin directory record's version without its pin", async (t) => {
  // arrange: `bar` records a version that carries its pin, as a pinned
  // plugin directory plugin's does.
  const environment = await createHermeticEnvironment(t, "install-cascade-plan-pin-");
  const { state } = await seedOneDisabledDependency(environment.cwd);
  const bar = state.marketplaces[MARKETPLACE]?.plugins.bar;
  assert.ok(bar !== undefined, "the fixture records the disabled dependency");
  bar.version = "0.0.1-0123456789ab";
  bar.resolvedSha = PINNED_OID;
  const locations = locationsFor("project", environment.cwd);

  // act
  const graph = await walkDependencyGraph({
    state,
    locations,
    rootKey: `foo@${MARKETPLACE}`,
    lookup: catalog({
      [`foo@${MARKETPLACE}`]: [{ name: "bar", version: "*" }],
      [`bar@${MARKETPLACE}`]: [],
    }),
    ledgerOptionsFor: ledgerOptionsFor(environment.cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([`bar@${MARKETPLACE}`, `baz@${MARKETPLACE}`]),
    knownMarketplaces: new Set([MARKETPLACE]),
  });

  // assert
  assert.deepStrictEqual(graph.kind === "graph" && graph.nodes, [
    {
      kind: "recorded",
      member: { ...closureMember("bar", ["*"]), requiredBy: `foo@${MARKETPLACE}` },
      requesters: [{ key: `foo@${MARKETPLACE}`, ranges: ["*"] }],
      dependsOn: [],
      version: "0.0.1-0123456789ab",
      resolvedVersion: "0.0.1",
      disabled: true,
      walked: true,
    },
  ]);
});

function rejectedOffer() {
  return new EngineRangeError("engines mismatch", {
    plugin: "app",
    version: "2.0.0",
    misfit: { range: ">99", needsNewer: true },
  });
}

async function releaseOptions(
  cwd: string,
  graph: Graph,
  gitSourced: readonly string[] = ["app"],
): Promise<InstallCascadeOptions> {
  const state = await seedMarketplace(cwd, ["app", "lib", "old", "new"], { gitSourced });
  return {
    state,
    locations: locationsFor("project", cwd),
    rootKey: key("app"),
    lookup: catalog(graph),
    ledgerOptionsFor: ledgerOptionsFor(cwd),
    rootAllowedMarketplaces: new Set(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    previewRelease: () => Promise.reject(rejectedOffer()),
  };
}

test("an earlier root supplies its own pin and declarations before any install", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "root-release-");
  const options = await releaseOptions(cwd, {
    [key("app")]: [{ name: "new" }],
    [key("new")]: [],
    [key("old")]: [],
  });
  const root = path.join(cwd, MARKETPLACE, "plugins", "app");
  await writeFile(
    path.join(root, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "app", version: "1.0.0", dependencies: ["old"] }),
  );
  const seen: DependencyTagProbeOptions[] = [];
  const before = await twoScopeFootprint(cwd, options.state);

  // act
  const graph = await walkDependencyGraph({
    ...options,
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "app--v1.0.0", oid: PINNED_OID, version: "1.0.0" },
      seen,
    ),
    previewRelease: (_state, _locations, opts) =>
      opts.plugin === "app" && opts.sourcePinOverride === undefined
        ? Promise.reject(rejectedOffer())
        : Promise.resolve(root),
  });

  // assert
  assert.equal(graph.kind, "graph");
  assert.deepStrictEqual(
    seen.map((query) => [query.pluginName, query.range]),
    [["app", "<2.0.0-0"]],
  );
  assert.deepStrictEqual(graph.root?.pin, { oid: PINNED_OID, version: "1.0.0" });
  assert.deepStrictEqual(graph.root?.passedOver, {
    version: "2.0.0",
    misfit: rejectedOffer().misfit,
  });
  assert.deepStrictEqual(graph.rootDependsOn, [key("old")]);
  assert.deepStrictEqual(await twoScopeFootprint(cwd, options.state), before);
});

test("a listing failure leaves the original root refusal after one request", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "failed-release-");
  const options = await releaseOptions(cwd, { [key("app")]: [] });
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const graph = await walkDependencyGraph({
    ...options,
    tagProbe: tagProbeAnswering(
      {
        kind: "tag-listing-failed",
        cause: new Error("host"),
        classification: "network unreachable",
      },
      seen,
    ),
  });

  // assert
  assert.equal(seen.length, 1);
  assert.deepStrictEqual(graph, {
    kind: "member-failed",
    key: key("app"),
    error: rejectedOffer(),
    rollbackPartials: [],
    mcpConfigNotices: [],
    unmaterialized: [],
    declarers: [],
  });
});

test("a pinned range with no lower version keeps the newest refusal", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "exact-release-");
  const options = await releaseOptions(cwd, { [key("app")]: [] });
  const seen: DependencyTagProbeOptions[] = [];

  // act
  const graph = await walkDependencyGraph({
    ...options,
    rootRanges: ["2.0.0"],
    tagProbe: tagProbeAnswering(
      { kind: "pinned", tag: "app--v2.0.0", version: "2.0.0", oid: PINNED_OID },
      seen,
    ),
  });

  // assert
  assert.equal(seen.length, 1);
  assert.equal(graph.kind, "member-failed");
  assert.deepStrictEqual(graph.error, rejectedOffer());
});

test("an unversioned offer searches its remote marketplace and rejects a missing copy", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "unversioned-release-");
  const options = await releaseOptions(cwd, { [key("app")]: [] }, []);
  const record = options.state.marketplaces[MARKETPLACE];
  assert.ok(record);
  const offer = new EngineRangeError("engines mismatch", {
    plugin: "app",
    version: undefined,
    misfit: rejectedOffer().misfit,
  });
  const seen: MarketplaceTagProbeOptions[] = [];

  // act
  const graph = await walkDependencyGraph({
    ...options,
    marketplaceRecordFor: () =>
      Promise.resolve({
        ...record,
        source: { kind: "github", raw: "org/tools", owner: "org", repo: "tools" },
      }),
    marketplaceTagProbe: marketplaceTagProbeAnswering(
      { kind: "pinned", tag: "app--v1.0.0", version: "1.0.0", oid: PINNED_OID },
      seen,
    ),
    previewRelease: (_state, _locations, opts) =>
      opts.sourcePinOverride === undefined ? Promise.reject(offer) : Promise.resolve(undefined),
  });

  // assert
  assert.deepStrictEqual(
    seen.map((query) => query.range),
    ["*", "<1.0.0-0"],
  );
  assert.equal(graph.kind, "member-failed");
  assert.equal(graph.error, offer);
});

test("an ordinary preview failure leaves the ledger responsible for reporting it", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "preview-error-");
  const options = await releaseOptions(cwd, { [key("app")]: [] });

  // act
  const graph = await walkDependencyGraph({
    ...options,
    previewRelease: () => Promise.reject(new Error("offline")),
  });

  // assert
  assert.equal(graph.kind, "graph");
  assert.equal(graph.root?.key, key("app"));
});

test("a missing marketplace cannot supply an earlier release", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "missing-market-");
  const options = await releaseOptions(cwd, { [key("app")]: [] });

  // act
  const graph = await walkDependencyGraph({
    ...options,
    marketplaceRecordFor: () => Promise.resolve(undefined),
  });

  // assert
  assert.equal(graph.kind, "member-failed");
  assert.deepStrictEqual(graph.error, rejectedOffer());
});

test("a compatible parent keeps its release even if a child is missing", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "compatible-root-");
  const options = await releaseOptions(cwd, { [key("app")]: [] });
  const seen: DependencyTagProbeOptions[] = [];
  const current = {
    ...options,
    previewRelease: () => Promise.resolve(cwd),
    tagProbe: tagProbeAnswering({ kind: "no-matching-tag" }, seen),
  };

  // act
  const complete = await walkDependencyGraph(current);
  const missing = await walkDependencyGraph({
    ...current,
    lookup: catalog({ [key("app")]: [{ name: "missing" }] }),
  });

  // assert
  assert.equal(complete.kind, "graph");
  assert.equal(missing.kind, "closure-failed");
  assert.deepStrictEqual(seen, []);
});

test("an incompatible dependency selects its earlier tag and drops its newer edges", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "dependency-release-");
  const options = await releaseOptions(
    cwd,
    {
      [key("app")]: [{ name: "lib" }],
      [key("lib")]: [{ name: "new" }],
      [key("new")]: [],
      [key("old")]: [],
    },
    ["lib"],
  );
  const root = path.join(cwd, MARKETPLACE, "plugins", "lib");
  await writeFile(
    path.join(root, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "lib", version: "1.0.0", dependencies: ["old"] }),
  );
  const queried: string[] = [];
  const seam = advertising(
    ["1.2.0", "1.1.0", "1.0.0"].map((version, index) => ({
      name: "lib--v" + version,
      oid: String(index + 1).repeat(40),
    })),
    queried,
  );
  const before = await twoScopeFootprint(cwd, options.state);
  const tried: string[] = [];

  // act
  const graph = await walkDependencyGraph({
    ...options,
    tagProbe: (query) => probeDependencyTags({ ...query, seam }),
    previewRelease: (_state, _locations, opts) => {
      if (opts.plugin !== "lib") {
        return Promise.resolve(cwd);
      }

      const version = opts.pinVersionOverride;
      if (version === undefined) {
        return Promise.reject(rejectedOffer());
      }

      tried.push(version);
      if (version !== "1.0.0") {
        return Promise.reject(
          new EngineRangeError("engines mismatch", {
            plugin: "lib",
            version,
            misfit: { range: ">90", needsNewer: true },
          }),
        );
      }

      return Promise.resolve(root);
    },
  });

  // assert
  assert.equal(graph.kind, "graph");
  assert.deepStrictEqual(
    graph.nodes.map((node) => node.member.name),
    ["old", "lib"],
  );
  const lib = graph.nodes[1];
  assert.equal(lib?.kind, "fresh");
  assert.deepStrictEqual(lib.member.passedOver, {
    version: "2.0.0",
    misfit: rejectedOffer().misfit,
  });
  assert.equal(graph.root?.passedOver, undefined);
  assert.deepStrictEqual(tried, ["1.2.0", "1.1.0", "1.0.0"]);
  assert.equal(queried.length, 1);
  assert.deepStrictEqual(await twoScopeFootprint(cwd, options.state), before);
});

for (const [edge, dependencies] of [
  ["missing", [{ name: "missing" }]],
  ["cyclic", [{ name: "app" }]],
  ["unsatisfiable", [{ name: "lib", version: "^9" }]],
] as const) {
  test("an earlier parent drops the " + edge + " dependency", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "recovered-release-");
    const options = await releaseOptions(cwd, { [key("app")]: dependencies, [key("lib")]: [] }, [
      "app",
      "lib",
    ]);
    const root = path.join(cwd, MARKETPLACE, "plugins", "app");
    const previews: string[] = [];

    // act
    const graph = await walkDependencyGraph({
      ...options,
      tagProbe: ({ pluginName }) =>
        Promise.resolve(
          pluginName === "app"
            ? { kind: "pinned", tag: "app--v0.0.1", oid: PINNED_OID, version: "0.0.1" }
            : { kind: "no-matching-tag" },
        ),
      previewRelease: (_state, _locations, opts) => {
        previews.push(opts.plugin);
        return opts.sourcePinOverride === undefined
          ? Promise.reject(rejectedOffer())
          : Promise.resolve(root);
      },
    });

    // assert
    assert.equal(graph.kind, "graph");
    assert.deepStrictEqual(graph.nodes, []);
    assert.equal(graph.root?.pin?.oid, PINNED_OID);
    assert.deepStrictEqual(previews, ["app", "app"]);
  });
}

for (const allowed of [true, false]) {
  test(
    allowed
      ? "a constrained dependency takes the highest earlier tag in range"
      : "a constrained dependency cannot escape its lower bound",
    async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "bounded-release-");
      const options = await releaseOptions(
        cwd,
        {
          [key("app")]: [{ name: "lib", version: allowed ? "^1.0.0" : "^1.2.0" }],
          [key("lib")]: [],
        },
        ["lib"],
      );
      const root = path.join(cwd, MARKETPLACE, "plugins", "lib");
      await writeFile(
        path.join(root, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: "lib", version: "1.1.0" }),
      );
      const queried: string[] = [];
      const versions = ["2.0.0", "1.2.0", "1.1.0"];
      const seam = advertising(
        versions.map((version, index) => ({
          name: "lib--v" + version,
          oid: String(index + 1).repeat(40),
        })),
        queried,
      );
      const attempts: string[] = [];
      const refusal = new EngineRangeError("engines mismatch", {
        plugin: "lib",
        version: "1.2.0",
        misfit: rejectedOffer().misfit,
      });

      // act
      const graph = await walkDependencyGraph({
        ...options,
        tagProbe: (query) => probeDependencyTags({ ...query, seam }),
        previewRelease: (_state, _locations, opts) => {
          if (opts.plugin !== "lib") {
            return Promise.resolve(cwd);
          }

          attempts.push(opts.pinVersionOverride ?? "no pin");
          return opts.pinVersionOverride === "1.1.0"
            ? Promise.resolve(root)
            : Promise.reject(refusal);
        },
      });

      // assert
      assert.equal(queried.length, 1);
      assert.deepStrictEqual(attempts, allowed ? ["1.2.0", "1.1.0"] : ["1.2.0"]);
      if (allowed) {
        assert.equal(graph.kind, "graph");
        const lib = graph.nodes[0];
        assert.equal(lib?.kind, "fresh");
        assert.equal(lib.member.pin?.version, "1.1.0");
      } else {
        assert.equal(graph.kind, "member-failed");
        assert.equal(graph.key, key("lib"));
        assert.equal(graph.error, refusal);
        assert.deepStrictEqual(graph.declarers, [key("app")]);
      }
    },
  );
}

test("a second parent tightens the range and a later walk can relax it again", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "changing-ranges-");
  const options = await releaseOptions(
    cwd,
    {
      [key("app")]: [{ name: "old" }, { name: "lib", version: "*" }],
      [key("old")]: [],
      [key("lib")]: [],
    },
    ["old", "lib"],
  );
  const releaseSearch = createReleaseSearch();
  const asked: string[] = [];
  const seam = advertising(
    ["lib--v2.0.0", "lib--v1.0.0", "old--v1.0.0"].map((name, index) => ({
      name,
      oid: String(index + 1).repeat(40),
    })),
    asked,
  );
  const previews: string[] = [];
  const shared: InstallCascadeOptions = {
    ...options,
    releaseSearch,
    tagProbe: (query) => probeDependencyTags({ ...query, seam }),
    previewRelease: async (_state, _locations, opts) => {
      if (opts.plugin === "app") {
        return cwd;
      }

      const version = opts.pinVersionOverride;
      if (version === undefined) {
        throw new EngineRangeError("engines mismatch", {
          plugin: opts.plugin,
          version: "3.0.0",
          misfit: rejectedOffer().misfit,
        });
      }

      previews.push(opts.plugin + "@" + version);
      const root = path.join(cwd, opts.plugin, version);
      await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
      const dependencies = opts.plugin === "old" ? [{ name: "lib", version: "^1" }] : [];
      await writeFile(
        path.join(root, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: opts.plugin, version, dependencies }),
      );
      return root;
    },
  };

  // act
  const tighter = await walkDependencyGraph(shared);
  const relaxed = await walkDependencyGraph({
    ...shared,
    lookup: catalog({ [key("app")]: [{ name: "lib" }], [key("lib")]: [] }),
  });

  // assert
  assert.equal(tighter.kind, "graph");
  assert.equal(relaxed.kind, "graph");
  const first = tighter.nodes.find((node) => node.member.name === "lib");
  const last = relaxed.nodes[0];
  assert.equal(first?.kind, "fresh");
  assert.equal(last?.kind, "fresh");
  assert.equal(first.member.pin?.version, "1.0.0");
  assert.equal(last.member.pin?.version, "2.0.0");
  assert.deepStrictEqual(previews, ["lib@2.0.0", "old@1.0.0", "lib@1.0.0", "lib@2.0.0"]);
  assert.equal(asked.length, 1);
});

test("a ring of three changing constraints exhausts a single five-try budget", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "release-ring-");
  const names = ["lib", "old", "new"];
  const options = await releaseOptions(
    cwd,
    {
      [key("app")]: names.map((name) => ({ name })),
      [key("lib")]: [],
      [key("old")]: [],
      [key("new")]: [],
    },
    names,
  );
  const asked: string[] = [];
  const tags = names.flatMap((name) =>
    [1, 2].map((major) => ({
      name: name + "--v" + String(major) + ".0.0",
      oid: String(major).repeat(40),
    })),
  );
  const seam = advertising(tags, asked);
  const attempts: string[] = [];
  const releaseSearch = createReleaseSearch();

  // act
  const graph = await walkDependencyGraph({
    ...options,
    releaseSearch,
    tagProbe: (query) => probeDependencyTags({ ...query, seam }),
    previewRelease: async (_state, _locations, opts) => {
      if (opts.plugin === "app") {
        return cwd;
      }

      const version = opts.pinVersionOverride;
      if (version === undefined) {
        throw new EngineRangeError("engines mismatch", {
          plugin: opts.plugin,
          version: "3.0.0",
          misfit: rejectedOffer().misfit,
        });
      }

      const root = path.join(cwd, opts.plugin, version);
      const next = names[(names.indexOf(opts.plugin) + 1) % names.length];
      const dependencies = version === "2.0.0" ? [{ name: next, version: "~1.0.0" }] : [];
      if (version === "2.0.0") {
        attempts.push(opts.plugin);
      }

      await mkdir(path.join(root, ".claude-plugin"), { recursive: true });
      await writeFile(
        path.join(root, ".claude-plugin", "plugin.json"),
        JSON.stringify({ name: opts.plugin, version, dependencies }),
      );
      return root;
    },
  });

  // assert
  assert.equal(graph.kind, "member-failed");
  assert.equal(attempts.filter((name) => key(name) === graph.key).length, 5);
  assert.ok(attempts.length <= 15);
  assert.equal(asked.length, 1);
});

test("a failed walk never searches a recorded parent or a dependency being moved", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "recorded-parent-");
  const options = await releaseOptions(cwd, {
    [key("app")]: [{ name: "lib" }],
    [key("lib")]: [{ name: "missing" }],
  });
  const installedKeys = new Set([key("app"), key("lib")]);
  const previews: string[] = [];

  // act
  const graph = await walkDependencyGraph({
    ...options,
    installedKeys,
    readThrough: new Set([key("lib")]),
    previewRelease: (_state, _locations, opts) => {
      previews.push(opts.plugin);
      return Promise.reject(rejectedOffer());
    },
  });

  // assert
  assert.equal(graph.kind, "closure-failed");
  assert.deepStrictEqual(previews, []);
});

test("an optional root refuses a declined fresh dependency before materializing anything", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "optional-fresh-off-");
  const state = await seedMarketplace(cwd, ["foo", "lib"]);
  const key = `lib@${MARKETPLACE}`;
  const rootKey = `foo@${MARKETPLACE}`;

  // act
  const result = await runInstallCascade({
    state,
    locations: locationsFor("project", cwd),
    rootKey,
    lookup: catalog({ [rootKey]: [{ name: "lib" }], [key]: [] }),
    ledgerOptionsFor: ledgerOptionsFor(cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set(),
    knownMarketplaces: new Set([MARKETPLACE]),
    treatDisabledAsWall: true,
    refuseDisabledDependencies: true,
    declinedDependency: (name) => name === key,
  });

  // assert
  assert.strictEqual(result.kind, "constraint-failed");
  assert.strictEqual(result.failure.kind, "dependency-off");
  assert.strictEqual(result.failure.key, key);
  assert.strictEqual(result.failure.requiredBy, rootKey);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.lib, undefined);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.foo, undefined);
});

test("an optional root refuses a disabled dependency before materializing anything", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "optional-off-");
  const { state } = await seedOneDisabledDependency(cwd);
  const key = `bar@${MARKETPLACE}`;
  const rootKey = `foo@${MARKETPLACE}`;

  // act
  const result = await runInstallCascade({
    state,
    locations: locationsFor("project", cwd),
    rootKey,
    lookup: catalog({ [rootKey]: [{ name: "bar" }] }),
    ledgerOptionsFor: ledgerOptionsFor(cwd),
    rootAllowedMarketplaces: new Set<string>(),
    installedKeys: new Set([key]),
    knownMarketplaces: new Set([MARKETPLACE]),
    treatDisabledAsWall: true,
    refuseDisabledDependencies: true,
    declinedDependency: () => false,
  });

  // assert
  assert.strictEqual(result.kind, "constraint-failed");
  assert.strictEqual(result.failure.kind, "dependency-off");
  assert.strictEqual(result.failure.key, key);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.bar?.enabled, false);
  assert.strictEqual(state.marketplaces[MARKETPLACE]?.plugins.foo, undefined);
});
