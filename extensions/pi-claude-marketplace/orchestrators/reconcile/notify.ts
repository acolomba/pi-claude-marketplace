// orchestrators/reconcile/notify.ts
//
// DIFF-02 pure plan-to-notification projection. Mirrors
// `buildImportNotificationMarketplaces` (in `orchestrators/import/execute.ts`)
// in shape and ordering discipline: groups every Plan action by
// `(scope, marketplace)` into a `MarketplaceBlock`, sorts the resulting
// blocks via `compareByNameThenScope` (name primary case-insensitive, scope
// secondary project-before-user per MSG-GR-3), and constructs the concrete
// per-status `MarketplaceNotificationMessage` arm for each block.
//
// Pure: no I/O. The function NEVER calls the `notification-dispatch.ts`
// owner; it imports only notification types and the stable name/scope
// comparator from their named shared owners.
//
// Token mapping (pending-tense set):
//
//   marketplacesToAdd     -> block.status = "will add"; any child installs
//                            join the same block via pluginsToInstall (D-20:
//                            `apply` makes the add, so pending previews it).
//   marketplacesToRemove  -> block.status = "will remove", with one
//                            { status: "will uninstall" } child row per
//                            recorded plugin; the header shows even with no
//                            plugin (D-20).
//   sourceMismatches      -> block.status = "failed", reasons:
//                            ["dangling reference"] for the dangling-reference
//                            cause (PURL-06) or ["source mismatch"] otherwise
//   pluginsToInstall      -> child row { status: "will install" }
//   pluginsToUninstall    -> child row { status: "will uninstall" }
//   pluginsToDisable      -> child row { status: "will disable" }
//   pluginsToEnable       -> child row { status: "will enable" }
//                            (recorded-but-disabled detection via the
//                            record's explicit `enabled: false`, ENBL-05)
//   pluginsToDependencyDisable
//                         -> child row { status: "will disable" }, folded into
//                            the pluginsToDisable loop (LOAD-01). The planner's
//                            claimedPluginKeys keeps the two buckets from
//                            naming one plugin twice. `pending` passes the
//                            satisfaction verdict, so the bucket fills (D-21).
//   pluginsToDependencyInstall
//                         -> child row { status: "will install" }, folded into
//                            the pluginsToInstall loop (MISS-01, D-09-12). It
//                            fills from the same verdict (D-21).
//   catalog moves         -> child row { status: "will update" } with the
//                            move's `from → to` (D-14). They come from the
//                            convergence planner, not from a plan bucket.
//   range holds           -> child row { status: "skipped" } with
//                            {dependents constrain} and the gate's cause line
//                            (D-12), update's range-hold row.
//   consent declines      -> child row { status: "partially-upgradable" }
//                            with the dropped kinds and the catalog hint
//                            (D-12, D-24), update's decline row.
//
// The empty-plan case is handled by the orchestrator (`pending.ts`) which
// switches on `plans.every(isPlanEmpty)` and emits a free-form advisory line
// for the catalog's `empty-steady-state` byte form. The projection itself
// returns a `CascadeNotificationMessage` with the marketplaces array empty
// (which would otherwise render as the `(no marketplaces)` sentinel) -- the
// orchestrator detects emptiness BEFORE calling this projection so the
// advisory takes precedence.

import { resolutionFor, resolveStrict } from "../../domain/plugin-resolver.ts";
import { compareByNameThenScope } from "../../shared/compare-name-scope.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { type ContentReason } from "../../shared/notification-types.ts";
import {
  type CloneTransportNote,
  type MarketplaceNotificationMessage,
  type MarketplaceStatus,
  type PluginFailedMessage,
  type PluginInstalledMessage,
  type PluginNotificationMessage,
  type PluginPartiallyInstalledMessage,
  type PluginPartiallyUpgradableMessage,
  type PluginUpdatedMessage,
  type PluginUpdateSkippedMessage,
  type Reason,
  type ReconcileAppliedCascadeMessage,
  type WithPlugins,
} from "../../shared/notification-types.ts";
import { malformedReasonsForKinds } from "../../shared/notify-reasons.ts";
import { narrowUnsupportedKinds } from "../../shared/probe-classifiers.ts";
import { redactedGitFailure } from "../../shared/redact-absolute-paths.ts";
import { carriedClone } from "../github-transport.ts";
import { enableRowDependencies, ledgerHookReasons } from "../plugin/shared.ts";
import {
  constraintCauseFor,
  noteCause,
  revisionCommits,
  revisionVersionSlot,
  updatedRowFromOutcome,
  withCommits,
} from "../plugin/update-row.ts";

import {
  carriedMcpConfigNotices,
  carriedStagingWarnings,
  sourceMismatchOutcomeSubject,
} from "./apply-outcomes.ts";
import { plannedSourceMismatchSubject } from "./types.ts";

import type { MarketplaceManifest } from "../../domain/manifest.ts";
import type { ActiveMcpImplementation } from "../../domain/mcp-implementation.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { MarketplaceRows } from "../../shared/notify-context.ts";
import type { Scope } from "../../shared/types.ts";
import type { PluginUpdateOutcome, ScopeDependencyInstallRow } from "../types.ts";
import type {
  PerEntryOutcome,
  PluginBackfilledOutcome,
  PluginConvergedOutcome,
  PluginDeclarerUnreadableOutcome,
  PluginEnabledOutcome,
  PluginInstalledOutcome,
} from "./apply-outcomes.ts";
import type { CascadeStep, ConvergencePlan, PlannedMove } from "./convergence.ts";
import type { PendingMsg, ReconcileAppliedMsg } from "./reconcile.messaging.ts";
import type { PlannedPluginInstall, PlannedPluginUninstall, ReconcilePlan } from "./types.ts";

/**
 * S8 (PR #51): `status` is narrowed to the closed set the pending /
 * applied-cascade projections actually assign. The pending list assigns the
 * pending-tense `"will add"` / `"will remove"` headers (D-20), and the apply cascade assigns
 * the transition tokens `"added"` / `"removed"` / `"failed"`. The
 * `"updated"` / `"autoupdate enabled"` / `"autoupdate disabled"` / `"skipped"`
 * members of `MarketplaceStatus` belong to other surfaces (autoupdate flip,
 * marketplace update); the reconcile projection never sets them, so this type
 * narrowing enforces the closed set at compile time rather than a runtime
 * throw at `blockToMarketplaceMessage`.
 */
type ReconcileBlockStatus = Extract<
  MarketplaceStatus,
  "added" | "removed" | "failed" | "will add" | "will remove"
>;

interface MarketplaceBlock<Msg extends PluginNotificationMessage = PluginNotificationMessage> {
  readonly name: string;
  readonly scope: Scope;
  status?: ReconcileBlockStatus;
  reasons?: readonly ContentReason[];
  /** D-SG-22: the note of the GitHub clone the block's marketplace add ran. */
  clone?: CloneTransportNote;
  plugins: Msg[];
}

function ensureMarketplaceBlock<Msg extends PluginNotificationMessage>(
  byMp: Map<string, MarketplaceBlock<Msg>>,
  scope: Scope,
  marketplaceName: string,
): MarketplaceBlock<Msg> {
  const key = `${scope}:${marketplaceName}`;
  const existing = byMp.get(key);
  if (existing !== undefined) {
    return existing;
  }

  const block: MarketplaceBlock<Msg> = {
    name: marketplaceName,
    scope,
    plugins: [],
  };
  byMp.set(key, block);
  return block;
}

/**
 * Construct the concrete per-status `MarketplaceNotificationMessage` arm for
 * an accumulated block. Token set:
 *  - `"added"` / `"removed"` are the realized apply-time transition statuses.
 *  - `"will add"` / `"will remove"` are their pending-tense previews (D-20).
 *  - `"failed"` is reused for source-mismatch blocks; its `reasons` is the
 *    `"source mismatch"` REASONS member for the source-mismatch /
 *    unknown-stored / malformed-plugin-key causes, and the `"dangling
 *    reference"` member (PURL-06) for the dangling-reference cause.
 *  - `undefined` is the list/inventory arm; used when a block carries only
 *    plugin child rows (e.g. a pending-uninstall under an existing
 *    marketplace whose source matches).
 */
function blockToMarketplaceMessage<Msg extends PluginNotificationMessage>(
  block: MarketplaceBlock<Msg>,
): WithPlugins<MarketplaceNotificationMessage, Msg> {
  const name = block.name;
  const scope = block.scope;
  const plugins = Object.freeze(block.plugins);
  // S8 (PR #51): the defensive runtime throw for `"updated"` /
  // `"autoupdate enabled"` / `"autoupdate disabled"` / `"skipped"` has been
  // deleted; `MarketplaceBlock.status` is now narrowed to
  // `ReconcileBlockStatus` so any attempt to assign one of those tokens here
  // is a compile error caught at edit time instead of a runtime signal.
  //
  // D-05: the list arm is an early return rather than a `case undefined:` so the
  // switch below runs over the closed token union alone. TypeScript proves
  // THAT switch exhaustive (it does not credit a `case undefined:` arm towards
  // exhaustiveness), so a new `ReconcileBlockStatus` member fails to compile
  // here -- which is what makes a defensive `default` arm unreachable dead code
  // rather than the safety net.
  if (block.status === undefined) {
    return { name, scope, plugins };
  }

  switch (block.status) {
    case "added":
      // RECON-04: realized apply-time transition token. D-SG-22: the block
      // names the transport of the add's GitHub clone.
      return { name, scope, status: "added", ...carriedClone(block), plugins };
    case "removed":
      // RECON-04: realized apply-time transition token.
      return { name, scope, status: "removed", plugins };
    case "will add":
      // D-20: a pending marketplace change is one success row in the tally;
      // a preview loads nothing, so it never asks for a reload.
      return { name, scope, status: "will add", severity: "info", needsReload: false, plugins };
    case "will remove":
      return {
        name,
        scope,
        status: "will remove",
        severity: "info",
        needsReload: false,
        plugins,
      };
    case "failed":
      return {
        name,
        scope,
        status: "failed",
        // D-03: a failed reconcile block -> error.
        severity: "error",
        plugins,
        ...(block.reasons !== undefined && { reasons: block.reasons }),
        ...carriedClone(block),
      };
  }
}

/**
 * Fold one `PlannedSourceMismatch` into its `(scope, name)` block, where
 * `name` is the renderable subject derived from the cause (see
 * `plannedSourceMismatchSubject`: mp name for source-mismatch /
 * unknown-stored / dangling-reference; rawKey for malformed-plugin-key).
 * Source-mismatch supersedes any prior status (the declaration cannot be
 * honoured byte-for-byte). The header reason is derived from the cause:
 * dangling-reference names the real problem with the `dangling reference`
 * REASONS member (PURL-06), while the other three causes render
 * `source mismatch`.
 *
 * Plugin-level diagnostics (`dangling-reference` only) surface the
 * offending plugin as a child (failed) row so N dangling plugins under one
 * undeclared marketplace stay individually attributable instead of
 * collapsing into one anonymous marketplace row.
 */
function applySourceMismatch(
  block: MarketplaceBlock<PendingMsg>,
  mismatch: ReconcilePlan["sourceMismatches"][number],
): void {
  block.status = "failed";
  if (mismatch.cause === "dangling-reference") {
    // PURL-06: an orphaned plugin declaration whose marketplace is undeclared
    // reads as `dangling reference` on both the mp row and the plugin child --
    // NOT `source mismatch` (there is no source to compare).
    block.reasons = ["dangling reference"];
    block.plugins.push({
      status: "failed",
      name: mismatch.plugin,
      reasons: ["dangling reference"],
      // D-03/D-06: a dangling-reference diagnostic -> error, no reload.
      severity: "error",
      needsReload: false,
    });
  } else {
    block.reasons = ["source mismatch"];
  }
}

/**
 * D-20: fold one removed marketplace into a
 * `will remove` block, because `apply` makes the remove. Synthesize one
 * `will uninstall` child row per recorded plugin. The names come from the plan
 * DTO's `plugins` field -- NOT `plan.pluginsToUninstall`, which the planner
 * deliberately omits removed-marketplace plugins from to avoid double-billing
 * the apply cascade. A remove with no recorded plugin still shows its header,
 * because the remove itself is a listed change.
 */
function pushMarketplaceRemoveCascade(
  byMp: Map<string, MarketplaceBlock<PendingMsg>>,
  o: ReconcilePlan["marketplacesToRemove"][number],
  recordedVersions: ReadonlyMap<string, string>,
): void {
  const block = ensureMarketplaceBlock(byMp, o.scope, o.marketplace);
  block.status = "will remove";
  for (const pluginName of o.plugins) {
    block.plugins.push(
      willUninstallRow(recordedVersions, {
        scope: o.scope,
        marketplace: o.marketplace,
        plugin: pluginName,
      }),
    );
  }
}

/**
 * D-20: fold a plan's marketplace adds and removes into their `will add` /
 * `will remove` blocks. Runs before the plugin buckets, so the child installs
 * of an added marketplace land in its block.
 */
function pushMarketplaceActions(
  byMp: Map<string, MarketplaceBlock<PendingMsg>>,
  plan: ReconcilePlan,
  recordedVersions: ReadonlyMap<string, string>,
): void {
  for (const o of plan.marketplacesToAdd) {
    ensureMarketplaceBlock(byMp, o.scope, o.marketplace).status = "will add";
  }

  for (const o of plan.marketplacesToRemove) {
    pushMarketplaceRemoveCascade(byMp, o, recordedVersions);
  }
}

/**
 * D-14: one `will update` row per catalog move, under its marketplace block.
 * The arrow names commits only under the `updated` row's rule (UPR-02). A move
 * whose supported set grew carries `{components now supported}`, the marker a
 * backfilled row carries (WCONV-03).
 */
function pushConvergenceMoves(
  byMp: Map<string, MarketplaceBlock<PendingMsg>>,
  convergence: ConvergencePlan,
): void {
  for (const move of convergence.moves) {
    ensureMarketplaceBlock(byMp, move.scope, move.marketplace).plugins.push(willUpdateRow(move));
  }
}

/**
 * D-PL2-16 / WR-07: the rows of the steps `apply` runs after its
 * missing-dependency installs, in its order. A step with a move is its
 * `will update` row. A step with an enable then lists `will enable` when it
 * has no move or is a waiting record's (D-PL2-18); a deferred record's move
 * row covers its enable (WR-02).
 */
function pushStepsAfterInstalls(
  byMp: Map<string, MarketplaceBlock<PendingMsg>>,
  steps: readonly CascadeStep[],
): void {
  for (const step of steps) {
    const { scope, marketplace, plugin } = step.move ?? step.enable;
    const rows = ensureMarketplaceBlock(byMp, scope, marketplace).plugins;
    if (step.move !== undefined) {
      rows.push(willUpdateRow(step.move));
    }

    if (step.enable !== undefined && (step.move === undefined || step.waiting === true)) {
      rows.push({ status: "will enable", name: plugin });
    }
  }
}

/** D-14: the `will update` row of one catalog move. */
function willUpdateRow(move: PlannedMove): PendingMsg {
  const commits = revisionCommits(move);
  return {
    status: "will update",
    ...(move.componentNames !== undefined && { componentNames: move.componentNames }),
    name: move.plugin,
    from: move.fromVersion,
    to: move.toVersion,
    ...(commits !== undefined && { commits }),
    ...(move.grew && { reasons: ["components now supported"] }),
  };
}

/**
 * D-12: one row per blocked move, the row `update` gives the same block: a
 * range hold is `(skipped) {dependents constrain}` with the gate's cause line,
 * and a consent decline is `(partially-upgradable)` with the dropped kinds and
 * the hint naming `update --partial` (D-24). Both are warnings in every
 * cardinality; a blocked move changes nothing, so it asks for no reload.
 */
function pushBlockedMoves(
  byMp: Map<string, MarketplaceBlock<PendingMsg>>,
  convergence: ConvergencePlan,
): void {
  for (const hold of convergence.holds) {
    ensureMarketplaceBlock(byMp, hold.scope, hold.marketplace).plugins.push(holdRow(hold));
  }

  for (const decline of convergence.declines) {
    ensureMarketplaceBlock(byMp, decline.scope, decline.marketplace).plugins.push(
      declineRow(decline),
    );
  }
}

/**
 * D-12: the row of a move that stays put, `update`'s skipped row. A range
 * hold carries `{dependents constrain}` and the gate's cause line. A blocked
 * move changes nothing, so it is a warning that asks for no reload.
 */
function skippedMoveRow(
  plugin: string,
  version: string,
  reasons: readonly ContentReason[],
  cause: Error | undefined,
): PluginUpdateSkippedMessage {
  return {
    status: "skipped",
    name: plugin,
    version,
    reasons,
    ...(cause !== undefined && { cause }),
    severity: "warning",
    needsReload: false,
  };
}

/**
 * D-12 / D-24: the row of a move a clean record cannot take without consent,
 * `update`'s decline row with the hint naming `update --partial`, because the
 * commands that list it take no `--partial`.
 */
function partiallyUpgradableMoveRow(
  plugin: string,
  version: string,
  reasons: readonly ContentReason[],
): PluginPartiallyUpgradableMessage {
  return {
    status: "partially-upgradable",
    name: plugin,
    version,
    reasons,
    catalogHint: true,
    severity: "warning",
    needsReload: false,
  };
}

function holdRow(hold: ConvergencePlan["holds"][number]): PluginUpdateSkippedMessage {
  return skippedMoveRow(hold.plugin, hold.version, ["dependents constrain"], new Error(hold.cause));
}

function declineRow(
  decline: ConvergencePlan["declines"][number],
): PluginPartiallyUpgradableMessage {
  return partiallyUpgradableMoveRow(
    decline.plugin,
    decline.version,
    narrowUnsupportedKinds(decline.unsupported),
  );
}

/**
 * D-12: `apply` reports every move the planner blocked with the row `pending`
 * lists for it, and drives no runner for it.
 */
export function blockedMoveOutcomes(convergence: ConvergencePlan): PluginConvergedOutcome[] {
  return [
    ...convergence.holds.map((hold) => convergedOutcome(hold, holdRow(hold))),
    ...convergence.declines.map((decline) => convergedOutcome(decline, declineRow(decline))),
  ];
}

/**
 * D-08 / D-13: the row one materialized catalog move reports, or none when
 * the runner found nothing to change.
 *
 *  - `updated`: update's row, without the range disclosure, because the
 *    catalog chose the version (D-23). A record already installed partial that
 *    drops a kind takes the `(partially-installed)` form. Both stay `info`: the
 *    move carried out what the catalog offers. A package note rides along as
 *    a post-install warning (PKD-02).
 *  - `skipped`: a block the runner met that the planner did not, such as a
 *    dependent installed in between; it takes the blocked rows above.
 *  - `failed`: the closed-set reason and the move it attempted, never the raw
 *    error text (T-55-02-02), except a git failure's redacted chain, which
 *    shows the remedy and git's output (D-SG-31). A second `apply` retries it
 *    (NFR-3).
 */
export function convergedMoveOutcomes(
  move: PlannedMove,
  outcome: PluginUpdateOutcome,
): PluginConvergedOutcome[] {
  switch (outcome.partition) {
    case "unchanged":
      return [];
    case "updated":
      return [
        {
          ...convergedOutcome(
            move,
            withGrowthMarker(
              move,
              updatedRowFromOutcome({ ...outcome, constraint: undefined }, move.scope, {
                updated: "info",
                partiallyInstalled: "info",
              }),
            ),
          ),
          ...carriedMcpConfigNotices(outcome),
          ...carriedStagingWarnings(outcome),
        },
      ];
    case "skipped": {
      const version = outcome.fromVersion ?? move.fromVersion;
      return [
        convergedOutcome(
          move,
          outcome.partialUpgradable === true
            ? partiallyUpgradableMoveRow(move.plugin, version, outcome.reasons)
            : skippedMoveRow(move.plugin, version, outcome.reasons, constraintCauseFor(outcome)),
        ),
      ];
    }

    case "failed": {
      const cause = redactedGitFailure(outcome.cause);
      return [
        {
          ...convergedOutcome(move, {
            status: "failed",
            name: move.plugin,
            ...revisionVersionSlot(move),
            reasons: outcome.reasons ?? [],
            ...(cause !== undefined && { cause }),
            severity: "error",
            needsReload: false,
          }),
          ...carriedMcpConfigNotices(outcome),
          ...carriedStagingWarnings(outcome),
        },
      ];
    }
  }
}

/**
 * APPLY1-01: the net row of a held-down record `apply` moved and then enabled
 * in one cascade: the move's `(updated)` row, as `pending` lists it. Given
 * the enable that landed, the row carries the soft dependencies that enable
 * staged, so its markers follow the run's snapshot as the enable's own row
 * would (D-MB-07). It is also a waiting record's move row, ahead of its
 * enable row (D-PL2-18). That call passes no enable, because the enable row
 * that follows already shows the markers.
 */
export function enabledMoveOutcome(
  move: PlannedMove,
  enable?: PluginEnabledOutcome,
): PluginConvergedOutcome {
  const row: PluginUpdatedMessage = {
    status: "updated",
    name: move.plugin,
    // D-SG-22: the enable that materialized the move names its own clone.
    ...(enable === undefined ? {} : carriedClone(enable)),
    ...(enable?.componentNames !== undefined && { componentNames: enable.componentNames }),
    scope: move.scope,
    from: move.fromVersion,
    to: move.toVersion,
    ...withCommits(revisionCommits(move)),
    dependencies: enable === undefined ? [] : enableRowDependencies(enable),
    severity: "info",
    needsReload: true,
  };
  return convergedOutcome(move, withGrowthMarker(move, row));
}

/**
 * WCONV-03: a revision move whose supported set also grew leads its row with
 * `{components now supported}`, as the `will update` row `pending` lists for
 * it does.
 */
function withGrowthMarker<R extends { readonly reasons?: readonly ContentReason[] }>(
  move: PlannedMove,
  row: R,
): R {
  return move.grew
    ? { ...row, reasons: ["components now supported", ...(row.reasons ?? [])] }
    : row;
}

function convergedOutcome(
  where: { readonly scope: Scope; readonly marketplace: string; readonly plugin: string },
  row: PluginConvergedOutcome["row"],
): PluginConvergedOutcome {
  return {
    kind: "plugin-converged",
    scope: where.scope,
    marketplace: where.marketplace,
    plugin: where.plugin,
    row,
  };
}

const NO_CONVERGENCE: ConvergencePlan = Object.freeze({ moves: [], holds: [], declines: [] });

function pushPendingRemovals(
  byMp: Map<string, MarketplaceBlock<PendingMsg>>,
  plan: ReconcilePlan,
  recordedVersions: ReadonlyMap<string, string>,
): void {
  for (const o of plan.pluginsToUninstall) {
    const block = ensureMarketplaceBlock(byMp, o.scope, o.marketplace);
    block.plugins.push(willUninstallRow(recordedVersions, o));
  }

  for (const change of plan.keysToChange ?? []) {
    const block = ensureMarketplaceBlock(byMp, plan.scope, change.marketplace);
    block.plugins.push(changedKeyRow(change.from, change));
  }
}

/** PRN-02: a `will uninstall` row naming the plugin's recorded version. */
function willUninstallRow(
  recordedVersions: ReadonlyMap<string, string>,
  op: PlannedPluginUninstall,
): PendingMsg {
  const { scope, marketplace, plugin, reasons, cause } = op;
  const version = recordedVersions.get(forceInstallKey(scope, marketplace, plugin));
  return {
    status: "will uninstall",
    name: plugin,
    ...(version !== undefined && { version }),
    ...(reasons && { reasons }),
    ...(cause && { cause }),
  };
}

/**
 * PRN-02: the recorded version of every plugin in one scope's state,
 * keyed by `(scope, marketplace, plugin)` for `buildReconcilePendingNotification`.
 */
export function recordedVersionEntries(
  scope: Scope,
  state: ExtensionState,
): readonly (readonly [string, string])[] {
  return Object.entries(state.marketplaces).flatMap(([marketplace, record]) =>
    Object.entries(record.plugins).map(
      ([plugin, pluginRecord]) =>
        [forceInstallKey(scope, marketplace, plugin), pluginRecord.version] as const,
    ),
  );
}

/**
 * FSTAT-06 / D-66-04: the no-network resolve inputs for a planned install
 * candidate -- the candidate manifest entry plus the marketplace clone root it
 * resolves against. Located by the caller (`pendingReconcile`) from the
 * recorded marketplace's on-disk manifest; `resolveStrict` reads the cache
 * only (NFR-5).
 */
export interface PendingInstallCandidate {
  readonly marketplaceRoot: string;
  readonly marketplaceSource: unknown;
  readonly manifestEntry: MarketplaceManifest["plugins"][number];
}

/**
 * Locate the no-network resolve inputs for a planned install. Returns
 * `undefined` when the candidate cannot be resolved offline -- e.g. the
 * marketplace is being added in the same run (not yet cloned) or its manifest
 * lacks the plugin entry -- in which case the row stays a plain
 * `(will install)` (the preview cannot truthfully claim a degrade).
 */
export type PendingInstallCandidateLocator = (
  install: PlannedPluginInstall,
) => Promise<PendingInstallCandidate | undefined>;

/**
 * Canonical partial-install key over the `(scope, marketplace, plugin)` tuple
 * shared between the async resolver (`resolvePendingForceInstalls`) and the
 * pure projection (`buildReconcilePendingNotification`); the recorded-version
 * map (`recordedVersionEntries`) reuses it. NUL-delimited so a
 * name carrying a delimiter character cannot collide two distinct installs.
 */
function forceInstallKey(scope: Scope, marketplace: string, plugin: string): string {
  return `${scope}\u0000${marketplace}\u0000${plugin}`;
}

/**
 * FSTAT-06 / D-66-04 / NFR-5: resolve every planned install candidate
 * no-network via `resolveStrict` and collect the `(scope, marketplace, plugin)`
 * keys whose candidate is `partially-available` under the run's active MCP
 * implementation (D-P3-15), read like every other surface, so its pending row
 * renders `(will partially install)`. The resolve is the cache/no-network
 * resolver (guarded by BLOCK F in `eslint.config.js`); a probe throw or an
 * unlocatable candidate degrades to NO force (the safe, truthful preview
 * default), never a crash on this read-only surface (IL-2).
 *
 * `apply` installs a declared plugin without `--partial` (P3-DC-20), so it
 * refuses the install this row previews, for an MCP drop as for any other
 * kind. That mismatch predates the MCP implementations and is left as it is.
 *
 * D-66-05: there is deliberately NO `will partially update` analog. The
 * `ReconcilePlan` has no update bucket (install/uninstall/enable/disable/
 * dependency-disable + marketplace add/remove + sourceMismatches only), so only
 * `pluginsToInstall` is resolved here -- the will-partially-update token is
 * vacuous.
 */
export async function resolvePendingForceInstalls(
  plans: readonly ReconcilePlan[],
  locate: PendingInstallCandidateLocator,
  mcpImplementation: ActiveMcpImplementation,
): Promise<ReadonlySet<string>> {
  const keys = new Set<string>();
  for (const plan of plans) {
    for (const install of plan.pluginsToInstall) {
      let candidate: PendingInstallCandidate | undefined;
      try {
        // eslint-disable-next-line no-await-in-loop -- bounded by the planned installs, one locate each
        candidate = await locate(install);
        if (candidate === undefined) {
          continue;
        }

        // eslint-disable-next-line no-await-in-loop -- bounded by the planned installs, one resolve each
        const resolved = await resolveStrict(candidate.manifestEntry, {
          marketplaceRoot: candidate.marketplaceRoot,
          marketplaceName: install.marketplace,
          marketplaceSource: candidate.marketplaceSource,
        });
        if (resolutionFor(resolved, mcpImplementation).state === "partially-available") {
          keys.add(forceInstallKey(install.scope, install.marketplace, install.plugin));
        }
      } catch (err) {
        // A manifest-load / probe failure leaves the row a plain
        // `(will install)`: the offline preview cannot assert a degrade it
        // could not resolve, and a throw must never escape the read-only
        // pending surface (IL-2 single-notify discipline). Still worth a
        // debug trace -- a systemic break here (e.g. `resolveStrict` failing
        // for every candidate) would otherwise degrade silently with zero
        // record anywhere.
        hookDebugLog(
          `resolvePendingForceInstalls: probe failed for ${install.plugin}@${install.marketplace}: ${errorMessage(err)}`,
          "reconcile",
        );
      }
    }
  }

  return keys;
}

function pendingSourceMismatches(plan: ReconcilePlan): ReconcilePlan["sourceMismatches"] {
  return plan.sourceMismatches.filter(
    (mismatch) =>
      !(
        mismatch.cause === "source-mismatch" &&
        plan.marketplacesToAdd.some(
          (add) => add.scope === mismatch.scope && add.marketplace === mismatch.marketplace,
        )
      ),
  );
}

/**
 * Pure projection: ReconcilePlan[] -> pending marketplace rows. The rows are
 * typed `MarketplaceRows<PendingMsg>` so the projection's plugin children are
 * statically pinned to the pending row policies' status set -- the consumer
 * (`pendingReconcile`) routes them through `notifyWithContext` without a cast.
 *
 * Every plan action is folded into its `(scope, marketplace)` block. The
 * mapping is:
 *
 *   - marketplacesToAdd     -> block.status = "will add"; child installs
 *                              join the same block via pluginsToInstall (D-20).
 *   - marketplacesToRemove  -> block.status = "will remove", with one child
 *                              row { status: "will uninstall" } per recorded
 *                              plugin; the header shows even with no plugin
 *                              (D-20). Names come from the plan DTO's
 *                              `plugins` field, NOT pluginsToUninstall (which
 *                              deliberately omits removed-marketplace plugins
 *                              to avoid double-billing the apply cascade).
 *   - sourceMismatches      -> replacements keep their will-add header;
 *                              other mismatches set block.status = "failed", reasons:
 *                              ["dangling reference"] for the dangling-reference
 *                              cause (PURL-06), ["source mismatch"] for the
 *                              other three causes
 *   - pluginsToInstall      -> child row { status: "will install" }
 *   - pluginsToUninstall    -> child row { status: "will uninstall" }
 *   - pluginsToDisable      -> child row { status: "will disable" }
 *   - pluginsToEnable       -> child row { status: "will enable" }
 *                              (recorded-but-disabled detection via the
 *                              record's explicit `enabled: false`, ENBL-05)
 *   - pluginsToDependencyDisable
 *                           -> child row { status: "will disable" }, folded
 *                              into the pluginsToDisable loop (LOAD-01). The
 *                              planner's claimedPluginKeys keeps the two
 *                              buckets from naming one plugin twice. `pending`
 *                              passes the satisfaction verdict, so the bucket
 *                              fills (D-21).
 *   - `convergence`         -> child row { status: "will update" } per catalog
 *                              move (D-14), after the plan buckets, then one
 *                              `skipped` row per range hold and one
 *                              `partially-upgradable` row per consent decline
 *                              (D-12), after the dependency installs.
 *   - pluginsToDependencyInstall
 *                           -> child row { status: "will install" } after the
 *                              move rows (MISS-01, D-09-12). It never carries
 *                              the partial modifier, so its row is the bare
 *                              token. It fills from the same verdict (D-21).
 *   - `refusedCopies`       -> after the plan buckets and before the catalog
 *                              moves, the REC-05 row `apply` reports for a
 *                              record whose installed copy cannot be used
 *                              (D-PL2-25).
 *   - `afterInstalls`       -> after the dependency installs, the rows of
 *                              each step `apply` runs after them, in its
 *                              order: { status: "will update" } for a step
 *                              with a move (WR-07), then { status:
 *                              "will enable" } for an enable alone
 *                              (D-PL2-16) or a waiting record's (D-PL2-18).
 *
 * Ordering: blocks are sorted by `compareByNameThenScope` (name primary
 * case-insensitive, project-before-user secondary). D-PL2-02: plugin rows
 * within a block follow the order `apply` makes the changes in: marketplace
 * actions and mismatches, config installs, uninstalls, disables, enables,
 * refused installed copies, catalog moves, missing-dependency installs, the
 * enables and moves that wait on them, then the blocked moves.
 */
export function buildReconcilePendingNotification(
  plans: readonly ReconcilePlan[],
  forceInstallKeys: ReadonlySet<string>,
  recordedVersions: ReadonlyMap<string, string>,
  convergence: ConvergencePlan = NO_CONVERGENCE,
  afterInstalls: readonly CascadeStep[] = [],
  refusedCopies: readonly PluginDeclarerUnreadableOutcome[] = [],
): {
  readonly marketplaces: readonly MarketplaceRows<PendingMsg>[];
} {
  const byMp = new Map<string, MarketplaceBlock<PendingMsg>>();

  for (const plan of plans) {
    pushMarketplaceActions(byMp, plan, recordedVersions);

    for (const o of pendingSourceMismatches(plan)) {
      applySourceMismatch(
        ensureMarketplaceBlock(byMp, o.scope, plannedSourceMismatchSubject(o)),
        o,
      );
    }

    for (const o of plan.pluginsToInstall) {
      const block = ensureMarketplaceBlock(byMp, o.scope, o.marketplace);
      // FSTAT-06 / D-66-04: stamp the partial modifier when the planned install
      // candidate resolved `partially-available` (no-network resolveStrict, computed
      // ahead of time by resolvePendingForceInstalls). The modifier renders
      // `(will partially install)` in place of `(will install)`. A catalog move
      // is a `will update` row from `moves` instead (D-14).
      const force = forceInstallKeys.has(forceInstallKey(o.scope, o.marketplace, o.plugin));
      block.plugins.push({
        status: "will install",
        name: o.plugin,
        ...(force && { partial: true }),
      });
    }

    pushPendingRemovals(byMp, plan, recordedVersions);

    // LOAD-01 / WR-02: the held-down bucket previews the same action the
    // config-driven disable bucket does, so both feed one loop and one token.
    // The planner drops a key already claimed by `pluginsToDisable`
    // (`plan.ts::claimedPluginKeys`), so the concatenation never names one
    // plugin twice. `pending` supplies the satisfaction verdict, so the
    // held-down bucket fills (D-21).
    for (const o of [...plan.pluginsToDisable, ...plan.pluginsToDependencyDisable]) {
      const block = ensureMarketplaceBlock(byMp, o.scope, o.marketplace);
      block.plugins.push({
        status: "will disable",
        name: o.plugin,
      });
    }

    for (const o of plan.pluginsToEnable) {
      // The bucket is populated only when a recorded plugin carries the
      // explicit `enabled: false` boolean (`isRecordedButDisabled` in
      // persistence/state-io.ts). The loop runs unconditionally so the enable
      // wiring exercises this projection arm whenever the planner produced any
      // enable rows.
      const block = ensureMarketplaceBlock(byMp, o.scope, o.marketplace);
      block.plugins.push({
        status: "will enable",
        name: o.plugin,
      });
    }
  }

  // D-PL2-25: `apply` reports a record whose installed copy it cannot use
  // before its catalog moves.
  for (const o of refusedCopies) {
    ensureMarketplaceBlock(byMp, o.scope, o.marketplace).plugins.push(declarerUnreadableRow(o));
  }

  pushConvergenceMoves(byMp, convergence);

  // MISS-01 / D-09-12 / D-PL2-02: `apply` installs a missing dependency after
  // the catalog moves land, so its row follows the move rows. It keeps the
  // bare `(will install)` token: `resolvePendingForceInstalls` resolves
  // `pluginsToInstall` alone.
  for (const o of plans.flatMap((plan) => plan.pluginsToDependencyInstall)) {
    ensureMarketplaceBlock(byMp, o.scope, o.marketplace).plugins.push({
      status: "will install",
      name: o.plugin,
    });
  }

  // D-PL2-16 / WR-07: the steps that wait on a planned install run after it.
  pushStepsAfterInstalls(byMp, afterInstalls);

  pushBlockedMoves(byMp, convergence);

  return {
    marketplaces: Object.freeze(
      [...byMp.values()]
        .sort((a, b) => compareByNameThenScope(a, b))
        .map(blockToMarketplaceMessage),
    ),
  };
}

/**
 * DIFF-01 SC #2 empty-plan helper. Returns `true` iff every plan would produce
 * NO pending row. Consumed by `orchestrators/reconcile/pending.ts` so the
 * orchestrator can route the empty case to the catalog's `empty-steady-state`
 * advisory body line BEFORE invoking the projection (which would otherwise emit
 * the `(no marketplaces)` sentinel).
 *
 * D-20: `apply` makes every
 * marketplace add and remove, so each `marketplacesToAdd` and
 * `marketplacesToRemove` entry counts, a remove with no recorded plugin
 * included. The plugin-level buckets always map to a pending row.
 *
 * WR-02 / D-21: `pluginsToDependencyDisable` is counted alongside the other
 * plugin-level buckets, so a scope whose only pending change is a dependency
 * disable does not report "0 actions".
 *
 * MISS-01 / D-09-12: `pluginsToDependencyInstall` is counted the same way, so
 * a scope whose only pending change is a missing declared dependency does not
 * report "0 actions".
 */
export function isReconcilePlanListEmpty(plans: readonly ReconcilePlan[]): boolean {
  return !planListNeedsApply(plans) && plans.every((p) => p.sourceMismatches.length === 0);
}

/**
 * APL-04 / D-14: `true` iff some plan holds a change `/claude:plugin apply`
 * would make, which selects the pending block's apply trailer. The counted
 * buckets are the ones `isReconcilePlanListEmpty` counts, less the source
 * mismatches: `apply` cannot fix a mismatch, so a list of mismatches alone
 * advises nothing.
 */
export function planListNeedsApply(plans: readonly ReconcilePlan[]): boolean {
  return plans.some(
    (p) =>
      p.marketplacesToAdd.length > 0 ||
      p.marketplacesToRemove.length > 0 ||
      p.pluginsToInstall.length > 0 ||
      p.pluginsToUninstall.length > 0 ||
      (p.keysToChange?.length ?? 0) > 0 ||
      p.pluginsToEnable.length > 0 ||
      p.pluginsToDisable.length > 0 ||
      p.pluginsToDependencyDisable.length > 0 ||
      p.pluginsToDependencyInstall.length > 0,
  );
}

// ---------------------------------------------------------------------------
// RECON-04: apply-cascade projection.
//
// `buildReconcileAppliedCascade(outcomes)` folds the per-entry orchestrator
// outcomes (success + failure) plus the planner-only source-mismatches and
// the read-pass invalid-config rows into a single
// `ReconcileAppliedCascadeMessage`. Token mapping reuses the existing
// closed-set transition tokens (`added` / `removed` / `installed` /
// `uninstalled` / `disabled` / `failed`) -- no new STATUS_TOKENS /
// PLUGIN_STATUSES / MARKETPLACE_STATUSES / REASONS / MARKERS literals.
//
// T-55-02-02 mitigation: this projection consumes `outcome.reason` only.
// Raw `error.message` is NEVER read into a row's reasons field or anywhere
// else in the rendered output. The catch ladders in `apply.ts` translate
// orchestrator throws into typed outcomes BEFORE they reach this projection.
//
// `enabled` is NOT a member of PLUGIN_STATUSES (only `disabled` is). A
// successful enable re-materializes the plugin via installPlugin, so the
// projection emits the `installed` row, deriving its `dependencies` from the
// ledger's signals (the staged counts, and the `McpDependency` of the declared
// servers, D-P3-10) exactly as the install arm derives its own (SEV-01 /
// WR-06). The reverse asymmetry (a successful disable maps to
// `disabled`) is structural: `disabled` IS a member of PLUGIN_STATUSES. This
// belongs to the token mapping above rather than to either row builder below:
// it is the asymmetry BETWEEN them, and as a `/** */` block stacked above
// `installedRowFromOutcome` it documented neither.
// ---------------------------------------------------------------------------

/**
 * Build the `(installed)` row for a realized reconcile install.
 *
 * WARN-01 / CLASS-01 / D-86-03: a skill/command whose source frontmatter could
 * not be parsed installs in DEGRADED form -- the row keeps status `installed`
 * (NOT `(partially-installed)`, which is for DROPPED supported components) but
 * raises to `warning` and carries one `malformed skill` / `malformed command`
 * token per kind. A clean install (no degradedKinds) is byte-identical to
 * today: `info`, no reasons brace (NREG-01). The reconcile-applied cascade
 * suppresses the /reload trailer at the kind level (RECON-04), so `needsReload`
 * never surfaces a hint.
 *
 * SURF-05 / D-63-08 / IN-07 / HTYP-01: the row also carries the ledger's
 * orphan-rewake, hook-type-mismatch, and hook-matcher-mismatch signals, in
 * the emit order `install-flow.ts` and the sibling enable projection both use
 * -- `{orphan rewake}` first, then `{hook type mismatch}`, then
 * `{hook matcher mismatch}` (HEVT-02), then the per-kind malformed tokens. None
 * of the first three tokens moves a severity channel (D-RG1-02): the malformed
 * rule alone decides `warning` versus `info`.
 *
 * MISS-01 / D-09-09: `dependencyInstalled` pushes `{dependency installed}`
 * FIRST, ahead of `orphan rewake`, on the `{dependency pruned, data kept}`
 * precedent -- the why-this-row marker leads and the ledger signals follow.
 * The token moves no severity channel.
 *
 * TAGS-02: `dependencyCurrentCopy` pushes `{dependency current copy}` right
 * after `dependency installed`, the same relative position the standalone
 * cascade's `composeCascadeMemberRows` gives it. The token moves no severity
 * channel.
 */
function installedRowFromOutcome(outcome: PluginInstalledOutcome): PluginInstalledMessage {
  const degradedReasons = malformedReasonsForKinds(outcome.degradedKinds);
  const reasons: ContentReason[] = [
    ...(outcome.dependencyInstalled === true ? (["dependency installed"] as const) : []),
    ...(outcome.dependencyCurrentCopy === true ? (["dependency current copy"] as const) : []),
    ...ledgerHookReasons(outcome),
    ...degradedReasons,
  ];
  return {
    status: "installed",
    name: outcome.plugin,
    ...carriedClone(outcome),
    ...noteCause(outcome.engineNote, outcome.leftOut),
    ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
    ...(outcome.version !== undefined && { version: outcome.version }),
    dependencies: outcome.dependencies,
    ...(reasons.length > 0 && { reasons }),

    severity: degradedReasons.length > 0 ? "warning" : "info",
    needsReload: true,
  };
}

/**
 * Build the row for a realized reconcile enable.
 *
 * ENBL-07 / FSTAT-07 / D-66-04: a re-enable admitted through the partial gate
 * re-materializes with one or more component kinds DROPPED, and the record it
 * writes carries `installable: false` plus that same `unsupported` kind list -- so
 * the clean `(installed)` row would contradict the `(partially-installed)` row
 * `list` renders for the record immediately afterwards. The kinds compose
 * through the shared `narrowUnsupportedKinds` seam, exactly as on the
 * `plugin-installed` / `plugin-backfilled` arms.
 *
 * SEV-01 / WDEP-02 / WR-06: `dependencies` is DERIVED on both arms from the
 * ledger's staged-agent / MCP-dependency / staged-workflow verdicts through the
 * same `enableRowDependencies` seam the standalone enable row uses, so the
 * `{requires pi-subagents}` / MCP / `{requires pi-dynamic-workflows}` markers
 * fire on a projected re-enable
 * exactly as they do on the sibling install arm. A re-enable that staged none
 * of the three composes an empty array, which elides the brace entirely
 * (NREG-01).
 *
 * SURF-05 / WARN-01 / HTYP-01: the row also carries the ledger's other
 * degradation signals in `install-flow.ts`'s emit order -- `{orphan rewake}`,
 * then `{hook type mismatch}`, then `{hook matcher mismatch}` (HEVT-02), then
 * the per-kind `{malformed skill}` /
 * `{malformed command}` tokens, then the dropped kinds -- so the standalone
 * verb and this projection render one brace, not two.
 *
 * Severity: `info` for a dropped-kind-only re-enable per SEV-03 (the partial
 * shortfall predates the enable, so the request was fully carried out -- the
 * stance the sibling `plugin-backfilled` partial arm takes for a still-degraded
 * promotion). A MALFORMED component takes the `warning` raise instead: it is a
 * degrade the ledger just produced, exactly as on the `plugin-installed` arm
 * above (WARN-01 / D-86-03).
 */
export function enabledRowFromOutcome(
  outcome: PluginEnabledOutcome,
): PluginInstalledMessage | PluginPartiallyInstalledMessage {
  const unsupported = outcome.unsupported ?? [];
  const malformed = malformedReasonsForKinds(outcome.degradedKinds);
  const reasons: ContentReason[] = [...ledgerHookReasons(outcome), ...malformed];
  const severity = malformed.length > 0 ? "warning" : "info";
  const dependencies = enableRowDependencies(outcome);
  if (unsupported.length > 0) {
    return {
      status: "partially-installed",
      name: outcome.plugin,
      ...carriedClone(outcome),
      ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
      ...(outcome.version !== undefined && { version: outcome.version }),
      dependencies,
      reasons: [...reasons, ...narrowUnsupportedKinds(unsupported)],
      severity,
      needsReload: true,
    };
  }

  return {
    status: "installed",
    name: outcome.plugin,
    ...carriedClone(outcome),
    ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
    ...(outcome.version !== undefined && { version: outcome.version }),
    dependencies,
    ...(reasons.length > 0 && { reasons }),
    // D-03/D-06: a realized re-enable re-materializes artifacts -> reloads.
    severity,
    needsReload: true,
  };
}

/**
 * Build the row for `apply`'s growth move (D-08).
 *
 * WCONV-03: every backfilled row carries at least one reason. The row exists
 * because the plugin's supported set grew and `apply` re-materialized the
 * record at its recorded revision (D-10, D-25), so it leads with
 * `{components now supported}` on BOTH arms and can never render
 * byte-identically to a fresh install.
 *
 * WR-04: the growth move runs the same class of ledger as the install and enable
 * arms, so it names the same degradation signals in `install-flow.ts`'s emit
 * order -- `{orphan rewake}`, then `{hook type mismatch}` (HTYP-01), then
 * `{hook matcher mismatch}` (HEVT-02), then the per-kind `{malformed skill}` / `{malformed command}` tokens, then (on the
 * degraded arm) the dropped kinds.
 *
 * Severity: a backfill is a benign promotion (re-materializing now-supported
 * components), NOT a new degradation, so a still-degraded arm stays `info` per
 * SEV-03 -- the newly-degrades warning fires on the autoupdate cascade, not
 * here. A MALFORMED component takes the `warning` raise on either arm: it is a
 * degrade this backfill's own ledger just produced, exactly as on the
 * `plugin-installed` and `plugin-enabled` arms (WARN-01 / D-86-03).
 *
 * The SEV-01 soft-dep raise does NOT fire on this row, and that is a property of
 * the projection rather than a stance this arm takes. `companionSeverity` needs a
 * `SoftDepStatus`, and no reconcile outcome carries one -- `applyPluginOutcomeToBlock`
 * is pure over outcomes and takes no probe -- so no arm in this file can compute
 * it. A backfilled row that staged a workflow into a session with no host
 * workflow engine therefore renders `{requires pi-dynamic-workflows}` at `info`
 * where the standalone install row renders the same fact at `warning`. The
 * sibling `enabledRowFromOutcome` above diverges identically and for the same
 * reason. Closing that gap means threading a probe into the projection, not
 * editing this line -- so read the divergence as a bounded projection-wide
 * property, not an oversight on this arm.
 */
function backfilledRowFromOutcome(
  outcome: PluginBackfilledOutcome,
): PluginInstalledMessage | PluginPartiallyInstalledMessage {
  const malformed = malformedReasonsForKinds(outcome.degradedKinds);
  const reasons: ContentReason[] = [
    // WCONV-03: the convergence marker, first in the brace. Both returns read
    // this one array, so the emit order is fixed here once: this token, then
    // the hook reasons of `ledgerHookReasons`, then the malformed tokens, then
    // (degraded arm only) the dropped kinds, then the soft-dep markers
    // `composeReasons` appends last.
    "components now supported",
    ...ledgerHookReasons(outcome),
    ...malformed,
  ];
  const severity = malformed.length > 0 ? "warning" : "info";
  if (outcome.installable) {
    return {
      status: "installed",
      name: outcome.plugin,
      ...carriedClone(outcome),
      ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
      ...(outcome.version !== undefined && { version: outcome.version }),
      dependencies: outcome.dependencies,
      // WCONV-03: unconditional, because the prelude above always places the
      // convergence marker -- this arm has no brace-less shape to guard for.
      reasons,
      severity,
      needsReload: true,
    };
  }

  return {
    status: "partially-installed",
    name: outcome.plugin,
    ...carriedClone(outcome),
    ...(outcome.componentNames !== undefined && { componentNames: outcome.componentNames }),
    ...(outcome.version !== undefined && { version: outcome.version }),
    dependencies: outcome.dependencies,
    // SEV-05 / D-69-04: append the factual dropped-component kinds to the
    // prelude through the SAME shared `narrowUnsupportedKinds` seam the
    // install/list/info surfaces use -- no per-state reasons mechanism. They
    // land after the convergence marker, so a row with no dropped kinds differs
    // from a fully-promoted one only by its status token.
    reasons: [...reasons, ...narrowUnsupportedKinds(outcome.unsupported)],
    severity,
    needsReload: true,
  };
}

/**
 * Apply a MARKETPLACE-subject outcome: the block header's own status and
 * reasons, plus the two arms that also push a synthetic plugin child.
 *
 * WR-03: the return type is the exhaustiveness mechanism, not the narrowed
 * `outcome` parameter. TypeScript proves a `switch` exhaustive only when the
 * declared return type forces a value on every path, so this same switch in a
 * `void` function would let a newly-added `PerEntryOutcome` kind fall through
 * and silently drop the row. Answering with the mutated block makes that
 * TS2366 at the edit site. The caller discards the value.
 */
function applyMarketplaceOutcomeToBlock(
  block: MarketplaceBlock<ReconcileAppliedMsg>,
  outcome: MarketplaceSubjectOutcome,
): MarketplaceBlock<ReconcileAppliedMsg> {
  switch (outcome.kind) {
    case "mp-added":
      block.status = "added";
      setBlockClone(block, outcome);
      return block;
    case "mp-removed":
      block.status = "removed";
      return block;
    case "mp-add-failed":
      // D-SG-31: an add that failed on git takes the direct add's child-row
      // form, a bare `(failed)` header over one child that carries the reason
      // and the cause, because a marketplace header carries no cause (SNM-10).
      block.status = "failed";
      if (outcome.cause === undefined) {
        block.reasons = reasonAsContent(outcome.reason);
      } else {
        block.plugins.push(addFailureRow(outcome, outcome.cause));
      }

      setBlockClone(block, outcome);
      return block;
    case "mp-remove-failed":
      block.status = "failed";
      block.reasons = reasonAsContent(outcome.reason);
      return block;
    case "mp-remove-partial":
      // I1 / PR #51: bare `(failed)` mp header -- the per-plugin children
      // carry the granular reasons (mirrors the standalone CMC-31 PARTIAL
      // byte form). Do NOT set block.reasons; the renderer's MpFailed arm
      // collapses to `⊘ <name> [<scope>] (failed)` when reasons is absent.
      block.status = "failed";
      return block;
    case "source-mismatch":
      block.status = "failed";
      if (outcome.cause === "dangling-reference") {
        // PURL-06: name the real problem -- an orphaned plugin declaration whose
        // marketplace is undeclared reads as `dangling reference` on both the mp
        // row and the plugin child, NOT `source mismatch`.
        block.reasons = ["dangling reference"];
        block.plugins.push({
          status: "failed",
          name: outcome.plugin,
          reasons: ["dangling reference"],
          // D-03/D-06: a dangling-reference diagnostic -> error, no reload.
          severity: "error",
          needsReload: false,
        });
      } else {
        block.reasons = ["source mismatch"];
      }

      return block;
    case "invalid-block":
      // CFG-03 row: the row subject IS the file basename (T-55-02-01).
      // The block is keyed by (scope, basename) so multiple invalid files in
      // the same scope render as distinct rows.
      block.status = "failed";
      block.reasons = [outcome.reason];
      // I5 / PR #51: when loadConfig's diagnostic detail was threaded in
      // (EACCES vs JSON parse vs schema key), surface it via a synthetic
      // PluginFailedMessage child carrying the cause -- mirrors the SNM-10
      // pattern used by autoupdateFailedRow. The MarketplaceNotificationMessage
      // header itself cannot carry a cause (SNM-10 confines causes to
      // plugin-row + manual-recovery surfaces), so the synthetic child is the
      // only IL-2-compatible channel that drives the depth-5 cause-chain
      // trailer below the row. Path tokens were already stripped at the apply
      // boundary via redactAbsolutePaths (T-53-02-02 / T-55-02-01).
      if (outcome.cause !== undefined) {
        block.plugins.push(invalidBlockRow(outcome));
      }

      return block;
    case "layer-marketplace-gap":
      // LAYER-06: the file heads its block with no status, so the one failed
      // row that carries the cause is the one error the tally counts, as in
      // the pending diff (T-55-02-01: the row is named by the basename).
      block.plugins.push(layerGapRow(outcome));
      return block;
    case "config-written":
      // RST-06: the config file the reset wrote heads its own `added` block.
      block.status = "added";
      return block;
  }
}

/** D-SG-22: the block takes the note of its marketplace add's GitHub clone, when it ran one. */
function setBlockClone(
  block: MarketplaceBlock<ReconcileAppliedMsg>,
  outcome: { readonly clone?: CloneTransportNote },
): void {
  if (outcome.clone !== undefined) {
    block.clone = outcome.clone;
  }
}

/**
 * D-SG-31: the synthetic `(failed)` child of a marketplace add that failed on
 * git, named by the marketplace and marked as its subject, as the direct
 * `marketplace add` row's child is (`failedAddRow`). It carries the add's
 * reason and its redacted cause.
 */
function addFailureRow(
  outcome: Extract<PerEntryOutcome, { kind: "mp-add-failed" }>,
  cause: Error,
): PluginFailedMessage {
  return {
    status: "failed",
    name: outcome.marketplace,
    reasons: reasonAsContent(outcome.reason),
    cause,
    marketplaceSubject: true,
    // D-03/D-06: a failed marketplace add -> error, no reload.
    severity: "error",
    needsReload: false,
  };
}

/**
 * The synthetic `(failed)` child of an invalid file block, named by the file's
 * basename and carrying the diagnostic cause when there is one. `apply` pushes
 * it under the block header, and the missing-dependency step reports it for a
 * scope read that threw (D-PL2-20).
 */
function invalidBlockRow(
  outcome: Extract<PerEntryOutcome, { kind: "invalid-block" }>,
): PluginFailedMessage {
  return {
    status: "failed",
    name: outcome.basename,
    reasons: [outcome.reason],
    ...(outcome.cause !== undefined && { cause: outcome.cause }),
    // D-03/D-06: a synthetic invalid-config child -> error, no reload.
    severity: "error",
    needsReload: false,
  };
}

/** LAYER-06: the `(failed)` row of a layer gap, named by the file's basename. */
function layerGapRow(
  outcome: Extract<PerEntryOutcome, { kind: "layer-marketplace-gap" }>,
): PluginFailedMessage {
  return {
    status: "failed",
    name: outcome.basename,
    reasons: ["invalid manifest"],
    cause: outcome.cause,
    // D-03/D-06: the layer error -> error, no reload.
    severity: "error",
    needsReload: false,
  };
}

/**
 * D-05-16 / RESV-06 / MIM-03: the cause a REFUSED uninstall or disable, a
 * dependency-cascade install failure, or an install that left rollback
 * partials carries onto its reconcile row, so a config-driven failure
 * renders the same cause line the standalone command / single-plugin install
 * does. Every other outcome, including a cause-less failure, answers the
 * empty object and keeps the bare row.
 */
function failedRowCause(outcome: PerEntryOutcome): { cause?: Error } {
  if (
    (outcome.kind === "plugin-install-failed" ||
      outcome.kind === "plugin-uninstall-failed" ||
      outcome.kind === "plugin-enable-failed" ||
      outcome.kind === "plugin-disable-failed") &&
    outcome.cause !== undefined
  ) {
    return { cause: outcome.cause };
  }

  return {};
}

/**
 * MIM-03 / D-PL6-05: the undo steps a failed install or enable could not finish, so its
 * reconcile row shows the per-phase rows the standalone install shows. The
 * phase causes arrive redacted from apply.ts (D-PL6-12).
 */
function failedRowRollback(outcome: PerEntryOutcome): {
  rollbackPartial?: readonly { readonly phase: string; readonly cause?: Error }[];
} {
  const partials =
    outcome.kind === "plugin-install-failed" || outcome.kind === "plugin-enable-failed"
      ? outcome.rollbackPartials
      : undefined;
  return partials !== undefined && partials.length > 0 ? { rollbackPartial: partials } : {};
}

/** REC-06: a failed install's narrowed reasons when it carries them, else its one reason. */
function failedRowReasons(
  outcome: PerEntryOutcome & { readonly reason: Reason },
): readonly ContentReason[] {
  if (outcome.kind === "plugin-install-failed" && outcome.reasons !== undefined) {
    return outcome.reasons;
  }

  return reasonAsContent(outcome.reason);
}

/**
 * D-SG-22: the clone note of a failed install or enable, which tried the
 * clone it names. An uninstall or a disable clones nothing.
 */
function failedRowClone(outcome: PerEntryOutcome): { readonly clone?: CloneTransportNote } {
  return outcome.kind === "plugin-install-failed" || outcome.kind === "plugin-enable-failed"
    ? carriedClone(outcome)
    : {};
}

/** Builds the `(failed)` row of a reconcile install, uninstall, enable or disable. */
export function failedRowFromOutcome(
  outcome: Extract<
    PerEntryOutcome,
    {
      kind:
        | "plugin-install-failed"
        | "plugin-uninstall-failed"
        | "plugin-enable-failed"
        | "plugin-disable-failed";
    }
  >,
): PluginFailedMessage {
  return {
    status: "failed",
    name: outcome.plugin,
    ...failedRowClone(outcome),
    reasons: failedRowReasons(outcome),
    // D-05-16 / D-SI-02 / RESV-06 / MIM-03: a refused uninstall or disable, a
    // dependency-cascade install failure, and an install or enable that left
    // rollback partials carry a cause onto this row; the last also carries its
    // phases.
    ...failedRowCause(outcome),
    ...failedRowRollback(outcome),
    // D-03/D-06: a failed reconcile apply row -> error, no reload.
    severity: "error",
    needsReload: false,
  };
}

/**
 * D-PL2-09 / D-PL2-11 / D-PL2-20: the rows of the missing-dependency step a
 * marketplace add runs, built as `apply` builds them. An install or an install
 * refusal is named by its full `plugin@marketplace` key, because it renders
 * under the added marketplace's block rather than under its own. A scope read
 * that threw becomes `apply`'s `state.json` `(failed)` row, and a config that
 * stopped the read pass becomes the `(failed)` row of each file `apply` names
 * (CFG-03, LAYER-06, D-NBC-06). The step produces nothing else, so every other
 * kind maps to no row.
 */
export function dependencyInstallRows(
  outcomes: readonly PerEntryOutcome[],
): ScopeDependencyInstallRow[] {
  return outcomes.flatMap((outcome): ScopeDependencyInstallRow[] => {
    if (outcome.kind === "plugin-installed") {
      const name = `${outcome.plugin}@${outcome.marketplace}`;
      return [{ ...installedRowFromOutcome(outcome), name }];
    }

    if (outcome.kind === "plugin-install-failed") {
      const name = `${outcome.plugin}@${outcome.marketplace}`;
      return [{ ...failedRowFromOutcome(outcome), name }];
    }

    if (outcome.kind === "invalid-block") {
      return [invalidBlockRow(outcome)];
    }

    if (outcome.kind === "layer-marketplace-gap") {
      return [layerGapRow(outcome)];
    }

    // D-CPL5-07: an optional dependency of one that the step installed.
    if (outcome.kind === "plugin-converged" && isDependencyInstallRow(outcome.row)) {
      return [{ ...outcome.row, name: `${outcome.plugin}@${outcome.marketplace}` }];
    }

    return [];
  });
}

/** The rows that the missing-dependency step makes; a catalog move has others. */
function isDependencyInstallRow(row: ReconcileAppliedMsg): row is ScopeDependencyInstallRow {
  return (
    row.status === "installed" ||
    row.status === "disabled" ||
    row.status === "skipped" ||
    row.status === "failed"
  );
}

/** The outcomes whose row is one plugin row under the marketplace block. */
type PluginSubjectOutcome = Extract<
  PerEntryOutcome,
  {
    kind:
      | "plugin-installed"
      | "plugin-backfilled"
      | "plugin-key-changed"
      | "plugin-uninstalled"
      | "plugin-enabled"
      | "plugin-disabled"
      | "plugin-dependency-disabled"
      | "plugin-install-failed"
      | "plugin-uninstall-failed"
      | "plugin-enable-failed"
      | "plugin-disable-failed"
      | "plugin-declarer-unreadable"
      | "plugin-converged";
  }
>;

function uninstalledRow(
  outcome: Extract<PluginSubjectOutcome, { kind: "plugin-uninstalled" }>,
): ReconcileAppliedMsg {
  return {
    ...(outcome.reasons && { reasons: outcome.reasons }),
    ...(outcome.cause && { cause: outcome.cause }),
    status: "uninstalled",
    name: outcome.plugin,
    ...(outcome.version !== undefined && { version: outcome.version }),
    // D-03/D-06: realized uninstall transition -> info, reloads.
    severity: "info",
    needsReload: true,
  };
}

function changedKeyRow(
  name: string,
  change: { readonly reasons: readonly ContentReason[]; readonly cause?: Error },
) {
  return {
    status: "skipped",
    name,
    reasons: change.reasons,
    ...(change.cause && { cause: change.cause }),
    severity: "info",
    needsReload: false,
  } as const;
}

/**
 * The one row of a PLUGIN-subject outcome.
 *
 * WR-03: the return type is the exhaustiveness mechanism, not the narrowed
 * `outcome` parameter. TypeScript proves a `switch` exhaustive only when the
 * declared return type forces a value on every path, so a newly-added
 * plugin-subject kind without a case is TS2366 at the edit site instead of a
 * silently dropped row.
 */
function pluginRowFromOutcome(outcome: PluginSubjectOutcome): ReconcileAppliedMsg {
  switch (outcome.kind) {
    case "plugin-installed":
      // D-03/D-06 realized install row; WARN-01 / D-86-03 raises it to warning
      // with the failure-class token when the outcome carries degradedKinds.
      return installedRowFromOutcome(outcome);
    case "plugin-backfilled":
      // BFILL-01 / D-68-04 / D-08: `apply`'s growth move re-materialized the
      // plugin in place. The result's `installable` selects the row: a fully promoted
      // plugin (unsupported set now empty) reuses the `installed` row including
      // `dependencies` for the soft-dep markers; a partial re-materialize (still
      // degraded) renders a `partially-installed` row. Both fold into THIS single
      // applied cascade -- no second notify() (RECON-04).
      return backfilledRowFromOutcome(outcome);
    case "plugin-key-changed":
      return changedKeyRow(outcome.plugin, outcome);
    case "plugin-uninstalled":
      return uninstalledRow(outcome);
    case "plugin-enabled":
      // Reuse existing transition tokens (no new closed-set literal). The
      // enable branch re-materializes via runInstallLedger so the realized
      // outcome IS an install -- `(installed)` is the truthful surface row.
      // `enabledRowFromOutcome` derives the dependencies with `enableRowDependencies`.
      //
      // ENBL-07 / FSTAT-07 / D-66-04: a re-enable that went through the partial
      // gate dropped component kinds, so it takes the `(partially-installed)`
      // projection instead -- the SAME split the standalone enable verb and the
      // `plugin-backfilled` arm make, and the row the very next `list` renders
      // for that record.
      //
      // Severity splits on WHICH degradation the ledger reported, not on which
      // projection arm was picked. A dropped-kind shortfall PREDATES the enable
      // (the record was already degraded when it was disabled), so the
      // requested transition was fully carried out and the row stays `info` --
      // SEV-03 parity with the `install --partial` success row and the
      // still-degraded `plugin-backfilled` arm. A malformed-frontmatter degrade
      // is one this enable's own ledger just produced, so it raises to
      // `warning` -- WARN-01 parity with the install row for the same ledger
      // run. Both are composed by `enabledRowFromOutcome`.
      return enabledRowFromOutcome(outcome);
    case "plugin-disabled":
      return {
        ...noteCause(outcome.engineNote, outcome.leftOut),
        status: "disabled",
        name: outcome.plugin,
        ...(outcome.version !== undefined && { version: outcome.version }),
        // DFEN-04 / OUT-01 / OUT-04: forwarded when the producer supplied them,
        // which is the install-disabled cascade and nothing else. The toggle
        // path omits both and renders the byte-frozen bare row. Conditional
        // spreads because `exactOptionalPropertyTypes` rejects an explicit
        // `undefined`.
        ...(outcome.reasons !== undefined && { reasons: outcome.reasons }),
        ...(outcome.enableHint === true && { enableHint: true }),
        // D-SG-22: the install-disabled cascade's clone; a toggle has none.
        ...carriedClone(outcome),
        // D-03/D-06: a realized disable transition -> info, reloads.

        severity: "info",
        needsReload: true,
      };
    case "plugin-dependency-disabled":
      return {
        status: "disabled",
        name: outcome.plugin,
        ...(outcome.version !== undefined && { version: outcome.version }),
        // LOAD-01: the brace and the remedy are both composed by the producer;
        // this arm forwards them. The remedy interpolates the dependency and
        // the dependent, so it rides the cause chain -- no closed-set token and
        // no frozen trailer can carry an identifier.
        reasons: outcome.reasons,
        cause: outcome.cause,
        // The disable was carried out in full, but the desired state -- the
        // plugin loading -- was not reached, which is the warning arm of the
        // tri-state severity model. The toggle arm above stays `info` and
        // byte-frozen.
        severity: "warning",
        needsReload: true,
      };
    case "plugin-install-failed":
    case "plugin-uninstall-failed":
    case "plugin-enable-failed":
    case "plugin-disable-failed":
      return failedRowFromOutcome(outcome);
    case "plugin-declarer-unreadable":
      return declarerUnreadableRow(outcome);
    case "plugin-converged":
      // D-08 / D-12: the row was composed where the move's verdict was read.
      return outcome.row;
  }
}

/**
 * D-NBC-02 / DATA-01: the row with `data kept` after its own reasons, the
 * order of uninstall's `{dependency pruned, data kept}`: first why the row
 * went, then what was kept. `resolveRows` still appends the soft-dependency
 * markers after the content reasons.
 */
function withDataKept(row: ReconcileAppliedMsg): ReconcileAppliedMsg {
  return { ...row, reasons: [...(row.reasons ?? []), "data kept"] };
}

/**
 * D-SI-02 / WISO-04: the row with `workflow kept` last, the order of
 * uninstall's `{data kept, workflow kept}`.
 */
function withWorkflowKept(row: ReconcileAppliedMsg): ReconcileAppliedMsg {
  return { ...row, reasons: [...(row.reasons ?? []), "workflow kept"] };
}

/** Apply a PLUGIN-subject outcome: one row pushed onto the block's children. */
function applyPluginOutcomeToBlock(
  block: MarketplaceBlock<ReconcileAppliedMsg>,
  outcome: PluginSubjectOutcome,
): MarketplaceBlock<ReconcileAppliedMsg> {
  const ownRow = pluginRowFromOutcome(outcome);
  const row = outcome.dataKept === true ? withDataKept(ownRow) : ownRow;
  block.plugins.push(outcome.workflowKept === true ? withWorkflowKept(row) : row);
  return block;
}

/**
 * REC-05: the row of a declarer whose declarations could not be established.
 * The dependency check failed, not the plugin, which stays installed and
 * loading -- the carried-out-but-short warning arm.
 */
function declarerUnreadableRow(outcome: PluginDeclarerUnreadableOutcome): PluginFailedMessage {
  return {
    status: "failed",
    name: outcome.plugin,
    reasons: [outcome.reason],
    cause: outcome.cause,
    severity: "warning",
    needsReload: false,
  };
}

/** The outcomes whose row is the marketplace block's own header. */
type MarketplaceSubjectOutcome = Extract<
  PerEntryOutcome,
  {
    kind:
      | "mp-added"
      | "mp-removed"
      | "mp-add-failed"
      | "mp-remove-failed"
      | "mp-remove-partial"
      | "source-mismatch"
      | "invalid-block"
      | "layer-marketplace-gap"
      | "config-written";
  }
>;

// Total over the marketplace-subject kinds, so the set below cannot miss one.
const MARKETPLACE_SUBJECT: Record<MarketplaceSubjectOutcome["kind"], true> = {
  "mp-added": true,
  "mp-removed": true,
  "mp-add-failed": true,
  "mp-remove-failed": true,
  "mp-remove-partial": true,
  "source-mismatch": true,
  "invalid-block": true,
  "layer-marketplace-gap": true,
  "config-written": true,
};

const MARKETPLACE_SUBJECT_KINDS: ReadonlySet<string> = new Set(Object.keys(MARKETPLACE_SUBJECT));

function isMarketplaceSubject(outcome: PerEntryOutcome): outcome is MarketplaceSubjectOutcome {
  return MARKETPLACE_SUBJECT_KINDS.has(outcome.kind);
}

/**
 * Route one per-entry outcome to the marketplace-subject or plugin-subject
 * applier.
 *
 * WR-03: every other kind reaches `applyPluginOutcomeToBlock`, whose parameter
 * names the plugin-subject kinds, and `pluginRowFromOutcome`, whose return type
 * makes its switch exhaustive, so a newly-added `PerEntryOutcome` kind fails to
 * compile at this call instead of silently dropping its row. A lookup rather
 * than a switch over every kind keeps the router under the cyclomatic limit.
 */
function applyOutcomeToBlock(
  block: MarketplaceBlock<ReconcileAppliedMsg>,
  outcome: PerEntryOutcome,
): MarketplaceBlock<ReconcileAppliedMsg> {
  return isMarketplaceSubject(outcome)
    ? applyMarketplaceOutcomeToBlock(block, outcome)
    : applyPluginOutcomeToBlock(block, outcome);
}

/**
 * Derive the renderable block-key subject from a per-entry outcome. Most
 * variants carry `marketplace`; the Y2 / Y4 cuts moved two subjects off
 * that field:
 *   - `invalid-block`, `layer-marketplace-gap`, and `config-written` carry
 *     `basename` (the file basename, T-55-02-01).
 *   - `source-mismatch` of cause `"malformed-plugin-key"` carries `rawKey`
 *     (the raw user-typed config key, NOT a marketplace name).
 *
 * Centralising the derivation here keeps the byte form of the cascade
 * identical across the four source-mismatch causes and across the
 * invalid-block rename.
 */
function outcomeSubject(outcome: PerEntryOutcome): string {
  if (
    outcome.kind === "invalid-block" ||
    outcome.kind === "layer-marketplace-gap" ||
    outcome.kind === "config-written"
  ) {
    return outcome.basename;
  }

  if (outcome.kind === "source-mismatch") {
    return sourceMismatchOutcomeSubject(outcome);
  }

  return outcome.marketplace;
}

/**
 * Narrow a broader `Reason` to `ContentReason` for `block.reasons` /
 * plugin-row `reasons`. All three structural sentinels
 * (`"marketplace not added"` and its two scope-qualified siblings) are unreachable
 * here: they would only arise from a missing-marketplace outcome, but the
 * planner-driven apply pass only drives an orchestrator when the
 * marketplace IS recorded (or being added). A defensive fallback maps the
 * sentinel to `"not found"` so the projection never crashes; this branch is
 * unreachable in normal operation.
 */
function reasonAsContent(reason: Reason): readonly ContentReason[] {
  if (
    reason === "marketplace not added" ||
    reason === "marketplace not added to user scope" ||
    reason === "marketplace not added to project scope"
  ) {
    return ["not found"];
  }

  return [reason];
}

/**
 * RECON-04: pure projection. Folds the per-entry orchestrator outcomes into
 * a single `ReconcileAppliedCascadeMessage`. Block ordering:
 * `compareByNameThenScope` (project-before-user per MSG-GR-3); plugin rows
 * within a block preserve insertion order from the apply loop. Empty-and-
 * clean inputs return a message whose `marketplaces` array is empty -- the
 * caller (apply.ts) MUST short-circuit and skip the notify() call on that
 * shape per the load-time silence contract (NFR-2).
 */
export function buildReconcileAppliedCascade(
  outcomes: readonly PerEntryOutcome[],
): ReconcileAppliedCascadeMessage & {
  readonly marketplaces: readonly MarketplaceRows<ReconcileAppliedMsg>[];
} {
  // RECON-04 / WR-02: pin the block's plugin children to the applied context's
  // `ReconcileAppliedMsg` union so each `applyOutcomeToBlock` push is checked
  // against the policy map's status set (installed/uninstalled/disabled/failed).
  // A status drift between this producer and `RECONCILE_APPLIED_CONTEXT.rowPolicies`
  // is then a compile error here, not a missing-policy diagnostic at load
  // time. The resulting rows widen to the broad `ReconcileAppliedCascadeMessage`
  // shape (a safe upcast, mirroring the pending-cascade pattern).
  const byMp = new Map<string, MarketplaceBlock<ReconcileAppliedMsg>>();

  for (const outcome of outcomes) {
    // Block keying derives the renderable subject per outcome variant: most
    // outcomes carry `marketplace`; `invalid-block` and `layer-marketplace-gap`
    // carry `basename` (the file basename so distinct files render as distinct
    // rows); a `source-mismatch` of cause `"malformed-plugin-key"` carries
    // `rawKey`.
    // Every variant routes through ensureMarketplaceBlock so the
    // (scope, name) key is the single accumulation seam.
    const block = ensureMarketplaceBlock(byMp, outcome.scope, outcomeSubject(outcome));
    applyOutcomeToBlock(block, outcome);
  }

  return {
    kind: "reconcile-applied-cascade",
    marketplaces: Object.freeze(
      [...byMp.values()]
        .sort((a, b) => compareByNameThenScope(a, b))
        .map(blockToMarketplaceMessage),
    ),
  };
}
