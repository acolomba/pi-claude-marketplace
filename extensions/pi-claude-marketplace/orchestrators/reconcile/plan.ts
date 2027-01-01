// orchestrators/reconcile/plan.ts
//
// DIFF-01 pure bidirectional 8-bucket diff between MergedConfig and
// ExtensionState. NEVER touches the disk or network. The architecture
// purity gate at `test/architecture/reconcile-planner-purity.test.ts`
// structurally enforces zero effectful imports (no node:fs, no platform
// git, no save*/withState*/withLockedStateTransaction, no notify).
//
// Source comparison delegates to `samePlannedSource` (in
// `domain/source.ts`) so the planner imports only leaf-pure helpers from
// `domain/source.ts`.
//
// Disabled-entry rule: a plugin entry with `enabled === false` is
// declared-but-disabled; `=== true` OR `undefined` is declared-and-enabled
// (D-04 consume-time default -- the absent field includes, only an explicit
// `false` excludes).
//
// ENBL-02 / ENBL-05: the recorded-but-disabled hand-off closes here.
// `isRecordedButDisabled(record)` (the single definition in
// `persistence/state-io.ts`) reads the explicit `enabled` field and nothing
// else. An explicit `enabled: false` -- written only by the disable
// orchestrator -- is the sole "currently disabled" marker.
//
// Plugin-key parser (D-01): flat-keyed plugin entries are parsed by
// `lastIndexOf("@")` so a plugin name containing `@` (e.g.
// `"evil@evil@marketplace"` parses to plugin `"evil@evil"` and marketplace
// `"marketplace"`) does not collide.
//
// Dangling-reference contract: a plugin entry whose
// `${plugin}@${marketplace}` marketplace name is NOT declared in the merged
// config is recorded as a `PlannedSourceMismatch` with cause
// `"dangling-reference"`, `marketplace` set to the undeclared marketplace
// name, and `plugin` set to the offending plugin name. The check is against
// the DECLARED map (not the declared+recorded union): a plugin declared
// under a marketplace that exists only in state (i.e. the marketplace is in
// `marketplacesToRemove`) is dangling too -- classifying it as an
// install/disable would emit a self-contradictory plan (removing the
// marketplace AND installing into it) that the apply path would consume
// verbatim.
//
// Malformed-key contract: a declared plugin key `parsePluginKey` rejects
// (no `@`, leading `@`, trailing `@`) is recorded as a
// `PlannedSourceMismatch` with cause `"malformed-plugin-key"` and the RAW
// key carried in `rawKey` as the renderable subject -- the entry surfaces
// as a `(failed)` row instead of being silently omitted.

import { optionFields } from "../../domain/source.ts";
import { parsePluginSource, samePlannedSource, sourceLogical } from "../../domain/source.ts";
import { isDeclaredEnabled } from "../../persistence/config-io.ts";
import { isRecordedButDisabled } from "../../persistence/state-io.ts";
import { ownValue } from "../../shared/own-key.ts";

import { emptyReconcilePlan } from "./types.ts";

import type { ConfigLoadResult } from "../../persistence/config-io.ts";
import type { MergedConfig } from "../../persistence/config-merge.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";
import type { Scope } from "../../shared/types.ts";
import type { ScopeSatisfactionVerdict, UnsatisfiedDeclaration } from "./dependency-verdict.ts";
import type {
  PlannedDependencyDisable,
  PlannedDependencyInstall,
  PlannedMarketplaceAdd,
  PlannedMarketplaceRemove,
  PlannedPluginDisable,
  PlannedPluginEnable,
  PlannedPluginInstall,
  PlannedPluginUninstall,
  PlannedSourceDetail,
  PlannedSourceMismatch,
  ReconcilePlan,
} from "./types.ts";

/**
 * Parse a flat-keyed plugin entry `"${plugin}@${marketplace}"` into its
 * components by `lastIndexOf("@")`. This admits plugin names containing
 * `@` (e.g. `"evil@evil@marketplace"` -> plugin `"evil@evil"`, marketplace
 * `"marketplace"`).
 *
 * Returns `undefined` for malformed keys (no `@`, empty plugin, empty
 * marketplace). The caller surfaces such keys as a `PlannedSourceMismatch`
 * diagnostic carrying the raw key -- not-wedging (the CONFIG_SCHEMA upstream
 * permits any string key so a typo cannot wedge the planner) and
 * not-reporting are different requirements: a declared entry the pending
 * command silently omits would hide exactly the config↔state divergence the
 * command exists to surface.
 */
export function parsePluginKey(key: string): { plugin: string; marketplace: string } | undefined {
  const at = key.lastIndexOf("@");
  if (at <= 0 || at === key.length - 1) {
    return undefined;
  }

  const plugin = key.slice(0, at);
  const marketplace = key.slice(at + 1);
  return { plugin, marketplace };
}

interface MarketplaceDiff {
  readonly add: readonly PlannedMarketplaceAdd[];
  readonly remove: readonly PlannedMarketplaceRemove[];
  readonly mismatches: readonly PlannedSourceMismatch[];
  /** Canonical recorded marketplace identity for each fulfilled declaration. */
  readonly recordedByDeclared: ReadonlyMap<string, string>;
  /** Declarations whose source claim is ambiguous or multiply claimed. */
  readonly conflictedDeclared: ReadonlySet<string>;
  /** Recorded candidates retained unchanged while their claim is conflicted. */
  readonly conflictedRecorded: ReadonlySet<string>;
}

interface PendingMarketplaceClaim {
  readonly declaredMarketplace: string;
  readonly declaredSource: string;
  readonly candidateMarketplace: string;
}

interface DeclaredClaimConflict extends PlannedSourceDetail {
  readonly declaredMarketplace: string;
}

interface MarketplaceClaims {
  readonly recordedByDeclared: ReadonlyMap<string, string>;
  readonly conflicts: readonly DeclaredClaimConflict[];
  readonly conflictedDeclared: ReadonlySet<string>;
  readonly conflictedRecorded: ReadonlySet<string>;
}

interface MarketplaceClaimAccumulator {
  readonly recordedByDeclared: Map<string, string>;
  readonly conflicts: DeclaredClaimConflict[];
  readonly pending: PendingMarketplaceClaim[];
  readonly conflictedRecorded: Set<string>;
}

function recordedSourceCandidates(
  recorded: ExtensionState["marketplaces"],
  declared: MergedConfig["marketplaces"],
  entry: MergedConfig["marketplaces"][string]["entry"],
): string[] {
  const candidates: string[] = [];
  for (const [name, record] of Object.entries(recorded)) {
    if (ownValue(declared, name) !== undefined) {
      continue;
    }

    if (samePlannedSource(record.source, entry.source, entry.options) === "same") {
      candidates.push(name);
    }
  }

  return candidates.sort((a, b) => a.localeCompare(b));
}

function collectMarketplaceClaim(
  acc: MarketplaceClaimAccumulator,
  declaredMarketplace: string,
  declaredEntry: MergedConfig["marketplaces"][string],
  declared: MergedConfig["marketplaces"],
  recorded: ExtensionState["marketplaces"],
): void {
  if (ownValue(recorded, declaredMarketplace) !== undefined) {
    acc.recordedByDeclared.set(declaredMarketplace, declaredMarketplace);
    return;
  }

  const candidates = recordedSourceCandidates(recorded, declared, declaredEntry.entry);
  if (candidates.length > 1) {
    acc.conflicts.push({
      declaredMarketplace,
      declaredSource: declaredEntry.entry.source,
      recordedSource: `ambiguous recorded marketplaces: ${candidates.join(", ")}`,
    });
    for (const candidate of candidates) {
      acc.conflictedRecorded.add(candidate);
    }

    return;
  }

  for (const candidateMarketplace of candidates) {
    acc.pending.push({
      declaredMarketplace,
      declaredSource: declaredEntry.entry.source,
      candidateMarketplace,
    });
  }
}

function indexPendingClaims(
  pending: readonly PendingMarketplaceClaim[],
): ReadonlyMap<string, readonly PendingMarketplaceClaim[]> {
  const pendingByRecorded = new Map<string, PendingMarketplaceClaim[]>();
  for (const claim of pending) {
    const claims = pendingByRecorded.get(claim.candidateMarketplace) ?? [];
    claims.push(claim);
    pendingByRecorded.set(claim.candidateMarketplace, claims);
  }

  return pendingByRecorded;
}

function resolvePendingClaims(acc: MarketplaceClaimAccumulator): void {
  for (const [candidateMarketplace, claims] of indexPendingClaims(acc.pending)) {
    if (claims.length === 1) {
      for (const claim of claims) {
        acc.recordedByDeclared.set(claim.declaredMarketplace, candidateMarketplace);
      }

      continue;
    }

    acc.conflictedRecorded.add(candidateMarketplace);
    for (const claim of claims) {
      acc.conflicts.push({
        declaredMarketplace: claim.declaredMarketplace,
        declaredSource: claim.declaredSource,
        recordedSource: `recorded marketplace claimed by multiple declarations: ${candidateMarketplace}`,
      });
    }
  }
}

/** Resolves all source claims before any mutation bucket is built. */
function buildMarketplaceClaims(
  declared: MergedConfig["marketplaces"],
  recorded: ExtensionState["marketplaces"],
): MarketplaceClaims {
  const acc: MarketplaceClaimAccumulator = {
    recordedByDeclared: new Map<string, string>(),
    conflicts: [],
    pending: [],
    conflictedRecorded: new Set<string>(),
  };

  for (const [declaredMarketplace, declaredEntry] of Object.entries(declared)) {
    collectMarketplaceClaim(acc, declaredMarketplace, declaredEntry, declared, recorded);
  }

  resolvePendingClaims(acc);
  acc.conflicts.sort((left, right) =>
    left.declaredMarketplace.localeCompare(right.declaredMarketplace),
  );
  return {
    recordedByDeclared: acc.recordedByDeclared,
    conflicts: acc.conflicts,
    conflictedDeclared: new Set(acc.conflicts.map((conflict) => conflict.declaredMarketplace)),
    conflictedRecorded: acc.conflictedRecorded,
  };
}

/**
 * D-PL6-17 / CR-01: the recorded marketplace each config declaration claims,
 * by its own name or by a one-to-one source match, read from the planner's own
 * claim rule. A declaration in a conflicted claim, or with no recorded match,
 * maps to nothing. Import reads it to keep the name the config uses for a
 * recorded marketplace when the settings name that marketplace directly.
 */
export function marketplaceSourceClaims(
  declared: MergedConfig["marketplaces"],
  recorded: ExtensionState["marketplaces"],
): ReadonlyMap<string, string> {
  return buildMarketplaceClaims(declared, recorded).recordedByDeclared;
}

/**
 * D-04-05: whether any record under a marketplace arrived as another plugin's
 * dependency. The exemption that keeps such a record out of the uninstall
 * bucket must reach the marketplace-removal path too: a dependency resolved
 * through the CMP-3 project -> user fallback is recorded under a marketplace
 * the target scope's config never declares (only the requesting plugin's own
 * marketplace is adopted into the config, D-04-02), and removing that
 * marketplace would tear the dependency down whole-cloth. So a recorded but
 * undeclared marketplace is retained while it holds a dependency, and the
 * uninstall bucket still sweeps the direct-install orphans under it.
 */
function holdsDependencyRecord(mpRecord: ExtensionState["marketplaces"][string]): boolean {
  return Object.values(mpRecord.plugins).some((record) => record.provenance === "dependency");
}

/**
 * Whether the marketplace-removal path keeps a recorded marketplace: one a
 * declaration claims (steady state), a conflict candidate (ambiguity is
 * report-only and must fail closed), or one holding a dependency record
 * (D-04-05). `diffMarketplaces` removes every other recorded marketplace and
 * `buildUninstallBucket` sweeps the direct-install orphans under the kept ones.
 */
function isRetainedRecorded(
  mpName: string,
  mpRecord: ExtensionState["marketplaces"][string],
  retained: ReadonlySet<string>,
  conflicted: ReadonlySet<string>,
): boolean {
  return retained.has(mpName) || conflicted.has(mpName) || holdsDependencyRecord(mpRecord);
}

function diffMarketplaces(
  merged: MergedConfig,
  state: ExtensionState,
  scope: Scope,
): MarketplaceDiff {
  const add: PlannedMarketplaceAdd[] = [];
  const remove: PlannedMarketplaceRemove[] = [];
  const mismatches: PlannedSourceMismatch[] = [];
  const declared = merged.marketplaces;
  const recorded = state.marketplaces;
  const claims = buildMarketplaceClaims(declared, recorded);
  const retainedRecorded = new Set(claims.recordedByDeclared.values());

  for (const [mpName, declaredEntry] of Object.entries(declared)) {
    if (claims.conflictedDeclared.has(mpName)) {
      continue;
    }

    const recordedRecord = ownValue(recorded, mpName);
    if (recordedRecord === undefined) {
      // A unique source match means the declaration is already fulfilled by
      // the recorded canonical identity. Planning an add here would clone it
      // on every load and create perpetual remove/re-add churn.
      if (claims.recordedByDeclared.has(mpName)) {
        continue;
      }

      add.push({
        scope,
        marketplace: mpName,
        source: declaredEntry.entry.source,
        ...optionFields(declaredEntry.entry.options),
        configSource: declaredEntry.source,
      });
      continue;
    }

    const match = samePlannedSource(
      recordedRecord.source,
      declaredEntry.entry.source,
      declaredEntry.entry.options,
    );
    switch (match) {
      case "same":
        // Steady state -- no action.
        continue;
      case "unknown-stored":
        mismatches.push({
          scope,
          cause: "unknown-stored",
          marketplace: mpName,
          declaredSource: declaredEntry.entry.source,
          recordedSource: String(recordedRecord.source),
        });
        continue;
      case "different":
        // Recognised stored source, but different from declaration: render
        // the recorded source via sourceLogical for a stable diagnostic form.
        mismatches.push({
          scope,
          cause: "source-mismatch",
          marketplace: mpName,
          declaredSource: declaredEntry.entry.source,
          recordedSource: sourceLogical(parsePluginSource(recordedRecord.source)),
        });
        continue;
    }
  }

  for (const conflict of claims.conflicts) {
    mismatches.push({
      scope,
      cause: "source-mismatch",
      marketplace: conflict.declaredMarketplace,
      declaredSource: conflict.declaredSource,
      recordedSource: conflict.recordedSource,
    });
  }

  for (const [mpName, mpRecord] of Object.entries(recorded)) {
    if (!isRetainedRecorded(mpName, mpRecord, retainedRecorded, claims.conflictedRecorded)) {
      // WILL-03 / D-65.1-03: carry the recorded plugin names so the PENDING
      // projection can synthesize per-plugin `will uninstall` rows. The apply
      // path cascades these internally; do NOT add them to `pluginsToUninstall`
      // (buildUninstallBucket skips removed-marketplace plugins to avoid
      // double-billing).
      remove.push({ scope, marketplace: mpName, plugins: Object.keys(mpRecord.plugins) });
    }
  }

  return {
    add,
    remove,
    mismatches,
    recordedByDeclared: claims.recordedByDeclared,
    conflictedDeclared: claims.conflictedDeclared,
    conflictedRecorded: claims.conflictedRecorded,
  };
}

interface PluginDiff {
  readonly install: readonly PlannedPluginInstall[];
  readonly uninstall: readonly PlannedPluginUninstall[];
  readonly enable: readonly PlannedPluginEnable[];
  readonly disable: readonly PlannedPluginDisable[];
  readonly dependencyDisable: readonly PlannedDependencyDisable[];
  readonly dependencyInstall: readonly PlannedDependencyInstall[];
  readonly dangling: readonly PlannedSourceMismatch[];
}

function buildRecordedKeys(state: ExtensionState): Set<string> {
  const recordedKeys = new Set<string>();
  for (const [mpName, mpRecord] of Object.entries(state.marketplaces)) {
    for (const pluginName of Object.keys(mpRecord.plugins)) {
      recordedKeys.add(`${pluginName}@${mpName}`);
    }
  }

  return recordedKeys;
}

interface DeclaredPluginAccumulator {
  readonly install: PlannedPluginInstall[];
  readonly enable: PlannedPluginEnable[];
  readonly disable: PlannedPluginDisable[];
  readonly dangling: PlannedSourceMismatch[];
  readonly declaredKeys: Set<string>;
  /**
   * D-09-02: declared keys whose config entry is NOT `enabledExplicitFalse`,
   * filled alongside `declaredKeys` so `buildDependencyInstallBucket` answers
   * "declared disabled" (`declaredKeys.has(key) && !declaredEnabledKeys.has(key)`)
   * and "declared enabled" without a second config walk.
   */
  readonly declaredEnabledKeys: Set<string>;
}

/** The loop-invariant half of the classification, built once per diff pass. */
interface DeclaredPluginInputs {
  readonly scope: Scope;
  readonly recordedKeys: ReadonlySet<string>;
  readonly declaredMarketplaces: MergedConfig["marketplaces"];
  readonly marketplaceDiff: MarketplaceDiff;
  readonly state: ExtensionState;
  /** LOAD-01: the precomputed load-time verdict (D-06-04). */
  readonly verdict: ScopeSatisfactionVerdict;
}

/**
 * LOAD-02: whether the load-time check currently holds this record down.
 *
 * It reads the LIVE verdict and never the record's persisted
 * `dependencyDisabled` marker. The marker says a previous pass held the record
 * down; it says nothing about whether the dependency has since been installed,
 * and reading it here would make the lift impossible. Extracted rather than
 * inlined because `classifyDeclaredPlugin` sits under two independently
 * computed cognitive ceilings.
 */
function isHeldByUnsatisfiedDependency(key: string, verdict: ScopeSatisfactionVerdict): boolean {
  return verdict.ok && verdict.unsatisfied.some((entry) => entry.dependent === key);
}

// A project can hide a user plugin without adding its marketplace.
function declaredTarget(
  acc: DeclaredPluginAccumulator,
  inputs: DeclaredPluginInputs,
  key: string,
  declared: MergedConfig["plugins"][string],
): ReturnType<typeof parsePluginKey> {
  const parsed = parsePluginKey(key);
  if (parsed === undefined) {
    acc.dangling.push({ scope: inputs.scope, cause: "malformed-plugin-key", rawKey: key });
    return undefined;
  }

  if (
    inputs.scope === "project" &&
    !isDeclaredEnabled(declared.entry) &&
    !ownValue(inputs.state.marketplaces, parsed.marketplace) &&
    !ownValue(inputs.declaredMarketplaces, parsed.marketplace)
  ) {
    return undefined;
  }

  return parsed;
}

/**
 * Classify a single declared plugin entry into install / enable / disable /
 * dangling buckets (or a steady-state no-op). Extracted out of `diffPlugins`
 * to keep the cognitive complexity of the iteration body low.
 */
function classifyDeclaredPlugin(
  acc: DeclaredPluginAccumulator,
  inputs: DeclaredPluginInputs,
  key: string,
  declared: MergedConfig["plugins"][string],
): void {
  const { scope, recordedKeys, declaredMarketplaces, marketplaceDiff, state, verdict } = inputs;
  const parsed = declaredTarget(acc, inputs, key, declared);
  if (parsed === undefined) {
    return;
  }

  const { plugin, marketplace: declaredMarketplace } = parsed;

  // Dangling reference: the plugin's marketplace is not DECLARED. This
  // deliberately includes the recorded-but-undeclared case (the marketplace
  // is in `marketplacesToRemove`): installing into / disabling under a
  // marketplace being torn down is contradictory, so the entry surfaces as
  // a diagnostic instead of an install/disable action.
  if (ownValue(declaredMarketplaces, declaredMarketplace) === undefined) {
    acc.dangling.push({
      scope,
      cause: "dangling-reference",
      marketplace: declaredMarketplace,
      plugin,
    });
    return;
  }

  if (marketplaceDiff.conflictedDeclared.has(declaredMarketplace)) {
    return;
  }

  const marketplace =
    marketplaceDiff.recordedByDeclared.get(declaredMarketplace) ?? declaredMarketplace;
  const recordKey = `${plugin}@${marketplace}`;
  acc.declaredKeys.add(recordKey);

  // D-04 consume-time default via S7's `isDeclaredEnabled`: an absent
  // `enabled` field includes; only an explicit `false` excludes.
  const enabledExplicitFalse = !isDeclaredEnabled(declared.entry);
  if (!enabledExplicitFalse) {
    acc.declaredEnabledKeys.add(recordKey);
  }

  const recorded = recordedKeys.has(recordKey);
  const owner = ownValue(state.marketplaces, marketplace);
  if (!recorded && owner?.pendingReplacements?.includes(plugin)) {
    acc.install.push({
      scope,
      plugin,
      marketplace,
      configSource: declared.source,
      retryReplacement: true,
      ...(enabledExplicitFalse && { disabledKey: key }),
    });
    return;
  }

  if (enabledExplicitFalse) {
    // WR-05 convergence: the terminal state of a successful disable is
    // exactly "recorded with config `enabled: false`" (ENBL-02 keeps the
    // record). ENBL-18 / D-100-10: disable changes `enabled` and `updatedAt`
    // and nothing else -- `resources.*` and `hookEntries` are PRESERVED and are
    // no part of the marker, which is why the guard below reads
    // `isRecordedButDisabled` alone and must never re-acquire an inventory
    // test. That steady state is NOT a config<->state divergence -- pushing a
    // disable for it would render `(will disable)` forever and make the apply
    // path re-run a no-op disable on every reload. Only a recorded record that
    // is NOT already disabled (artifacts still materialised) needs the action --
    // symmetric with the enable branch's "recorded + enabled" steady state
    // below.
    const record = ownValue(owner?.plugins, plugin);

    if (recorded && record !== undefined && !isRecordedButDisabled(record)) {
      // Declared-disabled but still materialised: drop artifacts without
      // removing the version pin (D-04 / ENBL-02).
      acc.disable.push({ scope, plugin, marketplace });
    }

    return;
  }

  if (!recorded) {
    acc.install.push({ scope, plugin, marketplace, configSource: declared.source });
    return;
  }

  // Recorded + declared-enabled: split on the explicit `enabled: false`
  // marker (ENBL-05 / isRecordedButDisabled). The install branch above already
  // returned for `!recorded`, so a plugin CAN'T land in both `install` and
  // `enable` in the same pass.
  //
  // D-06-03: the third term is what stops the oscillation LOAD-02 forbids. A
  // consequence-disable is structurally indistinguishable from an ordinary
  // declared-enabled / recorded-disabled divergence, so without it every
  // reload would re-enable a record the same reload then disables again.
  const record = ownValue(owner?.plugins, plugin);
  if (
    record !== undefined &&
    isRecordedButDisabled(record) &&
    !isHeldByUnsatisfiedDependency(recordKey, verdict)
  ) {
    acc.enable.push({ scope, plugin, marketplace });
  }
  // Declared-enabled, recorded, not disabled: steady state, no action. The
  // record's inventory is not consulted -- ENBL-18 keeps it populated across a
  // disable, so it distinguishes nothing here.
}

/**
 * Walk the recorded plugins and accumulate the uninstall bucket. Only
 * consider recorded plugins whose marketplace is still recorded (a
 * marketplace in `marketplacesToRemove` will be torn down whole-cloth by
 * the apply path; listing each plugin under it as a separate uninstall
 * would double-bill the work). A marketplace `diffMarketplaces` retained for
 * the dependency it holds (D-04-05) is still recorded, so its other plugins
 * are considered here like any retained marketplace's.
 */
function buildUninstallBucket(
  state: ExtensionState,
  scope: Scope,
  marketplaceDiff: MarketplaceDiff,
  declaredPluginKeys: ReadonlySet<string>,
): PlannedPluginUninstall[] {
  const uninstall: PlannedPluginUninstall[] = [];
  const retainedMarketplaces = new Set(marketplaceDiff.recordedByDeclared.values());
  for (const [mpName, mpRecord] of Object.entries(state.marketplaces)) {
    // The removal path keeps a conflict candidate, but its plugins are not
    // considered here either: ambiguity is report-only.
    if (marketplaceDiff.conflictedRecorded.has(mpName)) {
      continue;
    }

    if (
      !isRetainedRecorded(
        mpName,
        mpRecord,
        retainedMarketplaces,
        marketplaceDiff.conflictedRecorded,
      )
    ) {
      continue;
    }

    for (const [pluginName, record] of Object.entries(mpRecord.plugins)) {
      // D-04-05 / D-04-02: a cascade-installed dependency is never named in
      // the desired-state config, so its own record is the only thing that
      // says it belongs. A recorded plugin that is neither declared nor
      // marked as a dependency is an orphan and is still swept.
      if (record.provenance === "dependency") {
        continue;
      }

      const key = `${pluginName}@${mpName}`;
      if (!declaredPluginKeys.has(key)) {
        uninstall.push({ scope, plugin: pluginName, marketplace: mpName });
      }
    }
  }

  return uninstall;
}

/**
 * Every plugin key another bucket already claims in this pass.
 *
 * A plugin is in at most one bucket, so a record already planned for uninstall,
 * for a config-declared disable, or for removal with its whole marketplace is
 * never also held down: the load-time check has nothing to add about a record
 * this pass is tearing down anyway.
 */
function claimedPluginKeys(
  marketplaceDiff: MarketplaceDiff,
  uninstall: readonly PlannedPluginUninstall[],
  disable: readonly PlannedPluginDisable[],
): ReadonlySet<string> {
  const claimed = new Set<string>();
  for (const entry of [...uninstall, ...disable]) {
    claimed.add(`${entry.plugin}@${entry.marketplace}`);
  }

  for (const removal of marketplaceDiff.remove) {
    for (const plugin of removal.plugins) {
      claimed.add(`${plugin}@${removal.marketplace}`);
    }
  }

  return claimed;
}

/**
 * LOAD-02: whether the check has ALREADY put this record in the state it would
 * otherwise plan.
 *
 * A record that is disabled AND carries the check's own marker is the terminal
 * state of a consequence-disable this check performed. Planning that disable
 * again would put the scope in the plan on every reload and make the apply step
 * re-drive a no-op through the enablement seam, which is the user-visible half
 * of the oscillation LOAD-02 forbids: a reload over an unchanged tree must be
 * silent.
 *
 * This is the only place the stored marker decides an ACTION. It answers "did
 * the check already do this", never "should the check keep doing this" -- the
 * second question belongs to the live verdict alone, and answering it from the
 * marker is what would make the lift impossible.
 *
 * `dependency-verdict.ts::isDisabledIndependently` is the marker's one other
 * reader. It uses the marker to tell the check's own hold from a user's
 * disable, and never to decide whether the hold continues.
 *
 * A record disabled WITHOUT the marker is not in this state: it is the user's
 * own disable, and it stays in the bucket so the apply step reaches its
 * ordinary already-disabled no-op.
 */
function isAlreadyDependencyDisabled(record: PluginInstallRecord): boolean {
  return record.dependencyDisabled && isRecordedButDisabled(record);
}

/**
 * LOAD-01: turns the precomputed verdict into the held-down bucket.
 *
 * One entry per held-down declarer, carrying the FIRST unsatisfied declaration
 * in declaration order -- the one the remedy names -- so one held-down plugin
 * renders as one row. A verdict the declaration walk could not complete plans
 * nothing: an incomplete answer must never disable anything (D-05-07).
 */
function buildDependencyDisableBucket(
  state: ExtensionState,
  scope: Scope,
  verdict: ScopeSatisfactionVerdict,
  claimed: ReadonlySet<string>,
): PlannedDependencyDisable[] {
  if (!verdict.ok) {
    return [];
  }

  const planned: PlannedDependencyDisable[] = [];
  const bucketed = new Set<string>();
  for (const entry of verdict.unsatisfied) {
    if (bucketed.has(entry.dependent) || claimed.has(entry.dependent)) {
      continue;
    }

    bucketed.add(entry.dependent);
    const parsed = parsePluginKey(entry.dependent);
    // A verdict names keys built from the scope's own records, so both
    // guards below are unreachable from a verdict this reconcile pass
    // computed. They hold for a verdict computed against a different
    // snapshot, where the honest answer is to plan nothing for a record
    // that is not there.
    const record =
      parsed === undefined
        ? undefined
        : ownValue(ownValue(state.marketplaces, parsed.marketplace)?.plugins, parsed.plugin);
    if (parsed === undefined || record === undefined || isAlreadyDependencyDisabled(record)) {
      continue;
    }

    planned.push({
      scope,
      plugin: parsed.plugin,
      marketplace: parsed.marketplace,
      dependency: entry.dependency,
      kind: entry.kind,
      ...(entry.range !== undefined && { range: entry.range }),
    });
  }

  return planned;
}

/** Inputs `buildDependencyInstallBucket`'s D-09-02 predicate reads per candidate. */
interface DependencyInstallExclusions {
  /** D-09-02: a dependent another bucket claims this pass is never fetched for. */
  readonly claimed: ReadonlySet<string>;
  readonly declaredKeys: ReadonlySet<string>;
  readonly declaredEnabledKeys: ReadonlySet<string>;
  /** D-09-06: a dependency key this pass already installs from the config. */
  readonly installKeys: ReadonlySet<string>;
}

/**
 * D-09-02: whether a dependent's missing declaration counts -- its record
 * will be enabled once this pass applies.
 *
 * Admits a dependent that is: not claimed by uninstall, config-disable or
 * marketplace-removal; recorded in the scope; not declared `enabled: false`
 * by the merged config; and at least one of currently enabled, held only by
 * the load-time check's own marker (D-06-02), or declared enabled by the
 * merged config while recorded disabled (the enable bucket revives it this
 * pass).
 */
function isEligibleDependencyInstallDependent(
  dependentKey: string,
  state: ExtensionState,
  exclusions: DependencyInstallExclusions,
): boolean {
  if (exclusions.claimed.has(dependentKey)) {
    return false;
  }

  const parsed = parsePluginKey(dependentKey);
  const record =
    parsed === undefined
      ? undefined
      : ownValue(ownValue(state.marketplaces, parsed.marketplace)?.plugins, parsed.plugin);
  if (record === undefined) {
    return false;
  }

  const declaredDisabled =
    exclusions.declaredKeys.has(dependentKey) && !exclusions.declaredEnabledKeys.has(dependentKey);
  if (declaredDisabled) {
    return false;
  }

  return (
    !isRecordedButDisabled(record) ||
    record.dependencyDisabled ||
    exclusions.declaredEnabledKeys.has(dependentKey)
  );
}

/** Collected ranges and sources for one missing dependency. */
interface DependencyInstallGroup {
  ranges: string[];
  requiredBy: string;
  declarers: string[];
  requirers: string[];
}

/** Fold one eligible verdict row while keeping its first diagnostic declarer. */
function addMissingDependencyGroup(
  grouped: Map<string, DependencyInstallGroup>,
  entry: UnsatisfiedDeclaration,
): void {
  const group = grouped.get(entry.dependency);
  if (group === undefined) {
    grouped.set(entry.dependency, {
      ranges: [...(entry.ranges ?? [])],
      requiredBy: entry.dependent,
      declarers: [entry.dependent],
      requirers: entry.ranges === undefined ? [] : [entry.dependent],
    });
    return;
  }

  group.ranges.push(...(entry.ranges ?? []));
  if (!group.declarers.includes(entry.dependent)) {
    group.declarers.push(entry.dependent);
  }

  if (entry.ranges !== undefined && !group.requirers.includes(entry.dependent)) {
    group.requirers.push(entry.dependent);
  }
}

/**
 * MISS-01, D-09-01, D-09-05: turns the precomputed verdict's `missing` arm
 * into the dependency-install bucket, one entry per missing dependency key,
 * deduplicated across every eligible declarer.
 *
 * A fold-failure floor is not this function's job: it carries every eligible
 * declarer's raw `ranges` unfolded (D-09-05 discretion, T-06-10), and the
 * install cascade's existing fold site folds them once at cascade build time.
 * A verdict the declaration walk could not complete plans nothing (D-05-07).
 */
function buildDependencyInstallBucket(
  state: ExtensionState,
  scope: Scope,
  verdict: ScopeSatisfactionVerdict,
  exclusions: DependencyInstallExclusions,
): PlannedDependencyInstall[] {
  if (!verdict.ok) {
    return [];
  }

  const grouped = new Map<string, DependencyInstallGroup>();
  for (const entry of verdict.unsatisfied) {
    if (entry.kind !== "missing") {
      continue;
    }

    if (
      !isEligibleDependencyInstallDependent(entry.dependent, state, exclusions) ||
      exclusions.installKeys.has(entry.dependency)
    ) {
      continue;
    }

    addMissingDependencyGroup(grouped, entry);
  }

  const planned: PlannedDependencyInstall[] = [];
  const sorted = [...grouped.entries()].sort((left, right) => left[0].localeCompare(right[0]));
  for (const [key, group] of sorted) {
    const parsed = parsePluginKey(key);
    // A verdict names dependency keys built from AddressedDependency parsing,
    // which admits the same forms this parser rejects only for a hand-built
    // verdict literal (tests state verdicts as literals, so this arm is
    // reachable there); the honest answer is to plan nothing for it.
    if (parsed === undefined) {
      continue;
    }

    planned.push({
      scope,
      plugin: parsed.plugin,
      marketplace: parsed.marketplace,
      ranges: group.ranges,
      requiredBy: group.requiredBy,
      declarers: group.declarers,
      ...(group.requirers.length > 0 && { requirers: group.requirers }),
    });
  }

  return planned;
}

/** Inputs `buildDependencyDisabledLift`'s D-09-08 predicate reads per candidate. */
interface DependencyDisabledLiftExclusions {
  readonly claimed: ReadonlySet<string>;
  readonly declaredKeys: ReadonlySet<string>;
  readonly declaredEnabledKeys: ReadonlySet<string>;
  /** Keys `classifyDeclaredPlugin`'s config-declared lift already produced. */
  readonly alreadyEnabled: ReadonlySet<string>;
  readonly conflictedRecorded: ReadonlySet<string>;
}

/**
 * D-09-08: the lift becomes provenance-independent.
 *
 * `classifyDeclaredPlugin`'s enable branch only iterates CONFIG-declared
 * entries, and a `provenance: "dependency"` record is never in config
 * (D-04-02), so without this walk a dependency the check held down could
 * never recover through reload. This walk iterates every recorded plugin
 * instead: a record carrying the check's own marker (`isAlreadyDependencyDisabled`)
 * that the LIVE verdict no longer holds is pushed onto the enable bucket
 * whether or not the config names it. It never overturns a user's own
 * disable (no marker) or a config-declared `enabled: false` record, and
 * skips a record another bucket already claims or the config-declared lift
 * already produced. Skip the walk when `!verdict.ok` (an incomplete verdict
 * lifts nothing, D-05-07).
 *
 * The apply side needs no change: the enable step re-runs the ledger's state
 * phase, which rebuilds the record with the marker written as `false`.
 */
function buildDependencyDisabledLift(
  state: ExtensionState,
  scope: Scope,
  verdict: ScopeSatisfactionVerdict,
  exclusions: DependencyDisabledLiftExclusions,
): PlannedPluginEnable[] {
  if (!verdict.ok) {
    return [];
  }

  const lifted: PlannedPluginEnable[] = [];
  for (const [mpName, mpRecord] of Object.entries(state.marketplaces)) {
    if (exclusions.conflictedRecorded.has(mpName)) {
      continue;
    }

    for (const [pluginName, record] of Object.entries(mpRecord.plugins)) {
      const key = `${pluginName}@${mpName}`;
      const declaredDisabled =
        exclusions.declaredKeys.has(key) && !exclusions.declaredEnabledKeys.has(key);
      if (
        !isAlreadyDependencyDisabled(record) ||
        isHeldByUnsatisfiedDependency(key, verdict) ||
        exclusions.claimed.has(key) ||
        exclusions.alreadyEnabled.has(key) ||
        declaredDisabled
      ) {
        continue;
      }

      lifted.push({ scope, plugin: pluginName, marketplace: mpName });
    }
  }

  return lifted;
}

function diffPlugins(
  merged: MergedConfig,
  state: ExtensionState,
  scope: Scope,
  marketplaceDiff: MarketplaceDiff,
  verdict: ScopeSatisfactionVerdict,
): PluginDiff {
  const acc: DeclaredPluginAccumulator = {
    install: [],
    enable: [],
    disable: [],
    dangling: [],
    declaredKeys: new Set<string>(),
    declaredEnabledKeys: new Set<string>(),
  };
  const recordedKeys = buildRecordedKeys(state);
  const inputs: DeclaredPluginInputs = {
    scope,
    recordedKeys,
    declaredMarketplaces: merged.marketplaces,
    marketplaceDiff,
    state,
    verdict,
  };

  for (const [key, declared] of Object.entries(merged.plugins)) {
    classifyDeclaredPlugin(acc, inputs, key, declared);
  }

  const uninstall = buildUninstallBucket(state, scope, marketplaceDiff, acc.declaredKeys);
  const claimed = claimedPluginKeys(marketplaceDiff, uninstall, acc.disable);
  const dependencyInstallExclusions: DependencyInstallExclusions = {
    claimed,
    declaredKeys: acc.declaredKeys,
    declaredEnabledKeys: acc.declaredEnabledKeys,
    installKeys: new Set(acc.install.map((entry) => `${entry.plugin}@${entry.marketplace}`)),
  };
  const dependencyDisabledLift = buildDependencyDisabledLift(state, scope, verdict, {
    claimed,
    declaredKeys: acc.declaredKeys,
    declaredEnabledKeys: acc.declaredEnabledKeys,
    alreadyEnabled: new Set(acc.enable.map((entry) => `${entry.plugin}@${entry.marketplace}`)),
    conflictedRecorded: marketplaceDiff.conflictedRecorded,
  });

  return {
    install: acc.install,
    uninstall,
    // D-09-08: config-declared entries first, lifted records after, in
    // `state.marketplaces` iteration order.
    enable: [...acc.enable, ...dependencyDisabledLift],
    disable: acc.disable,
    dependencyDisable: buildDependencyDisableBucket(state, scope, verdict, claimed),
    dependencyInstall: buildDependencyInstallBucket(
      state,
      scope,
      verdict,
      dependencyInstallExclusions,
    ),
    dangling: acc.dangling,
  };
}

/**
 * The verdict a caller that computed none supplies: nothing in the scope is
 * held down by the load-time check.
 *
 * Named at module scope rather than written as an inline parameter default, so
 * every call that omits the argument reads this one value instead of
 * allocating a fresh literal per invocation (typescript:S7737).
 */
const NO_HELD_DECLARERS: ScopeSatisfactionVerdict = Object.freeze({ ok: true, unsatisfied: [] });

/**
 * DIFF-01 pure bidirectional 8-bucket diff. Produces a `ReconcilePlan`
 * describing the actions required to make `state` converge to `merged`.
 *
 * Pure: no I/O, no network, no notify, no state mutation. Re-runs against
 * the same inputs produce deepEqual outputs. LOAD-01's satisfaction verdict is
 * therefore an INPUT (D-06-04): establishing it reads manifests, which this
 * function may not do, so the reconcile read pass computes it inside its own
 * locked closure and hands it in. A caller that asks only "what does the
 * config-versus-state diff say" omits it and no plugin is held down.
 *
 * O(N + M) in the union of declared + recorded entries for the direct-match
 * fast path (no per-entry regex compilation). A declared marketplace with no
 * name match against `recorded` falls through to `buildMarketplaceClaims`'s
 * source-based matching, which scans the recorded marketplaces per such
 * declaration (`recordedSourceCandidates`) -- O(D*R) in the worst case.
 */
export function planReconcile(
  merged: MergedConfig,
  state: ExtensionState,
  scope: Scope,
  verdict: ScopeSatisfactionVerdict = NO_HELD_DECLARERS,
): ReconcilePlan {
  const marketplaceDiff = diffMarketplaces(merged, state, scope);
  const pluginDiff = diffPlugins(merged, state, scope, marketplaceDiff, verdict);

  // Fast path: empty inputs -> empty plan (deterministic shape).
  const totalAdds = marketplaceDiff.add.length;
  const totalRemoves = marketplaceDiff.remove.length;
  const totalInstalls = pluginDiff.install.length;
  const totalUninstalls = pluginDiff.uninstall.length;
  const totalEnables = pluginDiff.enable.length;
  const totalDisables = pluginDiff.disable.length;
  const totalDependencyDisables = pluginDiff.dependencyDisable.length;
  const totalDependencyInstalls = pluginDiff.dependencyInstall.length;
  const totalMismatches = marketplaceDiff.mismatches.length + pluginDiff.dangling.length;

  if (
    totalAdds === 0 &&
    totalRemoves === 0 &&
    totalInstalls === 0 &&
    totalUninstalls === 0 &&
    totalEnables === 0 &&
    totalDisables === 0 &&
    totalDependencyDisables === 0 &&
    totalDependencyInstalls === 0 &&
    totalMismatches === 0
  ) {
    return emptyReconcilePlan(scope);
  }

  return {
    scope,
    marketplacesToAdd: marketplaceDiff.add,
    marketplacesToRemove: marketplaceDiff.remove,
    pluginsToInstall: pluginDiff.install,
    pluginsToUninstall: pluginDiff.uninstall,
    pluginsToEnable: pluginDiff.enable,
    pluginsToDisable: pluginDiff.disable,
    pluginsToDependencyDisable: pluginDiff.dependencyDisable,
    pluginsToDependencyInstall: pluginDiff.dependencyInstall,
    sourceMismatches: [...marketplaceDiff.mismatches, ...pluginDiff.dangling],
  };
}

/**
 * D-NBC-06 / CFG-03: whether `plan` would uninstall a plugin or remove a
 * marketplace while the scope's base config (`claude-plugins.json`) is absent.
 * Without that file the plan reads the local config alone, so every record the
 * local config does not declare would be removed. The read pass, `pending`, and
 * the `autoapply` base write stop the scope on this answer, as CFG-03 stops one
 * whose config is invalid. A plan that removes nothing runs as before.
 */
export function plansRemovalWithoutBaseConfig(
  base: ConfigLoadResult,
  plan: ReconcilePlan,
): boolean {
  return (
    base.status === "absent" &&
    (plan.pluginsToUninstall.length > 0 || plan.marketplacesToRemove.length > 0)
  );
}
