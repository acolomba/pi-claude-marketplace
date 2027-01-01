// Owner suite for orchestrators/import/execute.ts.
//
// D-115-03: the cascade's contract is what it AGGREGATES from its collaborators,
// and the module already exposes those collaborators as parameter-level
// dependency injection, so almost every case injects an `ImportDeps` bundle and
// asserts the complete public result plus the complete notification array.
// D-115-04 is the exception: cases that pass no bundle at all drive the real
// default resolvers against a case-owned temporary tree.
//
// D-115-08 draws the boundary: a case varies which fault each entry hits and
// which outcome each collaborator returns, then proves the composition's
// continuation, ordering, tally, and notification effect. It never re-derives
// why a lifecycle workflow failed internally -- those failure modes have their
// own owners.
//
// Every injected bundle is filled with fail-fast collaborators, so a call the
// case did not promise rejects instead of reaching a real transport (D-18). Every
// case that touches disk owns its own temporary roots and restores HOME and
// PI_CODING_AGENT_DIR through a hook registered before the act phase.
//
// IL-2 is proved by sizing the notification boundary: each case promises the
// exact number of emissions it expects, so an extra `ctx.ui.notify` call
// throws where it is made rather than being counted afterwards. A case whose
// result carries `diagnostics` promises a second emission -- the sanctioned
// `notifyDiagnostic` seam `importClaudeSettings` fires once after the
// cascade (mirrors `reconcile/apply.ts`'s post-commit-warnings exception) --
// every other case promises exactly one.
//
// D-05 / D-07: the cascade renders from the command run's snapshot. The nested
// marketplace add and plugin install receive the same run.

import assert from "node:assert/strict";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";

import lockfile from "proper-lockfile";
import { It, mock, verify, when } from "strong-mock";

import {
  createHooksRouting,
  createHooksRuntime,
  readHooksJson,
} from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import { asAbsolutePluginRoot } from "../../../extensions/pi-claude-marketplace/domain/plugin-root.ts";
import { resolveOptions } from "../../../extensions/pi-claude-marketplace/domain/user-config.ts";
import {
  importClaudeSettings as importClaudeSettingsWithCache,
  pendingImportScopes,
} from "../../../extensions/pi-claude-marketplace/orchestrators/import/execute.ts";
import { createInstallOperation } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts";
import { planReconcile } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts";
import { emptyReconcilePlan } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import { loadMergedScopeConfig } from "../../../extensions/pi-claude-marketplace/persistence/config-merge.ts";
import { locationsFor } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import {
  loadState,
  saveState,
  STATE_SCHEMA_VERSION,
  toDisabledRecord,
} from "../../../extensions/pi-claude-marketplace/persistence/state-io.ts";
import { createCompletionCache } from "../../../extensions/pi-claude-marketplace/shared/completion-cache.ts";
import { WorkflowTargetOccupiedError } from "../../../extensions/pi-claude-marketplace/shared/errors-bridges.ts";
import {
  ConcurrentInstallError,
  DependencyCascadeError,
  FetchedUrlCause,
  GitCommandError,
  InstallMarketplaceAddError,
  InvalidGitHubBaseUrlError,
  ManualRecoveryError,
  PluginShapeError,
  StateLockHeldError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import { openNotificationRun } from "../../../extensions/pi-claude-marketplace/shared/notification-run.ts";
import { createJsonCapture } from "../../edge/json-capture.ts";
import { createNotificationBoundary } from "../../edge/notification-boundary.ts";
import { createGitOpsFake } from "../../platform/git-ops-fake.ts";
import { createHermeticEnvironment } from "../../platform/hermetic-environment.ts";
import { runWithNothingLoaded, runWithSoftDeps } from "../../shared/notification-run-seeds.ts";

import type { HooksRouting } from "../../../extensions/pi-claude-marketplace/bridges/hooks/index.ts";
import type { HooksRuntime } from "../../../extensions/pi-claude-marketplace/bridges/hooks/runtime.ts";
import type { PluginTransportContext } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type {
  ClaudeImportExecutionResult,
  EnableRepair,
  ImportClaudeSettingsOptions,
  ImportDeps,
  ScopeObservation,
} from "../../../extensions/pi-claude-marketplace/orchestrators/import/execute.ts";
import type { ScopedLocations } from "../../../extensions/pi-claude-marketplace/persistence/locations.ts";
import type { McpDependency } from "../../../extensions/pi-claude-marketplace/shared/concerns/soft-dep.ts";
import type { ContentReason } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";
import type { TestContext } from "node:test";

// Every collaborator shape below is derived from the module's own `ImportDeps`,
// so a change to the injection seam is a compile error in this suite rather than
// a silently stale hand-copied type.
type Scope = ImportClaudeSettingsOptions["selectedScopes"][number];
type GitOps = NonNullable<ImportClaudeSettingsOptions["gitOps"]>;
type LoadSettings = NonNullable<ImportDeps["loadSettings"]>;
type LoadState = NonNullable<ImportDeps["loadState"]>;
type AddMarketplace = NonNullable<ImportDeps["addMarketplace"]>;
type InstallPlugin = NonNullable<ImportDeps["installPlugin"]>;
type ClaudeSettings = Awaited<ReturnType<LoadSettings>>;
type ImportState = Awaited<ReturnType<LoadState>>;
type MarketplaceRecord = ImportState["marketplaces"][string];
type MarketplaceSource = MarketplaceRecord["source"];
type PluginRecord = MarketplaceRecord["plugins"][string];
type AddOutcome = Awaited<ReturnType<AddMarketplace>>;
type InstallOutcome = Awaited<ReturnType<InstallPlugin>>;
type AddOptions = Parameters<AddMarketplace>[0];
type InstallOptions = Parameters<InstallPlugin>[0];
type Diagnostic = ClaudeImportExecutionResult["diagnostics"][number];
type Collaborators = Required<ImportDeps>;
type TestImportOptions = Omit<ImportClaudeSettingsOptions, "completionCache">;

// D-P3-10: the MCP dependency a boolean `mcp` row maps to, which renders the
// `requires pi-mcp-adapter` marker exactly as a declared MCP kind did.
const ADAPTER_MCP: McpDependency = { kind: "mcp", runEvery: "adapter" };

for (const mode of ["json", "rpc"] as const) {
  test(`appends import diagnostics after the cascade in ${mode}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "machine-diagnostics");
    const capture = createJsonCapture();
    const ctx = mock<ImportClaudeSettingsOptions["ctx"]>({ exactParams: true, name: "context" });
    when(() => ctx.mode)
      .thenReturn(mode)
      .times(2);
    const inventory = mock<
      Pick<Parameters<typeof openNotificationRun>[0], "getAllTools" | "getCommands">
    >({
      exactParams: true,
      name: "inventory",
    });
    when(() => inventory.getAllTools())
      .thenReturn([])
      .times(3);
    when(() => inventory.getCommands())
      .thenReturn([])
      .once();
    const pi = {
      getAllTools: () => inventory.getAllTools(),
      getCommands: () => inventory.getCommands(),
      appendEntry: capture.entrySink.appendEntry,
    };
    const run = openNotificationRun(pi, {
      kind: "command",
      commandId: "plugin",
      invocationId: "test-run",
    });
    const diagnostic: Diagnostic = {
      code: "malformed-json",
      message: "Unable to parse settings.",
      scope: "user",
      severity: "warning",
    };

    // act
    const imported = await importClaudeSettings({
      ctx,
      run,
      cwd,
      deps: collaborators({
        loadSettings: () => Promise.resolve(claudeSettings({ diagnostics: [diagnostic] })),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["user"],
    });

    // assert
    assert.deepStrictEqual(imported, { ...emptyImportResult(), diagnostics: [diagnostic] });
    assert.deepStrictEqual(capture.entries, [
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
          kind: "cascade",
          severity: "info",
          needsReload: false,
          marketplaces: [],
        },
      },
      {
        customType: "claude-plugin",
        payload: {
          schemaVersion: 1,
          origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
          kind: "diagnostic",
          severity: "warning",
          needsReload: false,
          header: "1 import diagnostic surfaced.",
          lines: ["Unable to parse settings."],
        },
      },
    ]);
    capture.assertValid();
    assert.strictEqual(run.entrySink, pi);
    verify(inventory);
    verify(ctx);
  });
}

const completionCachesByRouting = new WeakMap<
  TestImportOptions["hooksRouting"],
  ReturnType<typeof createCompletionCache>
>();

function completionCacheFor(
  hooksRouting: TestImportOptions["hooksRouting"],
): ReturnType<typeof createCompletionCache> {
  let completionCache = completionCachesByRouting.get(hooksRouting);
  if (completionCache === undefined) {
    completionCache = createCompletionCache();
    completionCachesByRouting.set(hooksRouting, completionCache);
  }

  return completionCache;
}

function importClaudeSettings(
  opts: TestImportOptions,
): ReturnType<typeof importClaudeSettingsWithCache> {
  const completionCache = completionCacheFor(opts.hooksRouting);

  return importClaudeSettingsWithCache({ ...opts, completionCache });
}

interface HermeticScopes {
  readonly cwd: string;
  readonly project: ScopedLocations;
  readonly user: ScopedLocations;
}

/**
 * One project root and one user root per case, both removed with the
 * environment restore in a single hook registered before the act phase. The
 * cascade's config write-back resolves the user scope through the agent
 * directory, and `getAgentDir()` reads PI_CODING_AGENT_DIR before homedir(), so
 * an environment that sets it would defeat the hermetic HOME (SC-1).
 */
async function createHermeticScopes(t: TestContext, label: string): Promise<HermeticScopes> {
  const { cwd } = await createHermeticEnvironment(t, `import-${label}-`);
  return { cwd, project: locationsFor("project", cwd), user: locationsFor("user", cwd) };
}

/** The extension root must exist before the post-pass can take the scope lock. */
async function createScopeRoots(...locations: readonly ScopedLocations[]): Promise<void> {
  for (const location of locations) {
    await mkdir(location.extensionRoot, { recursive: true });
    await mkdir(location.scopeRoot, { recursive: true });
  }
}

/**
 * A git port that fails every remote it was not told about. No case in this
 * suite reaches a remote, so the allow-list is empty on purpose: any transport
 * attempt is a hard failure rather than a silent network call (D-18).
 */
function createOfflineGitOps(): GitOps {
  return createGitOpsFake({ allowedRemoteUrls: [], boundary: "memory" }).gitOps;
}

function claudeSettings(declared: {
  readonly enabledPlugins?: Record<string, unknown>;
  readonly extraKnownMarketplaces?: Record<string, unknown>;
  readonly diagnostics?: readonly Diagnostic[];
}): ClaudeSettings {
  return {
    paths: { basePath: "/claude/settings.json", localPath: "/claude/settings.local.json" },
    settings: {
      enabledPlugins: declared.enabledPlugins ?? {},
      extraKnownMarketplaces: declared.extraKnownMarketplaces ?? {},
    },
    diagnostics: declared.diagnostics ?? [],
  };
}

function pathSource(raw: string): MarketplaceSource {
  return { kind: "path", logical: raw, raw };
}

function githubSource(owner: string, repo: string): MarketplaceSource {
  return { kind: "github", owner, raw: `${owner}/${repo}`, repo };
}

/**
 * A stored source in a shape the parser does not recognise, as a hand-edited
 * `state.json` would leave it. The record schema types `source` as unknown, so
 * this needs no cast.
 */
function unrecognizedSource(): MarketplaceSource {
  return { handEdited: true };
}

function recordedPlugin(name: string): PluginRecord {
  return {
    compatibility: { installable: true, notes: [], supported: [], unsupported: [] },
    compatibilityBasis: "neutral",
    dependencyDisabled: false,
    enabled: true,
    hookEntries: [],
    provenance: "explicit",
    installedAt: "2026-01-01T00:00:00.000Z",
    mcpBundle: false,
    mcpServerConfigs: [],
    resolvedSource: `/marketplaces/plugins/${name}`,
    resources: { agents: [], hooks: [], mcpServers: [], prompts: [], skills: [], workflows: [] },
    updatedAt: "2026-01-01T00:00:00.000Z",
    userConfig: null,
    version: "1.0.0",
  };
}

function recordedMarketplace(recorded: {
  readonly name: string;
  readonly scope: Scope;
  readonly source: MarketplaceSource;
  readonly plugins?: readonly string[];
}): MarketplaceRecord {
  return {
    addedFromCwd: "/work",
    manifestPath: `/marketplaces/${recorded.name}/.claude-plugin/marketplace.json`,
    marketplaceRoot: `/marketplaces/${recorded.name}`,
    lastSuccessfulManifest: JSON.stringify({
      name: recorded.name,
      owner: { name: "fixtures" },
      plugins: [],
    }),
    name: recorded.name,
    plugins: Object.fromEntries(
      (recorded.plugins ?? []).map((plugin) => [plugin, recordedPlugin(plugin)]),
    ),
    scope: recorded.scope,
    source: recorded.source,
  };
}

function recordedState(records: readonly MarketplaceRecord[]): ImportState {
  return {
    marketplaces: Object.fromEntries(records.map((record) => [record.name, record])),
    schemaVersion: STATE_SCHEMA_VERSION,
  };
}

function installedOutcome(): InstallOutcome {
  return {
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
    resourcesChanged: true,
    status: "installed",
    version: "1.0.0",
  };
}

function failedInstallOutcome(error: Error, cause: string): InstallOutcome {
  return { cause, error, status: "failed" };
}

function addedOutcome(name: string): AddOutcome {
  return { name, status: "added" };
}

function failedAddOutcome(cause: string): AddOutcome {
  return { cause, error: new Error(cause), reason: "duplicate name", status: "failed" };
}

/**
 * A bundle whose unpromised members reject. Each case overrides only the
 * collaborators its behavior depends on, so a call it did not promise surfaces
 * as an unexpected outcome on the aggregated result instead of reaching the real
 * marketplace, installer, state store, or Claude settings files.
 */
/**
 * D-SG-18: a strict mock's matcher for the transport context an install gets.
 * Each install clones over its own view of the run's context, so a case that
 * pins a call's other options accepts any context; the D-SG-18 cases pin it.
 */
const A_TRANSPORT_CONTEXT = It.matches(
  (context: PluginTransportContext | undefined) => context !== undefined,
);

function collaborators(promised: ImportDeps): Collaborators {
  return {
    addMarketplace: (options) =>
      Promise.reject(new Error(`unpromised addMarketplace call for ${options.rawSource}`)),
    installPlugin: (options) =>
      Promise.reject(new Error(`unpromised installPlugin call for ${options.plugin}`)),
    loadSettings: (scope) => Promise.reject(new Error(`unpromised loadSettings call for ${scope}`)),
    loadState: (scope) => Promise.reject(new Error(`unpromised loadState call for ${scope}`)),
    setPluginEnabled: (options) =>
      Promise.reject(new Error(`unpromised setPluginEnabled call for ${options.plugin}`)),
    ...promised,
  } satisfies Collaborators;
}

/** One settings document per selected scope, answered in selection order. */
function settingsSequence(documents: readonly ClaudeSettings[]): LoadSettings {
  let answered = 0;
  return () => {
    const document = documents[answered];
    answered += 1;
    if (document === undefined) {
      return Promise.reject(new Error(`unpromised loadSettings call number ${answered}`));
    }

    return Promise.resolve(document);
  };
}

type Added = ClaudeImportExecutionResult["addedMarketplaces"][number];
type Skipped = ClaudeImportExecutionResult["skippedExistingMarketplaces"][number];
type Installed = ClaudeImportExecutionResult["installedPlugins"][number];
type SkippedPlugin = ClaudeImportExecutionResult["skippedExistingPlugins"][number];
type Warning = ClaudeImportExecutionResult["warnings"][number];
type MarketplaceFailure = ClaudeImportExecutionResult["marketplaceFailures"][number];
type SourceMismatch = ClaudeImportExecutionResult["sourceMismatches"][number];
type UnexpectedFailure = ClaudeImportExecutionResult["unexpectedPluginFailures"][number];

// The expected-outcome builders below hold the shipped literal vocabulary of
// each outcome type. Nothing here calls a production builder or projector; a
// wrong token in the source is a failing comparison, not a matching one.
function added(marketplace: string, scope: Scope): Added {
  return { kind: "marketplace-added", marketplace, reason: "added", scope };
}

function skipped(marketplace: string, scope: Scope): Skipped {
  return { kind: "marketplace-skip", marketplace, reason: "already-present", scope };
}

function installed(
  plugin: string,
  marketplace: string,
  scope: Scope,
  declares: {
    readonly agents: boolean;
    readonly mcp: boolean;
    readonly workflows?: boolean;
  } = { agents: false, mcp: false },
  resourcesChanged = true,
  version: string | null = "1.0.0",
): Installed {
  return {
    declaresAgents: declares.agents,
    declaresMcp: declares.mcp && ADAPTER_MCP,
    declaresWorkflows: declares.workflows ?? false,
    kind: "plugin-installed",
    marketplace,
    plugin,
    reason: "installed",
    ref: `${plugin}@${marketplace}`,
    resourcesChanged,
    scope,
    ...(version !== null && { version }),
  };
}

function skippedPlugin(plugin: string, marketplace: string, scope: Scope): SkippedPlugin {
  return {
    kind: "plugin-skip",
    marketplace,
    plugin,
    reason: "already-installed",
    ref: `${plugin}@${marketplace}`,
    scope,
  };
}

function warned(
  plugin: string,
  marketplace: string,
  scope: Scope,
  reason: Exclude<Warning["reason"], "uninstallable">,
  cause: string,
): Warning {
  return {
    cause,
    kind: "plugin-warning",
    marketplace,
    plugin,
    reason,
    ref: `${plugin}@${marketplace}`,
    scope,
  };
}

function addFailed(marketplace: string, scope: Scope, cause: string): MarketplaceFailure {
  return { cause, kind: "marketplace-failure", marketplace, reason: "add-failed", scope };
}

function mismatched(
  plugin: string,
  marketplace: string,
  scope: Scope,
  cause: string,
): SourceMismatch {
  return {
    cause,
    kind: "source-mismatch",
    marketplace,
    plugin,
    reason: "source-mismatch",
    ref: `${plugin}@${marketplace}`,
    scope,
  };
}

function failedUnexpectedly(
  plugin: string,
  marketplace: string,
  scope: Scope,
  cause: string,
  causeChain?: Error,
): UnexpectedFailure {
  return {
    cause,
    kind: "plugin-failure",
    marketplace,
    plugin,
    reason: "unexpected-failure",
    ref: `${plugin}@${marketplace}`,
    scope,
    ...(causeChain !== undefined && { causeChain }),
  };
}

function failedDependency(
  plugin: string,
  marketplace: string,
  scope: Scope,
  cause: string,
  causeChain?: Error,
): UnexpectedFailure {
  return {
    cause,
    kind: "plugin-failure",
    marketplace,
    plugin,
    reason: "dependency-failed",
    ref: `${plugin}@${marketplace}`,
    scope,
    ...(causeChain !== undefined && { causeChain }),
  };
}

/** One recorded state per scope plan, answered in plan order. */
function stateSequence(snapshots: readonly ImportState[]): LoadState {
  let answered = 0;
  return () => {
    const snapshot = snapshots[answered];
    answered += 1;
    if (snapshot === undefined) {
      return Promise.reject(new Error(`unpromised loadState call number ${answered}`));
    }

    return Promise.resolve(snapshot);
  };
}

function emptyImportResult(): ClaudeImportExecutionResult {
  return {
    addedMarketplaces: [],
    changedResources: false,
    diagnostics: [],
    installedPlugins: [],
    marketplaceFailures: [],
    skippedExistingMarketplaces: [],
    skippedExistingPlugins: [],
    sourceMismatches: [],
    unexpectedPluginFailures: [],
    warnings: [],
  };
}

test("declares plural cardinality when import produces zero rows", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "zero-row-tally");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(claudeSettings({})),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, emptyImportResult());
  assert.deepStrictEqual(notifications, [{ message: "(no marketplaces)" }]);
  verifyBoundary();
});

test("import execute consumes unchanged marketplace add without a row", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "unchanged-marketplace-add");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve({ status: "unchanged", name: "mp" }),
      loadSettings: () =>
        Promise.resolve(claudeSettings({ extraKnownMarketplaces: { mp: { directory: "./mp" } } })),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, emptyImportResult());
  assert.deepStrictEqual(notifications, [{ message: "(no marketplaces)" }]);
  verifyBoundary();
});

test("reports a missing settings name when its source was added earlier in the import", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "source-added-twice");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const marketplaceRoot = path.join(cwd, "alpha");
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "alpha",
      owner: { name: "import owner suite" },
      plugins: [{ name: "p", source: "./plugins/p", version: "1.0.0" }],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "p", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "p", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "p", "skills", "tool", "SKILL.md"),
    "---\nname: tool\n---\n\nBody.\n",
  );

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    gitOps: createOfflineGitOps(),
    deps: {
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "p@alpha": true, "p@beta": true },
            extraKnownMarketplaces: {
              alpha: { directory: marketplaceRoot },
              beta: { directory: marketplaceRoot },
            },
          }),
        ),
    },
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("alpha", "project")],
    installedPlugins: [installed("p", "alpha", "project")],
    changedResources: true,
    unexpectedPluginFailures: [notAdded("p", "beta", "project")],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "● alpha [project] (added)\n  ● p v1.0.0 (installed)\n\n" +
        "⊘ beta [project] (failed)\n  ⊘ p (failed)\n" +
        '    cause: Marketplace "beta" is not added in the project scope.\n\n' +
        "Import: 2 failures, 2 successes\n\n/reload to pick up changes",
      severity: "error",
    },
  ]);
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { alpha: { source: marketplaceRoot } },
      plugins: { "p@alpha": {} },
    }),
  );
  verifyBoundary();
});

test("keeps a header for a failed plugin after an unchanged add of the same name", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "unchanged-marketplace-plugin");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve({ status: "unchanged", name: "mp" }),
      loadSettings: () => Promise.resolve(settingsForMp("plugin")),
      loadState: () => Promise.resolve(recordedState([])),
      installPlugin: () =>
        Promise.resolve(failedInstallOutcome(new Error("staging failed"), "staging failed")),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult.skippedExistingMarketplaces, [skipped("mp", "project")]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [project] (skipped) {already added}\n" +
        "  ⊘ plugin (failed)\n    cause: staging failed\n\n" +
        "Import: 1 failure, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("records a marketplace the state does not carry and installs its declared plugin", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "add-and-install");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const run = runWithNothingLoaded();
  const gitOps = createOfflineGitOps();
  const installPlugin = mock<InstallPlugin>({ exactParams: true, name: "install plugin" });
  when(() =>
    installPlugin({
      ctx,
      cwd,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      plugin: "plugin",
      run,
      scope: "user",
      transportContext: A_TRANSPORT_CONTEXT,
      optionalStanding: It.matches(
        (fn: InstallOptions["optionalStanding"]) => typeof fn === "function",
      ),
    }),
  ).thenResolve(installedOutcome());
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [
      { kind: "marketplace-added", marketplace: "mp", reason: "added", scope: "user" },
    ],
    changedResources: true,
    installedPlugins: [
      {
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
        kind: "plugin-installed",
        marketplace: "mp",
        plugin: "plugin",
        reason: "installed",
        ref: "plugin@mp",
        resourcesChanged: true,
        scope: "user",
        version: "1.0.0",
      },
    ],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin,
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    gitOps,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] (added)\n  ● plugin v1.0.0 (installed)\n\nImport: 2 successes\n\n/reload to pick up changes",
    },
  ]);
  verifyBoundary();
  verify(installPlugin);
});

test("passes the marketplace add an options object that carries the git port only when the caller supplied one", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "git-port");
  const withPort = createNotificationBoundary(1);
  const withoutPort = createNotificationBoundary(1);
  const withPortRun = runWithNothingLoaded();
  const withoutPortRun = runWithNothingLoaded();
  const gitOps = createOfflineGitOps();
  const withRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const withoutRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  // The whole options object, not just its `gitOps` value: a conditional spread
  // OMITS the key, and an omitted key is a different object from one holding an
  // explicit undefined.
  const requested: AddOptions[] = [];
  const promised = (): ImportDeps => ({
    addMarketplace: (options) => {
      requested.push(options);
      return Promise.resolve(addedOutcome("mp"));
    },
    installPlugin: () => Promise.resolve(installedOutcome()),
    loadSettings: () =>
      Promise.resolve(
        claudeSettings({
          enabledPlugins: { "plugin@mp": true },
          extraKnownMarketplaces: { mp: { directory: "./mp" } },
        }),
      ),
    loadState: () => Promise.resolve(recordedState([])),
  });

  // act
  await importClaudeSettings({
    ctx: withPort.ctx,
    run: withPortRun,
    cwd,
    deps: collaborators(promised()),
    gitOps,
    hooksRouting: withRouting,
    selectedScopes: ["user"],
  });
  await importClaudeSettings({
    ctx: withoutPort.ctx,
    run: withoutPortRun,
    cwd,
    deps: collaborators(promised()),
    hooksRouting: withoutRouting,
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(requested, [
    {
      ctx: withPort.ctx,
      declaredName: "mp",
      completionCache: completionCacheFor(withRouting),
      cwd,
      gitOps,
      notifications: { mode: "orchestrated" },
      rawSource: "./mp",
      run: withPortRun,
      scope: "user",
    },
    {
      ctx: withoutPort.ctx,
      declaredName: "mp",
      completionCache: completionCacheFor(withoutRouting),
      cwd,
      notifications: { mode: "orchestrated" },
      rawSource: "./mp",
      run: withoutPortRun,
      scope: "user",
    },
  ]);
  withPort.verifyBoundary();
  withoutPort.verifyBoundary();
});

// A three-marketplace batch whose first entry fails. The batch is not abandoned:
// the two later marketplaces are still ensured and their plugins still install,
// and the failing marketplace's own plugin is blocked with the cause attributed
// to both the marketplace row and the plugin warning (WR-07).
for (const { addMarketplace, cause, title } of [
  {
    addMarketplace: (rawSource: string): Promise<AddOutcome> =>
      Promise.resolve(
        rawSource === "./a"
          ? failedAddOutcome('Marketplace "mp-a" already added.')
          : addedOutcome(rawSource),
      ),
    cause: 'Marketplace "mp-a" already added.',
    title: "a typed failure outcome",
  },
  {
    addMarketplace: (rawSource: string): Promise<AddOutcome | undefined> =>
      Promise.resolve(rawSource === "./a" ? undefined : addedOutcome(rawSource)),
    cause: "addMarketplace returned no outcome in orchestrated mode",
    title: "an absent outcome",
  },
  {
    addMarketplace: (rawSource: string): Promise<AddOutcome> =>
      rawSource === "./a"
        ? Promise.reject(new Error("clone failed"))
        : Promise.resolve(addedOutcome(rawSource)),
    cause: "clone failed",
    title: "an unexpected throw",
  },
] satisfies readonly {
  readonly addMarketplace: (rawSource: string) => Promise<AddOutcome | undefined>;
  readonly cause: string;
  readonly title: string;
}[]) {
  test(`ensures the rest of the batch after ${title} on the first marketplace`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "add-fault-first");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const expectedResult: ClaudeImportExecutionResult = {
      ...emptyImportResult(),
      addedMarketplaces: [added("mp-b", "user"), added("mp-c", "user")],
      changedResources: true,
      installedPlugins: [installed("b", "mp-b", "user"), installed("c", "mp-c", "user")],
      marketplaceFailures: [addFailed("mp-a", "user", cause)],
      warnings: [warned("a", "mp-a", "user", "marketplace-failed", cause)],
    };

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        addMarketplace: (options) => addMarketplace(options.rawSource),
        installPlugin: () => Promise.resolve(installedOutcome()),
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "a@mp-a": true, "b@mp-b": true, "c@mp-c": true },
              extraKnownMarketplaces: {
                "mp-a": { directory: "./a" },
                "mp-b": { directory: "./b" },
                "mp-c": { directory: "./c" },
              },
            }),
          ),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["user"],
    });

    // assert
    assert.deepStrictEqual(importResult, expectedResult);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "Some operations have failed.\n\n" +
          "⊘ mp-a [user] (failed)\n" +
          "  ⊘ mp-a (failed)\n" +
          `    cause: ${cause}\n\n` +
          "● mp-b [user] (added)\n  ● b v1.0.0 (installed)\n\n" +
          "● mp-c [user] (added)\n  ● c v1.0.0 (installed)\n\n" +
          "Import: 2 failures, 4 successes\n\n" +
          "/reload to pick up changes",
        severity: "error",
      },
    ]);
    verifyBoundary();
  });
}

// The same three fault modes on a MIDDLE entry. The marketplace ensured before
// the fault keeps its recorded outcome and its plugin stays installed, which is
// what proves the earlier commits survive rather than merely that the loop ran.
for (const { addMarketplace, cause, title } of [
  {
    addMarketplace: (rawSource: string): Promise<AddOutcome> =>
      Promise.resolve(
        rawSource === "./b"
          ? failedAddOutcome("stale clone at /marketplaces/mp-b")
          : addedOutcome(rawSource),
      ),
    cause: "stale clone at /marketplaces/mp-b",
    title: "a typed failure outcome",
  },
  {
    addMarketplace: (rawSource: string): Promise<AddOutcome | undefined> =>
      Promise.resolve(rawSource === "./b" ? undefined : addedOutcome(rawSource)),
    cause: "addMarketplace returned no outcome in orchestrated mode",
    title: "an absent outcome",
  },
  {
    addMarketplace: (rawSource: string): Promise<AddOutcome> =>
      rawSource === "./b"
        ? Promise.reject(new Error("manifest unreadable"))
        : Promise.resolve(addedOutcome(rawSource)),
    cause: "manifest unreadable",
    title: "an unexpected throw",
  },
] satisfies readonly {
  readonly addMarketplace: (rawSource: string) => Promise<AddOutcome | undefined>;
  readonly cause: string;
  readonly title: string;
}[]) {
  test(`ensures the rest of the batch after ${title} on a middle marketplace`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "add-fault-middle");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const expectedResult: ClaudeImportExecutionResult = {
      ...emptyImportResult(),
      addedMarketplaces: [added("mp-a", "user"), added("mp-c", "user")],
      changedResources: true,
      installedPlugins: [installed("a", "mp-a", "user"), installed("c", "mp-c", "user")],
      marketplaceFailures: [addFailed("mp-b", "user", cause)],
      warnings: [warned("b", "mp-b", "user", "marketplace-failed", cause)],
    };

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        addMarketplace: (options) => addMarketplace(options.rawSource),
        installPlugin: () => Promise.resolve(installedOutcome()),
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "a@mp-a": true, "b@mp-b": true, "c@mp-c": true },
              extraKnownMarketplaces: {
                "mp-a": { directory: "./a" },
                "mp-b": { directory: "./b" },
                "mp-c": { directory: "./c" },
              },
            }),
          ),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["user"],
    });

    // assert
    assert.deepStrictEqual(importResult, expectedResult);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "Some operations have failed.\n\n" +
          "● mp-a [user] (added)\n  ● a v1.0.0 (installed)\n\n" +
          "⊘ mp-b [user] (failed)\n" +
          "  ⊘ mp-b (failed)\n" +
          `    cause: ${cause}\n\n` +
          "● mp-c [user] (added)\n  ● c v1.0.0 (installed)\n\n" +
          "Import: 2 failures, 4 successes\n\n" +
          "/reload to pick up changes",
        severity: "error",
      },
    ]);
    verifyBoundary();
  });
}

test("ensures every marketplace before installing any plugin and never installs under a blocked one", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "ensure-order");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const calls: string[] = [];

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) => {
        calls.push(`add ${options.scope} ${options.rawSource}`);
        return Promise.resolve(
          options.rawSource === "./a" ? failedAddOutcome("clone refused") : addedOutcome("mp-b"),
        );
      },
      installPlugin: (options) => {
        calls.push(`install ${options.scope} ${options.plugin}@${options.marketplace}`);
        return Promise.resolve(installedOutcome());
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "a@mp-a": true, "b@mp-b": true },
            extraKnownMarketplaces: {
              "mp-a": { directory: "./a" },
              "mp-b": { directory: "./b" },
            },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(calls, ["add project ./a", "add project ./b", "install project b@mp-b"]);
  verifyBoundary();
});

// A marketplace already recorded with the same source is a skip, not a re-add.
for (const { declared, stored, title } of [
  { declared: { directory: "./mp" }, stored: pathSource("./mp"), title: "a path source" },
  {
    declared: { github: { repo: "owner/repo" } },
    stored: githubSource("owner", "repo"),
    title: "a github source",
  },
] satisfies readonly {
  readonly declared: Record<string, unknown>;
  readonly stored: MarketplaceSource;
  readonly title: string;
}[]) {
  test(`skips a recorded marketplace and its recorded plugin when ${title} matches the declaration`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "recorded-same");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const expectedResult: ClaudeImportExecutionResult = {
      ...emptyImportResult(),
      skippedExistingMarketplaces: [skipped("mp", "user")],
      skippedExistingPlugins: [skippedPlugin("plugin", "mp", "user")],
    };

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "plugin@mp": true },
              extraKnownMarketplaces: { mp: declared },
            }),
          ),
        loadState: () =>
          Promise.resolve(
            recordedState([
              recordedMarketplace({
                name: "mp",
                plugins: ["plugin"],
                scope: "user",
                source: stored,
              }),
            ]),
          ),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["user"],
    });

    // assert
    assert.deepStrictEqual(importResult, expectedResult);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] (skipped) {already added}\n" +
          "  ⊘ plugin (skipped) {already installed}\n\n" +
          "Import: 2 successes",
      },
    ]);
    verifyBoundary();
  });
}

// D-PL6-19: a recorded marketplace whose source differs from the declaration
// is added again in place from the settings source, and its plugins go on
// against the snapshot.
for (const { stored, title } of [
  { stored: pathSource("./mp"), title: "a stored path" },
  { stored: githubSource("owner", "old"), title: "a stored github repository" },
] satisfies readonly {
  readonly stored: MarketplaceSource;
  readonly title: string;
}[]) {
  test(`D-PL6-19: adds a settings marketplace again from its new source over ${title} and settles its plugins`, async (t) => {
    // arrange
    const { cwd, project } = await createHermeticScopes(t, "recorded-different");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const run = runWithNothingLoaded();
    const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
    const requested: AddOptions[] = [];
    const installs: string[] = [];

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run,
      cwd,
      deps: collaborators({
        addMarketplace: (options) => {
          requested.push(options);
          return Promise.resolve(addedOutcome("mp"));
        },
        installPlugin: (options) => {
          installs.push(`${options.plugin}@${options.marketplace}`);
          return Promise.resolve(installedOutcome());
        },
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "one@mp": true, "two@mp": true },
              extraKnownMarketplaces: { mp: { github: { repo: "owner/new" } } },
            }),
          ),
        loadState: () =>
          Promise.resolve(
            recordedState([
              recordedMarketplace({
                name: "mp",
                plugins: ["two"],
                scope: "project",
                source: stored,
              }),
            ]),
          ),
      }),
      hooksRouting,
      selectedScopes: ["project"],
    });

    // assert
    assert.deepStrictEqual(requested, [
      {
        ctx,
        completionCache: completionCacheFor(hooksRouting),
        cwd,
        notifications: { mode: "orchestrated" },
        rawSource: "owner/new",
        declaredName: "mp",
        replaceRecorded: "mp",
        run,
        scope: "project",
      },
    ]);
    assert.deepStrictEqual(installs, ["one@mp"]);
    assert.deepStrictEqual(importResult, {
      ...emptyImportResult(),
      addedMarketplaces: [added("mp", "project")],
      changedResources: true,
      installedPlugins: [installed("one", "mp", "project")],
      skippedExistingPlugins: [skippedPlugin("two", "mp", "project")],
    });
    assert.strictEqual(
      await readFile(project.baseConfigJsonPath, "utf8"),
      configBytes({
        marketplaces: { mp: { source: "owner/new" } },
        plugins: { "one@mp": {}, "two@mp": {} },
      }),
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project] (added)\n" +
          "  ● one v1.0.0 (installed)\n" +
          "  ⊘ two (skipped) {already installed}\n\n" +
          "Import: 3 successes\n\n" +
          "/reload to pick up changes",
      },
    ]);
    verifyBoundary();
  });
}

test("D-PL10-25: rewrites a re-added marketplace in its owning local layer", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "recorded-different-local");
  const observations: ScopeObservation[] = [];
  const baseBytes = configBytes({
    marketplaces: { mp: { source: "owner/old" } },
    plugins: { "two@mp": {} },
  });
  const localBytes = configBytes({
    marketplaces: { kept: { source: "./kept" }, mp: { source: "owner/old" } },
    plugins: {},
  });
  await writeUnder(project.baseConfigJsonPath, baseBytes);
  await writeUnder(project.localConfigJsonPath, localBytes);
  const { ctx, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    onScope: (event) => {
      observations.push(event);
    },
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "one@mp": true, "two@mp": true },
            extraKnownMarketplaces: { mp: { github: { repo: "owner/new" } } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "mp",
              plugins: ["two"],
              scope: "project",
              source: githubSource("owner", "old"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(observations.at(-1), {
    stage: "finished",
    scope: "project",
    needsReload: true,
    outcomes: [
      { kind: "marketplace", name: "mp", status: "updated" },
      { kind: "plugin", name: "one@mp", status: "installed" },
      { kind: "plugin", name: "two@mp", status: "skipped", reason: "already-installed" },
    ],
  });
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "project")],
    changedResources: true,
    installedPlugins: [installed("one", "mp", "project")],
    skippedExistingPlugins: [skippedPlugin("two", "mp", "project")],
  });
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { mp: { source: "owner/old" } },
      plugins: { "two@mp": {}, "one@mp": {} },
    }),
  );
  assert.strictEqual(
    await readFile(project.localConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { kept: { source: "./kept" }, mp: { source: "owner/new" } },
      plugins: {},
    }),
  );
  verifyBoundary();
});

test("D-PL10-25: does not recreate a local declaration removed before the post-pass", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "recorded-different-local-removed");
  await writeUnder(
    project.baseConfigJsonPath,
    configBytes({ marketplaces: { mp: { source: "owner/old" } }, plugins: {} }),
  );
  await writeUnder(
    project.localConfigJsonPath,
    configBytes({ marketplaces: { mp: { source: "owner/old" } }, plugins: {} }),
  );
  const { ctx, verifyBoundary } = createNotificationBoundary(1);

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: async () => {
        await writeUnder(
          project.localConfigJsonPath,
          configBytes({ marketplaces: { kept: { source: "./kept" } }, plugins: {} }),
        );
        return installedOutcome();
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "one@mp": true },
            extraKnownMarketplaces: { mp: { github: { repo: "owner/new" } } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "mp",
              scope: "project",
              source: githubSource("owner", "old"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { mp: { source: "owner/new" } },
      plugins: { "one@mp": {} },
    }),
  );
  assert.strictEqual(
    await readFile(project.localConfigJsonPath, "utf8"),
    configBytes({ marketplaces: { kept: { source: "./kept" } }, plugins: {} }),
  );
  verifyBoundary();
});

test("D-PL6-19: blocks the plugins of a settings marketplace whose re-add fails and shows the add's cause", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "recorded-different-add-fails");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(failedAddOutcome("clone refused")),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "one@mp": true },
            extraKnownMarketplaces: { mp: { github: { repo: "owner/new" } } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "mp",
              plugins: ["one"],
              scope: "project",
              source: pathSource("./mp"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    marketplaceFailures: [addFailed("mp", "project", "clone refused")],
    warnings: [warned("one", "mp", "project", "marketplace-failed", "clone refused")],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ mp [project] (failed)\n" +
        "  ⊘ mp (failed)\n" +
        "    cause: clone refused\n\n" +
        "Import: 2 failures",
      severity: "error",
    },
  ]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

for (const { declared, extraRecords, source, title } of [
  {
    declared: { directory: "./moved" },
    extraRecords: [],
    source: "./moved",
    title: "gives a directory that does not exist",
  },
  {
    declared: { github: { repo: "owner/other" } },
    extraRecords: [
      recordedMarketplace({
        name: "other",
        scope: "project",
        source: githubSource("owner", "other"),
      }),
    ],
    source: "owner/other",
    title: "gives the source another record holds",
  },
] satisfies readonly {
  readonly declared: Record<string, unknown>;
  readonly extraRecords: readonly MarketplaceRecord[];
  readonly source: string;
  readonly title: string;
}[]) {
  test(`D-PL6-19: keeps a recorded marketplace whose settings entry ${title}`, async (t) => {
    // arrange
    const { cwd, project } = await createHermeticScopes(t, "recorded-different-kept");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "one@mp": true },
              extraKnownMarketplaces: { mp: declared },
            }),
          ),
        loadState: () =>
          Promise.resolve(
            recordedState([
              recordedMarketplace({
                name: "mp",
                plugins: ["one"],
                scope: "project",
                source: pathSource("./mp"),
              }),
              ...extraRecords,
            ]),
          ),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["project"],
    });

    // assert
    assert.deepStrictEqual(importResult, {
      ...emptyImportResult(),
      skippedExistingMarketplaces: [skipped("mp", "project")],
      skippedExistingPlugins: [skippedPlugin("one", "mp", "project")],
    });
    assert.strictEqual(
      await readFile(project.baseConfigJsonPath, "utf8"),
      configBytes({ marketplaces: { mp: { source } }, plugins: { "one@mp": {} } }),
    );
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [project] (skipped) {already added}\n" +
          "  ⊘ one (skipped) {already installed}\n\n" +
          "Import: 2 successes",
      },
    ]);
    verifyBoundary();
  });
}

test("IMP-05: reports a source mismatch on the official marketplace an enabled plugin names when the scope records another source", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "official-different");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const cause =
    "Existing marketplace source https://github.com/someone/else does not match Claude settings source anthropics/claude-plugins-official.";

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () =>
        Promise.resolve(claudeSettings({ enabledPlugins: { "p@claude-plugins-official": true } })),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "claude-plugins-official",
              scope: "project",
              source: githubSource("someone", "else"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    sourceMismatches: [mismatched("p", "claude-plugins-official", "project", cause)],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ claude-plugins-official [project] (failed)\n" +
        "  ⊘ p (failed) {source mismatch}\n\n" +
        "Import: 2 failures",
      severity: "error",
    },
  ]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

test("fails a recorded marketplace whose stored source is unrecognized and renders its header", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "recorded-unknown");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const cause = "unrecognized stored source format";
  const diagnosticMessage =
    'Marketplace "mp" has an unrecognized stored source format. ' +
    "Verify state.json or remove and re-add the marketplace.";
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    marketplaceFailures: [addFailed("mp", "user", cause)],
    warnings: [warned("plugin", "mp", "user", "marketplace-failed", cause)],
    diagnostics: [
      {
        code: "unrecognized-stored-source",
        marketplace: "mp",
        message: diagnosticMessage,
        scope: "user",
        severity: "warning",
      },
    ],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({ name: "mp", scope: "user", source: unrecognizedSource() }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ mp [user] (failed)\n" +
        "  ⊘ mp (failed)\n" +
        `    cause: ${cause}\n\n` +
        "Import: 2 failures",
      severity: "error",
    },
    {
      message: `1 import diagnostic surfaced.\n\n${diagnosticMessage}`,
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

test("MIM-02: adds an extra known marketplace no plugin names after the referenced one and declares both", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "extra-unreferenced");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const calls: string[] = [];

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) => {
        calls.push(`add ${options.scope} ${options.rawSource}`);
        return Promise.resolve(addedOutcome(options.rawSource));
      },
      installPlugin: (options) => {
        calls.push(`install ${options.scope} ${options.plugin}@${options.marketplace}`);
        return Promise.resolve(installedOutcome());
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: {
              tools: { github: { repo: "owner/tools" } },
              mp: { directory: "./mp" },
            },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(calls, [
    "add project ./mp",
    "add project owner/tools",
    "install project plugin@mp",
  ]);
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "project"), added("tools", "project")],
    changedResources: true,
    installedPlugins: [installed("plugin", "mp", "project")],
  });
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { mp: { source: "./mp" }, tools: { source: "owner/tools" } },
      plugins: { "plugin@mp": {} },
    }),
  );
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "● tools [project] (added)\n\n" +
        "Import: 3 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("D-PL6-01: settings that name only an extra known marketplace still read the scope and add it", async (t) => {
  // arrange
  const { cwd, user } = await createHermeticScopes(t, "extra-only");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const calls: string[] = [];

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) => {
        calls.push(`add ${options.scope} ${options.rawSource}`);
        return Promise.resolve(addedOutcome("tools"));
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({ extraKnownMarketplaces: { tools: { directory: "./tools" } } }),
        ),
      loadState: (scope) => {
        calls.push(`read ${scope}`);
        return Promise.resolve(recordedState([]));
      },
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(calls, ["read user", "add user ./tools"]);
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("tools", "user")],
  });
  assert.strictEqual(
    await readFile(user.baseConfigJsonPath, "utf8"),
    configBytes({ marketplaces: { tools: { source: "./tools" } }, plugins: {} }),
  );
  assert.deepStrictEqual(notifications, [
    { message: "● tools [user] (added)\n\nImport: 1 success" },
  ]);
  verifyBoundary();
});

test("D-PL6-19: adds an extra known marketplace no plugin names again when its recorded source differs", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "extra-different");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const calls: string[] = [];

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) => {
        calls.push(`add ${options.rawSource} over ${options.replaceRecorded ?? "nothing"}`);
        return Promise.resolve(addedOutcome("tools"));
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            extraKnownMarketplaces: { tools: { github: { repo: "owner/tools" } } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({ name: "tools", scope: "project", source: pathSource("./old") }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(calls, ["add owner/tools over tools"]);
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("tools", "project")],
  });
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({ marketplaces: { tools: { source: "owner/tools" } }, plugins: {} }),
  );
  assert.deepStrictEqual(notifications, [
    { message: "● tools [project] (added)\n\nImport: 1 success" },
  ]);
  verifyBoundary();
});

test("warns about a plugin whose marketplace declares no supported source and renders no row for it", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "unmappable");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const unmappableDiagnosticMessage =
    'Skipping Claude marketplace "unknown-mp" because its source is missing, invalid, or unsupported.';
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    diagnostics: [
      {
        code: "unmappable-marketplace-source",
        marketplace: "unknown-mp",
        message: unmappableDiagnosticMessage,
        scope: "user",
        severity: "warning",
      },
    ],
    warnings: [
      warned(
        "plugin",
        "unknown-mp",
        "user",
        "unmappable-marketplace-source",
        "unmappable-marketplace-source",
      ),
    ],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () =>
        Promise.resolve(claudeSettings({ enabledPlugins: { "plugin@unknown-mp": true } })),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    { message: "(no marketplaces)" },
    {
      message: `1 import diagnostic surfaced.\n\n${unmappableDiagnosticMessage}`,
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

test("carries the settings loader's own diagnostics onto the result", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "settings-diagnostics");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const settingsDiagnostic: Diagnostic = {
    code: "malformed-json",
    message: "Unable to parse Claude base settings file: Unexpected token",
    path: "/claude/settings.json",
    scope: "user",
    severity: "warning",
  };
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    diagnostics: [settingsDiagnostic],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(claudeSettings({ diagnostics: [settingsDiagnostic] })),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    { message: "(no marketplaces)" },
    {
      message: `1 import diagnostic surfaced.\n\n${settingsDiagnostic.message}`,
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

/** IMP-08: the `target@mp` warning of a plugin the resolver cannot install. */
function uninstallable(cause: string, reasons: readonly ContentReason[]): Warning {
  return {
    cause,
    kind: "plugin-warning",
    marketplace: "mp",
    plugin: "target",
    reason: "uninstallable",
    reasons,
    ref: "target@mp",
    scope: "project",
  };
}

/** The message of install's not-in-manifest error for `target@mp`. */
const TARGET_NOT_IN_MANIFEST = 'Plugin "target" not found in marketplace "mp".';

// A typed install failure the dispatcher recognises as unavailable or
// uninstallable becomes a warning row. IMP-08: an uninstallable plugin carries
// the reasons `install` narrows from the same resolver verdict.
// IMPORTCAUSE-01: each stubbed install cause differs from the expected warning
// cause, so a warning that copies install's text fails. The fault sits
// in the MIDDLE of a three-plugin batch, so the plugin installed before it
// keeps its outcome and the plugin after it is still attempted.
for (const { cause, error, token, title, warning } of [
  {
    cause: `${TARGET_NOT_IN_MANIFEST}\n\ncause: ${TARGET_NOT_IN_MANIFEST}`,
    error: (): Error =>
      new PluginShapeError({ kind: "not-in-manifest", marketplace: "mp", plugin: "target" }),
    token: "not in manifest",
    title: "the plugin is absent from the manifest",
    warning: warned("target", "mp", "project", "unavailable", TARGET_NOT_IN_MANIFEST),
  },
  {
    cause: "unsupported hooks: PreToolUse",
    error: (): Error =>
      new PluginShapeError({
        kind: "not-installable",
        partialable: false,
        plugin: "target",
        reasons: ["unsupported hooks: PreToolUse"],
      }),
    token: "unsupported hooks",
    title: "the plugin is not installable",
    warning: uninstallable('Plugin "target" is not installable: unsupported hooks', [
      "unsupported hooks",
    ]),
  },
  {
    cause: "contains outputStyles",
    error: (): Error =>
      new PluginShapeError({
        kind: "no-longer-installable",
        partialable: true,
        plugin: "target",
        reasons: ["contains outputStyles"],
        unsupportedKinds: ["outputStyles"],
      }),
    token: "unsupported component",
    title: "the plugin is only partially available",
    warning: uninstallable('Plugin "target" is no longer installable: unsupported component', [
      "unsupported component",
    ]),
  },
] satisfies readonly {
  readonly cause: string;
  readonly error: () => Error;
  readonly token: string;
  readonly title: string;
  readonly warning: Warning;
}[]) {
  test(`warns and keeps installing the batch when ${title}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "install-warning");
    const observations: ScopeObservation[] = [];
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const attempted: string[] = [];
    const expectedResult: ClaudeImportExecutionResult = {
      ...emptyImportResult(),
      addedMarketplaces: [added("mp", "project")],
      changedResources: true,
      installedPlugins: [installed("before", "mp", "project"), installed("after", "mp", "project")],
      warnings: [warning],
    };

    // act
    const importResult = await importClaudeSettings({
      onScope: (event) => {
        observations.push(event);
      },
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        addMarketplace: () => Promise.resolve(addedOutcome("mp")),
        installPlugin: (options) => {
          attempted.push(options.plugin);
          return Promise.resolve(
            options.plugin === "target" ? failedInstallOutcome(error(), cause) : installedOutcome(),
          );
        },
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              // Declaration order is the install order the cascade must preserve,
              // so this inventory is deliberately not alphabetized.
              enabledPlugins: Object.fromEntries(
                ["before", "target", "after"].map((plugin) => [`${plugin}@mp`, true]),
              ),
              extraKnownMarketplaces: { mp: { directory: "./mp" } },
            }),
          ),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["project"],
    });

    // assert
    assert.deepStrictEqual(observations.at(-1), {
      stage: "finished",
      scope: "project",
      needsReload: true,
      outcomes: [
        { kind: "marketplace", name: "mp", status: "added" },
        { kind: "plugin", name: "before@mp", status: "installed" },
        {
          kind: "plugin",
          name: "target@mp",
          status: "unavailable",
          reason: warning.reason,
          reasons: [token],
        },
        { kind: "plugin", name: "after@mp", status: "installed" },
      ],
    });
    assert.deepStrictEqual(importResult, expectedResult);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation needs attention.\n\n" +
          "● mp [project] (added)\n" +
          "  ● before v1.0.0 (installed)\n" +
          "  ● after v1.0.0 (installed)\n" +
          `  ⊘ target (unavailable) {${token}}\n\n` +
          "Import: 1 warning, 3 successes\n\n" +
          "/reload to pick up changes",
        severity: "warning",
      },
    ]);
    assert.deepStrictEqual(attempted, ["before", "target", "after"]);
    verifyBoundary();
  });
}

// Both routes into the already-installed skip bucket: the shape error the
// installer raises when the record is already present, and the concurrent-install
// sentinel raised when another process won the race.
for (const { error, faulted, order, title } of [
  {
    error: (): Error =>
      new PluginShapeError({ kind: "already-installed", marketplace: "mp", plugin: "target" }),
    faulted: "middle",
    order: ["before", "target", "after"],
    title: "the installer reports the plugin already installed",
  },
  {
    error: (): Error => new ConcurrentInstallError("target", "mp"),
    faulted: "first",
    order: ["target", "before", "after"],
    title: "another process installed the plugin concurrently",
  },
] satisfies readonly {
  readonly error: () => Error;
  readonly faulted: string;
  readonly order: readonly string[];
  readonly title: string;
}[]) {
  test(`skips the plugin and keeps the batch when ${title} (${faulted} entry)`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "install-skip");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const surviving = order.filter((plugin) => plugin !== "target");
    const attempted: string[] = [];
    const expectedResult: ClaudeImportExecutionResult = {
      ...emptyImportResult(),
      addedMarketplaces: [added("mp", "user")],
      changedResources: true,
      installedPlugins: surviving.map((plugin) => installed(plugin, "mp", "user")),
      skippedExistingPlugins: [skippedPlugin("target", "mp", "user")],
    };

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        addMarketplace: () => Promise.resolve(addedOutcome("mp")),
        installPlugin: (options) => {
          attempted.push(options.plugin);
          return Promise.resolve(
            options.plugin === "target"
              ? failedInstallOutcome(error(), "already recorded")
              : installedOutcome(),
          );
        },
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: Object.fromEntries(order.map((plugin) => [`${plugin}@mp`, true])),
              extraKnownMarketplaces: { mp: { directory: "./mp" } },
            }),
          ),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["user"],
    });

    // assert
    assert.deepStrictEqual(importResult, expectedResult);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "● mp [user] (added)\n" +
          `  ● ${surviving[0]} v1.0.0 (installed)\n` +
          `  ● ${surviving[1]} v1.0.0 (installed)\n` +
          "  ⊘ target (skipped) {already installed}\n\n" +
          "Import: 4 successes\n\n" +
          "/reload to pick up changes",
      },
    ]);
    assert.deepStrictEqual(attempted, order);
    verifyBoundary();
  });
}

// An install failure the dispatcher does not recognise, reached both by a typed
// error the installer returned and by an installer that threw outright, with the
// fault in first and in middle position.
for (const { cause, installPlugin, order, title } of [
  {
    cause: "disk full",
    installPlugin: (plugin: string): Promise<InstallOutcome> =>
      Promise.resolve(
        plugin === "target"
          ? failedInstallOutcome(new Error("disk full"), "disk full")
          : installedOutcome(),
      ),
    order: ["before", "target", "after"],
    title: "an unrecognized typed error on a middle plugin",
  },
  {
    cause: "host crash",
    installPlugin: (plugin: string): Promise<InstallOutcome> =>
      plugin === "target"
        ? Promise.reject(new Error("host crash"))
        : Promise.resolve(installedOutcome()),
    order: ["target", "before", "after"],
    title: "an installer that throws on the first plugin",
  },
  {
    cause: "host crash",
    installPlugin: (plugin: string): Promise<InstallOutcome> =>
      // A rejection that is not an Error still lands on the row as its text.
      // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the non-Error arm is the case under test.
      plugin === "target" ? Promise.reject("host crash") : Promise.resolve(installedOutcome()),
    order: ["target", "before", "after"],
    title: "an installer that rejects with a bare string",
  },
] satisfies readonly {
  readonly cause: string;
  readonly installPlugin: (plugin: string) => Promise<InstallOutcome>;
  readonly order: readonly string[];
  readonly title: string;
}[]) {
  test(`records an unexpected plugin failure and keeps the batch after ${title}`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "install-unexpected");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const surviving = order.filter((plugin) => plugin !== "target");
    const attempted: string[] = [];
    const expectedResult: ClaudeImportExecutionResult = {
      ...emptyImportResult(),
      addedMarketplaces: [added("mp", "user")],
      changedResources: true,
      installedPlugins: surviving.map((plugin) => installed(plugin, "mp", "user")),
      unexpectedPluginFailures: [failedUnexpectedly("target", "mp", "user", cause)],
    };

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        addMarketplace: () => Promise.resolve(addedOutcome("mp")),
        installPlugin: (options) => {
          attempted.push(options.plugin);
          return installPlugin(options.plugin);
        },
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: Object.fromEntries(order.map((plugin) => [`${plugin}@mp`, true])),
              extraKnownMarketplaces: { mp: { directory: "./mp" } },
            }),
          ),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["user"],
    });

    // assert
    assert.deepStrictEqual(importResult, expectedResult);
    assert.deepStrictEqual(notifications, [
      {
        message:
          "A plugin operation has failed.\n\n" +
          "● mp [user] (added)\n" +
          `  ● ${surviving[0]} v1.0.0 (installed)\n` +
          `  ● ${surviving[1]} v1.0.0 (installed)\n` +
          "  ⊘ target (failed)\n" +
          `    cause: ${cause}\n\n` +
          "Import: 1 failure, 3 successes\n\n" +
          "/reload to pick up changes",
        severity: "error",
      },
    ]);
    assert.deepStrictEqual(attempted, order);
    verifyBoundary();
  });
}

test("REC-06: names a rollback the failed install could not finish as rollback partial", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-rollback-partial");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const failure = new Error("failed to stage skill a-fmt: EACCES");

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...failedInstallOutcome(failure, failure.message),
          rollbackPartials: [{ phase: "skills", msg: "EACCES removing a-fmt" }],
        }),
      loadSettings: () => Promise.resolve(settingsForMp("broken")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult.unexpectedPluginFailures, [
    {
      ...failedUnexpectedly("broken", "mp", "user", failure.message),
      runtimeReason: "rollback partial",
      rollbackPartial: [{ phase: "skills" }],
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ broken (failed) {rollback partial}\n" +
        `    cause: ${failure.message}\n` +
        "    [skills] (rollback failed)\n\n" +
        "Import: 1 failure, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

async function quotedImportFailure(t: TestContext) {
  const { cwd } = await createHermeticScopes(t, "redacted 秘密 O' Brien");
  const privateSkill = path.join(cwd, "private dir", "skill one");
  const missingFile = path.join(cwd, "private dir", "secret.json");
  const readFailure = await readFile(missingFile).catch((error: unknown) => {
    assert.ok(error instanceof Error);
    return error;
  });
  assert.ok(readFailure instanceof Error);
  const readMessage = "ENOENT: no such file or directory, open 'secret.json'";
  const networkSkill = String.raw`\\server\private share\skill two`;
  const failure = new Error(readFailure.message, {
    cause: new ManualRecoveryError(
      `EACCES: permission denied, unlink '${privateSkill}'`,
      [privateSkill, networkSkill],
      {
        cause: readFailure,
      },
    ),
  });
  const undoFailure = new Error(`EACCES: permission denied, unlink '${privateSkill}'`, {
    cause: readFailure,
  });

  const options = {
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...failedInstallOutcome(failure, failure.message),
          rollbackPartials: [{ phase: "skills", msg: undoFailure.message, cause: undoFailure }],
        }),
      loadSettings: () => Promise.resolve(settingsForMp("broken")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  } satisfies Omit<TestImportOptions, "ctx" | "run">;
  return { options, readMessage };
}

test("redacts quoted paths in every import failure link and leaked resource", async (t) => {
  // arrange
  const { options, readMessage } = await quotedImportFailure(t);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await importClaudeSettings({ ...options, ctx, run: runWithNothingLoaded() });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n● mp [user] (added)\n" +
        "  ⊘ broken (failed) {rollback partial}\n" +
        `    cause: ${readMessage} -> EACCES: permission denied, unlink 'skill one' -> ${readMessage}\n` +
        "    leaked: skill one\n    leaked: skill two\n" +
        "    [skills] (rollback failed)\n" +
        `      cause: EACCES: permission denied, unlink 'skill one' -> ${readMessage}\n\n` +
        "Import: 1 failure, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("redacts quoted paths in import JSON cause arrays and leaks", async (t) => {
  // arrange
  const { options, readMessage } = await quotedImportFailure(t);
  const capture = createJsonCapture();
  const ctx = mock<ImportClaudeSettingsOptions["ctx"]>({ exactParams: true, name: "context" });
  when(() => ctx.mode)
    .thenReturn("json")
    .once();
  const run = { ...runWithNothingLoaded(), entrySink: capture.entrySink };

  // act
  await importClaudeSettings({ ...options, ctx, run });

  // assert
  assert.deepStrictEqual(capture.entries, [
    {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
        kind: "cascade",
        severity: "error",
        needsReload: false,
        summary: "A plugin operation has failed.",
        tally: { label: "Import", failures: 1, warnings: 0, success: { count: 1 } },
        marketplaces: [
          {
            name: "mp",
            scope: "user",
            status: "added",
            plugins: [
              {
                name: "broken",
                id: "broken@mp",
                scope: "user",
                status: "failed",
                reasons: ["rollback partial"],
                cause: {
                  causeChain: [
                    readMessage,
                    "EACCES: permission denied, unlink 'skill one'",
                    readMessage,
                  ],
                  truncated: false,
                },
                leaks: ["skill one", "skill two"],
                rollbackPartial: [
                  {
                    phase: "skills",
                    cause: {
                      causeChain: ["EACCES: permission denied, unlink 'skill one'", readMessage],
                      truncated: false,
                    },
                  },
                ],
              },
            ],
          },
        ],
      },
    },
  ]);
  capture.assertValid();
  verify(ctx);
});

test("D-PL6-12: shows a rollback phase cause with each absolute path cut to its last segment", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-rollback-partial-redacted");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const failure = new Error("failed to stage skill a-fmt: EACCES");
  const undoFailure = new Error("could not remove skill a-fmt", {
    cause: new Error(
      "EACCES: permission denied, unlink '/home/user/.pi/agent/pi-claude-marketplace/resources/skills/a-fmt/data.txt'",
    ),
  });
  const redactedUndoCause = "EACCES: permission denied, unlink 'data.txt'";

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...failedInstallOutcome(failure, failure.message),
          rollbackPartials: [{ phase: "skills", msg: undoFailure.message, cause: undoFailure }],
        }),
      loadSettings: () => Promise.resolve(settingsForMp("broken")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult.unexpectedPluginFailures, [
    {
      ...failedUnexpectedly("broken", "mp", "user", failure.message),
      runtimeReason: "rollback partial",
      rollbackPartial: [
        {
          phase: "skills",
          cause: new Error(undoFailure.message, { cause: new Error(redactedUndoCause) }),
        },
      ],
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ broken (failed) {rollback partial}\n" +
        `    cause: ${failure.message}\n` +
        "    [skills] (rollback failed)\n" +
        `      cause: ${undoFailure.message} -> ${redactedUndoCause}\n\n` +
        "Import: 1 failure, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

/** D-SG-33: the HTTPS auth remedy of a git failure that names no remote. */
const HTTPS_REMEDY_FOR_THIS_HOST =
  "HTTPS authentication with this host failed. Make sure that your git credential helper " +
  "has a valid credential for this host, for example a personal access token. This " +
  "extension runs git with terminal prompts and askpass programs turned off, and it tells " +
  "credential helpers not to prompt. So git can only use a credential that it gets " +
  "without asking you, such as one that a credential helper already holds.";

// IMP-09, as amended by D-SG-31: an unclassified failure carries the reason
// `install`'s failure row reads from the same error, and every row keeps its
// cause, the authentication row included, as install's does.
test("names the reason install gives an unclassified install failure and keeps its cause", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-git-host");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const unreachable = new GitCommandError(
    { kind: "network", curlCode: 6 },
    { operation: "clone", exitCode: 128 },
  );
  const refused = new GitCommandError(
    { kind: "https-auth", detail: "rejected" },
    {
      operation: "clone",
      exitCode: 128,
      stderr:
        "Cloning into '/home/user/.pi/agent/pi-claude-marketplace/plugin-clones/private'...\n" +
        "fatal: Authentication failed for 'https://git.example/acme/private.git/'",
    },
  );
  const refusedOutput =
    "git printed: Cloning into 'private'...; fatal: Authentication failed for " +
    "'https://git.example/acme/private.git/'";
  const addFailure = new InstallMarketplaceAddError("source missing", "mp is gone");

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: (options) => {
        const errors = new Map<string, Error>([
          ["offline", unreachable],
          ["private", refused],
        ]);
        const error = errors.get(options.plugin) ?? addFailure;
        return Promise.resolve(failedInstallOutcome(error, error.message));
      },
      loadSettings: () => Promise.resolve(settingsForMp("offline", "private", "unlisted")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult.unexpectedPluginFailures, [
    {
      ...failedUnexpectedly("offline", "mp", "user", unreachable.message),
      runtimeReason: "network unreachable",
    },
    {
      ...failedUnexpectedly(
        "private",
        "mp",
        "user",
        refused.message,
        new Error(HTTPS_REMEDY_FOR_THIS_HOST, { cause: new Error(refusedOutput) }),
      ),
      runtimeReason: "authentication required",
    },
    {
      ...failedUnexpectedly("unlisted", "mp", "user", addFailure.message),
      runtimeReason: "source missing",
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some plugin operations have failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ offline (failed) {network unreachable}\n" +
        `    cause: ${unreachable.message}\n` +
        "  ⊘ private (failed) {authentication required}\n" +
        `    cause: ${refused.message} -> ${HTTPS_REMEDY_FOR_THIS_HOST} -> ${refusedOutput}\n` +
        "  ⊘ unlisted (failed) {source missing}\n" +
        "    cause: mp is gone\n\n" +
        "Import: 3 failures, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("D-SI-02: names the reason of a refused workflow placement and keeps its cause", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-workflow-taken");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const refusal = new WorkflowTargetOccupiedError("target:greet", "project");

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () => Promise.resolve(failedInstallOutcome(refusal, refusal.message)),
      loadSettings: () => Promise.resolve(settingsForMp("target")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult.unexpectedPluginFailures, [
    {
      ...failedUnexpectedly("target", "mp", "user", refusal.message),
      runtimeReason: "workflow name taken",
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ target (failed) {workflow name taken}\n" +
        `    cause: ${refusal.message}\n\n` +
        "Import: 1 failure, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("GHB-03: an installer failing on an invalid base fails the whole import", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-invalid-base");
  const { ctx, verifyBoundary } = createNotificationBoundary(0);
  const invalid = new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme");
  const attempted: string[] = [];

  // act & assert
  await assert.rejects(
    () =>
      importClaudeSettings({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        deps: collaborators({
          addMarketplace: () => Promise.resolve(addedOutcome("mp")),
          installPlugin: (options) => {
            attempted.push(options.plugin);
            return Promise.reject(invalid);
          },
          loadSettings: () =>
            Promise.resolve(
              claudeSettings({
                enabledPlugins: { "target@mp": true, "after@mp": true },
                extraKnownMarketplaces: { mp: { directory: "./mp" } },
              }),
            ),
          loadState: () => Promise.resolve(recordedState([])),
        }),
        hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
        selectedScopes: ["user"],
      }),
    (error: unknown) => {
      assert.strictEqual(error, invalid);
      return true;
    },
  );
  assert.deepStrictEqual(attempted, ["target"]);
  verifyBoundary();
});

test("GHB-01: a marketplace add failing under the GitHub base override names the fetched URL", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "add-fetched-url");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const error = Object.assign(new Error("HTTP Error: 404"), {
    code: "HttpError",
    data: { statusCode: 404 },
    cause: new FetchedUrlCause("https://mirror.example/git/owner/mp.git"),
  });
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    marketplaceFailures: [
      {
        ...addFailed("mp", "user", "HTTP Error: 404"),
        causeChain: new Error("fetched https://mirror.example/git/owner/mp.git"),
      },
    ],
    warnings: [warned("p", "mp", "user", "marketplace-failed", "HTTP Error: 404")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () =>
        Promise.resolve({
          status: "failed",
          reason: "source missing",
          error,
          cause: "HTTP Error: 404",
        }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "p@mp": true },
            extraKnownMarketplaces: { mp: { github: { repo: "owner/mp" } } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ mp [user] (failed)\n" +
        "  ⊘ mp (failed)\n" +
        "    cause: HTTP Error: 404 -> fetched https://mirror.example/git/owner/mp.git\n\n" +
        "Import: 2 failures",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("D-SG-31: a marketplace add failing on git keeps the remedy and git's output below its head", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "add-git-failure");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const error = new GitCommandError(
    { kind: "repository-not-found", httpStatus: 404 },
    {
      operation: "clone --depth",
      exitCode: 128,
      stderr:
        "Cloning into '/home/user/.pi/agent/pi-claude-marketplace/marketplaces/mp'...\n" +
        "fatal: repository 'https://git.example/owner/mp.git/' not found",
    },
  );
  const output =
    "git printed: Cloning into 'mp'...; fatal: repository 'https://git.example/owner/mp.git/' " +
    "not found";
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    marketplaceFailures: [
      { ...addFailed("mp", "user", error.message), causeChain: new Error(output) },
    ],
    warnings: [warned("p", "mp", "user", "marketplace-failed", error.message)],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () =>
        Promise.resolve({
          status: "failed",
          reason: "source missing",
          error,
          cause: error.message,
        }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "p@mp": true },
            extraKnownMarketplaces: { mp: { github: { repo: "owner/mp" } } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ mp [user] (failed)\n" +
        "  ⊘ mp (failed)\n" +
        `    cause: ${error.message} -> ${output}\n\n` +
        "Import: 2 failures",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("D-SG-31: a marketplace add failing on anything but git keeps its head cause alone", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "add-plain-failure");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const error = new Error("manifest is not valid JSON", {
    cause: new Error("Unexpected token at /home/user/mp/.claude-plugin/marketplace.json"),
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () =>
        Promise.resolve({
          status: "failed",
          reason: "invalid manifest",
          error,
          cause: error.message,
        }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "p@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult.marketplaceFailures, [
    addFailed("mp", "user", error.message),
  ]);
  verifyBoundary();
});

test("GHB-03: a marketplace add failing on an invalid base fails the whole import", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "add-invalid-base");
  const { ctx, verifyBoundary } = createNotificationBoundary(0);
  const invalid = new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme");
  const attempted: string[] = [];

  // act & assert
  await assert.rejects(
    () =>
      importClaudeSettings({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        deps: collaborators({
          addMarketplace: (options) => {
            attempted.push(options.rawSource);
            return Promise.reject(invalid);
          },
          loadSettings: () =>
            Promise.resolve(
              claudeSettings({
                enabledPlugins: { "a@mp-a": true, "b@mp-b": true },
                extraKnownMarketplaces: {
                  "mp-a": { directory: "./a" },
                  "mp-b": { directory: "./b" },
                },
              }),
            ),
          loadState: () => Promise.resolve(recordedState([])),
        }),
        hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
        selectedScopes: ["user"],
      }),
    (error: unknown) => {
      assert.strictEqual(error, invalid);
      return true;
    },
  );
  assert.deepStrictEqual(attempted, ["./a"]);
  verifyBoundary();
});

// A `DependencyCascadeError` thrown by a dependency cascade (closure,
// constraint, or a dependency member's own ledger, RESV-06) must name the
// dependency: a reasonless unexpected-failure row would leave the requesting
// plugin's row beside a cause line about another plugin.
test("records a dependency-cascade failure with the dependency-failed reason", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-dependency-cascade");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  // The dependency's own ledger failure names a staged file by absolute
  // path; the row must carry only its basename (T-55-02-02 / T-53-02-02).
  const cause =
    'Dependency "lib@mp" failed: malformed JSON at /home/user/.pi/agent/plugin-clones/lib/plugin.json';
  const redactedCause = 'Dependency "lib@mp" failed: malformed JSON at plugin.json';
  const order = ["before", "target", "after"];
  const surviving = order.filter((plugin) => plugin !== "target");
  const attempted: string[] = [];
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    changedResources: true,
    installedPlugins: surviving.map((plugin) => installed(plugin, "mp", "user")),
    unexpectedPluginFailures: [failedDependency("target", "mp", "user", redactedCause)],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: (options) => {
        attempted.push(options.plugin);
        return Promise.resolve(
          options.plugin === "target"
            ? failedInstallOutcome(new DependencyCascadeError(cause, "lib@mp"), cause)
            : installedOutcome(),
        );
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: Object.fromEntries(order.map((plugin) => [`${plugin}@mp`, true])),
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [user] (added)\n" +
        `  ● ${surviving[0]} v1.0.0 (installed)\n` +
        `  ● ${surviving[1]} v1.0.0 (installed)\n` +
        "  ⊘ target (failed) {dependency failed}\n" +
        `    cause: ${redactedCause}\n\n` +
        "Import: 1 failure, 3 successes\n\n" +
        "/reload to pick up changes",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(attempted, order);
  verifyBoundary();
});

// A dependency's own ledger failure can itself wrap a nested cause (e.g. an
// errno from the bridge that staged it). `dispatchFailedOutcome` must render
// that chain exactly once: the row's `cause:` line joins the head and the
// nested link with " -> ", never a second `cause:` line grown from
// re-wrapping an already-flattened trailer (T-55-02-02 / T-53-02-02).
test("records a dependency-cascade failure whose ledger error carries a nested cause without double-rendering it", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-dependency-cascade-nested-cause");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const headCause = 'Dependency "lib@mp" could not be staged: command "lib:deploy" failed.';
  const nestedCause = new Error(
    "EACCES: permission denied, open '/home/user/.pi/agent/plugin-clones/lib/deploy.md'",
  );
  const redactedNestedMessage = "EACCES: permission denied, open 'deploy.md'";
  const order = ["before", "target", "after"];
  const surviving = order.filter((plugin) => plugin !== "target");
  const attempted: string[] = [];
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    changedResources: true,
    installedPlugins: surviving.map((plugin) => installed(plugin, "mp", "user")),
    unexpectedPluginFailures: [
      failedDependency("target", "mp", "user", headCause, new Error(redactedNestedMessage)),
    ],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: (options) => {
        attempted.push(options.plugin);
        return Promise.resolve(
          options.plugin === "target"
            ? failedInstallOutcome(
                new DependencyCascadeError(headCause, "lib@mp", { cause: nestedCause }),
                // The dispatcher derives its row from the typed error, not this
                // pre-flattened string -- an arbitrary placeholder proves it.
                "unused-flattened-cause",
              )
            : installedOutcome(),
        );
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: Object.fromEntries(order.map((plugin) => [`${plugin}@mp`, true])),
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [user] (added)\n" +
        `  ● ${surviving[0]} v1.0.0 (installed)\n` +
        `  ● ${surviving[1]} v1.0.0 (installed)\n` +
        "  ⊘ target (failed) {dependency failed}\n" +
        `    cause: ${headCause} -> ${redactedNestedMessage}\n\n` +
        "Import: 1 failure, 3 successes\n\n" +
        "/reload to pick up changes",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(attempted, order);
  verifyBoundary();
});

// D-PL6-04: a dependency whose rollback could not finish gets its own row, as
// install shows it, and the requested plugin's row stays a bare
// `{dependency failed}`. The two rows are ordered by name.
test("D-PL6-04: names a dependency whose rollback could not finish on its own row", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-dependency-rollback-partial");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const headCause = "failed to stage the MCP servers of lib";
  const nestedCause = new Error(
    "EISDIR: illegal operation on a directory, read '/home/user/.pi/agent/mcp-adapter.json'",
  );
  const redactedNestedMessage = "EISDIR: illegal operation on a directory, read 'mcp-adapter.json'";
  const undoFailure = new Error(
    "EACCES: permission denied, unlink '/home/user/.pi/agent/pi-claude-marketplace/resources/skills/lib-skill/data.txt'",
  );
  const redactedUndoMessage = "EACCES: permission denied, unlink 'data.txt'";

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...failedInstallOutcome(
            new DependencyCascadeError(headCause, "lib@mp", { cause: nestedCause }),
            headCause,
          ),
          rollbackPartials: [{ phase: "skills", msg: undoFailure.message, cause: undoFailure }],
        }),
      loadSettings: () => Promise.resolve(settingsForMp("app")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    unexpectedPluginFailures: [
      {
        ...failedDependency("app", "mp", "user", headCause, new Error(redactedNestedMessage)),
        failedDependency: {
          key: "lib@mp",
          rollbackPartial: [{ phase: "skills", cause: new Error(redactedUndoMessage) }],
        },
      },
    ],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some plugin operations have failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ app (failed) {dependency failed}\n" +
        "  ⊘ lib@mp (failed) {rollback partial}\n" +
        `    cause: ${headCause} -> ${redactedNestedMessage}\n` +
        "    [skills] (rollback failed)\n" +
        `      cause: ${redactedUndoMessage}\n\n` +
        "Import: 2 failures, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("D-PL6-04: names a dependency two plugins of one marketplace failed on once", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-shared-dependency-rollback-partial");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const headCause = "failed to stage the MCP servers of lib";
  const undoFailure = new Error("EACCES: permission denied, unlink 'data.txt'");
  const failedDependencyFields = {
    key: "lib@mp",
    rollbackPartial: [{ phase: "skills", cause: new Error(undoFailure.message) }],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...failedInstallOutcome(new DependencyCascadeError(headCause, "lib@mp"), headCause),
          rollbackPartials: [{ phase: "skills", msg: undoFailure.message, cause: undoFailure }],
        }),
      loadSettings: () => Promise.resolve(settingsForMp("app", "tool")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    unexpectedPluginFailures: [
      {
        ...failedDependency("app", "mp", "user", headCause),
        failedDependency: failedDependencyFields,
      },
      {
        ...failedDependency("tool", "mp", "user", headCause),
        failedDependency: failedDependencyFields,
      },
    ],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some plugin operations have failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ app (failed) {dependency failed}\n" +
        "  ⊘ lib@mp (failed) {rollback partial}\n" +
        `    cause: ${headCause}\n` +
        "    [skills] (rollback failed)\n" +
        `      cause: ${undoFailure.message}\n` +
        "  ⊘ tool (failed) {dependency failed}\n\n" +
        "Import: 3 failures, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("D-PL6-04: puts the undo of another member the cascade had installed on the plugin's row, not the dependency's", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-sibling-rollback-partial");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const headCause = "failed to stage the MCP servers of lib";

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...failedInstallOutcome(new DependencyCascadeError(headCause, "lib@mp"), headCause),
          rollbackPartials: [
            { phase: "skills", msg: "skills undo failed" },
            { phase: "sibling@mp", msg: "sibling undo failed" },
          ],
        }),
      loadSettings: () => Promise.resolve(settingsForMp("app")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult.unexpectedPluginFailures, [
    {
      ...failedDependency("app", "mp", "user", headCause),
      rollbackPartial: [{ phase: "sibling@mp" }],
      failedDependency: { key: "lib@mp", rollbackPartial: [{ phase: "skills" }] },
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some plugin operations have failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ app (failed) {dependency failed}\n" +
        "    [sibling@mp] (rollback failed)\n" +
        "  ⊘ lib@mp (failed) {rollback partial}\n" +
        `    cause: ${headCause}\n` +
        "    [skills] (rollback failed)\n\n" +
        "Import: 2 failures, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

// The generic `unexpected-failure` fallthrough shares the same defect surface
// as the dependency-cascade arm: any orchestrated error with a nested cause
// (e.g. a bridge-staging error wrapping an errno) must render its chain
// exactly once.
test("records an unexpected plugin failure whose error carries a nested cause without double-rendering it", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-unexpected-nested-cause");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const headCause = 'command "target:build" of plugin "target" could not be staged';
  const nestedCause = new Error(
    "EACCES: permission denied, open '/home/user/.pi/agent/plugin-clones/target/build.md'",
  );
  const redactedNestedMessage = "EACCES: permission denied, open 'build.md'";
  const order = ["before", "target", "after"];
  const surviving = order.filter((plugin) => plugin !== "target");
  const attempted: string[] = [];
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    changedResources: true,
    installedPlugins: surviving.map((plugin) => installed(plugin, "mp", "user")),
    unexpectedPluginFailures: [
      failedUnexpectedly("target", "mp", "user", headCause, new Error(redactedNestedMessage)),
    ],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: (options) => {
        attempted.push(options.plugin);
        return Promise.resolve(
          options.plugin === "target"
            ? failedInstallOutcome(
                new Error(headCause, { cause: nestedCause }),
                // The dispatcher derives its row from the typed error, not this
                // pre-flattened string -- an arbitrary placeholder proves it.
                "unused-flattened-cause",
              )
            : installedOutcome(),
        );
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: Object.fromEntries(order.map((plugin) => [`${plugin}@mp`, true])),
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [user] (added)\n" +
        `  ● ${surviving[0]} v1.0.0 (installed)\n` +
        `  ● ${surviving[1]} v1.0.0 (installed)\n` +
        "  ⊘ target (failed)\n" +
        `    cause: ${headCause} -> ${redactedNestedMessage}\n\n` +
        "Import: 1 failure, 3 successes\n\n" +
        "/reload to pick up changes",
      severity: "error",
    },
  ]);
  assert.deepStrictEqual(attempted, order);
  verifyBoundary();
});

// The installed outcome's three soft-dependency predicates ride onto the public
// outcome and onto the cascade row's marker brace. The boundary reports no
// companion extension loaded, so a declared dependency always surfaces.
// WDEP-02: `workflows` composes LAST, so the agents/mcp brace forms are the same
// bytes whether or not the row also declares workflows.
for (const { declaresAgents, mcp, declaresWorkflows, marker } of [
  { declaresAgents: false, mcp: false, declaresWorkflows: false, marker: "" },
  {
    declaresAgents: true,
    mcp: false,
    declaresWorkflows: false,
    marker: " {requires pi-subagents}",
  },
  {
    declaresAgents: false,
    mcp: true,
    declaresWorkflows: false,
    marker: " {requires pi-mcp-adapter}",
  },
  {
    declaresAgents: false,
    mcp: false,
    declaresWorkflows: true,
    marker: " {requires pi-dynamic-workflows}",
  },
  {
    declaresAgents: true,
    mcp: true,
    declaresWorkflows: false,
    marker: " {requires pi-subagents, requires pi-mcp-adapter}",
  },
  {
    declaresAgents: true,
    mcp: true,
    declaresWorkflows: true,
    marker: " {requires pi-subagents, requires pi-mcp-adapter, requires pi-dynamic-workflows}",
  },
] satisfies readonly {
  readonly declaresAgents: boolean;
  readonly mcp: boolean;
  readonly declaresWorkflows: boolean;
  readonly marker: string;
}[]) {
  test(`propagates declaresAgents ${declaresAgents}, declaresMcp ${mcp} and declaresWorkflows ${declaresWorkflows} onto the outcome and the cascade row`, async (t) => {
    // arrange
    const { cwd } = await createHermeticScopes(t, "declares");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
    const expectedResult: ClaudeImportExecutionResult = {
      ...emptyImportResult(),
      addedMarketplaces: [added("mp", "user")],
      changedResources: true,
      installedPlugins: [
        installed("plugin", "mp", "user", {
          agents: declaresAgents,
          mcp,
          workflows: declaresWorkflows,
        }),
      ],
    };

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        addMarketplace: () => Promise.resolve(addedOutcome("mp")),
        installPlugin: () =>
          Promise.resolve({
            ...installedOutcome(),
            declaresAgents,
            declaresMcp: mcp && ADAPTER_MCP,
            declaresWorkflows,
          }),
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "plugin@mp": true },
              extraKnownMarketplaces: { mp: { directory: "./mp" } },
            }),
          ),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["user"],
    });

    // assert
    assert.deepStrictEqual(importResult, expectedResult);
    assert.deepStrictEqual(notifications, [
      {
        message:
          `● mp [user] (added)\n  ● plugin v1.0.0 (installed)${marker}\n\n` +
          "Import: 2 successes\n\n" +
          "/reload to pick up changes",
      },
    ]);
    verifyBoundary();
  });
}

test("shows the version the install resolved on the installed row", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "installed-version");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    changedResources: true,
    installedPlugins: [{ ...installed("plugin", "mp", "user"), version: "1.2.0" }],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () => Promise.resolve({ ...installedOutcome(), version: "1.2.0" }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] (added)\n  ● plugin v1.2.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("records each post-commit warning the installed outcome carried as its own diagnostic", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "post-commit");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    changedResources: true,
    diagnostics: [
      {
        code: "post-install-warning",
        message: "data directory creation deferred: ENOSPC",
        ref: "plugin@mp",
        scope: "user",
        severity: "warning",
      },
      {
        code: "post-install-warning",
        message: "hook registration deferred: EACCES",
        ref: "plugin@mp",
        scope: "user",
        severity: "warning",
      },
    ],
    installedPlugins: [installed("plugin", "mp", "user")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...installedOutcome(),
          postCommitWarnings: [
            "data directory creation deferred: ENOSPC",
            "hook registration deferred: EACCES",
          ],
        }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
    {
      message:
        "2 import diagnostics surfaced.\n\n" +
        "data directory creation deferred: ENOSPC\n" +
        "hook registration deferred: EACCES",
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

test("AFILE-04: import over a commented mcp-adapter.json shows the comments-removed notice after its cascade", async (t) => {
  // arrange -- the installed plugin and the failed one each report a rewrite of
  // the same user-scope adapter file, and the failed one also of mcp.json.
  const { cwd } = await createHermeticScopes(t, "mcp-config-notices");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3);
  const adapterNotice = {
    kind: "comments-dropped",
    scope: "user",
    file: "mcp-adapter.json",
  } as const;
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    changedResources: true,
    diagnostics: [
      {
        code: "post-install-warning",
        message: "hook registration deferred: EACCES",
        ref: "alpha@mp",
        scope: "user",
        severity: "warning",
      },
    ],
    installedPlugins: [installed("alpha", "mp", "user")],
    unexpectedPluginFailures: [failedUnexpectedly("target", "mp", "user", "disk full")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: (options) =>
        Promise.resolve(
          options.plugin === "alpha"
            ? {
                ...installedOutcome(),
                postCommitWarnings: ["hook registration deferred: EACCES"],
                mcpConfigNotices: [adapterNotice],
              }
            : {
                ...failedInstallOutcome(new Error("disk full"), "disk full"),
                mcpConfigNotices: [
                  adapterNotice,
                  { kind: "comments-dropped", scope: "user", file: "mcp.json" },
                ],
              },
        ),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "alpha@mp": true, "target@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ● alpha v1.0.0 (installed)\n" +
        "  ⊘ target (failed)\n" +
        "    cause: disk full\n\n" +
        "Import: 1 failure, 2 successes\n\n" +
        "/reload to pick up changes",
      severity: "error",
    },
    {
      message: "1 import diagnostic surfaced.\n\nhook registration deferred: EACCES",
      severity: "warning",
    },
    {
      message:
        "MCP config comments removed.\n\n" +
        "The user-scope mcp-adapter.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.\n" +
        "The user-scope mcp.json was rewritten to update plugin MCP servers; its JSONC comments were removed and everything else in it was kept.",
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

/**
 * AVAR-04: plugin `hello` declares a stdio server that reads the unset
 * `PI_CM_AVAR_SITE` and a remote server that sends the set
 * `ANTHROPIC_API_KEY`, which Claude Code never sends to a remote server. The
 * project settings declare it enabled.
 */
async function seedVariableNoticePlugin(t: TestContext): Promise<{ cwd: string }> {
  const savedSite = process.env.PI_CM_AVAR_SITE;
  const savedCredential = process.env.ANTHROPIC_API_KEY;
  t.after(() => {
    for (const [name, saved] of [
      ["PI_CM_AVAR_SITE", savedSite],
      ["ANTHROPIC_API_KEY", savedCredential],
    ] as const) {
      if (saved === undefined) {
        Reflect.deleteProperty(process.env, name);
      } else {
        process.env[name] = saved;
      }
    }
  });
  delete process.env.PI_CM_AVAR_SITE;
  process.env.ANTHROPIC_API_KEY = "avar-sentinel-04-09";
  const { cwd } = await createHermeticScopes(t, "mcp-variable-notices");
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "fixtures" },
      plugins: [{ name: "hello", source: "./plugins/hello", version: "1.0.0" }],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "hello", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "hello", ".mcp.json"),
    JSON.stringify({
      mcpServers: {
        local: { command: "node", args: ["--site", "${PI_CM_AVAR_SITE}"] },
        api: {
          type: "http",
          url: "https://mcp.example.test/mcp",
          headers: { Authorization: "Bearer ${ANTHROPIC_API_KEY}" },
        },
      },
    }),
  );
  await writeUnder(
    path.join(cwd, ".claude", "settings.json"),
    settingsNaming(marketplaceRoot, { "hello@fixture-mp": true }),
  );
  return { cwd };
}

/** AVAR-04 / AVAR-05: the two notices an import of the seeded `hello` sends. */
function variableNotices(): Array<{ message: string; severity: "warning" }> {
  return [
    {
      message:
        "MCP server variables not set.\n\n" +
        'Server "plugin_hello_local_" from hello in the project-scope mcp-adapter.json uses environment variables that were not set at install: PI_CM_AVAR_SITE.',
      severity: "warning",
    },
    {
      message:
        "MCP server credentials withheld.\n\n" +
        'Server "plugin_hello_api_" from hello in the project-scope mcp-adapter.json references credential variables that Claude Code never sends to a remote server: ANTHROPIC_API_KEY. They were written as empty values.',
      severity: "warning",
    },
  ];
}

test("AVAR-04: an import reports the unset variable and the withheld credential after its cascade", async (t) => {
  // arrange
  const { cwd } = await seedVariableNoticePlugin(t);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3);

  // act
  await importClaudeSettings({
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● fixture-mp [project] (added)\n" +
        "  ● hello v1.0.0 (installed) {requires mcp}\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
    ...variableNotices(),
  ]);
  assert.deepStrictEqual(
    notifications.filter(({ message }) => message.includes("avar-sentinel-04-09")),
    [],
  );
  verifyBoundary();
});

test("AVAR-04 / AVAR-05: with pi-mcp-adapter loaded, an import reports an info row and the MCP notices as separate warnings (D-08-03)", async (t) => {
  // arrange
  const { cwd } = await seedVariableNoticePlugin(t);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3);
  const run = runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: "adapter",
    workflowEngineLoaded: false,
  });

  // act
  await importClaudeSettings({
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● fixture-mp [project] (added)\n" +
        "  ● hello v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
    ...variableNotices(),
  ]);
  verifyBoundary();
});

/**
 * MREC-06: a marketplace whose one plugin declares an sse MCP server, named by
 * the project's Claude settings. Pi's built-in MCP cannot run an sse server;
 * pi-mcp-adapter can.
 */
async function seedSsePlugin(t: TestContext): Promise<{ cwd: string }> {
  const { cwd } = await createHermeticScopes(t, "mcp-sse-plugin");
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "fixtures" },
      plugins: [{ name: "hello", source: "./plugins/hello", version: "1.0.0" }],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "hello", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "hello", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "hello", ".mcp.json"),
    JSON.stringify({ mcpServers: { events: { type: "sse", url: "http://127.0.0.1:9/sse" } } }),
  );
  await writeUnder(
    path.join(cwd, ".claude", "settings.json"),
    settingsNaming(marketplaceRoot, { "hello@fixture-mp": true }),
  );
  return { cwd };
}

test("MREC-06: an import leaves a plugin with an sse server unavailable under Pi's built-in MCP, which cannot run an sse server", async (t) => {
  // arrange
  const { cwd } = await seedSsePlugin(t);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const run = runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: "builtin",
    workflowEngineLoaded: false,
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("fixture-mp", "project")],
    warnings: [
      {
        kind: "plugin-warning",
        scope: "project",
        plugin: "hello",
        marketplace: "fixture-mp",
        ref: "hello@fixture-mp",
        cause: 'Plugin "hello" is not installable: unsupported mcp',
        reason: "uninstallable",
        reasons: ["unsupported mcp"],
      },
    ],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation needs attention.\n\n" +
        "● fixture-mp [project] (added)\n" +
        "  ⊘ hello (unavailable) {unsupported mcp}\n\n" +
        "Import: 1 warning, 1 success",
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

test("MREC-06: an import installs a plugin with an sse server under pi-mcp-adapter, which runs it", async (t) => {
  // arrange
  const { cwd } = await seedSsePlugin(t);
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const run = runWithSoftDeps({
    piSubagentsLoaded: false,
    mcpImplementation: "adapter",
    workflowEngineLoaded: false,
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    addedMarketplaces: [added("fixture-mp", "project")],
    installedPlugins: [installed("hello", "fixture-mp", "project", { agents: false, mcp: true })],
    changedResources: true,
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● fixture-mp [project] (added)\n" +
        "  ● hello v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("reports no changed resources when every install left the Pi resource set alone", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "no-resource-change");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    installedPlugins: [installed("plugin", "mp", "user", { agents: false, mcp: false }, false)],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () => Promise.resolve({ ...installedOutcome(), resourcesChanged: false }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("UPD-DEP-D1 / WR-N5 / WR-3: lists every dependency change an install made beside its row", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "dependency-changes");
  const observations: ScopeObservation[] = [];
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    changedResources: true,
    installedPlugins: [installed("plugin", "mp", "user", { agents: false, mcp: false }, false)],
  };

  // act
  const importResult = await importClaudeSettings({
    onScope: (event) => {
      observations.push(event);
    },
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...installedOutcome(),
          resourcesChanged: false,
          movedDependencies: [
            {
              key: "lib@mp",
              name: "lib",
              marketplace: "mp",
              row: {
                status: "updated",
                name: "lib@mp",
                from: "1.0.0",
                to: "2.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            },
          ],
          dependencyInstalls: [
            {
              key: "ggg@mp",
              name: "ggg",
              marketplace: "mp",
              row: {
                status: "installed",
                name: "ggg@mp",
                version: "1.0.0",
                dependencies: [],
                severity: "info",
                needsReload: true,
              },
            },
          ],
        }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(observations.at(-1), {
    stage: "finished",
    scope: "user",
    needsReload: true,
    outcomes: [
      { kind: "marketplace", name: "mp", status: "added" },
      { kind: "plugin", name: "plugin@mp", status: "installed" },
    ],
    dependencies: [
      { marketplace: "mp", name: "lib@mp", status: "updated" },
      { marketplace: "mp", name: "ggg@mp", status: "installed" },
    ],
  });
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] (added)\n  ● plugin v1.0.0 (installed)\n  ● lib@mp v1.0.0 → v2.0.0 (updated)\n" +
        "  ● ggg@mp v1.0.0 (installed)\n\n" +
        "Import: 4 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("UPD-DEP-D1 / WR-N5: lists the changes a failed install made, the failing one included", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "dependency-changes-failed");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const cause = 'Dependency "aaa@mp" did not move into ^2.0.0.';
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user")],
    unexpectedPluginFailures: [failedDependency("plugin", "mp", "user", cause)],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve({
          ...failedInstallOutcome(new DependencyCascadeError(cause, "aaa@mp"), cause),
          movedDependencies: [
            {
              key: "aaa@mp",
              name: "aaa",
              marketplace: "mp",
              row: {
                status: "failed",
                name: "aaa@mp",
                version: "1.0.0",
                reasons: [],
                cause: new Error("permission denied"),
                severity: "error",
              },
            },
          ],
        }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some plugin operations have failed.\n\n" +
        "● mp [user] (added)\n" +
        "  ⊘ plugin (failed) {dependency failed}\n" +
        `    cause: ${cause}\n` +
        "  ⊘ aaa@mp v1.0.0 (failed)\n" +
        "    cause: permission denied\n\n" +
        "Import: 2 failures, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("installs only the plugin the state does not already record under a recorded marketplace", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "mixed-plugins");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const attempted: string[] = [];
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    changedResources: true,
    installedPlugins: [installed("fresh", "mp", "user")],
    skippedExistingMarketplaces: [skipped("mp", "user")],
    skippedExistingPlugins: [skippedPlugin("recorded", "mp", "user")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      installPlugin: (options) => {
        attempted.push(options.plugin);
        return Promise.resolve(installedOutcome());
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "fresh@mp": true, "recorded@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "mp",
              plugins: ["recorded"],
              scope: "user",
              source: pathSource("./mp"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [user] (skipped) {already added}\n" +
        "  ● fresh v1.0.0 (installed)\n" +
        "  ⊘ recorded (skipped) {already installed}\n\n" +
        "Import: 3 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  assert.deepStrictEqual(attempted, ["fresh"]);
  verifyBoundary();
});

test("installs every plugin in orchestrated mode and never opts in to the default-enabled policy", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "install-options");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const run = runWithNothingLoaded();
  const requested: InstallOptions[] = [];

  // act
  await importClaudeSettings({
    ctx,
    run,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: ({ transportContext, optionalStanding, ...options }) => {
        assert.strictEqual(optionalStanding?.(`${options.plugin}@${options.marketplace}`), "own");
        assert.strictEqual(optionalStanding?.("off@mp"), "off");
        assert.strictEqual(optionalStanding?.("unknown@mp"), undefined);
        // D-SG-18: every install gets the run's context; its own cases pin it.
        assert.ok(transportContext);
        requested.push(options);
        return Promise.resolve<InstallOutcome>({
          status: "installed",
          version: "1",
          resourcesChanged: false,
          declaresAgents: false,
          declaresMcp: false,
          declaresWorkflows: false,
          leftOut: "left out: off@mp",
          optionalRows: [
            { name: "kit@mp", status: "disabled", severity: "info", needsReload: false },
            { name: "extra@mp", status: "partially-installed", reasons: ["dependency installed"] },
          ],
        });
      },
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "alpha@mp": true, "beta@mp": true, "off@mp": false },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(requested, [
    {
      ctx,
      cwd,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      plugin: "alpha",
      run,
      scope: "project",
    },
    {
      ctx,
      cwd,
      marketplace: "mp",
      notifications: { mode: "orchestrated" },
      plugin: "beta",
      run,
      scope: "project",
    },
  ]);
  verifyBoundary();
});

test("abandons only the scope whose state cannot be read and records why", async (t) => {
  // arrange
  const { cwd, user } = await createHermeticScopes(t, "state unreadable");
  const observations: ScopeObservation[] = [];
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const stateFailure = new Error(
    `state.json at ${user.stateJsonPath} is not valid JSON: bad input`,
  );
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp-project", "project")],
    changedResources: true,
    diagnostics: [
      {
        code: "settings-read-error",
        message:
          "Cannot read user scope state: state.json at state.json is not valid JSON: bad input",
        scope: "user",
        severity: "warning",
      },
    ],
    installedPlugins: [installed("plugin", "mp-project", "project")],
  };

  // act
  const importResult = await importClaudeSettings({
    onScope: (event) => {
      observations.push(event);
    },
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp-project")),
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: (scope) =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { [`plugin@mp-${scope}`]: true },
            extraKnownMarketplaces: { [`mp-${scope}`]: { directory: `./${scope}` } },
          }),
        ),
      loadState: (scope) =>
        scope === "user" ? Promise.reject(stateFailure) : Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user", "project"],
  });

  // assert
  assert.deepStrictEqual(observations[2], {
    stage: "finished",
    scope: "user",
    needsReload: false,
    outcomes: [
      { kind: "marketplace", name: "mp-user", status: "failed", reason: "settings-read-error" },
      { kind: "plugin", name: "plugin@mp-user", status: "failed", reason: "settings-read-error" },
    ],
    diagnostics: ["settings-read-error"],
  });
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp-project [project] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
    {
      message:
        "1 import diagnostic surfaced.\n\n" +
        "Cannot read user scope state: state.json at state.json is not valid JSON: bad input",
      severity: "warning",
    },
  ]);
  assert.strictEqual(JSON.stringify(importResult).includes(user.scopeRoot), false);
  assert.strictEqual(JSON.stringify(notifications).includes(user.scopeRoot), false);
  verifyBoundary();
});

test("keeps failed, unmappable and malformed entries private and separate", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "private");
  const { ctx, verifyBoundary } = createNotificationBoundary(2);
  const observations: ScopeObservation[] = [];
  const source = "https://token:secret@example.test/repo.git";

  // act
  const imported = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    onScope: (event) => {
      observations.push(event);
    },
    deps: collaborators({
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: {
              "app@tools": true,
              "off@tools": false,
              "app@remote/path": true,
              ["app@ghp_" + "Z".repeat(20)]: true,
              malformed: true,
            },
            extraKnownMarketplaces: {
              tools: { source: { source: "git", url: source } },
              "remote/path": { file: source },
              ["ghp_" + "Z".repeat(20)]: { file: source },
            },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
      addMarketplace: () => Promise.reject(new Error(source)),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(
    imported.warnings.map(({ reason }) => reason),
    ["marketplace-failed", "unmappable-marketplace-source", "unmappable-marketplace-source"],
  );
  assert.deepStrictEqual(observations, [
    {
      stage: "planned",
      scope: "user",
      entries: [
        { kind: "marketplace", name: "tools" },
        { kind: "marketplace", name: "(invalid name)" },
        { kind: "marketplace", name: "***" },
        { kind: "plugin", name: "app@tools" },
        { kind: "plugin", name: "(invalid name)" },
        { kind: "plugin", name: "app@***" },
      ],
    },
    {
      stage: "finished",
      scope: "user",
      outcomes: [
        { kind: "marketplace", name: "tools", status: "failed", reason: "add-failed" },
        {
          kind: "marketplace",
          name: "(invalid name)",
          status: "skipped",
          reason: "unmappable-marketplace-source",
        },
        {
          kind: "marketplace",
          name: "***",
          status: "skipped",
          reason: "unmappable-marketplace-source",
        },
        { kind: "plugin", name: "app@tools", status: "skipped", reason: "marketplace-failed" },
        {
          kind: "plugin",
          name: "(invalid name)",
          status: "skipped",
          reason: "unmappable-marketplace-source",
        },
        {
          kind: "plugin",
          name: "app@***",
          status: "skipped",
          reason: "unmappable-marketplace-source",
        },
      ],
      needsReload: false,
      diagnostics: [
        "malformed-plugin-ref",
        "unmappable-marketplace-source",
        "unmappable-marketplace-source",
      ],
    },
  ]);
  verifyBoundary();
});

test("keeps completed work when the second scope throws during installation", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "private-interrupted");
  const { ctx, verifyBoundary } = createNotificationBoundary(0);
  const observations: ScopeObservation[] = [];
  const invalid = new InvalidGitHubBaseUrlError("PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL", "scheme");

  // act
  await assert.rejects(
    () =>
      importClaudeSettings({
        ctx,
        run: runWithNothingLoaded(),
        cwd,
        onScope: (event) => {
          observations.push(event);
        },
        deps: collaborators({
          loadSettings: () => Promise.resolve(settingsForMp("app")),
          loadState: () => Promise.resolve(recordedState([])),
          addMarketplace: () => Promise.resolve(addedOutcome("mp")),
          installPlugin: ({ scope }) =>
            scope === "user" ? Promise.reject(invalid) : Promise.resolve(installedOutcome()),
        }),
        hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
        selectedScopes: ["project", "user"],
      }),
    InvalidGitHubBaseUrlError,
  );

  // assert
  const addedMarket = { kind: "marketplace", name: "mp", status: "added" };
  assert.deepStrictEqual(observations.slice(2), [
    {
      stage: "finished",
      scope: "project",
      outcomes: [addedMarket, { kind: "plugin", name: "app@mp", status: "installed" }],
      needsReload: true,
    },
    {
      stage: "interrupted",
      scope: "user",
      outcomes: [
        addedMarket,
        { kind: "plugin", name: "app@mp", status: "failed", reason: "interrupted" },
      ],
      needsReload: false,
    },
  ]);
  verifyBoundary();
});

test("keeps each selected scope's marketplaces and plugins independent and renders both blocks", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "two-scopes");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const calls: string[] = [];
  const observations: ScopeObservation[] = [];
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "user"), added("mp", "project")],
    changedResources: true,
    installedPlugins: [installed("plugin", "mp", "user"), installed("plugin", "mp", "project")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) => {
        calls.push(`add ${options.scope} ${options.rawSource}`);
        return Promise.resolve(addedOutcome("mp"));
      },
      installPlugin: (options) => {
        calls.push(`install ${options.scope} ${options.plugin}`);
        return Promise.resolve(installedOutcome());
      },
      loadSettings: (scope) =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true, "off@mp": false },
            extraKnownMarketplaces: { mp: { directory: `./${scope}-mp` } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user", "project"],
    onScope: (event) => {
      observations.push(event);
      calls.push(`${event.stage} ${event.scope}`);
    },
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "● mp [user] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "Import: 4 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  assert.deepStrictEqual(calls, [
    "planned user",
    "planned project",
    "add user ./user-mp",
    "install user plugin",
    "finished user",
    "add project ./project-mp",
    "install project plugin",
    "finished project",
  ]);
  const entries = [
    { kind: "marketplace", name: "mp" },
    { kind: "plugin", name: "plugin@mp" },
  ];
  const outcomes = [
    { kind: "marketplace", name: "mp", status: "added" },
    { kind: "plugin", name: "plugin@mp", status: "installed" },
  ];
  assert.deepStrictEqual(observations, [
    { stage: "planned", scope: "user", entries },
    { stage: "planned", scope: "project", entries },
    { stage: "finished", scope: "user", outcomes, needsReload: true },
    { stage: "finished", scope: "project", outcomes, needsReload: true },
  ]);
  verifyBoundary();
});

/** The exact bytes `claude-plugins.json` carries after a batched post-pass. */
function configBytes(declared: {
  readonly marketplaces: Record<string, { readonly source: string }>;
  readonly plugins: Record<string, { readonly enabled?: boolean }>;
}): string {
  return `${JSON.stringify({ schemaVersion: 1, ...declared }, null, 2)}\n`;
}

test("declares every added marketplace and installed plugin in the persisted config", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "batch-happy");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const expectedBytes = configBytes({
    marketplaces: { mp1: { source: "owner/mp1" }, mp2: { source: "owner/mp2" } },
    plugins: { "p1@mp1": {}, "p2@mp1": {}, "p3@mp2": {} },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) => Promise.resolve(addedOutcome(options.rawSource)),
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "p1@mp1": true, "p2@mp1": true, "p3@mp2": true },
            extraKnownMarketplaces: {
              mp1: { github: { repo: "owner/mp1" } },
              mp2: { github: { repo: "owner/mp2" } },
            },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  verifyBoundary();
});

test("leaves the config byte-identical when the batch carries nothing to declare", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "batch-empty");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  await createScopeRoots(project);
  const seededBytes = `${JSON.stringify({ schemaVersion: 1, futureKey: "preserved" }, null, 2)}\n`;
  await writeFile(project.baseConfigJsonPath, seededBytes, "utf8");

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(undefined),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "p1@mp1": true },
            extraKnownMarketplaces: { mp1: { github: { repo: "owner/mp1" } } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), seededBytes);
  verifyBoundary();
});

test("declares only the entries whose marketplace and install both succeeded", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "batch-mixed");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const expectedBytes = configBytes({
    marketplaces: { mp1: { source: "owner/mp1" } },
    plugins: { "p1@mp1": {} },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) =>
        Promise.resolve(options.rawSource === "owner/mp1" ? addedOutcome("owner/mp1") : undefined),
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "p1@mp1": true, "p2@mp2": true },
            extraKnownMarketplaces: {
              mp1: { github: { repo: "owner/mp1" } },
              mp2: { github: { repo: "owner/mp2" } },
            },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  verifyBoundary();
});

test("abandons the post-pass for a scope whose config is invalid and still writes the other scope", async (t) => {
  // arrange
  const { cwd, project, user } = await createHermeticScopes(t, "batch-invalid");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  await createScopeRoots(project, user);
  const invalidBytes = "{ not valid json";
  await writeFile(user.baseConfigJsonPath, invalidBytes, "utf8");
  const expectedProjectBytes = configBytes({
    marketplaces: { "mp-project": { source: "owner/mp-project" } },
    plugins: { "p@mp-project": {} },
  });
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp-user", "user"), added("mp-project", "project")],
    changedResources: true,
    diagnostics: [
      {
        code: "settings-read-error",
        message: "Cannot write user scope claude-plugins.json: existing file is invalid.",
        scope: "user",
        severity: "warning",
      },
    ],
    installedPlugins: [installed("p", "mp-user", "user"), installed("p", "mp-project", "project")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) => Promise.resolve(addedOutcome(options.rawSource)),
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: (scope) =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { [`p@mp-${scope}`]: true },
            extraKnownMarketplaces: { [`mp-${scope}`]: { github: { repo: `owner/mp-${scope}` } } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user", "project"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.strictEqual(await readFile(user.baseConfigJsonPath, "utf8"), invalidBytes);
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedProjectBytes);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp-project [project] (added)\n  ● p v1.0.0 (installed)\n\n" +
        "● mp-user [user] (added)\n  ● p v1.0.0 (installed)\n\n" +
        "Import: 4 successes\n\n" +
        "/reload to pick up changes",
    },
    {
      message:
        "1 import diagnostic surfaced.\n\n" +
        "Cannot write user scope claude-plugins.json: existing file is invalid.",
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

test("declares a missing config entry for a marketplace and plugin the state already records", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "repair");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const expectedBytes = configBytes({
    marketplaces: { mp: { source: "./mp" } },
    plugins: { "plugin@mp": {} },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "mp",
              plugins: ["plugin"],
              scope: "project",
              source: pathSource("./mp"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  verifyBoundary();
});

// LAYER-06: the second scope plan repairs the plugin the first plan skipped,
// but by then a hand edit has removed the first plan's declarations, and the
// second plan names no source for that plugin's marketplace. A repaired plugin
// key without its marketplace would make the base layer fail its next load.
test("LAYER-06: writes no repaired plugin key whose marketplace neither the batch nor the file declares", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "repair-no-marketplace");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const editedBytes = configBytes({ marketplaces: {}, plugins: {} });
  const expectedBytes = configBytes({
    marketplaces: { "mp-b": { source: "./b" } },
    plugins: { "b@mp-b": {} },
  });
  const state = recordedState([
    recordedMarketplace({
      name: "mp-a",
      plugins: ["a"],
      scope: "project",
      source: pathSource("./a"),
    }),
    recordedMarketplace({
      name: "mp-b",
      plugins: ["b"],
      scope: "project",
      source: pathSource("./b"),
    }),
  ]);
  let stateReads = 0;

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: settingsSequence([
        claudeSettings({
          enabledPlugins: { "a@mp-a": true },
          extraKnownMarketplaces: { "mp-a": { directory: "./a" } },
        }),
        claudeSettings({
          enabledPlugins: { "b@mp-b": true },
          extraKnownMarketplaces: { "mp-b": { directory: "./b" } },
        }),
      ]),
      loadState: async () => {
        stateReads += 1;
        if (stateReads === 2) {
          await writeFile(project.baseConfigJsonPath, editedBytes, "utf8");
        }

        return state;
      },
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project", "project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  verifyBoundary();
});

test("leaves an already-declared config byte-identical when every entry was a skip", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "repair-declared");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  await createScopeRoots(project);
  const seededBytes = configBytes({
    marketplaces: { mp: { source: "./mp" } },
    plugins: { "plugin@mp": {} },
  });
  await writeFile(project.baseConfigJsonPath, seededBytes, "utf8");

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "mp",
              plugins: ["plugin"],
              scope: "project",
              source: pathSource("./mp"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), seededBytes);
  verifyBoundary();
});

test("repairs each scope's own config and never leaks the other scope's recorded entries", async (t) => {
  // arrange
  const { cwd, project, user } = await createHermeticScopes(t, "repair-scoped");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const expectedUserBytes = configBytes({
    marketplaces: { "mp-user": { source: "./user" } },
    plugins: { "p-user@mp-user": {} },
  });
  const expectedProjectBytes = configBytes({
    marketplaces: { "mp-project": { source: "./project" } },
    plugins: { "p-project@mp-project": {} },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: (scope) =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { [`p-${scope}@mp-${scope}`]: true },
            extraKnownMarketplaces: { [`mp-${scope}`]: { directory: `./${scope}` } },
          }),
        ),
      loadState: (scope) =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: `mp-${scope}`,
              plugins: [`p-${scope}`],
              scope,
              source: pathSource(`./${scope}`),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user", "project"],
  });

  // assert
  assert.strictEqual(await readFile(user.baseConfigJsonPath, "utf8"), expectedUserBytes);
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedProjectBytes);
  verifyBoundary();
});

test("skips a recorded marketplace the later scope plan never declared when building its patch", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "patch-undeclared-add");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const expectedBytes = configBytes({
    marketplaces: { "mp-a": { source: "./a" }, "mp-b": { source: "./b" } },
    plugins: { "a@mp-a": {}, "b@mp-b": {} },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (options) =>
        Promise.resolve(addedOutcome(options.rawSource === "./a" ? "mp-a" : "mp-b")),
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: settingsSequence([
        claudeSettings({
          enabledPlugins: { "a@mp-a": true },
          extraKnownMarketplaces: { "mp-a": { directory: "./a" } },
        }),
        claudeSettings({
          enabledPlugins: { "b@mp-b": true },
          extraKnownMarketplaces: { "mp-b": { directory: "./b" } },
        }),
      ]),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project", "project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp-a [project] (added)\n  ● a v1.0.0 (installed)\n\n" +
        "● mp-b [project] (added)\n  ● b v1.0.0 (installed)\n\n" +
        "Import: 4 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

// The repair builder's undeclared-source guard is REACHED here, but it is not
// discriminating on its own: any marketplace that reaches a later plan's repair
// without a declared source was already written into the config by the plan that
// skipped it, so `mergeEnsureAndRepairs` would drop it anyway. What this case
// does claim is the observable outcome -- both scope plans converge on one
// config declaring both recorded marketplaces and both recorded plugins.
test("skips a repair for a marketplace the later scope plan never declared", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "patch-undeclared-repair");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const expectedBytes = configBytes({
    marketplaces: { "mp-a": { source: "./a" }, "mp-b": { source: "./b" } },
    plugins: { "a@mp-a": {}, "b@mp-b": {} },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: settingsSequence([
        claudeSettings({
          enabledPlugins: { "a@mp-a": true },
          extraKnownMarketplaces: { "mp-a": { directory: "./a" } },
        }),
        claudeSettings({
          enabledPlugins: { "b@mp-b": true },
          extraKnownMarketplaces: { "mp-b": { directory: "./b" } },
        }),
      ]),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "mp-a",
              plugins: ["a"],
              scope: "project",
              source: pathSource("./a"),
            }),
            recordedMarketplace({
              name: "mp-b",
              plugins: ["b"],
              scope: "project",
              source: pathSource("./b"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project", "project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp-a [project] (skipped) {already added}\n  ⊘ a (skipped) {already installed}\n\n" +
        "● mp-b [project] (skipped) {already added}\n  ⊘ b (skipped) {already installed}\n\n" +
        "Import: 4 successes",
    },
  ]);
  verifyBoundary();
});

test("records a diagnostic and keeps the result when the batched config write fails", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "batch-write-fails");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  // A regular file where the extension root belongs, placed by the install
  // after the read pass released the lock: taking the scope lock again has to
  // create that directory first, so the post-pass fails before any write.
  const replaceRootWithFile = async (): Promise<InstallOutcome> => {
    await rm(project.extensionRoot, { recursive: true, force: true });
    await writeFile(project.extensionRoot, "not a directory", "utf8");
    return installedOutcome();
  };

  const writeFailureMessage =
    "Failed to write project scope claude-plugins.json batched post-pass: " +
    "EEXIST: file already exists, mkdir 'pi-claude-marketplace'";
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "project")],
    changedResources: true,
    diagnostics: [
      {
        code: "settings-write-error",
        message: writeFailureMessage,
        scope: "project",
        severity: "warning",
      },
    ],
    installedPlugins: [installed("plugin", "mp", "project")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: replaceRootWithFile,
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
    {
      message: `1 import diagnostic surfaced.\n\n${writeFailureMessage}`,
      severity: "warning",
    },
  ]);
  assert.strictEqual(JSON.stringify(importResult).includes(project.scopeRoot), false);
  assert.strictEqual(JSON.stringify(notifications).includes(project.scopeRoot), false);
  verifyBoundary();
});

test("redacts a spaced state-lock path when the batched config post-pass loses its lock race", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "batch write lock private user");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  let releaseLock: (() => Promise<void>) | undefined;
  t.after(async () => {
    await releaseLock?.();
  });
  const installWhileTakingLock = async (): Promise<InstallOutcome> => {
    await mkdir(project.extensionRoot, { recursive: true });
    releaseLock = await lockfile.lock(project.extensionRoot, {
      lockfilePath: project.stateLockFile,
      realpath: false,
    });
    return installedOutcome();
  };

  const lockMessage =
    "Another pi-claude-marketplace operation is in progress for project scope " +
    "(.state-lock). Retry after it completes.";
  const writeFailureMessage =
    "Failed to write project scope claude-plugins.json batched post-pass: " + lockMessage;
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("mp", "project")],
    changedResources: true,
    diagnostics: [
      {
        code: "settings-write-error",
        message: writeFailureMessage,
        scope: "project",
        severity: "warning",
      },
    ],
    installedPlugins: [installed("plugin", "mp", "project")],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: installWhileTakingLock,
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (added)\n  ● plugin v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
    {
      message: `1 import diagnostic surfaced.\n\n${writeFailureMessage}`,
      severity: "warning",
    },
  ]);
  assert.strictEqual(JSON.stringify(importResult).includes("private user"), false);
  assert.strictEqual(JSON.stringify(notifications).includes("private user"), false);
  verifyBoundary();
});

for (const mode of ["json", "rpc"] as const) {
  test(`redacts a spaced state-lock path from every ${mode} post-pass payload`, async (t) => {
    // arrange
    const { cwd, project } = await createHermeticScopes(t, `batch write lock private user ${mode}`);
    const capture = createJsonCapture();
    const ctx = mock<ImportClaudeSettingsOptions["ctx"]>({
      exactParams: true,
      name: "context",
    });
    when(() => ctx.mode)
      .thenReturn(mode)
      .times(2);
    let releaseLock: (() => Promise<void>) | undefined;
    t.after(async () => {
      await releaseLock?.();
    });
    const installWhileTakingLock = async (): Promise<InstallOutcome> => {
      await mkdir(project.extensionRoot, { recursive: true });
      releaseLock = await lockfile.lock(project.extensionRoot, {
        lockfilePath: project.stateLockFile,
        realpath: false,
      });
      return installedOutcome();
    };

    const lockMessage =
      "Another pi-claude-marketplace operation is in progress for project scope " +
      "(.state-lock). Retry after it completes.";
    const writeFailureMessage =
      "Failed to write project scope claude-plugins.json batched post-pass: " + lockMessage;
    const run = { ...runWithNothingLoaded(), entrySink: capture.entrySink };

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run,
      cwd,
      deps: collaborators({
        addMarketplace: () => Promise.resolve(addedOutcome("mp")),
        installPlugin: installWhileTakingLock,
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "plugin@mp": true },
              extraKnownMarketplaces: { mp: { directory: "./mp" } },
            }),
          ),
        loadState: () => Promise.resolve(recordedState([])),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["project"],
    });

    // assert
    assert.deepStrictEqual(importResult.diagnostics, [
      {
        code: "settings-write-error",
        message: writeFailureMessage,
        scope: "project",
        severity: "warning",
      },
    ]);
    assert.strictEqual(capture.entries.length, 2);
    assert.deepStrictEqual(capture.entries.at(-1), {
      customType: "claude-plugin",
      payload: {
        schemaVersion: 1,
        origin: { kind: "command", commandId: "plugin", invocationId: "test-run" },
        kind: "diagnostic",
        severity: "warning",
        needsReload: false,
        header: "1 import diagnostic surfaced.",
        lines: [writeFailureMessage],
      },
    });
    assert.strictEqual(JSON.stringify(importResult).includes("private user"), false);
    assert.strictEqual(JSON.stringify(capture.entries).includes("private user"), false);
    capture.assertValid();
    verify(ctx);
  });
}

/** Write `bytes` at `filePath`, creating the parent directory first. */
async function writeUnder(filePath: string, bytes: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, "utf8");
}

/**
 * The Claude settings document that names `enabledPlugins` under the one
 * path-sourced fixture marketplace at `marketplaceRoot`.
 */
function settingsNaming(marketplaceRoot: string, enabledPlugins: Record<string, boolean>): string {
  return JSON.stringify({
    enabledPlugins,
    extraKnownMarketplaces: { "fixture-mp": { directory: marketplaceRoot } },
  });
}

async function seedHookRoute(
  hooksRouting: HooksRouting,
  cwd: string,
  marketplace: string,
  plugin: string,
  command: string,
): Promise<void> {
  const pluginRoot = path.join(cwd, `${marketplace}-${plugin}`);
  const hooksJsonPath = path.join(pluginRoot, "hooks", "hooks.json");
  await writeUnder(
    hooksJsonPath,
    JSON.stringify({
      PreToolUse: [{ matcher: "", hooks: [{ type: "command", command }] }],
    }),
  );
  await hooksRouting.readAndCachePluginHooks({
    cwd,
    hooksJsonPath,
    logPrefix: "import owner route fixture",
    marketplace,
    plugin,
    prefix: plugin,
    installedAt: "2026-01-01T00:00:00.000Z",
    resolvedSource: asAbsolutePluginRoot(pluginRoot),
    scope: "project",
    options: resolveOptions(undefined),
  });
  hooksRouting.rebuildRoutingTables();
}

function preToolUseRoutes(runtime: HooksRuntime): readonly {
  readonly command: string;
  readonly marketplace: string;
  readonly plugin: string;
  readonly scope: Scope;
}[] {
  return runtime.getRoutingBucket("PreToolUse").map((entry) => {
    const command = entry.handlerDecl.command;
    if (command === undefined) {
      throw new Error("the PreToolUse fixture must declare a command handler");
    }

    return {
      command,
      marketplace: entry.marketplace,
      plugin: entry.pluginId,
      scope: entry.scope,
    };
  });
}

test("resolves every collaborator from production when the caller supplies no dependency bundle", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "no-deps");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const ownerRuntime = createHooksRuntime();
  // D-LOC-01: the session hydrate found the project trusted.
  ownerRuntime.recordProjectTrust(cwd, true);
  const peerRuntime = createHooksRuntime();
  peerRuntime.recordProjectTrust(cwd, true);
  const hooksRouting = createHooksRouting(ownerRuntime, { readHooksJson });
  const peerHooksRouting = createHooksRouting(peerRuntime, { readHooksJson });
  await seedHookRoute(hooksRouting, cwd, "unrelated-mp", "unrelated", "echo unrelated");
  await seedHookRoute(peerHooksRouting, cwd, "peer-mp", "peer", "echo peer");
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [{ name: "sample", source: "./plugins/sample", version: "1.0.0" }],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", "hooks", "hooks.json"),
    JSON.stringify({
      PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "echo imported" }] }],
    }),
  );
  await writeUnder(
    path.join(cwd, ".claude", "settings.json"),
    JSON.stringify({
      enabledPlugins: { "sample@fixture-mp": true },
      extraKnownMarketplaces: { "fixture-mp": { directory: marketplaceRoot } },
    }),
  );
  const expectedFirstResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("fixture-mp", "project")],
    installedPlugins: [
      {
        ...installed("sample", "fixture-mp", "project", { agents: false, mcp: false }, false),
        version: "1.0.0",
      },
    ],
  };
  // The second run reads the state the first run committed, so a default state
  // loader that answered with an empty snapshot would add and install again
  // instead of reporting the two skips below.
  const expectedSecondResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    skippedExistingMarketplaces: [skipped("fixture-mp", "project")],
    skippedExistingPlugins: [skippedPlugin("sample", "fixture-mp", "project")],
  };
  const expectedBytes = configBytes({
    marketplaces: { "fixture-mp": { source: marketplaceRoot } },
    plugins: { "sample@fixture-mp": {} },
  });
  const importOptions = {
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    gitOps: createOfflineGitOps(),
    hooksRouting,
    selectedScopes: ["project"] as const,
  };

  // act
  const firstResult = await importClaudeSettings(importOptions);
  const secondResult = await importClaudeSettings(importOptions);

  // assert
  assert.deepStrictEqual(firstResult, expectedFirstResult);
  assert.deepStrictEqual(secondResult, expectedSecondResult);
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  assert.deepStrictEqual(preToolUseRoutes(ownerRuntime), [
    {
      command: "echo imported",
      marketplace: "fixture-mp",
      plugin: "sample",
      scope: "project",
    },
    {
      command: "echo unrelated",
      marketplace: "unrelated-mp",
      plugin: "unrelated",
      scope: "project",
    },
  ]);
  assert.deepStrictEqual(preToolUseRoutes(peerRuntime), [
    { command: "echo peer", marketplace: "peer-mp", plugin: "peer", scope: "project" },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● fixture-mp [project] (added)\n  ● sample v1.0.0 (installed)\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
    {
      message:
        "● fixture-mp [project] (skipped) {already added}\n  ⊘ sample (skipped) {already installed}\n\n" +
        "Import: 2 successes",
    },
  ]);
  verifyBoundary();
});

test("import reports the names changed by a dependency promotion", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "promotion-names");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const mp = recordedMarketplace({ name: "mp", scope: "project", source: pathSource("./mp") });
  mp.plugins["dep"] = { ...recordedPlugin("dep"), provenance: "dependency", enabled: false };

  // act
  const result = await importClaudeSettings({
    ctx,
    cwd,
    run: runWithNothingLoaded(),
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("dep")),
      loadState: () => Promise.resolve(recordedState([mp])),
      installPlugin: () =>
        Promise.resolve({
          status: "installed",
          version: "1.0.0",
          declaresAgents: false,
          declaresMcp: false,
          declaresWorkflows: false,
          resourcesChanged: true,
          promoted: true,
          componentNames: { from: "dep", to: "tools" },
        }),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(result.installedPlugins, [
    {
      ...installed("dep", "mp", "project"),
      promoted: true,
      reenabled: true,
      componentNames: { from: "dep", to: "tools" },
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (skipped) {already added}\n" +
        "  ● dep v1.0.0 (installed) {already installed, dependency promoted}\n" +
        "    component names: dep: → tools:\n\nImport: 2 successes\n\n/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("D-04-07: promotes a recorded dependency the imported settings name instead of skipping it", async (t) => {
  // arrange
  // The first import names `sample` alone, and the cascade records
  // `dep` as its dependency. The second import names both, which is the user
  // asking for `dep` by name -- so it reaches the install rather than the
  // already-installed skip, and the install's promotion arm flips its record.
  const { cwd, project } = await createHermeticScopes(t, "promotes-dependency");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  const dependency = { name: "dep", version: "*" };
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [
        {
          name: "sample",
          source: "./plugins/sample",
          version: "1.0.0",
          dependencies: [dependency],
        },
        { name: "dep", source: "./plugins/dep", version: "1.0.0" },
      ],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0", dependencies: [dependency] }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "dep", version: "1.0.0" }),
  );
  const settingsPath = path.join(cwd, ".claude", "settings.json");
  const expectedSecondResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    installedPlugins: [
      {
        ...installed("dep", "fixture-mp", "project", { agents: false, mcp: false }, false),
        promoted: true,
        version: "1.0.0",
      },
    ],
    skippedExistingMarketplaces: [skipped("fixture-mp", "project")],
    skippedExistingPlugins: [skippedPlugin("sample", "fixture-mp", "project")],
  };
  const expectedBytes = configBytes({
    marketplaces: { "fixture-mp": { source: marketplaceRoot } },
    plugins: { "sample@fixture-mp": {}, "dep@fixture-mp": {} },
  });
  const importOptions = {
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"] as const,
  };
  await writeUnder(settingsPath, settingsNaming(marketplaceRoot, { "sample@fixture-mp": true }));
  await importClaudeSettings(importOptions);
  const recordedAfterFirst = await loadState(project.extensionRoot);
  assert.strictEqual(
    recordedAfterFirst.marketplaces["fixture-mp"]?.plugins["dep"]?.provenance,
    "dependency",
    "the first import's cascade recorded the dependency as such",
  );

  // act
  await writeUnder(
    settingsPath,
    settingsNaming(marketplaceRoot, { "sample@fixture-mp": true, "dep@fixture-mp": true }),
  );
  const secondResult = await importClaudeSettings(importOptions);

  // assert
  assert.deepStrictEqual(secondResult, expectedSecondResult);
  assert.strictEqual(
    (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]?.plugins["dep"]?.provenance,
    "explicit",
  );
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  // The promoted row carries the standalone promotion row's brace. It moved
  // nothing on disk, so it carries no reload hint where a fresh install's row
  // always does.
  assert.deepStrictEqual(notifications[1], {
    message:
      "● fixture-mp [project] (skipped) {already added}\n" +
      "  ● dep v1.0.0 (installed) {already installed, dependency promoted}\n" +
      "  ⊘ sample (skipped) {already installed}\n\n" +
      "Import: 3 successes",
  });
  verifyBoundary();
});

test("D-04-07: promotes a partially installed dependency the imported settings name with the record's own consent", async (t) => {
  // arrange
  // The first import adds the marketplace through `base`; a standalone
  // `--partial` install of `sample` then records `dep`, whose theme beside an
  // empty `skills` folder makes it partially available, as a partially
  // installed dependency. The second import names all three. Import carries
  // no `--partial` of its own, so the promotion consents on the record's
  // recorded availability and the name in the settings.
  const { cwd, project } = await createHermeticScopes(t, "promotes-partial-dependency");
  // Two imports and one standalone install, one emission each.
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(3);
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  const dependency = { name: "dep", version: "*" };
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [
        { name: "base", source: "./plugins/base", version: "1.0.0" },
        {
          name: "sample",
          source: "./plugins/sample",
          version: "1.0.0",
          dependencies: [dependency],
        },
        { name: "dep", source: "./plugins/dep", version: "1.0.0" },
      ],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "base", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "base", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0", dependencies: [dependency] }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "dep", version: "1.0.0", experimental: { themes: "./themes" } }),
  );
  await mkdir(path.join(marketplaceRoot, "plugins", "dep", "skills"));
  const settingsPath = path.join(cwd, ".claude", "settings.json");
  const expectedSecondResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    installedPlugins: [
      {
        ...installed("dep", "fixture-mp", "project", { agents: false, mcp: false }, false),
        promoted: true,
        version: "1.0.0",
      },
    ],
    skippedExistingMarketplaces: [skipped("fixture-mp", "project")],
    skippedExistingPlugins: [
      skippedPlugin("base", "fixture-mp", "project"),
      skippedPlugin("sample", "fixture-mp", "project"),
    ],
  };
  const expectedBytes = configBytes({
    marketplaces: { "fixture-mp": { source: marketplaceRoot } },
    plugins: { "base@fixture-mp": {}, "sample@fixture-mp": {}, "dep@fixture-mp": {} },
  });
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const importOptions = {
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting,
    selectedScopes: ["project"] as const,
  };
  await writeUnder(settingsPath, settingsNaming(marketplaceRoot, { "base@fixture-mp": true }));
  await importClaudeSettings(importOptions);
  const installPlugin = createInstallOperation(hooksRouting, completionCacheFor(hooksRouting));
  await installPlugin({
    ctx,
    run: runWithNothingLoaded(),
    scope: "project",
    cwd,
    marketplace: "fixture-mp",
    plugin: "sample",
    partial: true,
  });
  const dependencyBefore = (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]
    ?.plugins["dep"];
  assert.strictEqual(dependencyBefore?.provenance, "dependency");
  assert.strictEqual(
    dependencyBefore.compatibility.installable,
    false,
    "the cascade recorded the dependency as partially installed",
  );

  // act
  await writeUnder(
    settingsPath,
    settingsNaming(marketplaceRoot, {
      "base@fixture-mp": true,
      "sample@fixture-mp": true,
      "dep@fixture-mp": true,
    }),
  );
  const secondResult = await importClaudeSettings(importOptions);

  // assert
  // The same one-field flip the fully-supported record gets.
  assert.deepStrictEqual(secondResult, expectedSecondResult);
  assert.deepStrictEqual(
    (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]?.plugins["dep"],
    { ...dependencyBefore, provenance: "explicit" },
  );
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  assert.deepStrictEqual(notifications[2], {
    message:
      "● fixture-mp [project] (skipped) {already added}\n" +
      "  ● dep v1.0.0 (installed) {already installed, dependency promoted}\n" +
      "  ⊘ base (skipped) {already installed}\n" +
      "  ⊘ sample (skipped) {already installed}\n\n" +
      "Import: 4 successes",
  });
  verifyBoundary();
});

/**
 * Seeds a record as the disable verb leaves it. IMP-05's production-enable case
 * uses it for a direct install; the D-04-07 cases below use it for a
 * dependency.
 *
 * D-04-07 / EDEP-02: these two promotion fixtures need `dep` disabled while
 * `sample` -- the plugin that declares it -- stays enabled, but the disable
 * verb now refuses exactly that (EDEP-02: an installed and ENABLED plugin in
 * the same scope still declares the target). That refusal is not what these
 * tests exercise, so the precondition is seeded directly: the state record
 * the disable verb would have produced (`toDisabledRecord`) and its skill
 * taken off disk, the same two effects the disable cascade's unstage leaves
 * behind. Neither test needs a companion probe or a `notify()` emission for
 * this step, so the boundary below sizes the two imports alone.
 */
async function seedDisabledRecord(
  project: ScopedLocations,
  opts: { readonly plugin: string; readonly marketplace: string; readonly skillDir: string },
): Promise<void> {
  const state = await loadState(project.extensionRoot);
  const marketplace = state.marketplaces[opts.marketplace];
  const record = marketplace?.plugins[opts.plugin];
  assert.ok(marketplace !== undefined && record !== undefined);
  marketplace.plugins[opts.plugin] = toDisabledRecord(record, new Date().toISOString());
  await saveState(project.extensionRoot, state);
  await rm(opts.skillDir, { recursive: true, force: true });
}

test("D-04-07: promotes a disabled dependency the imported settings name and declares it enabled", async (t) => {
  // arrange
  // The first import's cascade records `dep`. `seedDisabledRecord`
  // then takes it off disk, and the base config file is seeded directly with
  // `{ enabled: false }` for it -- the entry the disable verb would have
  // written. The second import names `dep`, which is the user asking for it
  // by name: the promotion re-materializes the record, and the post-pass
  // writes the enable path's own `{ enabled: true }` over the seeded entry. A
  // bare key merged over that entry would leave `enabled: false` in the file
  // and hand the reload the row asks for a disable to plan.
  const { cwd, project } = await createHermeticScopes(t, "promotes-disabled-dependency");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  const dependency = { name: "dep", version: "*" };
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [
        {
          name: "sample",
          source: "./plugins/sample",
          version: "1.0.0",
          dependencies: [dependency],
        },
        { name: "dep", source: "./plugins/dep", version: "1.0.0" },
      ],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0", dependencies: [dependency] }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "dep", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", "skills", "tool", "SKILL.md"),
    "---\nname: tool\n---\n\nBody.\n",
  );
  const settingsPath = path.join(cwd, ".claude", "settings.json");
  const expectedSecondResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    changedResources: true,
    installedPlugins: [
      {
        ...installed("dep", "fixture-mp", "project"),
        promoted: true,
        version: "1.0.0",
        reenabled: true,
      },
    ],
    skippedExistingMarketplaces: [skipped("fixture-mp", "project")],
    skippedExistingPlugins: [skippedPlugin("sample", "fixture-mp", "project")],
  };
  const expectedBytes = configBytes({
    marketplaces: { "fixture-mp": { source: marketplaceRoot } },
    plugins: { "sample@fixture-mp": {}, "dep@fixture-mp": { enabled: true } },
  });
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const importOptions = {
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting,
    selectedScopes: ["project"] as const,
  };
  const skillDir = path.join(project.skillsTargetDir, "dep-tool");
  await writeUnder(settingsPath, settingsNaming(marketplaceRoot, { "sample@fixture-mp": true }));
  await importClaudeSettings(importOptions);
  await seedDisabledRecord(project, {
    plugin: "dep",
    marketplace: "fixture-mp",
    skillDir,
  });
  await writeUnder(
    project.baseConfigJsonPath,
    configBytes({
      marketplaces: { "fixture-mp": { source: marketplaceRoot } },
      plugins: { "sample@fixture-mp": {}, "dep@fixture-mp": { enabled: false } },
    }),
  );
  const dependencyBefore = (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]
    ?.plugins["dep"];
  assert.strictEqual(dependencyBefore?.provenance, "dependency");
  assert.strictEqual(dependencyBefore.enabled, false, "the seeded record is disabled");
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { "fixture-mp": { source: marketplaceRoot } },
      plugins: { "sample@fixture-mp": {}, "dep@fixture-mp": { enabled: false } },
    }),
    "and declared the disable in the base config",
  );
  await assert.rejects(stat(skillDir), { code: "ENOENT" }, "and took its skill off disk");

  // act
  await writeUnder(
    settingsPath,
    settingsNaming(marketplaceRoot, { "sample@fixture-mp": true, "dep@fixture-mp": true }),
  );
  const secondResult = await importClaudeSettings(importOptions);

  // assert
  // The record is the one the cascade wrote, enabled again and
  // promoted, with its update time moved; the skill is back on disk; the
  // declaration is the enable path's own, overwriting the seeded
  // `{ enabled: false }` entry; and the reload the row asks for finds
  // nothing to plan.
  assert.deepStrictEqual(secondResult, expectedSecondResult);
  const stateAfter = await loadState(project.extensionRoot);
  const promoted = stateAfter.marketplaces["fixture-mp"]?.plugins["dep"];
  assert.ok(promoted !== undefined);
  assert.ok(promoted.updatedAt > dependencyBefore.updatedAt, "the update time moved");
  assert.deepStrictEqual(promoted, {
    ...dependencyBefore,
    enabled: true,
    provenance: "explicit",
    updatedAt: promoted.updatedAt,
  });
  await stat(skillDir);
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  assert.deepStrictEqual(
    planReconcile((await loadMergedScopeConfig(project)).merged, stateAfter, "project"),
    emptyReconcilePlan("project"),
  );
  assert.deepStrictEqual(notifications[1], {
    message:
      "● fixture-mp [project] (skipped) {already added}\n" +
      "  ● dep v1.0.0 (installed) {already installed, dependency promoted}\n" +
      "  ⊘ sample (skipped) {already installed}\n\n" +
      "Import: 3 successes\n\n" +
      "/reload to pick up changes",
  });
  verifyBoundary();
});

test("D-04-07: declares a promoted dependency enabled in the local config when the disable verb declared it there", async (t) => {
  // arrange
  // The first import's cascade records `dep`. `seedDisabledRecord`
  // then takes it off disk, and the local config file is seeded directly with
  // `{ enabled: false }` for it -- the state a `disable --local` declares in the
  // local config, whose entry shadows the base entry wholesale (CFG-02). The
  // second import names `dep`: the promotion re-materializes the record, and
  // the post-pass writes the enable path's `{ enabled: true }` to the file
  // that declares the key (D-103-16), leaving the base config the bare key. A
  // stamp in the base config alone would leave the merged view disabled and
  // hand the reload the row asks for a disable to plan.
  const { cwd, project } = await createHermeticScopes(t, "promotes-disabled-dependency-local");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  const dependency = { name: "dep", version: "*" };
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [
        {
          name: "sample",
          source: "./plugins/sample",
          version: "1.0.0",
          dependencies: [dependency],
        },
        { name: "dep", source: "./plugins/dep", version: "1.0.0" },
      ],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0", dependencies: [dependency] }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "dep", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", "skills", "tool", "SKILL.md"),
    "---\nname: tool\n---\n\nBody.\n",
  );
  const settingsPath = path.join(cwd, ".claude", "settings.json");
  const expectedSecondResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    changedResources: true,
    installedPlugins: [
      {
        ...installed("dep", "fixture-mp", "project"),
        promoted: true,
        reenabled: true,
        version: "1.0.0",
      },
    ],
    skippedExistingMarketplaces: [skipped("fixture-mp", "project")],
    skippedExistingPlugins: [skippedPlugin("sample", "fixture-mp", "project")],
  };
  const expectedBaseBytes = configBytes({
    marketplaces: { "fixture-mp": { source: marketplaceRoot } },
    plugins: { "sample@fixture-mp": {}, "dep@fixture-mp": {} },
  });
  const expectedLocalBytes = configBytes({
    marketplaces: {},
    plugins: { "dep@fixture-mp": { enabled: true } },
  });
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });
  const importOptions = {
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting,
    selectedScopes: ["project"] as const,
  };
  const skillDir = path.join(project.skillsTargetDir, "dep-tool");
  await writeUnder(settingsPath, settingsNaming(marketplaceRoot, { "sample@fixture-mp": true }));
  await importClaudeSettings(importOptions);
  await seedDisabledRecord(project, {
    plugin: "dep",
    marketplace: "fixture-mp",
    skillDir,
  });
  await writeUnder(
    project.localConfigJsonPath,
    configBytes({ marketplaces: {}, plugins: { "dep@fixture-mp": { enabled: false } } }),
  );
  const dependencyBefore = (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]
    ?.plugins["dep"];
  assert.strictEqual(dependencyBefore?.provenance, "dependency");
  assert.strictEqual(dependencyBefore.enabled, false, "the seeded record is disabled");
  assert.strictEqual(
    await readFile(project.localConfigJsonPath, "utf8"),
    configBytes({ marketplaces: {}, plugins: { "dep@fixture-mp": { enabled: false } } }),
    "and declared the disable in the local config",
  );
  await assert.rejects(stat(skillDir), { code: "ENOENT" }, "and took its skill off disk");

  // act
  await writeUnder(
    settingsPath,
    settingsNaming(marketplaceRoot, { "sample@fixture-mp": true, "dep@fixture-mp": true }),
  );
  const secondResult = await importClaudeSettings(importOptions);

  // assert
  // The record is enabled again and promoted; the skill is back on
  // disk; the local config carries the enable path's own declaration and the base
  // config the bare key; the merged view reads the local entry; and the reload the
  // row asks for finds nothing to plan.
  assert.deepStrictEqual(secondResult, expectedSecondResult);
  const stateAfter = await loadState(project.extensionRoot);
  const promoted = stateAfter.marketplaces["fixture-mp"]?.plugins["dep"];
  assert.ok(promoted !== undefined);
  assert.deepStrictEqual(promoted, {
    ...dependencyBefore,
    enabled: true,
    provenance: "explicit",
    updatedAt: promoted.updatedAt,
  });
  await stat(skillDir);
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBaseBytes);
  assert.strictEqual(await readFile(project.localConfigJsonPath, "utf8"), expectedLocalBytes);
  const { merged } = await loadMergedScopeConfig(project);
  assert.deepStrictEqual(merged.plugins["dep@fixture-mp"], {
    entry: { enabled: true },
    source: "local",
  });
  assert.deepStrictEqual(
    planReconcile(merged, stateAfter, "project"),
    emptyReconcilePlan("project"),
  );
  assert.deepStrictEqual(notifications[1], {
    message:
      "● fixture-mp [project] (skipped) {already added}\n" +
      "  ● dep v1.0.0 (installed) {already installed, dependency promoted}\n" +
      "  ⊘ sample (skipped) {already installed}\n\n" +
      "Import: 3 successes\n\n" +
      "/reload to pick up changes",
  });
  verifyBoundary();
});

test("D-04-07: keeps the enabled declaration in the base config when the local config declares only other keys", async (t) => {
  // arrange
  // A disabled dependency record, its `{ enabled: false }` in the base
  // config, and a local config that declares a different key. The file that
  // declares the promoted key takes the stamp (D-103-16); a local config that
  // merely exists does not.
  const { cwd, project } = await createHermeticScopes(t, "reenable-local-other-key");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  await createScopeRoots(project);
  await writeFile(
    project.baseConfigJsonPath,
    configBytes({
      marketplaces: { mp: { source: "./mp" } },
      plugins: { "plugin@mp": { enabled: false } },
    }),
    "utf8",
  );
  const localBytes = configBytes({ marketplaces: {}, plugins: { "other@mp": {} } });
  await writeFile(project.localConfigJsonPath, localBytes, "utf8");
  const expectedBaseBytes = configBytes({
    marketplaces: { mp: { source: "./mp" } },
    plugins: { "plugin@mp": { enabled: true } },
  });
  const recorded = recordedMarketplace({
    name: "mp",
    plugins: ["plugin"],
    scope: "project",
    source: pathSource("./mp"),
  });
  const disabledDependency: PluginRecord = {
    ...recordedPlugin("plugin"),
    enabled: false,
    provenance: "dependency",
  };

  // act
  await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () =>
        Promise.resolve(recordedState([{ ...recorded, plugins: { plugin: disabledDependency } }])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(
    {
      base: await readFile(project.baseConfigJsonPath, "utf8"),
      local: await readFile(project.localConfigJsonPath, "utf8"),
    },
    { base: expectedBaseBytes, local: localBytes },
  );
  verifyBoundary();
});

test("D-04-07: marks a dependency promoted at lock time by the same import's earlier cascade", async (t) => {
  // arrange
  // One import names `sample` and then `dep`. The scope's snapshot is
  // taken once before the loop, so when `sample`'s cascade records `dep`, the
  // `dep` entry still sees no record and reaches the install with nothing to
  // promote at its call site; the install finds the record under its lock and
  // promotes it there. The promotion is read off the install's outcome, so the
  // entry and its row still say so.
  const { cwd, project } = await createHermeticScopes(t, "promotes-same-import");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  const dependency = { name: "dep", version: "*" };
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [
        {
          name: "sample",
          source: "./plugins/sample",
          version: "1.0.0",
          dependencies: [dependency],
        },
        { name: "dep", source: "./plugins/dep", version: "1.0.0" },
      ],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0", dependencies: [dependency] }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "dep", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(cwd, ".claude", "settings.json"),
    JSON.stringify({
      enabledPlugins: { "sample@fixture-mp": true, "dep@fixture-mp": true },
      extraKnownMarketplaces: { "fixture-mp": { directory: marketplaceRoot } },
    }),
  );
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("fixture-mp", "project")],
    installedPlugins: [
      {
        ...installed("sample", "fixture-mp", "project", { agents: false, mcp: false }, false),
        version: "1.0.0",
      },
      {
        ...installed("dep", "fixture-mp", "project", { agents: false, mcp: false }, false),
        promoted: true,
        version: "1.0.0",
      },
    ],
  };
  const expectedBytes = configBytes({
    marketplaces: { "fixture-mp": { source: marketplaceRoot } },
    plugins: { "sample@fixture-mp": {}, "dep@fixture-mp": {} },
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"] as const,
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.strictEqual(
    (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]?.plugins["dep"]?.provenance,
    "explicit",
  );
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● fixture-mp [project] (added)\n" +
        "  ● sample v1.0.0 (installed)\n" +
        "  ● dep v1.0.0 (installed) {already installed, dependency promoted}\n\n" +
        "Import: 3 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("declares a marketplace whose only plugin failed to install", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "marketplace-only-patch");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const expectedBytes = configBytes({
    marketplaces: { mp: { source: "./mp" } },
    plugins: {},
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: () =>
        Promise.resolve(
          failedInstallOutcome(
            new PluginShapeError({ kind: "not-in-manifest", marketplace: "mp", plugin: "plugin" }),
            'Plugin "plugin" not found in marketplace "mp".',
          ),
        ),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  verifyBoundary();
});

test("declares a freshly installed plugin under a recorded marketplace that records no plugins", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "plugin-only-patch");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const expectedBytes = configBytes({
    marketplaces: { mp: { source: "./mp" } },
    plugins: { "fresh@mp": {} },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "fresh@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({ name: "mp", scope: "project", source: pathSource("./mp") }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), expectedBytes);
  verifyBoundary();
});

test("IMP-05: lets a later scope plan's official source mismatch supersede the header an earlier add recorded", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "status-supersede");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const cause =
    "Existing marketplace source ./x does not match Claude settings source anthropics/claude-plugins-official.";
  const expectedResult: ClaudeImportExecutionResult = {
    ...emptyImportResult(),
    addedMarketplaces: [added("claude-plugins-official", "project")],
    changedResources: true,
    installedPlugins: [installed("p", "claude-plugins-official", "project")],
    sourceMismatches: [mismatched("q", "claude-plugins-official", "project", cause)],
  };

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("claude-plugins-official")),
      installPlugin: () => Promise.resolve(installedOutcome()),
      loadSettings: settingsSequence([
        claudeSettings({ enabledPlugins: { "p@claude-plugins-official": true } }),
        claudeSettings({ enabledPlugins: { "q@claude-plugins-official": true } }),
      ]),
      loadState: stateSequence([
        recordedState([]),
        recordedState([
          recordedMarketplace({
            name: "claude-plugins-official",
            scope: "project",
            source: pathSource("./x"),
          }),
        ]),
      ]),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project", "project"],
  });

  // assert
  assert.deepStrictEqual(importResult, expectedResult);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ claude-plugins-official [project] (failed)\n" +
        "  ● p v1.0.0 (installed)\n" +
        "  ⊘ q (failed) {source mismatch}\n\n" +
        "Import: 2 failures, 1 success\n\n" +
        "/reload to pick up changes",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

/** Runs `act` while this process holds the scope's real state lock. */
async function whileLockHeld<T>(locations: ScopedLocations, act: () => Promise<T>): Promise<T> {
  await mkdir(locations.extensionRoot, { recursive: true });
  const release = await lockfile.lock(locations.extensionRoot, {
    lockfilePath: locations.stateLockFile,
    realpath: false,
  });
  try {
    return await act();
  } finally {
    await release();
  }
}

function lockHeldMessage(locations: ScopedLocations): string {
  return `Another pi-claude-marketplace operation is in progress for ${locations.scope} scope (${locations.stateLockFile}). Retry after it completes.`;
}

/** The settings naming `plugins` under the one path-sourced marketplace `mp`. */
function settingsForMp(...plugins: readonly string[]): ClaudeSettings {
  return claudeSettings({
    enabledPlugins: Object.fromEntries(plugins.map((plugin) => [`${plugin}@mp`, true])),
    extraKnownMarketplaces: { mp: { directory: "./mp" } },
  });
}

/** CR-01: the settings naming `plugins` under the recorded marketplace `recorded-mp` itself. */
function settingsForRecordedMp(...plugins: readonly string[]): ClaudeSettings {
  return claudeSettings({
    enabledPlugins: Object.fromEntries(plugins.map((plugin) => [`${plugin}@recorded-mp`, true])),
    extraKnownMarketplaces: { "recorded-mp": { directory: "./mp" } },
  });
}

/** A recorded `mp` whose `disabled` plugins carry the disable verb's record. */
function stateWithDisabled(...disabled: readonly string[]): ImportState {
  const marketplace = recordedMarketplace({
    name: "mp",
    scope: "project",
    source: pathSource("./mp"),
  });
  for (const plugin of disabled) {
    marketplace.plugins[plugin] = toDisabledRecord(
      recordedPlugin(plugin),
      "2026-01-02T00:00:00.000Z",
    );
  }

  return recordedState([marketplace]);
}

test("IMP-07: fails every settings marketplace as lock held and runs nothing while another process holds the scope lock", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "lock-held");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const message = lockHeldMessage(project);

  // act
  const importResult = await whileLockHeld(project, async () =>
    importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({ loadSettings: () => Promise.resolve(settingsForMp("plugin")) }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["project"],
    }),
  );

  // assert
  const [failure] = importResult.marketplaceFailures;
  assert.ok(failure?.causeChain instanceof Error);
  assert.strictEqual(failure.causeChain.message, "Lock file is already being held");
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    marketplaceFailures: [
      {
        kind: "marketplace-failure",
        scope: "project",
        marketplace: "mp",
        reason: "lock-held",
        cause: message,
        causeChain: failure.causeChain,
      },
    ],
    warnings: [warned("plugin", "mp", "project", "marketplace-failed", message)],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ mp [project] (failed)\n" +
        "  ⊘ mp (failed) {lock held}\n" +
        `    cause: ${message} -> Lock file is already being held\n\n` +
        "Import: 2 failures",
      severity: "error",
    },
  ]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  await assert.rejects(stat(project.stateJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

test("IMP-07 / D-09: a lock another process takes after the read pass fails the add and the install as lock held", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "lock-race");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const lockError = new StateLockHeldError("project", "/held/.state-lock", {
    cause: new Error("Lock file is already being held"),
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () =>
        Promise.resolve({
          status: "failed",
          reason: "lock held",
          error: lockError,
          cause: lockError.message,
        }),
      installPlugin: () => Promise.resolve(failedInstallOutcome(lockError, lockError.message)),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true, "kept@recorded": true },
            extraKnownMarketplaces: {
              mp: { directory: "./mp" },
              recorded: { directory: "./recorded" },
            },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "recorded",
              scope: "project",
              source: pathSource("./recorded"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    marketplaceFailures: [
      {
        kind: "marketplace-failure",
        scope: "project",
        marketplace: "mp",
        reason: "lock-held",
        cause: lockError.message,
        causeChain: lockError.cause,
      },
    ],
    skippedExistingMarketplaces: [skipped("recorded", "project")],
    unexpectedPluginFailures: [
      {
        kind: "plugin-failure",
        scope: "project",
        plugin: "kept",
        marketplace: "recorded",
        ref: "kept@recorded",
        reason: "lock-held",
        cause: lockError.message,
        causeChain: lockError.cause,
      },
    ],
    warnings: [warned("plugin", "mp", "project", "marketplace-failed", lockError.message)],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "Some operations have failed.\n\n" +
        "⊘ mp [project] (failed)\n" +
        "  ⊘ mp (failed) {lock held}\n" +
        `    cause: ${lockError.message} -> Lock file is already being held\n\n` +
        "● recorded [project] (skipped) {already added}\n" +
        "  ⊘ kept (failed) {lock held}\n" +
        `    cause: ${lockError.message} -> Lock file is already being held\n\n` +
        "Import: 3 failures, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

test("IMP-05: enables a plugin the scope records disabled and declares it enabled", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "enable-disabled");
  const observations: ScopeObservation[] = [];
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const adapterNotice = {
    kind: "comments-dropped",
    scope: "project",
    file: "mcp-adapter.json",
  } as const;
  const enableCalls: string[] = [];

  // act
  const importResult = await importClaudeSettings({
    onScope: (event) => {
      observations.push(event);
    },
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("alpha", "beta")),
      loadState: () => Promise.resolve(stateWithDisabled("alpha", "beta")),
      setPluginEnabled: (options) => {
        enableCalls.push(
          `${options.scope ?? "?"} ${options.plugin}@${options.marketplace} ${String(options.enable)}`,
        );
        return Promise.resolve(
          options.plugin === "alpha"
            ? {
                status: "enabled",
                name: "alpha",
                version: "1.0.0",
                componentNames: { from: "alpha", to: "tools" },
                stagedAgents: true,
                stagedMcpServers: { kind: "mcp", runEvery: "adapter" },
                stagedWorkflows: true,
                mcpConfigNotices: [adapterNotice],
              }
            : { status: "enabled", name: "beta" },
        );
      },
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(observations.at(-1), {
    stage: "finished",
    scope: "project",
    needsReload: true,
    declarations: "repaired",
    outcomes: [
      { kind: "marketplace", name: "mp", status: "skipped", reason: "already-present" },
      { kind: "plugin", name: "alpha@mp", status: "enabled" },
      { kind: "plugin", name: "beta@mp", status: "enabled" },
    ],
    notices: ["comments-dropped"],
  });
  assert.deepStrictEqual(enableCalls, ["project alpha@mp true", "project beta@mp true"]);
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    changedResources: true,
    installedPlugins: [
      {
        ...installed("alpha", "mp", "project", { agents: true, mcp: true, workflows: true }),
        version: "1.0.0",
        componentNames: { from: "alpha", to: "tools" },
        reenabled: true,
        enableSignals: {},
      },
      {
        ...installed("beta", "mp", "project", undefined, true, null),
        reenabled: true,
        enableSignals: {},
      },
    ],
    skippedExistingMarketplaces: [skipped("mp", "project")],
  });
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { mp: { source: "./mp" } },
      plugins: { "alpha@mp": { enabled: true }, "beta@mp": { enabled: true } },
    }),
  );
  assert.deepStrictEqual(notifications[0], {
    message:
      "● mp [project] (skipped) {already added}\n" +
      "  ● alpha v1.0.0 (installed) {requires pi-subagents, requires pi-mcp-adapter, requires pi-dynamic-workflows}\n" +
      "    component names: alpha: → tools:\n" +
      "  ● beta (installed)\n\n" +
      "Import: 3 successes\n\n" +
      "/reload to pick up changes",
  });
  verifyBoundary();
});

test("IMP-05: an enable that fails or finds the plugin enabled is reported, not retried", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "enable-fails");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const lockError = new StateLockHeldError("project", "/held/.state-lock");
  const shapeError = new PluginShapeError({
    kind: "not-in-manifest",
    plugin: "gone",
    marketplace: "mp",
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("locked", "gone", "raced")),
      loadState: () => Promise.resolve(stateWithDisabled("locked", "gone", "raced")),
      setPluginEnabled: (options) => {
        switch (options.plugin) {
          case "locked":
            return Promise.resolve({
              status: "failed",
              reason: "lock held",
              error: lockError,
              cause: lockError.message,
              mcpConfigNotices: [
                { kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" },
              ],
            });
          case "gone":
            return Promise.resolve({
              status: "failed",
              reason: "not in manifest",
              error: shapeError,
              cause: "gone is not in the manifest",
            });
          default:
            return Promise.resolve({ status: "skipped", reason: "already enabled", name: "raced" });
        }
      },
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    skippedExistingMarketplaces: [skipped("mp", "project")],
    skippedExistingPlugins: [skippedPlugin("raced", "mp", "project")],
    unexpectedPluginFailures: [
      {
        kind: "plugin-failure",
        scope: "project",
        plugin: "locked",
        marketplace: "mp",
        ref: "locked@mp",
        reason: "lock-held",
        cause: lockError.message,
      },
    ],
    warnings: [
      warned(
        "gone",
        "mp",
        "project",
        "unavailable",
        'Plugin "gone" not found in marketplace "mp".',
      ),
    ],
  });
  assert.deepStrictEqual(notifications[0], {
    message:
      "A plugin operation has failed.\n\n" +
      "● mp [project] (skipped) {already added}\n" +
      "  ⊘ raced (skipped) {already installed}\n" +
      "  ⊘ locked (failed) {lock held}\n" +
      `    cause: ${lockError.message}\n` +
      "  ⊘ gone (unavailable) {not in manifest}\n\n" +
      "Import: 1 failure, 1 warning, 2 successes",
    severity: "error",
  });
  verifyBoundary();
});

test("D-PL6-03: an enable whose rollback could not finish lists the rollback phases", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "enable-rollback-partial");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const failure = new Error("failed to stage the MCP servers of demo");
  const undoFailure = new Error("could not remove skill demo-skill");

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("demo")),
      loadState: () => Promise.resolve(stateWithDisabled("demo")),
      setPluginEnabled: () =>
        Promise.resolve({
          status: "failed",
          reason: "rollback partial",
          error: failure,
          cause: failure.message,
          rollbackPartials: [
            { phase: "skills", msg: undoFailure.message, cause: undoFailure },
            { phase: "commands", msg: "could not remove prompt demo-run" },
          ],
        }),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    skippedExistingMarketplaces: [skipped("mp", "project")],
    unexpectedPluginFailures: [
      {
        ...failedUnexpectedly("demo", "mp", "project", failure.message),
        runtimeReason: "rollback partial",
        rollbackPartial: [
          { phase: "skills", cause: new Error(undoFailure.message) },
          { phase: "commands" },
        ],
      },
    ],
  });
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation has failed.\n\n" +
        "● mp [project] (skipped) {already added}\n" +
        "  ⊘ demo (failed) {rollback partial}\n" +
        `    cause: ${failure.message}\n` +
        "    [skills] (rollback failed)\n" +
        `      cause: ${undoFailure.message}\n` +
        "    [commands] (rollback failed)\n\n" +
        "Import: 1 failure, 1 success",
      severity: "error",
    },
  ]);
  verifyBoundary();
});

/** D-PL6-17: the failure of a plugin whose settings marketplace the scope holds under another name. */
function notAdded(plugin: string, marketplace: string, scope: Scope): UnexpectedFailure {
  return {
    cause: `Marketplace "${marketplace}" is not added in the ${scope} scope.`,
    kind: "plugin-failure",
    marketplace,
    plugin,
    reason: "marketplace-not-added",
    ref: `${plugin}@${marketplace}`,
    scope,
  };
}

/** D-PL6-17: the cascade of one `plugin@mp` that fails as not added. */
function notAddedCascade(): { readonly message: string; readonly severity: "error" } {
  return {
    message:
      "Some operations have failed.\n\n" +
      "⊘ mp [project] (failed)\n" +
      "  ⊘ plugin (failed)\n" +
      '    cause: Marketplace "mp" is not added in the project scope.\n\n' +
      "Import: 2 failures",
    severity: "error",
  };
}

test("D-PL6-17: a settings marketplace the scope records under one other name fails its plugin as not added", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "source-reused");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const recorded = recordedMarketplace({
    name: "recorded-mp",
    scope: "project",
    source: pathSource("./mp"),
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("plugin")),
      loadState: () => Promise.resolve(recordedState([recorded])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    unexpectedPluginFailures: [notAdded("plugin", "mp", "project")],
  });
  assert.deepStrictEqual(notifications, [notAddedCascade()]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

test("D-PL6-17: a settings marketplace no plugin names reuses the record that holds its source with no row", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "source-reused-unreferenced");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const recorded = recordedMarketplace({
    name: "recorded-mp",
    scope: "project",
    source: pathSource("./mp"),
  });

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp()),
      loadState: () => Promise.resolve(recordedState([recorded])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, emptyImportResult());
  assert.deepStrictEqual(notifications, [{ message: "(no marketplaces)" }]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

test("D-PL6-17: a settings marketplace whose source two records hold fails its plugin as not added", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "source-reused-ambiguous");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("plugin")),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "second-mp",
              scope: "project",
              source: pathSource("./mp"),
            }),
            recordedMarketplace({ name: "first-mp", scope: "project", source: pathSource("./mp") }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    unexpectedPluginFailures: [notAdded("plugin", "mp", "project")],
  });
  assert.deepStrictEqual(notifications, [notAddedCascade()]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

test("D-PL6-17: two settings marketplaces that give one record's source both reuse it", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "source-reused-twice");
  const observations: ScopeObservation[] = [];
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    onScope: (event) => {
      observations.push(event);
    },
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: { "plugin@mp": true },
            extraKnownMarketplaces: { mp: { directory: "./mp" }, twin: { directory: "./mp" } },
          }),
        ),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "recorded-mp",
              scope: "project",
              source: pathSource("./mp"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(observations.at(-1), {
    stage: "finished",
    scope: "project",
    needsReload: false,
    outcomes: [
      { kind: "marketplace", name: "mp", status: "skipped", reason: "reused-source" },
      { kind: "marketplace", name: "twin", status: "skipped", reason: "reused-source" },
      { kind: "plugin", name: "plugin@mp", status: "failed", reason: "marketplace-not-added" },
    ],
  });
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    unexpectedPluginFailures: [notAdded("plugin", "mp", "project")],
  });
  assert.deepStrictEqual(notifications, [notAddedCascade()]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

for (const { diagnostics, entry, recordedName, title } of [
  {
    diagnostics: [
      {
        code: "unmappable-marketplace-source",
        marketplace: "recorded-mp",
        message:
          'Skipping Claude marketplace "recorded-mp" because its source is missing, invalid, or unsupported.',
        scope: "project",
        severity: "warning",
      },
    ],
    entry: { source: { source: "file", url: "https://example.test/marketplace.json" } },
    recordedName: "recorded-mp",
    title: "with no supported source",
  },
  {
    diagnostics: [],
    entry: { github: { repo: "someone/else" } },
    recordedName: "claude-plugins-official",
    title: "as the official marketplace no plugin names",
  },
] satisfies readonly {
  readonly diagnostics: ClaudeImportExecutionResult["diagnostics"];
  readonly entry: Record<string, unknown>;
  readonly recordedName: string;
  readonly title: string;
}[]) {
  test(`D-PL6-18: fails a settings marketplace's plugin as not added when the settings also declare the record that holds its source ${title}`, async (t) => {
    // arrange
    const { cwd, project } = await createHermeticScopes(t, "source-reused-declared-by-settings");
    const { ctx, notifications, verifyBoundary } = createNotificationBoundary(
      diagnostics.length + 1,
    );

    // act
    const importResult = await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps: collaborators({
        loadSettings: () =>
          Promise.resolve(
            claudeSettings({
              enabledPlugins: { "plugin@mp": true },
              extraKnownMarketplaces: { mp: { directory: "./mp" }, [recordedName]: entry },
            }),
          ),
        loadState: () =>
          Promise.resolve(
            recordedState([
              recordedMarketplace({
                name: recordedName,
                scope: "project",
                source: pathSource("./mp"),
              }),
            ]),
          ),
      }),
      hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
      selectedScopes: ["project"],
    });

    // assert
    assert.deepStrictEqual(importResult, {
      ...emptyImportResult(),
      diagnostics,
      unexpectedPluginFailures: [notAdded("plugin", "mp", "project")],
    });
    assert.deepStrictEqual(notifications[0], notAddedCascade());
    await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
    verifyBoundary();
  });
}

test("CR-01: keeps the name a config declares for a recorded marketplace the settings name directly", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "recorded-name-declared");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  await createScopeRoots(project);
  const seededBytes = configBytes({
    marketplaces: { mp: { source: "./mp" } },
    plugins: { "plugin@mp": {} },
  });
  await writeFile(project.baseConfigJsonPath, seededBytes, "utf8");
  const state = recordedState([
    recordedMarketplace({
      name: "recorded-mp",
      plugins: ["plugin"],
      scope: "project",
      source: pathSource("./mp"),
    }),
  ]);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForRecordedMp("plugin")),
      loadState: () => Promise.resolve(state),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    skippedExistingMarketplaces: [skipped("recorded-mp", "project")],
    skippedExistingPlugins: [skippedPlugin("plugin", "recorded-mp", "project")],
  });
  assert.strictEqual(await readFile(project.baseConfigJsonPath, "utf8"), seededBytes);
  assert.deepStrictEqual(
    planReconcile((await loadMergedScopeConfig(project)).merged, state, "project"),
    emptyReconcilePlan("project"),
  );
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● recorded-mp [project] (skipped) {already added}\n" +
        "  ⊘ plugin (skipped) {already installed}\n\n" +
        "Import: 2 successes",
    },
  ]);
  verifyBoundary();
});

test("CR-01: declares an installed plugin under the name a config declares for a recorded marketplace the settings name directly", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "recorded-name-declared-install");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const run = runWithNothingLoaded();
  await createScopeRoots(project);
  await writeFile(
    project.baseConfigJsonPath,
    configBytes({ marketplaces: { mp: { source: "./mp" } }, plugins: {} }),
    "utf8",
  );
  const installPlugin = mock<InstallPlugin>({ exactParams: true, name: "install plugin" });
  when(() =>
    installPlugin({
      ctx,
      cwd,
      marketplace: "recorded-mp",
      notifications: { mode: "orchestrated" },
      plugin: "plugin",
      run,
      scope: "project",
      transportContext: A_TRANSPORT_CONTEXT,
      optionalStanding: It.matches(
        (fn: InstallOptions["optionalStanding"]) => typeof fn === "function",
      ),
    }),
  ).thenResolve(installedOutcome());

  // act
  await importClaudeSettings({
    ctx,
    run,
    cwd,
    deps: collaborators({
      installPlugin,
      loadSettings: () => Promise.resolve(settingsForRecordedMp("plugin")),
      loadState: () =>
        Promise.resolve(
          recordedState([
            recordedMarketplace({
              name: "recorded-mp",
              scope: "project",
              source: pathSource("./mp"),
            }),
          ]),
        ),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({ marketplaces: { mp: { source: "./mp" } }, plugins: { "plugin@mp": {} } }),
  );
  assert.deepStrictEqual(
    planReconcile(
      (await loadMergedScopeConfig(project)).merged,
      recordedState([
        recordedMarketplace({
          name: "recorded-mp",
          plugins: ["plugin"],
          scope: "project",
          source: pathSource("./mp"),
        }),
      ]),
      "project",
    ),
    emptyReconcilePlan("project"),
  );
  verifyBoundary();
  verify(installPlugin);
});

test("D-PL6-17: does not enable a disabled plugin of the record a settings marketplace's source names", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "source-reused-disabled");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const recorded = recordedMarketplace({
    name: "recorded-mp",
    scope: "project",
    source: pathSource("./mp"),
  });
  recorded.plugins["plugin"] = toDisabledRecord(
    recordedPlugin("plugin"),
    "2026-01-02T00:00:00.000Z",
  );

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("plugin")),
      loadState: () => Promise.resolve(recordedState([recorded])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    unexpectedPluginFailures: [notAdded("plugin", "mp", "project")],
  });
  assert.deepStrictEqual(notifications, [notAddedCascade()]);
  await assert.rejects(stat(project.baseConfigJsonPath), { code: "ENOENT" });
  verifyBoundary();
});

test("IMP-05: enables a disabled plugin through the production enable operation when the caller supplies no dependency bundle", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "enable-production");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [{ name: "sample", source: "./plugins/sample", version: "1.0.0" }],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", "skills", "tool", "SKILL.md"),
    "---\nname: tool\n---\n\nBody.\n",
  );
  await writeUnder(
    path.join(cwd, ".claude", "settings.json"),
    settingsNaming(marketplaceRoot, { "sample@fixture-mp": true }),
  );
  const importOptions = {
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"] as const,
  };
  const skillDir = path.join(project.skillsTargetDir, "sample-tool");
  await importClaudeSettings(importOptions);
  await seedDisabledRecord(project, {
    plugin: "sample",
    marketplace: "fixture-mp",
    skillDir,
  });

  // act
  const secondResult = await importClaudeSettings(importOptions);

  // assert
  assert.deepStrictEqual(secondResult, {
    ...emptyImportResult(),
    changedResources: true,
    installedPlugins: [
      {
        ...installed("sample", "fixture-mp", "project"),
        version: "1.0.0",
        reenabled: true,
        enableSignals: {},
      },
    ],
    skippedExistingMarketplaces: [skipped("fixture-mp", "project")],
  });
  const record = (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]?.plugins[
    "sample"
  ];
  assert.strictEqual(record?.enabled, true);
  await stat(skillDir);
  assert.strictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { "fixture-mp": { source: marketplaceRoot } },
      plugins: { "sample@fixture-mp": { enabled: true } },
    }),
  );
  assert.deepStrictEqual(notifications[1], {
    message:
      "● fixture-mp [project] (skipped) {already added}\n" +
      "  ● sample v1.0.0 (installed)\n\n" +
      "Import: 2 successes\n\n" +
      "/reload to pick up changes",
  });
  verifyBoundary();
});

test("IMP-05: an enable that throws or finds the record gone fails that plugin and keeps going", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "enable-throws");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("thrown", "odd", "gone", "flipped")),
      loadState: () => Promise.resolve(stateWithDisabled("thrown", "odd", "gone", "flipped")),
      setPluginEnabled: (options) => {
        switch (options.plugin) {
          case "thrown":
            return Promise.reject(new Error("enable exploded"));
          case "odd":
            // A string rejection takes the same route as an Error.
            // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- the non-Error arm is the case
            return Promise.reject("enable exploded oddly");
          case "gone":
            return Promise.resolve({ status: "skipped", reason: "not installed", name: "gone" });
          default:
            // `disabled` cannot answer an enable; it reads as the already-enabled skip.
            return Promise.resolve({ status: "disabled", name: "flipped" });
        }
      },
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult, {
    ...emptyImportResult(),
    skippedExistingMarketplaces: [skipped("mp", "project")],
    skippedExistingPlugins: [skippedPlugin("flipped", "mp", "project")],
    unexpectedPluginFailures: [
      failedUnexpectedly("thrown", "mp", "project", "enable exploded"),
      failedUnexpectedly("odd", "mp", "project", "enable exploded oddly"),
      {
        ...failedUnexpectedly(
          "gone",
          "mp",
          "project",
          "gone@mp is not installed in the project scope.",
        ),
        reason: "not-installed",
      },
    ],
  });
  assert.strictEqual(notifications.length, 1);
  verifyBoundary();
});

test("IMP-10: re-enabling a partially installed record shows the row reconcile shows", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "enable-partial");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("partial")),
      loadState: () => Promise.resolve(stateWithDisabled("partial")),
      setPluginEnabled: () =>
        Promise.resolve({
          status: "enabled",
          name: "partial",
          version: "1.0.0",
          unsupported: ["outputStyles"],
          orphanRewake: true,
        }),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult.installedPlugins, [
    {
      ...installed("partial", "mp", "project"),
      version: "1.0.0",
      reenabled: true,
      enableSignals: { unsupported: ["outputStyles"], orphanRewake: true },
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (skipped) {already added}\n" +
        "  ◉ partial v1.0.0 (partially-installed) {orphan rewake, unsupported component}\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("HTYP-01 / HEVT-02 / D-RG1-02: re-enabling a record with hook type and matcher mismatches names both at info severity", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "enable-mismatch");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("mismatch")),
      loadState: () => Promise.resolve(stateWithDisabled("mismatch")),
      setPluginEnabled: () =>
        Promise.resolve({
          status: "enabled",
          name: "mismatch",
          version: "1.0.0",
          hookTypeMismatch: true,
          hookMatcherMismatch: true,
        }),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult.installedPlugins, [
    {
      ...installed("mismatch", "mp", "project"),
      version: "1.0.0",
      reenabled: true,
      enableSignals: { hookTypeMismatch: true, hookMatcherMismatch: true },
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "● mp [project] (skipped) {already added}\n" +
        "  ● mismatch v1.0.0 (installed) {hook type mismatch, hook matcher mismatch}\n\n" +
        "Import: 2 successes\n\n" +
        "/reload to pick up changes",
    },
  ]);
  verifyBoundary();
});

test("IMP-10: re-enabling a record with a malformed skill keeps the degraded kind", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "enable-degraded");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("degraded")),
      loadState: () => Promise.resolve(stateWithDisabled("degraded")),
      setPluginEnabled: () =>
        Promise.resolve({ status: "enabled", name: "degraded", degradedKinds: ["skill"] }),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(importResult.installedPlugins, [
    {
      ...installed("degraded", "mp", "project", undefined, true, null),
      reenabled: true,
      enableSignals: { degradedKinds: ["skill"] },
    },
  ]);
  assert.deepStrictEqual(notifications, [
    {
      message:
        "A plugin operation needs attention.\n\n" +
        "● mp [project] (skipped) {already added}\n" +
        "  ● degraded (installed) {malformed skill}\n\n" +
        "Import: 1 warning, 1 success\n\n" +
        "/reload to pick up changes",
      severity: "warning",
    },
  ]);
  verifyBoundary();
});

test("leaves a record the load-time check holds down disabled and reports it already installed", async (t) => {
  // arrange
  // `sample` depends on `dep`. After the first import the user disables `dep`
  // and the load-time check holds `sample` down. Settings that still enable
  // `sample` must not bring it back: the next reload would hold it down again.
  const { cwd, project } = await createHermeticScopes(t, "held-dependency");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(2);
  const marketplaceRoot = path.join(cwd, "fixture-mp");
  const dependency = { name: "dep", version: "*" };
  await writeUnder(
    path.join(marketplaceRoot, ".claude-plugin", "marketplace.json"),
    JSON.stringify({
      name: "fixture-mp",
      owner: { name: "import owner suite" },
      plugins: [
        {
          name: "sample",
          source: "./plugins/sample",
          version: "1.0.0",
          dependencies: [dependency],
        },
        { name: "dep", source: "./plugins/dep", version: "1.0.0" },
      ],
    }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "sample", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "sample", version: "1.0.0", dependencies: [dependency] }),
  );
  await writeUnder(
    path.join(marketplaceRoot, "plugins", "dep", ".claude-plugin", "plugin.json"),
    JSON.stringify({ name: "dep", version: "1.0.0" }),
  );
  await writeUnder(
    path.join(cwd, ".claude", "settings.json"),
    settingsNaming(marketplaceRoot, { "sample@fixture-mp": true }),
  );
  const importOptions = {
    ctx,
    cwd,
    gitOps: createOfflineGitOps(),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"] as const,
  };
  await importClaudeSettings(importOptions);
  const state = await loadState(project.extensionRoot);
  const plugins = state.marketplaces["fixture-mp"]?.plugins;
  const sample = plugins?.["sample"];
  const dep = plugins?.["dep"];
  assert.ok(plugins !== undefined && sample !== undefined && dep !== undefined);
  const updatedAt = "2026-01-02T00:00:00.000Z";
  plugins["dep"] = toDisabledRecord(dep, updatedAt);
  plugins["sample"] = { ...toDisabledRecord(sample, updatedAt), dependencyDisabled: true };
  await saveState(project.extensionRoot, state);

  // act
  const secondResult = await importClaudeSettings(importOptions);

  // assert
  assert.deepStrictEqual(secondResult, {
    ...emptyImportResult(),
    skippedExistingMarketplaces: [skipped("fixture-mp", "project")],
    skippedExistingPlugins: [skippedPlugin("sample", "fixture-mp", "project")],
  });
  const held = (await loadState(project.extensionRoot)).marketplaces["fixture-mp"]?.plugins[
    "sample"
  ];
  assert.strictEqual(held?.enabled, false);
  assert.strictEqual(held.dependencyDisabled, true);
  assert.deepStrictEqual(notifications[1], {
    message:
      "● fixture-mp [project] (skipped) {already added}\n" +
      "  ⊘ sample (skipped) {already installed}\n\n" +
      "Import: 2 successes",
  });
  verifyBoundary();
});

// ─── D-SG-18 / D-SG-22: one plugin transport context per import run ─────────

/**
 * D-SG-18: the checks of the transport context each install and enable of an
 * import received, in call order. Each call takes its own view of the run's
 * context, so the checks, which run the probe, are what one run shares.
 */
type ReceivedChecks = PluginTransportContext["checks"][];

test("D-SG-18 / D-SG-19: an import gives its installs and its enables one transport context, and the next import another", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "transport-context");
  const { ctx, verifyBoundary } = createNotificationBoundary(2);
  const received: ReceivedChecks = [];
  const deps = collaborators({
    loadSettings: () => Promise.resolve(settingsForMp("alpha", "beta", "gamma")),
    loadState: () => Promise.resolve(stateWithDisabled("gamma")),
    installPlugin: (options) => {
      assert.ok(options.transportContext);
      received.push(options.transportContext.checks);
      return Promise.resolve(installedOutcome());
    },
    setPluginEnabled: (options) => {
      assert.ok(options.transportContext);
      received.push(options.transportContext.checks);
      return Promise.resolve({ status: "enabled", name: options.plugin });
    },
  });
  const hooksRouting = createHooksRouting(createHooksRuntime(), { readHooksJson });

  // act
  for (const _run of [1, 2]) {
    await importClaudeSettings({
      ctx,
      run: runWithNothingLoaded(),
      cwd,
      deps,
      hooksRouting,
      selectedScopes: ["project"],
    });
  }

  // assert
  const [first, second, third, fourth, fifth, sixth] = received;
  assert.equal(received.length, 6);
  assert.ok(first === second && second === third, "one run shares one context's checks");
  assert.ok(fourth === fifth && fifth === sixth, "the next run shares its own");
  assert.notStrictEqual(first, fourth);
  verifyBoundary();
});

test("D-SG-22: an import names the clone of its marketplace add, of each install, and of each enable", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "transport-notes");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);
  const noteOf = (plugin: string) =>
    ({ note: "ssh-not-configured", url: `https://github.com/acme/${plugin}.git` }) as const;

  // act
  const importResult = await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("alpha", "beta", "gamma")),
      loadState: () => Promise.resolve(recordedState([])),
      addMarketplace: () =>
        Promise.resolve({
          status: "added",
          name: "mp",
          clone: { note: "via-ssh", url: "git@github.com:acme/mp.git" },
        }),
      installPlugin: (options) => {
        options.transportContext?.notes.record(
          `${options.plugin}@${options.marketplace}`,
          options.plugin === "beta"
            ? { ...noteOf("beta"), retries: ["git@github.com:acme/beta.git"] }
            : noteOf(options.plugin),
        );
        return Promise.resolve(
          options.plugin === "beta"
            ? failedInstallOutcome(new Error("both transports failed"), "both transports failed")
            : installedOutcome(),
        );
      },
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(
    importResult.addedMarketplaces.map((outcome) => outcome.clone),
    [{ note: "via-ssh", url: "git@github.com:acme/mp.git" }],
  );
  assert.deepStrictEqual(
    notifications[0]?.message,
    "A plugin operation has failed.\n" +
      "\n" +
      "● mp [project] (added)\n" +
      "  Cloning via SSH: git@github.com:acme/mp.git\n" +
      "  ● alpha v1.0.0 (installed)\n" +
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/alpha.git\n" +
      "  ● gamma v1.0.0 (installed)\n" +
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/gamma.git\n" +
      "  ⊘ beta (failed)\n" +
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/beta.git\n" +
      "    HTTPS clone failed, retrying with SSH: git@github.com:acme/beta.git\n" +
      "    cause: both transports failed\n" +
      "\n" +
      "Import: 1 failure, 3 successes\n" +
      "\n" +
      "/reload to pick up changes",
  );
  verifyBoundary();
});

/**
 * D-SG-22 / T-04-72: an install of `app` whose github dependency `lib` cloned
 * and then could not finish its undo. The call's own view holds a different
 * note for each, so a row that read the other's note fails the case.
 */
function dependencyRollbackInstall(): Collaborators["installPlugin"] {
  return (options) => {
    options.transportContext?.notes.record("app@mp", {
      note: "ssh-not-configured",
      url: "https://github.com/acme/app.git",
    });
    options.transportContext?.notes.record("lib@mp", {
      note: "via-ssh",
      url: "git@github.com:acme/lib.git",
    });
    const undoFailure = new Error("EACCES: permission denied, unlink 'data.txt'");
    return Promise.resolve({
      ...failedInstallOutcome(new DependencyCascadeError("lib failed", "lib@mp"), "lib failed"),
      rollbackPartials: [{ phase: "skills", msg: undoFailure.message, cause: undoFailure }],
    });
  };
}

test("D-SG-22 / T-04-72: a dependency whose rollback could not finish names its own clone, and the plugin keeps its own", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "transport-dependency-rollback");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  const importResult = await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: dependencyRollbackInstall(),
      loadSettings: () => Promise.resolve(settingsForMp("app")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  assert.deepStrictEqual(
    importResult.unexpectedPluginFailures.map((outcome) => [
      outcome.clone,
      outcome.failedDependency?.clone,
    ]),
    [
      [
        { note: "ssh-not-configured", url: "https://github.com/acme/app.git" },
        { note: "via-ssh", url: "git@github.com:acme/lib.git" },
      ],
    ],
  );
  assert.deepStrictEqual(
    notifications[0]?.message,
    "Some plugin operations have failed.\n\n" +
      "● mp [user] (added)\n" +
      "  ⊘ app (failed) {dependency failed}\n" +
      "    SSH not configured, cloning via HTTPS: https://github.com/acme/app.git\n" +
      "  ⊘ lib@mp (failed) {rollback partial}\n" +
      "    Cloning via SSH: git@github.com:acme/lib.git\n" +
      "    cause: lib failed\n" +
      "    [skills] (rollback failed)\n" +
      "      cause: EACCES: permission denied, unlink 'data.txt'\n\n" +
      "Import: 2 failures, 1 success",
  );
  verifyBoundary();
});

test("D-SG-22 / T-04-72: the JSON rows of a failed dependency and its plugin each carry their own clone", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "transport-dependency-rollback-json");
  const capture = createJsonCapture();
  const ctx = mock<ImportClaudeSettingsOptions["ctx"]>({ exactParams: true, name: "context" });
  when(() => ctx.mode)
    .thenReturn("json")
    .once();
  const run = { ...runWithNothingLoaded(), entrySink: capture.entrySink };

  // act
  await importClaudeSettings({
    ctx,
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: dependencyRollbackInstall(),
      loadSettings: () => Promise.resolve(settingsForMp("app")),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    run,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user"],
  });

  // assert
  const [entry] = capture.entries;
  const payload = entry?.payload as
    | {
        readonly marketplaces?: readonly {
          readonly plugins: readonly { readonly name: string; readonly clone?: unknown }[];
        }[];
      }
    | undefined;
  assert.deepStrictEqual(
    payload?.marketplaces?.[0]?.plugins.map((row) => [row.name, row.clone]),
    [
      ["app", { note: "ssh-not-configured", url: "https://github.com/acme/app.git" }],
      ["lib@mp", { note: "via-ssh", url: "git@github.com:acme/lib.git" }],
    ],
  );
  capture.assertValid();
  verify(ctx);
});

test("D-SG-22: an import names the clone each enable ran on its row, and an enable that cloned nothing names none", async (t) => {
  // arrange
  const { cwd } = await createHermeticScopes(t, "transport-enable-notes");
  const { ctx, notifications, verifyBoundary } = createNotificationBoundary(1);

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp("alpha", "beta", "gamma")),
      loadState: () => Promise.resolve(stateWithDisabled("alpha", "beta", "gamma")),
      setPluginEnabled: (options) => {
        if (options.plugin !== "gamma") {
          options.transportContext?.notes.record(`${options.plugin}@${options.marketplace}`, {
            note: "via-https",
            url: `https://github.com/acme/${options.plugin}.git`,
          });
        }

        return Promise.resolve(
          options.plugin === "beta"
            ? {
                status: "failed",
                reason: "network unreachable",
                error: new Error("clone failed"),
                cause: "clone failed",
              }
            : { status: "enabled", name: options.plugin },
        );
      },
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(
    notifications[0]?.message,
    "A plugin operation has failed.\n" +
      "\n" +
      "● mp [project] (skipped) {already added}\n" +
      "  ● alpha (installed)\n" +
      "    Cloning via HTTPS: https://github.com/acme/alpha.git\n" +
      "  ● gamma (installed)\n" +
      "  ⊘ beta (failed)\n" +
      "    Cloning via HTTPS: https://github.com/acme/beta.git\n" +
      "    cause: clone failed\n" +
      "\n" +
      "Import: 1 failure, 3 successes\n" +
      "\n" +
      "/reload to pick up changes",
  );
  verifyBoundary();
});

async function failImportEnableWrite(
  t: TestContext,
  cwd: string,
  project: ScopedLocations,
  plugins: readonly string[],
  keepLock = false,
) {
  const { ctx, verifyBoundary } = createNotificationBoundary(3);
  const enabled = recordedState([
    recordedMarketplace({
      name: "mp",
      scope: "project",
      source: pathSource("./mp"),
      plugins,
    }),
  ]);
  await saveState(project.extensionRoot, enabled);
  const observations: ScopeObservation[] = [];
  const enableRepairs = new Map<Scope, EnableRepair[]>();
  const onScope = Object.assign(
    (event: ScopeObservation) => {
      observations.push(event);
    },
    { enableRepairs },
  );
  let release: (() => Promise<void>) | undefined;
  t.after(async () => {
    await release?.();
  });
  const options = {
    ctx,
    cwd,
    run: runWithNothingLoaded(),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"] as const,
  };
  await importClaudeSettings({
    ...options,
    onScope,
    deps: collaborators({
      loadSettings: () => Promise.resolve(settingsForMp(...plugins)),
      loadState: () => Promise.resolve(stateWithDisabled(...plugins)),
      setPluginEnabled: async ({ plugin }) => {
        release ??= await lockfile.lock(project.extensionRoot, {
          lockfilePath: project.stateLockFile,
          realpath: false,
        });
        return { status: "enabled", name: plugin };
      },
    }),
  });
  assert.ok(release);
  if (!keepLock) {
    await release();
    release = undefined;
  }

  return { enabled, observations, enableRepairs, onScope, options, verifyBoundary };
}

async function changeBeforeRetry(
  change: string,
  project: ScopedLocations,
  disabled: string,
): Promise<void> {
  const layer = project.baseConfigJsonPath;
  const marketplaces = { mp: { source: "./mp" } };
  const key = "sample@mp";
  if (change === "new layer") {
    await writeFile(project.localConfigJsonPath, disabled);
  } else if (change === "source") {
    await writeFile(layer, disabled.replace("./mp", "./other"));
  } else if (change === "disabled") {
    await saveState(project.extensionRoot, stateWithDisabled("sample"));
  } else if (change === "removed") {
    await saveState(project.extensionRoot, recordedState([]));
  } else if (change === "missing") {
    await writeFile(layer, "{}");
  } else if (change === "invalid base" || change === "invalid local") {
    await writeFile(change === "invalid base" ? layer : project.localConfigJsonPath, "{");
  } else if (change === "already enabled") {
    await writeFile(layer, configBytes({ marketplaces, plugins: { [key]: { enabled: true } } }));
  }
}

for (const change of [
  "base",
  "local",
  "new layer",
  "source",
  "settings",
  "second read",
  "disabled",
  "removed",
  "missing",
  "invalid base",
  "invalid local",
  "lock",
  "already enabled",
  "ordinary",
  "missing key",
]) {
  test("failed Import enable declaration recovery: " + change, async (t) => {
    // arrange
    const { cwd, project } = await createHermeticScopes(t, "retry-enable");
    await createScopeRoots(project);
    const key = "sample@mp";
    const marketplaces = { mp: { source: "./mp" } };
    const disabled = configBytes({
      marketplaces,
      plugins: { [key]: { enabled: false }, "other@mp": { enabled: false } },
    });
    const layer = change === "local" ? project.localConfigJsonPath : project.baseConfigJsonPath;
    await writeFile(
      project.baseConfigJsonPath,
      configBytes({ marketplaces, plugins: { "other@mp": { enabled: false } } }),
    );
    if (change !== "missing key") {
      await writeFile(layer, disabled);
    }

    const { enabled, observations, enableRepairs, onScope, options, verifyBoundary } =
      await failImportEnableWrite(t, cwd, project, ["sample"], change === "lock");

    await changeBeforeRetry(change, project, disabled);

    const before = await readFile(layer, "utf8");
    let reads = 0;

    // act
    const pending = await pendingImportScopes(cwd, ["project"], enableRepairs);
    await importClaudeSettings({
      ...options,
      ...(change !== "ordinary" && { onScope }),
      deps: collaborators({
        loadSettings: () => {
          reads += 1;
          return Promise.resolve(
            change === "settings" || (change === "second read" && reads > 1)
              ? settingsForMp()
              : settingsForMp("sample"),
          );
        },
        loadState: () => Promise.resolve(enabled),
      }),
    });

    // assert
    const repaired = change === "base" || change === "local";
    const done = repaired || change === "already enabled" || change === "missing key";
    assert.deepStrictEqual(
      pending,
      ["missing key", "already enabled"].includes(change) ? [] : ["project"],
    );
    assert.equal(enableRepairs.size, done ? 0 : 1);
    const last = observations.at(-1);
    assert.ok(last?.stage === "finished");
    const saved = change === "already enabled" ? undefined : "repaired";
    assert.equal(last.declarations, done ? saved : "failed");
    if (change !== "ordinary") {
      assert.equal(last.needsReload, false);
    }

    if (repaired) {
      const config = await loadMergedScopeConfig(project);
      assert.equal(config.merged.plugins[key]?.entry.enabled, true);
      assert.equal(config.merged.plugins["other@mp"]?.entry.enabled, false);
    } else if (change !== "missing key") {
      assert.equal(await readFile(layer, "utf8"), before);
    }

    verifyBoundary();
  });
}

for (const manual of ["base", "local", "both", "none"]) {
  test(
    "Import retries only outstanding enable writes after manual correction in " + manual,
    async (t) => {
      // arrange
      const { cwd, project } = await createHermeticScopes(t, "mixed-enable");
      await createScopeRoots(project);
      const settings = settingsForMp("alpha", "beta");
      const marketplaces = { mp: { source: "./mp" } };
      const base = (enabled: boolean) =>
        configBytes({
          marketplaces,
          plugins: { "alpha@mp": { enabled }, "beta@mp": {} },
        });
      const local = (enabled: boolean) =>
        configBytes({
          marketplaces,
          plugins: { "beta@mp": { enabled } },
        });
      await writeFile(project.baseConfigJsonPath, base(false));
      await writeFile(project.localConfigJsonPath, local(false));
      const { enabled, observations, enableRepairs, onScope, options, verifyBoundary } =
        await failImportEnableWrite(t, cwd, project, ["alpha", "beta"]);
      assert.equal(enableRepairs.get("project")?.length, 2);

      // act
      const offered = await pendingImportScopes(cwd, ["project"], enableRepairs);
      if (manual === "base" || manual === "both") {
        await writeFile(project.baseConfigJsonPath, base(true));
      }

      if (manual === "local" || manual === "both") {
        await writeFile(project.localConfigJsonPath, local(true));
      }

      const afterEdit = await pendingImportScopes(cwd, ["project"], enableRepairs);
      await writeUnder(
        path.join(cwd, ".claude", "settings.json"),
        JSON.stringify(settingsForMp("extra").settings),
      );
      const otherWork = await pendingImportScopes(cwd, ["project"], enableRepairs);
      await importClaudeSettings({
        ...options,
        onScope,
        deps: collaborators({
          loadSettings: () => Promise.resolve(settings),
          loadState: () => Promise.resolve(enabled),
        }),
      });

      // assert
      assert.deepStrictEqual(offered, ["project"]);
      assert.deepStrictEqual(afterEdit, manual === "both" ? [] : ["project"]);
      assert.deepStrictEqual(otherWork, ["project"]);
      assert.equal(enableRepairs.size, 0);
      const last = observations.at(-1);
      assert.ok(last?.stage === "finished");
      const expected = ["base", "local"].filter((layer) => manual !== layer && manual !== "both");
      assert.deepStrictEqual(last.repairedLayers ?? [], expected);
      assert.equal(last.declarations, expected.length ? "repaired" : undefined);
      assert.equal(last.enableCorrections, undefined);
      assert.equal(last.needsReload, false);
      assert.equal(await readFile(project.baseConfigJsonPath, "utf8"), base(true));
      assert.equal(await readFile(project.localConfigJsonPath, "utf8"), local(true));
      verifyBoundary();
    },
  );
}

test("Import retries the missing declarations of a failed Base write and reports only the repair", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "retry-repair");
  const source = path.join(cwd, "plugins");
  await writeUnder(
    path.join(cwd, ".claude", "settings.json"),
    settingsNaming(source, { "sample@fixture-mp": true }),
  );
  await createScopeRoots(project);
  const state = recordedState([
    recordedMarketplace({
      name: "fixture-mp",
      scope: "project",
      source: pathSource(source),
      plugins: ["sample"],
    }),
  ]);
  await saveState(project.extensionRoot, state);
  await writeFile(project.baseConfigJsonPath, "{");
  const { ctx, verifyBoundary } = createNotificationBoundary(3);
  const observations: ScopeObservation[] = [];
  const opts = {
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
    onScope: (event: ScopeObservation) => {
      observations.push(event);
    },
  } as const;

  // act
  await importClaudeSettings(opts);
  const invalid = await pendingImportScopes(cwd, ["project"]);
  await writeFile(project.baseConfigJsonPath, "{}");
  const missing = await pendingImportScopes(cwd, ["project"]);
  await importClaudeSettings(opts);
  const resolved = await pendingImportScopes(cwd, ["project"]);

  // assert
  assert.deepStrictEqual([invalid, missing, resolved], [["project"], ["project"], []]);
  assert.deepStrictEqual(
    observations.flatMap((event) =>
      event.stage === "finished" ? [[event.declarations, event.needsReload]] : [],
    ),
    [
      ["failed", false],
      ["repaired", false],
    ],
  );
  assert.deepStrictEqual(await loadState(project.extensionRoot), state);
  assert.deepStrictEqual(
    await readFile(project.baseConfigJsonPath, "utf8"),
    configBytes({
      marketplaces: { "fixture-mp": { source } },
      plugins: { "sample@fixture-mp": {} },
    }),
  );
  verifyBoundary();
});

test("Retry reads current settings and records without taking a lock or making a declaration", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "retry");
  const settings = path.join(cwd, ".claude", "settings.json");
  const source = path.join(cwd, "plugins");
  await writeUnder(settings, settingsNaming(source, { "sample@fixture-mp": true }));
  const record = recordedMarketplace({
    name: "fixture-mp",
    scope: "project",
    source: pathSource(source),
    plugins: ["sample"],
  });

  // act
  const missing = await pendingImportScopes(cwd, ["project", "user"]);
  await createScopeRoots(project);
  await saveState(project.extensionRoot, recordedState([record]));
  const undeclared = await pendingImportScopes(cwd, ["project"]);
  await writeUnder(settings, settingsNaming(source, { "another@fixture-mp": true }));
  const added = await pendingImportScopes(cwd, ["project"]);
  await writeUnder(settings, settingsNaming(cwd, {}));
  const moved = await pendingImportScopes(cwd, ["project"]);
  await writeUnder(settings, "{}");
  const removed = await pendingImportScopes(cwd, ["project"]);

  // assert
  assert.deepEqual(missing, ["project"]);
  assert.deepEqual(undeclared, ["project"]);
  assert.deepEqual(added, ["project"]);
  assert.deepEqual(moved, ["project"]);
  assert.deepEqual(removed, []);
  assert.deepEqual(await loadState(project.extensionRoot), recordedState([record]));
  await assert.rejects(readFile(path.join(project.scopeRoot, "claude-plugins.json")), {
    code: "ENOENT",
  });
});

test("remembers only listed optional plugins turned off in the same scope with a declared marketplace", async (t) => {
  // arrange
  const { cwd, project, user } = await createHermeticScopes(t, "import-off");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  await createScopeRoots(project);
  await writeFile(
    project.baseConfigJsonPath,
    configBytes({
      marketplaces: { mp: { source: "owner/mp" } },
      plugins: { "keep@mp": { enabled: true } },
    }),
  );

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: () => Promise.resolve(addedOutcome("mp")),
      installPlugin: ({ scope }) =>
        Promise.resolve({
          declaresAgents: false,
          declaresMcp: false,
          declaresWorkflows: false,
          resourcesChanged: true,
          status: "installed",
          version: "1.0.0",
          leftOut: "left out",
          leftOutKeys:
            scope === "project"
              ? ["kit@mp", "keep@mp", "unknown@other", "unrelated@mp"]
              : ["user@mp"],
        }),
      loadSettings: () =>
        Promise.resolve(
          claudeSettings({
            enabledPlugins: {
              "app@mp": true,
              "keep@mp": false,
              "kit@mp": false,
              "unknown@other": false,
              "unused@mp": false,
              "user@mp": false,
            },
            extraKnownMarketplaces: { mp: { github: { repo: "owner/mp" } } },
          }),
        ),
      loadState: () => Promise.resolve(recordedState([])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["user", "project"],
  });

  // assert
  assert.deepStrictEqual(
    (JSON.parse(await readFile(project.baseConfigJsonPath, "utf8")) as { plugins: unknown })
      .plugins,
    { "keep@mp": { enabled: true }, "app@mp": {}, "kit@mp": { enabled: false } },
  );
  assert.deepStrictEqual(
    (JSON.parse(await readFile(user.baseConfigJsonPath, "utf8")) as { plugins: unknown }).plugins,
    { "app@mp": {}, "user@mp": { enabled: false } },
  );
  verifyBoundary();
});

test("keeps checkout options when adding one marketplace and repairing another", async (t) => {
  // arrange
  const { cwd, project } = await createHermeticScopes(t, "import-options");
  const { ctx, verifyBoundary } = createNotificationBoundary(1);
  const options = { path: "catalog/team.json", sparsePaths: ["catalog", "plugins/team"] };
  const calls: unknown[] = [];
  const extraKnownMarketplaces = {
    first: { source: { source: "github", repo: "acme/first", ...options } },
    second: { source: { source: "github", repo: "acme/second", ...options } },
  };
  const second = recordedMarketplace({
    name: "second",
    scope: "project",
    source: { kind: "github", raw: "acme/second", owner: "acme", repo: "second", ...options },
  });

  // act
  await importClaudeSettings({
    ctx,
    run: runWithNothingLoaded(),
    cwd,
    deps: collaborators({
      addMarketplace: (request) => {
        calls.push({ source: request.rawSource, options: request.options });
        return Promise.resolve(addedOutcome("first"));
      },
      loadSettings: () => Promise.resolve(claudeSettings({ extraKnownMarketplaces })),
      loadState: () => Promise.resolve(recordedState([second])),
    }),
    hooksRouting: createHooksRouting(createHooksRuntime(), { readHooksJson }),
    selectedScopes: ["project"],
  });

  // assert
  assert.deepStrictEqual(calls, [{ source: "acme/first", options }]);
  assert.deepStrictEqual(JSON.parse(await readFile(project.baseConfigJsonPath, "utf8")), {
    schemaVersion: 1,
    marketplaces: {
      first: { source: "acme/first", options },
      second: { source: "acme/second", options },
    },
    plugins: {},
  });
  verifyBoundary();
});
