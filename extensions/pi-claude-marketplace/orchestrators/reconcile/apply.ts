// orchestrators/reconcile/apply.ts
//
// RECON-01..05: the reconcile apply orchestrator behind `/claude:plugin
// apply` (APL-01). A load runs none of it (APL-03 / D-02) unless a config
// turns `autoapply` on (AAP-02); otherwise the load runs `load.ts`, which
// shares the read pass.
// behavioral-composition-exception: applyReconcile
//
// CONTRACT:
//   - Per-scope READ PASS (locked, WRITE-FREE -- WR-05), shared with the
//     load: `read-pass.ts::readPassForScope` (merged config load, CFG-03,
//     LAYER-06, the LOAD-01 verdict, the plan, and the D-NBC-06 guard that
//     stops a scope with no base config whose plan removes something).
//     It writes no config, and state.json bytes + mtime stay untouched.
//   - D-CPL5-09: write the catalog changes before running the scope plan.
//   - Per-scope APPLY PASS with NO outer lock (CR-01 lesson preserved): for
//     each scope's plan (skip when invalid-config aborted the read pass),
//     drive the orchestrators (uninstallPlugin, removeMarketplace,
//     addMarketplace, installPlugin, setPluginEnabled, the catalog moves,
//     the missing-dependency install) in fixed order so each step's
//     precondition is established by the previous step (D-PL2-01):
//
//        preview replacements and required dependencies -> write keys ->
//        uninstall -> remove -> add -> read new catalogs and write keys -> install
//                  -> [D-09-07 re-plan when a config install landed]
//                  -> enable -> disable -> dependency-disable (LOAD-01)
//                  -> source-mismatch (report-only)
//                  -> converge (catalog moves and deferred enables)
//                  -> install missing deps -> the enables that waited on them
//                  -> judgement
//
//     MISS-01 / D-09-06: `applyDependencyInstalls` installs a recorded
//     plugin's missing declared dependency on every apply, because `apply` is
//     the explicit command that changes state (D-02). It
//     drives the SAME cascade `installPlugin` drives, rooted at each missing
//     dependency instead of at a user-typed plugin. D-PL2-01: it runs after
//     the catalog moves, so a dependency a moved version needs, or one that
//     needs a version a move lands, installs in the same apply. The plan
//     counts the installs it schedules as landed (D-PL2-02), so the toggle
//     step holds down no dependent that only waits on one, and the enables
//     that wait on one run after it (D-PL2-16). The judgement over the
//     final state then disables any dependent an install failed to satisfy
//     (APPLY1-D1, D-PL2-04). When the install step materialized a plugin,
//     D-09-07's `refreshTogglePlan` re-runs the read pass for this scope and
//     substitutes ONLY the fresh plan's toggle buckets, its
//     missing-dependency bucket and the enables that wait, before the toggle
//     steps run -- the round-1 plan's uninstall / remove / add / install
//     buckets and its source-mismatch rows are never re-driven.
//
//     Each driven orchestrator call passes `notifications: { mode:
//     "orchestrated" }`. Every one of the loops wraps its call in a
//     try/catch so an unexpected throw becomes a typed `failed` outcome
//     (RECON-03 soft-fail) instead of aborting the whole cascade: the removal
//     and uninstall loops need it because both entrypoints resolve their
//     target BEFORE entering their own failure handling, so a state file
//     another process is mid-write reaches this boundary; the add, install
//     and toggle loops need it as defense-in-depth even though their three
//     entrypoints are documented to handle every throw internally and always
//     answer with a typed outcome, except an InvalidGitHubBaseUrlError, which
//     ends the pass (GHB-03). An install or enable that fails on it after
//     leaving a rollback partial or an MCP config rewrite (AFILE-04) answers
//     with its failed outcome instead; the pass continues, and a later target
//     that reads the base ends it -- see the note above each loop.
//   - CONVERGE per readable scope, after the apply pass (APL-02 / D-08):
//     `convergeScope` runs the planner `pending` uses over the scope as the
//     pass left it and materializes each revision move through the update
//     runner's converge entry (D-26), not reinstall, then runs the
//     missing-dependency install and the judgement. A move the planner holds
//     or declines is reported with the row `pending` lists and is not run
//     (D-12); a move that fails reports `(failed)` and the next move still
//     runs (D-13).
//   - MCP LOAD STEP per scope, the D-PG10-25 option hold-back, after the
//     read pass and before the apply pass, also when the config is invalid
//     and never after a read pass that threw (`option-withhold.ts`). It moves
//     nothing out of `mcp.json` (RMV-03). It takes its own scope lock; a throw
//     out of it becomes a failed row in the cascade, naming `mcp-adapter.json`
//     or the `state.json` it read (NFR-2). Its notices for both scopes go out
//     through `notifyMcpConfigNotices` before the cascade, also when reconcile
//     has no outcome (IL-2).
//   - SINGLE notify() emission per applyReconcile invocation (IL-2 /
//     RECON-04). A pass that accumulated no outcome and no invalid-config row
//     reports `Apply: nothing to change.` through the `reconcile-pending-empty`
//     advisory and writes nothing (APL-01 / D-08). The load-time silence
//     contract for an unchanged tree belongs to `load.ts` (D-05); when an
//     autoapply load runs this pass (AAP-02), its `load` run keeps that
//     silence and the empty advisory is not sent.
//
// D-05 / D-07: the soft-dependency snapshot is the run the `apply` command
// (or, under autoapply, the load) opens before the pass, so it observes a
// stable pi-subagents / pi-mcp-adapter status.
//
// D-SG-18 / D-SG-19: each run makes one plugin transport context, and its
// installs, missing-dependency installs, enables, and catalog moves clone
// over it, so the run probes the user's ssh once. Each call clones over its
// own `withOwnCloneNotes` view, so its row reads the note of its own clone
// only, also when one plugin runs in both scopes (D-SG-22). The marketplace
// adds keep the marketplace path's rule and probe on every GitHub clone; each
// add's note rides its outcome.

import { optionFields } from "../../domain/source.ts";
import { isDeclaredEnabled } from "../../persistence/config-io.ts";
import { loadMergedScopeConfig } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { fetchHostedManifest } from "../../platform/hosted-manifest-fetch.ts";
import { declaredDependencies } from "../../shared/concerns/soft-dep.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage, WorkflowPlacementRefusedError } from "../../shared/errors.ts";
import {
  notify,
  notifyDiagnostic,
  notifyMcpConfigNotices,
} from "../../shared/notification-dispatch.ts";
import {
  type ComponentNames,
  type McpConfigNotice,
  type Reason,
} from "../../shared/notification-types.ts";
import { ownValue } from "../../shared/own-key.ts";
import {
  redactAbsolutePaths,
  redactCauseChain,
  redactedGitFailure,
  redactedRollbackPartials,
} from "../../shared/redact-absolute-paths.ts";
import { withStateGuard } from "../../transaction/with-state-guard.ts";
import { carriedClone, cloneNoteOf, withOwnCloneNotes } from "../github-transport.ts";
import { addMarketplace } from "../marketplace/add.ts";
import { MarketplaceRemoveFailureError, removeMarketplace } from "../marketplace/remove.ts";
import { defaultPluginTransportContext, runWithGitAbortSignal } from "../marketplace/shared.ts";
import { collectPluginClonesLocked, withDeferredCloneCollection } from "../plugin/clone-gc.ts";
import {
  createConvergeOperation,
  createDependencyInstallOperation,
  createEnableOperation,
  createInstallOperation,
  createUninstallOperation,
} from "../plugin/operations.ts";
import { installOptionalDependencies } from "../plugin/optional-dependencies.ts";
import { degradationFromEnable } from "../plugin/shared.ts";
import { surfaceCascadeStagingDiagnostics } from "../plugin/staging-diagnostics.ts";
import { UninstallRefusedError } from "../plugin/uninstall.ts";
import { DISABLED_PIN_FIELDS } from "../plugin/update-preflight.ts";
import { leftOutNote, optionalNote, withRowNote } from "../plugin/update-row.ts";

import {
  carriedMcpConfigNotices,
  carriedStagingWarnings,
  cascadeDisabledOutcome,
  classifyOrchestratorThrow,
  dependencyDisabledOutcome,
  installFailedOutcomes,
  sourceMismatchOutcomes,
  stagingDiagnosticsOf,
  withMoveClone,
} from "./apply-outcomes.ts";
import { installsAfterAdds, settleCatalogChanges } from "./catalog-change-step.ts";
import {
  cascadeDependencies,
  dependenciesFirst,
  installedCopyReader,
  isPinnedCopy,
  movesAfterInstalls,
  planConvergenceCascade,
  stepsAfterInstalls,
} from "./convergence.ts";
import { reportDeclarerFailure } from "./delisted-plugins.ts";
import { buildScopeSatisfactionVerdict, judgeFinalScope } from "./dependency-verdict.ts";
import {
  blockedMoveOutcomes,
  convergedMoveOutcomes,
  dependencyInstallRows,
  enabledMoveOutcome,
  failedRowFromOutcome,
} from "./notify.ts";
import { planReconcile } from "./plan.ts";
import {
  closeScopePass,
  notifyScopePasses,
  openScopePass,
  readPassForScope,
  readPlainPlanForScope,
  reviewScope,
  runScopeIsolated,
  sameRebuildDeclarations,
} from "./read-pass.ts";
import { RECONCILE_APPLIED_CONTEXT } from "./reconcile.messaging.ts";
import { emptyReconcilePlan } from "./types.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { CommandContext } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";
import type { GitHubCloneNotes, PluginTransportContext } from "../github-transport.ts";
import type { IndexFailure } from "../plugin/dependency-index.ts";
import type { EnableDegradationSignals } from "../plugin/enable-disable.ts";
import type { InstallMissingDependencyOutcome } from "../plugin/install-flow-dependency-ledger.ts";
import type {
  OptionalDependencyRows,
  OptionalStagingDiagnostic,
} from "../plugin/optional-dependencies.ts";
import type { UninstallPluginOperation } from "../plugin/uninstall.ts";
import type {
  InstallPluginOutcome,
  MovedDependency,
  PluginUpdateOutcome,
  ScopeDependencyInstallFn,
  OptionalDependencyRow,
} from "../types.ts";
import type { otherScopeWorkflowClaims } from "../workflow-claims.ts";
import type {
  PerEntryOutcome,
  PluginConvergedOutcome,
  PluginDependencyDisabledOutcome,
  PluginDisabledOutcome,
  PluginInstalledOutcome,
  PluginEnableFailedOutcome,
} from "./apply-outcomes.ts";
import type { CascadeStep, ConvergenceCascade, PlannedMove } from "./convergence.ts";
import type { ScopeSatisfactionVerdict, UnsatisfiedDeclaration } from "./dependency-verdict.ts";
import type { RebuildReview, ReconcileStateReader, ScopePassAccumulators } from "./read-pass.ts";
import type {
  ApplyReconcileOptions,
  DeferredPinRestore,
  PlannedDependencyDisable,
  PlannedDependencyInstall,
  PlannedMarketplaceAdd,
  PlannedPluginEnable,
  PlannedPluginInstall,
  PlannedPluginUninstall,
  ReconcilePlan,
  ScopeReadResult,
} from "./types.ts";

/** The `apply` command's own report: reconcile's label and no extra notice. */
const APPLY_REPORT = { context: RECONCILE_APPLIED_CONTEXT, mcpConfigNotices: [] } as const;

/**
 * D-SG-18 / D-SG-19: the options of one `applyReconcile` run, with the run's
 * one plugin transport context. `createApplyReconcile` makes the context for
 * each run, so no two runs share one (T-04-48).
 */
type ApplyRunOptions = ApplyReconcileOptions & {
  reviewNeeded?: Scope;
  readonly rebuild?: RebuildReview;
  readonly previewTransports?: Map<string, PluginTransportContext>;
  readonly transportContext: PluginTransportContext;
  /**
   * D-NBC-04 / RST-07: the reset rebuild installs each declared plugin as
   * declared after the catalog key changes (D-CPL5-09). It skips the
   * DFEN-04 default-enabled stamp. The `apply` command leaves it unset.
   */
  readonly installAsDeclared?: boolean;
  readonly sweptPlugins?: ReadonlySet<string>;
  /**
   * D-SI-02: how every placement and removal of the run reads the workflow
   * names that the other claimants hold. The reset rebuild passes reset's own
   * reader, because the other record can be of an earlier release. The `apply`
   * command leaves it unset, so `otherScopeWorkflowClaims` reads them.
   */
  readonly readWorkflowClaims?: typeof otherScopeWorkflowClaims;
};

/** The run's reader of the other claimants' workflow names, spread only when set (D-SI-02). */
function claimsReaderOf(opts: ApplyRunOptions): Pick<ApplyRunOptions, "readWorkflowClaims"> {
  return opts.readWorkflowClaims === undefined
    ? {}
    : { readWorkflowClaims: opts.readWorkflowClaims };
}

/**
 * Apply one plan's marketplacesToRemove bucket. NO outer lock around the
 * loop -- each orchestrator call owns its own per-scope withLockedState
 * critical section (CR-01: `proper-lockfile` is not re-entrant). Per-entry
 * try/catch coerces unexpected throws into typed `failed` outcomes so the
 * apply pass NEVER lets a network failure propagate past the boundary
 * (NFR-5 / RECON-03).
 */
async function applyMarketplaceRemoves(
  opts: ApplyRunOptions,
  plan: ReconcilePlan,
  outcomes: PerEntryOutcome[],
): Promise<void> {
  for (const op of plan.marketplacesToRemove) {
    try {
      const expected = opts.review?.scopes.get(op.scope)?.removals.get(op.marketplace);
      // eslint-disable-next-line no-await-in-loop -- each remove locks the scope (retries: 0)
      const result = await removeMarketplace({
        ...(expected && { expected }),
        ctx: opts.ctx,
        run: opts.run,
        name: op.marketplace,
        completionCache: opts.completionCache,
        hooksRouting: opts.hooksRouting,
        scope: op.scope,
        cwd: opts.cwd,
        notifications: { mode: "orchestrated" },
      });
      foldRemoveOutcome(result, op.scope, op.marketplace, outcomes);
      if (expected && result.status === "failed" && result.reason === "concurrently updated") {
        opts.reviewNeeded = op.scope;
        return;
      }
    } catch (err) {
      // AFILE-04: a removal that threw after its plugin cascades rewrote MCP
      // config files carries their notices; its cause is the original throw.
      const carrier = err instanceof MarketplaceRemoveFailureError ? err : undefined;
      const failure = carrier === undefined ? err : carrier.cause;
      // The row carries only the closed-set `reason` (T-55-02-02); trace the
      // original error so an unrecognized throw isn't discarded with zero
      // record anywhere.
      hookDebugLog(
        `applyMarketplaceRemoves: unexpected throw for ${op.marketplace}: ${errorMessage(failure)}`,
        "reconcile",
      );
      outcomes.push({
        kind: "mp-remove-failed",
        scope: op.scope,
        marketplace: op.marketplace,
        reason: classifyOrchestratorThrow(failure),
        ...carriedMcpConfigNotices(carrier ?? {}),
      });
    }
  }
}

/**
 * D-22-02: one `plugin-uninstalled` per plugin a marketplace remove unstaged.
 * D-SI-02 / WISO-04: the plugins the remove names in `workflowKept` left a
 * workflow file in place, so their rows say so.
 */
function unstagedPluginOutcomes(
  result: {
    readonly unstaged: readonly string[];
    readonly workflowKept?: readonly string[];
  },
  scope: Scope,
  marketplace: string,
): readonly PerEntryOutcome[] {
  return result.unstaged.map((plugin) => ({
    kind: "plugin-uninstalled",
    scope,
    marketplace,
    plugin,
    ...(result.workflowKept?.includes(plugin) === true && { workflowKept: true as const }),
  }));
}

/**
 * D-SI-02 / WISO-04: lifts an uninstall's or a disable's `workflowKept` onto
 * the outcome built from it. An absent member stays absent (NREG-01).
 */
function carriedWorkflowKept(result: { readonly workflowKept?: true }): {
  readonly workflowKept?: true;
} {
  return result.workflowKept === undefined ? {} : { workflowKept: result.workflowKept };
}

/**
 * I1 / PR #51: fold a `RemoveMarketplaceOutcome` (orchestrated mode) into
 * the per-entry outcome stream. Extracted from `applyMarketplaceRemoves` to
 * keep its cognitive complexity inside the project's lint budget. Handles
 * three arms:
 *   - `removed`: one `plugin-uninstalled` per unstaged plugin + one
 *     `mp-removed` (WR-02 / D-22-02).
 *   - `partial`: one `plugin-uninstalled` per unstaged plugin + one
 *     `plugin-uninstall-failed` per failed plugin + a bare `mp-remove-partial`
 *     mp header.
 *   - `failed`: a single `mp-remove-failed` carrying the reason.
 */
function foldRemoveOutcome(
  result: import("../marketplace/remove.ts").RemoveMarketplaceOutcome,
  scope: Scope,
  marketplace: string,
  outcomes: PerEntryOutcome[],
): void {
  if (result.status === "removed") {
    // WR-02: the planner deliberately excludes plugins under a to-be-removed
    // marketplace from `pluginsToUninstall` (the remove cascade unstages
    // them -- no double-billing). Fold `result.unstaged` into the outcome
    // stream so D-22-02 (one indented `(uninstalled)` row per unstaged
    // plugin) holds on the reconcile surface too.
    outcomes.push(...unstagedPluginOutcomes(result, scope, marketplace), {
      kind: "mp-removed",
      scope,
      marketplace,
      ...carriedMcpConfigNotices(result),
    });
    return;
  }

  if (result.status === "partial") {
    // I1 / PR #51: the cascade unstaged some plugins AND failed others.
    // Render one row per unstaged plugin (○ uninstalled), one row per
    // failed plugin (⊘ {reason}), plus a bare `(failed)` mp header.
    outcomes.push(...unstagedPluginOutcomes(result, scope, marketplace));

    for (const f of result.failed) {
      outcomes.push({
        kind: "plugin-uninstall-failed",
        scope,
        marketplace,
        plugin: f.name,
        reason: f.reason,
        ...(f.refusal !== undefined && { cause: f.refusal }),
      });
    }

    // Marketplace header carries bare `(failed)` (no top-level reasons
    // brace) because the per-plugin children carry the granular reasons.
    // Mirrors the standalone CMC-31 PARTIAL byte form
    // (docs/output-catalog.md `marketplace remove` `partial` fixture).
    outcomes.push({
      kind: "mp-remove-partial",
      scope,
      marketplace,
      ...carriedMcpConfigNotices(result),
    });
    return;
  }

  outcomes.push({ kind: "mp-remove-failed", scope, marketplace, reason: result.reason });
}

function addPlannedMarketplace(
  opts: ApplyRunOptions,
  plan: ReconcilePlan,
  op: PlannedMarketplaceAdd,
) {
  const signal = opts.marketplaceSignal;
  const replacesRecorded = plan.sourceMismatches.some(
    (mismatch) => mismatch.cause === "source-mismatch" && mismatch.marketplace === op.marketplace,
  );
  return addMarketplace({
    ctx: opts.ctx,
    run: opts.run,
    scope: op.scope,
    cwd: opts.cwd,
    rawSource: op.source,
    declaredName: op.marketplace,
    ...(signal && {
      hostedManifestFetch: (url: string, headers?: Headers) =>
        fetchHostedManifest(url, headers, signal),
    }),
    ...optionFields(op.options),
    completionCache: opts.completionCache,
    notifications: { mode: "orchestrated" },
    ...(op.configSource === "local" && { local: true }),
    ...(replacesRecorded && { replaceRecorded: op.marketplace }),
    ...(opts.gitOps !== undefined && { gitOps: opts.gitOps }),
  });
}

function timedOutAdd(op: PlannedMarketplaceAdd): PerEntryOutcome {
  return {
    kind: "mp-add-failed",
    scope: op.scope,
    marketplace: op.marketplace,
    reason: "network unreachable",
    cause: new Error("Marketplace installation timed out."),
  };
}

/**
 * RECON-03 note: `addMarketplace` resolves its locations and parses its
 * source with two total functions and then enters one try whose catch routes
 * every classified AND unclassified error through `handleAddFailure`, which in
 * orchestrated mode returns a typed outcome; the post-guard cache and
 * mirror-seeding steps swallow their own failures. The orchestrated overload
 * carries that contract in its return type, so this loop reads the outcome
 * without a guard of its own. The exception is an `InvalidGitHubBaseUrlError`,
 * which `handleAddFailure` rethrows: it ends the reconcile pass, and the
 * `apply` command reports it as its command error (GHB-03).
 */
async function applyMarketplaceAdds(
  opts: ApplyRunOptions,
  plan: ReconcilePlan,
  outcomes: PerEntryOutcome[],
): Promise<void> {
  const signal = opts.marketplaceSignal;
  for (const op of plan.marketplacesToAdd) {
    if (signal?.aborted) {
      outcomes.push(timedOutAdd(op));
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- check each add after the preceding commit
    if (await rebuildChanged(opts, plan.scope)) {
      return;
    }

    // eslint-disable-next-line no-await-in-loop -- each add locks the scope (retries: 0)
    const result = await addPlannedMarketplace(opts, plan, op);
    if (result.status === "added") {
      // CR-01: render the row on the name the record was actually created
      // under (`result.name` is the MANIFEST-derived name, which the
      // declared config key does not have to match). The planner's
      // source-based matching (plan.ts::buildMarketplaceClaims) makes the
      // next reconcile converge on that recorded name.
      outcomes.push({
        kind: "mp-added",
        scope: op.scope,
        marketplace: result.name,
        ...carriedClone(result),
      });
      continue;
    }

    if (result.status === "unchanged") {
      continue;
    }

    if (opts.marketplaceSignal?.aborted) {
      outcomes.push(timedOutAdd(op));
      continue;
    }

    const cause = redactedGitFailure(result.error);
    outcomes.push({
      kind: "mp-add-failed",
      scope: op.scope,
      marketplace: op.marketplace,
      reason: result.reason,
      ...(cause !== undefined && { cause }),
      ...carriedClone(result),
    });
  }
}

/**
 * One config-driven uninstall folded to its reconcile row. `undefined` is the
 * PU-5 silent converge (WR-06): the record was already gone -- another process
 * won the race or there was never an install -- so no row is rendered, because
 * reporting it would claim work this reconcile did not perform.
 */
async function applyOnePluginUninstall(
  uninstallPlugin: UninstallPluginOperation,
  opts: ApplyRunOptions,
  op: PlannedPluginUninstall,
  installs: readonly PlannedPluginInstall[],
): Promise<PerEntryOutcome | undefined> {
  const replacement = installs.find(
    (target) => target.marketplace === op.marketplace && target.replaces === op.plugin,
  );
  try {
    const result = await uninstallPlugin({
      ...(op.keepData && { keepData: true }),
      ...(replacement && { pendingReplacement: replacement.plugin }),
      ctx: opts.ctx,
      run: opts.run,
      scope: op.scope,
      cwd: opts.cwd,
      marketplace: op.marketplace,
      plugin: op.plugin,
      notifications: { mode: "orchestrated" },
    });
    if (result.status === "converged") {
      return undefined;
    }

    if (result.status === "uninstalled") {
      const { keepData, ...subject } = op;
      return {
        kind: "plugin-uninstalled",
        ...subject,
        ...(keepData && { dataKept: true }),
        ...(result.version !== undefined && { version: result.version }),
        ...carriedWorkflowKept(result),
        ...carriedMcpConfigNotices(result),
      };
    }

    return {
      kind: "plugin-uninstall-failed",
      scope: op.scope,
      marketplace: op.marketplace,
      plugin: op.plugin,
      reason: result.reason,
      // D-05-16 / D-SI-02: only a refusal carries its cause onto the reconcile
      // row. Every other failed uninstall keeps the cause-less row, so no errno
      // message ever reaches this surface.
      ...((result.error instanceof UninstallRefusedError ||
        result.error instanceof WorkflowPlacementRefusedError) && { cause: result.error }),
      // AFILE-04: a failed uninstall can still have rewritten the MCP config.
      ...carriedMcpConfigNotices(result),
    };
  } catch (err) {
    // The row carries only the closed-set `reason` (T-55-02-02); trace the
    // original error so an unrecognized throw isn't discarded with zero
    // record anywhere.
    hookDebugLog(
      `applyPluginUninstalls: unexpected throw for ${op.plugin}@${op.marketplace}: ${errorMessage(err)}`,
      "reconcile",
    );
    return {
      kind: "plugin-uninstall-failed",
      scope: op.scope,
      marketplace: op.marketplace,
      plugin: op.plugin,
      reason: classifyOrchestratorThrow(err),
    };
  }
}

/** A D-05-14 / D-05-07 refusal: nothing left disk and nothing was saved. */
function isRefusedUninstall(outcome: PerEntryOutcome): boolean {
  return (
    outcome.kind === "plugin-uninstall-failed" && outcome.cause instanceof UninstallRefusedError
  );
}

/**
 * D-05-16: the uninstall bucket arrives in `state.json` record order, which
 * is the order the install cascade writes -- a dependency BEFORE the plugin
 * that declares it (D-03-07 post-order). Dropping both from config in one
 * edit would then refuse the dependency (its declarer is still recorded) and
 * remove the declarer, reporting a failure the user did not cause and leaving
 * the dependency for the next reload. A refusal is cheap and changes nothing
 * on disk, so refused entries are retried after each pass until a pass makes
 * no progress; only an entry's final outcome is reported. Progress is an
 * outcome settled in that pass. A PU-5 converge is neither refused nor
 * progress -- the record it found absent removed no declarer -- so a pass
 * that only converges and refuses ends the loop. The loop terminates: a
 * settled outcome means the refused set is strictly shorter than the pass
 * that produced it, and a pass that settles nothing returns. Reconcile still
 * never prunes (D-05-08): every entry here is one the config no longer
 * declares.
 */
async function applyPluginUninstalls(
  opts: ApplyRunOptions,
  plan: ReconcilePlan,
  outcomes: PerEntryOutcome[],
): Promise<void> {
  const uninstallPlugin =
    opts.uninstallPlugin ?? createUninstallOperation(opts.hooksRouting, opts.completionCache);
  let pending = plan.pluginsToUninstall;
  for (;;) {
    const refused: Array<{
      readonly op: PlannedPluginUninstall;
      readonly outcome: PerEntryOutcome;
    }> = [];
    let settled = 0;
    for (const op of pending) {
      // eslint-disable-next-line no-await-in-loop -- each uninstall locks the scope (retries: 0)
      const outcome = await applyOnePluginUninstall(
        uninstallPlugin,
        opts,
        op,
        plan.pluginsToInstall,
      );
      if (outcome === undefined) {
        continue;
      }

      if (isRefusedUninstall(outcome)) {
        refused.push({ op, outcome });
      } else {
        outcomes.push(outcome);
        settled += 1;
      }
    }

    if (refused.length === 0 || settled === 0) {
      outcomes.push(...refused.map((entry) => entry.outcome));
      return;
    }

    pending = refused.map((entry) => entry.op);
  }
}

/**
 * UPD-DEP-D1 / CR-05: the dependency moves an install made, as `apply` rows
 * under each dependency's own marketplace and by its bare name, as a catalog
 * move's row reads; the range the move was made for stays on its cause line.
 * A move that did not land is left to the catalog step, which tries it again
 * and reports it with its closed-set reason (T-55-02-02). D-SG-22: a row
 * that names no clone yet takes the note `notes` keeps for its dependency.
 */
function movedDependencyOutcomes(
  scope: Scope,
  moved: readonly MovedDependency[],
  notes: GitHubCloneNotes,
): PluginConvergedOutcome[] {
  return moved.flatMap((entry) =>
    entry.row.status === "failed"
      ? []
      : [
          {
            kind: "plugin-converged",
            scope,
            marketplace: entry.marketplace,
            plugin: entry.name,
            row: { ...cloneNoteOf(notes, entry.key), ...entry.row, name: entry.name },
          },
        ],
  );
}

/**
 * D-CPL5-07: the rows of the optional dependencies an install brought or left
 * out, each under its own marketplace and by its bare name, as a dependency
 * move's row reads. A row that stays out keeps its place, because no later step
 * of the run reports it.
 */
function optionalDependencyOutcomes(
  scope: Scope,
  { rows, stagingDiagnostics }: Pick<OptionalDependencyRows, "rows" | "stagingDiagnostics">,
): PluginConvergedOutcome[] {
  const diagnostics = new Map<string, OptionalStagingDiagnostic>();
  for (const diagnostic of stagingDiagnostics) {
    diagnostics.set(diagnostic.key, diagnostic);
  }

  return rows.map((row) => {
    const at = row.name.lastIndexOf("@");
    const plugin = row.name.slice(0, at);
    const own = diagnostics.get(row.name);
    return {
      kind: "plugin-converged",
      scope,
      marketplace: row.name.slice(at + 1),
      plugin,
      row: { ...dependencyInstalledRow(row), name: plugin },
      ...(own !== undefined && { stagingWarnings: own.warnings }),
    };
  });
}

/** MISS-01: an installed dependency says first why it is in the report. */
function dependencyInstalledRow(row: OptionalDependencyRow): OptionalDependencyRow {
  return row.status === "installed" ||
    row.status === "partially-installed" ||
    row.status === "disabled"
    ? { ...row, reasons: ["dependency installed", ...(row.reasons ?? [])] }
    : row;
}

/**
 * RECON-03 note: unlike the removal and uninstall loops, this one carries NO
 * per-entry try/catch. `installPlugin` documents that it never re-throws: its
 * whole body sits inside one try whose catch returns a typed failed outcome in
 * orchestrated mode, and the only awaited statement after that catch collects
 * post-commit warnings behind its own swallowing guards. The orchestrated
 * overload carries that contract in its return type, so this loop reads the
 * outcome without a guard of its own. The exception is an
 * `InvalidGitHubBaseUrlError`, which the catch rethrows: it ends the reconcile
 * pass, and the `apply` command reports it as its command error (GHB-03). An
 * install that fails on it after leaving a rollback partial or an MCP config
 * rewrite (AFILE-04) returns its failed outcome instead: the pass continues
 * past that plugin, and a later target that reads the base ends it.
 *
 * Returns whether any install landed: the read pass judged the scope without
 * it, so its toggle buckets are stale (D-09-07).
 *
 * D-SG-18: every install clones over the run's transport context, through a
 * view of its own, and its row names its own clone (D-SG-22).
 */
async function applyPluginInstalls(
  opts: ApplyRunOptions,
  installs: readonly PlannedPluginInstall[],
  outcomes: PerEntryOutcome[],
  disabled = false,
): Promise<boolean> {
  const installPlugin = createInstallOperation(opts.hooksRouting, opts.completionCache);
  // D-CPL5-07: a plugin that this run installs by name is no optional
  // dependency of another one, whichever comes first.
  const named = new Set(installs.map((op) => pluginKey(op)));
  let installed = false;
  for (const op of installs) {
    // eslint-disable-next-line no-await-in-loop -- check each root after the preceding commit
    if (await rebuildChanged(opts, op.scope)) {
      break;
    }

    const transportContext =
      opts.previewTransports?.get(pluginKey(op)) ?? withOwnCloneNotes(opts.transportContext);
    // eslint-disable-next-line no-await-in-loop -- each install locks the scope (retries: 0)
    const result = await installPlugin({
      ctx: opts.ctx,
      run: opts.run,
      scope: op.scope,
      cwd: opts.cwd,
      marketplace: op.marketplace,
      plugin: op.plugin,
      notifications: { mode: "orchestrated" },
      // UPD-DEP-D1 / MISS-01: apply's missing-dependency step installs what a
      // moved dependency's new version needs, as `pending` previews it.
      dependencyInstallsFollow: true,
      // DFEN-04 / D-102-04: `apply` stamps a bare entry's manifest default. A
      // user who hand-adds a bare `"p@mp": {}` entry has declared WHICH
      // plugin, not WHETHER it is enabled -- which is the gap the plugin's own
      // `defaultEnabled` exists to fill. An entry that DOES carry `enabled` is
      // untouched: the install's own precedence gate answers only the absent
      // key. D-NBC-04 / RST-07: the reset rebuild asks for no stamp, so a bare
      // entry installs enabled, as declared, and no config is written.
      // A retry is still a rename even after the old record has gone.
      applyDefaultEnabled:
        opts.installAsDeclared !== true && op.replaces === undefined && !op.retryReplacement,
      // D-NBC-04 / RST-03: the rebuild lands an entry declared `enabled:
      // false` disabled. A replacement honors the same choice (D-CPL5-09).
      ...(op.disabledKey && { declaredKey: op.disabledKey }),
      ...((opts.installAsDeclared === true || op.disabledKey !== undefined) && {
        honorDeclaredDisabled: true,
      }),
      ...(opts.rebuild && { reviewedDisabled: disabled }),
      // DFEN-05 / D-102-04: address the physical file the declaration lives
      // in, from the merge provenance the planner recorded. Both the
      // precedence read and the stamp follow this selection; a base-file read
      // under a local declaration reports `enabled` absent even when the local
      // entry says otherwise, and a base-file stamp under a local declaration
      // is invisible to the merged view. Conditional spread because
      // `exactOptionalPropertyTypes` rejects an explicit `undefined`.
      ...(op.configSource === "local" && { local: true }),
      optionalStanding: (key) => (named.has(key) ? "own" : undefined),
      transportContext,
      ...claimsReaderOf(opts),
    });
    const landed = pushInstallOutcomes(opts, op, result, transportContext.notes, outcomes);
    outcomes.push(...installedOptionalOutcomes(op.scope, result));
    installed ||= landed;
  }

  return installed;
}

/** D-CPL5-07: the outcomes of the optional dependencies of one config install. */
function installedOptionalOutcomes(
  scope: Scope,
  result: InstallPluginOutcome,
): readonly PluginConvergedOutcome[] {
  const rows = result.status === "installed" ? (result.optionalRows ?? []) : [];
  return optionalDependencyOutcomes(scope, { rows, stagingDiagnostics: [] });
}

/**
 * DFEN-04 / OUT-01 / OUT-04: the cause and the remedy of an install that
 * landed disabled because the plugin's own `defaultEnabled` said so. The
 * cause names the author-declared reason, exactly as the standalone row does.
 * This is the surface that needs it MOST -- the user hand-added a bare entry
 * and reloaded, and without the token a plugin silently arrives inert under a
 * row indistinguishable from a disable they asked for. The remedy (D-102-10)
 * is needed for the same reason: an unrequested disable has to name it. The
 * toggle arm stamps neither field, nor does a rebuild or rename when the user
 * declared `enabled: false` (D-NBC-04, D-CPL5-09).
 */
const INSTALLS_DISABLED_CAUSE = {
  reasons: ["installs disabled"],
  enableHint: true,
} as const satisfies Pick<PluginDisabledOutcome, "reasons" | "enableHint">;

/**
 * The rows of one config install: the dependency moves it made, then its
 * `(installed)` or `(disabled)` row, or its failure rows. Returns whether it
 * installed. Both of the rebuild's install steps and `apply`'s fold through
 * it, so their row shapes are one.
 */
function pushInstallOutcomes(
  opts: ApplyRunOptions,
  op: PlannedPluginInstall,
  result: InstallPluginOutcome,
  notes: GitHubCloneNotes,
  outcomes: PerEntryOutcome[],
): boolean {
  const clone = cloneNoteOf(notes, `${op.plugin}@${op.marketplace}`);
  // UPD-DEP-D1: the dependencies the install moved into range first report
  // as the catalog moves they are, so `apply` lists every change it made.
  outcomes.push(...movedDependencyOutcomes(op.scope, result.movedDependencies ?? [], notes));
  if (result.status !== "installed") {
    outcomes.push(...installFailedOutcomes(op, result, outcomes, notes));
    return false;
  }

  if (result.landedDisabled === true) {
    // DFEN-04: the install ran whole and then unstaged, because the
    // plugin's declaration said so. Reuse the EXISTING disabled outcome
    // kind rather than reporting `(installed)` over a record that is
    // disabled -- one row contradicting its own record teaches the user to
    // distrust every other row in the same cascade. The projection's
    // `(disabled)` arm hard-codes both soft-dep flags false (ENBL-15 /
    // D-100-06), so this push needs no `dependencies` counterpart.
    //
    // The row inherits that arm's `needsReload: true` while the standalone
    // install-disabled row stamps `false`. The asymmetry is deliberate:
    // nothing net entered or left Pi's resource view inside the standalone
    // command, whereas this row shares the realized-transition arm every
    // other reconcile disable uses.
    outcomes.push({
      kind: "plugin-disabled",
      scope: op.scope,
      marketplace: op.marketplace,
      plugin: op.plugin,
      ...(opts.installAsDeclared !== true && !op.disabledKey && INSTALLS_DISABLED_CAUSE),
      // The version slot every other reconcile `(disabled)` row fills.
      version: result.version,
      // D-SG-22: the install cloned before its disable cascade ran, so the
      // row names that clone, as the `(installed)` row below does.
      ...clone,
      // S2 / PR #51: the post-commit warnings are collected on this path
      // exactly as on the install path -- none of the collection sites are
      // gated on the disabled verdict -- so drop them here and a permission
      // error on `pluginDataDir` or a preserved foreign agent file is
      // silently discarded, though both are still on disk.
      ...(result.postCommitWarnings !== undefined &&
        result.postCommitWarnings.length > 0 && {
          postCommitWarnings: result.postCommitWarnings,
        }),
      // AFILE-04: the install rewrote the MCP config before its disable
      // cascade unstaged it again, so the notices ride this row too.
      ...carriedMcpConfigNotices(result),
      ...(result.leftOut !== undefined && { leftOut: result.leftOut }),
    });
    return true;
  }

  outcomes.push({
    kind: "plugin-installed",
    scope: op.scope,
    marketplace: op.marketplace,
    plugin: op.plugin,
    version: result.version,
    dependencies: declaredDependencies(result),
    ...clone,
    // S2 / PR #51: propagate post-commit warnings so the cascade
    // caller can surface them to the operator (mirrors the
    // `pushDiagnostic` channel in
    // `import/execute.ts::installOnePlannedPlugin`).
    ...(result.postCommitWarnings !== undefined &&
      result.postCommitWarnings.length > 0 && {
        postCommitWarnings: result.postCommitWarnings,
      }),
    ...installedRowFacts(result),
    ...carriedMcpConfigNotices(result),
    ...(result.leftOut !== undefined && { leftOut: result.leftOut }),
  });
  return true;
}

function refreshReview(opts: ApplyRunOptions): RebuildReview | undefined {
  return opts.rebuild && { ...opts.rebuild, refresh: true };
}

function requiresReview(
  opts: ApplyRunOptions,
  scope: Scope,
  read: ScopeReadResult,
  reviewed: boolean,
): boolean {
  if (reviewed && !read.plan) {
    opts.reviewNeeded = scope;
    return true;
  }

  return false;
}

async function rebuildChanged(opts: ApplyRunOptions, scope: Scope): Promise<boolean> {
  if (
    opts.rebuild &&
    !sameRebuildDeclarations(
      opts.rebuild,
      await loadMergedScopeConfig(locationsFor(scope, opts.cwd)),
    )
  ) {
    opts.reviewNeeded = scope;
  }

  return opts.reviewNeeded !== undefined;
}

/**
 * D-NBC-04 / RST-03: the reset rebuild's install of every plugin the config
 * declares `enabled: false` and the scope does not record, so it comes back
 * disabled. `apply` never runs it: an unrecorded disabled declaration stays
 * unrecorded there. It runs after the config installs, so a plugin a declared
 * plugin's dependency cascade installed is recorded by then and left to the
 * refreshed toggle plan (D-09-07), which disables it.
 *
 * Its installs go through `applyPluginInstalls`, so they carry the same
 * options and fold into the same rows. A read that throws becomes the
 * `state.json` row every isolated step reports and installs nothing (WR-01).
 * Returns whether any install landed.
 */
async function applyDeclaredDisabledInstalls(
  reader: ReconcileStateReader,
  opts: ApplyRunOptions,
  scope: Scope,
  outcomes: PerEntryOutcome[],
): Promise<boolean> {
  if (opts.installAsDeclared !== true) {
    return false;
  }

  let installs: readonly PlannedPluginInstall[] = [];
  await runScopeIsolated(scope, outcomes, async () => {
    installs = await declaredDisabledInstalls(reader, scope, opts);
  });
  return applyPluginInstalls(opts, installs, outcomes, true);
}

/**
 * The installs of the scope's declared-disabled, unrecorded plugins. The
 * planner's install rule for a declared-enabled entry is the rule this step
 * needs -- a well-formed key, a declared marketplace and the recorded name it
 * claims, and no record -- so the step hands the planner those entries alone,
 * each declared enabled, and takes its install bucket (D-04).
 */
async function declaredDisabledInstalls(
  reader: ReconcileStateReader,
  scope: Scope,
  opts: ApplyRunOptions,
): Promise<readonly PlannedPluginInstall[]> {
  const locations = locationsFor(scope, opts.cwd);
  const read = await loadMergedScopeConfig(locations);
  if (opts.rebuild && !sameRebuildDeclarations(opts.rebuild, read)) {
    opts.reviewNeeded = scope;
    return [];
  }

  const { merged } = read;
  const state = await reader.loadState(locations.extensionRoot);
  const plugins = Object.fromEntries(
    Object.entries(merged.plugins)
      .filter(([, declared]) => !isDeclaredEnabled(declared.entry))
      .map(([key, declared]) => [
        key,
        { ...declared, entry: { ...declared.entry, enabled: true } },
      ]),
  );
  return planReconcile({ ...merged, plugins }, state, scope).pluginsToInstall;
}

/**
 * MISS-01 / MISS-02 / D-09-06: drive the missing-dependency install for
 * every entry of a plan's `pluginsToDependencyInstall` bucket.
 *
 * D-PL2-01: it runs after the catalog moves, so it sees the versions they
 * landed and keeps RESV-05's refusal of an out-of-range installed dependency.
 * D-PL2-11: a refusal keeps its `(failed)` row, where Claude Code only logs
 * it; the dependent's `(disabled)` row comes from the judgement after it.
 *
 * D-09-09: on `installed`, one `plugin-installed` outcome is pushed PER
 * cascade member -- every materialized member gets a row under its own
 * marketplace block, keyed by that member's OWN name and marketplace, not
 * the bucket entry's. `postCommitWarnings` rides only the member whose key
 * equals the entry's root key; every member carries its own ledger run's
 * `installedRowFacts` signals, and any member that fell back to its
 * current copy carries
 * `dependencyCurrentCopy` (TAGS-02); `alreadyInstalled` members are not
 * carried by the outcome at all and get no row (D-09-11). On `failed`, ONE
 * `plugin-install-failed` outcome is pushed keyed by the DEPENDENCY's own
 * `op.marketplace` / `op.plugin`, reusing `classifyOrchestratorThrow` and
 * `redactedDependencyCascadeError` verbatim -- the same reused path
 * `applyPluginInstalls`'s failure arm already uses (D-09-10).
 *
 * Returns whether ANY entry was installed or found already present: both
 * mean the enables that wait on it read the scope again (D-PL2-16).
 */
async function applyDependencyInstalls(
  opts: ApplyRunOptions,
  installs: readonly PlannedDependencyInstall[],
  outcomes: PerEntryOutcome[],
): Promise<boolean> {
  const installMissingDependency = createDependencyInstallOperation(
    opts.hooksRouting,
    opts.completionCache,
  );
  let satisfied = false;
  for (const op of installs) {
    const transportContext = withOwnCloneNotes(opts.transportContext);
    const shared = {
      ctx: opts.ctx,
      run: opts.run,
      scope: op.scope,
      cwd: opts.cwd,
      transportContext,
      ...claimsReaderOf(opts),
    };
    // eslint-disable-next-line no-await-in-loop -- each install locks the scope (retries: 0)
    const result = await installMissingDependency({
      ...shared,
      marketplace: op.marketplace,
      plugin: op.plugin,
      ranges: op.ranges,
      requiredBy: op.requiredBy,
      declarers: op.declarers,
      ...(op.requirers !== undefined && { requirers: op.requirers }),
    });
    const { notes } = transportContext;

    if (result.status === "skipped") {
      satisfied = true;
      continue;
    }

    if (result.status === "installed") {
      satisfied = true;
      // D-CPL5-07: a dependency that MISS-01 installs brings its own optional
      // dependencies.
      // eslint-disable-next-line no-await-in-loop -- each install locks the scope (retries: 0)
      const optional = await installOptionalDependencies({
        parents: result.members.map((member) => member.key),
        install: installMissingDependency,
        shared,
        ...(opts.installAsDeclared === true && { declaredOffFollows: true }),
      });
      outcomes.push(
        ...dependencyInstalledOutcomes(op, result, optional, notes),
        ...optionalDependencyOutcomes(op.scope, optional),
      );
      continue;
    }

    outcomes.push(...installFailedOutcomes(op, result, outcomes, notes));
  }

  return satisfied;
}

/** D-09-09: one outcome for each member that a missing-dependency install put on disk. */
function dependencyInstalledOutcomes(
  op: PlannedDependencyInstall,
  result: Extract<InstallMissingDependencyOutcome, { readonly status: "installed" }>,
  optional: OptionalDependencyRows,
  notes: GitHubCloneNotes,
): PluginInstalledOutcome[] {
  const rootKey = `${op.plugin}@${op.marketplace}`;
  return result.members.map((member) => {
    const leftOut = optionalNote(
      leftOutNote(optional.declined, member.key),
      member.key === rootKey ? optional.warning : undefined,
    );
    return {
      kind: "plugin-installed",
      scope: op.scope,
      marketplace: member.marketplace,
      plugin: member.name,
      version: member.version,
      dependencies: declaredDependencies(member),
      dependencyInstalled: true,
      // D-SG-22: each member's row names its own clone.
      ...cloneNoteOf(notes, member.key),
      ...installedRowFacts(member),
      ...(member.key === rootKey && rootInstalledFacts(result, optional)),
      // TAGS-02: `fellBackToCurrentCopy` is a REQUIRED member fact
      // (`CascadeMemberOutcome`); every member, not only the root, can
      // have fallen back to its current copy.
      ...(member.fellBackToCurrentCopy && { dependencyCurrentCopy: true }),
      ...(leftOut !== undefined && { leftOut }),
    };
  });
}

/**
 * What rides the root's row alone: the warnings of the whole cascade, and its
 * MCP config notices (AFILE-04) with those of the optional dependencies. The
 * root is always a materialized member.
 */
function rootInstalledFacts(
  result: Extract<InstallMissingDependencyOutcome, { readonly status: "installed" }>,
  optional: OptionalDependencyRows,
): Partial<PluginInstalledOutcome> {
  return {
    ...(result.postCommitWarnings !== undefined &&
      result.postCommitWarnings.length > 0 && {
        postCommitWarnings: result.postCommitWarnings,
      }),
    ...carriedMcpConfigNotices({
      mcpConfigNotices: [...(result.mcpConfigNotices ?? []), ...optional.mcpConfigNotices],
    }),
    ...carriedStagingWarnings(result),
  };
}

/**
 * D-09-07: after `applyPluginInstalls` installed a plugin, the round-1 read
 * pass's toggle buckets predate that change -- its
 * `pluginsToDependencyDisable` still holds a dependent the install just
 * satisfied and its `pluginsToEnable` still excludes it (D-06-03).
 * Re-running `readPassForScope` for this scope and taking ONLY the toggle
 * buckets, the missing-dependency bucket, and the enables that wait on a move
 * or on that bucket from the fresh plan is what lets such a dependent stay up
 * in the SAME apply. The uninstall / remove / add / install buckets of the
 * fresh plan are NEVER re-driven (a round-1 failure would be retried and
 * double-reported), and source-mismatch rows stay round-1's.
 *
 * `readPassForScope` acquires and releases its own lock; the apply region
 * holds none, and `applyPluginInstalls`'s entry point released its own lock
 * before returning, so this second read never re-enters `proper-lockfile`.
 * A throw (or a config that turned invalid between passes) is coerced by
 * `runScopeIsolated` into the `state.json` row the other isolated apply steps
 * produce, and this function returns the round-1 plan untouched -- there is
 * no third arm: `readPassForScope` cannot answer with neither a plan nor an
 * invalid-config row for a scope this step just wrote to.
 */
async function refreshTogglePlan(
  reader: ReconcileStateReader,
  opts: ApplyRunOptions,
  toggles: TogglePlan,
  outcomes: PerEntryOutcome[],
): Promise<TogglePlan | undefined> {
  const plan = toggles.plan;
  let fresh: ScopeReadResult = { plan: undefined, invalidOutcomes: [] };
  await runScopeIsolated(plan.scope, outcomes, async () => {
    fresh = await readPassForScope(
      reader,
      plan.scope,
      opts.cwd,
      opts.run.softDeps.mcpImplementation,
      undefined,
      opts.review?.scopes,
      refreshReview(opts),
    );
  });

  outcomes.push(...fresh.invalidOutcomes);
  if (requiresReview(opts, plan.scope, fresh, Boolean(opts.review ?? opts.rebuild))) {
    return undefined;
  }

  return fresh.plan === undefined
    ? toggles
    : {
        plan: {
          ...plan,
          pluginsToEnable: fresh.plan.pluginsToEnable,
          pluginsToDisable: fresh.plan.pluginsToDisable,
          pluginsToDependencyDisable: fresh.plan.pluginsToDependencyDisable,
          pluginsToDependencyInstall: fresh.plan.pluginsToDependencyInstall,
        },
        deferredEnables: fresh.deferredEnables ?? [],
        enablesAfterInstalls: fresh.enablesAfterInstalls ?? [],
      };
}

/**
 * A plan's toggles, the enables that wait on its catalog moves (APPLY1-01),
 * and the enables that wait on its missing-dependency install (D-PL2-16).
 */
interface TogglePlan {
  readonly plan: ReconcilePlan;
  readonly deferredEnables: readonly PlannedPluginEnable[];
  readonly enablesAfterInstalls: readonly PlannedPluginEnable[];
}

interface PluginToggleAxes {
  readonly enable: boolean;
  readonly buildSuccess: (info: {
    scope: Scope;
    marketplace: string;
    plugin: string;
    version?: string;
    componentNames?: ComponentNames;
    /**
     * ENBL-07 / SURF-05 / WARN-01: the enable axis' degradation signals.
     * Always absent on the disable axis (a disable drops nothing and
     * materializes nothing -- it unstages everything), and absent on a clean
     * enable, so the disable arm's outcome shape is unchanged.
     */
    degradation?: EnableDegradationSignals;
  }) => PerEntryOutcome;
  readonly buildFailed: (info: {
    scope: Scope;
    marketplace: string;
    plugin: string;
    reason: Reason;
  }) => Extract<PerEntryOutcome, { kind: "plugin-enable-failed" | "plugin-disable-failed" }>;
}

type InstalledRowFacts = Pick<
  EnableDegradationSignals,
  "orphanRewake" | "hookTypeMismatch" | "hookMatcherMismatch" | "degradedKinds"
> & { readonly componentNames?: ComponentNames };

/**
 * SURF-05 / D-63-08 / WARN-01 / D-86-03: the component names and degradation signals an install
 * outcome carries onto its `(installed)` projection, so the reconcile composer
 * pushes the `orphan rewake`, `hook type mismatch` (HTYP-01), and
 * `hook matcher mismatch` (HEVT-02) tokens and raises the row to `warning`
 * with the `malformed skill` / `malformed command` token. Both the
 * config-driven install arm and the reload dependency-install arm spread this
 * one derivation. Omitted when false or empty (NREG-01), mirroring the
 * `postCommitWarnings` conditional spread at each call site.
 */
function installedRowFacts(result: InstalledRowFacts): InstalledRowFacts {
  return {
    ...(result.componentNames !== undefined && { componentNames: result.componentNames }),
    ...(result.orphanRewake === true && { orphanRewake: true }),
    ...(result.hookTypeMismatch === true && { hookTypeMismatch: true }),
    ...(result.hookMatcherMismatch === true && { hookMatcherMismatch: true }),
    ...(result.degradedKinds !== undefined &&
      result.degradedKinds.length > 0 && { degradedKinds: result.degradedKinds }),
  };
}

/**
 * The cause and undo steps of a failed enable or disable row. An enable that left
 * rollback partials carries its redacted chain and the redacted phases
 * (MIM-03, D-PL6-12). Otherwise an enable whose re-clone failed on a git
 * command carries the git failure's redacted chain, so the row shows the
 * remedy and git's output (D-SG-31), a refused workflow placement carries the
 * refusal, which names the way out (D-SI-02), and any other failure carries
 * neither. A failed disable carries only a refusal.
 */
function toggleFailureFields(result: {
  readonly error: Error;
  readonly rollbackPartials?: readonly { readonly phase: string; readonly cause?: Error }[];
}): {
  readonly cause?: Error;
  readonly rollbackPartials?: readonly { readonly phase: string; readonly cause?: Error }[];
} {
  if (result.rollbackPartials !== undefined) {
    return {
      cause: redactCauseChain(result.error),
      rollbackPartials: redactedRollbackPartials(result.rollbackPartials),
    };
  }

  const cause =
    result.error instanceof WorkflowPlacementRefusedError
      ? result.error
      : redactedGitFailure(result.error);
  return cause === undefined ? {} : { cause };
}

/**
 * RECON-03 note: `setPluginEnabled` documents that it never re-throws: its
 * cross-scope resolution and its transaction each sit inside a try whose
 * catch returns a typed failed outcome in orchestrated mode, and what follows
 * is a pure mapping. The orchestrated overload carries that contract in its
 * return type, so this loop reads the outcome without a guard of its own. The
 * exception is an enable that fails on an `InvalidGitHubBaseUrlError`, which
 * the mapping rethrows: it ends the reconcile pass, and the `apply` command
 * reports it as its command error (GHB-03). An enable that fails on it after
 * leaving a rollback partial or an MCP config rewrite (AFILE-04) returns its
 * failed outcome instead: the pass continues past that plugin, and a later
 * target that reads the base ends it.
 */
async function applyPluginToggles(
  opts: ApplyRunOptions,
  ops: ReconcilePlan["pluginsToEnable"] | ReconcilePlan["pluginsToDisable"],
  outcomes: PerEntryOutcome[],
  axes: PluginToggleAxes,
): Promise<void> {
  const setPluginEnabled = createEnableOperation(opts.hooksRouting);
  // Y6: successStatus is derivable from `enable` -- enable=true => "enabled",
  // enable=false => "disabled". Deriving it here closes a redundant-axis
  // footgun where a caller could pass an inconsistent (enable, successStatus)
  // pair (e.g. enable:true + successStatus:"disabled").
  const successStatus: "enabled" | "disabled" = axes.enable ? "enabled" : "disabled";
  for (const op of ops) {
    // D-SG-19: an enable that re-clones clones over the run's transport
    // context, through a view of its own, and its row names its own clone
    // (D-SG-22). A disable clones nothing.
    const transportContext = withOwnCloneNotes(opts.transportContext);
    // Y3 (PR #51): the orchestrated overload of setPluginEnabled returns
    // `Promise<EnableDisablePluginOutcome>` (no `| undefined`), so a
    // `if (result === undefined) continue` silent-vanish guard would be a
    // compile error. Closes S6's fourth loop without
    // duplicating the fail-loud wording in
    // `import/execute.ts::addOnePlannedMarketplace` (the type makes the
    // branch unreachable instead of routing through a row).
    // eslint-disable-next-line no-await-in-loop -- each toggle locks the scope (retries: 0)
    const result = await setPluginEnabled({
      ctx: opts.ctx,
      run: opts.run,
      cwd: opts.cwd,
      marketplace: op.marketplace,
      plugin: op.plugin,
      enable: axes.enable,
      scope: op.scope,
      notifications: { mode: "orchestrated" },
      transportContext,
      ...claimsReaderOf(opts),
    });
    const clone = cloneNoteOf(transportContext.notes, `${op.plugin}@${op.marketplace}`);

    if (result.status === successStatus) {
      // ENBL-07 / SURF-05 / WARN-01: only the enable arm carries degradation
      // signals (a disable materializes nothing, so it degrades nothing). The
      // literal comparison is what narrows the union -- `successStatus` is a
      // variable, so the guard above does not narrow on its own.
      const degradation: EnableDegradationSignals =
        result.status === "enabled" ? degradationFromEnable(result) : {};
      outcomes.push({
        ...axes.buildSuccess({
          scope: op.scope,
          marketplace: op.marketplace,
          plugin: op.plugin,
          ...(result.version !== undefined && { version: result.version }),
          ...(result.status === "enabled" &&
            result.componentNames !== undefined && { componentNames: result.componentNames }),
          ...(Object.keys(degradation).length > 0 && { degradation }),
        }),
        ...carriedMcpConfigNotices(result),
        // D-PL1-09: a disable stages nothing, so only the enable arm carries them.
        // D-SI-02: an enable removes nothing, so only the disable arm can keep
        // a workflow.
        ...(result.status === "enabled"
          ? carriedStagingWarnings(result)
          : carriedWorkflowKept(result)),
        ...clone,
      });
    } else if (result.status === "failed") {
      outcomes.push({
        ...axes.buildFailed({
          scope: op.scope,
          marketplace: op.marketplace,
          plugin: op.plugin,
          reason: result.reason,
        }),
        ...toggleFailureFields(result),
        // AFILE-04: a toggle that failed after its cascade rewrote the MCP
        // config still reports the rewrite.
        ...carriedMcpConfigNotices(result),
        ...clone,
      });
    }
    // skipped (idempotent) -> intentionally drop; the steady state isn't a
    // user-visible action.
  }
}

/**
 * LOAD-01 / D-06-02: stamp the consequence-disable marker on the records this
 * pass just transitioned, in ONE locked transaction for the whole bucket.
 *
 * SPLIT-02 / NFR-1: the write routes through `withStateGuard` -> `saveState`,
 * never a bare atomic JSON write, and every path comes from the branded
 * `ScopedLocations` bundle. CR-01: it takes its own per-scope lock, which is
 * legal because the surrounding apply region holds none.
 *
 * Only a record the step itself flipped from enabled to disabled is stamped. A
 * record already disabled for any other reason -- the user's own `disable`, or
 * a config-declared `enabled: false` -- is left alone, which is what keeps the
 * user's own choice distinguishable from the check's consequence.
 *
 * A record that vanished between the transition and this write is skipped: the
 * marker is re-derived every pass, so there is nothing to recover.
 */
async function stampDependencyDisabled(
  opts: ApplyRunOptions,
  scope: Scope,
  transitioned: readonly PlannedDependencyDisable[],
): Promise<void> {
  const loc = locationsFor(scope, opts.cwd);
  await withStateGuard(loc, (fresh) => {
    for (const op of transitioned) {
      const record = ownValue(ownValue(fresh.marketplaces, op.marketplace)?.plugins, op.plugin);
      if (record !== undefined) {
        record.dependencyDisabled = true;
      }
    }
  });
}

/**
 * LOAD-01: perform the load-time disable for every plugin the planner found
 * held down by an unsatisfied declaration.
 *
 * The disable itself is delegated to `setPluginEnabled` in orchestrated mode,
 * the same seam the toggle buckets drive. That is what makes the plugin
 * actually stop loading: resource discovery walks the materialized directories
 * and never reads a record, so flipping `enabled` without the unstage cascade
 * would leave every skill, prompt, agent, MCP entry and hook of a "disabled"
 * plugin live on the next session. RECON-03: the orchestrated mode SKIPS the
 * config write-back, so the consequence-disable never makes the user's own
 * `claude-plugins.json` claim a choice they did not make (D-04-02 / LOAD-02).
 *
 * The marker is stamped afterwards, in one transaction for the whole bucket,
 * because `setPluginEnabled` owns its own lock and `toDisabledRecord` takes no
 * third argument. A crash between the two writes leaves a disabled record with
 * no marker; the next pass re-derives the same verdict, keeps the record down
 * and plans no enable for it, so the hold survives the gap.
 *
 * An already-disabled record answers idempotently and is neither stamped nor
 * reported -- a row for it would break the load-time silence contract on every
 * reload of an unchanged tree (RECON-05).
 *
 * CR-01: each row lands in `outcomes` as its disable commits, BEFORE the stamp
 * write. The stamp takes its own lock and can throw, and the `runScopeIsolated`
 * wrapper at the call site converts that throw into one `state.json` row --
 * so a row this loop still held would be dropped for a disable that already
 * happened, leaving the user with plugins gone from the session and no names,
 * no `{dependency unsatisfied}` brace and no remedy. The next pass re-derives
 * the same verdict, reaches the idempotent already-disabled arm and reports
 * nothing, so a row lost here is lost permanently. Emitting inside the loop
 * also matches every sibling apply step; no other producer appends to
 * `outcomes` between here and the stamp, so the ordering is unchanged.
 *
 * `opts.stampDependencyDisabled` is the seam that pins this. It exists because
 * the ordering has no other observable: a test that fails the stamp through the
 * filesystem fails the disable first. A case injects a throwing stamp and
 * asserts the disable rows still reach the cascade beside the `state.json` row
 * the wrapper builds from the throw.
 */
async function applyDependencyDisables(
  opts: ApplyRunOptions,
  scope: Scope,
  ops: readonly PlannedDependencyDisable[],
  outcomes: { push: (...rows: PluginRow[]) => number },
  disabledOutcome: (
    op: PlannedDependencyDisable,
    version: string | undefined,
  ) => PluginDependencyDisabledOutcome = dependencyDisabledOutcome,
): Promise<void> {
  const setPluginEnabled = createEnableOperation(opts.hooksRouting);
  const transitioned: PlannedDependencyDisable[] = [];
  for (const op of ops) {
    // eslint-disable-next-line no-await-in-loop -- each disable locks the scope (retries: 0)
    const result = await setPluginEnabled({
      ctx: opts.ctx,
      run: opts.run,
      cwd: opts.cwd,
      marketplace: op.marketplace,
      plugin: op.plugin,
      enable: false,
      scope: op.scope,
      notifications: { mode: "orchestrated" },
      ...claimsReaderOf(opts),
    });

    if (result.status === "disabled") {
      transitioned.push(op);
      outcomes.push({
        ...disabledOutcome(op, result.version),
        ...carriedWorkflowKept(result),
        ...carriedMcpConfigNotices(result),
      });
    } else if (result.status === "failed") {
      outcomes.push({
        kind: "plugin-disable-failed",
        scope: op.scope,
        marketplace: op.marketplace,
        plugin: op.plugin,
        reason: result.reason,
        ...toggleFailureFields(result),
        ...carriedMcpConfigNotices(result),
      });
    }
  }

  if (transitioned.length > 0) {
    const stamp = opts.stampDependencyDisabled;
    await (stamp === undefined
      ? stampDependencyDisabled(opts, scope, transitioned)
      : stamp(scope, transitioned));
  }
}

const ENABLE_AXES: PluginToggleAxes = {
  enable: true,
  // The signals ride `PluginEnabledOutcome` FLAT (it extends
  // `EnableDegradationSignals`), so the nested carrier is spread here.
  buildSuccess: ({ degradation, ...info }) => ({
    kind: "plugin-enabled",
    ...info,
    ...degradation,
  }),
  buildFailed: (info) => ({ kind: "plugin-enable-failed", ...info }),
};

/**
 * The two `applyPluginToggles` calls and the LOAD-01 dependency-disable step,
 * run against round 1's plan (no config install landed) or against
 * `refreshTogglePlan`'s D-09-07 replacement plan (one did). WR-02-style
 * isolation wraps the dependency-disable step's own stamp write, whose throw
 * would otherwise discard every outcome accumulated for both scopes.
 */
async function applyToggleSteps(
  opts: ApplyRunOptions,
  plan: ReconcilePlan,
  outcomes: PerEntryOutcome[],
): Promise<void> {
  await applyPluginToggles(opts, plan.pluginsToEnable, outcomes, ENABLE_AXES);
  await applyPluginToggles(opts, plan.pluginsToDisable, outcomes, {
    enable: false,
    // `degradation` is destructured off and DISCARDED: a disable materializes
    // nothing, so it has no degradation signals to report. Object spread
    // bypasses the excess-property check, so dropping the field explicitly is
    // what keeps a stray signal off the disabled outcome.
    buildSuccess: ({ degradation: _degradation, ...info }) => ({
      kind: "plugin-disabled",
      ...info,
    }),
    buildFailed: (info) => ({ kind: "plugin-disable-failed", ...info }),
  });
  await runScopeIsolated(plan.scope, outcomes, () =>
    applyDependencyDisables(opts, plan.scope, plan.pluginsToDependencyDisable, outcomes),
  );
}

/**
 * Per-scope apply pass. Drives the orchestrators in the documented order
 * so each step's precondition is established by the previous step. NO
 * outer lock -- each orchestrator owns its per-scope critical section
 * (CR-01).
 *
 * Order rationale (data dependency):
 *   1. uninstall plugins whose marketplace is staying. The planner's
 *      `buildUninstallBucket` (`plan.ts::buildUninstallBucket`) deliberately
 *      EXCLUDES plugins under a to-be-removed marketplace (the
 *      removeMarketplace cascade unstages those whole-cloth, as WR-02 at
 *      `foldRemoveOutcome` reiterates) -- so this step targets only the
 *      "plugin declaration dropped, marketplace kept" axis. Running it
 *      first leaves the marketplace-remove step in step 2 with the
 *      smallest possible cascade footprint.
 *   2. remove marketplaces declared dropped (cascade-unstages any
 *      remaining plugins under them as a single transaction).
 *   3. add new marketplaces BEFORE installing into them.
 *   4. install new plugins under the marketplaces from step 3.
 *   4a. D-09-07: when step 4 installed a plugin, re-run the read pass for this
 *      scope and take ONLY its toggle buckets, its missing-dependency bucket,
 *      and the enables that wait -- the round-1 plan's own uninstall / remove
 *      / add / install buckets and its source-mismatch rows are never
 *      re-driven. This is what lets a dependent step 4 just satisfied stay up
 *      in the SAME apply; step 4 installing nothing leaves the round-1 plan
 *      standing and costs nothing extra.
 *   5. enable plugins newly declared enabled (round-1 or 4a's replacement).
 *   6. disable plugins newly declared disabled (round-1 or 4a's replacement).
 *   7. disable plugins the load-time check holds down (LOAD-01, round-1 or
 *      4a's replacement). It runs AFTER both toggle steps so a record the
 *      config already disabled in step 6 answers this step idempotently and
 *      is left unstamped (D-06-02). WR-05: a plugin INSTALLED by step 4 is
 *      not held down by the round-1 bucket, which the read pass built from a
 *      verdict over the pre-install snapshot, where that plugin has no record
 *      and is therefore no declarer; step 4a's re-plan holds it down. D-PL2-02:
 *      a dependent whose unmet need is a planned install is not held down
 *      here, since that install runs later in the same apply.
 *   8. source-mismatch / dangling rows (report-only), ALWAYS from the
 *      round-1 plan (D-09-07) -- folded last.
 *
 * D-PL2-01: the missing-dependency install (MISS-01) is not a step of this
 * pass. It runs in `convergeScope` after the catalog moves, so it sees the
 * versions they land, and the enables that wait on it run after it. Returns
 * the toggles plan the convergence starts from.
 */
async function applyPlan(
  reader: ReconcileStateReader,
  opts: ApplyRunOptions,
  round1: TogglePlan,
  outcomes: PerEntryOutcome[],
): Promise<TogglePlan | undefined> {
  const plan = round1.plan;
  await applyPluginUninstalls(opts, plan, outcomes);
  await applyMarketplaceRemoves(opts, plan, outcomes);
  if (opts.reviewNeeded) {
    return round1;
  }

  const add = () => applyMarketplaceAdds(opts, plan, outcomes);
  await (opts.marketplaceSignal ? runWithGitAbortSignal(opts.marketplaceSignal, add) : add());
  const installs = await installsAfterAdds(reader, opts, plan, outcomes);
  if (!installs) {
    return undefined;
  }

  const installed = await applyPluginInstalls(opts, installs, outcomes);
  const installedDisabled = await applyDeclaredDisabledInstalls(reader, opts, plan.scope, outcomes);
  if (await rebuildChanged(opts, plan.scope)) {
    return round1;
  }

  const toggles =
    installed || installedDisabled
      ? await refreshTogglePlan(reader, opts, round1, outcomes)
      : round1;
  if (!toggles) {
    return round1;
  }

  await applyToggleSteps(opts, toggles.plan, outcomes);
  const repairedMarketplaces = new Set(plan.marketplacesToAdd.map((op) => op.marketplace));
  outcomes.push(
    ...sourceMismatchOutcomes({
      ...plan,
      sourceMismatches: plan.sourceMismatches.filter(
        (mismatch) =>
          mismatch.cause !== "source-mismatch" || !repairedMarketplaces.has(mismatch.marketplace),
      ),
    }),
  );
  return toggles;
}

/**
 * APL-02 / D-08 / D-10: converge one scope on its catalog, after its apply
 * pass. Only a scope whose read pass produced a plan gets here: a pristine
 * scope (WR-05) and a scope whose config the read pass rejected (CFG-03) have
 * none. The state is read fresh, so the planner takes no plan: the scope
 * already reflects it. A read that throws moves nothing and becomes the
 * `state.json` row every isolated step reports (WR-01), pushed onto
 * `failures`, so `apply` never says it has nothing to change while the
 * scope's moves stay pending (NFR-3).
 *
 * APPLY1-01: the moves run as one cascade, dependencies first (D-26), with
 * each deferred enable in its place (`runCascade`). D-PL2-01: the
 * missing-dependency install and the enables that wait on it follow
 * (`installAfterMoves`). Whatever lands, the scope is then judged as it
 * stands (`judgeScopeAfterCascade`), so no `apply` leaves an enabled plugin
 * on an unmet or disabled dependency. The judgement, the hold rows and the
 * rows of the steps that ran also go out when the pass ends on an
 * `InvalidGitHubBaseUrlError` (GHB-03), which still ends the pass.
 *
 * D-PL2-16: the cascade is planned with the enables that wait on the install
 * too, so a waiting record's own move is planned; only the deferred enables
 * run as cascade steps. WR-06: a step that declares a waiting record's move
 * waits with it (`movesAfterInstalls`), so the steps after the install keep
 * the dependencies-first order (D-26).
 */
async function convergeScope(
  reader: ReconcileStateReader,
  restoreDeferredPin: DeferredPinRestore,
  opts: ApplyRunOptions,
  scope: Scope,
  toggles: TogglePlan,
  outcomes: PerEntryOutcome[],
  failures: PerEntryOutcome[],
): Promise<void> {
  const locations = locationsFor(scope, opts.cwd);
  const deferred = toggles.deferredEnables;
  const waiting = new Set(toggles.enablesAfterInstalls.map(pluginKey));
  const planned: { cascade?: ConvergenceCascade; before?: CascadeStart } = {};
  await runScopeIsolated(scope, failures, async () => {
    const state = await reader.loadState(locations.extensionRoot);
    const enable = new Set([...deferred.map(pluginKey), ...waiting]);
    planned.cascade = await planConvergenceCascade({
      scope,
      state,
      locations,
      enable,
      mcpImplementation: opts.run.softDeps.mcpImplementation,
    });
    const verdict = await buildScopeSatisfactionVerdict({ state, locations });
    planned.before = { state, unsatisfied: verdict.ok ? verdict.unsatisfied : [] };
  });
  const { cascade, before } = planned;
  if (cascade === undefined || before === undefined) {
    return;
  }

  // WR-D: an enable the toggle step could not make is a dependency that did
  // not land for every step that declares it.
  const failed: FailedSteps = {
    all: new Set(failedEnables(outcomes, scope)),
    own: new Set(),
  };
  const reports: StepReport[] = [];
  const after: AfterMoves = { rows: [], steps: [], landed: false };
  try {
    const run = {
      scope,
      deferred,
      waiting,
      afterInstalls: movesAfterInstalls(cascade, waiting),
      before: before.state,
      restoreDeferredPin,
      failed,
      reports,
      sink: outcomes,
    };
    await runCascade(opts, cascade, run);
    await installAfterMoves(reader, opts, toggles, { ...run, cascade, after });
  } finally {
    const disabled: PluginRow[] = [];
    const enabledAtEnd = new Set<string>();
    const trailing = new Set<string>();
    const copyFailures: IndexFailure[] = [];
    await runScopeIsolated(scope, outcomes, () =>
      judgeScopeAfterCascade(reader, opts, scope, {
        cascade,
        before,
        failed,
        // D-PL2-01: an install or enable after the moves changed the scope too.
        ran: reports.length > 0 || after.landed,
        refused: refusedDisables(outcomes, scope),
        disabled,
        enabledAtEnd,
        refusedInstalls: new Set(
          after.rows.flatMap((row) =>
            row.kind === "plugin-install-failed" ? [pluginKey(row)] : [],
          ),
        ),
        trailing,
        copyFailures,
      }),
    );
    reportRefusedCopies(scope, [cascade.installedCopyFailure, ...copyFailures], outcomes);
    const kept = withoutUndoneEnables(outcomes, scope, disabled);
    const steps = withoutUndoneStepEnables(after.steps, scope, kept);
    outcomes.push(
      ...cascadeRows(cascade, reports, {
        after: after.rows,
        afterSteps: steps.reports,
        disabled: withoutUndoneEnables(after.rows, scope, steps.disabled),
        enabledAtEnd,
        trailing,
      }),
    );
  }
}

/**
 * The rows the steps after the catalog moves report, and whether one may have
 * changed the scope.
 */
interface AfterMoves {
  readonly rows: PerEntryOutcome[];
  /** The reports of the steps after the install, which follow `rows`. */
  readonly steps: StepReport[];
  landed: boolean;
}

/** What `installAfterMoves` reads besides the toggles plan. */
interface AfterMovesRun extends CascadeRun {
  readonly cascade: ConvergenceCascade;
  readonly after: AfterMoves;
}

/**
 * D-PL2-01 / D-PL2-16: the steps after the catalog moves. MISS-01 installs
 * the toggles plan's bucket, or, once a cascade step ran, the bucket of the
 * scope as the moves left it, so a dependency a moved version needs is
 * installed in this apply. When it installed or found anything, or an enable
 * waits on it, the scope is read again and each record the fresh plan
 * enables that waited on the install is enabled, right after its own catalog
 * move. A waiting record's move whose enable did not come reports why it did
 * not run (D-PL2-18). A read that fails becomes the `state.json` row and
 * leaves the rest to the judgement.
 */
async function installAfterMoves(
  reader: ReconcileStateReader,
  opts: ApplyRunOptions,
  toggles: TogglePlan,
  run: AfterMovesRun,
): Promise<void> {
  const { after, scope } = run;
  let bucket = toggles.plan.pluginsToDependencyInstall;
  if (run.reports.length > 0) {
    const moved = await readPlainPlan(reader, opts, scope, after.rows);
    // WR-05: the toggles plan's bucket predates the moves, so a read that
    // fails installs nothing; its row reports it once.
    if (moved.plan === undefined) {
      return;
    }

    bucket = moved.plan.pluginsToDependencyInstall;
  }

  // WR-01: an install can commit before a later one throws (GHB-03), so the
  // judgement reads the scope again once any install or enable is tried.
  after.landed = bucket.length > 0;
  const satisfied = await applyDependencyInstalls(opts, bucket, after.rows);
  if (!satisfied && run.waiting.size === 0) {
    return;
  }

  // The waiting records are neither in the toggles plan's enables nor
  // deferred, so no enable runs twice.
  const fresh = await readPlainPlan(reader, opts, scope, after.rows);
  const enables = (fresh.plan?.pluginsToEnable ?? []).filter((op) =>
    run.waiting.has(pluginKey(op)),
  );
  const steps = stepsAfterInstalls(run.cascade, run, enables);
  after.landed ||= steps.length > 0;
  await runAfterInstallSteps(opts, steps, { ...run, reports: after.steps });
}

/**
 * Runs the steps after the missing-dependency install, in the order
 * `stepsAfterInstalls` gives them. D-PL2-18: a waiting record's move whose
 * enable did not come does not run and reports `(skipped) {dependency
 * failed}`. WR-06: a step that declares such a move, or a step that did not
 * land, does not run either, as in the cascade, and reports what the cascade
 * reports for it; the judgement's `(disabled)` row replaces that row for an
 * enabled record it held. A waiting record's step whose enable came is not
 * held by its dependencies: the fresh plan already judged that enable.
 */
async function runAfterInstallSteps(
  opts: ApplyRunOptions,
  steps: readonly CascadeStep[],
  run: AfterMovesRun,
): Promise<void> {
  const unreleased = new Set(
    steps.filter((step) => step.waiting === true && step.enable === undefined).map((s) => s.key),
  );
  // WR-08: a step that does not run reports what the cascade reports for it.
  await runSteps(
    opts,
    steps,
    run,
    (step) =>
      unreleased.has(step.key) ||
      (!run.waiting.has(step.key) &&
        cascadeDependencies(run.cascade, step.key).some(
          (dep) => unreleased.has(dep) || run.failed.all.has(dep),
        )),
  );
}

/**
 * `readPlainPlanForScope` for `apply` after its moves, isolated: a throw or a
 * config that turned invalid becomes its rows in `rows` and answers no plan.
 */
async function readPlainPlan(
  reader: ReconcileStateReader,
  opts: ApplyRunOptions,
  scope: Scope,
  rows: PerEntryOutcome[],
): Promise<ScopeReadResult> {
  let fresh: ScopeReadResult = { plan: undefined, invalidOutcomes: [] };
  await runScopeIsolated(scope, rows, async () => {
    fresh = await readPlainPlanForScope(reader, scope, opts.cwd, refreshReview(opts));
  });
  rows.push(...fresh.invalidOutcomes);
  requiresReview(opts, scope, fresh, Boolean(opts.rebuild));
  return fresh;
}

/**
 * WR-B: a plugin the toggle step enabled and the judgement disabled again is
 * as it was before the apply, so neither its `(installed)` row nor its
 * `(disabled)` row is reported; the failure that held it has its own row.
 */
function withoutUndoneEnables(
  outcomes: PerEntryOutcome[],
  scope: Scope,
  disabled: readonly PluginRow[],
): PluginRow[] {
  const disabledKeys = new Set(
    disabled.filter((row) => row.kind === "plugin-dependency-disabled").map(pluginKey),
  );
  const isUndone = (outcome: PerEntryOutcome): outcome is PluginRow =>
    outcome.kind === "plugin-enabled" &&
    outcome.scope === scope &&
    disabledKeys.has(pluginKey(outcome));
  const undone = new Set(outcomes.filter(isUndone).map(pluginKey));
  outcomes.splice(0, outcomes.length, ...outcomes.filter((outcome) => !isUndone(outcome)));
  return disabled.filter((row) => !undone.has(pluginKey(row)));
}

/**
 * WR-B over the reports of the steps after the install: an enable the
 * judgement undid reports neither row, as `withoutUndoneEnables` drops them.
 */
function withoutUndoneStepEnables(
  reports: readonly StepReport[],
  scope: Scope,
  disabled: readonly PluginRow[],
): { readonly reports: StepReport[]; readonly disabled: PluginRow[] } {
  const rows = reports.flatMap((report) => report.rows);
  const remaining = withoutUndoneEnables(rows, scope, disabled);
  const kept = new Set(rows);
  return {
    reports: reports.map((report) => ({
      ...report,
      rows: report.rows.filter((row) => kept.has(row)),
    })),
    disabled: remaining,
  };
}

function failedEnables(outcomes: readonly PerEntryOutcome[], scope: Scope): readonly string[] {
  return keysOfKind(outcomes, scope, "plugin-enable-failed");
}

/** The plugins whose disable this apply already tried and was refused. */
function refusedDisables(outcomes: readonly PerEntryOutcome[], scope: Scope): ReadonlySet<string> {
  return new Set(keysOfKind(outcomes, scope, "plugin-disable-failed"));
}

function keysOfKind(
  outcomes: readonly PerEntryOutcome[],
  scope: Scope,
  kind: "plugin-enable-failed" | "plugin-disable-failed",
): string[] {
  return outcomes.flatMap((outcome) =>
    outcome.kind === kind && outcome.scope === scope ? [pluginKey(outcome)] : [],
  );
}

function pluginKey(op: { readonly plugin: string; readonly marketplace: string }): string {
  return `${op.plugin}@${op.marketplace}`;
}

/** The scope before the cascade: its state, and what the load-time check left unmet. */
interface CascadeStart {
  readonly state: ExtensionState;
  readonly unsatisfied: readonly UnsatisfiedDeclaration[];
}

/**
 * The cascade steps that did not land: every one, and the moves that failed on
 * their own, with the reasons their rows gave.
 */
interface FailedSteps {
  readonly all: Set<string>;
  readonly own: Set<string>;
}

/** One step's rows, keyed so the judgement after the cascade can replace them. */
interface StepReport {
  readonly key: string;
  readonly rows: readonly PerEntryOutcome[];
  /** A row the judgement's `(disabled)` row replaces: the step did not run. */
  readonly replaceable?: true;
}

/**
 * IN-C: whether a move landed. A deferred record's move only refreshes its pin
 * and answers `{already disabled}`; its enable decides. A move that landed on
 * another version than the plan judged landed too: the judgement after the
 * cascade measures it.
 */
function moveLanded(result: PluginUpdateOutcome, deferred: boolean): boolean {
  if (result.partition === "skipped") {
    return deferred && result.reasons.includes("already disabled");
  }

  return result.partition !== "failed";
}

/**
 * APPLY1-01: the cascade's steps in order, dependencies first: each move, and
 * each deferred enable, which follows its own move (CR-03) or, with no move of
 * its own, the steps it waits on. D-PL2-16: the move of a record whose enable
 * waits on the missing-dependency install runs with that enable, after it.
 * WR-06: so does each move that declares such a move, with its own deferred
 * enable (`movesAfterInstalls`).
 */
function cascadeSteps(
  cascade: ConvergenceCascade,
  run: Pick<CascadeRun, "deferred" | "afterInstalls">,
): readonly CascadeStep[] {
  const { deferred, afterInstalls } = run;
  const enables = new Map(deferred.map((op) => [pluginKey(op), op]));
  const ready = cascade.plan.moves.filter((move) => !afterInstalls.has(pluginKey(move)));
  const moved = ready.map((move): CascadeStep => {
    const enable = enables.get(pluginKey(move));
    return { key: pluginKey(move), move, ...(enable !== undefined && { enable }) };
  });
  const movedKeys = new Set(moved.map((step) => step.key));
  const alone = deferred
    .filter((op) => !movedKeys.has(pluginKey(op)) && !afterInstalls.has(pluginKey(op)))
    .map((op): CascadeStep => ({ key: pluginKey(op), enable: op }));
  return dependenciesFirst([...moved, ...alone], (step) => step.key, cascade.declarations);
}

/** What one cascade run needs besides the cascade. */
interface CascadeRun {
  readonly scope: Scope;
  readonly deferred: readonly PlannedPluginEnable[];
  /** D-PL2-16: the records whose enable waits on the missing-dependency install. */
  readonly waiting: ReadonlySet<string>;
  /** WR-06: the moves that run after that install (`movesAfterInstalls`). */
  readonly afterInstalls: ReadonlySet<string>;
  /** The scope before the cascade, whose pins a failed deferred enable restores. */
  readonly before: ExtensionState;
  /** The composition-owned operation that restores that pin. */
  readonly restoreDeferredPin: DeferredPinRestore;
  readonly failed: FailedSteps;
  readonly reports: StepReport[];
  /** Where a fault in a step's restore or collection tail is reported (`runScopeIsolated`). */
  readonly sink: PerEntryOutcome[];
}

/**
 * APPLY1-01: runs the cascade's steps in order. A step that declares one that
 * did not land is not run (`runSteps`).
 */
async function runCascade(
  opts: ApplyRunOptions,
  cascade: ConvergenceCascade,
  run: CascadeRun,
): Promise<void> {
  await runSteps(
    opts,
    cascadeSteps(cascade, run),
    run,
    (step) =>
      run.failed.all.has(step.key) ||
      cascadeDependencies(cascade, step.key).some((dep) => run.failed.all.has(dep)),
  );
}

/**
 * Runs `steps` in order. A step `blocked` holds back is not run and did not
 * land: a move reports `(skipped) {dependency failed}`; a deferred enable
 * leaves its record as it was and reports nothing (WR-B).
 */
async function runSteps(
  opts: ApplyRunOptions,
  steps: readonly CascadeStep[],
  run: CascadeRun,
  blocked: (step: CascadeStep) => boolean,
): Promise<void> {
  const convergePlugin = createConvergeOperation(opts.hooksRouting, opts.completionCache);
  for (const step of steps) {
    if (blocked(step)) {
      run.failed.all.add(step.key);
      run.reports.push({ key: step.key, rows: dependencyFailedRows(step), replaceable: true });
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- each step locks the scope (retries: 0)
    await runStep(opts, convergePlugin, step, run);
    // eslint-disable-next-line no-await-in-loop -- each install locks the scope (retries: 0)
    await bringOptionalOfMove(opts, run, step);
  }
}

/**
 * D-CPL5-07: the missing optional dependencies of the version that `step`
 * landed. Its own row gets the sentence for the ones that stay out by choice,
 * and their rows follow it. A step that changed no version, or did not land,
 * brings none, and neither does an enable alone.
 */
async function bringOptionalOfMove(
  opts: ApplyRunOptions,
  run: CascadeRun,
  step: CascadeStep,
): Promise<void> {
  const report = run.reports.at(-1);
  if (!report?.rows.some((row) => landedVersion(row, step))) {
    return;
  }

  const optional = await installOptionalDependencies({
    parents: [step.key],
    install: createDependencyInstallOperation(opts.hooksRouting, opts.completionCache),
    shared: {
      ctx: opts.ctx,
      run: opts.run,
      scope: run.scope,
      cwd: opts.cwd,
      transportContext: withOwnCloneNotes(opts.transportContext),
      ...claimsReaderOf(opts),
    },
  });
  const note = optionalNote(leftOutNote(optional.declined), optional.warning);
  run.reports[run.reports.length - 1] = {
    ...report,
    rows: [
      ...report.rows.map((row) =>
        landedVersion(row, step)
          ? {
              ...row,
              row: withRowNote(row.row, note),
              ...carriedMcpConfigNotices({
                mcpConfigNotices: [...(row.mcpConfigNotices ?? []), ...optional.mcpConfigNotices],
              }),
            }
          : row,
      ),
      ...optionalDependencyOutcomes(run.scope, optional),
    ],
  };
}

/** The row of a move that landed another version, in either of its two forms. */
interface LandedMoveOutcome extends PluginConvergedOutcome {
  readonly row: Extract<
    PluginConvergedOutcome["row"],
    { readonly status: "updated" | "partially-installed" }
  >;
}

/** Whether `outcome` is the row of the version that the move of `step` landed. */
function landedVersion(outcome: PerEntryOutcome, step: CascadeStep): outcome is LandedMoveOutcome {
  return (
    outcome.kind === "plugin-converged" &&
    pluginKey(outcome) === step.key &&
    (outcome.row.status === "updated" || outcome.row.status === "partially-installed")
  );
}

/**
 * The `(skipped) {dependency failed}` row of a move whose dependency did not
 * land: an enabled record's move, or a waiting record's whose enable did not
 * come (D-PL2-18).
 */
function dependencyFailedRows(step: CascadeStep): PerEntryOutcome[] {
  // A deferred enable that did not run leaves its record as it was: no row (WR-B).
  return step.move === undefined || step.enable !== undefined
    ? []
    : convergedMoveOutcomes(step.move, {
        partition: "skipped",
        name: step.move.plugin,
        fromVersion: step.move.fromVersion,
        notes: [],
        reasons: ["dependency failed"],
        declaresAgents: false,
        declaresMcp: false,
        declaresWorkflows: false,
      });
}

/** The failed move row, retaining the enable failure's recovery details. */
function failedMoveRows(move: PlannedMove, failure: PluginEnableFailedOutcome): PerEntryOutcome[] {
  const outcomes = convergedMoveOutcomes(move, {
    partition: "failed",
    name: move.plugin,
    fromVersion: move.fromVersion,
    toVersion: move.toVersion,
    notes: [],
    reasons: [],
    declaresAgents: false,
    declaresMcp: false,
    declaresWorkflows: false,
  });
  return outcomes.map((outcome) => ({
    ...outcome,
    ...carriedMcpConfigNotices(failure),
    row: { ...outcome.row, ...failedRowFromOutcome(failure) },
  }));
}

/**
 * Runs one step and records its rows and whether it landed. A deferred
 * record's move refreshes its pin and its enable then materializes the new
 * version, so a failed enable is a failed move: its pin goes back to what it
 * was, and it reports the move's `(failed)` row. A landed one reports
 * the rows `landedStepRows` gives.
 */
async function runStep(
  opts: ApplyRunOptions,
  convergePlugin: ReturnType<typeof createConvergeOperation>,
  step: CascadeStep,
  run: CascadeRun,
): Promise<void> {
  if (step.move === undefined) {
    const rows: PerEntryOutcome[] = [];
    if (!(await enableStep(opts, step.enable, rows))) {
      run.failed.all.add(step.key);
    }

    run.reports.push({ key: step.key, rows, replaceable: true });
    return;
  }

  const move = step.move;
  const collect = { requested: false };
  // At the same revision, only growth forces materialization. A change of
  // names alone goes through preflight in case another run already moved it.
  const rematerialize = move.grew && !move.revisionChanged;
  // D-SG-19: the move clones over the run's transport context, through a view
  // of its own, and its rows name the move's clone (D-SG-22).
  const transportContext = withOwnCloneNotes(opts.transportContext);
  const result = await convergePlugin({
    plugin: move.plugin,
    marketplace: move.marketplace,
    scope: run.scope,
    cwd: opts.cwd,
    partial: move.partial,
    mcpImplementation: opts.run.softDeps.mcpImplementation,
    rematerialize,
    // WR-3: a held-down record's clones are collected once its enable is known.
    ...(step.enable !== undefined && { cleanupClones: deferCollection(collect) }),
    transportContext,
    ...claimsReaderOf(opts),
  });
  const clone = cloneNoteOf(transportContext.notes, pluginKey(move));
  const enable = step.enable;
  if (!moveLanded(result, enable !== undefined) || enable === undefined) {
    const landed = moveLanded(result, false);
    if (!landed) {
      run.failed.all.add(step.key);
      run.failed.own.add(step.key);
    }

    run.reports.push({
      key: step.key,
      rows: withMoveClone(
        rematerialize ? grownMoveOutcomes(move, result) : convergedMoveOutcomes(move, result),
        clone,
      ),
    });
    return;
  }

  const enabled: PerEntryOutcome[] = [];
  const landed = await enableStep(opts, enable, enabled);
  // The step's rows are recorded before the tail that can throw, so a fault in
  // the restore or the collection cannot lose them or the failed key.
  if (!landed) {
    run.failed.all.add(step.key);
  }

  const rows = deferredStepRows(step, move, result, enabled, landed);
  run.reports.push({ key: step.key, rows: withMoveClone(rows, clone) });

  await runScopeIsolated(run.scope, run.sink, async () => {
    if (!landed) {
      await run.restoreDeferredPin(run.scope, pluginKey(move), run.before);
    }

    if (collect.requested) {
      await collectClones(locationsFor(run.scope, opts.cwd));
    }
  });
}

function deferredStepRows(
  step: CascadeStep,
  move: PlannedMove,
  result: PluginUpdateOutcome,
  enabled: readonly PerEntryOutcome[],
  landed: boolean,
): readonly PerEntryOutcome[] {
  if (result.partition === "unchanged" && move.toCommit !== move.fromCommit) {
    // The pin did not move. Only the enable has a result to report.
    return enabled;
  }

  if (landed) {
    return landedStepRows(step, move, enabled);
  }

  const failures = enabled.filter(
    (outcome): outcome is PluginEnableFailedOutcome => outcome.kind === "plugin-enable-failed",
  );
  return failures.flatMap((failure) => failedMoveRows(move, failure));
}

/**
 * The rows of a step whose move and enable both landed. A waiting record's
 * step reports the move's row and then the enable's own rows (D-PL2-18). A
 * deferred record's step reports one net row (WR-02): the enable's rows for a
 * growth-only move, which keeps the version, else the move's `(updated)` row.
 * That row carries the markers of the enable that landed (D-MB-07).
 */
function landedStepRows(
  step: CascadeStep,
  move: PlannedMove,
  enabled: readonly PerEntryOutcome[],
): readonly PerEntryOutcome[] {
  if (step.waiting === true) {
    return [enabledMoveOutcome(move), ...enabled];
  }

  if (!move.revisionChanged) {
    return enabled;
  }

  const enables = enabled.filter((outcome) => outcome.kind === "plugin-enabled");
  const stagingWarnings = enables.flatMap((outcome) => outcome.stagingWarnings ?? []);
  const mcpConfigNotices = enables.flatMap((outcome) => outcome.mcpConfigNotices ?? []);
  return [
    {
      ...enabledMoveOutcome(move, enables[0]),
      ...(stagingWarnings.length > 0 && { stagingWarnings }),
      ...(mcpConfigNotices.length > 0 && { mcpConfigNotices }),
    },
  ];
}

/**
 * The clone collection a held-down record's move defers to `runStep`: the
 * runner asks for it only when the pin's commit moved.
 */
function deferCollection(collect: { requested: boolean }): () => Promise<void> {
  return () => {
    collect.requested = true;
    return Promise.resolve();
  };
}

/**
 * D-19-01: clone cleanup is hygienic, as the runner's own is
 * (`update-preflight.ts::refreshDisabledPluginUpdate`): a failure is traced and
 * a later lifecycle operation retries it. D-PL7-05: the GC takes a fresh scope
 * lock, so a held lock is such a failure.
 */
async function collectClones(locations: ScopedLocations): Promise<void> {
  try {
    await collectPluginClonesLocked(locations);
  } catch (err) {
    hookDebugLog(`apply: clone cleanup failed: ${errorMessage(err)}`, "reconcile");
  }
}

/** Enables one record; answers whether it landed. */
async function enableStep(
  opts: ApplyRunOptions,
  op: PlannedPluginEnable,
  outcomes: PerEntryOutcome[],
): Promise<boolean> {
  await applyPluginToggles(opts, [op], outcomes, ENABLE_AXES);
  return outcomes.every((outcome) => outcome.kind === "plugin-enabled");
}

/**
 * The record fields a pin refresh rewrites
 * (`update-preflight.ts::refreshDisabledRecord`). The list comes from the
 * refresh's own, so a field the refresh starts to write is restored too.
 */
const PIN_FIELDS: readonly (keyof PluginInstallRecord)[] = [...DISABLED_PIN_FIELDS, "updatedAt"];

/** The pin fields `record` holds, without the ones it lacks. */
function pinOf(record: PluginInstallRecord): Partial<PluginInstallRecord> {
  return Object.fromEntries(
    PIN_FIELDS.filter((field) => Object.hasOwn(record, field)).map((field) => [
      field,
      record[field],
    ]),
  );
}

/**
 * MREC-01: puts back each pin field of `pin` and removes each pin field `pin`
 * lacks, so an optional field absent before the refresh, such as the
 * `resolvedSha` of a path-source record, stays absent.
 */
function restorePinFields(record: PluginInstallRecord, pin: Partial<PluginInstallRecord>): void {
  for (const field of PIN_FIELDS) {
    Reflect.deleteProperty(record, field);
  }

  Object.assign(record, pin);
}

/**
 * Puts back the pin a deferred record had before its move refreshed it,
 * when its enable then failed, so the record keeps naming the version it
 * holds, as a record lifted in the toggle step does.
 */
async function restorePin(
  opts: ApplyRunOptions,
  scope: Scope,
  key: string,
  before: ExtensionState,
): Promise<void> {
  // Zero or one saved pin: a key the scope did not record before has none.
  const pins = Object.values(before.marketplaces).flatMap((mp) =>
    Object.entries(mp.plugins)
      .filter(([plugin]) => `${plugin}@${mp.name}` === key)
      .map(([, record]) => pinOf(record)),
  );
  await withStateGuard(locationsFor(scope, opts.cwd), (fresh) => {
    for (const mp of Object.values(fresh.marketplaces)) {
      for (const [plugin, record] of Object.entries(mp.plugins)) {
        if (`${plugin}@${mp.name}` === key) {
          for (const pin of pins) {
            restorePinFields(record, pin);
          }
        }
      }
    }
  });
}

/** What the judgement after the cascade reads, and where it writes. */
interface CascadeJudgement {
  readonly cascade: ConvergenceCascade;
  readonly before: CascadeStart;
  readonly failed: FailedSteps;
  /** Whether a step ran, so the state may differ from `before.state`. */
  readonly ran: boolean;
  /** Plugins whose disable this apply already tried and was refused. */
  readonly refused: ReadonlySet<string>;
  readonly disabled: PluginRow[];
  /** Filled with the plugins that end the apply enabled. */
  readonly enabledAtEnd: Set<string>;
  /** The dependencies the missing-dependency install failed to install. */
  readonly refusedInstalls: ReadonlySet<string>;
  /** Filled with the plugins disabled for one of them (D-PL2-11). */
  readonly trailing: Set<string>;
  /** Filled with each record whose installed copy the judgement could not use (D-PL2-25). */
  readonly copyFailures: IndexFailure[];
}

/**
 * D-PL2-25 / REC-05: reports each record whose installed copy the cascade
 * plan or the final judgement could not use, once, as the read pass reports
 * an unreadable declarer.
 */
function reportRefusedCopies(
  scope: Scope,
  failures: readonly (IndexFailure | null)[],
  outcomes: PerEntryOutcome[],
): void {
  for (const failure of failures) {
    if (failure !== null) {
      reportDeclarerFailure(scope, failure, outcomes);
    }
  }
}

/**
 * APPLY1-01 / LOAD-01: the one judgement that keeps the invariant. Once the
 * cascade has run, every enabled plugin of the scope is judged by
 * `judgeFinalScope`: its catalog and installed-copy declarations against each
 * dependency's recorded version and enabled state, to a fixed point, so a
 * disable reaches every plugin above it. Each plugin it holds is disabled with
 * the marker; the remedy names the move that failed (its own, or the
 * dependency's) or is the ordinary LOAD-01 one.
 *
 * Two inputs are this run's: a path-source dependent whose own move failed
 * runs files the marketplace no longer holds, so its old declarations are
 * unknown, and it is held when the dependency it needed moved for it (its
 * catalog range was unmet before). A plugin whose disable this apply already
 * tried and was refused is not tried again. A judgement whose walk fails
 * disables nothing, as the load-time check does (D-05-07). A record whose
 * installed copy cannot be used fails it the same way, and is reported
 * (D-PL2-25).
 */
async function judgeScopeAfterCascade(
  reader: ReconcileStateReader,
  opts: ApplyRunOptions,
  scope: Scope,
  judged: CascadeJudgement,
): Promise<void> {
  const { cascade, before, failed } = judged;
  const locations = locationsFor(scope, opts.cwd);
  const state = judged.ran ? await reader.loadState(locations.extensionRoot) : before.state;
  const seeded: UnsatisfiedDeclaration[] = [];
  for (const mp of Object.values(state.marketplaces)) {
    for (const [plugin, record] of Object.entries(mp.plugins)) {
      const key = `${plugin}@${mp.name}`;
      if (failed.own.has(key) && !isPinnedCopy(locations, record.resolvedSource)) {
        seeded.push(...movedFor(key, cascade, before.unsatisfied, failed));
      }
    }
  }

  const readCopy = installedCopyReader(locations);
  const after = await judgeFinalScope({
    state,
    locations,
    installedDeclarations: async (mp, plugin, record) => {
      const copy = await readCopy(mp, plugin, record);
      if (!copy.ok) {
        judged.copyFailures.push(copy);
      }

      return copy;
    },
    seeded,
  });
  const ops = enabledHolds(after, state, scope).filter((op) => !judged.refused.has(pluginKey(op)));
  if (opts.review && ops.length) {
    const current = await reviewScope(
      { ...emptyReconcilePlan(scope), pluginsToDependencyDisable: ops },
      state,
      { marketplaces: {}, plugins: {} },
      locations,
    );
    const accepted = opts.review.scopes.get(scope);
    if ([...current.targets].some((target) => !accepted?.targets.has(target))) {
      opts.reviewNeeded = scope;
      return;
    }
  }

  addTrailing(ops, judged.refusedInstalls, judged.trailing);

  const enabledNow = Object.values(state.marketplaces).flatMap((mp) =>
    Object.entries(mp.plugins).flatMap(([plugin, record]) =>
      record.enabled ? [`${plugin}@${mp.name}`] : [],
    ),
  );
  await applyDependencyDisables(opts, scope, ops, judged.disabled, (op, version) => {
    if (failed.own.has(pluginKey(op))) {
      return cascadeDisabledOutcome(op, version, "own-move");
    }

    return failed.all.has(op.dependency)
      ? cascadeDisabledOutcome(op, version, "dependency-failed")
      : dependencyDisabledOutcome(op, version);
  });
  const disabledNow = new Set(
    judged.disabled.filter((row) => row.kind === "plugin-dependency-disabled").map(pluginKey),
  );
  for (const key of enabledNow.filter((key) => !disabledNow.has(key))) {
    judged.enabledAtEnd.add(key);
  }
}

/**
 * D-PL2-11: adds to `trailing` each plugin the judgement disables for a
 * dependency the missing-dependency install failed to install, or for one
 * such plugin, to a fixpoint. The set only grows and is bounded by `ops`.
 */
function addTrailing(
  ops: readonly PlannedDependencyDisable[],
  refusedInstalls: ReadonlySet<string>,
  trailing: Set<string>,
): void {
  let size: number;
  do {
    size = trailing.size;
    for (const op of ops) {
      if (refusedInstalls.has(op.dependency) || trailing.has(op.dependency)) {
        trailing.add(pluginKey(op));
      }
    }
  } while (trailing.size > size);
}

/**
 * The declaration a path-source dependent's failed move leaves unknown: the
 * dependency that moved for it, whose catalog range the scope left unmet
 * before the cascade.
 */
function movedFor(
  key: string,
  cascade: ConvergenceCascade,
  unsatisfied: readonly UnsatisfiedDeclaration[],
  failed: FailedSteps,
): UnsatisfiedDeclaration[] {
  const moved = new Set(cascade.plan.moves.map(pluginKey));
  return unsatisfied
    .filter(
      (entry) =>
        entry.dependent === key && moved.has(entry.dependency) && !failed.all.has(entry.dependency),
    )
    .slice(0, 1)
    .map((entry) => ({ dependent: key, dependency: entry.dependency, kind: "out-of-range" }));
}

/**
 * WR-B: the cascade's rows, one per plugin and outcome. A plugin the judgement
 * disabled reports its `(disabled)` row in place of a step that did not run;
 * a hold or decline row is kept only for a plugin that ends enabled. D-PL2-01:
 * the rows of the steps after the moves follow the step rows. D-PL2-11: the
 * disable of a dependent whose missing dependency failed to install follows
 * that install's `(failed)` row, also when the dependent moved.
 */
function cascadeRows(
  cascade: ConvergenceCascade,
  reports: readonly StepReport[],
  judged: {
    readonly after: readonly PerEntryOutcome[];
    readonly afterSteps: readonly StepReport[];
    readonly disabled: readonly PluginRow[];
    readonly enabledAtEnd: ReadonlySet<string>;
    readonly trailing: ReadonlySet<string>;
  },
): PerEntryOutcome[] {
  const { disabled, enabledAtEnd } = judged;
  const byKey = new Map<string, PluginRow[]>();
  for (const row of disabled) {
    byKey.set(pluginKey(row), [...(byKey.get(pluginKey(row)) ?? []), row]);
  }

  const rows = reportRows(reports, byKey, judged.trailing);
  // WR-08: a step after the install that did not run gives way the same way.
  const afterSteps = reportRows(judged.afterSteps, byKey, judged.trailing);
  const holds = blockedMoveOutcomes(cascade.plan).filter((row) => enabledAtEnd.has(pluginKey(row)));
  // D-PL2-11: the trailing disables follow their dependencies' disables.
  const leftovers = [...byKey];
  const trailing = dependenciesFirst(
    leftovers.filter(([key]) => judged.trailing.has(key)),
    ([key]) => key,
    cascade.declarations,
  );
  const others = leftovers.filter(([key]) => !judged.trailing.has(key));
  return [
    ...rows,
    ...judged.after,
    ...afterSteps,
    ...holds,
    ...[...others, ...trailing].flatMap(([, r]) => r),
  ];
}

/**
 * The rows of `reports` in order. A plugin the judgement disabled reports its
 * `(disabled)` row from `byKey` in place of a step that did not run; a
 * trailing disable stays in `byKey` to follow the steps (D-PL2-11).
 */
function reportRows(
  reports: readonly StepReport[],
  byKey: Map<string, PluginRow[]>,
  trailing: ReadonlySet<string>,
): PerEntryOutcome[] {
  const rows: PerEntryOutcome[] = [];
  for (const report of reports) {
    const replacement = byKey.get(report.key) ?? [];
    const replaces = report.replaceable === true && replacement.length > 0;
    if (!replaces && trailing.has(report.key)) {
      rows.push(...report.rows);
      continue;
    }

    rows.push(...(replaces ? [] : report.rows), ...replacement);
    byKey.delete(report.key);
  }

  return rows;
}

/** A row that names one plugin, as every disable row does. */
type PluginRow = Extract<PerEntryOutcome, { readonly plugin: string }>;

/** The first unsatisfied declaration of every enabled plugin `verdict` holds. */
function enabledHolds(
  verdict: ScopeSatisfactionVerdict,
  state: ExtensionState,
  scope: Scope,
): PlannedDependencyDisable[] {
  if (!verdict.ok) {
    return [];
  }

  const ops: PlannedDependencyDisable[] = [];
  for (const mp of Object.values(state.marketplaces)) {
    for (const [plugin, record] of Object.entries(mp.plugins)) {
      const held = verdict.unsatisfied.find((entry) => entry.dependent === `${plugin}@${mp.name}`);
      if (record.enabled && held !== undefined) {
        ops.push({ ...held, scope, plugin, marketplace: mp.name });
      }
    }
  }

  return ops;
}

/** The file, scope and closed-set reason an `invalid-block` row reports. */
function failureKey(outcome: PerEntryOutcome): string | undefined {
  return outcome.kind === "invalid-block"
    ? `${outcome.scope} ${outcome.basename} ${outcome.reason}`
    : undefined;
}

/**
 * WR-01 / NFR-3: the convergence's failure rows that no other step of the
 * scope already reported. A state file that turned unreadable after the read
 * pass also fails the closing routing rebuild, and that fault is one row.
 */
function unreportedFailures(
  outcomes: readonly PerEntryOutcome[],
  failures: readonly PerEntryOutcome[],
): PerEntryOutcome[] {
  const reported = new Set(outcomes.map(failureKey));
  return failures.filter((failure) => !reported.has(failureKey(failure)));
}

/**
 * D-08 / WCONV-03: a growth-only move that re-materialized reports the
 * backfill row: `(installed)` or `(partially-installed)` at the recorded
 * version, led by `{components now supported}`, so it never reads as a fresh
 * install. Any other result reports what a catalog move reports.
 */
function grownMoveOutcomes(move: PlannedMove, result: PluginUpdateOutcome): PerEntryOutcome[] {
  if (result.partition !== "updated") {
    return convergedMoveOutcomes(move, result);
  }

  const unsupported = result.partialDegrade?.kinds ?? [];
  return [
    {
      kind: "plugin-backfilled",
      scope: move.scope,
      marketplace: move.marketplace,
      plugin: move.plugin,
      version: result.toVersion,
      dependencies: declaredDependencies(result),
      installable: unsupported.length === 0,
      unsupported,
      ...installedRowFacts(result),
      ...carriedMcpConfigNotices(result),
      ...carriedStagingWarnings(result),
    },
  ];
}

/**
 * RECON-01..05: the reconcile apply orchestrator. Fans out across both
 * scopes project-first (or just the explicit scope when `opts.scope` is
 * set), per-scope read pass under withLockedStateTransaction (load -> plan
 * -> D-NBC-06 guard), per-scope apply pass with NO outer lock, single notify()
 * emission per invocation (IL-2). An empty-and-clean pass reports
 * `Apply: nothing to change.` and writes nothing (APL-01 / D-08).
 *
 * Returns `void`; the side effects are the orchestrator-driven state
 * mutations + the single notify() call.
 */
async function applyReconcileWithReader(
  reader: ReconcileStateReader,
  restoreDeferredPin: DeferredPinRestore,
  opts: ApplyRunOptions,
): Promise<void> {
  const scopes: readonly Scope[] = opts.scope === undefined ? ["project", "user"] : [opts.scope];

  // Accumulate outcomes across both scopes; the projection sorts by
  // compareByNameThenScope (project-before-user per MSG-GR-3) so the final
  // cascade emits in canonical order regardless of which scope ran first.
  const accumulators: ScopePassAccumulators = { outcomes: [], mcpLoadStepNotices: [] };

  try {
    await applyScopes(reader, restoreDeferredPin, opts, scopes, accumulators);
  } catch (err) {
    // APPLYTHROW-01: a GHB-03 throw ends the pass after earlier steps have
    // committed, so their rows, the MCP load step's notices, and the `/reload` hint
    // go out before the throw reaches the caller.
    reportApplyPasses(opts, accumulators, APPLY_REPORT);
    throw err;
  }

  // IL-2 / RECON-04: the MCP load step's notices, then the single cascade
  // through RECONCILE_APPLIED_CONTEXT. An empty-and-clean pass sends
  // the apply-empty advisory instead (APL-01 / D-08).
  const reported = reportApplyPasses(opts, accumulators, APPLY_REPORT);
  if (opts.reviewNeeded) {
    opts.review?.onReviewNeeded(opts.reviewNeeded);
    return;
  }

  if (!reported) {
    // AAP-02 / D-07: an autoapply load with nothing to change keeps the load's
    // silence (RECON-05); the advisory answers the command.
    if (opts.run.origin.kind !== "load") {
      notify(opts.ctx, opts.run, { kind: "reconcile-pending-empty", command: "apply" });
    }
  }
}

/** A stale scope ends the run and asks the caller to review it again. */
function stopForReview(
  opts: ApplyRunOptions,
  scope: Scope,
  result: ScopeReadResult | undefined,
): boolean {
  if (result && !result.reviewNeeded) {
    return false;
  }

  if (opts.rebuild) {
    opts.rebuild.onReviewNeeded();
    return true;
  }

  if (opts.review) {
    opts.reviewNeeded = scope;
    return true;
  }

  return false;
}

/**
 * Runs each scope's read pass, plan, convergence, and close in turn,
 * project first, collecting rows into `accumulators`.
 */
async function applyScopes(
  reader: ReconcileStateReader,
  restoreDeferredPin: DeferredPinRestore,
  opts: ApplyRunOptions,
  scopes: readonly Scope[],
  accumulators: ScopePassAccumulators,
): Promise<void> {
  const outcomes = accumulators.outcomes;
  for (const scope of scopes) {
    // WR-01 / D-PG10-25 / CFG-03: a read-pass throw or an invalid config stops
    // this scope with its rows and never the sibling scope; the MCP load step
    // runs before the plan is applied (`openScopePass`).
    // eslint-disable-next-line no-await-in-loop -- each scope's pass edits shared hooks routing
    let readResult = await openScopePass({
      reviewed: opts.review?.scopes,
      rebuild: opts.rebuild,
      ...accumulators,
      reader,
      scope,
      cwd: opts.cwd,
      mcpImplementation: opts.run.softDeps.mcpImplementation,
      mcpLoadStep: opts.mcpLoadStep,
    });
    if (stopForReview(opts, scope, readResult)) {
      return;
    }

    if (readResult === undefined) {
      continue;
    }

    const convergeFailures: PerEntryOutcome[] = [];
    const initial = readResult;
    const applyScope = async (cloneCandidates?: Set<string>) => {
      const scoped = cloneCandidates
        ? { ...opts, cloneCandidates, previewTransports: new Map<string, PluginTransportContext>() }
        : opts;
      readResult = await settleCatalogChanges(reader, scoped, scope, initial, outcomes);
      await applyAndConverge(reader, restoreDeferredPin, scoped, scope, readResult, {
        outcomes,
        convergeFailures,
      });
      if (scoped.reviewNeeded) {
        opts.reviewNeeded = scoped.reviewNeeded;
      }
    };

    try {
      if (initial.plan?.pluginsToInstall.some((op) => op.replaces)) {
        // eslint-disable-next-line no-await-in-loop -- finish one scope before collecting its clones
        await withDeferredCloneCollection(locationsFor(scope, opts.cwd), applyScope);
      } else {
        // eslint-disable-next-line no-await-in-loop -- each scope edits shared routing
        await applyScope();
      }
    } finally {
      // REC-05 / DLS-01 / DISP-02: after the convergence, so a failed move for
      // the same plugin suppresses the unreadable-declarer row as an apply-pass
      // failure does; the routing rebuild reflects the post-reconcile state,
      // also when the pass ends on a GHB-03 throw (IN-A).
      // eslint-disable-next-line no-await-in-loop -- each scope's pass edits shared hooks routing
      await closeScopePass(scope, readResult, opts.cwd, opts.hooksRouting, outcomes);
      outcomes.push(...unreportedFailures(outcomes, convergeFailures));
    }

    if (opts.reviewNeeded) {
      opts.rebuild?.onReviewNeeded();
      return;
    }
  }
}

/** One scope's plan, then its catalog convergence (APL-02 / D-08). */
async function applyAndConverge(
  reader: ReconcileStateReader,
  restoreDeferredPin: DeferredPinRestore,
  opts: ApplyRunOptions,
  scope: Scope,
  readResult: ScopeReadResult,
  sinks: { readonly outcomes: PerEntryOutcome[]; readonly convergeFailures: PerEntryOutcome[] },
): Promise<void> {
  if (readResult.plan === undefined) {
    return;
  }

  const toggles = await applyPlan(
    reader,
    opts,
    {
      plan: readResult.plan,
      deferredEnables: readResult.deferredEnables ?? [],
      enablesAfterInstalls: readResult.enablesAfterInstalls ?? [],
    },
    sinks.outcomes,
  );
  if (opts.reviewNeeded || !toggles) {
    return;
  }

  await convergeScope(
    reader,
    restoreDeferredPin,
    opts,
    scope,
    toggles,
    sinks.outcomes,
    sinks.convergeFailures,
  );
}

/**
 * Sends the MCP load step's notices and the cascade under `extras.context`, then the
 * post-cascade warnings, the staging diagnostics, and the MCP config notices,
 * `extras.mcpConfigNotices` first. Returns whether the cascade was sent; with
 * no cascade it sends no warning or notice either. The `apply` command reports
 * under reconcile's own label, and the reset command reports its rebuild under
 * its own (D-NBC-04).
 */
export function reportApplyPasses(
  opts: Pick<ApplyReconcileOptions, "ctx" | "run">,
  accumulators: ScopePassAccumulators,
  extras: {
    readonly context: CommandContext<keyof (typeof RECONCILE_APPLIED_CONTEXT)["rowPolicies"]>;
    readonly mcpConfigNotices: readonly McpConfigNotice[];
  },
): boolean {
  if (!notifyScopePasses(opts.ctx, opts.run, accumulators, extras.context)) {
    return false;
  }

  const outcomes = accumulators.outcomes;

  // S2 / PR #51: post-cascade hygiene warnings. The cascade carries plugin
  // transition rows (installed/uninstalled/failed) under IL-2's single-
  // emission discipline; the post-commit warnings (data dir mkdir
  // deferred, agent foreign-content preserved, bridge-side soft warnings)
  // describe deferred side effects AFTER the state mutation committed -- they
  // have no clean representation in MarketplaceNotificationMessage and mirror
  // import's pushDiagnostic channel. Surfacing them through a SECOND notify()
  // (warning severity) preserves the operator's ability to remediate
  // without contaminating the cascade body. This is the only sanctioned
  // exception to RECON-04's "single notify per applyReconcile" rule;
  // `install-flow.ts::installPlugin` owns the orchestrated-mode collection
  // path that feeds it.
  surfacePostCommitWarnings(opts, outcomes);

  // D-PL1-07 / D-PL1-09 / D-PL1-25: each catalog move's and enable's staging
  // warnings, both halves, after the install block and before the MCP config
  // notices.
  surfaceCascadeStagingDiagnostics(opts.ctx, opts.run, stagingDiagnosticsOf(outcomes));

  // AFILE-04: the MCP config notices every orchestrated operation returned,
  // shown after the cascade rows they explain and after the caller's own. The
  // empty-pass return above sends none, since a pass with no outcome carries
  // no notice.
  notifyMcpConfigNotices(opts.ctx, opts.run, [
    ...extras.mcpConfigNotices,
    ...carriedOutcomeNotices(outcomes),
  ]);
  return true;
}

/**
 * The deferred-pin restore of one run: the composition's own, else the one
 * that puts the pin back under the run's options.
 */
function deferredPinRestore(
  composition: { readonly restoreDeferredPin?: DeferredPinRestore },
  runOpts: ApplyRunOptions,
): DeferredPinRestore {
  return (
    composition.restoreDeferredPin ??
    ((scope: Scope, key: string, before: ExtensionState) => restorePin(runOpts, scope, key, before))
  );
}

/**
 * Creates a reconcile apply operation with one required selected-state reader.
 * The single production composition of it lives in the extension entry point,
 * which binds `loadState` once per extension load and hands the operation to
 * the `apply` command (APL-01).
 */
export function createApplyReconcile(
  composition: ReconcileStateReader & {
    readonly restoreDeferredPin?: DeferredPinRestore;
    /**
     * D-SG-18: makes the one plugin transport context of each run. Defaults
     * to a context bound to the user's own ssh.
     */
    readonly newTransportContext?: () => PluginTransportContext;
  },
): (opts: ApplyReconcileOptions) => Promise<void> {
  const newTransportContext = composition.newTransportContext ?? defaultPluginTransportContext;
  return async function applyReconcile(opts: ApplyReconcileOptions): Promise<void> {
    // D-SG-18 / T-04-48: a new context for each run, also for the run an
    // autoapply load makes.
    const runOpts: ApplyRunOptions = { ...opts, transportContext: newTransportContext() };
    await applyReconcileWithReader(composition, deferredPinRestore(composition, runOpts), runOpts);
  };
}

/**
 * D-NBC-04: creates the reset command's rebuild of one scope. It runs
 * `apply`'s per-scope steps -- the read pass, the plan with its marketplace
 * adds and its installs with their dependency cascade, the toggles, the
 * convergence, and the close -- into the caller's accumulators, and sends no
 * notification: the caller reports through `reportApplyPasses`. The rebuild
 * writes the changed keys before the installs (D-CPL5-09). Its installs
 * install as declared and write no config (RST-07). A throw reaches the
 * caller, which reports what the pass collected and rethrows (APPLYTHROW-01).
 * The caller passes the run's one transport context in `opts` (D-SG-18), and the
 * reader of the other claimants' workflow names (D-SI-02). That reader lies
 * behind the reset boundary (RMV-07), so this module cannot import it.
 */
export function createRebuildScopePass(
  composition: ReconcileStateReader & { readonly restoreDeferredPin?: DeferredPinRestore },
): (
  opts: ApplyReconcileOptions & {
    readonly transportContext: PluginTransportContext;
    readonly readWorkflowClaims: typeof otherScopeWorkflowClaims;
    readonly rebuild?: RebuildReview;
    readonly sweptPlugins?: ReadonlySet<string>;
  },
  scope: Scope,
  accumulators: ScopePassAccumulators,
) => Promise<void> {
  return async function rebuildScope(opts, scope, accumulators): Promise<void> {
    const runOpts: ApplyRunOptions = { ...opts, installAsDeclared: true };
    await applyScopes(
      composition,
      deferredPinRestore(composition, runOpts),
      runOpts,
      [scope],
      accumulators,
    );
  };
}

/**
 * D-PL2-09: creates `apply`'s missing-dependency step over one scope, for the
 * commands that run it after a marketplace add. It plans the scope as `apply`
 * does once its moves ran (`readPlainPlanForScope`), keeps the planned
 * installs the request selects, and drives them through
 * `applyDependencyInstalls`, so the eligibility rule (D-09-01), the operation
 * and the rows are `apply`'s, a refusal's `(failed)` row included (D-PL2-11).
 * It installs only: a dependent a marker holds down stays down, and the next
 * `apply` enables it.
 *
 * The caller's state commit already happened, so a read that throws answers
 * the `state.json` `(failed)` row `apply` reports for the same throw
 * (`runScopeIsolated`, D-PL2-20) and installs nothing; the next `apply`
 * installs the dependency (NFR-3). A config that stops the read pass (CFG-03,
 * LAYER-06, D-NBC-06) answers the rows `apply` reports for it and installs
 * nothing either. Only the read is isolated, so a throw out of an install
 * still reaches the caller. The single production composition lives in the
 * extension entry point, beside `createApplyReconcile`.
 *
 * D-SG-18: a step's installs clone over the transport context its request
 * carries, the one of the command that runs it, so a command that runs the
 * step for several marketplaces probes once. A request with none gets one
 * context of its own from `newTransportContext`.
 */
export function createScopeDependencyInstall(
  reader: ReconcileStateReader,
  lifecycle: Pick<ApplyReconcileOptions, "hooksRouting" | "completionCache">,
  newTransportContext: () => PluginTransportContext = defaultPluginTransportContext,
): ScopeDependencyInstallFn {
  return async function installMissingDependencies(request) {
    const outcomes: PerEntryOutcome[] = [];
    let read: ScopeReadResult = { plan: undefined, invalidOutcomes: [] };
    await runScopeIsolated(request.scope, outcomes, async () => {
      read = await readPlainPlanForScope(reader, request.scope, request.cwd);
    });
    outcomes.push(...read.invalidOutcomes);
    const installs = (read.plan?.pluginsToDependencyInstall ?? []).filter(request.select);
    await applyDependencyInstalls(
      {
        ctx: request.ctx,
        run: request.run,
        cwd: request.cwd,
        ...lifecycle,
        transportContext: request.transportContext ?? newTransportContext(),
      },
      installs,
      outcomes,
    );
    const stagingDiagnostics = stagingDiagnosticsOf(outcomes).filter(
      (diagnostic) => diagnostic.warnings.length > 0,
    );
    return {
      rows: dependencyInstallRows(outcomes),
      ...(stagingDiagnostics.length > 0 && { stagingDiagnostics }),
      mcpConfigNotices: carriedOutcomeNotices(outcomes),
    };
  };
}

function surfacePostCommitWarnings(
  opts: Pick<ApplyReconcileOptions, "ctx" | "run">,
  outcomes: readonly PerEntryOutcome[],
): void {
  const lines: string[] = [];
  for (const o of outcomes) {
    // Both install-driven arms carry the field: `installPlugin` collects its
    // post-commit warnings after the state commit and gates none of them on the
    // DFEN-04 disabled verdict, so an install that landed disabled has the same
    // hygiene facts to report as one that landed enabled.
    if (o.kind !== "plugin-installed" && o.kind !== "plugin-disabled") {
      continue;
    }

    if (o.postCommitWarnings === undefined || "stagingWarnings" in o) {
      continue;
    }

    for (const w of o.postCommitWarnings) {
      // T-86-03 / NFR-9: collapse any absolute source path embedded in a
      // frontmatter parse-error detail (or any other post-commit warning) to
      // its basename before it reaches the operator-facing notifyDiagnostic
      // surface -- surface message text only, never a leaked filesystem path.
      lines.push(redactAbsolutePaths(w));
    }
  }

  if (lines.length === 0) {
    return;
  }

  // Route through the sanctioned `notifyDiagnostic` seam (S2 / PR #51) --
  // the only post-cascade notify exception to RECON-04's single-emit
  // discipline. Each warning prints on its own line under a one-line
  // header so the operator sees the total and the per-warning detail.
  const header =
    lines.length === 1
      ? "1 post-install warning surfaced from reconcile installs."
      : `${lines.length.toString()} post-install warnings surfaced from reconcile installs.`;
  notifyDiagnostic(opts.ctx, opts.run, header, lines);
}

/**
 * AFILE-04: the MCP config notices the outcomes carry, in outcome order. The
 * notice seam collapses repeats of one `(kind, scope, file)`, so several
 * operations rewriting the same file produce one line. The read-pass rows
 * (invalid blocks, layer gaps, source mismatches) and the reset's written
 * config row (RST-06) come from no orchestrated operation and carry none.
 */
function carriedOutcomeNotices(outcomes: readonly PerEntryOutcome[]): McpConfigNotice[] {
  return outcomes.flatMap((outcome) =>
    outcome.kind === "invalid-block" ||
    outcome.kind === "layer-marketplace-gap" ||
    outcome.kind === "source-mismatch" ||
    outcome.kind === "config-written"
      ? []
      : (outcome.mcpConfigNotices ?? []),
  );
}
