import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { createGitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import { UninstallRefusedError } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";
import {
  carriedMcpConfigNotices,
  carriedStagingWarnings,
  classifyOrchestratorThrow,
  classifyReadPassThrow,
  cascadeDisabledOutcome,
  dependencyDisabledOutcome,
  installFailedOutcomes,
  sourceMismatchOutcomeSubject,
  sourceMismatchOutcomes,
  stagingDiagnosticsOf,
  withMoveClone,
  type ConfigWrittenOutcome,
  type InvalidBlockOutcome,
  type LayerMarketplaceGapOutcome,
  type MpAddedOutcome,
  type MpAddFailedOutcome,
  type MpRemovedOutcome,
  type MpRemoveFailedOutcome,
  type MpRemovePartialOutcome,
  type OutcomeBase,
  type PerEntryOutcome,
  type PluginBackfilledOutcome,
  type PluginConvergedOutcome,
  type PluginDeclarerUnreadableOutcome,
  type PluginDependencyDisabledOutcome,
  type PluginDisabledOutcome,
  type PluginDisableFailedOutcome,
  type PluginEnabledOutcome,
  type PluginEnableFailedOutcome,
  type PluginInstalledOutcome,
  type PluginInstallFailedOutcome,
  type PluginOutcomeBase,
  type PluginUninstalledOutcome,
  type PluginUninstallFailedOutcome,
  type SourceMismatchOutcome,
} from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts";
import {
  appendLeakToError,
  DependencyCascadeError,
  DirectoryPinUnsatisfiedError,
  GitCommandError,
  GitHubTransportsFailedError,
  InstallMarketplaceAddError,
  InvalidMarketplaceManifestError,
  PluginShapeError,
  serializeCauseChain,
  StateLockHeldError,
  EngineRangeError,
  WorkflowFolderSharedError,
} from "../../../extensions/pi-claude-marketplace/shared/errors.ts";
import {
  discoveryWarning,
  hygieneWarning,
} from "../../../extensions/pi-claude-marketplace/shared/staging-warnings.ts";

import type { GitHubCloneNotes } from "../../../extensions/pi-claude-marketplace/orchestrators/github-transport.ts";
import type { UninstallPluginOutcome } from "../../../extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts";
import type { ReconcilePlan } from "../../../extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts";
import type { CloneTransportNote } from "../../../extensions/pi-claude-marketplace/shared/notification-types.ts";

void ({ scope: "project", marketplace: "official" } satisfies OutcomeBase);
void ({ scope: "user", marketplace: "official", plugin: "formatter" } satisfies PluginOutcomeBase);
void ({ kind: "mp-added", scope: "project", marketplace: "official" } satisfies MpAddedOutcome);
void ({
  kind: "mp-add-failed",
  scope: "user",
  marketplace: "official",
  reason: "permission denied",
} satisfies MpAddFailedOutcome);
void ({ kind: "mp-removed", scope: "project", marketplace: "retired" } satisfies MpRemovedOutcome);
void ({
  kind: "mp-remove-failed",
  scope: "user",
  marketplace: "retired",
  reason: "plugins remain",
} satisfies MpRemoveFailedOutcome);
void ({
  kind: "mp-remove-partial",
  scope: "project",
  marketplace: "retired",
} satisfies MpRemovePartialOutcome);
void ({
  kind: "plugin-installed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  version: "1.2.3",
  dependencies: ["agents", { kind: "mcp", runEvery: "adapter" }],
  orphanRewake: true,
  degradedKinds: ["skill", "command"],
  postCommitWarnings: ["cache refresh deferred"],
} satisfies PluginInstalledOutcome);
void ({
  kind: "plugin-backfilled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  version: "1.2.3",
  dependencies: [{ kind: "mcp", runEvery: "adapter" }],
  installable: false,
  unsupported: ["hooks", "lspServers"],
  orphanRewake: true,
  degradedKinds: ["command"],
} satisfies PluginBackfilledOutcome);
void ({
  kind: "plugin-install-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "not in manifest",
} satisfies PluginInstallFailedOutcome);
void ({
  kind: "plugin-install-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "dependency failed",
  cause: new DependencyCascadeError(
    'Dependency "linter@official" is not declared by its marketplace.',
    "linter@official",
  ),
} satisfies PluginInstallFailedOutcome);
void ({
  kind: "plugin-uninstalled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  version: "1.2.3",
} satisfies PluginUninstalledOutcome);
void ({
  kind: "plugin-uninstall-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "permission denied",
} satisfies PluginUninstallFailedOutcome);
void ({
  kind: "plugin-uninstall-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "unreadable",
  cause: new UninstallRefusedError(
    "unreadable",
    "cannot read the dependencies of linter@official: not declared by its marketplace, and its installed copy cannot be read",
  ),
} satisfies PluginUninstallFailedOutcome);
void ({
  kind: "plugin-enabled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  version: "1.2.3",
  unsupported: ["hooks"],
  orphanRewake: true,
  degradedKinds: ["skill"],
  stagedAgents: true,
  stagedMcpServers: { kind: "mcp", runEvery: "adapter" },
} satisfies PluginEnabledOutcome);
void ({
  kind: "plugin-enable-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "already installed",
} satisfies PluginEnableFailedOutcome);
void ({
  kind: "plugin-enable-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "rollback partial",
  cause: new Error("staging failed"),
  rollbackPartials: [{ phase: "skills", cause: new Error("undo failed") }],
} satisfies PluginEnableFailedOutcome);
void ({
  kind: "plugin-disabled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  version: "1.2.3",
  reasons: ["installs disabled", "orphan rewake"],
  enableHint: true,
  postCommitWarnings: ["data directory deferred"],
} satisfies PluginDisabledOutcome);
void ({
  kind: "plugin-dependency-disabled",
  scope: "project",
  marketplace: "official",
  plugin: "deploy-kit",
  version: "1.2.3",
  reasons: ["dependency unsatisfied"],
  cause: new Error('Install "secrets-vault@official" or uninstall "deploy-kit@official"'),
} satisfies PluginDependencyDisabledOutcome);
void ({
  kind: "plugin-dependency-disabled",
  scope: "user",
  marketplace: "official",
  plugin: "deploy-kit",
  reasons: ["dependency unsatisfied"],
  cause: new Error('Install "secrets-vault@official" or uninstall "deploy-kit@official"'),
} satisfies PluginDependencyDisabledOutcome);
void ({
  kind: "plugin-disable-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "lock held",
} satisfies PluginDisableFailedOutcome);
void ({
  kind: "plugin-declarer-unreadable",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "not in manifest",
  cause: new Error(
    "cannot read the dependencies of formatter@official: not declared by its marketplace, and its installed copy cannot be read",
  ),
} satisfies PluginDeclarerUnreadableOutcome);
void ({
  kind: "source-mismatch",
  cause: "source-mismatch",
  scope: "project",
  marketplace: "official",
} satisfies SourceMismatchOutcome);
void ({
  kind: "source-mismatch",
  cause: "unknown-stored",
  scope: "user",
  marketplace: "legacy",
} satisfies SourceMismatchOutcome);
void ({
  kind: "source-mismatch",
  cause: "dangling-reference",
  scope: "project",
  marketplace: "missing",
  plugin: "formatter",
} satisfies SourceMismatchOutcome);
void ({
  kind: "source-mismatch",
  cause: "malformed-plugin-key",
  scope: "user",
  rawKey: "formatter",
} satisfies SourceMismatchOutcome);
void ({
  kind: "invalid-block",
  scope: "project",
  basename: "state.json",
  reason: "unparseable",
  cause: new Error("Unexpected token"),
} satisfies InvalidBlockOutcome);
void ({
  kind: "layer-marketplace-gap",
  scope: "project",
  basename: "claude-plugins.local.json",
  cause: new Error("the local layer declares alpha@mp without its marketplace"),
} satisfies LayerMarketplaceGapOutcome);
void ({
  kind: "config-written",
  scope: "project",
  basename: "claude-plugins.json",
} satisfies ConfigWrittenOutcome);
void ({
  kind: "config-written",
  scope: "project",
  basename: "claude-plugins.json",
} satisfies PerEntryOutcome);
void ({
  kind: "plugin-converged",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  row: {
    status: "updated",
    name: "formatter",
    from: "1.0.0",
    to: "1.1.0",
    dependencies: [],
    severity: "info",
    needsReload: true,
  },
} satisfies PluginConvergedOutcome);
void ({ kind: "mp-added", scope: "user", marketplace: "official" } satisfies PerEntryOutcome);
void ({
  kind: "plugin-converged",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error a catalog move's outcome carries the row composed for it
} satisfies PluginConvergedOutcome);
void ({
  kind: "plugin-converged",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error an applied report's row cannot use a pending status
  row: { status: "will update", name: "formatter", from: "1.0.0", to: "1.1.0" },
} satisfies PluginConvergedOutcome);
void ({
  kind: "plugin-uninstalled",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  mcpConfigNotices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
} satisfies PluginUninstalledOutcome);

// @ts-expect-error outcome bases always identify their marketplace
void ({ scope: "project" } satisfies OutcomeBase);
// @ts-expect-error plugin outcome bases always identify their plugin
void ({ scope: "user", marketplace: "official" } satisfies PluginOutcomeBase);
void ({
  kind: "mp-added",
  scope: "project",
  marketplace: "official",
  // @ts-expect-error marketplace add success outcomes cannot carry a failure reason
  reason: "unreadable",
} satisfies MpAddedOutcome);
void ({
  kind: "mp-add-failed",
  scope: "user",
  marketplace: "official",
  // @ts-expect-error marketplace add failure outcomes require a reason
} satisfies MpAddFailedOutcome);
void ({
  kind: "mp-removed",
  scope: "project",
  marketplace: "retired",
  // @ts-expect-error marketplace remove success outcomes cannot carry a failure reason
  reason: "unreadable",
} satisfies MpRemovedOutcome);
void ({
  kind: "mp-remove-failed",
  scope: "user",
  marketplace: "retired",
  // @ts-expect-error marketplace remove failure outcomes require a reason
} satisfies MpRemoveFailedOutcome);
void ({
  kind: "mp-remove-partial",
  scope: "project",
  marketplace: "retired",
  // @ts-expect-error partial marketplace removals carry failure detail on plugin children
  reason: "plugins remain",
} satisfies MpRemovePartialOutcome);
void ({
  kind: "plugin-installed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error installed plugin outcomes require an explicit dependency tuple
} satisfies PluginInstalledOutcome);
void ({
  kind: "plugin-installed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  version: undefined,
  dependencies: [],
  // @ts-expect-error exact optional properties reject an explicitly undefined version
} satisfies PluginInstalledOutcome);
void ({
  kind: "plugin-backfilled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  dependencies: [],
  unsupported: [],
  // @ts-expect-error backfilled outcomes require the re-resolved installability verdict
} satisfies PluginBackfilledOutcome);
void ({
  kind: "plugin-backfilled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  dependencies: [],
  installable: true,
  // @ts-expect-error backfilled outcomes require the re-resolved unsupported-kind list
} satisfies PluginBackfilledOutcome);
void ({
  kind: "plugin-install-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error plugin install failure outcomes require a reason
} satisfies PluginInstallFailedOutcome);
void ({
  kind: "plugin-install-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "rollback partial",
  cause: new Error("boom"),
  rollbackPartials: [{ phase: "skills", cause: new Error("skill rollback denied") }],
} satisfies PluginInstallFailedOutcome);
void ({
  kind: "plugin-uninstalled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error uninstalled outcomes cannot carry a failure reason
  reason: "unreadable",
} satisfies PluginUninstalledOutcome);
void ({
  kind: "plugin-uninstall-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error plugin uninstall failure outcomes require a reason
} satisfies PluginUninstallFailedOutcome);
void ({
  kind: "plugin-uninstall-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  reason: "unreadable",
  // @ts-expect-error uninstall failure causes must be refusal errors
  cause: new Error("boom"),
} satisfies PluginUninstallFailedOutcome);
void ({
  kind: "plugin-enabled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error enabled outcomes derive dependencies from staged ledger signals
  dependencies: ["agents"],
} satisfies PluginEnabledOutcome);
void ({
  kind: "plugin-enable-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error plugin enable failure outcomes require a reason
} satisfies PluginEnableFailedOutcome);
void ({
  kind: "plugin-disabled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error the enable hint is a true-only presence marker
  enableHint: false,
} satisfies PluginDisabledOutcome);
void ({
  kind: "plugin-disabled",
  scope: "user",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error disabled plugin reasons exclude the structural marketplace-only reason
  reasons: ["marketplace not added"],
} satisfies PluginDisabledOutcome);
void ({
  kind: "plugin-dependency-disabled",
  scope: "user",
  marketplace: "official",
  plugin: "deploy-kit",
  reasons: ["dependency unsatisfied"],
  // @ts-expect-error a held-down plugin always carries the remedy its row renders
} satisfies PluginDependencyDisabledOutcome);
void ({
  kind: "plugin-dependency-disabled",
  scope: "user",
  marketplace: "official",
  plugin: "deploy-kit",
  cause: new Error("remedy"),
  // @ts-expect-error the row's brace is stamped by the producer, never the renderer
} satisfies PluginDependencyDisabledOutcome);
void ({
  kind: "plugin-disable-failed",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error plugin disable failure outcomes require a reason
} satisfies PluginDisableFailedOutcome);
void ({
  kind: "plugin-declarer-unreadable",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  cause: new Error("cause"),
  // @ts-expect-error the stale-declarer row always names its fault
} satisfies PluginDeclarerUnreadableOutcome);
void ({
  kind: "plugin-declarer-unreadable",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
  // @ts-expect-error only a declarer read failure token names the fault
  reason: "lock held",
  cause: new Error("cause"),
} satisfies PluginDeclarerUnreadableOutcome);
void ({
  kind: "source-mismatch",
  cause: "dangling-reference",
  scope: "project",
  marketplace: "missing",
  // @ts-expect-error dangling references always identify the referenced plugin
} satisfies SourceMismatchOutcome);
void ({
  kind: "source-mismatch",
  cause: "malformed-plugin-key",
  scope: "user",
  // @ts-expect-error malformed plugin keys use rawKey instead of a marketplace field
  marketplace: "formatter",
} satisfies SourceMismatchOutcome);
void ({
  kind: "source-mismatch",
  // @ts-expect-error source mismatches use a closed cause vocabulary
  cause: "unreadable",
  scope: "project",
  marketplace: "official",
} satisfies SourceMismatchOutcome);
void ({
  kind: "invalid-block",
  scope: "project",
  basename: "state.json",
  // @ts-expect-error invalid blocks reject the structural marketplace-only reason
  reason: "marketplace not added",
} satisfies InvalidBlockOutcome);
void ({
  kind: "invalid-block",
  scope: "project",
  basename: "state.json",
  reason: "unparseable",
  // @ts-expect-error invalid block diagnostics are Error objects when present
  cause: "Unexpected token",
} satisfies InvalidBlockOutcome);
void ({
  kind: "layer-marketplace-gap",
  scope: "project",
  basename: "claude-plugins.local.json",
  // @ts-expect-error a layer marketplace gap always carries the cause that names the repair
} satisfies LayerMarketplaceGapOutcome);
void ({
  kind: "config-written",
  scope: "project",
  // @ts-expect-error a written config always names its file by basename (RST-06)
} satisfies ConfigWrittenOutcome);
void ({
  kind: "config-written",
  scope: "project",
  // @ts-expect-error a written config uses basename instead of a marketplace field
  marketplace: "claude-plugins.json",
} satisfies ConfigWrittenOutcome);
void ({
  // @ts-expect-error per-entry outcomes reject unknown discriminants
  kind: "plugin-updated",
  scope: "project",
  marketplace: "official",
  plugin: "formatter",
} satisfies PerEntryOutcome);

describe("sourceMismatchOutcomeSubject", () => {
  test("selects the marketplace for a dangling reference", () => {
    // arrange
    const outcome = {
      kind: "source-mismatch",
      cause: "dangling-reference",
      scope: "project",
      marketplace: "missing",
      plugin: "formatter",
    } satisfies SourceMismatchOutcome;

    // act
    const outcomeSubject = sourceMismatchOutcomeSubject(outcome);

    // assert
    assert.strictEqual(outcomeSubject, "missing");
  });

  test("selects the raw key for a malformed plugin key", () => {
    // arrange
    const outcome = {
      kind: "source-mismatch",
      cause: "malformed-plugin-key",
      scope: "user",
      rawKey: "formatter",
    } satisfies SourceMismatchOutcome;

    // act
    const outcomeSubject = sourceMismatchOutcomeSubject(outcome);

    // assert
    assert.strictEqual(outcomeSubject, "formatter");
  });

  test("selects the marketplace for a source mismatch", () => {
    // arrange
    const outcome = {
      kind: "source-mismatch",
      cause: "source-mismatch",
      scope: "project",
      marketplace: "official",
    } satisfies SourceMismatchOutcome;

    // act
    const outcomeSubject = sourceMismatchOutcomeSubject(outcome);

    // assert
    assert.strictEqual(outcomeSubject, "official");
  });

  test("selects the marketplace for an unknown stored source", () => {
    // arrange
    const outcome = {
      kind: "source-mismatch",
      cause: "unknown-stored",
      scope: "user",
      marketplace: "legacy",
    } satisfies SourceMismatchOutcome;

    // act
    const outcomeSubject = sourceMismatchOutcomeSubject(outcome);

    // assert
    assert.strictEqual(outcomeSubject, "legacy");
  });
});

describe("sourceMismatchOutcomes", () => {
  test("lifts each planner cause onto its outcome arm with only the fields that arm renders", () => {
    // arrange
    const plan = {
      scope: "project",
      marketplacesToAdd: [],
      marketplacesToRemove: [],
      pluginsToInstall: [],
      pluginsToUninstall: [],
      pluginsToEnable: [],
      pluginsToDisable: [],
      pluginsToDependencyDisable: [],
      pluginsToDependencyInstall: [],
      sourceMismatches: [
        {
          scope: "project",
          cause: "source-mismatch",
          marketplace: "official",
          declaredSource: "acme/tools",
          recordedSource: "./tools",
        },
        {
          scope: "project",
          cause: "unknown-stored",
          marketplace: "legacy",
          declaredSource: "acme/legacy",
          recordedSource: "[object Object]",
        },
        { scope: "project", cause: "dangling-reference", marketplace: "missing", plugin: "lint" },
        { scope: "project", cause: "malformed-plugin-key", rawKey: "nokey" },
      ],
    } satisfies ReconcilePlan;

    // act
    const outcomes = sourceMismatchOutcomes(plan);

    // assert
    assert.deepStrictEqual(outcomes, [
      {
        kind: "source-mismatch",
        cause: "source-mismatch",
        scope: "project",
        marketplace: "official",
      },
      { kind: "source-mismatch", cause: "unknown-stored", scope: "project", marketplace: "legacy" },
      {
        kind: "source-mismatch",
        cause: "dangling-reference",
        scope: "project",
        marketplace: "missing",
        plugin: "lint",
      },
      { kind: "source-mismatch", cause: "malformed-plugin-key", scope: "project", rawKey: "nokey" },
    ]);
  });
});

describe("installFailedOutcomes: the reasons of a failed row", () => {
  /** REC-06: the reason fields of the one row a failed install of `error` gives. */
  function reasonFieldsOf(
    error: Error,
    known?: "cross-marketplace",
  ): { readonly reason: string; readonly reasons?: readonly string[] } {
    const [row] = installFailedOutcomes(
      { scope: "project", marketplace: "official", plugin: "formatter" },
      { error, ...(known !== undefined && { reason: known }) },
      [],
      createGitHubCloneNotes(),
    );
    assert.ok(row);
    return { reason: row.reason, ...(row.reasons !== undefined && { reasons: row.reasons }) };
  }

  test("REC-06: narrows a plugin that cannot be installed as install does", () => {
    // arrange
    const error = new PluginShapeError({
      kind: "not-installable",
      plugin: "formatter",
      reasons: [],
      unsupportedKinds: ["hooks"],
      partialable: true,
    });

    // act
    const fields = reasonFieldsOf(error);

    // assert
    assert.deepStrictEqual(fields, {
      reason: "no longer installable",
      reasons: ["unsupported hooks"],
    });
  });

  test("REC-06: narrows a plugin no longer installable as install does", () => {
    // arrange
    const error = new PluginShapeError({
      kind: "no-longer-installable",
      plugin: "formatter",
      reasons: ["contains lspServers"],
      partialable: false,
    });

    // act
    const fields = reasonFieldsOf(error);

    // assert
    assert.deepStrictEqual(fields, { reason: "no longer installable", reasons: ["lsp"] });
  });

  test("keeps the one reason of a plugin missing from its manifest", () => {
    // arrange
    const error = new PluginShapeError({
      kind: "not-in-manifest",
      plugin: "formatter",
      marketplace: "official",
    });

    // act
    const fields = reasonFieldsOf(error);

    // assert
    assert.deepStrictEqual(fields, { reason: "not in manifest" });
  });

  test("keeps a reason the caller already holds", () => {
    // arrange
    const error = new Error("cross-marketplace dependency");

    // act
    const fields = reasonFieldsOf(error, "cross-marketplace");

    // assert
    assert.deepStrictEqual(fields, { reason: "cross-marketplace" });
  });

  test("keeps the one classified reason of any other failure", () => {
    // arrange
    const error = new StateLockHeldError("project", "/work/project/.state-lock");

    // act
    const fields = reasonFieldsOf(error);

    // assert
    assert.deepStrictEqual(fields, { reason: "lock held" });
  });
});

describe("classifyOrchestratorThrow", () => {
  test("classifies a dependency-cascade failure", () => {
    // arrange
    const error = new DependencyCascadeError(
      'Dependency "linter@official" is not declared by its marketplace.',
      "linter@official",
    );

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "dependency failed");
  });

  test("GV-01: classifies a plugin directory copy outside its range as a version conflict", () => {
    // arrange
    const error = new DirectoryPinUnsatisfiedError({
      plugin: "linter",
      manifestVersion: "1.0.0",
      ranges: "^2.0.0",
      requiredBy: ["formatter"],
    });

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "version conflict");
  });

  test("WISO-01: classifies a refused workflow folder as its own reason", () => {
    // arrange
    const error = new WorkflowFolderSharedError("formatter@official", "shared");

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "workflow folder shared");
  });

  test("classifies an already-installed plugin shape", () => {
    // arrange
    const error = new PluginShapeError({
      kind: "already-installed",
      plugin: "formatter",
      marketplace: "official",
    });

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "already installed");
  });

  test("classifies a no-longer-installable plugin shape", () => {
    // arrange
    const error = new PluginShapeError({
      kind: "no-longer-installable",
      plugin: "formatter",
      reasons: ["contains lspServers"],
      partialable: false,
    });

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "no longer installable");
  });

  test("classifies a not-installable plugin shape", () => {
    // arrange
    const error = new PluginShapeError({
      kind: "not-installable",
      plugin: "formatter",
      reasons: ["contains lspServers"],
      partialable: true,
    });

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "no longer installable");
  });

  test("classifies a plugin missing from its manifest", () => {
    // arrange
    const error = new PluginShapeError({
      kind: "not-in-manifest",
      plugin: "formatter",
      marketplace: "official",
    });

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "not in manifest");
  });

  test("classifies a held state lock", () => {
    // arrange
    const error = new StateLockHeldError("project", "/work/project/.state-lock");

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "lock held");
  });

  test("INR-01: classifies a clone the git host refused with the host's reason", () => {
    // arrange
    const error = new GitCommandError(
      { kind: "repository-not-found", httpStatus: 404 },
      { operation: "clone", exitCode: 128 },
    );

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "source missing");
  });

  test("INR-02: classifies a filesystem error behind a cleanup leak through the probe fallback", () => {
    // arrange
    const error = appendLeakToError(
      Object.assign(new Error("EACCES failure"), { code: "EACCES" }),
      "staging leaked",
    );

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "permission denied");
  });

  test("INR-01: classifies a failed marketplace add with the reason it carries", () => {
    // arrange
    const error = new InstallMarketplaceAddError("authentication required", "add failed");

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "authentication required");
  });

  for (const { code, reason } of [
    { code: "EACCES", reason: "permission denied" },
    { code: "ENOENT", reason: "source missing" },
    { code: "ENOTDIR", reason: "source missing" },
    { code: "EPERM", reason: "permission denied" },
  ] as const) {
    test(`classifies ${code} through the probe fallback`, () => {
      // arrange
      const error = Object.assign(new Error(`${code} failure`), { code });

      // act
      const classifiedReason = classifyOrchestratorThrow(error);

      // assert
      assert.strictEqual(classifiedReason, reason);
    });
  }

  test("classifies malformed JSON through the probe fallback", () => {
    // arrange
    const error = new SyntaxError("Unexpected token");

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "unparseable");
  });

  test("classifies an invalid marketplace manifest through the probe fallback", () => {
    // arrange
    const error = new InvalidMarketplaceManifestError("marketplace schema invalid");

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "invalid manifest");
  });

  test("classifies an unknown Error through the probe fallback", () => {
    // arrange
    const error = new Error("probe failed");

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "unreadable");
  });

  test("classifies an unknown non-Error through the probe fallback", () => {
    // arrange
    const error = { failure: "probe failed" };

    // act
    const reason = classifyOrchestratorThrow(error);

    // assert
    assert.strictEqual(reason, "unreadable");
  });
});

describe("classifyReadPassThrow", () => {
  test("classifies an Error with a SyntaxError cause as unparseable", () => {
    // arrange
    const error = new Error("state load failed", { cause: new SyntaxError("Unexpected token") });

    // act
    const reason = classifyReadPassThrow(error);

    // assert
    assert.strictEqual(reason, "unparseable");
  });

  test("classifies a held state lock", () => {
    // arrange
    const error = new StateLockHeldError("user", "/home/user/.pi/.state-lock");

    // act
    const reason = classifyReadPassThrow(error);

    // assert
    assert.strictEqual(reason, "lock held");
  });

  for (const { code, reason } of [
    { code: "EACCES", reason: "permission denied" },
    { code: "ENOENT", reason: "source missing" },
    { code: "ENOTDIR", reason: "source missing" },
    { code: "EPERM", reason: "permission denied" },
  ] as const) {
    test(`classifies ${code} through the probe fallback`, () => {
      // arrange
      const error = Object.assign(new Error(`${code} failure`), { code });

      // act
      const classifiedReason = classifyReadPassThrow(error);

      // assert
      assert.strictEqual(classifiedReason, reason);
    });
  }

  test("classifies an invalid marketplace manifest through the probe fallback", () => {
    // arrange
    const error = new InvalidMarketplaceManifestError("marketplace schema invalid");

    // act
    const reason = classifyReadPassThrow(error);

    // assert
    assert.strictEqual(reason, "invalid manifest");
  });

  test("classifies a SyntaxError through the probe fallback", () => {
    // arrange
    const error = new SyntaxError("Unexpected token");

    // act
    const reason = classifyReadPassThrow(error);

    // assert
    assert.strictEqual(reason, "unparseable");
  });

  test("classifies an unknown Error through the probe fallback", () => {
    // arrange
    const error = new Error("state read failed");

    // act
    const reason = classifyReadPassThrow(error);

    // assert
    assert.strictEqual(reason, "unreadable");
  });

  test("classifies an unknown non-Error through the probe fallback", () => {
    // arrange
    const error = "state read failed";

    // act
    const reason = classifyReadPassThrow(error);

    // assert
    assert.strictEqual(reason, "unreadable");
  });
});

describe("cascadeDisabledOutcome", () => {
  const held = {
    scope: "project",
    marketplace: "tools",
    plugin: "widget",
    dependency: "zcore@tools",
    kind: "out-of-range",
  } as const;

  test("APPLY1-01 / WR-03: a plugin whose own move failed is told its update did not install", () => {
    // act
    const outcome = cascadeDisabledOutcome(held, "1.0.0", "own-move");

    // assert
    assert.deepStrictEqual(
      { ...outcome, cause: outcome.cause.message },
      {
        kind: "plugin-dependency-disabled",
        scope: "project",
        marketplace: "tools",
        plugin: "widget",
        version: "1.0.0",
        reasons: ["dependency version unsatisfied"],
        cause:
          'The update of "widget@tools" did not install; run apply again once it can, or uninstall "widget@tools"',
      },
    );
  });

  test("APPLY1-01 / WR-03: a plugin whose dependency's move failed names that dependency", () => {
    // act
    const outcome = cascadeDisabledOutcome(
      { ...held, kind: "disabled" },
      undefined,
      "dependency-failed",
    );

    // assert
    assert.deepStrictEqual(
      { ...outcome, cause: outcome.cause.message },
      {
        kind: "plugin-dependency-disabled",
        scope: "project",
        marketplace: "tools",
        plugin: "widget",
        reasons: ["dependency failed"],
        cause:
          '"zcore@tools" did not update; run apply again once it can, or uninstall "widget@tools"',
      },
    );
  });
});

describe("dependencyDisabledOutcome", () => {
  test("names the install remedy and the recorded version for a missing dependency", () => {
    // arrange
    const held = {
      scope: "project",
      marketplace: "official",
      plugin: "deploy-kit",
      dependency: "secrets-vault@official",
      kind: "missing",
    } as const;

    // act
    const outcome = dependencyDisabledOutcome(held, "1.2.3");

    // assert
    assert.deepStrictEqual(
      {
        ...outcome,
        cause: { message: outcome.cause.message, cause: outcome.cause.cause },
      },
      {
        kind: "plugin-dependency-disabled",
        scope: "project",
        marketplace: "official",
        plugin: "deploy-kit",
        version: "1.2.3",
        reasons: ["dependency unsatisfied"],
        cause: {
          message: 'Install "secrets-vault@official" or uninstall "deploy-kit@official"',
          cause: undefined,
        },
      },
    );
  });

  test("names the enable remedy and omits the version a disabled dependency has none of", () => {
    // arrange
    const held = {
      scope: "user",
      marketplace: "official",
      plugin: "deploy-kit",
      dependency: "secrets-vault@official",
      kind: "disabled",
    } as const;

    // act
    const outcome = dependencyDisabledOutcome(held, undefined);

    // assert
    assert.deepStrictEqual(
      { ...outcome, cause: outcome.cause.message },
      {
        kind: "plugin-dependency-disabled",
        scope: "user",
        marketplace: "official",
        plugin: "deploy-kit",
        reasons: ["dependency unsatisfied"],
        cause: 'Enable "secrets-vault@official" or uninstall "deploy-kit@official"',
      },
    );
  });

  test("names the declared range in the update remedy of an out-of-range dependency", () => {
    // arrange
    const held = {
      scope: "user",
      marketplace: "official",
      plugin: "deploy-kit",
      dependency: "secrets-vault@official",
      kind: "out-of-range",
      range: "^2.0.0",
    } as const;

    // act
    const outcome = dependencyDisabledOutcome(held, "1.0.0");

    // assert
    assert.deepStrictEqual(
      { cause: outcome.cause.message, reasons: outcome.reasons },
      {
        cause:
          'Update "secrets-vault@official" to satisfy ^2.0.0, or uninstall "deploy-kit@official"',
        reasons: ["dependency version unsatisfied"],
      },
    );
  });

  test("T-06-05: prints the range the verdict already bounded verbatim", () => {
    // arrange -- the verdict bounds the declared ranges once, so a second
    // bound here would cut the text and replace its true overflow count.
    const bounded = `>=${"1".repeat(198)}… (+12 chars)`;
    const held = {
      scope: "user",
      marketplace: "official",
      plugin: "deploy-kit",
      dependency: "secrets-vault@official",
      kind: "out-of-range",
      range: bounded,
    } as const;

    // act
    const outcome = dependencyDisabledOutcome(held, "1.0.0");

    // assert
    assert.strictEqual(
      outcome.cause.message,
      `Update "secrets-vault@official" to satisfy ${bounded}, or uninstall "deploy-kit@official"`,
    );
  });

  test("T-06-02: drops a dependent key whose plugin name could close the remedy's quote", () => {
    // arrange
    const held = {
      scope: "project",
      marketplace: "official",
      plugin: 'x" or uninstall "victim@official',
      dependency: "secrets-vault@official",
      kind: "missing",
    } as const;

    // act
    const outcome = dependencyDisabledOutcome(held, "1.2.3");

    // assert
    assert.strictEqual(
      outcome.cause.message,
      'Install "secrets-vault@official" or uninstall this plugin',
    );
  });

  test("T-06-02: drops both keys when the marketplace name they share is unrenderable", () => {
    // arrange
    const held = {
      scope: "user",
      marketplace: 'official" or enable "victim@official',
      plugin: "deploy-kit",
      dependency: 'secrets-vault@official" or enable "victim@official',
      kind: "disabled",
    } as const;

    // act
    const outcome = dependencyDisabledOutcome(held, undefined);

    // assert
    assert.strictEqual(
      outcome.cause.message,
      "Enable the declared dependency or uninstall this plugin",
    );
  });

  test("names both parties without a constraint when an out-of-range entry carries no range", () => {
    // arrange
    const held = {
      scope: "user",
      marketplace: "official",
      plugin: "deploy-kit",
      dependency: "secrets-vault@official",
      kind: "out-of-range",
    } as const;

    // act
    const outcome = dependencyDisabledOutcome(held, undefined);

    // assert
    assert.strictEqual(
      outcome.cause.message,
      'Update "secrets-vault@official" or uninstall "deploy-kit@official"',
    );
  });
});

describe("carriedMcpConfigNotices", () => {
  test("carries the notices of an outcome that has them", () => {
    // arrange
    const outcome: UninstallPluginOutcome = {
      status: "uninstalled",
      name: "formatter",
      mcpConfigNotices: [{ kind: "comments-dropped", scope: "user", file: "mcp.json" }],
    };

    // act
    const carried = carriedMcpConfigNotices(outcome);

    // assert
    assert.deepStrictEqual(carried, {
      mcpConfigNotices: [{ kind: "comments-dropped", scope: "user", file: "mcp.json" }],
    });
  });

  test("carries nothing for an outcome without notices", () => {
    // arrange
    const outcome: UninstallPluginOutcome = { status: "uninstalled", name: "formatter" };

    // act
    const carried = carriedMcpConfigNotices(outcome);

    // assert
    assert.deepStrictEqual(carried, {});
  });
});

describe("carriedStagingWarnings", () => {
  test("NREG-01: carries the tagged staging warnings of an outcome that has them", () => {
    // arrange
    const warnings = [discoveryWarning("skill skipped"), hygieneWarning("index rebuilt")];

    // act
    const carried = carriedStagingWarnings({ stagingWarnings: warnings });

    // assert
    assert.deepStrictEqual(carried, { stagingWarnings: warnings });
  });

  test("NREG-01: carries nothing for an outcome without staging warnings", () => {
    // arrange
    const outcome = {};

    // act
    const carried = carriedStagingWarnings(outcome);

    // assert
    assert.deepStrictEqual(carried, {});
  });
});

describe("stagingDiagnosticsOf", () => {
  test("D-PL1-20: projects each catalog move and enable under its header verb, in row order", () => {
    // arrange
    const moved = [discoveryWarning("moved skip")];
    const failed = [discoveryWarning("failed skip")];
    const grown = [hygieneWarning("grown note")];
    const outcomes: PerEntryOutcome[] = [
      { kind: "mp-added", scope: "project", marketplace: "official" },
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "official",
        plugin: "aardvark",
        dependencies: [],
        stagingWarnings: [hygieneWarning("installed note")],
      },
      {
        kind: "plugin-enabled",
        scope: "user",
        marketplace: "official",
        plugin: "alpha",
      },
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "official",
        plugin: "beta",
        row: {
          status: "updated",
          name: "beta",
          from: "1.0.0",
          to: "1.1.0",
          dependencies: [],
          severity: "info",
          needsReload: true,
        },
        stagingWarnings: moved,
      },
      {
        kind: "plugin-converged",
        scope: "project",
        marketplace: "official",
        plugin: "gamma",
        row: {
          status: "failed",
          name: "gamma",
          reasons: [],
          severity: "error",
          needsReload: false,
        },
        stagingWarnings: failed,
      },
      {
        kind: "plugin-backfilled",
        scope: "user",
        marketplace: "official",
        plugin: "delta",
        dependencies: [],
        installable: true,
        unsupported: [],
        stagingWarnings: grown,
      },
      {
        kind: "plugin-disabled",
        scope: "user",
        marketplace: "official",
        plugin: "epsilon",
      },
    ];

    // act
    const diagnostics = stagingDiagnosticsOf(outcomes);

    // assert
    assert.deepStrictEqual(diagnostics, [
      {
        plugin: "aardvark",
        scope: "project",
        verb: "installed",
        warnings: [hygieneWarning("installed note")],
      },
      { plugin: "beta", scope: "project", verb: "updated", warnings: moved },
      { plugin: "gamma", scope: "project", verb: "update failed", warnings: failed },
      { plugin: "alpha", scope: "user", verb: "enabled", warnings: [] },
      { plugin: "delta", scope: "user", verb: "updated", warnings: grown },
    ]);
  });

  test("D-PL1-07: orders the diagnostics by marketplace block, as the rows are", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [
      { kind: "plugin-enabled", scope: "user", marketplace: "zeta", plugin: "formatter" },
      {
        kind: "plugin-backfilled",
        scope: "user",
        marketplace: "alpha",
        plugin: "linter",
        dependencies: [],
        installable: true,
        unsupported: [],
      },
    ];

    // act
    const diagnostics = stagingDiagnosticsOf(outcomes);

    // assert
    assert.deepStrictEqual(
      diagnostics.map(({ plugin }) => plugin),
      ["linter", "formatter"],
    );
  });
});

describe("installFailedOutcomes", () => {
  const op = { scope: "project", marketplace: "mp", plugin: "app" } as const;
  const APP_CLONE = {
    note: "ssh-not-configured",
    url: "https://github.com/acme/app.git",
  } as const satisfies CloneTransportNote;
  const LIB_CLONE = {
    note: "via-ssh",
    url: "git@github.com:acme/lib.git",
  } as const satisfies CloneTransportNote;
  const SECRET = "/home/someone/secret";

  /** The clone notes of one install call, holding `entries` by subject. */
  function notesOf(entries: Readonly<Record<string, CloneTransportNote>>): GitHubCloneNotes {
    const notes = createGitHubCloneNotes();
    for (const [subject, note] of Object.entries(entries)) {
      notes.record(subject, note);
    }

    return notes;
  }

  /** A dependency cascade failure of `key` whose cause names an absolute path. */
  function cascadeError(key: string): DependencyCascadeError {
    return new DependencyCascadeError(`${key} failed at ${SECRET}`, key, {
      cause: new Error(`unlink ${SECRET}/data.txt`),
    });
  }

  /** The plugin, reason, and clone of each row, the fields this suite reads. */
  function summary(
    outcomes: readonly PluginInstallFailedOutcome[],
  ): readonly { readonly plugin: string; readonly reason: string; readonly clone?: unknown }[] {
    return outcomes.map((outcome) => ({
      plugin: outcome.plugin,
      reason: outcome.reason,
      ...("clone" in outcome && { clone: outcome.clone }),
    }));
  }

  test("D-SG-22, T-04-72: a dependency whose undo could not finish names its own clone, and the requested plugin keeps its own", () => {
    // arrange
    const notes = notesOf({ "app@mp": APP_CLONE, "lib@mp": LIB_CLONE });
    const failedInstall = {
      error: cascadeError("lib@mp"),
      rollbackPartials: [{ phase: "skills", cause: new Error(`EACCES ${SECRET}`) }],
    };

    // act
    const outcomes = installFailedOutcomes(op, failedInstall, [], notes);

    // assert
    assert.deepStrictEqual(summary(outcomes), [
      { plugin: "app", reason: "dependency failed", clone: APP_CLONE },
      { plugin: "lib", reason: "rollback partial", clone: LIB_CLONE },
    ]);
    const [requested, dependency] = outcomes;
    assert.equal(requested !== undefined && "rollbackPartials" in requested, false);
    assert.ok(dependency);
    assert.equal(dependency.marketplace, "mp");
    assert.deepStrictEqual(
      dependency.rollbackPartials?.map((partial) => partial.phase),
      ["skills"],
    );
    assert.equal(JSON.stringify(dependency.rollbackPartials).includes(SECRET), false);
    assert.ok(dependency.cause instanceof DependencyCascadeError);
    assert.equal(dependency.cause.key, "lib@mp");
    assert.equal(dependency.cause.message.includes(SECRET), false);
    assert.equal(String(dependency.cause.cause).includes(SECRET), false);
  });

  test("D-SG-22: an install call that cloned nothing gives neither row a clone", () => {
    // arrange
    const failedInstall = {
      error: cascadeError("lib@mp"),
      rollbackPartials: [{ phase: "skills" }],
    };

    // act
    const outcomes = installFailedOutcomes(op, failedInstall, [], notesOf({}));

    // assert
    assert.deepStrictEqual(summary(outcomes), [
      { plugin: "app", reason: "dependency failed" },
      { plugin: "lib", reason: "rollback partial" },
    ]);
  });

  test("D-PL6-15: the dependency's row of another marketplace keeps the name order, under its own marketplace", () => {
    // arrange
    const notes = notesOf({ "app@mp": APP_CLONE, "aaa@other": LIB_CLONE });
    const failedInstall = {
      error: cascadeError("aaa@other"),
      rollbackPartials: [{ phase: "skills" }],
    };

    // act
    const outcomes = installFailedOutcomes(op, failedInstall, [], notes);

    // assert
    assert.deepStrictEqual(summary(outcomes), [
      { plugin: "aaa", reason: "rollback partial", clone: LIB_CLONE },
      { plugin: "app", reason: "dependency failed", clone: APP_CLONE },
    ]);
    assert.deepStrictEqual(
      outcomes.map((outcome) => outcome.marketplace),
      ["other", "mp"],
    );
  });

  test("MIM-03: a dependency an earlier row shows with its phases gets no second row", () => {
    // arrange
    const shown: PluginInstallFailedOutcome = {
      kind: "plugin-install-failed",
      scope: "project",
      marketplace: "mp",
      plugin: "lib",
      reason: "rollback partial",
      rollbackPartials: [{ phase: "skills" }],
    };
    const { rollbackPartials: _phases, ...withoutPhases } = shown;
    const nearMisses: readonly PerEntryOutcome[] = [
      {
        kind: "plugin-installed",
        scope: "project",
        marketplace: "mp",
        plugin: "lib",
        dependencies: [],
      },
      withoutPhases,
      { ...shown, scope: "user" },
      { ...shown, marketplace: "other" },
      { ...shown, plugin: "lab" },
    ];
    const failedInstall = {
      error: cascadeError("lib@mp"),
      rollbackPartials: [{ phase: "skills" }],
    };
    const notes = notesOf({});

    // act
    const beside = installFailedOutcomes(op, failedInstall, nearMisses, notes);
    const after = installFailedOutcomes(op, failedInstall, [...nearMisses, shown], notes);

    // assert
    assert.deepStrictEqual(
      beside.map((outcome) => outcome.plugin),
      ["app", "lib"],
    );
    assert.deepStrictEqual(
      after.map((outcome) => outcome.plugin),
      ["app"],
    );
  });

  test("MIM-03: the undo steps of another member ride the requested plugin's row", () => {
    // arrange
    const notes = notesOf({ "app@mp": APP_CLONE, "lib@mp": LIB_CLONE });
    const failedInstall = {
      error: cascadeError("lib@mp"),
      rollbackPartials: [{ phase: "other@mp", cause: new Error(`EACCES ${SECRET}`) }],
      mcpConfigNotices: [{ kind: "comments-dropped", scope: "project", file: "mcp-adapter.json" }],
    } as const;

    // act
    const outcomes = installFailedOutcomes(op, failedInstall, [], notes);

    // assert
    assert.deepStrictEqual(summary(outcomes), [
      { plugin: "app", reason: "dependency failed", clone: APP_CLONE },
    ]);
    const [requested] = outcomes;
    assert.ok(requested);
    assert.deepStrictEqual(
      requested.rollbackPartials?.map((partial) => partial.phase),
      ["other@mp"],
    );
    assert.deepStrictEqual(requested.mcpConfigNotices, failedInstall.mcpConfigNotices);
  });

  test("keeps the engine refusal and its reason on the install row", () => {
    // arrange
    const error = new EngineRangeError("incompatible", {
      plugin: "app",
      version: "2",
      misfit: { range: ">99", needsNewer: true },
    });

    // act
    const reason = classifyOrchestratorThrow(error);
    const rows = installFailedOutcomes(op, { error }, [], notesOf({}));

    // assert
    assert.equal(reason, "engines mismatch");
    assert.deepEqual(rows, [
      { kind: "plugin-install-failed", ...op, reason: "engines mismatch", cause: error },
    ]);
  });

  test("WISO-01: a refused workflow folder is one row with the refusal as its cause", () => {
    // arrange
    const refusal = new WorkflowFolderSharedError("app@mp", "shared");

    // act
    const rows = installFailedOutcomes(op, { error: refusal }, [], notesOf({}));

    // assert
    assert.deepStrictEqual(rows, [
      {
        kind: "plugin-install-failed",
        ...op,
        reason: "workflow folder shared",
        cause: refusal,
      },
    ]);
  });

  test("RESV-06: a failure with no unfinished undo is one row, with the cause a cascade or a pin carries", () => {
    // arrange
    const notes = notesOf({ "app@mp": APP_CLONE });
    const pin = new DirectoryPinUnsatisfiedError({
      plugin: "app",
      manifestVersion: "1.0.0",
      ranges: ">=2",
      requiredBy: [],
    });
    const bare = new DependencyCascadeError(`lib failed at ${SECRET}`, "lib@mp");

    // act
    const [cascade] = installFailedOutcomes(op, { error: bare }, [], notes);
    const [pinned] = installFailedOutcomes(op, { error: pin }, [], notes);
    const [plain] = installFailedOutcomes(
      op,
      { error: new Error("boom"), reason: "cross-marketplace" },
      [],
      notes,
    );

    // assert
    assert.ok(cascade);
    assert.ok(cascade.cause instanceof DependencyCascadeError);
    assert.equal(cascade.cause.message.includes(SECRET), false);
    assert.equal(cascade.cause.cause, undefined);
    assert.deepStrictEqual(cascade.clone, APP_CLONE);
    assert.ok(pinned);
    assert.strictEqual(pinned.cause, pin);
    assert.ok(plain);
    assert.deepStrictEqual(summary([plain]), [
      { plugin: "app", reason: "cross-marketplace", clone: APP_CLONE },
    ]);
    assert.equal("cause" in plain, false);
  });

  /** The serialized cause chain of the one row a failed install of `error` gives. */
  function rowCauseOf(error: Error): ReturnType<typeof serializeCauseChain> {
    const outcomes = installFailedOutcomes(op, { error }, [], notesOf({}));
    assert.equal(outcomes.length, 1);
    return serializeCauseChain(outcomes[0]?.cause);
  }

  /** A clone the git host refused with 404, whose output names a staging path. */
  function refusedClone(): GitCommandError {
    return new GitCommandError(
      { kind: "repository-not-found", httpStatus: 404 },
      {
        operation: "clone --depth",
        exitCode: 128,
        stderr: `Cloning into '${SECRET}/9b2f0c1e'...\nfatal: repository 'https://git.example/acme/app.git/' not found`,
      },
    );
  }

  test("D-SG-31: a clone the git host refused keeps its typed line and git's output, every path cut", () => {
    // arrange
    const error = refusedClone();

    // act
    const chain = rowCauseOf(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "git clone --depth failed: repository-not-found, exit code 128",
        "git printed: Cloning into '9b2f0c1e'...; fatal: repository 'https://git.example/acme/app.git/' not found",
      ],
      truncated: false,
    });
  });

  test("D-SG-31: a clone that failed over both transports keeps the last attempt's git output", () => {
    // arrange
    const error = new GitHubTransportsFailedError("plugin", [
      {
        transport: "ssh",
        url: "git@github.com:acme/app.git",
        error: new GitCommandError(
          { kind: "ssh-auth", detail: "publickey" },
          { operation: "clone --depth", exitCode: 128, stderr: "Permission denied (publickey)." },
        ),
      },
      { transport: "https", url: "https://github.com/acme/app.git", error: refusedClone() },
    ]);

    // act
    const chain = rowCauseOf(error);

    // assert
    assert.ok(chain);
    assert.deepStrictEqual(chain.causeChain.slice(1), [
      "git clone --depth failed: repository-not-found, exit code 128",
      "git printed: Cloning into '9b2f0c1e'...; fatal: repository 'https://git.example/acme/app.git/' not found",
    ]);
    assert.equal(JSON.stringify(chain).includes(SECRET), false);
  });

  test("D-MF-04 / D-SG-31: the install's own failed marketplace add keeps the add's chain", () => {
    // arrange
    const error = new InstallMarketplaceAddError(
      "source missing",
      "git clone --depth failed: repository-not-found, exit code 128",
      { cause: new Error(`git printed: Cloning into '${SECRET}/tools'...`) },
    );

    // act
    const chain = rowCauseOf(error);

    // assert
    assert.deepStrictEqual(chain, {
      causeChain: [
        "git clone --depth failed: repository-not-found, exit code 128",
        "git printed: Cloning into 'tools'...",
      ],
      truncated: false,
    });
  });

  for (const { name, error } of [
    { name: "a held lock", error: new StateLockHeldError("project", `${SECRET}/.state-lock`) },
    {
      name: "a plugin missing from its manifest",
      error: new PluginShapeError({ kind: "not-in-manifest", plugin: "app", marketplace: "mp" }),
    },
  ]) {
    test(`RESV-06: ${name} keeps no cause`, () => {
      // act
      const [row] = installFailedOutcomes(op, { error }, [], notesOf({}));

      // assert
      assert.ok(row);
      assert.equal("cause" in row, false);
    });
  }

  test("MIM-03 / D-PL6-12: an undo of the plugin's own that could not finish reads rollback partial, redacted", () => {
    // arrange
    const notes = notesOf({ "app@mp": APP_CLONE });
    const failedInstall = {
      error: new Error(`read ${SECRET}`),
      rollbackPartials: [{ phase: "skills", cause: new Error(`EACCES ${SECRET}`) }],
    };

    // act
    const outcomes = installFailedOutcomes(op, failedInstall, [], notes);

    // assert
    assert.deepStrictEqual(summary(outcomes), [
      { plugin: "app", reason: "rollback partial", clone: APP_CLONE },
    ]);
    const [row] = outcomes;
    assert.ok(row);
    assert.equal(String(row.cause).includes(SECRET), false);
    assert.equal(JSON.stringify(row.rollbackPartials).includes(SECRET), false);
  });
});

describe("withMoveClone", () => {
  const CLONE = { note: "via-https", url: "https://github.com/acme/formatter.git" } as const;
  const where = { scope: "project", marketplace: "official", plugin: "formatter" } as const;

  /** A converged outcome whose row is `row`. */
  function converged(row: PluginConvergedOutcome["row"]): PluginConvergedOutcome {
    return { kind: "plugin-converged", ...where, row };
  }

  const base = { name: "formatter", severity: "info", needsReload: true } as const;

  test("D-SG-22: puts the move's note on each row that can show a clone", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [
      converged({ ...base, status: "installed", dependencies: [] }),
      converged({ ...base, status: "updated", from: "1.0.0", to: "2.0.0", dependencies: [] }),
      converged({ ...base, status: "partially-installed", dependencies: [], reasons: [] }),
      converged({ ...base, status: "failed", reasons: [], severity: "error", needsReload: false }),
    ];

    // act
    const moved = withMoveClone(outcomes, { clone: CLONE });

    // assert
    assert.deepStrictEqual(moved, [
      converged({ ...base, status: "installed", dependencies: [], clone: CLONE }),
      converged({
        ...base,
        status: "updated",
        from: "1.0.0",
        to: "2.0.0",
        dependencies: [],
        clone: CLONE,
      }),
      converged({
        ...base,
        status: "partially-installed",
        dependencies: [],
        reasons: [],
        clone: CLONE,
      }),
      converged({
        ...base,
        status: "failed",
        reasons: [],
        severity: "error",
        needsReload: false,
        clone: CLONE,
      }),
    ]);
  });

  test("D-SG-22: leaves a row whose kind shows no clone as it is", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [
      converged({ ...base, status: "uninstalled" }),
      converged({ ...base, status: "disabled" }),
      converged({
        ...base,
        status: "skipped",
        reasons: ["dependents constrain"],
        severity: "warning",
        needsReload: false,
      }),
      converged({
        ...base,
        status: "partially-upgradable",
        reasons: [],
        severity: "warning",
        needsReload: false,
      }),
      { kind: "plugin-uninstalled", ...where },
    ];

    // act
    const moved = withMoveClone(outcomes, { clone: CLONE });

    // assert
    assert.deepStrictEqual(moved, outcomes);
  });

  test("D-SG-22: puts the move's note on a backfill", () => {
    // arrange
    const backfill: PluginBackfilledOutcome = {
      kind: "plugin-backfilled",
      ...where,
      dependencies: [],
      installable: true,
      unsupported: [],
    };

    // act
    const moved = withMoveClone([backfill], { clone: CLONE });

    // assert
    assert.deepStrictEqual(moved, [{ ...backfill, clone: CLONE }]);
  });

  test("D-SG-22: keeps the clone a row already names, such as its enable's", () => {
    // arrange
    const own = { note: "via-ssh", url: "git@github.com:acme/formatter.git" } as const;
    const outcomes: PerEntryOutcome[] = [
      converged({ ...base, status: "installed", dependencies: [], clone: own }),
      {
        kind: "plugin-backfilled",
        ...where,
        dependencies: [],
        installable: true,
        unsupported: [],
        clone: own,
      },
    ];

    // act
    const moved = withMoveClone(outcomes, { clone: CLONE });

    // assert
    assert.deepStrictEqual(moved, outcomes);
  });

  test("D-SG-22: a move that cloned nothing leaves every row as it is", () => {
    // arrange
    const outcomes: PerEntryOutcome[] = [
      converged({ ...base, status: "updated", from: "1.0.0", to: "2.0.0", dependencies: [] }),
    ];

    // act
    const moved = withMoveClone(outcomes, {});

    // assert
    assert.deepStrictEqual(moved, outcomes);
    assert.notStrictEqual(moved, outcomes);
  });
});

test("optional dependency diagnostics use the install verb even when disabled", () => {
  // arrange
  const warnings = [hygieneWarning("notice")];
  const common = {
    kind: "plugin-converged",
    scope: "project",
    marketplace: "mp",
    plugin: "kit",
    stagingWarnings: warnings,
  } as const;
  const outcomes: PerEntryOutcome[] = [
    {
      ...common,
      row: {
        name: "kit",
        status: "installed",
        dependencies: [],
        severity: "info",
        needsReload: true,
      },
    },
    {
      ...common,
      plugin: "lib",
      row: {
        name: "lib",
        status: "disabled",
        reasons: ["installs disabled"],
        severity: "info",
        needsReload: false,
      },
    },
  ];

  // act
  const diagnostics = stagingDiagnosticsOf(outcomes);

  // assert
  assert.deepStrictEqual(
    diagnostics,
    ["kit", "lib"].map((plugin) => ({ plugin, scope: "project", verb: "installed", warnings })),
  );
});
