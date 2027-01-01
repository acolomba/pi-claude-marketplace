// orchestrators/reconcile/read-pass.ts
//
// RECON-05 / WR-05: the per-scope reconcile read pass that `apply` and the load
// share, the per-scope steps both run around it, and the one emission both end
// with.
//
// CONTRACT:
//   - The read pass is WRITE-FREE for state.json. A pristine scope (no
//     state.json, no config) returns before the lock and creates nothing.
//     Otherwise it runs, under one `withLockedStateTransaction` with NO
//     `tx.save()`: the merged config load, the CFG-03 invalid-arm check, the
//     LAYER-06 layer-gap check, the LOAD-01 satisfaction verdict,
//     `planReconcile`, and the D-NBC-06 check that stops a scope whose base
//     config is absent while its plan would remove something. It writes no
//     file: state.json bytes and mtime stay untouched, and no config is
//     written from state.json.
//   - WR-01: every per-scope step is isolated, so one scope's throw becomes
//     one structured row and the other scope still runs. A throw out of the
//     MCP load step becomes a failed row in the scope's cascade, naming
//     `mcp-adapter.json` or the `state.json` the step read, and the scope's
//     pass goes on (NFR-2).
//   - Per scope, `openScopePass` runs the read pass, then the MCP load step,
//     the D-PO1-05 hold-back of option-naming entries; the load moves nothing
//     out of `mcp.json` (RMV-03). `closeScopePass` reports the unreadable
//     declarer, the plugins of a marketplace Claude Code refuses, the delisted
//     plugins, and the plugins whose recorded options do not parse or whose
//     saved option values are refused (D-PO1-08), and rebuilds the hook routing
//     table. A caller's own steps run between the two.
//   - IL-2 / RECON-04: `notifyScopePasses` sends the MCP load step's notices
//     through `notifyMcpConfigNotices`, then at most one cascade for both
//     scopes (`notifyScopeOutcomes`).
//
// NFR-5: this module is outside `NETWORK_SEAMS` in eslint.config.js. It names
// no git surface; BLOCK F rejects any `platform/git` import here.

import path from "node:path";
import { isDeepStrictEqual } from "node:util";

import { optionFields } from "../../domain/source.ts";
import { findLayerMarketplaceGaps, loadMergedScopeConfig } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { readSavedOptions } from "../../persistence/saved-options.ts";
import { DEFAULT_STATE } from "../../persistence/state-io.ts";
import { errorMessage, StateLockHeldError } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { notifyReconcileAppliedWithContext } from "../../shared/notify-context.ts";
import { ownValue } from "../../shared/own-key.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";
import {
  readMarketplaceRemoval,
  removalSourceKey,
  type MarketRemovalExpectation,
} from "../marketplace/removal-plan.ts";
import {
  buildScopeDeclarationIndex,
  type MarketplaceStateRecord,
} from "../plugin/dependency-index.ts";

import { classifyReadPassThrow } from "./apply-outcomes.ts";
import { applyCatalogChanges, planCatalogChanges, withCatalogChanges } from "./catalog-changes.ts";
import { settleMoveCascade, withPlannedInstallsLanded } from "./convergence.ts";
import {
  reportDelistedPlugins,
  reportRefusedMarketplaces,
  reportRefusedOptions,
  reportUnreadableDeclarer,
} from "./delisted-plugins.ts";
import { buildScopeSatisfactionVerdict, verdictAfterToggles } from "./dependency-verdict.ts";
import { buildReconcileAppliedCascade } from "./notify.ts";
import { syncOptionServers } from "./option-withhold.ts";
import { planReconcile, plansRemovalWithoutBaseConfig } from "./plan.ts";
import {
  composeLayerMarketplaceCause,
  composeMissingBaseConfigCause,
  RECONCILE_APPLIED_CONTEXT,
} from "./reconcile.messaging.ts";

import type { ActiveMcpImplementation } from "../../domain/mcp-implementation.ts";
import type { ConfigLoadResult, ScopeConfig } from "../../persistence/config-io.ts";
import type { MergedConfig, ScopeLoadOutcome } from "../../persistence/config-merge.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, loadState } from "../../persistence/state-io.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { CommandContext } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";
import type { InstallHooksRouting } from "../plugin/install-disable-cascade.ts";
import type { PerEntryOutcome } from "./apply-outcomes.ts";
import type { CatalogChange } from "./catalog-changes.ts";
import type { ScopeSatisfactionVerdict } from "./dependency-verdict.ts";
import type {
  McpLoadStep,
  McpLoadStepInput,
  PendingReview,
  ReconcilePlan,
  RemovalImpact,
  ScopeReadResult,
} from "./types.ts";

/** Compare the actual installations, even when their names and counts stay the same. */
export async function reviewScope(
  plan: ReconcilePlan,
  state: ExtensionState,
  local: ScopeConfig,
  locations: ScopedLocations,
): Promise<PendingReview> {
  const targets = new Set<string>();
  const affected: RemovalImpact[] = [];
  const layers = new Map<string, "base" | "local">();
  const removals = new Map<string, MarketRemovalExpectation>();
  const removed = new Set<string>();
  const { scope } = plan;
  const toRemove = new Set(plan.marketplacesToRemove.map((op) => op.marketplace));
  const markets = Object.entries(state.marketplaces).filter(([name]) => toRemove.has(name));
  for (const [marketplace, record] of markets) {
    // eslint-disable-next-line no-await-in-loop -- read each cascade against the same snapshot
    const removal = await reviewedRemoval(marketplace, record, state, locations, affected);
    removals.set(marketplace, removal);
    targets.add(JSON.stringify([scope, "remove", marketplace, removal.sourceKey]));
    for (const member of removal.removed) {
      removed.add(member);
    }

    for (const holder of removal.needers ?? []) {
      targets.add(JSON.stringify([scope, "dependent", marketplace, holder.key, holder.enabled]));
    }
  }

  for (const op of plan.marketplacesToAdd) {
    const recorded = ownValue(state.marketplaces, op.marketplace);
    if (recorded) {
      targets.add(
        JSON.stringify([
          scope,
          "replace",
          op.marketplace,
          removalSourceKey(recorded),
          op.source,
          op.configSource,
        ]),
      );
    }
  }

  for (const op of plan.pluginsToUninstall) {
    removed.add(`${op.plugin}@${op.marketplace}`);
  }

  if (plan.pluginsToUninstall.length) {
    await reviewDependents(state, locations, removed, targets, affected);
  }

  for (const { marketplace, plugin } of plan.pluginsToDisable) {
    const key = `${plugin}@${marketplace}`;
    const override = ownValue(local.plugins, key)?.enabled;
    layers.set(key, override === undefined ? "base" : "local");
  }

  reviewInstallations(plan, state, removed, targets, layers);
  return { targets, layers, removals, affected };
}

async function reviewedRemoval(
  marketplace: string,
  record: MarketplaceStateRecord,
  state: ExtensionState,
  locations: ScopedLocations,
  affected: RemovalImpact[],
): Promise<MarketRemovalExpectation> {
  const { sourceKey, layerOnly, declarations, removed, kept, needers, index } =
    await readMarketplaceRemoval({
      marketplace,
      record,
      state,
      locations,
      target: { schemaVersion: 1 },
      targetIsLocal: false,
      orchestrated: true,
      checkDependents: true,
    });
  for (const { key: holder, enabled } of needers ?? []) {
    for (const dependency of removed.filter((key) => index.get(holder)?.has(key))) {
      affected.push({ holder, dependency, enabled });
    }
  }

  return { sourceKey, layerOnly, declarations, removed, kept, ...(needers && { needers }) };
}

async function reviewDependents(
  state: ExtensionState,
  locations: ScopedLocations,
  removed: ReadonlySet<string>,
  targets: Set<string>,
  affected: RemovalImpact[],
): Promise<void> {
  const read = await buildScopeDeclarationIndex({ state, locations });
  if (!read.ok) {
    throw read.cause;
  }

  const enabled = new Set(
    read.candidates.filter((row) => row.record.enabled).map((row) => row.key),
  );
  for (const [holder, dependencies] of read.index) {
    for (const dependency of dependencies) {
      if (removed.has(dependency) && !removed.has(holder)) {
        affected.push({ holder, dependency, enabled: enabled.has(holder) });
        targets.add(
          JSON.stringify([locations.scope, "dependent", dependency, holder, enabled.has(holder)]),
        );
      }
    }
  }
}

function reviewInstallations(
  plan: ReconcilePlan,
  state: ExtensionState,
  removed: ReadonlySet<string>,
  targets: Set<string>,
  layers: ReadonlyMap<string, "base" | "local">,
): void {
  const keyOf = (op: { plugin: string; marketplace: string }) => `${op.plugin}@${op.marketplace}`;
  const disabled = new Set(plan.pluginsToDisable.map(keyOf));
  const held = new Set(plan.pluginsToDependencyDisable.map(keyOf));
  for (const [marketplace, market] of Object.entries(state.marketplaces)) {
    const source = removalSourceKey(market);
    for (const [plugin, record] of Object.entries(market.plugins)) {
      const key = `${plugin}@${marketplace}`;
      const identity = [
        plan.scope,
        marketplace,
        source,
        plugin,
        record.resolvedSource,
        record.installedAt,
        record.version,
      ];
      if (removed.has(key)) {
        targets.add(JSON.stringify(["uninstall", ...identity]));
      }

      if (disabled.has(key)) {
        targets.add(JSON.stringify(["disable", ...identity, layers.get(key)]));
      }

      if (record.enabled && held.has(key)) {
        targets.add(JSON.stringify(["dependency-disable", ...identity]));
      }
    }
  }
}

/** Reads the one state snapshot selected by the reconcile read pass. */
export interface ReconcileStateReader {
  readonly loadState: typeof loadState;
}

const OFFICIAL_CLAUDE_MARKETPLACE = "claude-plugins-official";
const OFFICIAL_CLAUDE_MARKETPLACE_SOURCE = "anthropics/claude-plugins-official";

/**
 * D-PL6-19: turn a same-name declared-source change into the add path that
 * replaces the recorded marketplace in place. A conflict or an unrecognized
 * stored source stays report-only. Claude Code treats its built-in official
 * source as a fallback, so that declaration is already current regardless of
 * the source the record carries.
 */
function withMarketplaceSourceRepairs(
  merged: MergedConfig,
  state: ExtensionState,
  plan: ReconcilePlan,
): ReconcilePlan {
  const additions = [...plan.marketplacesToAdd];
  const mismatches: ReconcilePlan["sourceMismatches"][number][] = [];
  for (const mismatch of plan.sourceMismatches) {
    if (
      mismatch.cause === "source-mismatch" &&
      mismatch.marketplace === OFFICIAL_CLAUDE_MARKETPLACE &&
      mismatch.declaredSource === OFFICIAL_CLAUDE_MARKETPLACE_SOURCE
    ) {
      continue;
    }

    if (mismatch.cause !== "source-mismatch") {
      mismatches.push(mismatch);
      continue;
    }

    const declaration = ownValue(merged.marketplaces, mismatch.marketplace);
    const recorded = ownValue(state.marketplaces, mismatch.marketplace);
    if (declaration !== undefined && recorded !== undefined) {
      additions.push({
        scope: mismatch.scope,
        marketplace: mismatch.marketplace,
        source: mismatch.declaredSource,
        ...optionFields(declaration.entry.options),
        configSource: declaration.source,
      });
    }

    mismatches.push(mismatch);
  }

  return { ...plan, marketplacesToAdd: additions, sourceMismatches: mismatches };
}

/** An absent or invalid layer declares nothing. */
export function declaredConfig(result: ConfigLoadResult): ScopeConfig {
  return result.status === "valid" ? result.config : {};
}

/**
 * LAYER-06 / D-MF-03: one outcome per layer that declares a plugin whose
 * marketplace only the other layer declares. Like an invalid layer config, it
 * stops the scope's reconcile; the plugins the scope installed keep loading
 * from state, and no file is repaired.
 */
function layerMarketplaceGapOutcomes(
  outcome: ScopeLoadOutcome,
  loc: ScopedLocations,
  scope: Scope,
): PerEntryOutcome[] {
  const gaps = findLayerMarketplaceGaps(
    declaredConfig(outcome.base),
    declaredConfig(outcome.local),
    scope,
  );
  return gaps.map((gap) => ({
    kind: "layer-marketplace-gap",
    scope,
    basename: path.basename(
      gap.layer === "base" ? loc.baseConfigJsonPath : loc.localConfigJsonPath,
    ),
    cause: new Error(composeLayerMarketplaceCause(gap, scope)),
  }));
}

/**
 * Per-scope read pass under the scope lock. Load-then-plan inside ONE lock,
 * so the plan reads the config and the state snapshot together. The catalog
 * moves are settled under `mcpImplementation`, the run's active MCP
 * implementation (D-P3-03).
 *
 * WR-05: the read pass is WRITE-FREE.
 *
 *   - Pristine-scope gate: a scope with NO state.json and NO config file
 *     has never been used by the extension -- the read pass returns before
 *     taking the lock (no mkdir, no lock file). Starting Pi in an arbitrary
 *     repository must not create `.pi/pi-claude-marketplace/state.json` there.
 *   - No write: the closure mutates nothing on state and writes no config
 *     (load + plan are pure), so the guard is `withLockedStateTransaction`
 *     WITHOUT `tx.save()` -- a no-op reconcile leaves state.json bytes AND
 *     mtime untouched (mirrors the RECON-05 invariant the tests assert for
 *     the config file).
 *   - D-NBC-06: a scope whose base config is absent while its plan would
 *     uninstall or remove something stops on one `{not found}` row naming
 *     `claude-plugins.json`, with no plan.
 */
export async function readPassForScope(
  reader: ReconcileStateReader,
  scope: Scope,
  cwd: string,
  mcpImplementation: ActiveMcpImplementation,
  changesOf?: typeof planCatalogChanges,
  reviewed?: ReadonlyMap<Scope, PendingReview>,
  rebuild?: RebuildReview,
): Promise<ScopeReadResult> {
  return readScopeLocked(
    reader,
    scope,
    cwd,
    async ({ merged, local, state, locations, verdict, plan, changes }) => {
      // (6) APPLY1-01: a dependent the catalog moves together with the newer
      // dependency it needs is not held down; `pending` settles the same way.
      // The enables that wait on a move run after the convergence, not with
      // the toggles. D-PL2-02: every plan counts the installs it schedules as
      // landed, as `pending` plans, because `apply` runs its missing-dependency
      // install after the moves.
      const planFrom = (from: ScopeSatisfactionVerdict, planned: ReconcilePlan): ReconcilePlan =>
        withPlannedInstallsLanded(planned, from, state, (released) =>
          withMarketplaceSourceRepairs(
            merged,
            state,
            planReconcile(merged, state, scope, released),
          ),
        );
      const settled = await settleMoveCascade({
        scope,
        state,
        locations,
        mcpImplementation,
        plan: planFrom(verdict, plan),
        verdict,
        replan: (released) =>
          planFrom(
            released,
            withMarketplaceSourceRepairs(
              merged,
              state,
              planReconcile(merged, state, scope, released),
            ),
          ),
      });
      if (reviewed) {
        const accepted = reviewed.get(scope);
        const preview = withCatalogChanges(settled.preview, changes, { merged, state });
        const current = await reviewScope(preview, state, local, locations);
        if (!accepted || [...current.targets].some((target) => !accepted.targets.has(target))) {
          return { plan: undefined, invalidOutcomes: [], reviewNeeded: true };
        }
      }

      const deferred = new Set(
        settled.deferredEnables.map((op) => `${op.plugin}@${op.marketplace}`),
      );
      // DLS-01: carry the loaded state snapshot out so the closing step can
      // report a recorded plugin its marketplace no longer lists. planReconcile
      // is pure, so the snapshot is the unmutated read-pass state.
      return {
        plan: {
          ...settled.plan,
          pluginsToEnable: settled.plan.pluginsToEnable.filter(
            (op) => !deferred.has(`${op.plugin}@${op.marketplace}`),
          ),
        },
        invalidOutcomes: [],
        state,
        verdict,
        ...(settled.deferredEnables.length > 0 && { deferredEnables: settled.deferredEnables }),
        // D-PL2-16: the enables that wait on a planned install.
        ...(settled.enablesAfterInstalls.length > 0 && {
          enablesAfterInstalls: settled.enablesAfterInstalls,
        }),
      };
    },
    rebuild,
    changesOf,
  );
}

/**
 * D-PL2-01: the read pass without the move settlement, for `apply` once its
 * catalog moves have run. The scope then records the versions the moves
 * landed, so the plan's missing-dependency bucket names what a moved version
 * needs, and after that install the plan's enables are the records it
 * satisfied. No planned install counts as landed: the state it plans from is
 * the one `apply` judges.
 */
export async function readPlainPlanForScope(
  reader: ReconcileStateReader,
  scope: Scope,
  cwd: string,
  rebuild?: RebuildReview,
): Promise<ScopeReadResult> {
  return readScopeLocked(
    reader,
    scope,
    cwd,
    ({ state, verdict, plan }) => Promise.resolve({ plan, invalidOutcomes: [], state, verdict }),
    rebuild,
  );
}

/** D-NBC-06 judges the files as written, before a catalog can remove any keys. */
export async function planChangedConfig(args: {
  readonly config: ScopeLoadOutcome;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly verdict: ScopeSatisfactionVerdict;
  readonly changesOf?: typeof planCatalogChanges | undefined;
}): Promise<
  | {
      readonly merged: MergedConfig;
      readonly changes: readonly CatalogChange[];
      readonly planFrom: (verdict: ScopeSatisfactionVerdict) => ReconcilePlan;
    }
  | undefined
> {
  const { config, state, locations, verdict, changesOf } = args;
  const build = (view: MergedConfig, from: ScopeSatisfactionVerdict): ReconcilePlan =>
    withMarketplaceSourceRepairs(view, state, planReconcile(view, state, locations.scope, from));
  const plan = build(config.merged, verdict);
  if (plansRemovalWithoutBaseConfig(config.base, plan)) {
    return undefined;
  }

  const changes = (await changesOf?.({ merged: config.merged, state, locations, plan })) ?? [];
  const merged = changes.length === 0 ? config.merged : applyCatalogChanges(config, changes);
  const planFrom = (from: ScopeSatisfactionVerdict): ReconcilePlan =>
    merged === config.merged && from === verdict ? plan : build(merged, from);
  return { merged, changes, planFrom };
}

/** One scope as the read pass plans it, before any catalog move is settled. */
interface ToggledScope {
  readonly merged: MergedConfig;
  readonly local: ScopeConfig;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly verdict: ScopeSatisfactionVerdict;
  readonly plan: ReconcilePlan;
  readonly changes: readonly CatalogChange[];
}

/**
 * The steps `readPassForScope` and `readPlainPlanForScope` share, through the
 * plan over the toggles. `finish` runs inside the same lock.
 */
async function readScopeLocked(
  reader: ReconcileStateReader,
  scope: Scope,
  cwd: string,
  finish: (toggled: ToggledScope) => Promise<ScopeReadResult>,
  rebuild?: RebuildReview,
  changesOf?: typeof planCatalogChanges,
): Promise<ScopeReadResult> {
  const loc = locationsFor(scope, cwd);

  const stateExists = await pathExists(loc.stateJsonPath);
  const configExists =
    (await pathExists(loc.baseConfigJsonPath)) || (await pathExists(loc.localConfigJsonPath));
  if (!stateExists && !configExists) {
    if (rebuild && (rebuild.base.status !== "absent" || rebuild.local.status !== "absent")) {
      return { plan: undefined, invalidOutcomes: [], reviewNeeded: true };
    }

    // Pristine scope: nothing recorded, nothing declared -- no-op without
    // touching the disk.
    return { plan: undefined, invalidOutcomes: [] };
  }

  return withLockedStateTransaction(
    loc,
    async (tx) => {
      // WR-05: `tx.save()` is deliberately NEVER called -- the read pass
      // mutates nothing on state, so state.json stays byte-untouched.
      const state = tx.state;

      // (1) Load the merged scope config (base + local).
      const outcome = await loadMergedScopeConfig(loc);
      if (
        rebuild &&
        ((!rebuild.refresh && !isDeepStrictEqual(state, DEFAULT_STATE)) ||
          !sameRebuildDeclarations(rebuild, outcome))
      ) {
        return { plan: undefined, invalidOutcomes: [], reviewNeeded: true };
      }

      // (2) CFG-03 abort: surface invalid arm(s) as structured (failed) rows
      // with the file BASENAME (T-55-02-01 / T-53-02-02 information-disclosure
      // mitigation). DO NOT call planReconcile -- coercing an invalid config
      // to an empty desired state would emit a mass-uninstall plan.
      const invalidOutcomes: PerEntryOutcome[] = [];
      if (outcome.base.status === "invalid") {
        // I5 / PR #51: thread loadConfig's diagnostic detail (EACCES vs
        // JSON-parse vs schema key) into the rendered cause-chain trailer.
        // Absolute paths are stripped at the boundary -- the projection
        // walks Error.cause via causeChainTrailer, which does NOT strip
        // paths on its own (NFR-9 surfaces message text verbatim).
        invalidOutcomes.push({
          kind: "invalid-block",
          scope,
          basename: path.basename(outcome.base.filePath),
          reason: "invalid manifest",
          cause: new Error(redactAbsolutePaths(outcome.base.error)),
        });
      }

      if (outcome.local.status === "invalid") {
        invalidOutcomes.push({
          kind: "invalid-block",
          scope,
          basename: path.basename(outcome.local.filePath),
          reason: "invalid manifest",
          cause: new Error(redactAbsolutePaths(outcome.local.error)),
        });
      }

      // LAYER-06 / D-MF-03: an invalid layer reads as declaring nothing, so it
      // never also reports a missing marketplace.
      invalidOutcomes.push(...layerMarketplaceGapOutcomes(outcome, loc, scope));
      if (invalidOutcomes.length > 0) {
        return { plan: undefined, invalidOutcomes };
      }

      // (3) LOAD-01 / D-06-04: decide which recorded plugin has a declaration
      // this scope does not satisfy. It runs HERE, not in index.ts, because the
      // snapshot and the `ScopedLocations` bundle it walks are both produced
      // inside this locked closure: computing it outside would mean a second
      // unlocked state read that could disagree with the snapshot the planner
      // sees, which is the race this lock exists to close. It takes NO lock of
      // its own: this closure already holds the scope lock, and the guard is
      // configured with no retries and is not re-entrant.
      //
      // WR-08: the walk costs one memoized manifest lookup plus one
      // own-manifest probe per RECORDED plugin, so this critical section
      // scales with the scope's install count rather than being the bounded
      // config+state read the surrounding steps are. `proper-lockfile` has no
      // retries, so two Pi processes starting against one scope have a window
      // proportional to that count in which the second takes `ELOCKED` and
      // skips its whole reconcile pass. A scope recording no plugins pays
      // nothing: `buildScopeDeclarationDetail` reads a manifest per record and
      // there are none.
      const firstVerdict = await buildScopeSatisfactionVerdict({ state, locations: loc });

      const view = await planChangedConfig({
        config: outcome,
        state,
        locations: loc,
        verdict: firstVerdict,
        changesOf,
      });
      if (view === undefined) {
        return {
          plan: undefined,
          invalidOutcomes: [
            {
              kind: "invalid-block",
              scope,
              basename: path.basename(loc.baseConfigJsonPath),
              reason: "not found",
              cause: new Error(composeMissingBaseConfigCause(scope)),
            },
          ],
        };
      }

      const { merged, changes, planFrom } = view;
      const firstPlan = planFrom(firstVerdict);
      const verdict = await verdictAfterToggles({ state, locations: loc }, firstVerdict, {
        enable: firstPlan.pluginsToEnable,
        disable: firstPlan.pluginsToDisable,
      });
      const read = await finish({
        merged,
        local: declaredConfig(outcome.local),
        changes,
        state,
        locations: loc,
        verdict,
        plan: planFrom(verdict),
      });
      return changes.length === 0 || !read.plan
        ? read
        : {
            ...read,
            plan: withCatalogChanges(read.plan, changes, { merged, state }),
            catalogChanges: changes,
          };
    },
    { loadState: reader.loadState },
  );
}

/**
 * WR-01: the row one scope's read-pass throw becomes (a corrupt or unparseable
 * state.json, a `StateLockHeldError` from a concurrent process, an EACCES on
 * the lock file), so the throw never discards the sibling scope's outcomes or
 * skips its reconcile -- the scopes lock independently. The row names
 * `basename`, the file the step failed on: state.json, which the read pass
 * reads and nothing writes, unless the caller names another. The cause text
 * is redacted (T-55-02-01).
 */
export function readPassFailureOutcome(
  scope: Scope,
  err: unknown,
  basename = "state.json",
): PerEntryOutcome {
  return {
    kind: "invalid-block",
    scope,
    basename,
    reason: classifyReadPassThrow(err),
    cause: new Error(redactAbsolutePaths(errorMessage(err))),
  };
}

/**
 * D-PO1-05 / D-MB-12 / NFR-2: runs one scope's MCP load step: the injected
 * step, or the hold-back of the entries whose options have no usable value
 * when none is injected. A pi-subagents child injects one that does nothing,
 * so its load writes no MCP file. A throw out of the step becomes one failed
 * row in `outcomes`, so it stops neither the scope's pass nor the other
 * scope's. The row names the file that failed (`mcpLoadStepFile`).
 */
async function runMcpLoadStep(
  input: McpLoadStepInput & { readonly mcpLoadStep?: McpLoadStep | undefined },
  outcomes: PerEntryOutcome[],
): Promise<void> {
  const { mcpLoadStep, ...stepInput } = input;
  const step = mcpLoadStep ?? syncOptionServers;
  try {
    await step(stepInput);
  } catch (err) {
    outcomes.push(readPassFailureOutcome(stepInput.scope, err, mcpLoadStepFile(err)));
  }
}

/**
 * The file a failed MCP load step names. The hold-back reads the record's
 * options under the scope's state lock, so a lock another process took after
 * the read pass, or a `state.json` that stopped parsing since, names
 * `state.json` (`loadState` keeps the parse error as the cause). Any other
 * failure names `mcp-adapter.json`, the file the step writes.
 */
function mcpLoadStepFile(err: unknown): string {
  const stateFailed =
    err instanceof StateLockHeldError || (err instanceof Error && err.cause instanceof SyntaxError);
  return stateFailed ? "state.json" : "mcp-adapter.json";
}

/**
 * The throw-to-`invalid-block` coercion every isolated per-scope step applies.
 * A transient `StateLockHeldError` or EACCES becomes a structured row
 * (closed-set reason) carrying a redacted cause, so one scope's transient
 * failure never aborts the cascade for the other. The row names `state.json`.
 */
export async function runScopeIsolated(
  scope: Scope,
  outcomes: PerEntryOutcome[],
  op: () => Promise<void>,
): Promise<void> {
  try {
    await op();
  } catch (err) {
    outcomes.push(readPassFailureOutcome(scope, err));
  }
}

/**
 * DISP-02: rebuild the per-scope routing tables under a brief read-only
 * `withLockedStateTransaction` so the rebuild observes a consistent state
 * snapshot. No `tx.save()` -- the rebuild is a pure cache walk that does
 * not mutate state. A transient lock-held / EACCES throw propagates so the
 * caller's WR-01 isolation arm coerces it into a structured
 * `invalid-block` outcome.
 *
 * Pristine-scope gate (WR-05): skip the rebuild entirely when state.json
 * does not exist -- the lock acquisition itself would mkdir the
 * extensionRoot, violating the "clean reconcile creates no unsolicited
 * files" contract. A scope without a state.json has zero installed plugins
 * to register anyway.
 */
async function rebuildScopeRoutingTable(
  scope: Scope,
  cwd: string,
  hooksRouting: InstallHooksRouting,
): Promise<void> {
  const loc = locationsFor(scope, cwd);
  if (!(await pathExists(loc.stateJsonPath))) {
    return;
  }

  await withLockedStateTransaction(loc, async (_tx) => {
    hooksRouting.rebuildRoutingTables();
    // NO tx.save() -- read-only snapshot acquisition.
    await Promise.resolve();
  });
}

/**
 * WR-01-isolated wrapper around `rebuildScopeRoutingTable`. A transient
 * lock-held / EACCES throw is captured as a structured `invalid-block`
 * outcome (subject `state.json`, closed-set reason) so the rebuild's
 * failure surfaces alongside the other per-scope outcomes instead of
 * aborting the pass wholesale.
 */
async function rebuildScopeRoutingTableIsolated(
  scope: Scope,
  cwd: string,
  hooksRouting: InstallHooksRouting,
  outcomes: PerEntryOutcome[],
): Promise<void> {
  await runScopeIsolated(scope, outcomes, () => rebuildScopeRoutingTable(scope, cwd, hooksRouting));
}

/** The accumulators one reconcile pass collects across both scopes. */
export interface ScopePassAccumulators {
  readonly outcomes: PerEntryOutcome[];
  /** IL-2: the MCP config notices of the files the MCP load step wrote. */
  readonly mcpLoadStepNotices: McpConfigNotice[];
}

/** A reviewed Reset expects an empty store and exactly these two declarations after its sweep. */
export interface RebuildReview {
  /** A later read expects records that this rebuild has already saved. */
  readonly refresh?: true;
  readonly base: ConfigLoadResult;
  readonly local: ConfigLoadResult;
  readonly onReviewNeeded: () => void;
}

/** Reset authorizes the same two layers throughout installation and convergence. */
export function sameRebuildDeclarations(review: RebuildReview, read: ScopeLoadOutcome): boolean {
  return isDeepStrictEqual(read.base, review.base) && isDeepStrictEqual(read.local, review.local);
}

/** One scope's pass inputs; `mcpLoadStep` is optional. */
export interface ScopePassInput extends ScopePassAccumulators {
  readonly reviewed?: ReadonlyMap<Scope, PendingReview> | undefined;
  readonly rebuild?: RebuildReview | undefined;
  readonly reader: ReconcileStateReader;
  readonly scope: Scope;
  readonly cwd: string;
  /** D-P3-03: the run's active MCP implementation, which the read pass plans under. */
  readonly mcpImplementation: ActiveMcpImplementation;
  /**
   * D-PO1-05: the injected MCP load step; the option hold-back when absent,
   * and a no-op in a pi-subagents child (D-MB-12). A throw out of it becomes
   * a failed row in `outcomes` naming the file that failed (NFR-2).
   */
  readonly mcpLoadStep?: McpLoadStep | undefined;
  /**
   * D-06: where the invalid-config, layer-gap, and missing-base-config rows go;
   * `outcomes` when absent. The load collects them apart, because pending's
   * block reports them.
   */
  readonly configOutcomes?: PerEntryOutcome[] | undefined;
}

/**
 * WR-01 / D-PO1-05 / CFG-03: opens one scope's pass. Runs the read pass, then
 * the MCP load step -- also when the config is invalid, never after a read
 * pass that threw. A throw out of the MCP load step becomes a failed row in
 * `outcomes` naming the file that failed, never among the config rows, and
 * the scope stays readable (NFR-2). Returns the readable scope's result, or
 * `undefined` once it has pushed the rows that stop the scope: the read-pass
 * throw's row, or the invalid-config, layer-gap, and missing-base-config rows
 * the read pass returned. An invalid or absent config is never coerced to an
 * empty desired state that removes records (CFG-03, D-NBC-06).
 */
export async function openScopePass(input: ScopePassInput): Promise<ScopeReadResult | undefined> {
  let readResult: ScopeReadResult;
  try {
    readResult = await readPassForScope(
      input.reader,
      input.scope,
      input.cwd,
      input.mcpImplementation,
      planCatalogChanges,
      input.reviewed,
      input.rebuild,
    );
  } catch (err) {
    input.outcomes.push(readPassFailureOutcome(input.scope, err));
    return undefined;
  }

  if (readResult.reviewNeeded) {
    return readResult;
  }

  if (!input.reviewed || readResult.invalidOutcomes.length === 0) {
    await runMcpLoadStep(
      {
        mcpLoadStep: input.mcpLoadStep,
        scope: input.scope,
        cwd: input.cwd,
        notices: input.mcpLoadStepNotices,
      },
      input.outcomes,
    );
  }

  if (readResult.invalidOutcomes.length > 0) {
    (input.configOutcomes ?? input.outcomes).push(...readResult.invalidOutcomes);
    return undefined;
  }

  return readResult;
}

/**
 * REC-05 / DLS-01 / DISP-02: closes one readable scope's pass. The unreadable
 * declarer's row comes after the caller's own rows, so a failure the caller
 * reported for the same plugin suppresses it; the delisted rows follow the
 * walk's row, which names a delisted plugin whose installed copy cannot be
 * read with the fuller cause. The rows for the plugins of a marketplace Claude
 * Code refuses come before the delisted rows, so a refused plugin gets one row
 * (D-PL5-28). The rows of the plugins whose recorded options do not parse
 * (D-PG10-25) or whose saved option values are refused (D-PO1-08) follow them.
 * The saved values stand in the user scope's config for both scopes (D-PO1-01).
 * The routing rebuild runs last, so the next Pi event fires against a bucket
 * that reflects the scope after the pass.
 */
export async function closeScopePass(
  scope: Scope,
  readResult: ScopeReadResult,
  cwd: string,
  hooksRouting: InstallHooksRouting,
  outcomes: PerEntryOutcome[],
): Promise<void> {
  reportUnreadableDeclarer(scope, readResult, outcomes);
  await reportRefusedMarketplaces(scope, readResult.state, outcomes);
  await reportDelistedPlugins(scope, readResult, outcomes);
  const saved = await readSavedOptions(locationsFor("user", cwd));
  reportRefusedOptions(scope, readResult.state, saved, outcomes);
  await rebuildScopeRoutingTableIsolated(scope, cwd, hooksRouting, outcomes);
}

/**
 * IL-2 / RECON-04: sends at most one cascade for the outcomes of both scopes,
 * through reconcile's own row policies (D-02 / MOD-03). No outcome sends no
 * cascade (NFR-2 / RECON-05). Returns whether the cascade was sent. The
 * projection reads only each outcome's closed-set reason, never a raw error
 * message (T-55-02-02). `context` labels the cascade: reconcile's own by
 * default, and the reset command's for its rebuild (D-NBC-04).
 */
export function notifyScopeOutcomes(
  ctx: NotificationContext,
  run: NotificationRun,
  outcomes: readonly PerEntryOutcome[],
  context: CommandContext<
    keyof (typeof RECONCILE_APPLIED_CONTEXT)["rowPolicies"]
  > = RECONCILE_APPLIED_CONTEXT,
): boolean {
  if (outcomes.length === 0) {
    return false;
  }

  notifyReconcileAppliedWithContext(ctx, run, context, buildReconcileAppliedCascade(outcomes));
  return true;
}

/**
 * IL-2: sends the MCP load step's notices for both scopes through
 * `notifyMcpConfigNotices`, which speak even when the pass has no other row,
 * then the outcomes' cascade (`notifyScopeOutcomes`) under `context`. Returns
 * whether the cascade was sent.
 */
export function notifyScopePasses(
  ctx: NotificationContext,
  run: NotificationRun,
  accumulators: ScopePassAccumulators,
  context: CommandContext<
    keyof (typeof RECONCILE_APPLIED_CONTEXT)["rowPolicies"]
  > = RECONCILE_APPLIED_CONTEXT,
): boolean {
  notifyMcpConfigNotices(ctx, run, accumulators.mcpLoadStepNotices);
  return notifyScopeOutcomes(ctx, run, accumulators.outcomes, context);
}
