import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test, type TestContext } from "node:test";

import lockfile from "proper-lockfile";

import { pathSource } from "../../../extensions/pi-claude-marketplace/domain/source.ts";
import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import { defaultPluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts";
import { resolvePluginPin } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts";
import {
  addedMarketplaceBlocks,
  cascadeStagingDiagnostics,
  collectPostCommitWarnings,
  declareInstalledPlugin,
  declaredRowOutcome,
  dependencyInstallsMember,
  failedRowOutcome,
  handleCaughtInstallFailure,
  landedMoves,
  marketplaceBlockClone,
  movedMember,
  movedRows,
  promoteDependencyRecord,
  promotedRowOutcome,
  optionalDependenciesMember,
  reportCaughtInstallOptions,
  reportInstallOptions,
  standaloneMarketplaceRefusal,
  writeOrchestratedDeclarations,
  writeTurnedOnConfigEntries,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import { STATE_SCHEMA_VERSION } from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import {
  InvalidGitHubBaseUrlError,
  MarketplaceInLocalLayerOnlyError,
  MarketplaceSourceUndeclarableError,
  PluginShapeError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  runPhases,
  type Phase,
} from "../../../extensions/pi-claude-marketplace/transaction/phase-ledger.ts";
import { withLockedStateTransaction } from "../../../extensions/pi-claude-marketplace/transaction/with-state-guard.ts";
import { captureDebugLog } from "../../platform/debug-log-capture.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { savedKey, seedState } from "../scope-state-seeds.ts";

import { makeCtx } from "./install-flow-fixture.ts";
import { seedMarketplaceRecord } from "./marketplace-seed.ts";

import type { CascadeInstalledRow } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts";
import type { CascadeMemberOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts";
import type { CascadeFailureSink } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts";
import type { ResultInstallOptions } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts";
import type {
  InstallFailureCapture,
  InstallLedgerSummary,
} from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts";
import type { OptionalDependencyRows } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts";
import type { MovedDependency } from "../../../extensions/pi-claude-marketplace/orchestrators/types.ts";
import type { ScopeConfig } from "../../../extensions/pi-claude-marketplace/persistence/config-io.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type {
  ExtensionState,
  PluginInstallRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import type { SoftDepStatus } from "../../../extensions/pi-claude-marketplace/platform/pi-api.ts";
import type { McpConfigNotice } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { Scope } from "../../../extensions/pi-claude-marketplace/shared/types.ts";

const NO_OPTIONAL: OptionalDependencyRows = {
  declined: [],
  declinedKeys: [],
  rows: [],
  postCommitWarnings: [],
  mcpConfigNotices: [],
  stagingDiagnostics: [],
};

const EMPTY_RESOURCES: PluginInstallRecord["resources"] = {
  agents: [],
  hooks: [],
  mcpServers: [],
  prompts: [],
  skills: [],
  workflows: [],
};
/** The report of an install that has nothing to say about options. */
const NO_OPTIONS = { details: {}, notices: [] };
const REMOVAL_OPS = { rm: () => Promise.resolve() };

function pluginRecord(overrides: Partial<PluginInstallRecord> = {}): PluginInstallRecord {
  return {
    version: "1.2.3",
    resolvedSource: "/market/plugins/app",
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    resources: EMPTY_RESOURCES,
    enabled: true,
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    hookEntries: [],
    mcpServerConfigs: [],
    mcpBundle: false,
    dependencyDisabled: false,
    userConfig: null,
    compatibilityBasis: "neutral",
    ...overrides,
  };
}

function stateWith(record: PluginInstallRecord, sourceRoot = "/market"): ExtensionState {
  return {
    schemaVersion: STATE_SCHEMA_VERSION,
    marketplaces: {
      mp: {
        name: "mp",
        scope: "project",
        source: pathSource("./market"),
        addedFromCwd: "/workspace",
        manifestPath: path.join(sourceRoot, ".claude-plugin", "marketplace.json"),
        marketplaceRoot: sourceRoot,
        lastSuccessfulManifest: JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [],
        }),
        plugins: { app: record },
      },
    },
  };
}

function cascadeMember(overrides: Partial<CascadeMemberOutcome> = {}): CascadeMemberOutcome {
  return {
    key: "dep@mp",
    name: "dep",
    marketplace: "mp",
    requiredBy: "app@mp",
    version: "2.0.0",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    pluginRoot: "/market/plugins/dep",
    hasStagedHooks: false,
    userConfig: undefined,
    fellBackToCurrentCopy: false,
    reEnabledFromRecord: false,
    ...overrides,
  };
}

function installedRow(overrides: Partial<CascadeInstalledRow> = {}): CascadeInstalledRow {
  return {
    key: "dep@mp",
    version: "2.0.0",
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    fellBackToCurrentCopy: false,
    reEnabledFromRecord: false,
    ...overrides,
  };
}

function movedDependency(
  key = "dep@mp",
  reasons: readonly ["already disabled"] | readonly [] = [],
): MovedDependency {
  const at = key.lastIndexOf("@");
  return {
    key,
    name: key.slice(0, at),
    marketplace: key.slice(at + 1),
    row: {
      status: "updated",
      name: key,
      from: "1.0.0",
      to: "2.0.0",
      dependencies: [],
      reasons,
      severity: "info",
      needsReload: true,
    },
  };
}

async function tempLocations(
  t: TestContext,
  prefix: string,
): Promise<{
  readonly cwd: string;
  readonly locations: ScopedLocations;
}> {
  const cwd = await mkdtemp(path.join(tmpdir(), prefix));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  return { cwd, locations: locationsFor("project", cwd) };
}

function installSummary(args: {
  readonly cwd: string;
  readonly locations: ScopedLocations;
  readonly pluginDataDir: string;
  readonly discoveryWarnings?: InstallLedgerSummary["discoveryWarnings"];
  readonly bridgeWarnings?: InstallLedgerSummary["bridgeWarnings"];
  readonly frontmatterDegradations?: InstallLedgerSummary["frontmatterDegradations"];
  readonly agentForeignFailures?: InstallLedgerSummary["agentForeignFailures"];
  readonly hookEntries?: InstallLedgerSummary["hookEntries"];
  readonly forkCount?: number;
}): InstallLedgerSummary {
  const pluginRoot = path.join(args.cwd, "market", "plugins", "app");
  return {
    locations: args.locations,
    cwd: args.cwd,
    marketplace: "mp",
    plugin: "app",
    resolved: {
      state: "installable",
      installable: true,
      name: "app",
      pluginRoot,
      supported: [],
      unsupported: [],
      notes: [],
      componentPaths: { skills: [], commands: [], agents: [], workflows: [] },
      mcpServers: {},
      declaredMcpServers: {},
      defaultEnabled: true,
    },
    version: "1.2.3",
    pluginDataDir: args.pluginDataDir,
    frontmatterDegradations: args.frontmatterDegradations ?? [],
    stagedSkillNames: [],
    stagedCommandNames: [],
    stagedAgentNames: [],
    stagedMcpServerNames: [],
    stagedWorkflowNames: [],
    hookEntries: args.hookEntries ?? [],
    forkCount: args.forkCount ?? 0,
    bridgeWarnings: args.bridgeWarnings ?? [],
    discoveryWarnings: args.discoveryWarnings ?? [],
    agentForeignFailures: args.agentForeignFailures ?? [],
    mcpConfigNotices: [],
  };
}

const RECORDED_AGENT_NEEDS = [
  { name: "a fork", facts: { forkCount: 1 }, declaresAgents: true },
  { name: "a plugin agent hook", facts: { agentHook: true }, declaresAgents: true },
  { name: "a skill agent hook", facts: { skillAgentHook: true }, declaresAgents: true },
  {
    name: "both agent hooks",
    facts: { agentHook: true, skillAgentHook: true },
    declaresAgents: true,
  },
  { name: "no child requirement", facts: {}, declaresAgents: false },
] as const;

describe("writeOrchestratedDeclarations", () => {
  test("writes only a landed disabled declaration", async (t) => {
    // arrange
    const { locations } = await tempLocations(t, "install-results-declaration-");
    const current = { schemaVersion: 1 } satisfies ScopeConfig;

    // act
    await writeOrchestratedDeclarations({
      current,
      targetConfigPath: locations.baseConfigJsonPath,
      scopeRoot: locations.scopeRoot,
      plugin: "app",
      marketplace: "mp",
      landedDisabled: false,
    });
    await writeOrchestratedDeclarations({
      current,
      targetConfigPath: locations.baseConfigJsonPath,
      scopeRoot: locations.scopeRoot,
      plugin: "app",
      marketplace: "mp",
      landedDisabled: true,
    });

    // assert
    assert.match(await readFile(locations.baseConfigJsonPath, "utf8"), /"enabled": false/u);
  });
});

describe("collectPostCommitWarnings", () => {
  test("keeps discovery warnings and suppresses standalone hygiene warnings", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-warning-clean-");
    const summary = installSummary({
      cwd,
      locations,
      pluginDataDir: path.join(locations.dataRoot, "mp", "app"),
      discoveryWarnings: [{ kind: "discovery", message: "one resource was skipped" }],
    });

    // act
    const warnings = await collectPostCommitWarnings(summary, createCompletionCache(), false, () =>
      Promise.resolve(),
    );

    // assert
    assert.deepStrictEqual(warnings, ["one resource was skipped"]);
  });

  test("SCACHE-05: collects every orchestrated maintenance warning in order and only logs a failed cache drop", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-warning-failed-");
    const summary = installSummary({
      cwd,
      locations,
      pluginDataDir: path.join(cwd, "plugin-data", "app"),
      discoveryWarnings: [{ kind: "discovery", message: "discovery first" }],
      agentForeignFailures: [{ generatedName: "agent-a", reason: "foreign bytes" }],
      frontmatterDegradations: [
        { kind: "skill", generatedName: "skill-a", parseError: "bad frontmatter" },
      ],
      bridgeWarnings: [{ kind: "hygiene", message: "bridge cleanup deferred" }],
    });
    const completionCache = createCompletionCache();
    t.mock.method(completionCache, "dropMarketplaceCache", () =>
      Promise.reject(new Error("cache locked")),
    );
    const logged = captureDebugLog(t);

    // act
    const warnings = await collectPostCommitWarnings(summary, completionCache, true, () =>
      Promise.reject(new Error("mkdir denied")),
    );

    // assert
    assert.deepStrictEqual(warnings, [
      "discovery first",
      `Plugin "app" installed; data dir creation deferred at ${summary.pluginDataDir}: mkdir denied`,
      'Plugin "app" installed; 1 pre-existing agent file(s) preserved on disk: agent-a: foreign bytes',
      "app/skill-a: bad frontmatter",
      "bridge cleanup deferred",
    ]);
    assert.strictEqual(logged.length, 5);
    assert.deepStrictEqual(
      logged.filter((line) => line.includes("cache")),
      ["[hooks] install: completion-cache drop failed for app@mp: cache locked"],
    );
  });
});

describe("row outcomes", () => {
  test("returns an orchestrated failed outcome with landed moves", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();
    const error = new Error("stopped");
    const moved = [movedDependency()];

    // act
    const outcome = failedRowOutcome({
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      error,
      reasons: ["invalid manifest"],
      orchestrated: true,
      moved,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "failed",
      error,
      cause: "stopped",
      movedDependencies: moved,
    });
    assert.deepStrictEqual(notifications, []);
  });

  test("renders a standalone failed row before moved dependency rows", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    const outcome = failedRowOutcome({
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      error: new Error("stopped"),
      reasons: ["invalid manifest"],
      orchestrated: false,
      moved: [movedDependency()],
    });

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.strictEqual(notifications.length, 1);
    assert.match(notifications[0]?.message ?? "", /app \(failed\)[\s\S]*dep@mp/u);
  });

  for (const { orchestrated, materialized, resourcesChanged } of [
    { orchestrated: true, materialized: [], resourcesChanged: false },
    {
      orchestrated: false,
      materialized: [
        {
          key: "app@mp",
          name: "app",
          marketplace: "mp",
          pluginRoot: "/market/plugins/app",
          hasStagedHooks: false,
          userConfig: undefined,
        },
      ],
      resourcesChanged: true,
    },
  ] as const) {
    test(`projects a ${orchestrated ? "silent" : "rendered"} promotion`, () => {
      // arrange
      const { ctx, run, notifications } = makeCtx();

      // act
      const outcome = promotedRowOutcome({
        optional: { ...NO_OPTIONAL, postCommitWarnings: ["helper warning"] },
        ctx,
        run,
        marketplace: "mp",
        scope: "project",
        plugin: "app",
        promotion: {
          version: "1.2.3",
          declaresAgents: true,
          declaresMcp: false,
          declaresWorkflows: true,
          userConfig: undefined,
          materialized,
          ...(resourcesChanged && { componentNames: { from: "old", to: "app" } }),
          mcpConfigNotices: [],
        },
        orchestrated,
        options: NO_OPTIONS,
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "installed",
        version: "1.2.3",
        resourcesChanged,
        ...(resourcesChanged && { componentNames: { from: "old", to: "app" } }),
        declaresAgents: true,
        declaresMcp: false,
        declaresWorkflows: true,
        promoted: true,
        postCommitWarnings: ["helper warning"],
      });
      assert.strictEqual(notifications.length, orchestrated ? 0 : 1);
      if (resourcesChanged) {
        assert.strictEqual(
          notifications[0]?.message.split("\n")[2],
          "    component names: old: → app:",
        );
      }
    });
  }

  test("D-PO3-02: renders the lines on the options after a promotion's row", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    promotedRowOutcome({
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      promotion: {
        version: "1.2.3",
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        userConfig: undefined,
        materialized: [],
        mcpConfigNotices: [],
      },
      orchestrated: false,
      options: { details: { advisories: ["One line.", "Another line."] }, notices: [] },
      optional: NO_OPTIONAL,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project]\n" +
          "  ● app v1.2.3 (installed) {already installed, dependency promoted}\n\n" +
          "One line.\nAnother line.",
      },
    ]);
  });

  test("D-PO3-03: a promotion whose option values were not saved is a warning with that reason last", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    promotedRowOutcome({
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      promotion: {
        version: "1.2.3",
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        userConfig: undefined,
        materialized: [],
        mcpConfigNotices: [],
      },
      orchestrated: false,
      options: { ...NO_OPTIONS, reason: "lock held" },
      optional: NO_OPTIONAL,
    });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          "● mp [project]\n" +
          "  ● app v1.2.3 (installed) {already installed, dependency promoted, lock held}",
        severity: "warning",
      },
    ]);
  });

  for (const { reason, summary, severity } of [
    { reason: undefined, summary: "", severity: undefined },
    {
      reason: "invalid options",
      summary: "A plugin operation needs attention.\n\n",
      severity: "warning",
    },
  ] as const) {
    test(`D-PO3-03: a declaration-only install keeps its one reason and holds the lines, with ${reason ?? "no refusal"}`, () => {
      // arrange
      const { ctx, run, notifications } = makeCtx();

      // act
      declaredRowOutcome({
        ctx,
        run,
        marketplace: "mp",
        scope: "project",
        plugin: "app",
        record: pluginRecord(),
        mcpDependency: false,
        reason: "already installed in base layer",
        options: { details: { advisories: ["One line."] }, notices: [], reason },
      });

      // assert
      assert.deepStrictEqual(notifications, [
        {
          message:
            `${summary}● mp [project]\n` +
            "  ⊘ app v1.2.3 (skipped) {already installed in base layer}\n\nOne line.",
          ...(severity !== undefined && { severity }),
        },
      ]);
    });
  }

  test("renders a declaration-only install from the stored record", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();
    const record = pluginRecord({
      resources: { ...EMPTY_RESOURCES, agents: ["agent"], workflows: ["flow"] },
    });

    // act
    const outcome = declaredRowOutcome({
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      record,
      mcpDependency: { kind: "mcp", runEvery: "builtin" },
      reason: "already installed in local layer",
      options: NO_OPTIONS,
    });

    // assert
    assert.deepStrictEqual(outcome, {
      status: "installed",
      version: "1.2.3",
      resourcesChanged: false,
      declaresAgents: true,
      declaresMcp: { kind: "mcp", runEvery: "builtin" },
      declaresWorkflows: true,
    });
    assert.match(notifications[0]?.message ?? "", /already installed in local layer/u);
  });

  for (const { label, matcher, declaresAgents } of [
    { label: "names only Agent needs pi-subagents", matcher: "Agent", declaresAgents: true },
    {
      label: "names Agent and Bash does not need pi-subagents",
      matcher: "Agent|Bash",
      declaresAgents: false,
    },
  ]) {
    test(`HMAT-01 / HMAT-02: a declaration-only install whose stored tool hook matcher ${label}`, () => {
      // arrange
      const { ctx, run } = makeCtx();
      const record = pluginRecord({
        resources: { ...EMPTY_RESOURCES, hooks: ["app"] },
        hookEntries: [{ event: "PreToolUse", matcher }],
      });

      // act
      const outcome = declaredRowOutcome({
        ctx,
        run,
        marketplace: "mp",
        scope: "project",
        plugin: "app",
        record,
        mcpDependency: false,
        reason: "already installed in base layer",
        options: NO_OPTIONS,
      });

      // assert
      assert.deepStrictEqual(
        {
          status: outcome.status,
          declaresAgents: outcome.status === "installed" ? outcome.declaresAgents : undefined,
        },
        { status: "installed", declaresAgents },
      );
    });
  }

  for (const { name, facts, declaresAgents } of RECORDED_AGENT_NEEDS) {
    test(`reports the declaration-only install requirement for ${name}`, () => {
      // arrange
      const { ctx, run } = makeCtx();
      const record = pluginRecord(facts);

      // act
      const outcome = declaredRowOutcome({
        ctx,
        run,
        marketplace: "mp",
        scope: "project",
        plugin: "app",
        record,
        mcpDependency: false,
        reason: "already installed in base layer",
        options: NO_OPTIONS,
      });

      // assert
      assert.deepStrictEqual(outcome, {
        status: "installed",
        version: "1.2.3",
        resourcesChanged: false,
        declaresAgents,
        declaresMcp: false,
        declaresWorkflows: false,
      });
    });
  }
});

describe("reportInstallOptions", () => {
  const schema = {
    token: { type: "string", title: "Token", description: "The token.", required: true },
    mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
  } as const;

  /** The options of an install of `app@mp` into the project scope. */
  function requestFor(
    cwd: string,
    fields: Pick<ResultInstallOptions, "notifications" | "optionValues"> = {},
  ): ResultInstallOptions {
    const { ctx, run } = makeCtx();
    return { ctx, run, cwd, scope: "project", marketplace: "mp", plugin: "app", ...fields };
  }

  /** The notice of a stage that held back a server of `plugin` in `scope`. */
  function heldBack(scope: Scope, plugin = "app", marketplace = "mp"): McpConfigNotice {
    return {
      kind: "option-blocked",
      scope,
      file: "mcp-adapter.json",
      plugin,
      marketplace,
      server: "tagged",
      names: ["token"],
      reason: "unset",
    };
  }

  /** Records `app@mp` with the options of `schema` in both scopes, and declares it in the user's. */
  async function seedApp(cwd: string): Promise<void> {
    for (const scope of ["user", "project"] as const) {
      await seedState(
        locationsFor(scope, cwd).extensionRoot,
        stateWith(pluginRecord({ userConfig: schema })),
      );
    }

    await writeFile(
      locationsFor("user", cwd).baseConfigJsonPath,
      JSON.stringify({
        schemaVersion: 1,
        marketplaces: { mp: { source: "./market" } },
        plugins: { "app@mp": {} },
      }),
    );
  }

  for (const { label, declared, options, expected } of [
    {
      label: "nothing for a plugin without options",
      declared: undefined,
      options: {},
      expected: {},
    },
    {
      label: "nothing when every option has a saved value",
      declared: schema,
      options: { token: "dummy", mode: "slow" },
      expected: {},
    },
    {
      label: "the line and the numbers for the options without a saved value",
      declared: schema,
      options: { mode: "slow" },
      expected: {
        advisories: [
          "1 userConfig option not yet set (1 required) -- run /claude:plugin configure app@mp KEY=VALUE.",
        ],
        unsetOptions: { count: 1, required: 1 },
      },
    },
  ]) {
    test(`D-PO3-02: gives ${label}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "install-results-unset-options-");
      await seedApp(cwd);
      const { baseConfigJsonPath } = locationsFor("user", cwd);
      const saved = JSON.stringify({
        pluginConfigs: { [savedKey("app@mp", "/market")]: { options } },
      });
      await writeFile(baseConfigJsonPath, saved);
      const notices = [heldBack("project")];

      // act
      const report = await reportInstallOptions(requestFor(cwd), {
        schema: declared,
        needsReload: true,
        notices,
      });

      // assert
      assert.deepStrictEqual(report, { details: expected, notices });
      assert.strictEqual(await readFile(baseConfigJsonPath, "utf8"), saved);
    });
  }

  test("D-PO-06: counts no saved value while the record of the target scope cannot be read", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-results-no-record-");
    await seedApp(cwd);
    await writeFile(locationsFor("project", cwd).stateJsonPath, "");
    await writeFile(
      locationsFor("user", cwd).baseConfigJsonPath,
      JSON.stringify({
        pluginConfigs: { [savedKey("app@mp", "/market")]: { options: { token: "dummy" } } },
      }),
    );

    // act
    const { details } = await reportInstallOptions(requestFor(cwd), {
      schema,
      needsReload: true,
      notices: [],
    });

    // assert
    assert.deepStrictEqual(details.unsetOptions, { count: 2, required: 1 });
  });

  for (const { needsReload, saved } of [
    { needsReload: true, saved: "Configuration saved." },
    {
      needsReload: false,
      saved: "Configuration saved. Run /reload to use the new values.",
    },
  ]) {
    test(`D-PO3-03: counts the unset options after a save, with a row that ${needsReload ? "asks" : "does not ask"} for a reload`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "install-results-save-options-");
      await seedApp(cwd);

      // act
      const { details } = await reportInstallOptions(
        requestFor(cwd, {
          optionValues: {
            pairs: [{ key: "token", text: "marked" }],
            faults: [],
            projectTrusted: true,
          },
        }),
        { schema, needsReload, notices: [] },
      );

      // assert
      assert.deepStrictEqual(details, {
        advisories: [
          saved,
          "1 userConfig option not yet set -- run /claude:plugin configure app@mp KEY=VALUE.",
        ],
        unsetOptions: { count: 1, required: 0 },
      });
    });
  }

  test("D-PO-06: saves for the source of the target scope while the user scope has another source", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-results-two-sources-");
    await seedApp(cwd);
    await seedState(
      locationsFor("project", cwd).extensionRoot,
      stateWith(pluginRecord({ userConfig: schema }), "/second"),
    );

    // act
    const { details, reason } = await reportInstallOptions(
      requestFor(cwd, {
        optionValues: {
          pairs: [{ key: "token", text: "marked" }],
          faults: [],
          projectTrusted: true,
        },
      }),
      { schema, needsReload: true, notices: [] },
    );
    const written = JSON.parse(
      await readFile(locationsFor("user", cwd).baseConfigJsonPath, "utf8"),
    ) as Record<string, unknown>;

    // assert
    assert.strictEqual(reason, undefined);
    assert.deepStrictEqual(details.unsetOptions, { count: 1, required: 0 });
    assert.deepStrictEqual(written["pluginConfigs"], {
      [savedKey("app@mp", "/second")]: { marketplace: "mp", options: { token: "marked" } },
    });
  });

  test("D-PO3-03: gives only the line on the save when it sets every option", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-results-save-every-option-");
    await seedApp(cwd);
    const pairs = ["token", "mode"].map((key) => ({ key, text: "marked" }));

    // act
    const { details } = await reportInstallOptions(
      requestFor(cwd, { optionValues: { pairs, faults: [], projectTrusted: true } }),
      { schema, needsReload: true, notices: [] },
    );

    // assert
    assert.deepStrictEqual(details, { advisories: ["Configuration saved."] });
  });

  test("D-PO3-03: gives the lines of a refusal and keeps the notices of the install", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-results-refuse-options-");
    await seedApp(cwd);
    const notices = [heldBack("project")];

    // act
    const report = await reportInstallOptions(
      requestFor(cwd, {
        optionValues: {
          pairs: [{ key: "token", text: "marked" }],
          faults: ["One argument is no pair."],
          projectTrusted: true,
        },
      }),
      { schema, needsReload: true, notices },
    );

    // assert
    assert.deepStrictEqual(report, {
      details: {
        advisories: [
          "--config was not applied, so no option value was saved. " +
            "To save the values, run /claude:plugin configure app@mp KEY=VALUE.",
          "One argument is no pair.",
          "2 userConfig options not yet set (1 required) -- run /claude:plugin configure app@mp KEY=VALUE.",
        ],
        unsetOptions: { count: 2, required: 1 },
      },
      reason: "invalid options",
      notices,
    });
  });

  test("D-PO4-03: gives the lines of a save that stopped halfway and keeps the notices of the install", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-results-partial-options-");
    const secretSchema = { ...schema, token: { ...schema.token, sensitive: true } };
    const user = locationsFor("user", cwd);
    for (const scope of ["user", "project"] as const) {
      await seedState(
        locationsFor(scope, cwd).extensionRoot,
        stateWith(pluginRecord({ userConfig: secretSchema })),
      );
    }

    const target = path.join(cwd, "synced.json");
    await writeFile(target, JSON.stringify({ schemaVersion: 1 }));
    await symlink(target, user.baseConfigJsonPath);
    const pairs = ["token", "mode"].map((key) => ({ key, text: "marked" }));
    const notices = [heldBack("user")];

    // act
    const report = await reportInstallOptions(
      requestFor(cwd, { optionValues: { pairs, faults: [], projectTrusted: true } }),
      { schema: secretSchema, needsReload: true, notices },
    );

    // assert
    assert.deepStrictEqual(report, {
      details: {
        advisories: [
          "--config was applied in part. To save the rest, run /claude:plugin configure app@mp KEY=VALUE.",
          "The value of token is saved in claude-plugins.secrets.json, but claude-plugins.json " +
            "could not be written. The value of mode is not saved. Make sure that the user's " +
            "claude-plugins.json is writable, and then run the command again.",
          "saveConfig contains symlink claude-plugins.json -> synced.json " +
            "(parent: agent, target: claude-plugins.json).",
          "1 userConfig option not yet set -- run /claude:plugin configure app@mp KEY=VALUE.",
        ],
        unsetOptions: { count: 1, required: 0 },
      },
      reason: "unreadable",
      notices,
    });
  });

  test("D-PO3-03: an orchestrated install saves nothing and says nothing", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-results-orchestrated-options-");
    await seedApp(cwd);
    const { baseConfigJsonPath } = locationsFor("user", cwd);
    const before = await readFile(baseConfigJsonPath, "utf8");
    const notices = [heldBack("project")];

    // act
    const report = await reportInstallOptions(
      requestFor(cwd, {
        notifications: { mode: "orchestrated" },
        optionValues: {
          pairs: [{ key: "token", text: "marked" }],
          faults: [],
          projectTrusted: true,
        },
      }),
      { schema, needsReload: true, notices },
    );

    // assert
    assert.deepStrictEqual(report, { details: {}, notices });
    assert.strictEqual(await readFile(baseConfigJsonPath, "utf8"), before);
  });

  const unchangedNotice = {
    kind: "left-unchanged",
    scope: "project",
    file: "mcp-adapter.json",
  } as const satisfies McpConfigNotice;
  for (const { label, projectTrusted, adapterText, installed, expected } of [
    {
      label: "drops the plugin's held-back servers of each synced scope, and no other notice",
      projectTrusted: true,
      adapterText: undefined,
      installed: [
        heldBack("user"),
        heldBack("project"),
        heldBack("project", "lib"),
        heldBack("project", "app", "tools"),
      ],
      expected: [heldBack("project", "lib"), heldBack("project", "app", "tools")],
    },
    {
      label: "keeps the held-back server of a project that Pi does not trust",
      projectTrusted: false,
      adapterText: undefined,
      installed: [heldBack("user"), heldBack("project")],
      expected: [heldBack("project")],
    },
    {
      label: "keeps the held-back server whose file the sync could not change, and says so once",
      projectTrusted: true,
      adapterText: "{ broken",
      installed: [heldBack("project"), unchangedNotice],
      expected: [heldBack("project"), unchangedNotice],
    },
    {
      label: "adds the notice of a file that the sync could not change",
      projectTrusted: true,
      adapterText: "{ broken",
      installed: [],
      expected: [unchangedNotice],
    },
  ]) {
    test(`D-PO3-03: after a save, ${label}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "install-results-option-notices-");
      await seedApp(cwd);
      if (adapterText !== undefined) {
        await writeFile(locationsFor("project", cwd).mcpAdapterJsonPath, adapterText);
      }

      // act
      const { notices } = await reportInstallOptions(
        requestFor(cwd, {
          optionValues: {
            pairs: [{ key: "token", text: "marked" }],
            faults: [],
            projectTrusted,
          },
        }),
        { schema, needsReload: true, notices: installed },
      );

      // assert
      assert.deepStrictEqual(notices, expected);
    });
  }

  test("D-PO3-03: a save whose servers could not follow gives the reason and keeps the notices", async (t) => {
    // arrange
    const { cwd } = await createHermeticEnvironment(t, "install-results-unsynced-options-");
    await seedApp(cwd);
    const project = locationsFor("project", cwd);
    await writeFile(project.mcpAdapterJsonPath, JSON.stringify({ mcpServers: {} }));
    const release = await lockfile.lock(project.extensionRoot, {
      lockfilePath: project.stateLockFile,
      realpath: false,
    });
    t.after(() => release());
    const pairs = ["token", "mode"].map((key) => ({ key, text: "marked" }));

    // act
    const report = await reportInstallOptions(
      requestFor(cwd, { optionValues: { pairs, faults: [], projectTrusted: true } }),
      { schema, needsReload: true, notices: [heldBack("user"), heldBack("project")] },
    );

    // assert
    assert.deepStrictEqual(report, {
      details: {
        advisories: [
          "Configuration saved.",
          "The option values are saved, but the project-scope mcp-adapter.json could not be " +
            "brought up to date. Run /reload to try again.",
          "Another pi-claude-marketplace operation is in progress for project scope " +
            "(.state-lock). Retry after it completes.",
        ],
      },
      reason: "lock held",
      notices: [heldBack("project")],
    });
  });

  const ALREADY_INSTALLED = new PluginShapeError({
    kind: "already-installed",
    plugin: "app",
    marketplace: "mp",
  });

  for (const { label, optionValues, report } of [
    {
      label: "counts its unset options",
      optionValues: undefined,
      report: {
        details: {
          advisories: [
            "2 userConfig options not yet set (1 required) -- run /claude:plugin configure app@mp KEY=VALUE.",
          ],
          unsetOptions: { count: 2, required: 1 },
        },
        notices: [heldBack("project")],
      },
    },
    {
      label: "saves the typed values, counts after the save, and names the reload",
      optionValues: { pairs: [{ key: "token", text: "marked" }], faults: [], projectTrusted: true },
      report: {
        details: {
          advisories: [
            "Configuration saved. Run /reload to use the new values.",
            "1 userConfig option not yet set -- run /claude:plugin configure app@mp KEY=VALUE.",
          ],
          unsetOptions: { count: 1, required: 0 },
        },
        reason: undefined,
        notices: [],
      },
    },
  ]) {
    test(`D-PO3-02 / D-PO3-03: a plugin that is already installed ${label}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "install-results-caught-options-");
      await seedApp(cwd);

      // act
      const actual = await reportCaughtInstallOptions(
        requestFor(cwd, optionValues === undefined ? {} : { optionValues }),
        ALREADY_INSTALLED,
        [heldBack("project")],
      );

      // assert
      assert.deepStrictEqual(actual, report);
    });
  }

  for (const { label, err, notifications } of [
    { label: "another failure", err: new Error("stopped"), notifications: undefined },
    {
      label: "another kind of plugin failure",
      err: new PluginShapeError({ kind: "not-in-manifest", plugin: "app", marketplace: "mp" }),
      notifications: undefined,
    },
    {
      label: "another plugin that is already installed",
      err: new PluginShapeError({ kind: "already-installed", plugin: "lib", marketplace: "mp" }),
      notifications: undefined,
    },
    {
      label: "a plugin of another marketplace that is already installed",
      err: new PluginShapeError({ kind: "already-installed", plugin: "app", marketplace: "tools" }),
      notifications: undefined,
    },
    {
      label: "an orchestrated install of an installed plugin",
      err: ALREADY_INSTALLED,
      notifications: { mode: "orchestrated" as const },
    },
  ]) {
    test(`D-PO3-03: ${label} saves nothing and says nothing about the options`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "install-results-other-failure-");
      await seedApp(cwd);
      const { baseConfigJsonPath } = locationsFor("user", cwd);
      const before = await readFile(baseConfigJsonPath, "utf8");
      const notices = [heldBack("project")];

      // act
      const report = await reportCaughtInstallOptions(
        requestFor(cwd, {
          ...(notifications !== undefined && { notifications }),
          optionValues: {
            pairs: [{ key: "token", text: "marked" }],
            faults: [],
            projectTrusted: true,
          },
        }),
        err,
        notices,
      );

      // assert
      assert.deepStrictEqual(report, { details: {}, notices });
      assert.strictEqual(await readFile(baseConfigJsonPath, "utf8"), before);
    });
  }

  for (const { label, state } of [
    { label: "declares no options", state: JSON.stringify(stateWith(pluginRecord())) },
    {
      label: "holds options that do not parse",
      state: JSON.stringify(stateWith(pluginRecord({ userConfig: "broken" }))),
    },
    {
      label: "is gone",
      state: JSON.stringify({ schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} }),
    },
    { label: "stands in a state.json that does not load", state: "{ broken" },
  ]) {
    test(`D-PO3-02: gives no line for an installed plugin whose record ${label}`, async (t) => {
      // arrange
      const { cwd } = await createHermeticEnvironment(t, "install-results-no-options-");
      const { extensionRoot } = locationsFor("project", cwd);
      await mkdir(extensionRoot, { recursive: true });
      await writeFile(path.join(extensionRoot, "state.json"), state);

      // act
      const report = await reportCaughtInstallOptions(requestFor(cwd), ALREADY_INSTALLED, []);

      // assert
      assert.deepStrictEqual(report, { details: {}, notices: [] });
    });
  }
});

describe("promotion", () => {
  test("ignores absent, direct, pinned, and unaccepted partial records", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-promotion-skip-");
    const { ctx, run } = makeCtx();
    const sink: CascadeFailureSink = { mcpConfigNotices: [] };
    const baseArgs = {
      opts: { ctx, run, scope: "project" as const, cwd, marketplace: "mp", plugin: "app" },
      locations,
      orchestrated: true,
      config: {
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined } satisfies InstallFailureCapture,
      transaction: { runPhases, withLockedStateTransaction },
      sink,
      env: {},
      removalOps: REMOVAL_OPS,
    } satisfies Omit<Parameters<typeof promoteDependencyRecord>[0], "state">;
    const records = [
      undefined,
      pluginRecord(),
      pluginRecord({ provenance: "dependency" }),
      pluginRecord({
        provenance: "dependency",
        compatibility: {
          installable: false,
          notes: ["one component skipped"],
          supported: [],
          unsupported: ["themes"],
        },
      }),
    ] as const;

    // act
    const outcomes = await Promise.all([
      promoteDependencyRecord({
        ...baseArgs,
        state: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} },
      }),
      promoteDependencyRecord({ ...baseArgs, state: stateWith(records[1]) }),
      promoteDependencyRecord({
        ...baseArgs,
        opts: { ...baseArgs.opts, pinVersionOverride: "2.0.0" },
        state: stateWith(records[2]),
      }),
      promoteDependencyRecord({ ...baseArgs, state: stateWith(records[3]) }),
    ]);

    // assert
    assert.deepStrictEqual(outcomes, [undefined, undefined, undefined, undefined]);
  });

  test("promotes an enabled dependency without materializing it", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-promotion-enabled-");
    const { ctx, run } = makeCtx();
    const record = pluginRecord({
      provenance: "dependency",
      mcpServerConfigs: [
        { name: "mcp", config: { type: "sse", url: "https://mcp.example.com/sse" } },
      ],
      resources: { ...EMPTY_RESOURCES, agents: ["agent"], mcpServers: ["mcp"] },
    });

    // act
    const promotion = await promoteDependencyRecord({
      opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
      state: stateWith(record),
      locations,
      orchestrated: true,
      config: {
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined },
      transaction: { runPhases, withLockedStateTransaction },
      sink: { mcpConfigNotices: [] },
      env: {},
      removalOps: REMOVAL_OPS,
    });

    // assert
    assert.strictEqual(record.provenance, "explicit");
    assert.deepStrictEqual(promotion, {
      version: "1.2.3",
      declaresAgents: true,
      declaresMcp: { kind: "mcp", runEvery: "adapter" },
      declaresWorkflows: false,
      userConfig: {},
      materialized: [],
      mcpConfigNotices: [],
    });
  });

  for (const { label, recorded, userConfig } of [
    {
      label: "the options that the record holds",
      recorded: { mode: { type: "string", title: "Mode", description: "The mode." } },
      userConfig: { mode: { type: "string", title: "Mode", description: "The mode." } },
    },
    {
      label: "no options when those of the record do not parse",
      recorded: { mode: { type: "string" } },
      userConfig: undefined,
    },
  ]) {
    test(`D-PO3-02: an enabled dependency promoted without materializing carries ${label}`, async (t) => {
      // arrange
      const { cwd, locations } = await tempLocations(t, "install-results-promotion-options-");
      const { ctx, run } = makeCtx();
      const record = pluginRecord({ provenance: "dependency", userConfig: recorded });

      // act
      const promotion = await promoteDependencyRecord({
        opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
        state: stateWith(record),
        locations,
        orchestrated: true,
        config: {
          current: { schemaVersion: 1 },
          other: { schemaVersion: 1 },
          targetIsLocal: false,
        },
        capture: { rollbackPartials: [], version: undefined },
        transaction: { runPhases, withLockedStateTransaction },
        sink: { mcpConfigNotices: [] },
        env: {},
        removalOps: REMOVAL_OPS,
      });

      // assert
      assert.strictEqual(record.provenance, "explicit");
      assert.deepStrictEqual(promotion?.userConfig, userConfig);
    });
  }

  for (const { label, hookEntries, declaresAgents } of [
    {
      label: "whose only stored hook listens to SubagentStart needs pi-subagents",
      hookEntries: [{ event: "SubagentStart" }],
      declaresAgents: true,
    },
    {
      label: "whose only stored tool hook also names Bash does not need pi-subagents",
      hookEntries: [{ event: "PreToolUse", matcher: "Agent|Bash" }],
      declaresAgents: false,
    },
  ]) {
    test(`HMAT-01 / HMAT-02: an enabled dependency promoted without materializing ${label}`, async (t) => {
      // arrange
      const { cwd, locations } = await tempLocations(t, "install-results-promotion-hooks-");
      const { ctx, run } = makeCtx();
      const record = pluginRecord({
        provenance: "dependency",
        resources: { ...EMPTY_RESOURCES, hooks: ["app"] },
        hookEntries,
      });

      // act
      const promotion = await promoteDependencyRecord({
        opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
        state: stateWith(record),
        locations,
        orchestrated: true,
        config: {
          current: { schemaVersion: 1 },
          other: { schemaVersion: 1 },
          targetIsLocal: false,
        },
        capture: { rollbackPartials: [], version: undefined },
        transaction: { runPhases, withLockedStateTransaction },
        sink: { mcpConfigNotices: [] },
        env: {},
        removalOps: REMOVAL_OPS,
      });

      // assert
      assert.deepStrictEqual(
        { declaresAgents: promotion?.declaresAgents, materialized: promotion?.materialized },
        { declaresAgents, materialized: [] },
      );
    });
  }

  for (const { name, facts, declaresAgents } of RECORDED_AGENT_NEEDS) {
    test(`promotes an enabled dependency with ${name} from the stored record`, async (t) => {
      // arrange
      const { cwd, locations } = await tempLocations(t, "install-results-promotion-forks-");
      const { ctx, run } = makeCtx();
      const record = pluginRecord({ provenance: "dependency", ...facts });

      // act
      const promotion = await promoteDependencyRecord({
        opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
        state: stateWith(record),
        locations,
        orchestrated: true,
        config: {
          current: { schemaVersion: 1 },
          other: { schemaVersion: 1 },
          targetIsLocal: false,
        },
        capture: { rollbackPartials: [], version: undefined },
        transaction: { runPhases, withLockedStateTransaction },
        sink: { mcpConfigNotices: [] },
        env: {},
        removalOps: REMOVAL_OPS,
      });

      // assert
      assert.deepStrictEqual(promotion, {
        version: "1.2.3",
        declaresAgents,
        declaresMcp: false,
        declaresWorkflows: false,
        userConfig: {},
        materialized: [],
        mcpConfigNotices: [],
      });
    });
  }

  test("D-P3-10 / D-MB-07: promotes a recorded stdio server as a dependency both implementations run", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-promotion-mcp-");
    const { ctx, run } = makeCtx();
    const record = pluginRecord({
      provenance: "dependency",
      compatibilityBasis: "neutral",
      mcpServerConfigs: [{ name: "tool", config: { command: "node" } }],
      resources: { ...EMPTY_RESOURCES, mcpServers: ["tool"] },
    });

    // act
    const promotion = await promoteDependencyRecord({
      opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
      state: stateWith(record),
      locations,
      orchestrated: true,
      config: {
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined },
      transaction: { runPhases, withLockedStateTransaction },
      sink: { mcpConfigNotices: [] },
      env: {},
      removalOps: REMOVAL_OPS,
    });

    // assert
    assert.deepStrictEqual(promotion?.declaresMcp, {
      kind: "mcp",
      runEvery: "both",
    });
  });

  test("promotes and declares an enabled dependency in standalone mode", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-promotion-declare-");
    const { ctx, run } = makeCtx();
    const record = pluginRecord({ provenance: "dependency" });
    const state = stateWith(record);

    // act
    await promoteDependencyRecord({
      opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
      state,
      locations,
      orchestrated: false,
      config: {
        current: { schemaVersion: 1, marketplaces: { mp: { source: "./market" } } },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined },
      transaction: { runPhases, withLockedStateTransaction },
      sink: { mcpConfigNotices: [] },
      env: {},
      removalOps: REMOVAL_OPS,
    });

    // assert
    assert.match(await readFile(locations.baseConfigJsonPath, "utf8"), /"app@mp": \{\}/u);
  });

  for (const tag of [{}, { resolvedVersion: "1.2.3" }]) {
    test(`promotion pins the installed commit and retains the release tag for ${JSON.stringify(tag)}`, async (t) => {
      // arrange
      const { cwd, locations } = await tempLocations(t, "install-results-promotion-git-");
      const { ctx, run } = makeCtx();
      const transportContext = defaultPluginTransportContext({});
      const sha = "a".repeat(40);
      const record = pluginRecord({
        provenance: "dependency",
        enabled: false,
        resolvedSha: sha,
        ...tag,
      });
      const marketplace = await seedMarketplaceRecord({
        cwd,
        marketplace: "mp",
        plugins: { app: record },
        scope: "project",
      });
      const source = { source: "github", repo: "acme/app" };
      await writeFile(
        marketplace.manifestPath,
        JSON.stringify({
          name: "mp",
          owner: { name: "fixtures" },
          plugins: [{ name: "app", source }],
        }),
      );
      const root = path.join(marketplace.marketplaceRoot, "plugins", "app");

      // act
      const promotion = await promoteDependencyRecord({
        opts: {
          ctx,
          run,
          scope: "project",
          cwd,
          marketplace: "mp",
          plugin: "app",
          transportContext,
          cloneCacheSeam: {
            resolvePluginPin,
            materializePluginClone: ({ pin, transport }) => {
              assert.strictEqual(pin, sha);
              assert.strictEqual(transport.notes, transportContext.notes);
              assert.strictEqual(transport.subject, "app@mp");
              return Promise.resolve(root);
            },
            materializeOrRefreshPluginMirror: () =>
              Promise.reject(new Error("Unexpected mirror refresh")),
            materializePluginCommitCopy: () => Promise.reject(new Error("Unexpected mirror copy")),
          },
        },
        state: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: { mp: marketplace } },
        locations,
        orchestrated: true,
        config: {
          current: { schemaVersion: 1 },
          other: { schemaVersion: 1 },
          targetIsLocal: false,
        },
        capture: { rollbackPartials: [], version: undefined },
        transaction: { runPhases, withLockedStateTransaction },
        sink: { mcpConfigNotices: [] },
        env: {},
        removalOps: REMOVAL_OPS,
      });

      // assert
      const installed = marketplace.plugins.app;
      assert.strictEqual(promotion?.version, "1.2.3");
      assert.strictEqual(installed?.resolvedSha, sha);
      assert.strictEqual(installed?.resolvedVersion, tag.resolvedVersion);
      assert.strictEqual(installed?.resolvedSource, root);
    });
  }

  test("promoting a disabled path dependency records its current manifest version and options", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-promotion-disabled-");
    const { ctx, run } = makeCtx();
    const record = pluginRecord({
      provenance: "dependency",
      enabled: false,
    });
    record.manifestName = "old";
    const marketplaceRoot = path.join(cwd, "market");
    record.resolvedSource = path.join(marketplaceRoot, "plugins", "app");
    const marketplace = await seedMarketplaceRecord({
      cwd,
      marketplace: "market",
      plugins: { app: record },
      scope: "project",
    });
    const userConfig = {
      mode: { type: "string", title: "Mode", description: "The mode.", default: "fast" },
    } as const;
    await writeFile(
      path.join(record.resolvedSource, ".claude-plugin", "plugin.json"),
      JSON.stringify({ name: "app", version: "2.0.0", userConfig }),
    );
    const state: ExtensionState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: { mp: { ...marketplace, name: "mp" } },
    };
    const sink: CascadeFailureSink = { mcpConfigNotices: [] };

    // act
    const promotion = await promoteDependencyRecord({
      opts: {
        ctx,
        run,
        scope: "project",
        cwd,
        marketplace: "mp",
        plugin: "app",
        notifications: { mode: "orchestrated" },
      },
      state,
      locations,
      orchestrated: true,
      config: {
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined },
      transaction: { runPhases, withLockedStateTransaction },
      sink,
      env: {},
      removalOps: REMOVAL_OPS,
    });

    // assert
    assert.deepStrictEqual(
      promotion?.materialized.map(({ key, userConfig: declared, hasStagedHooks }) => ({
        key,
        userConfig: declared,
        hasStagedHooks,
      })),
      [{ key: "app@mp", userConfig, hasStagedHooks: false }],
    );
    assert.deepStrictEqual(promotion?.componentNames, { from: "old", to: "app" });
    assert.deepStrictEqual(promotion?.userConfig, userConfig);
    assert.strictEqual(promotion.version, "2.0.0");
    assert.strictEqual(state.marketplaces.mp?.plugins.app?.version, "2.0.0");
    assert.deepStrictEqual(sink.mcpConfigNotices, []);
  });

  test("HSRC-05: marks a re-materialized dependency whose plugin.json declares hooks inline as one that staged hooks", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-promotion-hooks-");
    const { ctx, run } = makeCtx();
    const record = pluginRecord({ provenance: "dependency", enabled: false });
    record.resolvedSource = path.join(cwd, "market", "plugins", "app");
    const marketplace = await seedMarketplaceRecord({
      cwd,
      marketplace: "market",
      plugins: { app: record },
      scope: "project",
    });
    await writeFile(
      path.join(record.resolvedSource, ".claude-plugin", "plugin.json"),
      JSON.stringify({
        name: "app",
        hooks: { UserPromptSubmit: [{ hooks: [{ type: "command", command: "echo x" }] }] },
      }),
    );
    const state: ExtensionState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: { mp: { ...marketplace, name: "mp" } },
    };

    // act
    const promotion = await promoteDependencyRecord({
      opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
      state,
      locations,
      orchestrated: true,
      config: {
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined },
      transaction: { runPhases, withLockedStateTransaction },
      sink: { mcpConfigNotices: [] },
      env: {},
      removalOps: REMOVAL_OPS,
    });

    // assert
    assert.deepStrictEqual(
      promotion?.materialized.map(({ key, hasStagedHooks }) => ({ key, hasStagedHooks })),
      [{ key: "app@mp", hasStagedHooks: true }],
    );
  });

  for (const { name, resolved, declaresAgents, declaresMcp = false } of [
    {
      name: "a SubagentStop hook",
      resolved: {
        hooksValue: { SubagentStop: [{ hooks: [{ type: "command", command: "echo x" }] }] },
      },
      declaresAgents: true,
    },
    {
      name: "a plugin agent hook",
      resolved: {
        agentHook: true,
        hooksValue: {
          PreToolUse: [{ matcher: "Bash", hooks: [{ type: "agent", prompt: "Check" }] }],
        },
      },
      declaresAgents: true,
    },
    { name: "a removed agent hook", resolved: {}, declaresAgents: false },
    {
      name: "an MCP tool hook and no server",
      resolved: {
        mcpToolHook: true,
        hooksValue: {
          PreToolUse: [
            { matcher: "Bash", hooks: [{ type: "mcp_tool", server: "guard", tool: "check" }] },
          ],
        },
      },
      declaresAgents: false,
      declaresMcp: { kind: "mcp", runEvery: "adapter" },
    },
  ]) {
    test(`uses the new summary when promoting a disabled dependency with ${name}`, async (t) => {
      // arrange
      const { cwd, locations } = await tempLocations(t, "install-results-promotion-subagent-");
      const { ctx, run } = makeCtx();
      const record = pluginRecord({
        provenance: "dependency",
        enabled: false,
        ...(!declaresAgents && { agentHook: true }),
      });
      record.resolvedSource = path.join(cwd, "market", "plugins", "app");
      const marketplace = await seedMarketplaceRecord({
        cwd,
        marketplace: "market",
        plugins: { app: record },
        scope: "project",
      });
      const state: ExtensionState = {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: { mp: { ...marketplace, name: "mp" } },
      };

      // act
      const promotion = await promoteDependencyRecord({
        opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
        state,
        locations,
        orchestrated: true,
        config: {
          current: { schemaVersion: 1 },
          other: { schemaVersion: 1 },
          targetIsLocal: false,
        },
        capture: { rollbackPartials: [], version: undefined },
        transaction: {
          withLockedStateTransaction,
          runPhases<C>(phases: readonly Phase<C>[], context: C) {
            assert.ok(typeof context === "object" && context !== null && "resolved" in context);
            assert.ok(typeof context.resolved === "object" && context.resolved !== null);
            Object.assign(context.resolved, resolved);
            return runPhases(phases, context);
          },
        },
        sink: { mcpConfigNotices: [] },
        env: {},
        removalOps: REMOVAL_OPS,
      });

      // assert
      assert.deepStrictEqual(promotion, {
        version: "1.2.3",
        declaresAgents,
        declaresMcp,
        declaresWorkflows: false,
        userConfig: undefined,
        materialized: [
          {
            key: "app@mp",
            name: "app",
            marketplace: "mp",
            pluginRoot: record.resolvedSource,
            hasStagedHooks: "hooksValue" in resolved,
            userConfig: undefined,
          },
        ],
        mcpConfigNotices: [],
      });
    });
  }

  test("D-SI-02: re-materializes a disabled dependency with the caller's reader of the other claims, and keeps the workflow it finds claimed", async (t) => {
    // arrange: with the default agent folder at home, both scopes save here
    const { home } = await createHermeticEnvironment(t, "install-results-promotion-claims-");
    delete process.env.PI_CODING_AGENT_DIR;
    const locations = locationsFor("project", home);
    const { ctx, run } = makeCtx();
    const record = pluginRecord({ provenance: "dependency", enabled: false });
    record.resources.workflows = ["app:greet"];
    record.resolvedSource = path.join(home, "market", "plugins", "app");
    const marketplace = await seedMarketplaceRecord({
      cwd: home,
      marketplace: "market",
      plugins: { app: record },
      scope: "project",
    });
    const claimedPath = await locations.workflowArtifactPath("app:greet");
    await mkdir(locations.workflowsSavedDir, { recursive: true });
    await writeFile(claimedPath, "claimed bytes\n");

    // act
    const promotion = await promoteDependencyRecord({
      opts: {
        ctx,
        run,
        scope: "project",
        cwd: home,
        marketplace: "mp",
        plugin: "app",
        notifications: { mode: "orchestrated" },
        readWorkflowClaims: () => Promise.resolve({ kind: "read", names: new Set(["app:greet"]) }),
      },
      state: {
        schemaVersion: STATE_SCHEMA_VERSION,
        marketplaces: { mp: { ...marketplace, name: "mp" } },
      },
      locations,
      orchestrated: true,
      config: {
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined },
      transaction: { runPhases, withLockedStateTransaction },
      sink: { mcpConfigNotices: [] },
      env: {},
      removalOps: REMOVAL_OPS,
    });

    // assert
    assert.deepStrictEqual(
      promotion?.materialized.map(({ key }) => key),
      ["app@mp"],
    );
    assert.strictEqual(await readFile(claimedPath, "utf8"), "claimed bytes\n");
  });

  test("D-P3-13 / D-MB-06: re-materializes a disabled dependency with an sse server under Pi's built-in MCP without --partial", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-promotion-sse-");
    const { ctx, run } = makeCtx({ mcpImplementation: "builtin" });
    const record = pluginRecord({ provenance: "dependency", enabled: false });
    const marketplaceRoot = path.join(cwd, "market");
    const pluginRoot = path.join(marketplaceRoot, "plugins", "app");
    record.resolvedSource = pluginRoot;
    const marketplace = await seedMarketplaceRecord({
      cwd,
      marketplace: "market",
      plugins: { app: record },
      scope: "project",
    });
    await writeFile(
      path.join(pluginRoot, ".mcp.json"),
      JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
    );
    const state: ExtensionState = {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: { mp: { ...marketplace, name: "mp" } },
    };

    // act
    const promotion = await promoteDependencyRecord({
      opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
      state,
      locations,
      orchestrated: true,
      config: {
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1 },
        targetIsLocal: false,
      },
      capture: { rollbackPartials: [], version: undefined },
      transaction: { runPhases, withLockedStateTransaction },
      sink: { mcpConfigNotices: [] },
      env: {},
      removalOps: REMOVAL_OPS,
    });

    // assert
    assert.deepStrictEqual(
      {
        materialized: promotion?.materialized.map(({ key }) => key),
        declaresMcp: promotion?.declaresMcp,
        installable: state.marketplaces.mp?.plugins.app?.compatibility.installable,
      },
      {
        materialized: ["app@mp"],
        declaresMcp: { kind: "mcp", runEvery: "adapter" },
        installable: true,
      },
    );
  });
});

describe("cascade projections", () => {
  test("projects moved rows and optional moved members", () => {
    // arrange
    const moved = [movedDependency()];

    // act
    const rows = movedRows(moved);
    const absentRows = movedRows(undefined);
    const member = movedMember(moved);
    const absentMember = movedMember(undefined);
    const emptyMember = movedMember([]);

    // assert
    assert.deepStrictEqual(rows, [moved[0]?.row]);
    assert.deepStrictEqual(absentRows, []);
    assert.deepStrictEqual(member, { movedDependencies: moved });
    assert.deepStrictEqual(absentMember, {});
    assert.deepStrictEqual(emptyMember, {});
  });

  test("removes superseded disabled pin refreshes from landed moves", () => {
    // arrange
    const moved = [movedDependency("dep@mp", ["already disabled"]), movedDependency("kept@mp")];

    // act
    const absent = landedMoves(undefined, []);
    const landed = landedMoves(moved, [installedRow({ key: "dep@mp" })]);

    // assert
    assert.strictEqual(absent, undefined);
    assert.deepStrictEqual(landed, [moved[1]]);
  });

  test("projects installed dependencies only after a dependency plan", () => {
    // arrange
    const members = [installedRow({ key: "app@mp" }), installedRow({ key: "dep@mp" })];
    const softDeps = {
      piSubagentsLoaded: false,
      mcpImplementation: "none",
      workflowEngineLoaded: false,
    } satisfies SoftDepStatus;

    // act
    const absent = dependencyInstallsMember(undefined, members, "app@mp", softDeps);
    const empty = dependencyInstallsMember([], [members[0]!], "app@mp", softDeps);
    const projected = dependencyInstallsMember([], members, "app@mp", softDeps);

    // assert
    assert.deepStrictEqual(absent, {});
    assert.deepStrictEqual(empty, {});
    assert.deepStrictEqual(projected, {
      dependencyInstalls: [
        {
          key: "dep@mp",
          name: "dep",
          marketplace: "mp",
          row: {
            status: "installed",
            severity: "info",
            name: "dep@mp",
            version: "2.0.0",
            dependencies: [],
            needsReload: true,
          },
        },
      ],
    });
  });

  test("D-PG10-10: a member's declared options leave its dependency row unchanged", () => {
    // arrange
    const softDeps = {
      piSubagentsLoaded: false,
      mcpImplementation: "none",
      workflowEngineLoaded: false,
    } satisfies SoftDepStatus;
    const root = installedRow({ key: "app@mp" });
    const optioned = cascadeMember({
      userConfig: {
        token: { type: "string", title: "Token", description: "The token.", default: "abc" },
      },
    });
    const { userConfig: _userConfig, ...plain } = optioned;

    // act
    const withOptions = dependencyInstallsMember([], [root, optioned], "app@mp", softDeps);
    const withoutOptions = dependencyInstallsMember([], [root, plain], "app@mp", softDeps);

    // assert
    assert.deepStrictEqual(withOptions, withoutOptions);
  });

  test("orders root and member diagnostics by their row names and keeps their headers", () => {
    // arrange
    const members = [
      cascadeMember(),
      cascadeMember({
        key: "zroot@mp",
        name: "zroot-manifest-name",
        discoveryWarnings: [{ kind: "discovery", message: "root copy" }],
      }),
      cascadeMember({
        key: "zroot@other",
        name: "zroot",
        discoveryWarnings: [{ kind: "discovery", message: "other marketplace" }],
      }),
      cascadeMember({
        key: "warned@mp",
        name: "zzz-manifest-name",
        discoveryWarnings: [{ kind: "discovery", message: "one component skipped" }],
      }),
    ];

    // act
    const diagnostics = cascadeStagingDiagnostics(members, "project", {
      key: "zroot@mp",
      name: "zroot",
      discoveryWarnings: [{ kind: "discovery", message: "root note" }],
    });

    // assert
    assert.deepStrictEqual(diagnostics, [
      {
        plugin: "zzz-manifest-name",
        scope: "project",
        verb: "installed",
        warnings: [{ kind: "discovery", message: "one component skipped" }],
      },
      {
        plugin: "zroot",
        scope: "project",
        verb: "installed",
        warnings: [{ kind: "discovery", message: "root note" }],
      },
      {
        plugin: "zroot",
        scope: "project",
        verb: "installed",
        warnings: [{ kind: "discovery", message: "other marketplace" }],
      },
    ]);
  });
});

describe("declaration policy", () => {
  test("refuses only standalone local-only and unknown-source marketplaces", () => {
    // arrange
    const record = pluginRecord();
    const localOnly: Parameters<typeof standaloneMarketplaceRefusal>[1] = {
      targetIsLocal: false,
      current: { schemaVersion: 1 },
      other: { schemaVersion: 1, marketplaces: { mp: { source: "./market" } } },
    };
    const unknownSource = stateWith(record);
    unknownSource.marketplaces.mp!.source = { kind: "unknown", reason: "future source" };
    const neither: Parameters<typeof standaloneMarketplaceRefusal>[1] = {
      ...localOnly,
      other: { schemaVersion: 1 },
    };

    // act
    const orchestrated = standaloneMarketplaceRefusal(
      { marketplace: "mp", notifications: { mode: "orchestrated" } },
      localOnly,
      stateWith(record),
    );
    const localRefusal = standaloneMarketplaceRefusal(
      { marketplace: "mp" },
      localOnly,
      stateWith(record),
    );
    const unknownRefusal = standaloneMarketplaceRefusal(
      { marketplace: "mp" },
      neither,
      unknownSource,
    );
    const allowed = standaloneMarketplaceRefusal({ marketplace: "mp" }, neither, {
      schemaVersion: STATE_SCHEMA_VERSION,
      marketplaces: {},
    });

    // assert
    assert.strictEqual(orchestrated, undefined);
    assert.ok(localRefusal?.refusal instanceof MarketplaceInLocalLayerOnlyError);
    assert.ok(unknownRefusal?.refusal instanceof MarketplaceSourceUndeclarableError);
    assert.strictEqual(allowed, undefined);
  });

  test("declares an installed plugin in either target layer", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-declared-");
    const { ctx, run } = makeCtx();
    const record = pluginRecord();
    const state = stateWith(record);

    // act
    const base = await declareInstalledPlugin({
      opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
      state,
      locations,
      orchestrated: false,
      selection: {
        kind: "loaded",
        targetConfigPath: locations.baseConfigJsonPath,
        targetIsLocal: false,
        current: { schemaVersion: 1, marketplaces: { mp: { source: "./market" } } },
        other: { schemaVersion: 1, plugins: { "app@mp": {} } },
      },
    });
    const local = await declareInstalledPlugin({
      opts: { ctx, run, scope: "project", cwd, marketplace: "mp", plugin: "app" },
      state,
      locations,
      orchestrated: false,
      selection: {
        kind: "loaded",
        targetConfigPath: locations.localConfigJsonPath,
        targetIsLocal: true,
        current: { schemaVersion: 1, marketplaces: { mp: { source: "./market" } } },
        other: { schemaVersion: 1, plugins: { "app@mp": {} } },
      },
    });

    // assert
    assert.strictEqual(base?.kind, "declared");
    assert.strictEqual(
      base?.kind === "declared" ? base.reason : undefined,
      "already installed in local layer",
    );
    assert.strictEqual(local?.kind, "declared");
    assert.strictEqual(
      local?.kind === "declared" ? local.reason : undefined,
      "already installed in base layer",
    );
  });

  test("skips declaration for each ineligible condition", async (t) => {
    // arrange
    const { cwd, locations } = await tempLocations(t, "install-results-declared-skip-");
    const { ctx, run } = makeCtx();
    const selections = {
      otherOnly: {
        kind: "loaded" as const,
        targetConfigPath: locations.baseConfigJsonPath,
        targetIsLocal: false,
        current: { schemaVersion: 1 },
        other: { schemaVersion: 1, plugins: { "app@mp": {} } },
      },
      targetOnly: {
        kind: "loaded" as const,
        targetConfigPath: locations.baseConfigJsonPath,
        targetIsLocal: false,
        current: { schemaVersion: 1, plugins: { "app@mp": {} } },
        other: { schemaVersion: 1 },
      },
    } satisfies Record<
      "otherOnly" | "targetOnly",
      Parameters<typeof declareInstalledPlugin>[0]["selection"]
    >;
    const base = {
      opts: { ctx, run, scope: "project" as const, cwd, marketplace: "mp", plugin: "app" },
      locations,
      selection: selections.otherOnly,
    };

    // act
    const outcomes = await Promise.all([
      declareInstalledPlugin({ ...base, state: stateWith(pluginRecord()), orchestrated: true }),
      declareInstalledPlugin({
        ...base,
        state: stateWith(pluginRecord({ provenance: "dependency" })),
        orchestrated: false,
      }),
      declareInstalledPlugin({
        ...base,
        opts: { ...base.opts, pinVersionOverride: "2.0.0" },
        state: stateWith(pluginRecord()),
        orchestrated: false,
      }),
      declareInstalledPlugin({
        ...base,
        state: stateWith(pluginRecord()),
        orchestrated: false,
        selection: selections.targetOnly,
      }),
      declareInstalledPlugin({
        ...base,
        state: { schemaVersion: STATE_SCHEMA_VERSION, marketplaces: {} },
        orchestrated: false,
      }),
    ]);

    // assert
    assert.deepStrictEqual(outcomes, [undefined, undefined, undefined, undefined, undefined]);
  });

  for (const mode of ["update", "named", "stamped", "local"] as const) {
    test(`turns on new and re-enabled dependencies and respects the root declaration (${mode})`, async (t) => {
      // arrange
      const { locations } = await tempLocations(t, "install-turned-on-");
      await mkdir(locations.scopeRoot, { recursive: true });
      const off = { enabled: false };
      const on = { enabled: true };
      const before = {
        schemaVersion: 1,
        plugins: { "dep@mp": off, "new@mp": off, "root@mp": off, "unrelated@mp": off },
      };
      await writeFile(locations.baseConfigJsonPath, JSON.stringify(before));
      await writeFile(locations.localConfigJsonPath, JSON.stringify(before));
      const root =
        mode === "update"
          ? undefined
          : { key: "root@mp", stampDisabled: mode === "stamped", targetIsLocal: mode === "local" };

      // act
      await writeTurnedOnConfigEntries(
        locations,
        [
          cascadeMember({ reEnabledFromRecord: true }),
          cascadeMember({ key: "new@mp", name: "new", reEnabledFromRecord: false }),
          ...(root ? [cascadeMember({ key: root.key, name: "root" })] : []),
        ],
        root,
      );

      // assert
      const expected = {
        schemaVersion: 1,
        plugins: {
          "dep@mp": on,
          "new@mp": on,
          "root@mp": mode === "named" ? on : off,
          "unrelated@mp": off,
        },
      };
      assert.deepStrictEqual(
        JSON.parse(await readFile(locations.baseConfigJsonPath, "utf8")),
        expected,
      );
      assert.deepStrictEqual(
        JSON.parse(await readFile(locations.localConfigJsonPath, "utf8")),
        expected,
      );
    });
  }
});

describe("caught failures", () => {
  function failureArgs(
    overrides: {
      readonly err?: unknown;
      readonly orchestrated?: boolean;
      readonly capture?: InstallFailureCapture;
      readonly cascadeFailure?: CascadeFailureSink;
      readonly moved?: readonly MovedDependency[];
    } = {},
  ) {
    const { ctx, run, notifications } = makeCtx();
    return {
      args: {
        err: overrides.err ?? new Error("stopped"),
        ctx,
        run,
        marketplace: "mp",
        scope: "project" as const,
        plugin: "app",
        rootKey: "app@mp",
        capture: overrides.capture ?? { rollbackPartials: [], version: undefined },
        cascadeFailure: overrides.cascadeFailure ?? { mcpConfigNotices: [] },
        orchestrated: overrides.orchestrated ?? true,
        ...(overrides.moved === undefined ? {} : { moved: overrides.moved }),
      },
      notifications,
    };
  }

  test("D-PO3-02: renders the lines on the options after a failed row", () => {
    // arrange
    const { args, notifications } = failureArgs({ orchestrated: false });

    // act
    handleCaughtInstallFailure({ ...args, optionDetails: { advisories: ["One line."] } });

    // assert
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● mp [project]\n  ⊘ app (failed)\n    cause: stopped\n\nOne line.",
        severity: "error",
      },
    ]);
  });

  test("rethrows an invalid GitHub base URL when no landed fact needs a row", () => {
    // arrange
    const invalid = new InvalidGitHubBaseUrlError("GITHUB_BASE_URL", "scheme");
    const { args } = failureArgs({ err: invalid });

    // act & assert
    assert.throws(() => handleCaughtInstallFailure(args), invalid);
  });

  test("projects an orchestrated plugin-shape failure", () => {
    // arrange
    const shape = new PluginShapeError({
      kind: "not-in-manifest",
      plugin: "app",
      marketplace: "mp",
    });
    const { args } = failureArgs({ err: shape });

    // act
    const outcome = handleCaughtInstallFailure(args);

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.strictEqual(outcome.error, shape);
  });

  for (const thrown of [new Error("stopped"), "stopped"] as const) {
    test(`renders a standalone ${typeof thrown === "string" ? "non-error" : "error"} failure`, () => {
      // arrange
      const { args, notifications } = failureArgs({ err: thrown, orchestrated: false });

      // act
      const outcome = handleCaughtInstallFailure(args);

      // assert
      assert.strictEqual(outcome.status, "failed");
      assert.strictEqual(outcome.error.message, "stopped");
      assert.strictEqual(notifications.length, 1);
    });
  }

  test("keeps landed moves when an invalid base URL needs a row", () => {
    // arrange
    const invalid = new InvalidGitHubBaseUrlError("GITHUB_BASE_URL", "scheme");
    const moved = [movedDependency()];
    const { args } = failureArgs({ err: invalid, moved });

    // act
    const outcome = handleCaughtInstallFailure(args);

    // assert
    assert.deepStrictEqual(outcome.movedDependencies, moved);
  });

  test("projects an orchestrated dependency failure with rollback partials", () => {
    // arrange
    const memberError = new Error("dependency stopped");
    const { args } = failureArgs({
      cascadeFailure: {
        mcpConfigNotices: [],
        subject: {
          kind: "member",
          key: "dep@mp",
          error: memberError,
          rollbackPartials: [
            { phase: "skills", msg: "undo stopped", cause: new Error("undo stopped") },
          ],
        },
      },
    });

    // act
    const outcome = handleCaughtInstallFailure(args);

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.strictEqual(outcome.error.message, memberError.message);
    assert.deepStrictEqual(outcome.rollbackPartials, [
      { phase: "skills", msg: "undo stopped", cause: new Error("undo stopped") },
    ]);
  });

  test("renders a standalone dependency failure without rollback partials", () => {
    // arrange
    const { args, notifications } = failureArgs({
      orchestrated: false,
      cascadeFailure: {
        mcpConfigNotices: [],
        subject: {
          kind: "member",
          key: "dep@mp",
          error: new Error("dependency stopped"),
          rollbackPartials: [],
        },
      },
    });

    // act
    const outcome = handleCaughtInstallFailure(args);

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.strictEqual(outcome.rollbackPartials, undefined);
    assert.match(notifications[0]?.message ?? "", /dep@mp/u);
  });

  test("omits rollback partials from an orchestrated clean dependency failure", () => {
    // arrange
    const { args } = failureArgs({
      cascadeFailure: {
        mcpConfigNotices: [],
        subject: {
          kind: "member",
          key: "dep@mp",
          error: new Error("dependency stopped"),
          rollbackPartials: [],
        },
      },
    });

    // act
    const outcome = handleCaughtInstallFailure(args);

    // assert
    assert.strictEqual(outcome.status, "failed");
    assert.strictEqual(outcome.rollbackPartials, undefined);
  });
});

describe("D-SG-22: clone notes on the install's rows", () => {
  const SSH_NOTE = { note: "via-ssh", url: "git@github.com:acme/app.git" } as const;
  const ADD_NOTE = { note: "via-https", url: "https://github.com/acme/mp.git" } as const;

  function notesWith(entries: Record<string, typeof SSH_NOTE | typeof ADD_NOTE>) {
    const notes = createGitHubCloneNotes();
    for (const [subject, note] of Object.entries(entries)) {
      notes.record(subject, note);
    }

    return notes;
  }

  test("names the clone of a failed install under its failed row and the add under its block", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();
    const notes = notesWith({ "app@mp": SSH_NOTE, mp: ADD_NOTE });

    // act
    handleCaughtInstallFailure({
      err: new Error("stopped"),
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      rootKey: "app@mp",
      capture: { rollbackPartials: [], version: undefined },
      cascadeFailure: { mcpConfigNotices: [] },
      orchestrated: false,
      notes,
    });

    // assert
    assert.deepStrictEqual(notifications[0]?.message.split("\n").slice(0, 6), [
      "A plugin operation has failed.",
      "",
      "● mp [project]",
      "  Cloning via HTTPS: https://github.com/acme/mp.git",
      "  ⊘ app (failed)",
      "    Cloning via SSH: git@github.com:acme/app.git",
    ]);
  });

  test("names the failing dependency's clone under its own row, not the requesting plugin's", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();
    const notes = notesWith({ "dep@mp": SSH_NOTE });

    // act
    handleCaughtInstallFailure({
      err: new Error("dependency stopped"),
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      rootKey: "app@mp",
      capture: { rollbackPartials: [], version: undefined },
      cascadeFailure: {
        mcpConfigNotices: [],
        subject: {
          kind: "member",
          key: "dep@mp",
          error: new Error("dependency stopped"),
          rollbackPartials: [],
        },
      },
      orchestrated: false,
      notes,
    });

    // assert
    assert.deepStrictEqual(notifications[0]?.message.split("\n").slice(0, 6), [
      "Some plugin operations have failed.",
      "",
      "● mp [project]",
      "  ⊘ app (failed) {dependency failed}",
      "  ⊘ dep@mp (failed)",
      "    Cloning via SSH: git@github.com:acme/app.git",
    ]);
  });

  test("names the clone a re-materialized promotion made", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    promotedRowOutcome({
      optional: NO_OPTIONAL,
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      promotion: {
        version: "1.2.3",
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        userConfig: undefined,
        materialized: [],
        mcpConfigNotices: [],
      },
      orchestrated: false,
      options: NO_OPTIONS,
      notes: notesWith({ "app@mp": SSH_NOTE }),
    });

    // assert
    assert.deepStrictEqual(notifications[0]?.message.split("\n").slice(0, 3), [
      "● mp [project]",
      "  ● app v1.2.3 (installed) {already installed, dependency promoted}",
      "    Cloning via SSH: git@github.com:acme/app.git",
    ]);
  });

  for (const [title, notes] of [
    ["no collector", undefined],
    ["a plugin's note only", notesWith({ "app@mp": SSH_NOTE })],
  ] as const) {
    test(`gives a marketplace block no clone member with ${title}`, () => {
      // arrange
      const marketplace = "mp";

      // act
      const member = marketplaceBlockClone(notes, marketplace);

      // assert
      assert.deepStrictEqual(member, {});
    });
  }

  test("gives a marketplace block the note its target-scope add kept under its name", () => {
    // arrange
    const notes = notesWith({ mp: ADD_NOTE });

    // act
    const member = marketplaceBlockClone(notes, "mp");

    // assert
    assert.deepStrictEqual(member, { clone: ADD_NOTE });
  });
});

describe("D-SG-22 / D-MF-04: the blocks of the marketplaces an install added", () => {
  const TOOLS_NOTE = { note: "via-https", url: "https://github.com/acme/tools.git" } as const;
  const KIT_NOTE = { note: "via-ssh", url: "git@github.com:acme/kit.git" } as const;
  const ROOT_NOTE = { note: "via-https", url: "https://github.com/acme/mp.git" } as const;

  function notes() {
    const collector = createGitHubCloneNotes();
    collector.record("mp", ROOT_NOTE);
    collector.record("tools", TOOLS_NOTE);
    collector.record("kit", KIT_NOTE);
    collector.record("lib@plain", TOOLS_NOTE);
    return collector;
  }

  test("gives each other added marketplace with a note its own bare block, in add order", () => {
    // arrange
    const added = ["kit", "mp", "plain", "tools", "kit"];

    // act
    const blocks = addedMarketplaceBlocks(notes(), "project", "mp", added);

    // assert
    assert.deepStrictEqual(blocks, [
      { name: "kit", scope: "project", clone: KIT_NOTE, plugins: [] },
      { name: "tools", scope: "project", clone: TOOLS_NOTE, plugins: [] },
    ]);
  });

  for (const [title, collector, added] of [
    ["no collector", undefined, ["tools"]],
    ["no added marketplace", createGitHubCloneNotes(), undefined],
    ["an add that recorded no note", createGitHubCloneNotes(), ["tools"]],
  ] as const) {
    test(`adds no block with ${title}`, () => {
      // arrange
      const marketplace = "mp";

      // act
      const blocks = addedMarketplaceBlocks(collector, "project", marketplace, added);

      // assert
      assert.deepStrictEqual(blocks, []);
    });
  }

  test("appends the block after a failed install's own block", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    handleCaughtInstallFailure({
      err: new Error("stopped"),
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      rootKey: "app@mp",
      capture: { rollbackPartials: [], version: undefined },
      cascadeFailure: { mcpConfigNotices: [] },
      orchestrated: false,
      notes: notes(),
      addedMarketplaces: ["tools"],
    });

    // assert
    assert.deepStrictEqual(notifications[0]?.message.split("\n").slice(2), [
      "● mp [project]",
      "  Cloning via HTTPS: https://github.com/acme/mp.git",
      "  ⊘ app (failed)",
      "    cause: stopped",
      "",
      "● tools [project]",
      "  Cloning via HTTPS: https://github.com/acme/tools.git",
    ]);
  });

  test("appends the block of a failed dependency's marketplace after a cascade failure's block", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    handleCaughtInstallFailure({
      err: new Error("dependency stopped"),
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      rootKey: "app@mp",
      capture: { rollbackPartials: [], version: undefined },
      cascadeFailure: {
        mcpConfigNotices: [],
        subject: {
          kind: "member",
          key: "lib@tools",
          error: new Error("dependency stopped"),
          rollbackPartials: [],
        },
      },
      orchestrated: false,
      notes: notes(),
      addedMarketplaces: ["kit"],
    });

    // assert
    assert.deepStrictEqual(notifications[0]?.message.split("\n").slice(2), [
      "● mp [project]",
      "  Cloning via HTTPS: https://github.com/acme/mp.git",
      "  ⊘ app (failed) {dependency failed}",
      "  ⊘ lib@tools (failed)",
      "    cause: dependency stopped",
      "",
      "● kit [project]",
      "  Cloning via SSH: git@github.com:acme/kit.git",
      "",
      "● tools [project]",
      "  Cloning via HTTPS: https://github.com/acme/tools.git",
    ]);
  });

  test("adds no block for the marketplace of a dependency the closure walk refused", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    handleCaughtInstallFailure({
      err: new Error("not declared"),
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      rootKey: "app@mp",
      capture: { rollbackPartials: [], version: undefined },
      cascadeFailure: {
        mcpConfigNotices: [],
        subject: {
          kind: "closure",
          failure: { ok: false, reason: "not-found", key: "lib@tools", requiredBy: "app@mp" },
        },
      },
      orchestrated: false,
      notes: notes(),
    });

    // assert
    assert.deepStrictEqual(
      notifications[0]?.message.split("\n").filter((line) => line.startsWith("●")),
      ["● mp [project]"],
    );
  });

  test("appends the block after a promotion's block", () => {
    // arrange
    const { ctx, run, notifications } = makeCtx();

    // act
    promotedRowOutcome({
      optional: NO_OPTIONAL,
      ctx,
      run,
      marketplace: "mp",
      scope: "project",
      plugin: "app",
      promotion: {
        version: "1.2.3",
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        userConfig: undefined,
        materialized: [],
        mcpConfigNotices: [],
      },
      orchestrated: false,
      options: NO_OPTIONS,
      notes: notes(),
      addedMarketplaces: ["tools"],
    });

    // assert
    assert.deepStrictEqual(notifications[0]?.message.split("\n"), [
      "● mp [project]",
      "  Cloning via HTTPS: https://github.com/acme/mp.git",
      "  ● app v1.2.3 (installed) {already installed, dependency promoted}",
      "",
      "● tools [project]",
      "  Cloning via HTTPS: https://github.com/acme/tools.git",
    ]);
  });
});

test("an import receives a nested decline without repeating it on the root row", () => {
  // arrange
  const optional = { ...NO_OPTIONAL, declinedKeys: ["extra@mp"] };

  // act
  const facts = optionalDependenciesMember(optional);

  // assert
  assert.deepStrictEqual(facts, { leftOutKeys: ["extra@mp"] });
});

test("an orchestrated install carries optional rows and the note of a declined plugin", () => {
  // arrange
  const rows = [
    { name: "kit@mp", status: "installed", dependencies: [], severity: "info", needsReload: true },
  ] as const;

  // act
  const facts = optionalDependenciesMember({
    ...NO_OPTIONAL,
    rows,
    declined: [{ key: "lib@mp", declarer: "app@mp" }],
    declinedKeys: ["lib@mp"],
  });

  // assert
  assert.deepStrictEqual(facts, {
    optionalRows: rows,
    leftOutKeys: ["lib@mp"],
    leftOut:
      "left out: lib@mp, uninstalled or turned off earlier; install it by name to get it back",
  });
});

test("an orchestrated install carries the optional-read warning on its parent", () => {
  // arrange
  const optional = { ...NO_OPTIONAL, warning: "Optional dependencies could not be checked." };

  // act
  const outcome = optionalDependenciesMember(optional);

  // assert
  assert.deepStrictEqual(outcome, { leftOut: "Optional dependencies could not be checked." });
});
