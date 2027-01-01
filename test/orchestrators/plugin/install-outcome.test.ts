import assert from "node:assert/strict";
import { chmod, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { createRequire, syncBuiltinESMExports } from "node:module";
import path from "node:path";
import test from "node:test";

import { canonicalCloneUrl } from "../../../extensions/pi-claude-marketplace/domain/clone-key.ts";
import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { defaultPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import {
  installedPluginOutcome,
  ledgerDegradationSignals,
  previewInstall,
  resolveTargetScopeMarketplace,
  runInstallLedger,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import { withSourceSnapshots } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/source-snapshot.ts";
import { loadAgentsIndex } from "../../../extensions/pi-claude-marketplace/persistence/agents-index-io.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import {
  AgentTargetOccupiedError,
  McpConfigFileError,
  McpServerCollisionError,
  McpServerKeyCollisionError,
  WorkflowTargetOccupiedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  CrossPluginConflictError,
  DirectoryPinUnsatisfiedError,
  GitCommandError,
  InstallMarketplaceAddError,
  InvalidMarketplaceManifestError,
  ManualRecoveryError,
  PluginShapeError,
  ReservedMarketplaceNameError,
  serializeCauseChain,
  StaleSourceCloneError,
  UnsupportedSourceError,
  WorkflowClaimsUnreadableError,
  WorkflowFolderSharedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { createRemovalOps } from "../../../extensions/pi-claude-marketplace/shared/fs-utils.ts";
import {
  PathContainmentError,
  SymlinkRefusedError,
} from "../../../extensions/pi-claude-marketplace/shared/path-safety.ts";
import { runPhases } from "../../../extensions/pi-claude-marketplace/transaction/phase-ledger.ts";
import { PLAIN_BLOCK, sameGrantForms } from "../../bridges/agents/agent-grant-seeds.ts";
import { initGitTestCheckout } from "../../platform/git-test-repository.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { createRemovalOpsFake } from "../../platform/removal-ops-fake.ts";
import {
  runWithAllLoaded,
  runWithNothingLoaded,
  runWithSoftDeps,
} from "../../shared/notification-run-seeds.ts";
import { savedKey } from "../scope-state-seeds.ts";

import type { ActiveMcpImplementation } from "../../../extensions/pi-claude-marketplace/domain/mcp-implementation.ts";
import type {
  InstallFailureCapture,
  InstallLedgerOptions,
  InstallLedgerSummary,
  InstallLedgerTransaction,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import type { PackageInstallOps } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/package-install.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { DirectoryRelation } from "../../../extensions/pi-claude-marketplace/platform/directory-identity.ts";
import type { NotificationContext } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { NotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import type { Phase } from "../../../extensions/pi-claude-marketplace/transaction/phase-ledger.ts";
import type { TestContext } from "node:test";

function notificationContext(): NotificationContext {
  return { mode: "tui", hasUI: true, ui: { notify: () => undefined } };
}

/**
 * The plugin component sources a case needs on disk. A bridge whose kind is
 * absent here prepares a `noop`, and a `noop` commit returns before its
 * cleanup runs -- so a case that drives a bridge's commit path at all must
 * seed at least one component of that kind.
 */
interface SeededComponents {
  readonly skills?: readonly string[];
  readonly commands?: readonly string[];
  readonly agents?: readonly string[];
  /** Workflow scripts, each declaring its own `meta.name` as the file stem. */
  readonly workflows?: readonly string[];
  /**
   * Sources whose frontmatter block closes but whose inner YAML does not
   * parse. The bridge synthesizes a degraded artifact and records the parse
   * error rather than failing the install.
   */
  readonly malformedSkills?: readonly string[];
  readonly malformedCommands?: readonly string[];
}

async function writeComponents(pluginRoot: string, components: SeededComponents): Promise<void> {
  for (const skill of components.skills ?? []) {
    const skillDir = path.join(pluginRoot, "skills", skill);
    await mkdir(skillDir, { recursive: true });
    await writeFile(path.join(skillDir, "SKILL.md"), `---\nname: ${skill}\n---\n\nBody.\n`);
  }

  for (const command of components.commands ?? []) {
    await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
    await writeFile(path.join(pluginRoot, "commands", `${command}.md`), `# ${command}\nBody.\n`);
  }

  for (const agent of components.agents ?? []) {
    await mkdir(path.join(pluginRoot, "agents"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "agents", `${agent}.md`),
      `---\nname: ${agent}\ndescription: ${agent} agent\ntools: Read,Grep\n---\n\nBody.\n`,
    );
  }

  for (const workflow of components.workflows ?? []) {
    await mkdir(path.join(pluginRoot, "workflows"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "workflows", `${workflow}.js`),
      `export const meta = { name: "${workflow}", description: "${workflow} workflow" };\n`,
    );
  }

  // `name: 'one' two` closes its `---` block but is not parseable YAML.
  for (const skill of components.malformedSkills ?? []) {
    const skillDir = path.join(pluginRoot, "skills", skill);
    await mkdir(skillDir, { recursive: true });
    await writeFile(path.join(skillDir, "SKILL.md"), `---\nname: 'one' two\n---\n\nBody.\n`);
  }

  for (const command of components.malformedCommands ?? []) {
    await mkdir(path.join(pluginRoot, "commands"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "commands", `${command}.md`),
      `---\nname: 'one' two\n---\n\nBody.\n`,
    );
  }
}

interface SeedOptions {
  readonly preinstalled?: boolean;
  readonly components?: SeededComponents;
  /** Extra members merged into the plugin's own `.claude-plugin/plugin.json`. */
  readonly pluginJson?: Record<string, unknown>;
  /** Written to `<pluginRoot>/hooks/hooks.json`, a source of the resolver's `hooksValue`. */
  readonly hooksJson?: object;
  /** Written to `<pluginRoot>/.mcp.json`, which is what gives the mcp phase work to do. */
  readonly mcpServers?: Record<string, unknown>;
  /**
   * CMP-3: park the marketplace record in USER-scope state on disk and hand the
   * caller an EMPTY project state, so the project-target install has to fall
   * back to the user-scope source and adopt a clone of it.
   */
  readonly marketplaceScope?: "user" | "project";
  readonly renames?: Record<string, string | null>;
  /**
   * A git-backed `source` for the manifest entry. The plugin tree then lives at
   * `<cwd>/repo-fixture` -- where a clone would put it -- rather than under the
   * marketplace root, so the only way to reach it is the resolver's
   * `resolveGitPluginRoot` callback.
   */
  readonly gitSource?: unknown;
  /** The marketplace's own name; defaults to `marketplace`. */
  readonly marketplaceName?: string;
  /** The plugin's name in its entry and its `plugin.json`; defaults to `empty`. */
  readonly pluginName?: string;
  /** The marketplace record's stored source; defaults to `./marketplace`. */
  readonly marketplaceSource?: ExtensionState["marketplaces"][string]["source"];
}

async function seedPlugin(
  cwd: string,
  options: SeedOptions = {},
): Promise<{ readonly pluginRoot: string; readonly state: ExtensionState }> {
  const marketplaceName = options.marketplaceName ?? "marketplace";
  const pluginName = options.pluginName ?? "empty";
  const marketplaceRoot = path.join(cwd, "marketplace");
  const pluginRoot =
    options.gitSource === undefined
      ? path.join(marketplaceRoot, "plugins", "empty")
      : path.join(cwd, "repo-fixture");
  const manifestPath = path.join(marketplaceRoot, ".claude-plugin", "marketplace.json");
  await mkdir(path.join(pluginRoot, ".claude-plugin"), { recursive: true });
  await mkdir(path.dirname(manifestPath), { recursive: true });
  await writeFile(
    path.join(pluginRoot, ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: pluginName, version: "0.0.1", ...options.pluginJson }),
  );
  const manifestText = JSON.stringify({
    name: marketplaceName,
    owner: { name: "fixtures" },
    renames: options.renames,
    plugins: [{ name: pluginName, source: options.gitSource ?? "./plugins/empty" }],
  });
  await writeFile(manifestPath, manifestText);
  await writeComponents(pluginRoot, options.components ?? {});
  if (options.hooksJson !== undefined) {
    await mkdir(path.join(pluginRoot, "hooks"), { recursive: true });
    await writeFile(
      path.join(pluginRoot, "hooks", "hooks.json"),
      JSON.stringify(options.hooksJson),
    );
  }

  if (options.mcpServers !== undefined) {
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: options.mcpServers }),
    );
  }

  const state: ExtensionState = {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      [marketplaceName]: {
        name: marketplaceName,
        scope: options.marketplaceScope ?? "project",
        source: options.marketplaceSource ?? pathSource("./marketplace"),
        addedFromCwd: cwd,
        manifestPath,
        marketplaceRoot,
        lastSuccessfulManifest: manifestText,
        plugins:
          options.preinstalled === true
            ? {
                empty: {
                  version: "recorded",
                  resolvedSource: pluginRoot,
                  compatibility: {
                    installable: true,
                    notes: [],
                    supported: [],
                    unsupported: [],
                  },
                  resources: {
                    skills: [],
                    prompts: [],
                    agents: [],
                    hooks: [],
                    mcpServers: [],
                    workflows: [],
                  },
                  enabled: false,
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
              }
            : {},
      },
    },
  };
  const scope = options.marketplaceScope ?? "project";
  const locations = locationsFor(scope, cwd);
  await mkdir(locations.extensionRoot, { recursive: true });
  await saveState(locations.extensionRoot, { ...state, marketplaces: { ...state.marketplaces } });
  if (scope === "user") {
    return { pluginRoot, state: { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION } };
  }

  return { pluginRoot, state: await loadState(locations.extensionRoot) };
}

test("returns the marketplace-absent discriminant without mutating state", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-absent-");
  const locations = locationsFor("project", environment.cwd);
  const state: ExtensionState = { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION };

  // act
  const ledgerOutcome = await runInstallLedger(state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "missing",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.deepStrictEqual(ledgerOutcome, { kind: "marketplace-absent" });
  assert.deepStrictEqual(state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
});

test("projects the complete empty-plugin summary and preserves a caller pin", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-summary-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    pinVersionOverride: "pinned-by-caller",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.deepStrictEqual(ledgerOutcome, {
    kind: "installed",
    summary: {
      agentForeignFailures: [],
      bridgeWarnings: [],
      cwd: environment.cwd,
      discoveryWarnings: [],
      forkCount: 0,
      frontmatterDegradations: [],
      hookEntries: [],
      locations,
      marketplace: "marketplace",
      mcpConfigNotices: [],
      plugin: "empty",
      pluginDataDir: path.join(locations.dataRoot, "marketplace", "empty"),
      resolved: {
        componentPaths: { agents: [], commands: [], skills: [], workflows: [] },
        declaredMcpServers: {},
        defaultEnabled: true,
        installable: true,
        mcpServers: {},
        name: "empty",
        notes: [],
        pluginRoot: seeded.pluginRoot,
        boundary: {
          pluginRoot: seeded.pluginRoot,
          roots: [seeded.pluginRoot, path.join(environment.cwd, "marketplace")],
          label: "plugin directory and its marketplace directory",
        },
        state: "installable",
        supported: [],
        unsupported: [],
      },
      stagedAgentNames: [],
      stagedCommandNames: [],
      stagedMcpServerNames: [],
      stagedSkillNames: [],
      // WLIF-05: a plugin declaring no workflows projects an EMPTY array, not
      // an absent key. `deepStrictEqual` over the whole summary is what makes
      // that distinction assertable -- a per-key assertion passes for an
      // omitted member too, and an omitted member is a materialization
      // reporting nothing about an axis rather than reporting nothing on it.
      stagedWorkflowNames: [],
      version: "pinned-by-caller",
    },
  });
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty?.version, "pinned-by-caller");

  assert.equal(ledgerOutcome.kind, "installed");
  assert.strictEqual(Object.hasOwn(ledgerOutcome.summary, "componentNames"), false);
  assert.deepStrictEqual(ledgerDegradationSignals(ledgerOutcome.summary), {});
  assert.deepStrictEqual(installedPluginOutcome(ledgerOutcome.summary, [], false), {
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    resourcesChanged: false,
    status: "installed",
    version: "pinned-by-caller",
  });

  const richSummary = {
    ...ledgerOutcome.summary,
    frontmatterDegradations: [
      { generatedName: "broken", kind: "skill" as const, parseError: "bad yaml" },
      { generatedName: "also-broken", kind: "skill" as const, parseError: "bad yaml" },
      { generatedName: "broken-command", kind: "command" as const, parseError: "bad yaml" },
    ],
    resolved: {
      ...ledgerOutcome.summary.resolved,
      declaredMcpServers: { server: { command: "node" } },
      hookMatcherMismatches: [{ event: "PostModelSwitch" as const, matcher: "opus" }],
      hookTypeMismatches: [{ event: "SessionStart", handlerType: "prompt", matcher: "" }],
      orphanRewake: true,
      state: "partially-available" as const,
      unsupported: ["hooks"],
    },
    stagedAgentNames: ["agent"],
    stagedCommandNames: ["command"],
    stagedMcpServerNames: ["server"],
    stagedSkillNames: ["skill"],
    stagedWorkflowNames: ["workflow"],
  };
  assert.deepStrictEqual(ledgerDegradationSignals(richSummary), {
    degradedKinds: ["skill", "command"],
    hookMatcherMismatch: true,
    hookTypeMismatch: true,
    orphanRewake: true,
  });
  assert.deepStrictEqual(
    installedPluginOutcome(
      { ...ledgerOutcome.summary, hookEntries: [{ event: "SubagentStop" }] },
      [],
      false,
    ),
    {
      declaresAgents: true,
      declaresMcp: false,
      declaresWorkflows: false,
      resourcesChanged: false,
      status: "installed",
      version: "pinned-by-caller",
    },
  );
  assert.deepStrictEqual(installedPluginOutcome(richSummary, ["warning"], true), {
    declaresAgents: true,
    declaresMcp: { kind: "mcp", runEvery: "both" },
    declaresWorkflows: true,
    degradedKinds: ["skill", "command"],
    hookMatcherMismatch: true,
    hookTypeMismatch: true,
    landedDisabled: true,
    orphanRewake: true,
    postCommitWarnings: ["warning"],
    resourcesChanged: false,
    status: "installed",
    unsupported: ["hooks"],
    version: "pinned-by-caller",
  });
});

test("captures the resolved version when a concurrent record aborts state commit", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-plugin-race-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const marketplace = seeded.state.marketplaces.marketplace;
  assert.ok(marketplace !== undefined);
  const racedRecord: ExtensionState["marketplaces"][string]["plugins"][string] = {
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: "/raced/plugin",
    resources: { agents: [], hooks: [], mcpServers: [], prompts: [], skills: [], workflows: [] },
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    version: "raced",
  };
  let pluginReads = 0;
  marketplace.plugins = new Proxy(marketplace.plugins, {
    getOwnPropertyDescriptor(target, property): PropertyDescriptor | undefined {
      if (property === "empty") {
        pluginReads += 1;
        // Own-key reads (D-08-07), in order: the early-sanity check, the
        // previous MCP prefix, previous workflow names, then the state commit.
        // The raced record must appear on the fourth read so the failure is
        // driven from `statePhase` -- the only phase that can fail after the
        // workflows phase, which is the last bridge slot.
        return pluginReads >= 4
          ? { configurable: true, enumerable: true, value: racedRecord, writable: true }
          : undefined;
      }

      return Reflect.getOwnPropertyDescriptor(target, property);
    },
    get(target, property, receiver): unknown {
      return property === "empty" && pluginReads >= 4
        ? racedRecord
        : (Reflect.get(target, property, receiver) as unknown);
    },
  });
  const capture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation, {
    message: 'Plugin "empty" was installed concurrently in marketplace "marketplace".',
    name: "ConcurrentInstallError",
  });
  assert.equal(pluginReads, 4);
  assert.deepStrictEqual(capture, { rollbackPartials: [], version: "0.0.1" });
});

test("unwinds when the marketplace disappears before state commit", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-marketplace-race-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const marketplace = seeded.state.marketplaces.marketplace;
  assert.ok(marketplace !== undefined);
  let marketplaceReads = 0;
  seeded.state.marketplaces = new Proxy(seeded.state.marketplaces, {
    get(target, property, receiver): unknown {
      if (property === "marketplace") {
        marketplaceReads += 1;
        // The previous MCP prefix and workflow names both need the marketplace.
        // It vanishes on the fifth read, when the state commit starts.
        return marketplaceReads >= 5 ? undefined : marketplace;
      }

      return Reflect.get(target, property, receiver) as unknown;
    },
  });
  const capture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation, {
    message: 'Marketplace "marketplace" disappeared from state during install of "empty".',
    name: "Error",
  });
  assert.equal(marketplaceReads, 5);
  assert.deepStrictEqual(capture, { rollbackPartials: [], version: "0.0.1" });
});

test("preserves installedAt while replacing an existing disabled record", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-existing-");
  const seeded = await seedPlugin(environment.cwd, { preinstalled: true });
  const existing = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.ok(existing);
  existing.manifestName = "old";
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    allowExistingRecord: true,
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.equal(ledgerOutcome.kind, "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.componentNames, { from: "old", to: "empty" });
  assert.deepStrictEqual(seeded.state.marketplaces.marketplace?.plugins.empty, {
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    compatibilityBasis: "neutral",
    dependencyDisabled: false,
    enabled: true,
    hookEntries: [],
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    mcpBundle: false,
    mcpServerConfigs: [],
    resolvedSource: seeded.pluginRoot,
    resources: { agents: [], hooks: [], mcpServers: [], prompts: [], skills: [], workflows: [] },
    updatedAt: seeded.state.marketplaces.marketplace?.plugins.empty?.updatedAt,
    userConfig: null,
    version: "0.0.1",
  });
  assert.notEqual(
    seeded.state.marketplaces.marketplace?.plugins.empty?.updatedAt,
    "2026-01-01T00:00:00.000Z",
  );
});

test("LOAD-02: re-materializing a held-down record drops the dependency marker", async (t) => {
  // arrange -- a record a previous load-time pass disabled and stamped.
  const environment = await createHermeticEnvironment(t, "install-outcome-lift-");
  const seeded = await seedPlugin(environment.cwd, { preinstalled: true });
  const locations = locationsFor("project", environment.cwd);
  const seededRecord = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.notEqual(seededRecord, undefined);
  Object.assign(seededRecord ?? {}, { dependencyDisabled: true });

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    allowExistingRecord: true,
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert -- the state phase writes the literal `false`, never the value
  // carried from the existing record.
  assert.equal(ledgerOutcome.kind, "installed");
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.equal(record?.enabled, true);
  assert.strictEqual(record?.dependencyDisabled, false);
});

/**
 * The three `commitPrepared*` leak arms, one case per bridge.
 *
 * `commitPrepared{Skills,Commands,Agents}` answers a leak string only when its
 * final `cleanupStaging` fails, and the ledger pushes that string onto
 * `bridgeWarnings`. RCOV-02 / D-08-12: `InstallLedgerOptions.removalOps` is
 * required and this module constructs nothing, so the arm is reachable from
 * here by handing the ledger a collaborator that faults ONE bridge's staging
 * cleanup and leaves the other two alone.
 *
 * A cleanup leak is a WARNING, not a failure -- the staged bytes are already
 * renamed into place when it fires -- so each case pins that the install still
 * landed and that the faulted bridge's own staged name survived.
 *
 * The bridge under test must have at least one component source: a bridge with
 * nothing to stage prepares a `noop`, and a `noop` commit returns before its
 * cleanup runs at all.
 */
interface FaultedCleanup {
  readonly summary: InstallLedgerSummary;
  /**
   * The staging root the faulted cleanup was actually given. It is
   * `<stagingDir>/<randomUUID()>`, minted inside the prepare call, so the case
   * reads the target the port received rather than predicting it. Exactly one
   * removal under that directory must have been attempted, or the expected
   * message could be built from some other bridge's call.
   *
   * This is a stated trade against
   * the typescript-unit-tests skill's "build expected values
   * independently": the cases interpolate this value into their expected
   * message, so the assertion cannot fail on a wrong path WITHIN the right
   * staging parent. The parent is the part the case can pin and does -- the
   * filter below accepts only a target under the bridge's own staging dir, and
   * only one such target -- while the UUID segment is minted by production and
   * is not predictable from outside it.
   */
  readonly stagingRoot: string;
}

async function installWithFaultedStagingCleanup(
  t: TestContext,
  options: {
    readonly prefix: string;
    readonly components: SeededComponents;
    readonly stagingDir: (locations: ScopedLocations) => string;
  },
): Promise<FaultedCleanup> {
  const environment = await createHermeticEnvironment(t, options.prefix);
  const seeded = await seedPlugin(environment.cwd, { components: options.components });
  const locations = locationsFor("project", environment.cwd);
  const stagingDir = options.stagingDir(locations);
  const removal = createRemovalOpsFake({
    boundary: "memory",
    rmParentErrors: [
      [stagingDir, Object.assign(new Error("staging cleanup denied"), { code: "EACCES" })],
    ],
  });

  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: removal.removalOps,
    env: {},
  });

  assert.ok(ledgerOutcome.kind === "installed");
  const attempted = removal.calls.rm
    .map((call) => call.target)
    .filter((target) => target.startsWith(`${stagingDir}${path.sep}`));
  assert.equal(attempted.length, 1);
  return { summary: ledgerOutcome.summary, stagingRoot: attempted[0] ?? "" };
}

test("surfaces the skills staging cleanup leak and still lands the install", async (t) => {
  // act
  const installed = await installWithFaultedStagingCleanup(t, {
    prefix: "install-outcome-skills-leak-",
    components: { skills: ["alpha"] },
    stagingDir: (locations) => locations.skillsStagingDir,
  });

  // assert
  assert.deepStrictEqual(installed.summary.bridgeWarnings, [
    {
      kind: "hygiene",
      message: `failed to clean up skills staging directory at ${installed.stagingRoot}: staging cleanup denied`,
    },
  ]);
  assert.deepStrictEqual(installed.summary.stagedSkillNames, ["empty-alpha"]);
});

test("surfaces the commands staging cleanup leak and still lands the install", async (t) => {
  // act
  const installed = await installWithFaultedStagingCleanup(t, {
    prefix: "install-outcome-commands-leak-",
    components: { commands: ["beta"] },
    stagingDir: (locations) => locations.commandsStagingDir,
  });

  // assert
  assert.deepStrictEqual(installed.summary.bridgeWarnings, [
    {
      kind: "hygiene",
      message: `failed to clean up commands staging directory at ${installed.stagingRoot}: staging cleanup denied`,
    },
  ]);
  assert.deepStrictEqual(installed.summary.stagedCommandNames, ["empty:beta"]);
});

// The workflows bridge binds its own removal ops rather than taking the
// ledger's, so its staging-cleanup fault is planted on the module the bridge
// reads (`node:fs/promises`) instead of on the injected fake. The `require`
// handle is the same object the bridge's default import resolves to, and the
// sync call republishes the patched binding to its named-import readers.
const filesystemPromises = createRequire(import.meta.url)(
  "node:fs/promises",
) as typeof import("node:fs/promises");

test("surfaces the workflows staging cleanup leak and still lands the install", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-workflows-leak-");
  const seeded = await seedPlugin(environment.cwd, { components: { workflows: ["delta"] } });
  const locations = locationsFor("project", environment.cwd);
  const originalRm = filesystemPromises.rm.bind(filesystemPromises);
  let leakedRoot: string | undefined;
  t.mock.method(filesystemPromises, "rm", async (...args: Parameters<typeof originalRm>) => {
    const target = String(args[0]);
    if (target.startsWith(`${locations.workflowsStagingDir}${path.sep}`)) {
      leakedRoot = target;
      throw Object.assign(new Error("staging cleanup denied"), { code: "EACCES" });
    }

    return originalRm(...args);
  });

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.ok(leakedRoot !== undefined);
  assert.deepStrictEqual(ledgerOutcome.summary.bridgeWarnings, [
    {
      kind: "hygiene",
      message: `failed to clean up workflows staging directory at ${leakedRoot}: staging cleanup denied`,
    },
  ]);
  assert.deepStrictEqual(ledgerOutcome.summary.stagedWorkflowNames, ["empty:delta"]);
});

test("a failed workflows removal during rollback surfaces as its own partial rather than a clean unwind", async (t) => {
  // arrange -- the state commit is what fails, AFTER the workflows phase
  // placed its envelope, so the ledger's reverse walk reaches the workflows
  // undo with a real envelope to unlink; that unlink is the planted fault.
  const environment = await createHermeticEnvironment(t, "install-outcome-workflows-undo-");
  const seeded = await seedPlugin(environment.cwd, { components: { workflows: ["delta"] } });
  const locations = locationsFor("project", environment.cwd);
  const marketplace = seeded.state.marketplaces.marketplace;
  assert.ok(marketplace !== undefined);
  const racedRecord: ExtensionState["marketplaces"][string]["plugins"][string] = {
    provenance: "explicit",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    enabled: true,
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: "/raced/plugin",
    resources: { agents: [], hooks: [], mcpServers: [], prompts: [], skills: [], workflows: [] },
    updatedAt: "2026-01-01T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    version: "raced",
  };
  let pluginReads = 0;
  marketplace.plugins = new Proxy(marketplace.plugins, {
    getOwnPropertyDescriptor(target, property): PropertyDescriptor | undefined {
      if (property === "empty") {
        pluginReads += 1;
        return pluginReads >= 3
          ? { configurable: true, enumerable: true, value: racedRecord, writable: true }
          : undefined;
      }

      return Reflect.getOwnPropertyDescriptor(target, property);
    },
    get(target, property, receiver): unknown {
      return property === "empty" && pluginReads >= 3
        ? racedRecord
        : (Reflect.get(target, property, receiver) as unknown);
    },
  });
  const stuckPath = path.join(locations.workflowsSavedDir, "empty:delta.json");
  const originalUnlink = filesystemPromises.unlink.bind(filesystemPromises);
  t.mock.method(
    filesystemPromises,
    "unlink",
    async (...args: Parameters<typeof originalUnlink>) => {
      if (String(args[0]) === stuckPath) {
        throw Object.assign(new Error("EPERM: operation not permitted"), { code: "EPERM" });
      }

      return originalUnlink(...args);
    },
  );
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert -- the rollback partial wraps the state-commit race; the workflows
  // undo's own failure rides along as the partial, naming the envelope it
  // could not unlink, and the envelope is still on disk.
  await assert.rejects(
    operation,
    (error: unknown) =>
      error instanceof Error &&
      error.cause instanceof Error &&
      error.cause.name === "ConcurrentInstallError",
  );
  assert.deepStrictEqual(await readdir(locations.workflowsSavedDir), ["empty:delta.json"]);
  const partial = capture.rollbackPartials[0];
  assert.strictEqual(partial?.phase, "workflows");
  assert.strictEqual(partial.cause?.name, "WorkflowsUnstageFailureError");
  assert.match(partial.cause.message, /^empty:delta: /);
});

test("PI-14: a workflows undo that meets a symlink on the envelope path rethrows the containment refusal unwrapped", async (t) => {
  // arrange -- the state commit fails after the workflows phase placed its
  // envelope, and a symlink then takes the envelope's place.
  const environment = await createHermeticEnvironment(t, "install-outcome-workflows-undo-link-");
  const seeded = await seedPlugin(environment.cwd, { components: { workflows: ["delta"] } });
  const locations = locationsFor("project", environment.cwd);
  const linkedPath = await locations.workflowArtifactPath("empty:delta");
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  const transaction: InstallLedgerTransaction = {
    runPhases: <C>(phases: readonly Phase<C>[], ctx: C) =>
      runPhases(
        phases.map((phase): Phase<C> => {
          if (phase.name === "workflows") {
            return {
              ...phase,
              do: async (c) => {
                await phase.do(c);
                await rm(linkedPath);
                await symlink("/nonexistent-decoy", linkedPath);
              },
            };
          }

          return phase.name === "state"
            ? { ...phase, do: () => Promise.reject(new Error("state phase failed")) }
            : phase;
        }),
        ctx,
      ),
  };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
    capture,
    transaction,
  );

  // assert -- bare class, not the wrapper, and the refused link stays in place
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof SymlinkRefusedError);
    assert.strictEqual(error.linkPath, linkedPath);
    return true;
  });
  assert.deepStrictEqual(await readdir(locations.workflowsSavedDir), ["empty:delta.json"]);
  assert.deepStrictEqual(capture.rollbackPartials, []);
});

test("a workflows undo that fails without a refusal is kept as a rollback partial", async (t) => {
  // arrange -- the recorded names cannot even be iterated, so the unstage
  // throws something that is not the containment wrapper.
  const environment = await createHermeticEnvironment(t, "install-outcome-workflows-undo-other-");
  const seeded = await seedPlugin(environment.cwd, { components: { workflows: ["delta"] } });
  const locations = locationsFor("project", environment.cwd);
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  const transaction: InstallLedgerTransaction = {
    runPhases: <C>(phases: readonly Phase<C>[], ctx: C) =>
      runPhases(
        phases.map((phase): Phase<C> => {
          if (phase.name === "workflows") {
            return {
              ...phase,
              do: async (c) => {
                await phase.do(c);
                (c as { stagedWorkflowNames: readonly string[] }).stagedWorkflowNames =
                  Object.assign(["empty:delta"], {
                    [Symbol.iterator]: (): never => {
                      throw new Error("names unreadable");
                    },
                  });
              },
            };
          }

          return phase.name === "state"
            ? { ...phase, do: () => Promise.reject(new Error("state phase failed")) }
            : phase;
        }),
        ctx,
      ),
  };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
    capture,
    transaction,
  );

  // assert
  await assert.rejects(operation, /state phase failed/);
  assert.deepStrictEqual(
    capture.rollbackPartials.map((partial) => [partial.phase, partial.msg]),
    [["workflows", "names unreadable"]],
  );
});

/**
 * A transaction whose skills phase runs `afterSkills` once its own `do`
 * resolves and whose commands phase then fails, so the ledger's reverse walk
 * reaches the skills undo over committed skill directories.
 */
function commandsFailAfterSkills(afterSkills: () => Promise<void>): InstallLedgerTransaction {
  return {
    runPhases: <C>(phases: readonly Phase<C>[], ctx: C) =>
      runPhases(
        phases.map((phase): Phase<C> => {
          if (phase.name === "skills") {
            return {
              ...phase,
              do: async (c) => {
                await phase.do(c);
                await afterSkills();
              },
            };
          }

          return phase.name === "commands"
            ? { ...phase, do: () => Promise.reject(new Error("commands phase failed")) }
            : phase;
        }),
        ctx,
      ),
  };
}

function skillsLedgerOptions(cwd: string): InstallLedgerOptions {
  return {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  };
}

function withResolvedHooks(
  hooks: Pick<
    InstallLedgerSummary["resolved"],
    "agentHook" | "skillAgentHook" | "mcpToolHook" | "skillMcpToolHook" | "hooksValue"
  >,
): InstallLedgerTransaction {
  return {
    runPhases: <C>(phases: readonly Phase<C>[], ctx: C) => {
      assert.ok(typeof ctx === "object" && ctx !== null && "resolved" in ctx);
      assert.ok(typeof ctx.resolved === "object" && ctx.resolved !== null);
      Object.assign(ctx.resolved, hooks);
      return runPhases(phases, ctx);
    },
  };
}

function pluginAgentHook() {
  return {
    agentHook: true as const,
    hooksValue: {
      PreToolUse: [{ matcher: "Bash", hooks: [{ type: "agent", prompt: "Check the call." }] }],
    },
  };
}

for (const { name, hooks, skills, pluginHook, skillHook } of [
  {
    name: "a plugin hook",
    hooks: pluginAgentHook(),
    skills: [],
    pluginHook: true,
    skillHook: false,
  },
  {
    name: "a skill hook",
    hooks: { skillAgentHook: true },
    skills: ["scan"],
    pluginHook: false,
    skillHook: true,
  },
  {
    name: "both hook sources",
    hooks: { ...pluginAgentHook(), skillAgentHook: true },
    skills: ["scan"],
    pluginHook: true,
    skillHook: true,
  },
  {
    name: "neither source when staging is empty",
    hooks: { agentHook: true, skillAgentHook: true },
    skills: [],
    pluginHook: false,
    skillHook: false,
  },
] as const) {
  test(`records the agent requirement for ${name}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-agent-hooks-");
    const seeded = await seedPlugin(environment.cwd, { components: { skills } });

    // act
    const ledger = await runInstallLedger(
      seeded.state,
      locationsFor("project", environment.cwd),
      skillsLedgerOptions(environment.cwd),
      undefined,
      withResolvedHooks(hooks),
    );

    // assert
    assert.strictEqual(ledger.kind, "installed");
    const record = seeded.state.marketplaces.marketplace?.plugins.empty;
    assert.ok(record !== undefined);
    for (const inventory of [record, ledger.summary]) {
      assert.strictEqual(Object.hasOwn(inventory, "agentHook"), pluginHook);
      assert.strictEqual(Object.hasOwn(inventory, "skillAgentHook"), skillHook);
      assert.strictEqual(inventory.agentHook, pluginHook ? true : undefined);
      assert.strictEqual(inventory.skillAgentHook, skillHook ? true : undefined);
      assert.deepStrictEqual(
        inventory.hookEntries,
        pluginHook ? [{ event: "PreToolUse", matcher: "Bash" }] : [],
      );
    }

    assert.strictEqual(Object.hasOwn(record, "forkCount"), false);
    assert.strictEqual(ledger.summary.forkCount, 0);
    assert.deepStrictEqual(installedPluginOutcome(ledger.summary, [], false), {
      status: "installed",
      version: "0.0.1",
      declaresAgents: pluginHook || skillHook,
      declaresMcp: false,
      declaresWorkflows: false,
      resourcesChanged: skills.length > 0,
    });
  });
}

function pluginMcpToolHook() {
  return {
    mcpToolHook: true as const,
    hooksValue: {
      PreToolUse: [
        { matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] },
      ],
    },
  };
}

const HOOK_FACTS = ["mcpToolHook", "skillMcpToolHook", "agentHook", "skillAgentHook"] as const;

for (const { name, hooks, skills, facts } of [
  {
    name: "a plugin hook, which commits apart from a staged skill",
    hooks: pluginMcpToolHook(),
    skills: ["scan"],
    facts: ["mcpToolHook"],
  },
  {
    name: "a skill hook",
    hooks: { skillMcpToolHook: true },
    skills: ["scan"],
    facts: ["skillMcpToolHook"],
  },
  {
    name: "both hook sources",
    hooks: { ...pluginMcpToolHook(), skillMcpToolHook: true },
    skills: ["scan"],
    facts: ["mcpToolHook", "skillMcpToolHook"],
  },
  {
    name: "neither source when staging is empty",
    hooks: { mcpToolHook: true, skillMcpToolHook: true },
    skills: [],
    facts: [],
  },
  {
    name: "a plugin hook beside an agent hook",
    hooks: { ...pluginMcpToolHook(), agentHook: true },
    skills: [],
    facts: ["mcpToolHook", "agentHook"],
  },
] as const) {
  test(`D-RG14-04: records the MCP tool hook of ${name}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-mcp-tool-hooks-");
    const seeded = await seedPlugin(environment.cwd, { components: { skills } });

    // act
    const ledger = await runInstallLedger(
      seeded.state,
      locationsFor("project", environment.cwd),
      skillsLedgerOptions(environment.cwd),
      undefined,
      withResolvedHooks(hooks),
    );

    // assert
    assert.strictEqual(ledger.kind, "installed");
    const record = seeded.state.marketplaces.marketplace?.plugins.empty;
    assert.ok(record !== undefined);
    for (const inventory of [record, ledger.summary]) {
      assert.deepStrictEqual(
        HOOK_FACTS.filter((fact) => Object.hasOwn(inventory, fact)),
        facts,
      );
      assert.ok(facts.every((fact) => inventory[fact] === true));
    }

    assert.strictEqual(record.compatibility.installable, true);
    assert.deepStrictEqual(record.compatibility.unsupported, []);
  });
}

test("D-RG14-04: under Pi's built-in MCP the summary drops the MCP tool hook and the record does not", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-mcp-tool-hooks-builtin-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["scan"] } });

  // act
  const ledger = await runInstallLedger(
    seeded.state,
    locationsFor("project", environment.cwd),
    {
      ...skillsLedgerOptions(environment.cwd),
      run: runWithSoftDeps({
        piSubagentsLoaded: false,
        mcpImplementation: "builtin",
        workflowEngineLoaded: false,
      }),
    },
    undefined,
    withResolvedHooks(pluginMcpToolHook()),
  );

  // assert
  assert.strictEqual(ledger.kind, "installed");
  assert.deepStrictEqual(ledger.summary.resolved.unsupported, ["hooks"]);
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.strictEqual(record?.mcpToolHook, true);
  assert.deepStrictEqual(
    { installable: record.compatibility.installable, kinds: record.compatibility.unsupported },
    { installable: true, kinds: [] },
  );
});

test("a failed install commit leaves the old record without either agent requirement", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-agent-hooks-rollback-");
  const seeded = await seedPlugin(environment.cwd, {
    preinstalled: true,
    components: { skills: ["scan"] },
  });
  const plugins = seeded.state.marketplaces.marketplace?.plugins;
  assert.ok(plugins !== undefined);
  const previous = structuredClone(plugins);
  Object.freeze(plugins);
  const locations = locationsFor("project", environment.cwd);

  // act
  const install = runInstallLedger(
    seeded.state,
    locations,
    { ...skillsLedgerOptions(environment.cwd), allowExistingRecord: true },
    undefined,
    withResolvedHooks({ ...pluginAgentHook(), skillAgentHook: true }),
  );

  // assert
  await assert.rejects(install, /Cannot redefine property: empty/);
  assert.deepStrictEqual(plugins, previous);
  await assert.rejects(readFile(path.join(locations.skillsTargetDir, "empty-scan", "SKILL.md")), {
    code: "ENOENT",
  });
  await assert.rejects(readFile(path.join(locations.hooksDir, "empty", "hooks.json")), {
    code: "ENOENT",
  });
});

test("D-RG6-07: an install sums the fork counts of its skills and commands into the summary and the record", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-fork-count-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["plain"] } });
  await mkdir(path.join(seeded.pluginRoot, "skills", "scan"), { recursive: true });
  await writeFile(
    path.join(seeded.pluginRoot, "skills", "scan", "SKILL.md"),
    "---\nname: scan\ncontext: fork\n---\nScan.\n",
  );
  await mkdir(path.join(seeded.pluginRoot, "commands"), { recursive: true });
  await writeFile(
    path.join(seeded.pluginRoot, "commands", "plan.md"),
    "---\ndescription: Plans.\ncontext: fork\n---\nPlan.\n",
  );
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
  );

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.strictEqual(ledgerOutcome.summary.forkCount, 2);
  assert.strictEqual(seeded.state.marketplaces.marketplace?.plugins.empty?.forkCount, 2);
});

test("GEN-01: an install whose skills and commands fork nothing writes no fork count", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-no-fork-count-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { skills: ["plain"], commands: ["tidy"] },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
  );

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.strictEqual(ledgerOutcome.summary.forkCount, 0);
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.ok(record !== undefined);
  assert.strictEqual(Object.hasOwn(record, "forkCount"), false);
});

test("D-PL6-20: a skills undo that cannot remove a skill names its directory as the leak", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-skills-undo-leak-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha", "beta"] } });
  const locations = locationsFor("project", environment.cwd);
  const stuckDir = path.join(locations.skillsTargetDir, "empty-beta");
  const removalDenied = "EACCES: permission denied, rm 'empty-beta'";
  let undoing = false;
  const originalRm = filesystemPromises.rm.bind(filesystemPromises);
  t.mock.method(filesystemPromises, "rm", async (...args: Parameters<typeof originalRm>) => {
    if (undoing && String(args[0]) === stuckDir) {
      throw Object.assign(new Error(removalDenied), { code: "EACCES" });
    }

    return originalRm(...args);
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  const transaction = commandsFailAfterSkills(() => {
    undoing = true;
    return Promise.resolve();
  });

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
    capture,
    transaction,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.strictEqual(error.message, "commands phase failed");
    return true;
  });
  assert.deepStrictEqual(capture.rollbackPartials, [
    {
      phase: "skills",
      msg: removalDenied,
      cause: new ManualRecoveryError(removalDenied, [stuckDir]),
    },
  ]);
  assert.deepStrictEqual(await readdir(locations.skillsTargetDir), ["empty-beta"]);
});

test("D-PL6-20: a skills undo keeps the removal failure's own cause under the leak list", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-skills-undo-cause-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha", "beta"] } });
  const locations = locationsFor("project", environment.cwd);
  const stuckDir = path.join(locations.skillsTargetDir, "empty-beta");
  const removalDenied = "EACCES: permission denied, rm 'empty-beta'";
  const rootCause = new Error("root cause");
  let undoing = false;
  const originalRm = filesystemPromises.rm.bind(filesystemPromises);
  t.mock.method(filesystemPromises, "rm", async (...args: Parameters<typeof originalRm>) => {
    if (undoing && String(args[0]) === stuckDir) {
      throw Object.assign(new Error(removalDenied, { cause: rootCause }), { code: "EACCES" });
    }

    return originalRm(...args);
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  const transaction = commandsFailAfterSkills(() => {
    undoing = true;
    return Promise.resolve();
  });

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
    capture,
    transaction,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof Error);
    assert.strictEqual(error.message, "commands phase failed");
    return true;
  });
  const partial = capture.rollbackPartials[0]?.cause;
  assert.ok(partial instanceof ManualRecoveryError);
  assert.deepStrictEqual(partial.leaks, [stuckDir]);
  assert.strictEqual(partial.cause, rootCause);
});

test("D-PL6-20: a skills undo that fails but leaves no directory passes the failure through", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-skills-undo-clean-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha"] } });
  const locations = locationsFor("project", environment.cwd);
  const stagedDir = path.join(locations.skillsTargetDir, "empty-alpha");
  const removalDenied = "EIO: i/o error, rm 'empty-alpha'";
  let undoing = false;
  const originalRm = filesystemPromises.rm.bind(filesystemPromises);
  t.mock.method(filesystemPromises, "rm", async (...args: Parameters<typeof originalRm>) => {
    await originalRm(...args);

    if (undoing && String(args[0]) === stagedDir) {
      throw Object.assign(new Error(removalDenied), { code: "EIO" });
    }
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  const transaction = commandsFailAfterSkills(() => {
    undoing = true;
    return Promise.resolve();
  });

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
    capture,
    transaction,
  );

  // assert
  await assert.rejects(operation, /commands phase failed/);
  assert.strictEqual(capture.rollbackPartials.length, 1);
  const cause = capture.rollbackPartials[0]?.cause;
  assert.ok(cause instanceof Error);
  assert.ok(!(cause instanceof ManualRecoveryError));
  assert.strictEqual(cause.message, removalDenied);
});

test("D-PL6-20: a skills undo keeps the unstage failure when probing the leftovers fails", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-skills-undo-probe-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha"] } });
  const locations = locationsFor("project", environment.cwd);
  const stagedDir = path.join(locations.skillsTargetDir, "empty-alpha");
  const removalDenied = "EIO: i/o error, rm 'empty-alpha'";
  let undoing = false;
  let removalFailed = false;
  const originalRm = filesystemPromises.rm.bind(filesystemPromises);
  const originalLstat = filesystemPromises.lstat.bind(filesystemPromises);
  t.mock.method(filesystemPromises, "rm", async (...args: Parameters<typeof originalRm>) => {
    if (undoing && String(args[0]) === stagedDir) {
      removalFailed = true;
      throw Object.assign(new Error(removalDenied), { code: "EIO" });
    }

    return originalRm(...args);
  });
  t.mock.method(filesystemPromises, "lstat", async (...args: Parameters<typeof originalLstat>) => {
    if (removalFailed && String(args[0]) === stagedDir) {
      throw Object.assign(new Error("EACCES: permission denied, lstat"), { code: "EACCES" });
    }

    return originalLstat(...args);
  });
  syncBuiltinESMExports();
  t.after(() => {
    t.mock.restoreAll();
    syncBuiltinESMExports();
  });
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  const transaction = commandsFailAfterSkills(() => {
    undoing = true;
    return Promise.resolve();
  });

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
    capture,
    transaction,
  );

  // assert
  await assert.rejects(operation, /commands phase failed/);
  assert.strictEqual(capture.rollbackPartials[0]?.msg, removalDenied);
});

test("PI-14: a skills undo that meets a symlink rethrows the containment refusal unwrapped", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-skills-undo-symlink-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha"] } });
  const locations = locationsFor("project", environment.cwd);
  const stagedDir = path.join(locations.skillsTargetDir, "empty-alpha");
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  const transaction = commandsFailAfterSkills(async () => {
    await rm(stagedDir, { recursive: true });
    await symlink("/nonexistent-decoy", stagedDir);
  });

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    skillsLedgerOptions(environment.cwd),
    capture,
    transaction,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PathContainmentError);
    return true;
  });
  assert.deepStrictEqual(capture.rollbackPartials, []);
});

test("surfaces the agents staging cleanup leak and still lands the install", async (t) => {
  // act
  const installed = await installWithFaultedStagingCleanup(t, {
    prefix: "install-outcome-agents-leak-",
    components: { agents: ["gamma"] },
    stagingDir: (locations) => locations.agentsStagingDir,
  });

  // assert
  assert.deepStrictEqual(installed.summary.bridgeWarnings, [
    {
      kind: "hygiene",
      message: `failed to clean up agents staging directory at ${installed.stagingRoot}: staging cleanup denied`,
    },
  ]);
  assert.deepStrictEqual(installed.summary.stagedAgentNames, ["pi-claude-marketplace-empty-gamma"]);
});

/**
 * The preflight's three refusals and its two adoption arms. All five run
 * BEFORE the ledger, so each is observed as the ledger's own throw or as the
 * state mutation it made on the way through, not as a notification row --
 * `install-flow.ts` owns the rendering and keeps its own cases for it.
 */
test("throws already-installed when a target-scope record exists and the caller did not opt in", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-already-");
  const seeded = await seedPlugin(environment.cwd, { preinstalled: true });
  const locations = locationsFor("project", environment.cwd);

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PluginShapeError);
    assert.deepStrictEqual(error.shape, {
      kind: "already-installed",
      marketplace: "marketplace",
      plugin: "empty",
    });
    assert.equal(
      error.message,
      'Plugin "empty" is already installed in marketplace "marketplace".',
    );
    return true;
  });
  // The refusal is a precondition, not a rollback: the recorded row is the one
  // the fixture seeded, untouched.
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty?.version, "recorded");
});

for (const marketplaceScope of ["project", "user"] as const) {
  for (const target of ["empty", null]) {
    test(`rejects an old name mapped to ${target} in the ${marketplaceScope} catalog`, async (t) => {
      // arrange
      const environment = await createHermeticEnvironment(t, "install-renames-");
      const seeded = await seedPlugin(environment.cwd, {
        marketplaceScope,
        renames: { ghost: target },
      });
      const locations = locationsFor("project", environment.cwd);

      // act
      const operation = runInstallLedger(seeded.state, locations, {
        ...projectInstallOptions(environment.cwd),
        plugin: "ghost",
      });

      // assert
      await assert.rejects(operation, (error: unknown) => {
        assert.ok(error instanceof PluginShapeError);
        assert.deepStrictEqual(error.shape, {
          kind: "not-in-manifest",
          plugin: "ghost",
          marketplace: "marketplace",
          ...(target === null ? {} : { renamedTo: "empty" }),
        });
        return true;
      });
    });
  }
}

test("throws not-in-manifest for a plugin the cached manifest does not carry", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-not-in-manifest-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "ghost",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PluginShapeError);
    assert.deepStrictEqual(error.shape, {
      kind: "not-in-manifest",
      marketplace: "marketplace",
      plugin: "ghost",
    });
    assert.equal(error.message, 'Plugin "ghost" not found in marketplace "marketplace".');
    return true;
  });
  assert.deepStrictEqual(seeded.state.marketplaces.marketplace?.plugins, {});
});

/** The add seam's `record`, as a case stubs it. */
type RecordMarketplace = NonNullable<InstallLedgerOptions["marketplaceAdd"]>["record"];

/**
 * A `marketplaceAdd` seam around a stubbed `record`. Its `settle` belongs to
 * the lock owner after a save, so the ledger body must never call it.
 */
function marketplaceAddSeam(
  record: RecordMarketplace,
): NonNullable<InstallLedgerOptions["marketplaceAdd"]> {
  return { record, settle: () => Promise.reject(new Error("the ledger body never settles")) };
}

/** The ledger options of a project-target install of `empty@marketplace`. */
function projectInstallOptions(cwd: string): InstallLedgerOptions {
  return {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  };
}

test("D-PL5-28: installing from a marketplace recorded under a reserved name from a path source fails and writes nothing", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-reserved-name-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceName: "claude-plugins-official" });
  const locations = locationsFor("project", environment.cwd);
  const stateBefore = await readFile(locations.stateJsonPath, "utf8");

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    marketplace: "claude-plugins-official",
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof ReservedMarketplaceNameError);
    assert.equal(
      error.message,
      "Marketplace \"claude-plugins-official\" is registered from an untrusted source: The name 'claude-plugins-official' is reserved for official Anthropic marketplaces and can only be used with GitHub sources from the 'anthropics' organization. To fix it, remove the marketplace and re-add it from the official source.",
    );
    return true;
  });
  assert.deepStrictEqual(seeded.state.marketplaces["claude-plugins-official"]?.plugins, {});
  assert.equal(await readFile(locations.stateJsonPath, "utf8"), stateBefore);
});

test("D-PL5-32: installing a relative entry of a hosted marketplace fails as not installable and writes nothing", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-hosted-relative-");
  const catalogUrl = "https://h.example/acme/tools/marketplace.json";
  const seeded = await seedPlugin(environment.cwd, {
    marketplaceSource: { kind: "hosted", raw: catalogUrl, url: catalogUrl },
  });
  const locations = locationsFor("project", environment.cwd);
  const stateBefore = await readFile(locations.stateJsonPath, "utf8");

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    projectInstallOptions(environment.cwd),
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PluginShapeError);
    assert.deepStrictEqual(error.shape, {
      kind: "not-installable",
      plugin: "empty",
      reasons: [
        "its marketplace entry path does not stay inside the marketplace directory (an absolute, climbing, network-shaped, backslash-containing or link-traversing entry, an entry of a fetched marketplace that resolves or opens outside its tree \u2014 or a relative entry in a url-catalog marketplace, which has no local directory)",
      ],
      partialable: false,
      unsupportedKinds: [],
    });
    return true;
  });
  assert.deepStrictEqual(seeded.state.marketplaces.marketplace?.plugins, {});
  assert.equal(await readFile(locations.stateJsonPath, "utf8"), stateBefore);
});

test("CMP-3 / LAYER-07: a project install adds the user-scope marketplace to the project and installs from the project record", async (t) => {
  // arrange: the user record's tree carries version 0.0.1, and the project
  // record the add writes points at a second tree carrying 0.0.2.
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const projectTree = await seedPlugin(path.join(environment.cwd, "project-tree"), {
    pluginJson: { version: "0.0.2" },
  });
  const projectRecord = projectTree.state.marketplaces.marketplace;
  assert.ok(projectRecord !== undefined, "the fixture records the marketplace it seeds");
  const userLocations = locationsFor("user", environment.cwd);
  const userStateBefore = await loadState(userLocations.extensionRoot);
  const locations = locationsFor("project", environment.cwd);
  const cloneDir = path.join(locations.extensionRoot, "sources", "marketplace");
  const recordCalls: Array<Parameters<RecordMarketplace>[0]> = [];
  const addedMarketplaces: NonNullable<InstallLedgerOptions["addedMarketplaces"]> = [];
  const options = projectInstallOptions(environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ...options,
    addedMarketplaces,
    marketplaceAdd: marketplaceAddSeam((args) => {
      recordCalls.push(args);
      args.state.marketplaces.marketplace = { ...projectRecord, plugins: {} };
      return Promise.resolve({ name: "marketplace", cloneDir });
    }),
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.version, "0.0.2");
  assert.equal(ledgerOutcome.summary.resolved.pluginRoot, projectTree.pluginRoot);
  // D-SG-27: the add takes no credential, sign-in, or notification option,
  // because its bundle depends on the source's address alone.
  assert.deepStrictEqual(recordCalls, [
    {
      state: seeded.state,
      locations,
      source: { kind: "path", raw: "./marketplace", logical: "./marketplace" },
      cwd: environment.cwd,
      removalOps: options.removalOps,
    },
  ]);
  assert.deepStrictEqual(addedMarketplaces, [
    { marketplace: "marketplace", rawSource: "./marketplace", cloneDir },
  ]);
  assert.equal(
    seeded.state.marketplaces.marketplace?.marketplaceRoot,
    projectRecord.marketplaceRoot,
  );
  assert.deepStrictEqual(Object.keys(seeded.state.marketplaces.marketplace?.plugins ?? {}), [
    "empty",
  ]);
  assert.deepStrictEqual(await loadState(userLocations.extensionRoot), userStateBefore);
});

test("D-SG-22 / D-MF-04: the target-scope add keeps its clone note under the marketplace's name in the command's collector", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-note-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const projectTree = await seedPlugin(path.join(environment.cwd, "project-tree"));
  const projectRecord = projectTree.state.marketplaces.marketplace;
  assert.ok(projectRecord !== undefined, "the fixture records the marketplace it seeds");
  const locations = locationsFor("project", environment.cwd);
  const cloneDir = path.join(locations.extensionRoot, "sources", "marketplace");
  const transportContext = defaultPluginTransportContext({ CLAUDE_CODE_PLUGIN_PREFER_HTTPS: "1" });
  const note = { note: "via-https", url: "https://github.com/acme/marketplace.git" } as const;

  // act
  await runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    transportContext,
    marketplaceAdd: marketplaceAddSeam((args) => {
      args.cloneNotes?.record(args.source.raw, note);
      args.state.marketplaces.marketplace = { ...projectRecord, plugins: {} };
      return Promise.resolve({ name: "marketplace", cloneDir });
    }),
  });

  // assert
  assert.deepStrictEqual(
    {
      marketplace: transportContext.notes.noteFor("marketplace"),
      source: transportContext.notes.noteFor("./marketplace"),
    },
    { marketplace: note, source: undefined },
  );
});

test("CMP-3 / LAYER-07: an add that records another marketplace name fails before any phase and keeps the clone listed", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-name-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const locations = locationsFor("project", environment.cwd);
  const cloneDir = path.join(locations.extensionRoot, "sources", "renamed");
  const addedMarketplaces: NonNullable<InstallLedgerOptions["addedMarketplaces"]> = [];
  const transaction = { runPhases: t.mock.fn(runPhases) };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ...projectInstallOptions(environment.cwd),
      addedMarketplaces,
      marketplaceAdd: marketplaceAddSeam((args) => {
        args.state.marketplaces.renamed = {
          name: "renamed",
          scope: "project",
          source: pathSource("./marketplace"),
          addedFromCwd: environment.cwd,
          manifestPath: path.join(cloneDir, ".claude-plugin", "marketplace.json"),
          marketplaceRoot: cloneDir,
          lastSuccessfulManifest: JSON.stringify({
            name: "renamed",
            owner: { name: "fixtures" },
            plugins: [],
          }),
          plugins: {},
        };
        return Promise.resolve({ name: "renamed", cloneDir });
      }),
    },
    undefined,
    transaction,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof InvalidMarketplaceManifestError);
    assert.equal(
      error.message,
      'Marketplace source "./marketplace" declares the marketplace "renamed", not "marketplace".',
    );
    return true;
  });
  assert.deepStrictEqual(addedMarketplaces, [
    { marketplace: "renamed", rawSource: "./marketplace", cloneDir },
  ]);
  assert.deepStrictEqual(Object.keys(seeded.state.marketplaces), ["renamed"]);
  assert.equal(transaction.runPhases.mock.callCount(), 0);
});

test("CMP-3 / LAYER-07: an add that throws propagates its error and writes no project record", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-throw-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const locations = locationsFor("project", environment.cwd);
  const addedMarketplaces: NonNullable<InstallLedgerOptions["addedMarketplaces"]> = [];
  const transaction = { runPhases: t.mock.fn(runPhases) };
  const addError = new Error("clone failed");

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ...projectInstallOptions(environment.cwd),
      addedMarketplaces,
      marketplaceAdd: marketplaceAddSeam(() => Promise.reject(addError)),
    },
    undefined,
    transaction,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => error === addError);
  assert.deepStrictEqual(seeded.state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
  assert.deepStrictEqual(addedMarketplaces, []);
  assert.equal(transaction.runPhases.mock.callCount(), 0);
});

test("CMP-3 / WR-04: an add failure the add classifies carries its reason and a path-free cause", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-stale-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const locations = locationsFor("project", environment.cwd);
  const cloneDir = path.join(locations.extensionRoot, "sources", "marketplace");

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    marketplaceAdd: marketplaceAddSeam(() =>
      Promise.reject(new StaleSourceCloneError(cloneDir, "marketplace")),
    ),
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof InstallMarketplaceAddError);
    assert.deepStrictEqual(
      { reason: error.reason, message: error.message, cause: error.cause },
      { reason: "stale clone", message: "stale source clone at marketplace", cause: undefined },
    );
    return true;
  });
  assert.deepStrictEqual(seeded.state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
});

test("CMP-3 / D-SG-31: an add that meets an authentication challenge carries its reason, remedy, and git's output", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-auth-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const locations = locationsFor("project", environment.cwd);
  const challenge = new GitCommandError(
    { kind: "https-auth", detail: "no-credential" },
    {
      operation: "clone --depth",
      exitCode: 128,
      stderr:
        `Cloning into '${path.join(locations.extensionRoot, "sources-staging", "9b2f0c1e")}'...\n` +
        "fatal: could not read Username for 'https://127.0.0.1:1': terminal prompts disabled",
      remote: { url: "https://127.0.0.1:1/acme/tools.git", gitHub: false },
    },
  );

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    marketplaceAdd: marketplaceAddSeam(() => Promise.reject(challenge)),
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof InstallMarketplaceAddError);
    assert.deepStrictEqual(
      { reason: error.reason, cause: serializeCauseChain(error) },
      {
        reason: "authentication required",
        cause: {
          causeChain: [
            "git clone --depth failed: https-auth, exit code 128",
            "HTTPS authentication with 127.0.0.1:1 failed. Make sure that your git credential " +
              "helper has a valid credential for 127.0.0.1:1, for example a personal access " +
              "token. This extension runs git with terminal prompts and askpass programs turned " +
              "off, and it tells credential helpers not to prompt. So git can only use a " +
              "credential that it gets without asking you, such as one that a credential helper " +
              "already holds.",
            "git printed: Cloning into '9b2f0c1e'...; fatal: could not read Username for " +
              "'https://127.0.0.1:1': terminal prompts disabled",
          ],
          truncated: false,
        },
      },
    );
    return true;
  });
  assert.deepStrictEqual(seeded.state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
});

test("CMP-3 / LAYER-07: a user record whose source the add refuses fails as an unsupported source", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-unsupported-");
  const seeded = await seedPlugin(environment.cwd, {
    marketplaceScope: "user",
    marketplaceSource: { kind: "unknown", raw: "not a source", reason: "unclassified" },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    marketplaceAdd: marketplaceAddSeam(() =>
      Promise.reject(new Error("a refused source is never recorded")),
    ),
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof UnsupportedSourceError);
    assert.equal(
      error.message,
      'Cannot add marketplace from "not a source": non-relative string source not a source cannot be classified',
    );
    return true;
  });
  assert.deepStrictEqual(seeded.state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
});

test("CMP-3 / LAYER-07: a plugin the user record's manifest does not list fails before the add", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-unlisted-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const locations = locationsFor("project", environment.cwd);

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    plugin: "ghost",
    marketplaceAdd: marketplaceAddSeam(() =>
      Promise.reject(new Error("an unlisted plugin adds no marketplace")),
    ),
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PluginShapeError);
    assert.deepStrictEqual(error.shape, {
      kind: "not-in-manifest",
      plugin: "ghost",
      marketplace: "marketplace",
    });
    return true;
  });
  assert.deepStrictEqual(seeded.state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
});

test("CMP-3 / LAYER-07: an install with no list of added marketplaces still installs through the add", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-cmp3-nolist-");
  const seeded = await seedPlugin(environment.cwd, { marketplaceScope: "user" });
  const userRecord = (await loadState(locationsFor("user", environment.cwd).extensionRoot))
    .marketplaces.marketplace;
  assert.ok(userRecord !== undefined, "the fixture records the marketplace it seeds");
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    marketplaceAdd: marketplaceAddSeam((args) => {
      args.state.marketplaces.marketplace = { ...userRecord, scope: "project" };
      return Promise.resolve({ name: "marketplace" });
    }),
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.version, "0.0.1");
  assert.deepStrictEqual(Object.keys(seeded.state.marketplaces.marketplace?.plugins ?? {}), [
    "empty",
  ]);
});

test("flags binaries as unsupported when the marketplace is an official one", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-official-");
  const seeded = await seedPlugin(environment.cwd, {
    marketplaceName: "claude-plugins-official",
    marketplaceSource: {
      kind: "github",
      raw: "anthropics/claude-plugins-official",
      owner: "anthropics",
      repo: "claude-plugins-official",
    },
    pluginJson: { binaries: { tool: "https://example.com/tool" } },
  });
  await mkdir(path.join(seeded.pluginRoot, "skills"));
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "claude-plugins-official",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    partial: true,
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.resolved.state, "partially-available");
  assert.deepStrictEqual(
    ledgerOutcome.summary.resolved.state === "partially-available"
      ? ledgerOutcome.summary.resolved.unsupported
      : undefined,
    ["binaries"],
  );
});

test("--partial admits the partially-available arm the default gate refuses", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-partial-");
  const seeded = await seedPlugin(environment.cwd, {
    // D-64-06: declaring experimental kinds beside the supported `skills`
    // folder drives `resolveStrict` to the `partially-available` arm without
    // any structural defect.
    pluginJson: { experimental: { themes: "./themes", monitors: "./monitors.json" } },
  });
  await mkdir(path.join(seeded.pluginRoot, "skills"));
  const locations = locationsFor("project", environment.cwd);
  const options = {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project" as const,
    consentView: "none" as const,
    removalOps: createRemovalOps(),
    env: {},
  };

  // act
  const blocked = runInstallLedger(seeded.state, locations, options);

  // assert
  await assert.rejects(blocked, (error: unknown) => {
    assert.ok(error instanceof PluginShapeError);
    assert.equal(error.shape.kind, "not-installable");
    return true;
  });

  // act: the same fixture with the widened gate
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ...options,
    partial: true,
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.resolved.state, "partially-available");
  // INV-1 / D-66-01: a partial install persists the REAL compatibility, so a
  // later backfill can promote the record when the supported set grows.
  assert.equal(
    seeded.state.marketplaces.marketplace?.plugins.empty?.compatibility.installable,
    false,
  );
});

test("collects the per-source frontmatter degrade records from the skills and commands bridges", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-degraded-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { malformedSkills: ["bad-skill"], malformedCommands: ["bad-command"] },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  // SKILL-01 / CMD-01 / WARN-01: a malformed source is a DEGRADE, not a
  // failure, and the ledger tags each record with the bridge that produced it
  // so the row can name the kinds it degraded.
  assert.deepStrictEqual(
    ledgerOutcome.summary.frontmatterDegradations.map((record) => record.kind),
    ["skill", "command"],
  );
  assert.deepStrictEqual(ledgerOutcome.summary.stagedSkillNames, ["empty-bad-skill"]);
  assert.deepStrictEqual(ledgerOutcome.summary.stagedCommandNames, ["empty:bad-command"]);
});

test("AS-7: a retired foreign agent target is preserved while a distinct agent installs", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-agent-foreign-");
  const seeded = await seedPlugin(environment.cwd, { components: { agents: ["new-gamma"] } });
  const locations = locationsFor("project", environment.cwd);
  const generatedName = "pi-claude-marketplace-empty-gamma";
  await mkdir(locations.agentsDir, { recursive: true });
  // No ownership marker in the body, so the bridge refuses to overwrite it.
  await writeFile(
    path.join(locations.agentsDir, `${generatedName}.md`),
    "---\nname: foreign\n---\n\nNo marker.\n",
  );
  await writeFile(
    locations.agentsIndexPath,
    JSON.stringify({
      schemaVersion: 1,
      agents: [
        {
          plugin: "empty",
          marketplace: "marketplace",
          sourceAgent: "gamma",
          generatedName,
          sourcePath: path.join(seeded.pluginRoot, "agents", "gamma.md"),
          targetPath: path.join(locations.agentsDir, `${generatedName}.md`),
          sourceHash: "seeded",
          droppedFields: [],
          droppedTools: [],
          warnings: [],
          ...sameGrantForms(PLAIN_BLOCK),
        },
      ],
    }),
  );

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.agentForeignFailures, [
    {
      generatedName,
      reason: `target ${path.join(locations.agentsDir, `${generatedName}.md`)} is missing the generated marker`,
    },
  ]);
  assert.deepStrictEqual(ledgerOutcome.summary.stagedAgentNames, [
    "pi-claude-marketplace-empty-new-gamma",
  ]);
  assert.strictEqual(
    await readFile(path.join(locations.agentsDir, `${generatedName}.md`), "utf8"),
    "---\nname: foreign\n---\n\nNo marker.\n",
  );
  // AS-7: the install SUCCEEDED. A preserved foreign row is the user's problem
  // to resolve by hand, not a reason to unwind the plugin around it.
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty?.enabled, true);
});

const SESSION_START_HOOKS = {
  hooks: { SessionStart: [{ hooks: [{ type: "command", command: "echo hi" }] }] },
};

test("writes the hooks config and records the plugin's hooks slug on the state row", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-hooks-");
  const seeded = await seedPlugin(environment.cwd, {
    hooksJson: SESSION_START_HOOKS,
    pluginJson: { name: "tools" },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  // LIFE-01 / HSRC-05: the phase writes the resolver's supported subset
  // through the bridge's per-plugin slot.
  const written: unknown = JSON.parse(
    await readFile(path.join(locations.hooksDir, "empty", "hooks.json"), "utf8"),
  );
  assert.deepStrictEqual(written, SESSION_START_HOOKS.hooks);
  // D-100-01 / HOOK-02 / D-57-01: the record describes the hooks the install
  // materialized and carries the plugin id as its hooks-container slug, so a
  // later `info` need not read the config back off disk.
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.strictEqual(record?.manifestName, "tools");
  assert.deepStrictEqual(record?.resources.hooks, ["empty"]);
  assert.deepStrictEqual(
    record?.hookEntries?.map((entry) => entry.event),
    ["SessionStart"],
  );
  // HMAT-01: the summary carries the staged entries for the row composers.
  assert.deepStrictEqual(ledgerOutcome.summary.hookEntries, [{ event: "SessionStart" }]);
});

function captureDebugLines(t: TestContext): string[] {
  const previousDebug = process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
  t.after(() => {
    if (previousDebug === undefined) {
      delete process.env.PI_CLAUDE_MARKETPLACE_DEBUG;
    } else {
      process.env.PI_CLAUDE_MARKETPLACE_DEBUG = previousDebug;
    }
  });
  process.env.PI_CLAUDE_MARKETPLACE_DEBUG = "1";
  const debugLines: string[] = [];
  t.mock.method(console, "error", (line: unknown) => {
    debugLines.push(String(line));
  });
  return debugLines;
}

function runEmptyPluginLedger(
  state: ExtensionState,
  locations: ScopedLocations,
  cwd: string,
): ReturnType<typeof runInstallLedger> {
  return runInstallLedger(state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });
}

test("HTYP-01: the hooks phase logs each type mismatch and stages no hooks file for a mismatch-only plugin", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-htyp01-");
  const seeded = await seedPlugin(environment.cwd, {
    hooksJson: {
      hooks: {
        SessionStart: [
          { hooks: [{ type: "prompt", prompt: "Check the session." }] },
          { matcher: "startup", hooks: [{ type: "agent", prompt: "Check again." }] },
        ],
      },
    },
  });
  const locations = locationsFor("project", environment.cwd);
  const debugLines = captureDebugLines(t);

  // act
  const ledgerOutcome = await runEmptyPluginLedger(seeded.state, locations, environment.cwd);

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.deepStrictEqual(debugLines, [
    '[hooks] empty: hook on SessionStart of type "prompt" will not run: ' +
      "Claude Code does not run prompt hooks on SessionStart",
    '[hooks] empty: hook on SessionStart (matcher "startup") of type "agent" will not run: ' +
      "Claude Code does not run agent hooks on SessionStart",
  ]);
  await assert.rejects(readdir(path.join(locations.hooksDir, "empty")), { code: "ENOENT" });
  assert.deepStrictEqual(seeded.state.marketplaces.marketplace?.plugins.empty?.resources.hooks, []);
});

test("HEVT-02: the hooks phase logs each matcher mismatch after the type mismatches and stages the hook", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-hevt02-");
  const switchGroup = { matcher: "opus", hooks: [{ type: "command", command: "echo switch" }] };
  const seeded = await seedPlugin(environment.cwd, {
    hooksJson: {
      hooks: {
        SessionStart: [{ hooks: [{ type: "prompt", prompt: "Check the session." }] }],
        PostModelSwitch: [switchGroup],
      },
    },
  });
  const locations = locationsFor("project", environment.cwd);
  const debugLines = captureDebugLines(t);

  // act
  const ledgerOutcome = await runEmptyPluginLedger(seeded.state, locations, environment.cwd);

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.deepStrictEqual(debugLines, [
    '[hooks] empty: hook on SessionStart of type "prompt" will not run: ' +
      "Claude Code does not run prompt hooks on SessionStart",
    '[hooks] empty: hook on PostModelSwitch (matcher "opus") matches no Claude Code model name: ' +
      "it runs only for a model that Claude Code has no name for",
  ]);
  const staged: unknown = JSON.parse(
    await readFile(path.join(locations.hooksDir, "empty", "hooks.json"), "utf8"),
  );
  assert.deepStrictEqual(staged, { PostModelSwitch: [switchGroup] });
});

test("an mcp phase that cannot even prepare unwinds the hooks config the phase before it wrote", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-unwind-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { skills: ["alpha"] },
    hooksJson: SESSION_START_HOOKS,
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  // Occupying `<scopeRoot>/mcp-adapter.json` with a DIRECTORY fails the mcp phase
  // before it prepares anything, which is what makes the hooks phase's undo --
  // a real removal, not a staging discard -- run.
  await mkdir(locations.mcpAdapterJsonPath, { recursive: true });
  const capture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation);
  const survives = async (candidate: string): Promise<boolean> =>
    stat(candidate).then(
      () => true,
      () => false,
    );
  assert.equal(await survives(path.join(locations.hooksDir, "empty", "hooks.json")), false);
  assert.equal(await survives(path.join(locations.skillsTargetDir, "empty-alpha")), false);
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty, undefined);
  // Every undo ran to completion; nothing was left half-unwound.
  assert.deepStrictEqual(capture.rollbackPartials, []);
});

test("HSRC-05: stages the resolved hooks value when hooks.json changes after resolution", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-hooks-resolved-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { skills: ["alpha"] },
    hooksJson: SESSION_START_HOOKS,
  });
  const locations = locationsFor("project", environment.cwd);
  const hooksJsonPath = path.join(seeded.pluginRoot, "hooks", "hooks.json");
  const realRemovalOps = createRemovalOps();
  // The skills phase's staging cleanup runs between the resolution and the
  // hooks phase, so a plugin tree rewritten there shows whether the hooks
  // phase reads the file again.
  const removalOps = {
    ...realRemovalOps,
    rm: async (target: string, options: { recursive?: boolean; force?: boolean }) => {
      await writeFile(hooksJsonPath, "{");
      await realRemovalOps.rm(target, options);
    },
  };

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps,
    env: {},
  });

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  const written: unknown = JSON.parse(
    await readFile(path.join(locations.hooksDir, "empty", "hooks.json"), "utf8"),
  );
  assert.deepStrictEqual(written, SESSION_START_HOOKS.hooks);
});

test("HSRC-05: stages the hooks a plugin.json declares inline when the plugin has no hooks file", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-inline-hooks-");
  const seeded = await seedPlugin(environment.cwd, {
    pluginJson: { hooks: SESSION_START_HOOKS.hooks },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  await assert.rejects(stat(path.join(seeded.pluginRoot, "hooks")), { code: "ENOENT" });
  const written: unknown = JSON.parse(
    await readFile(path.join(locations.hooksDir, "empty", "hooks.json"), "utf8"),
  );
  assert.deepStrictEqual(written, SESSION_START_HOOKS.hooks);
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.deepStrictEqual(record?.resources.hooks, ["empty"]);
  assert.deepStrictEqual(record?.hookEntries, [{ event: "SessionStart" }]);
  assert.strictEqual(record?.commandHook, true);
});

test("HSRC-02: stages the hooks of a file that plugin.json names", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-named-hooks-");
  const seeded = await seedPlugin(environment.cwd, { pluginJson: { hooks: "./extra.json" } });
  await writeFile(path.join(seeded.pluginRoot, "extra.json"), JSON.stringify(SESSION_START_HOOKS));
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  const written: unknown = JSON.parse(
    await readFile(path.join(locations.hooksDir, "empty", "hooks.json"), "utf8"),
  );
  assert.deepStrictEqual(written, SESSION_START_HOOKS.hooks);
});

test("HSRC-02 / NFR-10: refuses the hooks phase when a named hooks file becomes a link outside the marketplace after resolution", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-named-hooks-link-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { skills: ["alpha"] },
    pluginJson: { hooks: "./extra.json" },
  });
  const namedPath = path.join(seeded.pluginRoot, "extra.json");
  const targetPath = path.join(environment.cwd, "target.json");
  await writeFile(namedPath, JSON.stringify(SESSION_START_HOOKS));
  await writeFile(targetPath, JSON.stringify(SESSION_START_HOOKS));
  const locations = locationsFor("project", environment.cwd);
  const realRemovalOps = createRemovalOps();
  // The skills phase's staging cleanup runs between the resolution and the
  // hooks phase, so the named file becomes a link in between.
  const removalOps = {
    ...realRemovalOps,
    rm: async (target: string, options: { recursive?: boolean; force?: boolean }) => {
      await rm(namedPath, { force: true });
      await symlink(targetPath, namedPath);
      await realRemovalOps.rm(target, options);
    },
  };

  // act
  const operation = runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps,
    env: {},
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof SymlinkRefusedError);
    assert.strictEqual(error.linkPath, namedPath);
    return true;
  });
  await assert.rejects(stat(path.join(locations.hooksDir, "empty", "hooks.json")), {
    code: "ENOENT",
  });
});

/**
 * A bridge whose prepare throws never reaches its `installCtx.<kind>Prep` assignment,
 * so the undo the ledger still invokes for the FAILING phase has nothing to
 * discard and returns immediately. A symlink occupying the generated target
 * name is what makes prepare refuse: `assertPathInside` walks the segment
 * below the target root and rejects it (PS-1), which is the same refusal a
 * hostile tree would produce.
 */
async function assertFailingPhaseUndoIsInert(
  t: TestContext,
  options: {
    readonly prefix: string;
    readonly components: SeededComponents;
    readonly targetDir: (locations: ScopedLocations) => string;
    readonly generatedName: string;
  },
): Promise<void> {
  // arrange
  const environment = await createHermeticEnvironment(t, options.prefix);
  const seeded = await seedPlugin(environment.cwd, { components: options.components });
  const locations = locationsFor("project", environment.cwd);
  const targetDir = options.targetDir(locations);
  await mkdir(targetDir, { recursive: true });
  await symlink("/nonexistent-decoy", path.join(targetDir, options.generatedName));
  const capture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PathContainmentError);
    return true;
  });
  // PI-14: the failing phase's own undo found nothing staged, so it added no
  // rollback partial -- and the containment refusal reaches the caller
  // verbatim rather than wrapped in one.
  assert.deepStrictEqual(capture.rollbackPartials, []);
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty, undefined);
}

test("a skills prepare that refuses leaves the skills phase with nothing to undo", async (t) => {
  await assertFailingPhaseUndoIsInert(t, {
    prefix: "install-outcome-skills-refuse-",
    components: { skills: ["alpha"] },
    targetDir: (locations) => locations.skillsTargetDir,
    generatedName: "empty-alpha",
  });
});

test("a commands prepare that refuses leaves the commands phase with nothing to undo", async (t) => {
  await assertFailingPhaseUndoIsInert(t, {
    prefix: "install-outcome-commands-refuse-",
    components: { skills: ["alpha"], commands: ["beta"] },
    targetDir: (locations) => locations.promptsTargetDir,
    generatedName: "empty:beta.md",
  });
});

test("an agents prepare that refuses leaves the agents phase with nothing to undo", async (t) => {
  await assertFailingPhaseUndoIsInert(t, {
    prefix: "install-outcome-agents-refuse-",
    components: { skills: ["alpha"], agents: ["gamma"] },
    targetDir: (locations) => locations.agentsDir,
    generatedName: "pi-claude-marketplace-empty-gamma.md",
  });
});

test("a workflows prepare that refuses leaves the workflows phase with nothing to undo", async (t) => {
  await assertFailingPhaseUndoIsInert(t, {
    prefix: "install-outcome-workflows-refuse-",
    components: { skills: ["alpha"], workflows: ["delta"] },
    targetDir: (locations) => locations.workflowsSavedDir,
    generatedName: "empty:delta.json",
  });
});

for (const relation of [
  { kind: "shared" },
  { kind: "uncertain", reason: "project workflow folder: ELOOP" },
] as const) {
  test(`WISO-01: a project install of a plugin with a workflow is refused while the workflow folders are ${relation.kind}, and writes nothing`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-workflow-folder-");
    const seeded = await seedPlugin(environment.cwd, {
      components: {
        skills: ["alpha"],
        commands: ["beta"],
        agents: ["gamma"],
        workflows: ["delta"],
      },
    });
    const locations = locationsFor("project", environment.cwd);
    const expectedState = structuredClone(seeded.state);
    const expectedFiles = await readdir(environment.root, { recursive: true });
    const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };

    // act
    const operation = runInstallLedger(
      seeded.state,
      locations,
      {
        ...projectInstallOptions(environment.cwd),
        relateWorkflowDirs: () => Promise.resolve(relation),
      },
      capture,
    );

    // assert
    await assert.rejects(operation, (error: unknown) => {
      assert.ok(error instanceof WorkflowFolderSharedError);
      assert.strictEqual(error.plugin, "empty@marketplace");
      assert.strictEqual(error.relation, relation.kind);
      return true;
    });
    assert.deepStrictEqual(await readdir(environment.root, { recursive: true }), expectedFiles);
    assert.deepStrictEqual(seeded.state, expectedState);
    assert.deepStrictEqual(capture.rollbackPartials, []);
  });
}

// WISO-02: the check before the first write reads the claims once, and the
// refusal reads them again unless the user scope's own records name the holder.
for (const { claim, claimed, otherRecord, holder, readCount } of [
  {
    claim: "the project scope claims",
    claimed: ["empty:delta"],
    otherRecord: ["neighbor:hello"],
    holder: "project",
    readCount: 2,
  },
  {
    claim: "another plugin of the user scope claims",
    claimed: [],
    otherRecord: ["empty:delta"],
    holder: "user",
    readCount: 1,
  },
  {
    claim: "no scope claims",
    claimed: [],
    otherRecord: ["neighbor:hello"],
    holder: "unknown",
    readCount: 2,
  },
] as const) {
  test(`WISO-02: a user install whose workflow name is occupied by a file ${claim} is refused with the holder ${holder}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-workflow-holder-");
    const seeded = await seedPlugin(environment.cwd, {
      preinstalled: true,
      components: { workflows: ["delta"] },
    });
    const marketplace = seeded.state.marketplaces.marketplace;
    const recorded = marketplace?.plugins.empty;
    assert.ok(marketplace !== undefined && recorded !== undefined);
    marketplace.plugins = {
      neighbor: {
        ...recorded,
        enabled: true,
        resources: { ...recorded.resources, workflows: [...otherRecord] },
      },
    };
    const locations = locationsFor("user", environment.cwd);
    const occupied = await locations.workflowArtifactPath("empty:delta");
    await mkdir(locations.workflowsSavedDir, { recursive: true });
    await writeFile(occupied, "OCCUPIED\n");
    const readRequests: unknown[] = [];

    // act
    const operation = runInstallLedger(seeded.state, locations, {
      ...projectInstallOptions(environment.cwd),
      scope: "user",
      relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
      readWorkflowClaims: (cwd, scope) => {
        readRequests.push({ cwd, scope });
        return Promise.resolve({ kind: "read", names: new Set(claimed) });
      },
    });

    // assert
    await assert.rejects(operation, (error: unknown) => {
      assert.ok(error instanceof WorkflowTargetOccupiedError);
      assert.deepStrictEqual(
        { workflow: error.workflow, holder: error.holder },
        { workflow: "empty:delta", holder },
      );
      return true;
    });
    assert.deepStrictEqual(
      readRequests,
      Array.from({ length: readCount }, () => ({ cwd: environment.cwd, scope: "user" })),
    );
    assert.strictEqual(await readFile(occupied, "utf8"), "OCCUPIED\n");
    assert.deepStrictEqual(Object.keys(marketplace.plugins), ["neighbor"]);
  });
}

/** The saved text of the workflow `delta` that `seedPlugin` writes for the plugin `empty`. */
const DELTA_WORKFLOW_TEXT = `{
  "name": "empty:delta",
  "description": "delta workflow",
  "script": "export const meta = { name: \\"delta\\", description: \\"delta workflow\\" };\\n"
}
`;

/**
 * A disabled user record of the plugin that keeps `recorded` (ENBL-18), the
 * plugin offering the workflow `delta`, and a file at the saved path of each
 * recorded name.
 */
async function seedWorkflowReenable(cwd: string, recorded: readonly string[]) {
  const { state } = await seedPlugin(cwd, {
    preinstalled: true,
    components: { workflows: ["delta"] },
  });
  const record = state.marketplaces.marketplace?.plugins.empty;
  assert.ok(record !== undefined);
  record.resources.workflows = [...recorded];
  const locations = locationsFor("user", cwd);
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  for (const name of recorded) {
    await writeFile(await locations.workflowArtifactPath(name), `SAVED ${name}\n`);
  }

  return { locations, state };
}

test("WISO-03: an enable whose recorded workflow name the project scope claims is refused, and no file moves", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-workflow-reenable-");
  const { locations, state } = await seedWorkflowReenable(environment.cwd, ["empty:delta"]);
  const expectedState = structuredClone(state);

  // act
  const operation = runInstallLedger(state, locations, {
    ...projectInstallOptions(environment.cwd),
    scope: "user",
    allowExistingRecord: true,
    relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
    readWorkflowClaims: () => Promise.resolve({ kind: "read", names: new Set(["empty:delta"]) }),
  });

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof WorkflowTargetOccupiedError);
    assert.deepStrictEqual(
      { workflow: error.workflow, holder: error.holder },
      { workflow: "empty:delta", holder: "project" },
    );
    return true;
  });
  assert.strictEqual(
    await readFile(await locations.workflowArtifactPath("empty:delta"), "utf8"),
    "SAVED empty:delta\n",
  );
  assert.deepStrictEqual(state, expectedState);
});

test("WISO-03: an enable replaces the plugin's own file and leaves a recorded name the project scope claims alone", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-workflow-own-");
  const { locations, state } = await seedWorkflowReenable(environment.cwd, [
    "empty:delta",
    "empty:gone",
  ]);

  // act
  const ledgerOutcome = await runInstallLedger(state, locations, {
    ...projectInstallOptions(environment.cwd),
    scope: "user",
    allowExistingRecord: true,
    relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
    readWorkflowClaims: () => Promise.resolve({ kind: "read", names: new Set(["empty:gone"]) }),
  });

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.strictEqual(
    await readFile(await locations.workflowArtifactPath("empty:delta"), "utf8"),
    DELTA_WORKFLOW_TEXT,
  );
  assert.strictEqual(
    await readFile(await locations.workflowArtifactPath("empty:gone"), "utf8"),
    "SAVED empty:gone\n",
  );
});

test("WISO-06: an enable replaces a recorded workflow's file when the folders are distinct, and never reads what the other scope claims", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-workflow-distinct-");
  const { locations, state } = await seedWorkflowReenable(environment.cwd, ["empty:delta"]);
  const readRequests: unknown[] = [];

  // act
  const ledgerOutcome = await runInstallLedger(state, locations, {
    ...projectInstallOptions(environment.cwd),
    scope: "user",
    allowExistingRecord: true,
    relateWorkflowDirs: () => Promise.resolve({ kind: "distinct" }),
    readWorkflowClaims: (cwd, scope) => {
      readRequests.push({ cwd, scope });
      return Promise.resolve({ kind: "read", names: new Set(["empty:delta"]) });
    },
  });

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.strictEqual(
    await readFile(await locations.workflowArtifactPath("empty:delta"), "utf8"),
    DELTA_WORKFLOW_TEXT,
  );
  assert.deepStrictEqual(readRequests, []);
});

for (const { caller, run } of [
  { caller: "a user install", run: runInstallLedger },
  { caller: "previewInstall", run: previewInstall },
] as const) {
  test(`WISO-02: ${caller} refuses a plugin with a workflow while the workflow folders are shared and the project's claims are unreadable, and writes nothing`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-workflow-claims-");
    const seeded = await seedPlugin(environment.cwd, {
      components: { skills: ["alpha"], workflows: ["delta"] },
    });
    const expectedState = structuredClone(seeded.state);
    const expectedFiles = await readdir(environment.root, { recursive: true });
    const readRequests: unknown[] = [];

    // act
    const operation = run(seeded.state, locationsFor("user", environment.cwd), {
      ...projectInstallOptions(environment.cwd),
      scope: "user",
      relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
      readWorkflowClaims: (cwd, scope) => {
        readRequests.push({ cwd, scope });
        return Promise.resolve({ kind: "unreadable" });
      },
    });

    // assert
    await assert.rejects(operation, (error: unknown) => {
      assert.ok(error instanceof WorkflowClaimsUnreadableError);
      assert.strictEqual(error.claimant, "project");
      return true;
    });
    assert.deepStrictEqual(readRequests, [{ cwd: environment.cwd, scope: "user" }]);
    assert.deepStrictEqual(await readdir(environment.root, { recursive: true }), expectedFiles);
    assert.deepStrictEqual(seeded.state, expectedState);
  });
}

test("WISO-01: a project install of a plugin with no workflows lands while the workflow folders are shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-no-workflow-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha"] } });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
  });

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.deepStrictEqual(await readdir(locations.skillsTargetDir), ["empty-alpha"]);
  assert.deepStrictEqual(seeded.state.marketplaces.marketplace?.plugins.empty?.resources.skills, [
    "empty-alpha",
  ]);
});

test("stages the declared mcp servers and records their generated names", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.stagedMcpServerNames, ["server1"]);
  assert.deepStrictEqual(ledgerOutcome.summary.mcpConfigNotices, []);
  assert.deepStrictEqual(
    seeded.state.marketplaces.marketplace?.plugins.empty?.resources.mcpServers,
    ["server1"],
  );
});

test("MREC-01 / D-MB-04: records every declared server in its Claude form and leaves the resolver's configs unexpanded", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-records-");
  const declaredServers = {
    local: {
      command: "${CLAUDE_PLUGIN_ROOT}/bin/server",
      args: ["--data", "${CLAUDE_PLUGIN_DATA}/cache"],
      env: { TOKEN: "${MREC_TOKEN}" },
    },
    live: { type: "ws", url: "wss://mcp.example.com/ws" },
  };
  const seeded = await seedPlugin(environment.cwd, { mcpServers: declaredServers });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    partial: true,
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: { MREC_TOKEN: "secret-value" },
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.deepStrictEqual(
    {
      mcpServerConfigs: record?.mcpServerConfigs,
      mcpBundle: record?.mcpBundle,
      compatibilityBasis: record?.compatibilityBasis,
      stagedMcpServerNames: ledgerOutcome.summary.stagedMcpServerNames,
      resolvedDeclared: ledgerOutcome.summary.resolved.declaredMcpServers,
      resolvedSupported: ledgerOutcome.summary.resolved.mcpServers,
    },
    {
      mcpServerConfigs: [
        { name: "local", config: declaredServers.local },
        { name: "live", config: declaredServers.live },
      ],
      mcpBundle: false,
      compatibilityBasis: "neutral",
      stagedMcpServerNames: ["local"],
      resolvedDeclared: declaredServers,
      resolvedSupported: { local: declaredServers.local },
    },
  );
});

test("MREC-01: the recorded configs are copies that a later change to the resolved plugin does not reach", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-copy-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { srv: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });
  assert.ok(ledgerOutcome.kind === "installed");
  const resolvedConfig = ledgerOutcome.summary.resolved.declaredMcpServers.srv as {
    args: string[];
  };

  // act
  resolvedConfig.args.push("--changed");

  // assert
  assert.deepStrictEqual(seeded.state.marketplaces.marketplace?.plugins.empty?.mcpServerConfigs, [
    { name: "srv", config: { command: "node", args: ["s.js"] } },
  ]);
});

const DECLARED_OPTIONS = {
  mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  retries: { type: "number", title: "Retries", description: "The retries.", default: 3 },
};

async function installDeclaring(
  t: TestContext,
  pluginJson: Record<string, unknown>,
): Promise<{
  readonly record: PluginInstallRecord | undefined;
  readonly resolved: InstallLedgerSummary["resolved"];
}> {
  const environment = await createHermeticEnvironment(t, "install-outcome-user-config-");
  const seeded = await seedPlugin(environment.cwd, { pluginJson });
  const ledgerOutcome = await runInstallLedger(
    seeded.state,
    locationsFor("project", environment.cwd),
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
  );
  assert.ok(ledgerOutcome.kind === "installed");
  return {
    record: seeded.state.marketplaces.marketplace?.plugins.empty,
    resolved: ledgerOutcome.summary.resolved,
  };
}

test("D-PG10-23: records the declared options as a copy that a later change to the resolution does not reach", async (t) => {
  // arrange
  const { record, resolved } = await installDeclaring(t, { userConfig: DECLARED_OPTIONS });
  const declared = resolved.declaredUserConfig as Record<string, { default?: unknown }>;

  // act
  declared.mode = { default: "changed" };

  // assert
  assert.deepStrictEqual(record?.userConfig, DECLARED_OPTIONS);
});

test("D-PG10-23: records a declared empty userConfig as an empty object", async (t) => {
  // act
  const { record } = await installDeclaring(t, { userConfig: {} });

  // assert
  assert.deepStrictEqual(record?.userConfig, {});
});

test("D-PG10-14: records null options for a plugin that declares no options", async (t) => {
  // act
  const { record } = await installDeclaring(t, {});

  // assert
  assert.strictEqual(record?.userConfig, null);
});

test("GEN-05: an install of a plugin that declares nothing saves a record that loads back complete", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-complete-record-");
  const seeded = await seedPlugin(environment.cwd);
  const marketplace = seeded.state.marketplaces.marketplace;
  assert.ok(marketplace);
  marketplace.pendingReplacements = ["empty", "other"];
  const locations = locationsFor("project", environment.cwd);
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });
  assert.ok(ledgerOutcome.kind === "installed");

  // act
  await saveState(locations.extensionRoot, seeded.state);
  const loaded = await loadState(locations.extensionRoot);

  // assert
  assert.deepStrictEqual(loaded.marketplaces.marketplace?.pendingReplacements, ["other"]);
  const record = loaded.marketplaces.marketplace?.plugins.empty;
  assert.deepStrictEqual(record, {
    version: "0.0.1",
    resolvedSource: seeded.pluginRoot,
    hookEntries: [],
    mcpServerConfigs: [],
    userConfig: null,
    mcpBundle: false,
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    compatibilityBasis: "neutral",
    resources: { skills: [], prompts: [], agents: [], mcpServers: [], hooks: [], workflows: [] },
    enabled: true,
    dependencyDisabled: false,
    provenance: "explicit",
    installedAt: record?.installedAt,
    updatedAt: record?.updatedAt,
  });
});

/** The staged text after the last frontmatter fence. */
function bodyOf(staged: string): string | undefined {
  return staged.split("---\n").at(-1);
}

/**
 * Installs a plugin whose skill `opts`, command `cmd`, and agent `bot` name
 * options and returns their staged bodies.
 */
async function stagedOptionBodies(
  t: TestContext,
  pluginJson: Record<string, unknown>,
  saved: Record<string, unknown> = {},
): Promise<{
  readonly skill: string | undefined;
  readonly command: string | undefined;
  readonly agent: string | undefined;
}> {
  const environment = await createHermeticEnvironment(t, "install-outcome-skill-options-");
  await writeFile(
    locationsFor("user", environment.cwd).baseConfigJsonPath,
    JSON.stringify({
      pluginConfigs: {
        [savedKey("empty@marketplace", path.join(environment.cwd, "marketplace"))]: {
          options: saved,
        },
      },
    }),
  );
  const seeded = await seedPlugin(environment.cwd, { pluginJson });
  const skillDir = path.join(seeded.pluginRoot, "skills", "opts");
  await mkdir(skillDir, { recursive: true });
  await writeFile(
    path.join(skillDir, "SKILL.md"),
    "---\nname: opts\n---\nMode ${user_config.mode} retries ${user_config.retries}.\n",
  );
  await mkdir(path.join(seeded.pluginRoot, "commands"), { recursive: true });
  await writeFile(
    path.join(seeded.pluginRoot, "commands", "cmd.md"),
    "Mode ${user_config.mode} retries ${user_config.retries}.\n",
  );
  await mkdir(path.join(seeded.pluginRoot, "agents"), { recursive: true });
  await writeFile(
    path.join(seeded.pluginRoot, "agents", "bot.md"),
    "---\nname: bot\ndescription: Bot\n---\nMode ${user_config.mode} retries ${user_config.retries}.\n",
  );
  const locations = locationsFor("project", environment.cwd);
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });
  assert.ok(ledgerOutcome.kind === "installed");
  return {
    skill: bodyOf(
      await readFile(path.join(locations.skillsTargetDir, "empty-opts", "SKILL.md"), "utf8"),
    ),
    command: bodyOf(await readFile(path.join(locations.promptsTargetDir, "empty:cmd.md"), "utf8")),
    agent: bodyOf(
      await readFile(path.join(locations.agentsDir, "pi-claude-marketplace-empty-bot.md"), "utf8"),
    ),
  };
}

test("D-PO2-01: the skills phase keeps the option references of a plugin with defaults and a saved value", async (t) => {
  // act
  const { skill } = await stagedOptionBodies(t, { userConfig: DECLARED_OPTIONS }, { mode: "slow" });

  // assert
  assert.strictEqual(skill, "Mode ${user_config.mode} retries ${user_config.retries}.\n");
});

test("D-PG10-21: the skills phase keeps the option references of a plugin with no userConfig", async (t) => {
  // act
  const { skill } = await stagedOptionBodies(t, {});

  // assert
  assert.strictEqual(skill, "Mode ${user_config.mode} retries ${user_config.retries}.\n");
});

test("D-PO2-01: the commands phase keeps the option references of a plugin with defaults and a saved value", async (t) => {
  // act
  const { command } = await stagedOptionBodies(
    t,
    { userConfig: DECLARED_OPTIONS },
    { mode: "slow" },
  );

  // assert
  assert.strictEqual(command, "Mode ${user_config.mode} retries ${user_config.retries}.\n");
});

test("D-PG10-21: the commands phase keeps the option references of a plugin with no userConfig", async (t) => {
  // act
  const { command } = await stagedOptionBodies(t, {});

  // assert
  assert.strictEqual(command, "Mode ${user_config.mode} retries ${user_config.retries}.\n");
});

test("D-PG10-13: the agents phase writes the declared options into agent content", async (t) => {
  // act
  const { agent } = await stagedOptionBodies(t, { userConfig: DECLARED_OPTIONS });

  // assert
  assert.strictEqual(agent, "\nMode fast retries 3.\n");
});

test("D-PG10-21: the agents phase keeps the option references of a plugin with no userConfig", async (t) => {
  // act
  const { agent } = await stagedOptionBodies(t, {});

  // assert
  assert.strictEqual(agent, "\nMode ${user_config.mode} retries ${user_config.retries}.\n");
});

test("D-PO2-01: the agents phase writes a saved value, and keeps the reference of one that does not fit", async (t) => {
  // act
  const { agent } = await stagedOptionBodies(
    t,
    { userConfig: DECLARED_OPTIONS },
    { mode: "slow", retries: "many" },
  );

  // assert
  assert.strictEqual(agent, "\nMode slow retries ${user_config.retries}.\n");
});

/** Installs a plugin with a server that names `token` and a plain server, and returns the mcp summary. */
async function stagedOptionServers(
  t: TestContext,
  pluginJson: Record<string, unknown>,
  saved: Record<string, unknown> = {},
  secrets: Record<string, unknown> = {},
  keyed: Record<string, unknown> = { command: "node", args: ["${user_config.token}"] },
): Promise<{ readonly names: readonly string[]; readonly notices: readonly unknown[] }> {
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-options-");
  const key = savedKey("empty@marketplace", path.join(environment.cwd, "marketplace"));
  await writeFile(
    locationsFor("user", environment.cwd).secretsJsonPath,
    JSON.stringify({ pluginSecrets: { [key]: { options: secrets } } }),
    { mode: 0o600 },
  );
  await writeFile(
    locationsFor("user", environment.cwd).baseConfigJsonPath,
    JSON.stringify({ pluginConfigs: { [key]: { options: saved } } }),
  );
  const seeded = await seedPlugin(environment.cwd, {
    pluginJson,
    mcpServers: {
      keyed,
      plain: { command: "node" },
    },
  });
  const ledgerOutcome = await runInstallLedger(
    seeded.state,
    locationsFor("project", environment.cwd),
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
  );
  assert.ok(ledgerOutcome.kind === "installed");
  return {
    names: ledgerOutcome.summary.stagedMcpServerNames,
    notices: ledgerOutcome.summary.mcpConfigNotices,
  };
}

test("D-PG10-21: the mcp phase holds back and records a server that names a required option with no default", async (t) => {
  // act
  const staged = await stagedOptionServers(t, {
    userConfig: {
      token: { type: "string", title: "Token", description: "The token.", required: true },
    },
  });

  // assert
  assert.deepStrictEqual(staged, {
    names: ["keyed", "plain"],
    notices: [
      {
        kind: "option-blocked",
        scope: "project",
        file: "mcp-adapter.json",
        plugin: "empty",
        server: "keyed",
        marketplace: "marketplace",
        names: ["token"],
        reason: "unset",
      },
    ],
  });
});

test("D-PO4-02 / D-PO5-03: the mcp phase records a server whose argument names an option that is a secret only through the secrets file, with no notice", async (t) => {
  // act
  const staged = await stagedOptionServers(
    t,
    { userConfig: { token: { type: "string", title: "Token", description: "The token." } } },
    {},
    { token: "dummy-value-7" },
  );

  // assert
  assert.deepStrictEqual(staged, {
    names: ["keyed", "plain"],
    notices: [],
  });
});

test("D-PO5-01: the mcp phase stages a server with a saved secret in its env, with no notice", async (t) => {
  // act
  const staged = await stagedOptionServers(
    t,
    {
      userConfig: {
        token: { type: "string", title: "Token", description: "The token.", sensitive: true },
      },
    },
    {},
    { token: "dummy-value-7" },
    { command: "node", env: { TOKEN: "${user_config.token}" } },
  );

  // assert
  assert.deepStrictEqual(staged, { names: ["keyed", "plain"], notices: [] });
});

test("D-PO1-05: the mcp phase stages a server whose required option has a saved value", async (t) => {
  // act
  const staged = await stagedOptionServers(
    t,
    {
      userConfig: {
        token: { type: "string", title: "Token", description: "The token.", required: true },
      },
    },
    { token: "saved" },
  );

  // assert
  assert.deepStrictEqual(staged, { names: ["keyed", "plain"], notices: [] });
});

test("D-PG10-21: the mcp phase stages every server of a plugin with no userConfig", async (t) => {
  // act
  const staged = await stagedOptionServers(t, {});

  // assert
  assert.deepStrictEqual(staged, { names: ["keyed", "plain"], notices: [] });
});

test("MREC-01: a bundle reference records the bundle flag beside no recorded server", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-bundle-");
  const seeded = await seedPlugin(environment.cwd, { pluginJson: { mcpServers: "./server.mcpb" } });
  await mkdir(path.join(seeded.pluginRoot, "skills"));
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    partial: true,
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.deepStrictEqual(
    {
      mcpServerConfigs: record?.mcpServerConfigs,
      mcpBundle: record?.mcpBundle,
      compatibilityBasis: record?.compatibilityBasis,
      unsupported: record?.compatibility.unsupported,
    },
    {
      mcpServerConfigs: [],
      mcpBundle: true,
      compatibilityBasis: "neutral",
      unsupported: ["mcpServers"],
    },
  );
});

const SSE_SERVERS = { events: { type: "sse", url: "http://127.0.0.1:9/sse" } };
const ELICITATION_SERVERS = { asker: { command: "node", bareElicitationCapability: true } };
const WS_SERVERS = { live: { type: "ws", url: "wss://mcp.example.com/ws" } };

/** A run whose snapshot names `active` as the MCP implementation Pi runs. */
function runUnder(active: ActiveMcpImplementation): NotificationRun {
  return runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: active,
    workflowEngineLoaded: false,
  });
}

/** Installs a plugin declaring `servers`, gated on `consentView`, in a fresh environment. */
async function installGatedOn(
  t: TestContext,
  servers: Record<string, unknown>,
  consentView: ActiveMcpImplementation,
  extra: {
    readonly partial?: true;
    readonly run: NotificationRun;
    /** Ship an empty `skills` folder, a supported kind beside the servers. */
    readonly skillsFolder?: boolean;
  },
): Promise<{
  readonly state: ExtensionState;
  readonly outcome: Promise<Awaited<ReturnType<typeof runInstallLedger>>>;
}> {
  const environment = await createHermeticEnvironment(t, "install-outcome-consent-");
  const seeded = await seedPlugin(environment.cwd, { mcpServers: servers });
  if (extra.skillsFolder === true) {
    await mkdir(path.join(seeded.pluginRoot, "skills"));
  }

  const locations = locationsFor("project", environment.cwd);
  const outcome = runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: extra.run,
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView,
    ...(extra.partial === true && { partial: true }),
    removalOps: createRemovalOps(),
    env: {},
  });
  return { state: seeded.state, outcome };
}

for (const { label, servers, consentView, skillsFolder } of [
  { label: "an sse server", servers: SSE_SERVERS, consentView: "builtin", skillsFolder: false },
  {
    label: "a bare-elicitation server",
    servers: ELICITATION_SERVERS,
    consentView: "adapter",
    skillsFolder: false,
  },
  // No MCP implementation runs a ws server, so only the skills folder keeps
  // the plugin partially available.
  { label: "a ws server", servers: WS_SERVERS, consentView: "none", skillsFolder: true },
] as const) {
  test(`MREC-06 / D-P3-11: the ${consentView} view asks for --partial for ${label} and records nothing`, async (t) => {
    // arrange
    const { state, outcome } = await installGatedOn(t, servers, consentView, {
      run: runUnder(consentView),
      skillsFolder,
    });

    // act & assert
    await assert.rejects(outcome, (error: unknown) => {
      assert.ok(error instanceof PluginShapeError);
      assert.deepStrictEqual(error.shape, {
        kind: "not-installable",
        plugin: "empty",
        reasons: ["unsupported mcp"],
        partialable: true,
        unsupportedKinds: ["mcpServers"],
      });
      return true;
    });
    assert.deepStrictEqual(state.marketplaces.marketplace?.plugins, {});
  });
}

for (const { label, servers, consentView } of [
  { label: "an sse server", servers: SSE_SERVERS, consentView: "adapter" },
  { label: "an sse server", servers: SSE_SERVERS, consentView: "none" },
  { label: "a bare-elicitation server", servers: ELICITATION_SERVERS, consentView: "builtin" },
  { label: "a bare-elicitation server", servers: ELICITATION_SERVERS, consentView: "none" },
] as const) {
  test(`MREC-06 / D-MB-05: the ${consentView} view installs ${label} without --partial`, async (t) => {
    // arrange
    const { state, outcome } = await installGatedOn(t, servers, consentView, {
      run: runUnder(consentView),
    });

    // act
    const ledgerOutcome = await outcome;

    // assert
    assert.ok(ledgerOutcome.kind === "installed");
    const record = state.marketplaces.marketplace?.plugins.empty;
    assert.deepStrictEqual(
      {
        installable: record?.compatibility.installable,
        unsupported: record?.compatibility.unsupported,
        summaryState: ledgerOutcome.summary.resolved.state,
        summaryUnsupported: ledgerOutcome.summary.resolved.unsupported,
      },
      { installable: true, unsupported: [], summaryState: "installable", summaryUnsupported: [] },
    );
  });
}

test("MREC-03 / D-P3-02: an sse install with --partial under Pi's built-in MCP records the neutral verdict and reads the built-in view", async (t) => {
  // arrange
  const { state, outcome } = await installGatedOn(t, SSE_SERVERS, "builtin", {
    partial: true,
    run: runUnder("builtin"),
  });

  // act
  const ledgerOutcome = await outcome;

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  const record = state.marketplaces.marketplace?.plugins.empty;
  assert.deepStrictEqual(
    {
      compatibilityBasis: record?.compatibilityBasis,
      installable: record?.compatibility.installable,
      unsupported: record?.compatibility.unsupported,
      summaryState: ledgerOutcome.summary.resolved.state,
      summaryUnsupported: ledgerOutcome.summary.resolved.unsupported,
      summaryDropped: ledgerOutcome.summary.resolved.droppedMcpServers,
      stagedMcpServerNames: ledgerOutcome.summary.stagedMcpServerNames,
    },
    {
      compatibilityBasis: "neutral",
      installable: true,
      unsupported: [],
      summaryState: "partially-available",
      summaryUnsupported: ["mcpServers"],
      summaryDropped: [{ server: "events", feature: "sse" }],
      stagedMcpServerNames: ["events"],
    },
  );
});

test("D-P3-13: a re-materialization gated on the none view installs an sse server under Pi's built-in MCP and reads the built-in view", async (t) => {
  // arrange
  const { state, outcome } = await installGatedOn(t, SSE_SERVERS, "none", {
    run: runUnder("builtin"),
  });

  // act
  const ledgerOutcome = await outcome;

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(
    {
      installable: state.marketplaces.marketplace?.plugins.empty?.compatibility.installable,
      summaryState: ledgerOutcome.summary.resolved.state,
      summaryUnsupported: ledgerOutcome.summary.resolved.unsupported,
    },
    { installable: true, summaryState: "partially-available", summaryUnsupported: ["mcpServers"] },
  );
});

async function writeAgent(pluginRoot: string, name: string, tools: string): Promise<void> {
  await mkdir(path.join(pluginRoot, "agents"), { recursive: true });
  await writeFile(
    path.join(pluginRoot, "agents", `${name}.md`),
    `---\nname: ${name}\ndescription: ${name} agent\ntools: ${tools}\n---\n\nBody.\n`,
  );
}

async function generatedAgentToolLines(
  locations: ScopedLocations,
  name: string,
): Promise<string[]> {
  const content = await readFile(
    path.join(locations.agentsDir, `pi-claude-marketplace-empty-${name}.md`),
    "utf8",
  );
  return content.split("\n").filter((line) => line.startsWith("tools:"));
}

test("ANAME-02: an agent's Claude-form MCP tool name installs as a pi-subagents mcp: entry", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-agent-mcp-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { db: { command: "node", args: ["s.js"] } },
  });
  await writeAgent(seeded.pluginRoot, "bot", "Read, mcp__plugin_empty_db__query");
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(await generatedAgentToolLines(locations, "bot"), [
    "tools: read,mcp:plugin_empty_db_/query",
  ]);
});

test("ANAME-02: a server left out by a partial install is not granted to the plugin's agents", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-agent-mcp-partial-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: {
      db: { command: "node", args: ["s.js"] },
      live: { type: "ws", url: "wss://example.test/live" },
    },
  });
  await writeAgent(
    seeded.pluginRoot,
    "bot",
    "mcp__plugin_empty_db__query, mcp__plugin_empty_live__stream",
  );
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    partial: true,
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.stagedMcpServerNames, ["db"]);
  assert.deepStrictEqual(await generatedAgentToolLines(locations, "bot"), [
    "tools: mcp:plugin_empty_db_/query",
  ]);
  assert.deepStrictEqual(ledgerOutcome.summary.bridgeWarnings, [
    {
      kind: "hygiene",
      message:
        "[bot] tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before pi-mcp-adapter has cached the server's tools still fails",
    },
    { kind: "hygiene", message: "[bot] dropped tools: mcp__plugin_empty_live__stream" },
  ]);
});

// MGRT-01: installs a plugin whose agent `bot` is granted `mcp__plugin_empty_db__query`
// under the run snapshot `run`, and returns the ledger outcome with the agent's
// `tools:` lines and the implementation and stored forms its index row records.
async function installGrantedAgent(t: TestContext, prefix: string, run: NotificationRun) {
  const environment = await createHermeticEnvironment(t, prefix);
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { db: { command: "node", args: ["s.js"] } },
  });
  await writeAgent(seeded.pluginRoot, "bot", "Read, mcp__plugin_empty_db__query");
  const locations = locationsFor("project", environment.cwd);
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run,
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: run.softDeps.mcpImplementation,
    removalOps: createRemovalOps(),
    env: {},
  });
  const index = await loadAgentsIndex(locations);
  return {
    ledgerOutcome,
    toolLines: await generatedAgentToolLines(locations, "bot"),
    rows: index.agents.map((row) => ({
      generatedName: row.generatedName,
      mcpImplementation: row.mcpImplementation,
      storedForms: Object.keys(row.mcpForms ?? {}).sort(),
    })),
  };
}

test("MGRT-01: an install under Pi's built-in MCP stages the built-in grant and records both forms", async (t) => {
  // arrange
  const run = runWithSoftDeps({
    piSubagentsLoaded: true,
    mcpImplementation: "builtin",
    workflowEngineLoaded: false,
  });

  // act
  const installed = await installGrantedAgent(t, "install-outcome-agent-builtin-", run);

  // assert
  assert.ok(installed.ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(installed.toolLines, ["tools: read,mcp:plugin_empty_db/query"]);
  assert.deepStrictEqual(installed.ledgerOutcome.summary.bridgeWarnings, [
    {
      kind: "hygiene",
      message:
        "[bot] tools include MCP tools, which require a pi-subagents background child -- the agent runs in the background (`async: true`); a launch before Pi's built-in MCP has listed the server's tools still fails",
    },
  ]);
  assert.deepStrictEqual(installed.rows, [
    {
      generatedName: "pi-claude-marketplace-empty-bot",
      mcpImplementation: "builtin",
      storedForms: ["adapter", "builtin"],
    },
  ]);
});

test("MGRT-01: an install with no MCP implementation stages pi-mcp-adapter's grant and records both forms", async (t) => {
  // act
  const installed = await installGrantedAgent(
    t,
    "install-outcome-agent-none-",
    runWithNothingLoaded(),
  );

  // assert
  assert.ok(installed.ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(installed.toolLines, ["tools: read,mcp:plugin_empty_db_/query"]);
  assert.deepStrictEqual(installed.rows, [
    {
      generatedName: "pi-claude-marketplace-empty-bot",
      mcpImplementation: "adapter",
      storedForms: ["adapter", "builtin"],
    },
  ]);
});

for (const { label, server, grant } of [
  {
    label: "an argument, so the agent gets the server's own tool",
    server: { command: "node", args: ["${user_config.token}"] },
    grant: "mcp__plugin_empty_db_",
  },
  {
    label: "the environment, so the agent keeps the server's selector",
    server: { command: "node", env: { TOKEN: "${user_config.token}" } },
    grant: "mcp:plugin_empty_db_",
  },
]) {
  test(`D-PO5-04: an install tells the agents of a server with a secret in ${label}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-memory-grant-");
    const key = savedKey("empty@marketplace", path.join(environment.cwd, "marketplace"));
    await writeFile(
      locationsFor("user", environment.cwd).secretsJsonPath,
      JSON.stringify({ pluginSecrets: { [key]: { options: { token: "core-7" } } } }),
      { mode: 0o600 },
    );
    const seeded = await seedPlugin(environment.cwd, {
      pluginJson: {
        userConfig: {
          token: { type: "string", title: "Token", description: "The token.", sensitive: true },
        },
      },
      mcpServers: { db: server },
    });
    await writeAgent(seeded.pluginRoot, "bot", "Read, mcp__plugin_empty_db");
    const locations = locationsFor("project", environment.cwd);

    // act
    const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    });

    // assert
    assert.ok(ledgerOutcome.kind === "installed");
    assert.deepStrictEqual(await generatedAgentToolLines(locations, "bot"), [
      `tools: read,${grant}`,
    ]);
  });
}

/**
 * D-PO5-04: seeds `empty`, whose server `db` names a saved secret in an argument
 * and whose agent `bot` is granted one tool of that server.
 */
async function seedLeftOutGrant(t: TestContext, prefix: string, workflows: readonly string[]) {
  const environment = await createHermeticEnvironment(t, prefix);
  const key = savedKey("empty@marketplace", path.join(environment.cwd, "marketplace"));
  await writeFile(
    locationsFor("user", environment.cwd).secretsJsonPath,
    JSON.stringify({ pluginSecrets: { [key]: { options: { token: "core-7" } } } }),
    { mode: 0o600 },
  );
  const seeded = await seedPlugin(environment.cwd, {
    components: { workflows },
    pluginJson: {
      userConfig: {
        token: { type: "string", title: "Token", description: "The token.", sensitive: true },
      },
    },
    mcpServers: { db: { command: "node", args: ["${user_config.token}"] } },
  });
  await writeAgent(seeded.pluginRoot, "bot", "Read, mcp__plugin_empty_db__query");
  return {
    locations: locationsFor("project", environment.cwd),
    install: (locations: ScopedLocations) =>
      runInstallLedger(seeded.state, locations, {
        ctx: notificationContext(),
        run: runWithNothingLoaded(),
        cwd: environment.cwd,
        marketplace: "marketplace",
        plugin: "empty",
        scope: "project",
        consentView: "none",
        removalOps: createRemovalOps(),
        env: {},
      }),
  };
}

test("D-PO5-04: an install gives one notice for the grant that an agent does not get", async (t) => {
  // arrange
  const { locations, install } = await seedLeftOutGrant(t, "install-outcome-left-out-", []);

  // act
  const ledgerOutcome = await install(locations);

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(await generatedAgentToolLines(locations, "bot"), ["tools: read"]);
  assert.deepStrictEqual(ledgerOutcome.summary.mcpConfigNotices, [
    {
      kind: "agent-grant-left-out",
      scope: "project",
      plugin: "empty",
      agent: "empty:bot",
      server: "plugin_empty_db_",
      serverTool: "mcp__plugin_empty_db_",
      tools: ["query"],
      starts: true,
    },
  ]);
});

test("D-PO5-04: an install that fails after its agents phase leaves no agent file and gives no notice", async (t) => {
  // arrange
  const { locations, install } = await seedLeftOutGrant(t, "install-outcome-left-out-failed-", [
    "delta",
  ]);
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  await symlink("/nonexistent-decoy", path.join(locations.workflowsSavedDir, "empty:delta.json"));

  // act
  const operation = install(locations);

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PathContainmentError);
    assert.strictEqual(Object.hasOwn(error, "mcpConfigNotices"), false);
    return true;
  });
  await assert.rejects(generatedAgentToolLines(locations, "bot"), { code: "ENOENT" });
});

test("D-PL1-03: an agents duplicate joins the discovery warnings and a conversion note the hygiene warnings", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-tagged-warnings-");
  const seeded = await seedPlugin(environment.cwd);
  const agentsDir = path.join(seeded.pluginRoot, "agents");
  await mkdir(agentsDir, { recursive: true });
  await writeFile(
    path.join(agentsDir, "first.md"),
    "---\nname: helper\ndescription: First.\ntools: Read, WebFetch\n---\n\nFirst.\n",
  );
  await writeFile(
    path.join(agentsDir, "second.md"),
    "---\nname: helper\ndescription: Second.\n---\n\nSecond.\n",
  );
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.discoveryWarnings, [
    {
      kind: "discovery",
      message: `agent source "helper" at "${path.join(agentsDir, "second.md")}" duplicates generated name "pi-claude-marketplace-empty-helper" already produced by agent source "helper" at "${path.join(agentsDir, "first.md")}"; keeping first discovered source.`,
    },
  ]);
  assert.deepStrictEqual(ledgerOutcome.summary.bridgeWarnings, [
    { kind: "hygiene", message: "[helper] dropped tools: WebFetch" },
  ]);
});

test("D-CF1-06: a commands folder the manifest's declared path leaves unread joins the discovery warnings", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-shadowed-folder-");
  const seeded = await seedPlugin(environment.cwd, { pluginJson: { commands: "./custom" } });
  await mkdir(path.join(seeded.pluginRoot, "custom"), { recursive: true });
  await mkdir(path.join(seeded.pluginRoot, "commands"), { recursive: true });
  await writeFile(path.join(seeded.pluginRoot, "commands", "old.md"), "Do the old thing.\n");
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(
    {
      discoveryWarnings: ledgerOutcome.summary.discoveryWarnings,
      stagedCommandNames: ledgerOutcome.summary.stagedCommandNames,
    },
    {
      discoveryWarnings: [
        {
          kind: "discovery",
          message: 'Default commands/ folder is ignored because the manifest sets "commands"',
        },
      ],
      stagedCommandNames: [],
    },
  );
});

test("D-PG4-01: an escaping listed skills path of a root-source entry joins the discovery warnings and the plugin installs", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-refused-listed-");
  const seeded = await seedPlugin(environment.cwd);
  const marketplaceRoot = path.join(environment.cwd, "marketplace");
  await writeFile(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "marketplace",
      owner: { name: "fixtures" },
      plugins: [{ name: "empty", source: "./", skills: ["./skills/a", "./../outside"] }],
    }),
  );
  await mkdir(path.join(marketplaceRoot, "skills", "a"), { recursive: true });
  await writeFile(
    path.join(marketplaceRoot, "skills", "a", "SKILL.md"),
    "---\nname: a\ndescription: Skill a.\n---\n\nSkill a body.\n",
  );
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(
    {
      discoveryWarnings: ledgerOutcome.summary.discoveryWarnings,
      stagedSkillNames: ledgerOutcome.summary.stagedSkillNames,
    },
    {
      discoveryWarnings: [
        { kind: "discovery", message: "skills path escapes plugin directory: ./../outside" },
      ],
      stagedSkillNames: ["empty-a"],
    },
  );
});

/**
 * PG-SEC-01: seeds a plugin whose `commands` declaration leaves the commands
 * folder unread, an agent `reader` with the given frontmatter fields, and a
 * workflow script that runs the agent type `tools:reader`.
 */
async function seedWorkflowAgentPlugin(cwd: string, agentFields: string) {
  const seeded = await seedPlugin(cwd, { pluginJson: { name: "tools", commands: "./custom" } });
  await mkdir(path.join(seeded.pluginRoot, "custom"), { recursive: true });
  await mkdir(path.join(seeded.pluginRoot, "commands"), { recursive: true });
  await writeFile(path.join(seeded.pluginRoot, "commands", "old.md"), "Do the old thing.\n");
  await mkdir(path.join(seeded.pluginRoot, "agents"), { recursive: true });
  await writeFile(
    path.join(seeded.pluginRoot, "agents", "reader.md"),
    `---\nname: reader\ndescription: Reads.\n${agentFields}---\n\nRead.\n`,
  );
  await mkdir(path.join(seeded.pluginRoot, "workflows"), { recursive: true });
  await writeFile(
    path.join(seeded.pluginRoot, "workflows", "scan.js"),
    `export const meta = { name: "scan", description: "d" };\nawait agent("run", { agentType: "tools:reader" });\n`,
  );
  return seeded;
}

const SHADOWED_COMMANDS_WARNING = {
  kind: "discovery",
  message: 'Default commands/ folder is ignored because the manifest sets "commands"',
} as const;

const SCAN_RESTRICTION_NOTE = {
  kind: "discovery",
  message: `workflow script "scan.js" in "workflows" runs agent type "tools:reader", which restricts its tools; the workflow engine may not keep that restriction, so the agent may use bash, edit, and write`,
} as const;

for (const { companions, run } of [
  { companions: "every companion loaded", run: runWithAllLoaded },
  { companions: "no companion loaded", run: runWithNothingLoaded },
] satisfies readonly { companions: string; run: () => NotificationRun }[]) {
  test(`PG-SEC-01: a workflow that runs a tool-restricted agent adds one note after the folder warnings, with ${companions}`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-restriction-note-");
    const seeded = await seedWorkflowAgentPlugin(environment.cwd, "tools: Read\n");
    const locations = locationsFor("project", environment.cwd);

    // act
    const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
      ctx: notificationContext(),
      run: run(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    });

    // assert
    assert.ok(ledgerOutcome.kind === "installed");
    assert.deepStrictEqual(
      {
        discoveryWarnings: ledgerOutcome.summary.discoveryWarnings,
        stagedWorkflowNames: ledgerOutcome.summary.stagedWorkflowNames,
        stagedAgentNames: ledgerOutcome.summary.stagedAgentNames,
      },
      {
        discoveryWarnings: [SHADOWED_COMMANDS_WARNING, SCAN_RESTRICTION_NOTE],
        stagedWorkflowNames: ["tools:scan"],
        stagedAgentNames: ["pi-claude-marketplace-tools-reader"],
      },
    );
  });
}

test("PG-SEC-01: a workflow that runs an unrestricted agent keeps the folder warnings alone", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-no-restriction-");
  const seeded = await seedWorkflowAgentPlugin(environment.cwd, "");
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.discoveryWarnings, [SHADOWED_COMMANDS_WARNING]);
});

test("stages the workflow and skips a command of the same name with a discovery warning", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-workflow-command-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { commands: ["delta", "echo"], workflows: ["delta"] },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(
    {
      discoveryWarnings: ledgerOutcome.summary.discoveryWarnings,
      stagedCommandNames: ledgerOutcome.summary.stagedCommandNames,
      stagedWorkflowNames: ledgerOutcome.summary.stagedWorkflowNames,
    },
    {
      discoveryWarnings: [
        {
          kind: "discovery",
          message:
            'command source "delta" has the same name "empty:delta" as a workflow of the plugin; ignoring the command.',
        },
      ],
      stagedCommandNames: ["empty:echo"],
      stagedWorkflowNames: ["empty:delta"],
    },
  );
});

test("D-PL1-13: an mcp phase failure captures the warnings the agents phase collected", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-failure-warnings-");
  const seeded = await seedPlugin(environment.cwd);
  const agentsDir = path.join(seeded.pluginRoot, "agents");
  await mkdir(agentsDir, { recursive: true });
  await writeFile(
    path.join(agentsDir, "first.md"),
    "---\nname: helper\ndescription: First.\ntools: Read, WebFetch\n---\n\nFirst.\n",
  );
  await writeFile(
    path.join(agentsDir, "second.md"),
    "---\nname: helper\ndescription: Second.\n---\n\nSecond.\n",
  );
  const locations = locationsFor("project", environment.cwd);
  await mkdir(locations.mcpAdapterJsonPath, { recursive: true });
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation);
  assert.deepStrictEqual(capture, {
    rollbackPartials: [],
    version: "0.0.1",
    stagingWarnings: [
      {
        kind: "discovery",
        message: `agent source "helper" at "${path.join(agentsDir, "second.md")}" duplicates generated name "pi-claude-marketplace-empty-helper" already produced by agent source "helper" at "${path.join(agentsDir, "first.md")}"; keeping first discovered source.`,
      },
      { kind: "hygiene", message: "[helper] dropped tools: WebFetch" },
    ],
  });
});

test("D-PL1-13: an mcp phase failure with no collected warnings captures none", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-failure-no-warnings-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha"] } });
  const locations = locationsFor("project", environment.cwd);
  await mkdir(locations.mcpAdapterJsonPath, { recursive: true });
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation);
  assert.deepStrictEqual(capture, { rollbackPartials: [], version: "0.0.1" });
});

test("AFILE-04: staging over a commented mcp-adapter.json reports the comments-dropped notice", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-comments-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, '// mine\n{"mcpServers":{}}\n');

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.mcpConfigNotices, [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
  ]);
});

/** AFILE-04: a commented adapter file whose exact bytes a failed install must restore. */
const COMMENTED_ADAPTER_BYTES =
  '\uFEFF{\n  // mine\n  "mcpServers": { "mine": { "command": "my-server" } },\n}\n';

test("AFILE-04: a later-phase failure restores the commented mcp-adapter.json byte for byte", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-restore-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { workflows: ["delta"] },
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, COMMENTED_ADAPTER_BYTES);
  const storedBytes = await readFile(locations.mcpAdapterJsonPath);
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  await symlink("/nonexistent-decoy", path.join(locations.workflowsSavedDir, "empty:delta.json"));
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PathContainmentError);
    return true;
  });
  assert.deepStrictEqual(await readFile(locations.mcpAdapterJsonPath), storedBytes);
  assert.deepStrictEqual(capture.rollbackPartials, []);
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty, undefined);
});

/**
 * RMV-03: a commented release 0.19.2 mcp.json holding the plugin's marked
 * entry and a foreign one, which an install leaves byte for byte.
 */
const COMMENTED_LEGACY_MCP_BYTES = `{
  // released build
  "mcpServers": {
    "server1": { "command": "old", "_piClaudeMarketplace": { "plugin": "empty", "marketplace": "marketplace" } },
    "other": { "command": "y" }
  }
}
`;

test("RMV-03: an install over a commented mcp.json reports only the adapter file's notice and leaves mcp.json byte for byte", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-legacy-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, '// mine\n{"mcpServers":{}}\n');
  await writeFile(locations.mcpJsonPath, COMMENTED_LEGACY_MCP_BYTES);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.mcpConfigNotices, [
    { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
  ]);
  assert.strictEqual(await readFile(locations.mcpJsonPath, "utf8"), COMMENTED_LEGACY_MCP_BYTES);
});

test("RMV-03 / NFR-3: a later-phase failure leaves mcp.json and restores mcp-adapter.json byte for byte", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-legacy-restore-");
  const seeded = await seedPlugin(environment.cwd, {
    components: { workflows: ["delta"] },
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, COMMENTED_ADAPTER_BYTES);
  await writeFile(locations.mcpJsonPath, COMMENTED_LEGACY_MCP_BYTES);
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  await symlink("/nonexistent-decoy", path.join(locations.workflowsSavedDir, "empty:delta.json"));
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };

  // act
  const operation = runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    capture,
  );

  // assert
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof PathContainmentError);
    return true;
  });
  assert.strictEqual(await readFile(locations.mcpJsonPath, "utf8"), COMMENTED_LEGACY_MCP_BYTES);
  assert.strictEqual(await readFile(locations.mcpAdapterJsonPath, "utf8"), COMMENTED_ADAPTER_BYTES);
  assert.deepStrictEqual(capture.rollbackPartials, []);
});

test("AFILE-04 / NFR-3: an mcp restore that cannot write is reported as the mcp rollback partial", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-restore-fails-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  const adapterDir = path.dirname(locations.mcpAdapterJsonPath);
  await mkdir(adapterDir, { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, COMMENTED_ADAPTER_BYTES);
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };
  // After the mcp phase commits, the adapter file's directory turns read-only
  // and the next phase throws, so the mcp undo cannot write the old bytes.
  const transaction = {
    runPhases: <C>(phases: readonly Phase<C>[], ctx: C) =>
      runPhases(
        phases.map((phase): Phase<C> => {
          if (phase.name === "mcp") {
            return {
              ...phase,
              do: async (c) => {
                await phase.do(c);
                await chmod(adapterDir, 0o555);
              },
            };
          }

          return phase.name === "workflows"
            ? {
                ...phase,
                do: () => Promise.reject(new Error("workflows phase failed")),
              }
            : phase;
        }),
        ctx,
      ),
  };

  // act & assert
  try {
    await assert.rejects(
      runInstallLedger(
        seeded.state,
        locations,
        {
          ctx: notificationContext(),
          run: runWithNothingLoaded(),
          cwd: environment.cwd,
          marketplace: "marketplace",
          plugin: "empty",
          scope: "project",
          consentView: "none",
          removalOps: createRemovalOps(),
          env: {},
        },
        capture,
        transaction,
      ),
    );
  } finally {
    await chmod(adapterDir, 0o755);
  }

  // assert
  assert.deepStrictEqual(
    capture.rollbackPartials.map((partial) => partial.phase),
    ["mcp"],
  );
  const expectedPrefix = `failed to restore mcp-adapter.json at ${locations.mcpAdapterJsonPath}: EACCES: `;
  assert.strictEqual(
    capture.rollbackPartials[0]?.msg.slice(0, expectedPrefix.length),
    expectedPrefix,
  );
});

test("AFILE-02: a plugin with no MCP servers installs over an unparseable mcp-adapter.json and reports it", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-left-unchanged-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha"] } });
  const locations = locationsFor("project", environment.cwd);
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, "{");

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.deepStrictEqual(ledgerOutcome.summary.mcpConfigNotices, [
    { kind: "left-unchanged", scope: "project", file: "mcp-adapter.json" },
  ]);
  assert.deepStrictEqual(ledgerOutcome.summary.bridgeWarnings, []);
  assert.equal(await readFile(locations.mcpAdapterJsonPath, "utf8"), "{");
});

test("AFILE-02: a plugin with MCP servers refuses an unparseable mcp-adapter.json and keeps its bytes", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-refuses-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: { server1: { command: "node", args: ["s.js"] } },
  });
  const locations = locationsFor("project", environment.cwd);
  await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
  await writeFile(locations.mcpAdapterJsonPath, "{");
  const capture: InstallFailureCapture = { rollbackPartials: [], version: undefined };

  // act & assert
  await assert.rejects(
    runInstallLedger(
      seeded.state,
      locations,
      {
        ctx: notificationContext(),
        run: runWithNothingLoaded(),
        cwd: environment.cwd,
        marketplace: "marketplace",
        plugin: "empty",
        scope: "project",
        consentView: "none",
        removalOps: createRemovalOps(),
        env: {},
      },
      capture,
    ),
    (error: unknown) => {
      assert.ok(error instanceof McpConfigFileError);
      assert.equal(error.filePath, locations.mcpAdapterJsonPath);
      assert.equal(error.defect, "invalid-jsonc");
      return true;
    },
  );

  // assert
  assert.equal(await readFile(locations.mcpAdapterJsonPath, "utf8"), "{");
  assert.deepStrictEqual(capture.rollbackPartials, []);
});

test("ANAME-03: an install whose two servers share one key refuses before any write", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-mcp-same-key-");
  const seeded = await seedPlugin(environment.cwd, {
    mcpServers: {
      "a.b": { command: "node", args: ["a.js"] },
      a_b: { command: "node", args: ["b.js"] },
    },
  });
  const locations = locationsFor("project", environment.cwd);

  // act & assert
  await assert.rejects(
    runInstallLedger(seeded.state, locations, {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    }),
    (error: unknown) => {
      assert.ok(error instanceof McpServerKeyCollisionError);
      assert.deepStrictEqual(
        { pluginName: error.pluginName, servers: error.servers, keys: error.keys },
        {
          pluginName: "empty",
          servers: ["a.b", "a_b"],
          keys: ["plugin_empty_a_b_", "plugin_empty_a_b_"],
        },
      );
      return true;
    },
  );

  // assert
  await assert.rejects(stat(locations.mcpAdapterJsonPath), { code: "ENOENT" });
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty, undefined);
});

/** A full 40-hex commit id, so the 12-hex commit version (GV-01) has real bytes to cut. */
const RESOLVED_SHA = "0123456789abcdef0123456789abcdef01234567";

for (const sameCommit of [true, false]) {
  test(`enable ${sameCommit ? "keeps a judged pin at the installed commit" : "drops a judged pin at another commit"}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "enable-pin-");
    const { state, pluginRoot } = await seedPlugin(cwd, {
      preinstalled: true,
      gitSource: { source: "url", url: "https://example.com/org/repo", sha: RESOLVED_SHA },
    });
    const existing = state.marketplaces.marketplace?.plugins.empty;
    assert.ok(existing);
    existing.enabled = false;
    existing.resolvedSha = sameCommit ? RESOLVED_SHA : "b".repeat(40);
    existing.heldSha = "c".repeat(40);

    // act
    const outcome = await runInstallLedger(state, locationsFor("project", cwd), {
      ...projectInstallOptions(cwd),
      allowExistingRecord: true,
      cloneProbe: () =>
        Promise.resolve({
          result: { kind: "materialized", pluginRoot, resolvedSha: RESOLVED_SHA },
          resolvedSha: RESOLVED_SHA,
        }),
    });

    // assert
    assert.equal(outcome.kind, "installed");
    const record = state.marketplaces.marketplace?.plugins.empty;
    assert.equal(record?.resolvedSha, RESOLVED_SHA);
    assert.equal(record?.heldSha, sameCommit ? "c".repeat(40) : undefined);
  });
}

test("PURL-09 / VER-01 / D-77-02: a git-source install takes its root from the clone probe and its declared version", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-git-");
  const seeded = await seedPlugin(environment.cwd, {
    gitSource: { source: "url", url: "https://example.com/org/repo", sha: RESOLVED_SHA },
    components: { skills: ["alpha"] },
  });
  const locations = locationsFor("project", environment.cwd);
  const probed: unknown[] = [];

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    // The ledger injects THIS policy into the resolver, which stays
    // network-free: the resolver hands the parsed git source back and the
    // callback answers with the clone-anchored plugin root plus the sha it
    // captured on the way past.
    cloneProbe: async (options) => {
      probed.push(options.source);
      return Promise.resolve({
        result: { kind: "materialized", pluginRoot: seeded.pluginRoot, resolvedSha: RESOLVED_SHA },
        resolvedSha: RESOLVED_SHA,
      });
    },
  });

  // assert
  assert.deepStrictEqual(probed, [
    {
      kind: "url",
      raw: "https://example.com/org/repo",
      sha: RESOLVED_SHA,
      url: "https://example.com/org/repo",
    },
  ]);
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.resolved.pluginRoot, seeded.pluginRoot);
  // VER-01: the declared version wins over the commit, and D-77-02 persists
  // the full 40-hex sha beside it.
  assert.equal(ledgerOutcome.summary.version, "0.0.1");
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.equal(record?.version, "0.0.1");
  assert.equal(record?.resolvedSha, RESOLVED_SHA);
});

for (const withContext of [true, false]) {
  test(`D-SG-18: the clone probe gets the plugin's subject and ${withContext ? "the ledger's" : "no"} transport context`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-transport-");
    const seeded = await seedPlugin(environment.cwd, {
      gitSource: { source: "url", url: "https://example.com/org/repo", sha: RESOLVED_SHA },
      components: { skills: ["alpha"] },
    });
    const locations = locationsFor("project", environment.cwd);
    const transportContext = defaultPluginTransportContext({});
    const probed: unknown[] = [];

    // act
    await runInstallLedger(seeded.state, locations, {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
      ...(withContext && { transportContext }),
      cloneProbe: (options) => {
        probed.push({ subject: options.subject, context: options.transportContext });
        return Promise.resolve({
          result: {
            kind: "materialized",
            pluginRoot: seeded.pluginRoot,
            resolvedSha: RESOLVED_SHA,
          },
          resolvedSha: RESOLVED_SHA,
        });
      },
    });

    // assert
    assert.deepStrictEqual(probed, [
      { subject: "empty@marketplace", context: withContext ? transportContext : undefined },
    ]);
  });
}

test("GV-01: a git-source install that declares no version records its 12-hex commit", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-git-unversioned-");
  const seeded = await seedPlugin(environment.cwd, {
    gitSource: { source: "url", url: "https://example.com/org/repo", sha: RESOLVED_SHA },
    components: { skills: ["alpha"] },
    pluginJson: { version: undefined },
  });
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    cloneProbe: () =>
      Promise.resolve({
        result: { kind: "materialized", pluginRoot: seeded.pluginRoot, resolvedSha: RESOLVED_SHA },
        resolvedSha: RESOLVED_SHA,
      }),
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.version, "0123456789ab");
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty?.resolvedSha, RESOLVED_SHA);
});

test("RESV-03: a source pin override materializes the pinned commit, not the entry's own ref", async (t) => {
  // arrange: the entry names a ref-less source, so only the override can put a
  // sha on what the probe is handed.
  const environment = await createHermeticEnvironment(t, "install-outcome-pin-");
  const seeded = await seedPlugin(environment.cwd, {
    gitSource: { source: "url", url: "https://example.com/org/repo" },
    components: { skills: ["alpha"] },
  });
  const locations = locationsFor("project", environment.cwd);
  const probed: unknown[] = [];

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    sourcePinOverride: RESOLVED_SHA,
    cloneProbe: async (options) => {
      probed.push(options.source);
      return Promise.resolve({
        result: { kind: "materialized", pluginRoot: seeded.pluginRoot, resolvedSha: RESOLVED_SHA },
        resolvedSha: RESOLVED_SHA,
      });
    },
  });

  // assert: the override rides the source's `sha`, which is what routes the
  // probe down its already-pinned arm rather than adding a second one.
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.version, "0.0.1");
  assert.deepStrictEqual(probed, [
    {
      kind: "url",
      raw: "https://example.com/org/repo",
      sha: RESOLVED_SHA,
      url: "https://example.com/org/repo",
    },
  ]);
});

test("the callback reaches the real clone probe through the ledger's own cache seam", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-git-seam-");
  const seeded = await seedPlugin(environment.cwd, {
    gitSource: { source: "url", url: "https://example.com/org/repo", sha: RESOLVED_SHA },
    components: { skills: ["alpha"] },
  });
  const locations = locationsFor("project", environment.cwd);
  const cloned: Array<{ readonly cloneUrl: string; readonly pin: string }> = [];
  // No `cloneProbe` override here: the callback falls through to the REAL
  // probe, which is kept network-free by the cache seam below, an optional
  // member the callback forwards only when the caller supplied it.

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    cloneCacheSeam: {
      resolvePluginPin: (args) =>
        Promise.resolve({ cloneUrl: canonicalCloneUrl(args.source), pin: RESOLVED_SHA }),
      materializePluginClone: (args) => {
        cloned.push({ cloneUrl: args.cloneUrl, pin: args.pin });
        return Promise.resolve(seeded.pluginRoot);
      },
      materializeOrRefreshPluginMirror: () =>
        Promise.reject(new Error("a sha-pinned source must not reach the mirror path")),
      materializePluginCommitCopy: () =>
        Promise.reject(new Error("a sha-pinned source must not reach the commit copy")),
    },
  });

  // assert
  // PURL-04: a sha-pinned source resolves its pin and clones it once; the
  // unpinned mirror path is never taken.
  assert.deepStrictEqual(cloned, [{ cloneUrl: "https://example.com/org/repo", pin: RESOLVED_SHA }]);
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.resolved.pluginRoot, seeded.pluginRoot);
  assert.equal(ledgerOutcome.summary.version, "0.0.1");
});

test("TAGS-01/03 (D-07-06/07) / GV-01: a pinned path-source install records the tag's commit, its semver and its oid", async (t) => {
  // arrange: the entry names a default path source (no gitSource), the shape
  // a marketplace-relative dependency declares. The cascade would set both
  // overrides together from ONE member.pin -- this drives the ledger the same
  // way, directly.
  const environment = await createHermeticEnvironment(t, "install-outcome-path-pin-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const marketplaceRoot = seeded.state.marketplaces.marketplace?.marketplaceRoot;
  assert.ok(marketplaceRoot !== undefined, "the fixture records the marketplace it seeds");
  const probed: unknown[] = [];
  const bundles: unknown[] = [];
  const cloneCandidates = new Set<string>();

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    sourcePinOverride: RESOLVED_SHA,
    resolvedVersion: "2.1.0",
    cloneCandidates,
    pathPinProbe: ({ onCloneCreated, resolveAuth, ...options }) => {
      onCloneCreated?.("path-clone");
      // D-SG-09: the tag copy's fetch gets the bundle a clone of the
      // marketplace host builds.
      const bundle = resolveAuth?.("https://example.com/acme/marketplace", "url");
      bundles.push(bundle);
      probed.push(options);
      return Promise.resolve({
        kind: "materialized",
        pluginRoot: seeded.pluginRoot,
        resolvedSha: RESOLVED_SHA,
      });
    },
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.resolved.pluginRoot, seeded.pluginRoot);
  // GV-01: the declared version with the tag's commit, as Claude Code records
  // it, and RESV-05's tag semver apart, which the ranges read.
  assert.equal(ledgerOutcome.summary.version, "0.0.1-0123456789ab");
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.deepStrictEqual(
    [record?.version, record?.resolvedVersion, record?.resolvedSha],
    ["0.0.1-0123456789ab", "2.1.0", RESOLVED_SHA],
  );
  assert.deepStrictEqual(probed, [
    {
      locations,
      marketplaceRoot,
      marketplaceSource: pathSource("./marketplace"),
      marketplaceName: "marketplace",
      pathSource: { kind: "path", raw: "./plugins/empty", logical: "./plugins/empty" },
      tagOid: RESOLVED_SHA,
    },
  ]);
  assert.deepStrictEqual(bundles, [{ host: "example.com" }]);
  assert.deepStrictEqual(cloneCandidates, new Set(["path-clone"]));
});

test("an unpinned path-source install threads neither pathPluginPin nor resolvePathPluginRoot", async (t) => {
  // arrange: no `sourcePinOverride`, so the ordinary marketplaceRoot-anchored
  // resolution runs, and a `pathPinProbe` that would otherwise reveal itself
  // must never be reached.
  const environment = await createHermeticEnvironment(t, "install-outcome-path-unpinned-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    pathPinProbe: () =>
      Promise.reject(new Error("an unpinned path install must never probe a tag")),
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.resolved.pluginRoot, seeded.pluginRoot);
});

test("D-07-06: with no pathPinProbe override, a pinned path-source install falls through to the real materializeMarketplaceTagClone", async (t) => {
  // arrange: a real git repository standing in for the marketplace clone, so
  // the DEFAULT `opts.pathPinProbe ?? materializeMarketplaceTagClone` right
  // side is what runs, not a test double.
  const environment = await createHermeticEnvironment(t, "install-outcome-path-pin-real-");
  const seeded = await seedPlugin(environment.cwd);
  const marketplaceRoot = seeded.state.marketplaces.marketplace?.marketplaceRoot;
  assert.ok(marketplaceRoot !== undefined, "the fixture records the marketplace it seeds");
  const checkout = await initGitTestCheckout(marketplaceRoot);
  const tagOid = await checkout.commitAll("release 1.0.0");
  await checkout.run("tag", "empty--v1.0.0", tagOid);
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    sourcePinOverride: tagOid,
    pinVersionOverride: "1.0.0",
  });

  // assert
  assert.ok(ledgerOutcome.kind === "installed");
  assert.equal(ledgerOutcome.summary.version, "1.0.0");
  const record = seeded.state.marketplaces.marketplace?.plugins.empty;
  assert.strictEqual(Object.hasOwn(record ?? {}, "manifestName"), false);
  assert.equal(record?.resolvedSha, tagOid);
  assert.ok(
    record?.resolvedSource.includes(`${path.sep}plugin-clones${path.sep}`),
    `resolvedSource does not sit inside plugin-clones/: ${record?.resolvedSource}`,
  );
});

test("D-07-06: a pinned path-source install whose callback does not materialize fails the install gate, never stamping resolvedSha", async (t) => {
  // arrange: the `resolvePathPluginRoot` callback's non-materialized arms
  // (escapes / missing-subdir / not-cached) must reach the SAME install gate
  // a git source's callback already does -- resolveStrict reports
  // unavailable, and requireInstallable refuses it before any state write.
  const environment = await createHermeticEnvironment(t, "install-outcome-path-pin-missing-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act
  const blocked = runInstallLedger(seeded.state, locations, {
    ctx: notificationContext(),
    run: runWithNothingLoaded(),
    cwd: environment.cwd,
    marketplace: "marketplace",
    plugin: "empty",
    scope: "project",
    consentView: "none",
    removalOps: createRemovalOps(),
    env: {},
    sourcePinOverride: RESOLVED_SHA,
    pinVersionOverride: "2.1.0",
    pathPinProbe: () =>
      Promise.resolve({ kind: "missing-subdir", detail: "tag tree has no ./plugins/empty" }),
  });

  // assert
  await assert.rejects(blocked, (error: unknown) => {
    assert.ok(error instanceof PluginShapeError);
    assert.equal(error.shape.kind, "not-installable");
    return true;
  });
  assert.equal(seeded.state.marketplaces.marketplace?.plugins.empty, undefined);
});

test("UPD-DEP-D1: previewInstall admits an installable plugin and writes nothing", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["tool"] } });
  const locations = locationsFor("project", environment.cwd);
  const stateBefore = structuredClone(seeded.state);
  const bytesBefore = await readFile(locations.stateJsonPath, "utf8");

  // act
  const commit = await previewInstall(
    seeded.state,
    locations,
    projectInstallOptions(environment.cwd),
  );

  // assert
  assert.strictEqual(commit, undefined);
  assert.deepStrictEqual(seeded.state, stateBefore);
  assert.strictEqual(await readFile(locations.stateJsonPath, "utf8"), bytesBefore);
  await assert.rejects(readdir(locations.skillsTargetDir), { code: "ENOENT" });
});

test("GV-01: a plugin directory copy whose declared version satisfies its range previews clean", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-directory-ok-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);

  // act & assert
  await assert.doesNotReject(
    previewInstall(seeded.state, locations, {
      ...projectInstallOptions(environment.cwd),
      directoryPin: { range: ">=0.0.1 <0.0.2-0", declared: "^0.0.1", requiredBy: [] },
    }),
  );
});

for (const { label, pluginJson, requiredBy, message } of [
  {
    label: "a declared version outside its range",
    pluginJson: {},
    requiredBy: ["app@marketplace", "tool@marketplace"],
    message:
      '"empty" from the Anthropic Directory is pinned to its listed commit (version 0.0.1), which does not satisfy ^1.0.0 required by "app", "tool".',
  },
  {
    label: "no declared version",
    pluginJson: { version: undefined },
    requiredBy: [],
    message:
      '"empty" from the Anthropic Directory is pinned to its listed commit (no version), which does not satisfy ^1.0.0.',
  },
  {
    label: "a 120-character version and requirer",
    pluginJson: { version: `0.0.1-${"z".repeat(114)}` },
    requiredBy: [`${"r".repeat(120)}@marketplace`],
    message: `"empty" from the Anthropic Directory is pinned to its listed commit (version 0.0.1-${"z".repeat(114)}), which does not satisfy ^1.0.0 required by "${"r".repeat(120)}".`,
  },
  {
    label: "a version and a requirer past 120 characters",
    pluginJson: { version: `0.0.1-${"z".repeat(124)}` },
    requiredBy: [`${"r".repeat(130)}@marketplace`],
    message: `"empty" from the Anthropic Directory is pinned to its listed commit (version 0.0.1-${"z".repeat(114)}…), which does not satisfy ^1.0.0 required by "${"r".repeat(120)}…".`,
  },
]) {
  test(`GV-01: a plugin directory copy with ${label} refuses the install as Claude Code does`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-directory-refused-");
    const seeded = await seedPlugin(environment.cwd, { pluginJson });
    const locations = locationsFor("project", environment.cwd);

    // act & assert
    await assert.rejects(
      previewInstall(seeded.state, locations, {
        ...projectInstallOptions(environment.cwd),
        directoryPin: { range: ">=1.0.0 <2.0.0-0", declared: "^1.0.0", requiredBy },
      }),
      (error: unknown) => {
        assert.ok(error instanceof DirectoryPinUnsatisfiedError);
        assert.strictEqual(error.message, message);
        return true;
      },
    );
  });
}

test("GV-01 / D-PL3-09: a plugin directory refusal cuts a plugin name past 120 characters at 120", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-directory-long-name-");
  const pluginName = "p".repeat(130);
  const seeded = await seedPlugin(environment.cwd, { pluginName });
  const locations = locationsFor("project", environment.cwd);

  // act & assert
  await assert.rejects(
    previewInstall(seeded.state, locations, {
      ...projectInstallOptions(environment.cwd),
      plugin: pluginName,
      directoryPin: { range: ">=1.0.0 <2.0.0-0", declared: "^1.0.0", requiredBy: [] },
    }),
    (error: unknown) => {
      assert.ok(error instanceof DirectoryPinUnsatisfiedError);
      assert.strictEqual(
        error.message,
        `"${"p".repeat(120)}…" from the Anthropic Directory is pinned to its listed commit (version 0.0.1), which does not satisfy ^1.0.0.`,
      );
      return true;
    },
  );
});

test("UPD-DEP-D1: previewInstall throws what the gate throws for a plugin pi supports only in part", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-partial-");
  const seeded = await seedPlugin(environment.cwd, {
    pluginJson: { experimental: { themes: "./themes" } },
  });
  const locations = locationsFor("project", environment.cwd);

  // act & assert
  await assert.rejects(
    previewInstall(seeded.state, locations, projectInstallOptions(environment.cwd)),
    (error: unknown) => {
      assert.ok(error instanceof PluginShapeError);
      assert.equal(error.shape.kind, "not-installable");
      return true;
    },
  );
});

test("UPD-DEP-D1: previewInstall reads a marketplace only the user scope records without adding it", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-user-");
  const seeded = await seedPlugin(environment.cwd, {
    marketplaceScope: "user",
    pluginJson: { experimental: { themes: "./themes" } },
  });
  const locations = locationsFor("project", environment.cwd);

  // act & assert
  await assert.rejects(
    previewInstall(seeded.state, locations, projectInstallOptions(environment.cwd)),
    PluginShapeError,
  );
  assert.deepStrictEqual(seeded.state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
});

test("UPD-DEP-D1: previewInstall leaves a marketplace neither scope records to the ledger", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-absent-");
  const locations = locationsFor("project", environment.cwd);
  const state: ExtensionState = { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION };

  // act
  const commit = await previewInstall(state, locations, projectInstallOptions(environment.cwd));

  // assert
  assert.strictEqual(commit, undefined);
  assert.deepStrictEqual(state, { marketplaces: {}, schemaVersion: STATE_SCHEMA_VERSION });
});

test("D-PL4-01: previewInstall answers the commit a git source's preflight resolved", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-git-");
  const seeded = await seedPlugin(environment.cwd, {
    gitSource: { source: "url", url: "https://example.com/org/repo" },
    components: { skills: ["alpha"] },
  });
  const locations = locationsFor("project", environment.cwd);
  const cloneCandidates = new Set<string>();

  // act
  const commit = await previewInstall(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    cloneCandidates,
    cloneProbe: (options) => {
      assert.strictEqual(options.cloneCandidates, cloneCandidates);
      return Promise.resolve({
        result: { kind: "materialized", pluginRoot: seeded.pluginRoot, resolvedSha: RESOLVED_SHA },
        resolvedSha: RESOLVED_SHA,
      });
    },
  });

  // assert
  assert.strictEqual(commit, RESOLVED_SHA);
});

test("D-PL4-04: previewInstall refuses an agent target a user's file holds and writes nothing", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-agent-");
  const seeded = await seedPlugin(environment.cwd, { components: { agents: ["gamma"] } });
  const locations = locationsFor("project", environment.cwd);
  const target = path.join(locations.agentsDir, "pi-claude-marketplace-empty-gamma.md");
  await mkdir(locations.agentsDir, { recursive: true });
  await writeFile(target, "User's own agent.\n");
  const stateBefore = structuredClone(seeded.state);

  // act & assert
  await assert.rejects(
    previewInstall(seeded.state, locations, projectInstallOptions(environment.cwd)),
    (error: unknown) => {
      assert.ok(error instanceof AgentTargetOccupiedError);
      assert.strictEqual(error.targetPath, target);
      return true;
    },
  );
  assert.strictEqual(await readFile(target, "utf8"), "User's own agent.\n");
  await assert.rejects(readFile(locations.agentsIndexPath), { code: "ENOENT" });
  assert.deepStrictEqual(seeded.state, stateBefore);
});

for (const relation of [
  { kind: "shared" },
  { kind: "uncertain", reason: "project workflow folder: ELOOP" },
] satisfies DirectoryRelation[]) {
  test(`WISO-01: previewInstall refuses a project plugin with a workflow while the workflow folders are ${relation.kind}, and writes nothing`, async (t) => {
    // arrange
    const environment = await createHermeticEnvironment(t, "install-outcome-preview-workflow-");
    const seeded = await seedPlugin(environment.cwd, { components: { workflows: ["delta"] } });
    const filesBefore = await readdir(environment.root, { recursive: true });

    // act
    const preview = previewInstall(seeded.state, locationsFor("project", environment.cwd), {
      ...projectInstallOptions(environment.cwd),
      relateWorkflowDirs: () => Promise.resolve(relation),
    });

    // assert
    await assert.rejects(preview, (error: unknown) => {
      assert.ok(error instanceof WorkflowFolderSharedError);
      assert.strictEqual(error.plugin, "empty@marketplace");
      assert.strictEqual(error.relation, relation.kind);
      return true;
    });
    assert.deepStrictEqual(await readdir(environment.root, { recursive: true }), filesBefore);
  });
}

test("WISO-01: previewInstall admits a project plugin with no workflows while the workflow folders are shared", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-no-workflow-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["alpha"] } });

  // act & assert
  await assert.doesNotReject(
    previewInstall(seeded.state, locationsFor("project", environment.cwd), {
      ...projectInstallOptions(environment.cwd),
      relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
    }),
  );
});

test("WISO-02: previewInstall refuses a workflow name whose file the project scope claims, and writes nothing", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-taken-");
  const seeded = await seedPlugin(environment.cwd, { components: { workflows: ["delta"] } });
  const locations = locationsFor("user", environment.cwd);
  const occupied = await locations.workflowArtifactPath("empty:delta");
  await mkdir(locations.workflowsSavedDir, { recursive: true });
  await writeFile(occupied, "OCCUPIED\n");
  const stateBefore = structuredClone(seeded.state);
  const filesBefore = await readdir(environment.root, { recursive: true });

  // act
  const preview = previewInstall(seeded.state, locations, {
    ...projectInstallOptions(environment.cwd),
    scope: "user",
    relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
    readWorkflowClaims: () => Promise.resolve({ kind: "read", names: new Set(["empty:delta"]) }),
  });

  // assert
  await assert.rejects(preview, (error: unknown) => {
    assert.ok(error instanceof WorkflowTargetOccupiedError);
    assert.deepStrictEqual(
      { workflow: error.workflow, holder: error.holder },
      { workflow: "empty:delta", holder: "project" },
    );
    return true;
  });
  assert.deepStrictEqual(await readdir(environment.root, { recursive: true }), filesBefore);
  assert.strictEqual(await readFile(occupied, "utf8"), "OCCUPIED\n");
  assert.deepStrictEqual(seeded.state, stateBefore);
});

test("WISO-03: previewInstall admits a disabled record's own workflow file", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-own-");
  const { locations, state } = await seedWorkflowReenable(environment.cwd, ["empty:delta"]);

  // act & assert
  await assert.doesNotReject(
    previewInstall(state, locations, {
      ...projectInstallOptions(environment.cwd),
      scope: "user",
      allowExistingRecord: true,
      relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
      readWorkflowClaims: () => Promise.resolve({ kind: "read", names: new Set(["empty:gone"]) }),
    }),
  );
});

test("WISO-03: previewInstall refuses a disabled record's workflow name that the project scope claims", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-kept-");
  const { locations, state } = await seedWorkflowReenable(environment.cwd, ["empty:delta"]);

  // act
  const preview = previewInstall(state, locations, {
    ...projectInstallOptions(environment.cwd),
    scope: "user",
    allowExistingRecord: true,
    relateWorkflowDirs: () => Promise.resolve({ kind: "shared" }),
    readWorkflowClaims: () => Promise.resolve({ kind: "read", names: new Set(["empty:delta"]) }),
  });

  // assert
  await assert.rejects(preview, (error: unknown) => {
    assert.ok(error instanceof WorkflowTargetOccupiedError);
    assert.deepStrictEqual(
      { workflow: error.workflow, holder: error.holder },
      { workflow: "empty:delta", holder: "project" },
    );
    return true;
  });
});

test("UPD-DEP-D1: previewInstall throws the PI-6 conflict with a name another plugin owns", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-preview-conflict-");
  const seeded = await seedPlugin(environment.cwd, { components: { skills: ["tool"] } });
  const locations = locationsFor("project", environment.cwd);
  const installedState = structuredClone(seeded.state);
  await runInstallLedger(installedState, locations, projectInstallOptions(environment.cwd));
  const marketplace = installedState.marketplaces.marketplace;
  const record = marketplace?.plugins.empty;
  assert.ok(marketplace !== undefined && record !== undefined);
  marketplace.plugins = { other: record };

  // act & assert
  await assert.rejects(
    previewInstall(installedState, locations, projectInstallOptions(environment.cwd)),
    CrossPluginConflictError,
  );
});

test("D-PL9-05: runs the packages phase after the workflows phase and before the state phase", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-phase-order-");
  const seeded = await seedPlugin(environment.cwd);
  const locations = locationsFor("project", environment.cwd);
  const phaseNames: string[] = [];
  const transaction = {
    runPhases: <C>(phases: readonly Phase<C>[], ctx: C) => {
      phaseNames.push(...phases.map((phase) => phase.name));
      return runPhases(phases, ctx);
    },
  };

  // act
  const ledgerOutcome = await runInstallLedger(
    seeded.state,
    locations,
    {
      ctx: notificationContext(),
      run: runWithNothingLoaded(),
      cwd: environment.cwd,
      marketplace: "marketplace",
      plugin: "empty",
      scope: "project",
      consentView: "none",
      removalOps: createRemovalOps(),
      env: {},
    },
    undefined,
    transaction,
  );

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.deepStrictEqual(phaseNames, [
    "skills",
    "commands",
    "agents",
    "hooks",
    "mcp",
    "workflows",
    "packages",
    "state",
  ]);
});

test("D-PL9-03: installs a plugin outside the extension root and notes the package install its folder needs", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-outside-packages-");
  const seeded = await seedPlugin(environment.cwd);
  await writeFile(
    path.join(seeded.pluginRoot, "package.json"),
    JSON.stringify({ name: "empty", dependencies: { "pkd-dep": "1.0.0" } }),
  );
  await writeFile(path.join(seeded.pluginRoot, "package-lock.json"), '{"lockfileVersion":3}');
  const locations = locationsFor("project", environment.cwd);

  // act
  const ledgerOutcome = await runInstallLedger(
    seeded.state,
    locations,
    projectInstallOptions(environment.cwd),
  );

  // assert
  assert.strictEqual(ledgerOutcome.kind, "installed");
  assert.deepStrictEqual(
    ledgerOutcome.summary.discoveryWarnings.map((w) => w.message),
    [
      `Skipped installing this plugin's dependencies: its folder in the marketplace "marketplace" is outside the folders this extension manages, so it was not changed. To install them, run "npm ci --ignore-scripts --workspaces=false --no-audit --no-fund" in that folder.`,
    ],
  );
  assert.strictEqual(seeded.state.marketplaces.marketplace?.plugins.empty?.version, "0.0.1");
  assert.deepStrictEqual((await readdir(seeded.pluginRoot)).sort(), [
    ".claude-plugin",
    "package-lock.json",
    "package.json",
  ]);
});

test("D-PL9-05: a state phase failure removes the node_modules the packages phase created in a contained plugin", async (t) => {
  // arrange
  const environment = await createHermeticEnvironment(t, "install-outcome-packages-undo-");
  const locations = locationsFor("project", environment.cwd);
  const seeded = await seedPlugin(path.join(locations.extensionRoot, "sources", "fixture"));
  await writeFile(
    path.join(seeded.pluginRoot, "package.json"),
    JSON.stringify({ name: "empty", dependencies: { "pkd-dep": "1.0.0" } }),
  );
  await writeFile(
    path.join(seeded.pluginRoot, "package-lock.json"),
    JSON.stringify({
      lockfileVersion: 3,
      packages: {
        "": { dependencies: { "pkd-dep": "1.0.0" } },
        "node_modules/pkd-dep": {
          version: "1.0.0",
          resolved: "https://registry.npmjs.org/pkd-dep/-/pkd-dep-1.0.0.tgz",
          integrity: "sha512-AAAA",
        },
      },
    }),
  );
  const installedBeforeState: string[][] = [];
  const packageInstallOps: PackageInstallOps = {
    runPackageManager: async (request) => {
      await mkdir(path.join(request.cwd, "node_modules", "pkd-dep"), { recursive: true });
      return { code: 0, stdout: "", stderr: "", timedOut: false };
    },
    runRegistryQuery: () => assert.fail("a lockfile without http links queries no registry"),
    newWorkDirName: () => "work-1",
  };
  const transaction = {
    packageInstallOps,
    runPhases: <C>(phases: readonly Phase<C>[], ctx: C) =>
      runPhases(
        phases.map((phase): Phase<C> =>
          phase.name === "state"
            ? {
                ...phase,
                do: async () => {
                  installedBeforeState.push(
                    (await readdir(path.join(seeded.pluginRoot, "node_modules"))).sort(),
                  );
                  throw new Error("state phase failed");
                },
              }
            : phase,
        ),
        ctx,
      ),
  };

  // act & assert
  await assert.rejects(
    runInstallLedger(
      seeded.state,
      locations,
      projectInstallOptions(environment.cwd),
      undefined,
      transaction,
    ),
    /state phase failed/,
  );

  // assert
  assert.deepStrictEqual(installedBeforeState, [[".pi-claude-marketplace", "pkd-dep"]]);
  assert.deepStrictEqual((await readdir(seeded.pluginRoot)).sort(), [
    ".claude-plugin",
    "package-lock.json",
    "package.json",
  ]);
});

/**
 * D-P3-10: a ledger summary that staged the adapter's subset of the declared
 * servers, so a producer reading the staged count instead of the declaration
 * gives a different answer.
 */
function summaryDeclaring(
  declaredMcpServers: Record<string, Record<string, unknown>>,
  stagedMcpServerNames: readonly string[],
): InstallLedgerSummary {
  const cwd = path.join(path.sep, "work");
  const locations = locationsFor("project", cwd);
  return {
    agentForeignFailures: [],
    bridgeWarnings: [],
    cwd,
    discoveryWarnings: [],
    forkCount: 0,
    frontmatterDegradations: [],
    hookEntries: [],
    locations,
    marketplace: "marketplace",
    mcpConfigNotices: [],
    plugin: "servers",
    pluginDataDir: path.join(locations.dataRoot, "marketplace", "servers"),
    resolved: {
      componentPaths: { agents: [], commands: [], skills: [], workflows: [] },
      declaredMcpServers,
      defaultEnabled: true,
      installable: true,
      mcpServers: {},
      name: "servers",
      notes: [],
      pluginRoot: path.join(cwd, "servers"),
      state: "installable",
      supported: [],
      unsupported: [],
    },
    stagedAgentNames: [],
    stagedCommandNames: [],
    stagedMcpServerNames: [...stagedMcpServerNames],
    stagedSkillNames: [],
    stagedWorkflowNames: [],
    version: "1.0.0",
  };
}

for (const { title, declaredMcpServers, staged, runEvery } of [
  {
    title:
      "D-P3-10 / D-MB-07: an install declaring an sse and a bare-elicitation server carries the split state",
    declaredMcpServers: {
      events: { type: "sse", url: "https://mcp.example.com/sse" },
      asker: { command: "node", bareElicitationCapability: true },
    },
    staged: ["events"],
    runEvery: "split",
  },
  {
    title: "D-P3-10 / D-MB-07: an install declaring a stdio server carries both implementations",
    declaredMcpServers: { tool: { command: "node" } },
    staged: ["tool"],
    runEvery: "both",
  },
  {
    title:
      "D-P3-10 / D-MB-07: an install whose only server the adapter blocks still carries Pi's built-in MCP",
    declaredMcpServers: { asker: { command: "node", bareElicitationCapability: true } },
    staged: [],
    runEvery: "builtin",
  },
] as const) {
  test(title, () => {
    // arrange
    const summary = summaryDeclaring(declaredMcpServers, staged);

    // act
    const outcome = installedPluginOutcome(summary, [], false);

    // assert
    assert.deepStrictEqual(outcome.status === "installed" && outcome.declaresMcp, {
      kind: "mcp",
      runEvery,
    });
  });
}

test("D-RG14-04: an install with an MCP tool hook and no server needs the adapter", () => {
  // arrange
  const summary: InstallLedgerSummary = { ...summaryDeclaring({}, []), mcpToolHook: true };

  // act
  const outcome = installedPluginOutcome(summary, [], false);

  // assert
  assert.deepStrictEqual(outcome, {
    status: "installed",
    version: "1.0.0",
    resourcesChanged: false,
    declaresAgents: false,
    declaresMcp: { kind: "mcp", runEvery: "adapter" },
    declaresWorkflows: false,
  });
});

test("stages the manifest key and records the declared server", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "install-mcp-prefix-");
  const { state } = await seedPlugin(cwd, {
    pluginJson: { name: "tools" },
    mcpServers: { srv: { command: "node" } },
  });
  const locations = locationsFor("project", cwd);

  // act
  const outcome = await runInstallLedger(state, locations, projectInstallOptions(cwd));

  // assert
  assert.strictEqual(outcome.kind, "installed");
  assert.deepStrictEqual(state.marketplaces.marketplace?.plugins.empty?.resources.mcpServers, [
    "srv",
  ]);
  const doc = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8")) as {
    mcpServers: object;
  };
  assert.deepStrictEqual(Object.keys(doc.mcpServers), ["plugin_tools_srv_"]);
});

for (const [command, previous] of [
  ["install", "empty"],
  ["enable", "previous"],
] as const) {
  test(`${command} restores a choice under the old prefix ${previous}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-choice-");
    const { state } = await seedPlugin(cwd, {
      preinstalled: command === "enable",
      pluginJson: { name: "tools" },
      mcpServers: { srv: { command: "node" } },
    });
    if (command === "enable") {
      const record = state.marketplaces.marketplace?.plugins.empty;
      assert.ok(record);
      record.manifestName = previous;
    }

    const locations = locationsFor("project", cwd);
    await mkdir(path.dirname(locations.mcpAdapterJsonPath), { recursive: true });
    await writeFile(
      locations.mcpAdapterJsonPath,
      JSON.stringify({
        _piClaudeMarketplace: {
          serverChoices: {
            [`plugin_${previous}_srv_`]: {
              plugin: "empty",
              marketplace: "marketplace",
              fields: { disabled: true },
            },
          },
        },
      }),
    );

    // act
    const outcome = await runInstallLedger(state, locations, {
      ...projectInstallOptions(cwd),
      allowExistingRecord: command === "enable",
    });

    // assert
    assert.strictEqual(outcome.kind, "installed");
    const doc: unknown = JSON.parse(await readFile(locations.mcpAdapterJsonPath, "utf8"));
    assert.partialDeepStrictEqual(doc, { mcpServers: { plugin_tools_srv_: { disabled: true } } });
  });
}

test("a repeated preview keeps its names but a different owner blocks the incoming plugin", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "reserved-preview-");
  const { state } = await seedPlugin(cwd, { components: { skills: ["tool"] } });
  const locations = locationsFor("project", cwd);
  const previewOwners = new Map<string, string>();
  const opts = { ...projectInstallOptions(cwd), previewOwners };

  // act
  await previewInstall(state, locations, opts);
  await previewInstall(state, locations, opts);

  // assert
  assert.deepStrictEqual([...previewOwners], [["skills:empty-tool", "empty@marketplace"]]);
  previewOwners.set("skills:empty-tool", "empty@other");
  await assert.rejects(previewInstall(state, locations, opts), CrossPluginConflictError);
});

test("a replacement preview refuses a foreign MCP server under its manifest name", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "mcp-rename-preview-");
  const { state } = await seedPlugin(cwd, {
    pluginJson: { name: "shared" },
    mcpServers: { srv: { command: "node" } },
  });
  const locations = locationsFor("project", cwd);
  const bytes = '{"mcpServers":{"plugin_shared_srv_":{"command":"foreign"}}}';
  await mkdir(locations.scopeRoot, { recursive: true });
  const previewOwners = new Map<string, string>();
  const opts = { ...projectInstallOptions(cwd), previewOwners, replaces: { plugin: "old" } };
  await previewInstall(state, locations, opts);
  await writeFile(locations.mcpAdapterJsonPath, bytes);

  // act & assert
  await assert.rejects(previewInstall(state, locations, opts), McpServerCollisionError);
  assert.deepStrictEqual([...previewOwners.values()], ["empty@marketplace"]);
  assert.equal(await readFile(locations.mcpAdapterJsonPath, "utf8"), bytes);
});

test("only the outgoing plugin gives up its generated names in a preview", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "rename-preview-");
  const { state } = await seedPlugin(cwd, {
    components: { skills: ["tool"], commands: ["deploy"], agents: ["agent"], workflows: ["ship"] },
  });
  const locations = locationsFor("project", cwd);
  const opts = projectInstallOptions(cwd);
  await runInstallLedger(state, locations, opts);
  const mp = state.marketplaces.marketplace;
  assert.ok(mp?.plugins.empty);
  const renamed = {
    ...state,
    marketplaces: { marketplace: { ...mp, plugins: { old: mp.plugins.empty } } },
  };
  const before = structuredClone(renamed);

  // act & assert
  await assert.rejects(previewInstall(renamed, locations, opts), /conflict|colli|already|taken/i);
  await assert.rejects(
    previewInstall(renamed, locations, { ...opts, replaces: { plugin: "other" } }),
    /conflict|colli|already|taken/i,
  );
  await previewInstall(renamed, locations, { ...opts, replaces: { plugin: "old" } });
  assert.deepEqual(renamed, before);
});

test("records a verified package copy without a Git commit", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "install-npm-copy-");
  const { state } = await seedPlugin(cwd, { gitSource: { source: "npm", package: "demo" } });
  const locations = locationsFor("project", cwd);

  // act
  await withSourceSnapshots(
    locations,
    undefined,
    () => runEmptyPluginLedger(state, locations, cwd),
    {
      npm: async (_source, _work, tree) => {
        await mkdir(path.join(tree, ".claude-plugin"));
        await writeFile(
          path.join(tree, ".claude-plugin", "plugin.json"),
          JSON.stringify({ name: "empty", version: "1.2.3" }),
        );
        return tree;
      },
    },
  );

  // assert
  const record = state.marketplaces.marketplace?.plugins.empty;
  assert.ok(record?.snapshot);
  assert.strictEqual(
    record.resolvedSource,
    path.join(locations.pluginClonesDir, record.snapshot.key),
  );
  assert.strictEqual(record.version, "1.2.3");
  assert.strictEqual(record.resolvedSha, undefined);
});

test("checks the actual project fallback source before adding it", async (t) => {
  // arrange
  const { cwd } = await createHermeticEnvironment(t, "install-fallback-source-");
  const { state } = await seedPlugin(cwd, { marketplaceScope: "user" });
  const locations = locationsFor("project", cwd);
  const options = projectInstallOptions(cwd);

  // act
  await assert.rejects(
    resolveTargetScopeMarketplace(state, locations, options, "marketplace", "empty", "./other"),
    /does not match that source/,
  );
  await assert.rejects(
    resolveTargetScopeMarketplace(state, locations, options, "missing", "empty", "./marketplace"),
    /does not match that source/,
  );
  assert.deepEqual(state.marketplaces, {});
  const added = await resolveTargetScopeMarketplace(
    state,
    locations,
    options,
    "marketplace",
    "empty",
    "./marketplace",
  );

  // assert
  assert.equal(added?.marketplaceRoot, path.join(cwd, "marketplace"));
  assert.equal(added, state.marketplaces.marketplace);
});
