// orchestrators/plugin/uninstall.ts
//
// PU-1..8 + PU-7 propagation + AS-6 (post-commit cleanup leaks warning-severity).
//
// Composition (D-09):
//   withLockedStateTransaction(locations, async (tx) => {
//     PU-5 silent converge: if record absent, set alreadyGone=true and return (NO save)
//     LAYER-04 layer verdict (standalone only, WR-09): throw UninstallRefusedError
//       when only the layer the command does not target declares the plugin
//     LAYER-05: when both layers declare it, drop the target declaration and
//       return with a skipped row
//     D-06-06 declarer read: collect the OTHER records in this scope that
//       declare the target, and throw UninstallRefusedError only when some
//       record's declarations cannot be read (D-05-07) -- BEFORE the cascade,
//       so a refusal leaves nothing off disk; the read hands back the
//       declaration index, the walked records and the dependent keys
//     LAYER-08 (standalone only): when no layer declares the plugin, throw
//       UninstallRefusedError while a plugin of the target layer needs it,
//       and return with a skipped row while only plugins of the other layer do
//     outcome = await cascadeUnstagePlugin(plugin, marketplace, locations, installed)
//     if (!outcome.ok) throw outcome.cause  // PU-7 propagation; state record retained
//     delete state.marketplaces[mp].plugins[plugin]
//     D-05-01..03 / D-05-10 (`prune`): sweep the orphaned dependency records
//       out of the SAME snapshot -- pruneOrphans over the guard's index, then
//       the per-member removal body for each key, in that order; a member
//       failure is a warning row, never a throw, and the members never save;
//       then PRUNECFG-01 / D-BG-1310 deletes each removed member's
//       `enabled: false` declaration from both layers, failing closed on an
//       invalid layer or a failed write
//     await tx.save()  // WR-04: explicit save on mutating arms ONLY -- ONCE,
//                      // after the primary AND every pruned member
//   })
//   if (alreadyGone) return  -- PU-5 silent success
//   POST-state-commit: rm -rf pluginDataDir unless keepData; leaks SWALLOWED per
//   D-19-01 -- the underlying rm() still runs, only the user-visible
//   warning surface is gone. The same cleanup then runs once per removed
//   member with the same `keepData` (D-05-09).
//   D-PL9-22: the same cleanup then removes the node_modules that the package
//   step wrote into the removed record's plugin root, unless another record of
//   the scope still runs from that root.
//   PU-8 reload hint: set explicitly on the row (severity: "info",
//   needsReload: true, D-03/D-06) because uninstalled is a realized,
//   state-changing transition; notify() aggregates it into the cascade's
//   overall trailer.
//
// Each outcome arm emits one notify() call. The success arm's blocks are the
// named plugin's marketplace first and one block per other marketplace that
// lost a pruned member, in first-appearance order (PRUNE-04); with nothing
// pruned that is the one block the plain uninstall renders (D-05-12). Post-state
// cleanup failures (cache-refresh, data-dir rm) are swallowed: the underlying
// calls still run; there is no notification shape for "cleanup leak after a
// successful state mutation".
//
// Cycle break (D-v1.0-01-11): orchestrators/plugin/ may import named exports from
// orchestrators/marketplace/shared.ts ONLY (NOT from add.ts/remove.ts/etc).
//
// NFR-5 (no network): this file MUST NOT import platform/git or DEFAULT_GIT_OPS.
// BLOCK F in `eslint.config.js` gates this file, which is not in
// `NETWORK_SEAMS`: the D-06-06 declarer read composes an offline manifest read
// through `dependency-index.ts` (memoized manifest cache + warm clone cache
// only, D-05-06), and that leaf is gated beside it.
//
// API parameter shape note: `run` is required because every emission renders
// from the command run's one soft-dep snapshot (D-05). The uninstalled variant
// has no `dependencies` field by construction (D-15-02 / MSG-SD-3), so the
// renderer cannot emit `{requires pi-subagents}` / `{requires pi-mcp-adapter}`
// markers on (uninstalled) rows even though the run is uniformly threaded.

import { rm } from "node:fs/promises";
import path from "node:path";

import {
  declaredNeedersByLayer,
  findDependents,
  isHeldBy,
  joinDeclarationIndexes,
  pruneOrphans,
} from "../../domain/dependency-orphans.ts";
import { isDeclaredEnabled, loadConfig } from "../../persistence/config-io.ts";
import {
  deletePluginConfigEntries,
  deletePluginConfigEntry,
} from "../../persistence/config-write-back.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import {
  LayerConfigUnreadableError,
  StateLockHeldError,
  WorkflowPlacementRefusedError,
  errorMessage,
  isErrnoException,
} from "../../shared/errors.ts";
import { notifyMcpConfigNotices } from "../../shared/notification-dispatch.ts";
import { type ContentReason } from "../../shared/notification-types.ts";
import {
  type PluginFailedMessage,
  type PluginUninstalledMessage,
  type PluginUninstallSkippedMessage,
  type Reason,
} from "../../shared/notification-types.ts";
import { notifyWithContext } from "../../shared/notify-context.ts";
import { ownValue } from "../../shared/own-key.ts";
import {
  withExistingScopeLock,
  withLockedStateTransaction,
} from "../../transaction/with-state-guard.ts";
import {
  AgentsUnstageFailureError,
  cascadeUnstagePlugin,
  mcpConfigNoticesMember,
} from "../marketplace/shared.ts";

import { collectPluginClonesLocked } from "./clone-gc.ts";
import {
  buildOptionalHolderIndex,
  buildScopeDeclarationIndex,
  withoutDisabledHolders,
} from "./dependency-index.ts";
import { DEFAULT_PACKAGE_INSTALL_OPS, removeInstalledPackages } from "./package-install.ts";
import {
  absentTargetReasons,
  applyPartialCascadeFold,
  configOrEmpty,
  emitMarketplaceNotAdded,
  localOnlyMarketplaceRefusal,
  missIsNotInstalled,
  pluginLayerVerdict,
  resolveCrossScopePluginTarget,
  sweepWorkflowsStaging,
  undeclarableMarketplaceRefusal,
  writeAdoptingConfigEntries,
} from "./shared.ts";
import {
  composeDependencyRefusalCause,
  composeKeptInstalledRow,
  composeNeededElsewhereRow,
  composePrunedRow,
  composeRemovalBlocks,
  composeUninstalledRow,
  forgottenNote,
  UNINSTALL_CONTEXT,
} from "./uninstall.messaging.ts";

import type { HooksRouting } from "../../bridges/hooks/index.ts";
import type { DeclarationIndex, DeclaringLayers } from "../../domain/dependency-orphans.ts";
import type { ConfigLoadResult, ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { NotificationContext } from "../../platform/pi-api.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { UnstageOutcome } from "../marketplace/shared.ts";
import type {
  IndexedRecord,
  ScopeDeclarationIndexOptions,
  ScopeDeclarationIndexResult,
} from "./dependency-index.ts";

/**
 * RECON-03: controls how `uninstallPlugin` surfaces
 * notifications. Mirrors the `AddMarketplaceNotifications` precedent.
 *
 * - `"standalone"` (default when option is omitted): matches standalone behavior.
 * - `"orchestrated"`: suppresses every `ctx.ui.notify` call and returns the
 *   typed `UninstallPluginOutcome` for `applyReconcile` to aggregate
 *   (IL-2).
 */
export type UninstallPluginNotifications =
  { readonly mode: "standalone" } | { readonly mode: "orchestrated" };

/**
 * RECON-03: discriminated outcome returned by `uninstallPlugin` in
 * orchestrated mode. The success arm carries the optional `version` of the
 * removed record (when available) so apply can compose the per-plugin row.
 *
 * WR-06: the PU-5 silent converge (record already absent
 * -- another process completed first, or there was never an install) is its
 * own `"converged"` arm so orchestrated consumers can DROP it (PU-5 "literal
 * silence", PRD §5.2.2) instead of rendering an `(uninstalled)` row for work
 * this process did not perform. An absent `version` on the `uninstalled` arm
 * is NOT a reliable converge discriminator, hence the explicit variant.
 *
 * `reason` is typed as `Reason` (broader than `ContentReason`) so the
 * structural `"marketplace not added"` sentinel returned by the missing-marketplace arm
 * flows through the same field; mirrors `RemoveMarketplaceOutcome`.
 *
 * AFILE-04: `mcpConfigNotices` carries the cascade's MCP config notices for
 * the caller to show, set only when non-empty. A failed uninstall can carry
 * them too, because the cascade can rewrite the MCP file before a later step
 * fails.
 *
 * D-SI-02 / WISO-04: `workflowKept` says that the removal left a workflow file
 * in place, because another scope claims it too. Present only when true
 * (NREG-01).
 */
export type UninstallPluginOutcome =
  | {
      readonly status: "uninstalled";
      readonly name: string;
      readonly version?: string;
      readonly workflowKept?: true;
      readonly mcpConfigNotices?: readonly McpConfigNotice[];
    }
  | { readonly status: "converged"; readonly name: string }
  | {
      readonly status: "failed";
      readonly reason: Reason;
      readonly error: Error;
      readonly cause: string;
      readonly mcpConfigNotices?: readonly McpConfigNotice[];
    };

/**
 * PU-1..8 options bundle. `scope` + `cwd` together resolve a `ScopedLocations`
 * via `locationsFor`. `marketplace` + `plugin` identify the (mp, plugin) tuple
 * to remove.
 *
 * D-09 injection seam: `cascade` defaults to `cascadeUnstagePlugin`. Tests
 * inject a stub to force per-cascade outcomes (e.g., forced AgentsUnstageFailureError
 * for PU-7 coverage; forced all-empty dropped for PU-8 zero-dropped coverage).
 */
export interface UninstallPluginOptions {
  /** Destination to retry with its existing config if staging fails after removal. */
  readonly pendingReplacement?: string;
  readonly ctx: NotificationContext;
  /** The command run. D-05: every emission renders from its one soft-dep snapshot. */
  readonly run: NotificationRun;
  readonly scope?: Scope;
  /** Project-scope cwd (ignored for user scope; see locationsFor). */
  readonly cwd: string;
  readonly marketplace: string;
  readonly plugin: string;
  /** Preserves plugin data after uninstall; omission or false removes it. */
  readonly keepData?: boolean;
  /**
   * D-05-10: also removes every dependency-installed record in the scope that
   * no remaining installed plugin declares, after the named plugin. Omission
   * or false is "no prune". Honoured in standalone mode only: under
   * `notifications.mode === "orchestrated"` the option is ignored, because the
   * orchestrated outcome carries no member rows to report a sweep, and the
   * reconcile caller never sets it (D-05-08).
   */
  readonly prune?: boolean;
  /**
   * D-12-style injection seam for the per-plugin cascade primitive. Defaults
   * to `cascadeUnstagePlugin` from `../marketplace/shared.ts`. Tests inject a
   * stub for deterministic outcome control. Zero runtime cost in production:
   * a single `??` fallback.
   */
  readonly cascade?: typeof cascadeUnstagePlugin;
  /**
   * RECON-03: notification mode selector. Omitted
   * (undefined) === `{ mode: "standalone" }` -- matches standalone behavior.
   */
  readonly notifications?: UninstallPluginNotifications;
  /**
   * WB-01 / WB-02: when true, target the local config
   * (`claude-plugins.local.json`) instead of the base config
   * (`claude-plugins.json`). The base config is NEVER touched on the
   * --local path; loadConfig's `absent` arm yields an empty starting
   * shape that saveConfig writes back to the local path.
   */
  readonly local?: boolean;
}

/** Owns uninstall's cohesive cascade, config, state, and post-commit schedule. */
export interface UninstallTransaction {
  readonly cascadeUnstagePlugin: typeof cascadeUnstagePlugin;
  readonly commitPluginRemoval: typeof commitPluginRemoval;
  /** Loads one layer's config; called for the target layer and the other layer. */
  readonly loadLayerConfig: typeof loadConfig;
  readonly runPostCommitCleanup: typeof runPostUninstallCleanup;
  readonly deleteLayerDeclaration: typeof deletePluginFromLayer;
  readonly withLockedStateTransaction: typeof withLockedStateTransaction;
}

/** Lifecycle route effects used by uninstall after durable state commits. */
export type UninstallHooksRouting = Pick<
  HooksRouting,
  "rebuildRoutingTables" | "removePluginConfigFromCache"
>;

/**
 * D-05-07: the uninstall was REFUSED inside the locked transaction before
 * anything left disk, because some other record's declarations could not be
 * established. The reason is `unreadable`: the D-47-B "we could not read
 * on-disk state" member, because the row's subject is the target and the
 * declarer's own read-failure token would make a false claim about the
 * target's manifest; the cause line names the declarer.
 *
 * D-06-06 limits this class to that ONE outcome. A target other installed
 * plugins still declare is removed, and the dependents are named on the
 * success row.
 *
 * `message` IS the rendered cause line, so it carries only `name@marketplace`
 * keys, field paths or already-redacted text -- never an absolute path -- and
 * no `{ cause }` is chained behind it. Exported because the reconcile path
 * narrows on it with `instanceof` to decide which failed rows carry a cause
 * (D-05-16).
 */
export class UninstallRefusedError extends Error {
  readonly reason: ContentReason;
  constructor(reason: ContentReason, message: string) {
    super(message);
    this.name = "UninstallRefusedError";
    this.reason = reason;
  }
}

/** The guard's successful walk: the declaration index and the records it indexed. */
type DeclarationSnapshot = Extract<ScopeDeclarationIndexResult, { readonly ok: true }>;

/** The declaration walk, plus the records that declare the plugin being removed. */
interface DeclarerReading {
  readonly snapshot: DeclarationSnapshot;
  /**
   * UNI-01 / D-23-07: the snapshot's index without its disabled holders, the
   * index the dependents report and the LAYER-08 needer walk read. The orphan
   * sweep keeps reading `snapshot.index`, where a disabled plugin still holds
   * its declarations (D-05-04).
   */
  readonly enabledIndex: DeclarationIndex;
  /** Sorted `name@marketplace` keys of the enabled declarers, empty when none. */
  readonly dependents: readonly string[];
  /**
   * D-CPL5-07: the index the orphan sweep reads, where an optional listing
   * holds a plugin too. Without `--prune` no sweep runs, and it is the
   * snapshot's own.
   */
  readonly sweepIndex: DeclarationIndex;
}

/**
 * D-06-06 / D-05-07: read who declares `key` in this scope, and refuse only
 * when that question cannot be answered. Runs INSIDE the locked transaction
 * over `tx.state`, so the declarer set and the removal decision share one
 * snapshot under one cross-process lock (T-05-03). Returns the walk on the way
 * through, because the orphan sweep that follows the removal consumes both its
 * index and its candidate records.
 *
 * A non-empty dependent set does not block the removal (D-06-06): it is reported on the success row, and each dependent is disabled
 * with a remedy at the next load by the load-time check. Who counts as a
 * dependent: only an enabled record (UNI-01 / D-23-07, Claude Code's reverse
 * dependents), only this scope is consulted (D-05-05), and every declaration
 * is read offline (D-05-06). The returned snapshot keeps every holder for the
 * orphan sweep (D-05-04).
 */
async function readDeclarers(args: {
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly key: string;
  readonly prune: boolean | undefined;
}): Promise<DeclarerReading> {
  const options = { state: args.state, locations: args.locations, exclude: args.key };
  const result = await buildScopeDeclarationIndex(options);
  // D-05-07 fail-closed, independent of the dependents report (D-06-06): an
  // unreadable record is never read as "declares nothing". Without this throw
  // a damaged manifest would turn into a silent removal of something another plugin needs, which
  // is the one outcome this read must never produce.
  if (!result.ok) {
    throw new UninstallRefusedError("unreadable", result.cause.message);
  }

  const enabledIndex = withoutDisabledHolders(result.index, result.candidates);
  return {
    snapshot: result,
    enabledIndex,
    dependents: findDependents(args.key, enabledIndex),
    sweepIndex: args.prune === true ? await readSweepIndex(options, result.index) : result.index,
  };
}

/**
 * D-CPL5-07: what the orphan sweep of `--prune` reads, the required
 * declarations with the optional listings. A copy that cannot be read refuses
 * the uninstall, as an unreadable declarer does (D-05-07).
 */
async function readSweepIndex(
  options: ScopeDeclarationIndexOptions,
  required: DeclarationIndex,
): Promise<DeclarationIndex> {
  const optional = await buildOptionalHolderIndex(options);
  if (!optional.ok) {
    throw new UninstallRefusedError("unreadable", optional.cause.message);
  }

  return joinDeclarationIndexes(required, optional.index);
}

/** The layer configs a named uninstall reads: its target and, standalone, the other one. */
interface UninstallLayerPaths {
  readonly target: string;
  /** Undefined under orchestration, which applies no layer rule (WR-09). */
  readonly other: string | undefined;
}

/**
 * WB-01: the target layer is chosen by the flag alone, once, before the lock,
 * so the command never falls back to the base config when the local config
 * is absent.
 */
function uninstallLayerPaths(
  locations: Pick<ScopedLocations, "baseConfigJsonPath" | "localConfigJsonPath">,
  local: boolean,
  orchestrated: boolean,
): UninstallLayerPaths {
  const [target, other] = local
    ? [locations.localConfigJsonPath, locations.baseConfigJsonPath]
    : [locations.baseConfigJsonPath, locations.localConfigJsonPath];
  return { target, other: orchestrated ? undefined : other };
}

/** Both layer parses, or the basename of the first file that cannot be read. */
type UninstallLayers =
  | { readonly kind: "invalid"; readonly basename: string }
  | { readonly kind: "readable"; readonly target: ScopeConfig; readonly other?: ScopeConfig };

/**
 * CFG-03 / T-56-03-04: read the target layer and, for a standalone uninstall,
 * the other one, inside the lock. An invalid file stops the uninstall before
 * any change, named by its basename only. An invalid other layer is never read
 * as declaring nothing: it may declare the plugin.
 */
async function readUninstallLayers(
  loadConfigFile: UninstallTransaction["loadLayerConfig"],
  paths: UninstallLayerPaths,
): Promise<UninstallLayers> {
  const target = await loadConfigFile(paths.target);
  if (target.status === "invalid") {
    return { kind: "invalid", basename: path.basename(paths.target) };
  }

  if (paths.other === undefined) {
    return { kind: "readable", target: configOrEmpty(target) };
  }

  const other = await loadConfigFile(paths.other);
  if (other.status === "invalid") {
    return { kind: "invalid", basename: path.basename(paths.other) };
  }

  return { kind: "readable", target: configOrEmpty(target), other: configOrEmpty(other) };
}

/**
 * LAYER-04 / D-MF-03: a named uninstall acts on its target layer, so it is
 * refused when only the other layer declares the plugin. The refusal leaves
 * the closure before the declarer read, the cascade, any config write, and the
 * save. A reconcile-driven uninstall read no other layer and is never refused
 * (WR-09).
 *
 * LAYER-05: when both layers declare the plugin, the answer is the other
 * layer, whose declaration keeps the plugin installed.
 */
function checkOtherLayerDeclaration(
  layers: Extract<UninstallLayers, { kind: "readable" }>,
  args: { readonly local: boolean; readonly marketplace: string; readonly plugin: string },
): "base" | "local" | undefined {
  if (layers.other === undefined) {
    return undefined;
  }

  const verdict = pluginLayerVerdict({
    target: layers.target,
    other: layers.other,
    targetIsLocal: args.local,
    marketplace: args.marketplace,
    plugin: args.plugin,
  });
  if (verdict.kind === "other-only") {
    throw new UninstallRefusedError(verdict.reason, verdict.refusal.message);
  }

  if (verdict.kind !== "both") {
    return undefined;
  }

  return args.local ? "base" : "local";
}

/**
 * LAYER-05: a standalone uninstall deletes the plugin key from its target
 * layer only. WR-09: a reconcile-driven uninstall, which reads no other layer,
 * writes no layer, because reconcile derives the desired state from the
 * layers.
 */
async function deleteTargetDeclaration(
  transaction: UninstallTransaction,
  layerPaths: UninstallLayerPaths,
  locations: Pick<ScopedLocations, "scopeRoot">,
  target: { readonly plugin: string; readonly marketplace: string },
): Promise<void> {
  if (layerPaths.other === undefined) {
    return;
  }

  await transaction.deleteLayerDeclaration(
    layerPaths.target,
    locations.scopeRoot,
    target.plugin,
    target.marketplace,
  );
}

/** What the two steps behind a removal read of the plugin that was removed. */
interface RemovedDeclarationArgs {
  readonly layers: Extract<UninstallLayers, { kind: "readable" }>;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly targetIsLocal: boolean;
  readonly marketplace: string;
  readonly plugin: string;
  /** The enabled plugins of the scope that require it (D-06-06). */
  readonly dependents: readonly string[];
}

/**
 * D-CPL5-07: what the target layer keeps of the plugin that was removed. When
 * an installed plugin of the scope lists it as optional, one that is off
 * included, the layer keeps its key with `enabled: false`, so no later install,
 * update, or enable brings it back. Every other plugin loses its key
 * (LAYER-05), and a reconcile-driven uninstall, which read no other layer,
 * writes nothing (WR-09).
 *
 * A plugin that an enabled one requires loses its key too: `apply` installs a
 * required dependency again (MISS-01), and a `false` would make the `apply`
 * after it turn both off.
 *
 * Answers the plugins that can still bring it back: the ones that list it,
 * when the layer cannot declare its marketplace.
 */
async function settleTargetDeclaration(
  transaction: UninstallTransaction,
  layerPaths: UninstallLayerPaths,
  args: RemovedDeclarationArgs,
): Promise<readonly string[]> {
  const { marketplace, plugin, state, locations } = args;
  const { other } = args.layers;
  const listers =
    other === undefined || args.dependents.length > 0
      ? []
      : await optionalListers(state, locations, `${plugin}@${marketplace}`);
  if (
    other !== undefined &&
    listers.length > 0 &&
    (await writeRemovedDeclaration({ ...args, other }))
  ) {
    return [];
  }

  await deleteTargetDeclaration(transaction, layerPaths, locations, { plugin, marketplace });
  return listers;
}

/**
 * D-CPL5-07: keep the key of the removed plugin with `enabled: false`. The
 * write also declares the marketplace when the layer lacks it, because a key
 * with no marketplace is a broken reference. Answers whether the layer could
 * declare it (FIX-03, LAYER-06).
 */
async function writeRemovedDeclaration(
  args: RemovedDeclarationArgs & { readonly other: ScopeConfig },
): Promise<boolean> {
  const { layers, other, state, locations, targetIsLocal, marketplace, plugin } = args;
  const selection = { targetIsLocal, current: layers.target, other };
  if (
    localOnlyMarketplaceRefusal(selection, marketplace) !== undefined ||
    undeclarableMarketplaceRefusal(selection, state, marketplace) !== undefined
  ) {
    return false;
  }

  await writeAdoptingConfigEntries({
    ...selection,
    state,
    marketplace,
    plugin,
    locations,
    pluginPatch: { enabled: false },
  });
  return true;
}

/**
 * D-CPL5-07: the installed plugins of the scope that list `key` as optional. A
 * copy that cannot be read lists nothing here: the uninstall was carried out,
 * and only the memory of it is at stake.
 */
async function optionalListers(
  state: ExtensionState,
  locations: ScopedLocations,
  key: string,
): Promise<readonly string[]> {
  const optional = await buildOptionalHolderIndex({ state, locations, exclude: key });
  if (optional.ok) {
    return findDependents(key, optional.index);
  }

  hookDebugLog(`the optional listings of the scope cannot be read: ${optional.cause.message}`);
  return [];
}

/** Which layers declare a key, from the target layer's side. */
function declaringLayers(inTarget: boolean, inOther: boolean): DeclaringLayers {
  if (inTarget) {
    return inOther ? "both" : "target";
  }

  return inOther ? "other" : "none";
}

/**
 * LAYER-08 / D-MF-03: a plugin no layer declares is a dependency, and a named
 * uninstall of it is decided by the declared plugins that still need it,
 * walked through undeclared holders. A needer the target layer declares
 * refuses the uninstall. Only needers the other layer declares give the
 * skipped row, because the uninstall would break plugins this command does
 * not manage. With no needer, the uninstall goes ahead.
 *
 * The refusal is the divergence D-MF-03 records: Claude Code uninstalls a
 * needed plugin and reports its dependents. The walk reads the snapshot of the
 * D-06-06 declarer read, under the same lock, and runs before the cascade and
 * the save, so both arms change nothing. A reconcile-driven uninstall read no
 * other layer and applies no layer rule (WR-09).
 */
function checkDependencyNeeders(
  layers: Extract<UninstallLayers, { kind: "readable" }>,
  index: DeclarationIndex,
  args: {
    readonly local: boolean;
    readonly marketplace: string;
    readonly plugin: string;
    readonly version: string;
  },
): PluginUninstallSkippedMessage | undefined {
  const { target, other } = layers;
  if (other === undefined) {
    return undefined;
  }

  const layerOf = (key: string): DeclaringLayers =>
    declaringLayers(
      ownValue(target.plugins, key) !== undefined,
      ownValue(other.plugins, key) !== undefined,
    );
  const key = `${args.plugin}@${args.marketplace}`;
  if (layerOf(key) !== "none") {
    return undefined;
  }

  const needers = declaredNeedersByLayer(key, index, layerOf);
  if (needers.target.length > 0) {
    throw new UninstallRefusedError(
      "dependents remain",
      composeDependencyRefusalCause({ ...args, needers: needers.target }),
    );
  }

  if (needers.other.length === 0) {
    return undefined;
  }

  return composeNeededElsewhereRow({
    ...args,
    needers: needers.other,
    otherLayer: args.local ? "base" : "local",
  });
}

/** What the locked read decided: a row that ends the uninstall, or the walk to remove with. */
type RemovalDecision =
  | { readonly kind: "skipped"; readonly row: PluginUninstallSkippedMessage }
  | { readonly kind: "remove"; readonly reading: DeclarerReading };

/**
 * The layer rules and the declarer read, in order, inside the lock: the
 * LAYER-04 refusal, the LAYER-05 drop of the target declaration while the
 * other layer keeps the plugin, the D-06-06 / D-05-07 declarer read, and the
 * LAYER-08 dependency rule over that read's snapshot. A skipped decision
 * leaves before the cascade, `--prune`, and the save.
 */
async function decideRemoval(args: {
  readonly transaction: UninstallTransaction;
  readonly layers: Extract<UninstallLayers, { kind: "readable" }>;
  readonly layerPaths: UninstallLayerPaths;
  readonly state: ExtensionState;
  readonly locations: ScopedLocations;
  readonly local: boolean;
  readonly marketplace: string;
  readonly plugin: string;
  readonly version: string;
  readonly prune: boolean | undefined;
}): Promise<RemovalDecision> {
  const { transaction, layers, layerPaths, locations, local, marketplace, plugin } = args;
  const otherLayer = checkOtherLayerDeclaration(layers, { local, marketplace, plugin });
  if (otherLayer !== undefined) {
    await deleteTargetDeclaration(transaction, layerPaths, locations, { plugin, marketplace });
    return {
      kind: "skipped",
      row: composeKeptInstalledRow({ plugin, version: args.version, otherLayer }),
    };
  }

  // D-06-06 / D-05-07: the declarer read runs AFTER the two converge arms (a
  // target that is not installed is `{not installed}`, never a refusal --
  // D-05-03) and BEFORE the cascade, so the declarer set and the removal
  // decision share one snapshot, and an unreadable declarer throws out of the
  // closure with nothing removed and NO save. The walk it hands back is the
  // sweep's input (same snapshot, same lock).
  const reading = await readDeclarers({
    state: args.state,
    locations,
    key: `${plugin}@${marketplace}`,
    prune: args.prune,
  });
  const row = checkDependencyNeeders(layers, reading.enabledIndex, {
    local,
    marketplace,
    plugin,
    version: args.version,
  });
  return row === undefined ? { kind: "remove", reading } : { kind: "skipped", row };
}

/**
 * The one concrete binding of uninstall's semantic transaction contract.
 * `orchestrators/plugin/operations.ts` is its single consumer: three of the six
 * members are steps of the uninstall algorithm itself and stay private to this
 * module, so the bound object -- not its parts -- is what the composition owner
 * imports (D-03).
 */
export const REAL_UNINSTALL_TRANSACTION: UninstallTransaction = {
  cascadeUnstagePlugin,
  commitPluginRemoval,
  loadLayerConfig: loadConfig,
  runPostCommitCleanup: runPostUninstallCleanup,
  deleteLayerDeclaration: deletePluginFromLayer,
  withLockedStateTransaction,
};

/**
 * Narrow an Error thrown out of the locked transaction -- a D-05-07
 * unreadable-declarer refusal, a lock already held, or a
 * `cascadeUnstagePlugin` failure (PU-7 propagation path) -- to a closed-set
 * Reason for `PluginFailedMessage.reasons`. Mirrors the typed-cause dispatch
 * in `orchestrators/marketplace/remove.ts`: the refusal carries its own token
 * and is classified FIRST (before the errno fallthrough could read it as
 * `unreadable`, which would lose the distinction between a declarer that
 * could not be read and a cascade that could not remove), then instanceof
 * `StateLockHeldError`, then instanceof `AgentsUnstageFailureError`, then
 * `NodeJS.ErrnoException.code`, permissive fallback last. Closed-set Reasons
 * live in `shared/notification-types.ts::REASONS`.
 */
function narrowCascadeFailure(cause: Error): ContentReason {
  if (cause instanceof UninstallRefusedError) {
    return cause.reason;
  }

  if (cause instanceof StateLockHeldError) {
    return "lock held";
  }

  if (cause instanceof AgentsUnstageFailureError) {
    // ATTR-09 / D-47-B: foreign content owned by another process is a
    // content/ownership mismatch, not a manifest absence, so the truthful
    // member is `"source mismatch"` and not `"not in manifest"` (no new
    // REASONS member -- the closed set already covers it).
    return "source mismatch";
  }

  if (isErrnoException(cause)) {
    switch (cause.code) {
      case "EACCES":
      case "EPERM":
        return "permission denied";
      case "ENOENT":
        return "source missing";
      default:
        break;
    }
  }

  // ATTR-09 / D-47-B: the unclassified cascade-failure default is genuinely
  // "we could not read/remove on-disk state", not a manifest claim, so the
  // truthful member is `"unreadable"` and not `"not in manifest"`.
  return "unreadable";
}

/**
 * RECON-03: route a transaction-failure cause -- a cascade failure, a held
 * lock, or a D-05-07 refusal -- to either the typed orchestrated outcome or
 * the standalone notify() row. The refusal renders through this one channel
 * on purpose: the version, the cause line (the error's message), error
 * severity and the absent reload hint are already what a refused row needs.
 * Extracted from `uninstallPlugin` to keep cognitive complexity inside the
 * SonarJS lint budget.
 *
 * AFILE-04: notices from an MCP rewrite that ran before the failure follow
 * the row in standalone mode and ride the outcome in orchestrated mode.
 */
function emitCascadeFailure(args: {
  ctx: NotificationContext;
  run: NotificationRun;
  marketplace: string;
  scope: Scope;
  plugin: string;
  cause: Error;
  removedVersion: string | undefined;
  staleWorkflowCommand: boolean;
  mcpConfigNotices: readonly McpConfigNotice[];
  orchestrated: boolean;
}): UninstallPluginOutcome {
  const {
    ctx,
    run,
    marketplace,
    scope,
    plugin,
    cause,
    removedVersion,
    staleWorkflowCommand,
    mcpConfigNotices,
    orchestrated,
  } = args;
  const outcome: UninstallPluginOutcome = {
    status: "failed",
    reason: narrowCascadeFailure(cause),
    error: cause,
    cause: errorMessage(cause),
    ...mcpConfigNoticesMember(mcpConfigNotices),
  };

  if (!orchestrated) {
    const failedRow: PluginFailedMessage = {
      status: "failed",
      name: plugin,
      // WLIF-06: a partial cascade that took envelopes off disk and then failed
      // leaves those commands registered over nothing, so the token joins the
      // failure reason at the tail rather than replacing it -- a row naming only
      // the failure would report that nothing changed. Same gate as the clean
      // arm and same tail position as every other stamping verb. Severity stays
      // `error`: the uninstall was NOT carried out, which outranks the warning
      // band the token carries alone.
      reasons: [
        narrowCascadeFailure(cause),
        ...(staleWorkflowCommand ? (["stale workflow command"] as const) : []),
      ],
      ...(removedVersion !== undefined && { version: removedVersion }),
      cause,
      // D-03/D-06: a failed uninstall -> error, no reload (nothing changed).
      severity: "error",
      needsReload: false,
    };
    notifyWithContext(
      ctx,
      run,
      UNINSTALL_CONTEXT,
      [
        {
          name: marketplace,
          scope,
          plugins: [failedRow],
        },
      ],
      undefined,
      "single",
    );
    notifyMcpConfigNotices(ctx, run, mcpConfigNotices);
  }

  return outcome;
}

/**
 * WB-01 / CFG-03 / T-56-03-04: route the invalid-config abort to either the
 * typed orchestrated outcome or the standalone notify() row. The
 * basename-only cause prevents an absolute-path information leak.
 */
function emitConfigInvalid(args: {
  ctx: NotificationContext;
  run: NotificationRun;
  marketplace: string;
  scope: Scope;
  plugin: string;
  configBasename: string;
  orchestrated: boolean;
}): UninstallPluginOutcome {
  const { ctx, run, marketplace, scope, plugin, configBasename, orchestrated } = args;
  const cause = `Config file "${configBasename}" failed schema validation.`;
  const invalidErr = new Error(cause);
  const outcome: UninstallPluginOutcome = {
    status: "failed",
    reason: "invalid manifest",
    error: invalidErr,
    cause,
  };

  if (!orchestrated) {
    notifyWithContext(
      ctx,
      run,
      UNINSTALL_CONTEXT,
      [
        {
          name: marketplace,
          scope,
          plugins: [
            {
              status: "failed",
              name: plugin,
              reasons: ["invalid manifest"] as const,
              cause: invalidErr,
              // D-03/D-06: invalid-config abort -> error, no reload.
              severity: "error" as const,
              needsReload: false,
            },
          ],
        },
      ],
      undefined,
      "single",
    );
  }

  return outcome;
}

/**
 * Delete the `plugin@marketplace` key from ONE physical config layer. Loads
 * the file fresh so the sweep sees that layer's on-disk truth.
 *
 * WR-02: proceed only when the layer is `valid` AND actually declares the key.
 * An absent/invalid layer, or a valid layer that does not declare the key, is
 * left untouched (never rewritten) -- writing anyway would rewrite the file, or
 * CREATE it with empty maps when absent, for a semantic no-op (RECON-05
 * byte/mtime stability). A standalone uninstall reads both layers for CFG-03
 * inside the guard closure, so an invalid layer here is one that changed since.
 */
async function deletePluginFromLayer(
  configPath: string,
  scopeRoot: string,
  plugin: string,
  marketplace: string,
): Promise<void> {
  const cfg = await loadConfig(configPath);
  if (
    cfg.status !== "valid" ||
    ownValue(cfg.config.plugins, `${plugin}@${marketplace}`) === undefined
  ) {
    return;
  }

  await deletePluginConfigEntry(cfg.config, configPath, scopeRoot, plugin, marketplace);
}

/**
 * TR-03 failure split for a cascade that did not fully unstage.
 *
 *   - AG-5 (`AgentsUnstageFailureError`): foreign content owned by another
 *     process. RETHROWN so the save aborts and the row stays intact for
 *     manual recovery or retry (preserves PU-3 + PU-7).
 *   - D-SI-02 (`WorkflowPlacementRefusedError`): the cascade refused before its
 *     first removal. RETHROWN too, so nothing is saved.
 *   - Any other partial failure: the cascade dropped some artifacts before
 *     throwing, so `resources.*` is filtered by `dropped.*` IN PLACE and the
 *     shrunken row persists. The caller surfaces the returned cause AFTER the
 *     save commits, so state.json never claims artifacts already gone from
 *     disk (NFR-3 fail-clean).
 */
function foldPartialCascadeFailure(
  plugin: string,
  installed: Parameters<typeof applyPartialCascadeFold>[0],
  localOutcome: UnstageOutcome,
): Error {
  const cause = cascadeFailureCause(plugin, localOutcome);
  if (
    cause instanceof AgentsUnstageFailureError ||
    cause instanceof WorkflowPlacementRefusedError
  ) {
    throw cause;
  }

  applyPartialCascadeFold(installed, localOutcome.dropped);
  return cause;
}

/**
 * The cause of a cascade that did not fully unstage. `localOutcome.cause` is
 * non-undefined when ok=false (D-03 contract); the fallback keeps the type
 * honest rather than asserting.
 */
function cascadeFailureCause(plugin: string, localOutcome: UnstageOutcome): Error {
  return localOutcome.cause ?? new Error(`Cascade unstage failed for plugin "${plugin}".`);
}

/**
 * D-05-10 / D-05-13: one dependency record the sweep visited, and what became
 * of it. `removed` records leave the snapshot and get the usual post-commit
 * cleanup; a failed member keeps its (possibly shrunken)
 * record and renders a warning row. `hooksDropped` is the routing-cache fact:
 * a hooks config left disk, so the cache must forget it after the save.
 * `mcpConfigNotices` holds the member cascade's MCP config notices (AFILE-04),
 * on a removed and on a failed member alike.
 */
export interface PrunedMember {
  readonly marketplace: string;
  readonly plugin: string;
  readonly row: PluginUninstalledMessage | PluginFailedMessage;
  readonly removed: boolean;
  readonly hooksDropped: boolean;
  readonly mcpConfigNotices: readonly McpConfigNotice[];
  /** D-PL9-22: the member record's `resolvedSource`, its plugin root. */
  readonly pluginRoot: string;
}

/**
 * NFR-3: one config layer the `--prune` sweep rewrote and the exact bytes it
 * wrote there. A prune rollback restores the layer only while it still holds
 * these bytes.
 */
export interface ConfigLayerWrite {
  readonly path: string;
  readonly bytes: Buffer;
}

/**
 * D-05-13: the warning row for a pruned member whose cascade did not fully
 * unstage. It uses `warning` because other members may have been removed while
 * this one plugin fell short. The member's record remains installed, so its
 * failed row requests no reload and the record still holds its dependencies
 * for the rest of this sweep.
 */
function buildMemberFailedRow(member: IndexedRecord, cause: Error): PluginFailedMessage {
  return {
    status: "failed",
    name: member.plugin,
    version: member.record.version,
    reasons: [narrowCascadeFailure(cause)],
    cause,
    severity: "warning",
    needsReload: false,
  };
}

/**
 * D-05-10: the guard-free removal of ONE orphaned dependency record, run inside
 * the caller's locked transaction before its single save.
 *
 * The body is TOTAL. A throw here would abort the save after the named
 * plugin's artifacts are already off disk and leave its record a ghost (NFR-3),
 * so every failure becomes the member's warning row instead (D-05-13):
 * - AG-5 (`AgentsUnstageFailureError`): the record is left untouched, as the
 *   primary's TR-03 arm leaves it, for manual recovery or retry.
 * - Any other partial failure: the dropped artifacts are folded out of the
 *   record in place, so the saved row never claims artifacts gone from disk.
 * It never saves the transaction -- the one save runs after the sweep -- and
 * writes no config file: `sweepOrphans` then deletes each removed member's
 * `enabled: false` declaration from both layers, once for the whole sweep.
 */
async function removeDependencyMember(args: {
  readonly member: IndexedRecord;
  readonly cwd: string;
  readonly locations: ScopedLocations;
  readonly keepData: boolean;
  readonly cascade: typeof cascadeUnstagePlugin;
  readonly transaction: UninstallTransaction;
}): Promise<PrunedMember> {
  const { member } = args;
  const marketplace = member.marketplace.name;
  const outcome = await args.cascade(
    member.plugin,
    marketplace,
    args.locations,
    member.record,
    args.cwd,
  );
  if (outcome.ok) {
    args.transaction.commitPluginRemoval(member.marketplace, { plugin: member.plugin });
    return {
      marketplace,
      plugin: member.plugin,
      row: composePrunedRow({
        plugin: member.plugin,
        version: member.record.version,
        keepData: args.keepData,
        workflowKept: outcome.keptWorkflows !== undefined,
      }),
      removed: true,
      hooksDropped: true,
      mcpConfigNotices: outcome.mcpConfigNotices ?? [],
      pluginRoot: member.record.resolvedSource,
    };
  }

  const cause = cascadeFailureCause(member.plugin, outcome);
  if (!(cause instanceof AgentsUnstageFailureError)) {
    applyPartialCascadeFold(member.record, outcome.dropped);
  }

  return {
    marketplace,
    plugin: member.plugin,
    row: buildMemberFailedRow(member, cause),
    removed: false,
    hooksDropped: outcome.dropped.hooks.length > 0,
    mcpConfigNotices: outcome.mcpConfigNotices ?? [],
    pluginRoot: member.record.resolvedSource,
  };
}

/**
 * D-05-01 / D-05-02: the whole-scope orphan sweep. It decides the removal
 * order with `pruneOrphans` over the locked snapshot and runs the member body
 * once per key in that order (dependents before dependencies). Named uninstall
 * passes its removed primary key in `initiallyGone`; its declaration index
 * already excludes that primary. Standalone prune passes an empty set and
 * indexes all installed records in the selected scope.
 *
 * PRUNE-03 / D-05-13: `pruneOrphans` marks each batch gone on the assumption
 * that every member in it goes, but a failed member keeps its record and is
 * still an installed declarer. So `gone` carries only the keys that actually
 * left the snapshot, and each key is re-checked against it just before its
 * removal: every holder of a key precedes it in the order, so the check is
 * exact when it runs, and a key only a failed member holds is kept -- the
 * sweep removes only what nothing remaining declares (D-05-01).
 *
 * PRUNECFG-01: before the member loop it refuses on an invalid config file of
 * the scope, and after the loop it deletes the removed members'
 * `enabled: false` declarations from those files. Both steps can throw, which
 * aborts the caller's save. `recordConfigWrite` receives each layer write the
 * moment it lands, so a rollback knows every write a stopped pass made.
 */
export async function sweepOrphans(args: {
  readonly snapshot: DeclarationSnapshot;
  readonly initiallyGone: ReadonlySet<string>;
  readonly cwd: string;
  readonly locations: ScopedLocations;
  readonly keepData: boolean;
  readonly cascade: typeof cascadeUnstagePlugin;
  readonly transaction: UninstallTransaction;
  readonly recordConfigWrite: (write: ConfigLayerWrite) => void;
}): Promise<PrunedMember[]> {
  const { snapshot, initiallyGone, recordConfigWrite, ...removal } = args;
  const gone = new Set(initiallyGone);
  const order = pruneOrphans(snapshot.candidates, snapshot.index, gone);
  // Every key `pruneOrphans` returns is a candidate's key, so the filter
  // yields exactly one record per key and no lookup can miss.
  const members = order.flatMap((key) =>
    snapshot.candidates.filter((candidate) => candidate.key === key),
  );
  // PRUNECFG-01: an invalid config file refuses the sweep before any member
  // leaves disk, so the refusal needs no rollback.
  if (members.length > 0) {
    await readPruneLayers(removal.locations);
  }

  const pruned: PrunedMember[] = [];
  for (const member of members) {
    if (isHeldBy(snapshot.index, gone, member.key)) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- a later member's held check reads `gone`
    const result = await removeDependencyMember({ member, ...removal });
    if (result.removed) {
      gone.add(member.key);
    }

    pruned.push(result);
  }

  await dropPrunedDisabledDeclarations({
    locations: removal.locations,
    members: pruned,
    recordConfigWrite,
  });
  return pruned;
}

/**
 * PRUNECFG-01: both config files of the scope, read fresh. An invalid file
 * throws `LayerConfigUnreadableError`, named by its basename only, because the
 * sweep cannot tell which of its declarations it would have to delete: the
 * command fails closed instead of leaving them.
 */
async function readPruneLayers(
  locations: ScopedLocations,
): Promise<readonly { readonly layerPath: string; readonly loaded: ConfigLoadResult }[]> {
  const layerPaths = [locations.baseConfigJsonPath, locations.localConfigJsonPath];
  const layers = await Promise.all(
    layerPaths.map(async (layerPath) => ({ layerPath, loaded: await loadConfig(layerPath) })),
  );
  const invalid = layers.find((layer) => layer.loaded.status === "invalid");
  if (invalid !== undefined) {
    throw new LayerConfigUnreadableError(path.basename(invalid.layerPath));
  }

  return layers;
}

/**
 * PRUNECFG-01 / D-BG-1310: delete the `enabled: false` declaration of each
 * member the sweep removed from both config files of the scope, with one write
 * per file. Claude Code deletes a pruned plugin's `enabledPlugins`
 * entry from the settings of the prune scope, and here a scope keeps its
 * declarations in two layer files (SC-1).
 *
 * - An enabled declaration stays: it is the user's request to install
 *   (D-04-02).
 * - A member that failed to unstage keeps its record and its declaration
 *   (D-05-13).
 * - A layer with nothing to delete is not rewritten, and an absent layer is
 *   not created (WR-02).
 * - Both layers are read again before either is written, so an edit made
 *   during the sweep is kept, and a layer that turned invalid since the check
 *   before the member loop throws with no config change. A failed write and a
 *   containment refusal (NFR-10) throw as they are.
 */
async function dropPrunedDisabledDeclarations(args: {
  readonly locations: ScopedLocations;
  readonly members: readonly PrunedMember[];
  readonly recordConfigWrite: (write: ConfigLayerWrite) => void;
}): Promise<void> {
  const keys = args.members
    .filter((member) => member.removed)
    .map((member) => `${member.plugin}@${member.marketplace}`);
  if (keys.length === 0) {
    return;
  }

  for (const { layerPath, loaded } of await readPruneLayers(args.locations)) {
    if (loaded.status !== "valid") {
      continue;
    }

    const disabled = keys.filter((key) => {
      const entry = ownValue(loaded.config.plugins, key);
      return entry !== undefined && !isDeclaredEnabled(entry);
    });
    if (disabled.length === 0) {
      continue;
    }

    // eslint-disable-next-line no-await-in-loop -- one read-modify-write per layer file
    const bytes = await deletePluginConfigEntries(
      loaded.config,
      layerPath,
      args.locations.scopeRoot,
      disabled,
    );
    args.recordConfigWrite({ path: layerPath, bytes });
  }
}

/**
 * NFR-3: the named uninstall keeps no record of the sweep's config writes. A
 * refused save of `uninstall --prune` leaves the deleted declarations deleted,
 * as it leaves the named plugin's own deleted declaration, and the same
 * command run again converges. Only `prune` has a rollback.
 */
function discardConfigWrite(_write: ConfigLayerWrite): void {
  return undefined;
}

/**
 * D-06-06: the declarers that are still installed once the sweep has run. The
 * declarer set is read from the snapshot BEFORE the removal, and `--prune`
 * then removes members out of that same snapshot, so a record that both
 * declares the target and is itself swept would otherwise be named on the row
 * as needing something while it was going in the very same command. A member
 * that FAILED to remove keeps its record and stays a declarer, which is why
 * the filter reads `removed` rather than membership in the sweep.
 */
function survivingDependents(
  dependents: readonly string[],
  members: readonly PrunedMember[],
): readonly string[] {
  const gone = new Set(
    members
      .filter((member) => member.removed)
      .map((member) => `${member.plugin}@${member.marketplace}`),
  );
  return gone.size === 0 ? dependents : dependents.filter((key) => !gone.has(key));
}

/**
 * D-05-09: the post-commit cleanup of every pruned member. A member whose
 * hooks config left disk is dropped from the routing
 * cache; a removed member gets the same cache, data-directory and clone-cache
 * cleanup as a named uninstall, with the caller's data disposition. The clone GC
 * is idempotent, so running it per member is correct.
 */
export async function finalizePrunedMembers(args: {
  readonly members: readonly PrunedMember[];
  readonly hooksRouting: UninstallHooksRouting;
  readonly completionCache: CompletionCache;
  readonly locations: ScopedLocations;
  readonly scope: Scope;
  readonly keepData: boolean;
  readonly transaction: UninstallTransaction;
}): Promise<void> {
  for (const member of args.members) {
    if (member.hooksDropped) {
      dropCachedHooks(args.hooksRouting, args.scope, member.marketplace, member.plugin);
    }

    if (member.removed) {
      // eslint-disable-next-line no-await-in-loop -- each cleanup sweeps the shared clone cache
      await args.transaction.runPostCommitCleanup({
        completionCache: args.completionCache,
        locations: args.locations,
        marketplace: member.marketplace,
        plugin: member.plugin,
        keepData: args.keepData,
        pluginRoot: member.pluginRoot,
      });
    }
  }
}

/**
 * The state-side removal commit. Runtime routes are updated separately after
 * the state save succeeds so a config or persistence rollback retains the
 * route set required by durable state.
 */
function commitPluginRemoval(
  mp: { plugins: Record<string, unknown> },
  ids: { readonly plugin: string },
): void {
  // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- mp.plugins is a dynamic-key Record<string, ...>.
  delete mp.plugins[ids.plugin];
}

/**
 * Remove one committed plugin's routes from its lifecycle owner. A routing
 * failure is post-commit hygiene: it cannot rewrite the durable uninstall,
 * and `/reload` rehydrates the owner from state.
 */
function dropCachedHooks(
  hooksRouting: UninstallHooksRouting,
  scope: Scope,
  marketplace: string,
  plugin: string,
): void {
  try {
    hooksRouting.removePluginConfigFromCache(scope, marketplace, plugin);
    hooksRouting.rebuildRoutingTables();
  } catch (cacheErr) {
    hookDebugLog(
      `uninstall: post-save cache/routing mutation failed for ${plugin}@${marketplace}: ${errorMessage(cacheErr)} -- hooks for this plugin remain active until /reload rebuilds routing from state.json`,
    );
  }
}

/**
 * IN-05: the post-commit cleanup's inputs as one bag rather than six
 * positionals. TypeScript accepts a function of FEWER parameters where more are
 * expected, so a positional signature would let a five-parameter double
 * injected through `UninstallTransaction.runPostCommitCleanup` satisfy the
 * `typeof` seam while silently ignoring the data disposition. A missing bag
 * field is a compile error in any double.
 */
interface PostUninstallCleanupOptions {
  readonly completionCache: CompletionCache;
  readonly locations: ScopedLocations;
  readonly marketplace: string;
  readonly plugin: string;
  /** DATA-01: true preserves the plugin's data directory; false removes it. */
  readonly keepData: boolean;
  /**
   * D-PL9-22: the removed record's `resolvedSource`. The named uninstall
   * hoists it out of its locked closure, so the type admits `undefined`.
   */
  readonly pluginRoot: string | undefined;
}

/**
 * D-PL9-22: removes the step's node_modules from a plugin root that no record
 * of the saved state runs from any more. A fresh scope lock covers both the
 * reference check and removal. A failure is debug-logged only (D-19-01).
 */
async function removeUnusedPackages(
  locations: ScopedLocations,
  pluginRoot: string,
  pluginRef: string,
): Promise<void> {
  try {
    await withExistingScopeLock(locations, async () => {
      const state = await loadState(locations.extensionRoot);
      const inUse = Object.values(state.marketplaces).some((mp) =>
        Object.values(mp.plugins).some((record) => record.resolvedSource === pluginRoot),
      );
      if (!inUse) {
        await removeInstalledPackages(DEFAULT_PACKAGE_INSTALL_OPS, locations, pluginRoot);
      }
    });
  } catch (err) {
    hookDebugLog(`uninstall: package removal failed for ${pluginRef}: ${errorMessage(err)}`);
  }
}

/**
 * The four POST-state-commit cleanups, all of them hygienic and all of them
 * swallowed per D-19-01: the underlying side effect still fires, only the
 * user-visible warning surface is gone, because
 * `MarketplaceNotificationMessage` has no field for a soft warning after a
 * successful state mutation.
 *
 * D-03-INV: the drop removes the cache file of the marketplace. No row waits
 * for it, because a row reads the install record each time (D-PS-13).
 *
 * PU-2 / D-08: unless keepData is true, the data dir is removed AFTER the save, so an
 * EACCES on `rm` cannot strand state in installed=true. This is where the
 * PU-4 leaked-path warning would surface, and D-19-01 swallows it here.
 *
 * PURL-05 / D-78-01: the git clone cache is reclaimed once no surviving
 * record references it. The GC derives live keys from the just-committed
 * state, so a shared clone survives while any other plugin still references
 * it. NFR-3: a crash before this leaves an orphan the next idempotent pass
 * removes. D-PL7-05: the GC runs under a fresh scope lock, taken after the
 * uninstall's own lock is released. The GC folds per-dir rm leaks into a
 * returned string[]; the try/catch traces what it throws, such as the
 * StateLockHeldError of a held lock, which leaves the clone for the next
 * lifecycle operation.
 *
 * D-PL9-22: the node_modules that the package step wrote into the plugin root
 * goes too, so a later install of the plugin runs the step again. It stays
 * while another record of the saved state runs from the same root.
 *
 * WLIF-01: the workflow staging sweep runs last. Its trees live under the home
 * directory rather than under any scope root, so no other arm of this cleanup
 * reaches them.
 */
async function runPostUninstallCleanup({
  completionCache,
  locations,
  marketplace,
  plugin,
  keepData,
  pluginRoot,
}: PostUninstallCleanupOptions): Promise<void> {
  try {
    await completionCache.dropMarketplaceCache(await locations.pluginCacheFile(marketplace));
  } catch (err) {
    // D-19-01: hygienic cleanup never becomes the primary user-facing path.
    hookDebugLog(
      `uninstall: completion-cache drop failed for ${plugin}@${marketplace}: ${errorMessage(err)}`,
    );
  }

  // IN-04: the preserving branch resolves no name-derived path at all, so the
  // NFR-10 note below is a property of the DELETING branch and lives inside it.
  // Nothing is written on the preserving branch either, which is why skipping
  // the assertion costs nothing: the marketplace segment is still asserted by
  // `pluginCacheFile` above.
  if (!keepData) {
    // NFR-10: resolve OUTSIDE the try. `pluginDataDir` is not a path join -- it
    // runs assertSafeName on both segments and assertPathInside on the result,
    // and a containment failure must propagate rather than be mistaken for an
    // rm leak. D-19-01 sanctions swallowing the cleanup, not the assertion
    // guarding it.
    const dataDir = await locations.pluginDataDir(marketplace, plugin);

    try {
      await rm(dataDir, { recursive: true, force: true });
    } catch (err) {
      // D-19-01: hygienic cleanup never becomes the primary user-facing path.
      hookDebugLog(
        `uninstall: plugin data dir removal failed for ${plugin}@${marketplace}: ${errorMessage(err)}`,
      );
    }
  }

  if (pluginRoot !== undefined) {
    await removeUnusedPackages(locations, pluginRoot, `${plugin}@${marketplace}`);
  }

  try {
    await collectPluginClonesLocked(locations);
  } catch (err) {
    // D-19-01: hygienic cleanup never becomes the primary user-facing path.
    hookDebugLog(`uninstall: clone GC failed for ${plugin}@${marketplace}: ${errorMessage(err)}`);
  }

  // WLIF-01: workflow staging trees live under the home directory rather than
  // under any scope root, so nothing else in this cleanup reaches them.
  // Debug-logged, leaks included, and never user-facing (D-19-01).
  await sweepWorkflowsStaging(locations, "uninstall", `${plugin}@${marketplace}`);
}

/**
 * PU-5 already-gone: the recorded plugin row is absent from state.json.
 *
 * WR-06: in ORCHESTRATED mode (reconcile apply) the converge stays SILENT --
 * it surfaces as the explicit `converged` outcome so apply can DROP it, and a
 * reconcile racing another process never reports an uninstall it did not
 * perform.
 *
 * D-01: the STANDALONE user command names an absent target it cannot operate
 * on, so it emits an error row (it was literal silence before). The row is
 * `failed` carrying the `not installed` reason -- uninstall has no `skipped`
 * row policy -- and carries no `cause`, so no path redaction applies.
 *
 * SCOPE-01: `notInstalledAt` separates the two callers. The cross-scope caller
 * passes the scope the operator named, and the brace additionally names where
 * the container really is; the in-scope PU-5 caller omits it, because the
 * container IS here and the only remedy is to install.
 */
function emitAlreadyGone(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly orchestrated: boolean;
  readonly notInstalledAt?: Scope;
}): UninstallPluginOutcome {
  const { ctx, run, marketplace, scope, plugin, orchestrated } = args;
  if (orchestrated) {
    return { status: "converged", name: plugin };
  }

  const failedRow: PluginFailedMessage = {
    status: "failed",
    name: plugin,
    reasons: absentTargetReasons(args.notInstalledAt),
    severity: "error",
    needsReload: false,
  };
  notifyWithContext(
    ctx,
    run,
    UNINSTALL_CONTEXT,
    [{ name: marketplace, scope, plugins: [failedRow] }],
    undefined,
    "single",
  );

  return { status: "converged", name: plugin };
}

/**
 * LAYER-05 / LAYER-08: the one row of a standalone uninstall that uninstalled
 * nothing, because the other layer still declares the plugin or only plugins
 * the other layer declares still need it. Only the standalone path reaches it,
 * and the standalone entrypoint discards the outcome (WR-01), so it returns
 * the existing `converged` shape.
 */
function emitKeptInstalled(args: {
  readonly ctx: NotificationContext;
  readonly run: NotificationRun;
  readonly marketplace: string;
  readonly scope: Scope;
  readonly plugin: string;
  readonly row: PluginUninstallSkippedMessage;
}): UninstallPluginOutcome {
  const { row } = args;
  notifyWithContext(
    args.ctx,
    args.run,
    UNINSTALL_CONTEXT,
    [{ name: args.marketplace, scope: args.scope, plugins: [row] }],
    undefined,
    "single",
  );
  return { status: "converged", name: args.plugin };
}

/** D-SI-02 / NREG-01: the `workflowKept` member, omitted when nothing was kept. */
function workflowKeptMember(workflowKept: boolean): { readonly workflowKept?: true } {
  return workflowKept ? { workflowKept: true } : {};
}

/**
 * RECON-03: returns `UninstallPluginOutcome` in orchestrated mode and
 * `undefined` in standalone mode (after firing the standalone notify()).
 *
 * D-115-10: the overload pair narrows the orchestrated-mode return to
 * `Promise<UninstallPluginOutcome>` (no `| undefined`), mirroring
 * `setPluginEnabled`. An absent-outcome guard (`if (result === undefined)
 * continue`) in a reconcile cascade would silently drop the row -- the
 * overload makes that a compile error, so every driven uninstall always
 * materialises a row (or the deliberate PU-5 `converged` drop). The wide
 * overload stays last so a caller holding the entrypoint in a
 * single-signature variable keeps its `undefined` arm.
 *
 * WR-01: the overload is backed by a compile-time check, not by an assertion.
 * The body lives in `runUninstallOutcome`, whose DECLARED return type is
 * `Promise<UninstallPluginOutcome>`, so TypeScript checks every return statement
 * and the fall-off-the-end path in it: an arm that yielded `undefined` is a
 * compile error there. A narrower overload return alone would not give that --
 * TypeScript checks an overload signature against the implementation only
 * loosely, and accepts a narrowed return with no diagnostic even when the
 * implementation demonstrably returns the excluded value. This entrypoint is the
 * thin mode switch that reintroduces `undefined` for the standalone arm and for
 * that arm only, so the narrow overload can never outrun the body.
 */
async function uninstallPluginWithTransaction(
  transaction: UninstallTransaction,
  hooksRouting: UninstallHooksRouting,
  completionCache: CompletionCache,
  opts: UninstallPluginOptions,
): Promise<UninstallPluginOutcome | undefined> {
  const orchestrated = opts.notifications?.mode === "orchestrated";
  const outcome = await runUninstallOutcome(
    transaction,
    hooksRouting,
    completionCache,
    opts,
    orchestrated,
  );

  return orchestrated ? outcome : undefined;
}

/**
 * The whole uninstall body, always answering with a typed
 * `UninstallPluginOutcome`. Standalone mode emits its notify() rows on the way
 * through and its outcome is discarded by the entrypoint above; the declared
 * return type is what proves the orchestrated arms never yield `undefined`
 * (WR-01).
 */
async function runUninstallOutcome(
  transaction: UninstallTransaction,
  hooksRouting: UninstallHooksRouting,
  completionCache: CompletionCache,
  opts: UninstallPluginOptions,
  orchestrated: boolean,
): Promise<UninstallPluginOutcome> {
  const { ctx, run, cwd, marketplace, plugin } = opts;
  const cascade = opts.cascade ?? transaction.cascadeUnstagePlugin;

  // ATTR-04 / SCOPE-01 / M3 / M4: the discriminated cross-scope resolver
  // distinguishes "marketplace container absent" (loud `{marketplace not added}`) from
  // "container present, plugin row absent" (silent PU-5 converge, reached via
  // the `resolved` arm's downstream `installed === undefined` branch).
  const resolution = await resolveCrossScopePluginTarget({
    cwd,
    marketplace,
    plugin,
    ...(opts.scope !== undefined && { explicitScope: opts.scope }),
  });

  // SCOPE-01: the two misses make DIFFERENT claims and must not share a row.
  // `other-scope` means the marketplace exists, just not at the requested
  // scope -- so no install record can exist there either, and the truthful
  // complaint is about the PLUGIN, not the container. Telling the operator to
  // add the marketplace would not make this uninstall succeed. `install`
  // reaches a user-scope marketplace from a project target through the CMP-3
  // fallback; uninstall deliberately does not follow it, because uninstalling
  // a record in a scope the operator did not name is not a safe guess.
  if (resolution.kind !== "resolved") {
    const notInstalledAt = await missIsNotInstalled({ cwd, marketplace, resolution });
    if (notInstalledAt !== undefined) {
      return emitAlreadyGone({
        ctx,
        run,
        marketplace,
        scope: notInstalledAt,
        plugin,
        orchestrated,
        notInstalledAt,
      });
    }

    return emitMarketplaceNotAdded({
      ctx,
      run,
      marketplace,
      requestedScope: resolution.requestedScope,
      orchestrated,
    });
  }

  const { scope, locations } = resolution;

  const local = opts.local === true;
  const layerPaths = uninstallLayerPaths(locations, local, orchestrated);

  let alreadyGone = false;
  // WB-01 / CFG-03: the basename of an invalid layer config; surfaced post-guard
  // as a basename-only cause (T-56-03-04 information-disclosure mitigation).
  let invalidConfigBasename: string | undefined;
  // Lifted from inside the guard closure so the post-guard success path can
  // populate the PluginUninstalledMessage.version slot without re-reading
  // state. Undefined when alreadyGone (no row to render in that case).
  let removedVersion: string | undefined;
  // D-PL9-22: the removed record's plugin root, for the post-commit cleanup.
  let removedRoot: string | undefined;
  // TR-03: captured outside the guard so the post-guard branch can
  // emit the PluginFailedMessage for non-AG-5 cascade failures AFTER the
  // shrunken-row save has committed. AG-5 still throws (preserves row);
  // non-AG-5 mutates resources.* in place and surfaces via this sentinel.
  let cascadeFailure: Error | undefined;
  // WLIF-06: did this removal take a workflow envelope off disk? Read from what
  // the cascade REPORTED dropping, never from the length of the record's
  // workflow inventory -- the inventory can name envelopes the cascade failed to
  // remove, so its length answers a different question than "does a command
  // linger". Captured outside the guard because BOTH post-guard rows are
  // composed after it: a partial cascade can strand a registered command
  // exactly as a clean removal can, so the failure arm stamps from this same
  // sentinel. Assigned the moment the cascade returns, ahead of the failure
  // split, so the failing arms see what was already dropped.
  let retiredWorkflowCommand = false;
  // D-SI-02 / WISO-04: did this removal leave a workflow file in place? A
  // failed cascade never reports one, so only the success row carries it.
  let workflowKept = false;
  const routeEffect = { removeAfterSave: false };
  // LAYER-05 / LAYER-08: the skipped row of an uninstall that uninstalled
  // nothing.
  const kept: { row: PluginUninstallSkippedMessage | undefined } = { row: undefined };
  // D-05-10: the sweep's members, carried out of the closure for the
  // post-commit cleanup and the report.
  const prunedMembers: PrunedMember[] = [];
  // D-06-06: the records that still declared the removed plugin, hoisted out
  // of the guard closure the way `removedVersion` already is, so the success
  // emission can name them without re-reading state outside the lock.
  let dependents: readonly string[] = [];
  // D-CPL5-07: the plugins that can bring the removed one back, for its row.
  let forgottenBy: readonly string[] = [];
  // AFILE-04: the MCP config notices of every cascade this command ran, the
  // primary's first and then each pruned member's, hoisted so the failure
  // arms and the success emission can all report them.
  const mcpConfigNotices: McpConfigNotice[] = [];
  const keepData = opts.keepData ?? false;

  try {
    // WR-04: explicit-save transaction so the abort arms
    // (CFG-03 invalid config, PU-5 already-gone) return WITHOUT rewriting
    // state.json -- `withStateGuard` saved unconditionally on closure
    // return, bumping state.json's mtime on every abort, diverging from the
    // documented no-save abort discipline the sibling commands follow.
    await transaction.withLockedStateTransaction(locations, async (tx) => {
      const state = tx.state;
      // CFG-03 / T-56-03-04: abort BEFORE any state mutation. NO tx.save() --
      // state.json bytes and mtime are untouched.
      const layers = await readUninstallLayers(transaction.loadLayerConfig, layerPaths);
      if (layers.kind === "invalid") {
        invalidConfigBasename = layers.basename;
        return;
      }

      const mp = ownValue(state.marketplaces, marketplace);
      if (mp === undefined) {
        // ATTR-04 reachability note. The "marketplace never added" case is
        // now caught BEFORE the guard by `resolveCrossScopePluginTarget`
        // (the `marketplace-absent` / `other-scope` arms emit `{marketplace not added}`
        // and return). So a `mp === undefined` HERE is exclusively a
        // CONCURRENT-REMOVAL race: the container existed at the resolver's
        // unlocked read but was removed by another process before this
        // locked re-load. That is the legitimate PU-5 idempotent converge
        // (PRD §5.2.2) -- silence, same as the `installed === undefined`
        // branch below.
        alreadyGone = true;
        return;
      }

      const installed = ownValue(mp.plugins, plugin);
      if (installed === undefined) {
        // PU-5 silent converge: record already gone (another process completed
        // first or there was never an install). PRD §5.2.2 specifies literal
        // silence here -- no notification.
        alreadyGone = true;
        return;
      }

      removedVersion = installed.version;
      removedRoot = installed.resolvedSource;
      // LAYER-05 / LAYER-08 / D-MF-03: a skipped decision is the whole
      // uninstall: no cascade, no prune, and no save.
      const decision = await decideRemoval({
        transaction,
        layers,
        layerPaths,
        state,
        locations,
        local,
        marketplace,
        plugin,
        version: installed.version,
        prune: opts.prune,
      });
      if (decision.kind === "skipped") {
        kept.row = decision.row;
        return;
      }

      const primaryKey = `${plugin}@${marketplace}`;
      const { snapshot, sweepIndex } = decision.reading;
      dependents = decision.reading.dependents;

      // PU-1 ordering enforced INSIDE cascadeUnstagePlugin (D-03:
      // skills -> commands -> agents -> mcp).
      const localOutcome = await cascade(plugin, marketplace, locations, installed, cwd);
      retiredWorkflowCommand = localOutcome.dropped.workflows.length > 0;
      workflowKept = localOutcome.keptWorkflows !== undefined;
      mcpConfigNotices.push(...(localOutcome.mcpConfigNotices ?? []));

      // TR-03: split the failure handling by cause type.
      //   - AG-5 (AgentsUnstageFailureError): foreign content owned by
      //     another process. Re-throw to abort the save -- the row stays
      //     intact for manual recovery / retry (preserves PU-3+PU-7).
      //   - Non-AG-5 partial failure: the cascade dropped some artifacts
      //     before throwing. Filter installed.resources.* by
      //     localOutcome.dropped.* so the persisted row reflects only
      //     artifacts still on disk (no ghost record). Surface the failure
      //     via the cascadeFailure sentinel so the post-guard branch can
      //     fire the PluginFailedMessage AFTER the shrunken-row save
      //     commits.
      //
      // CRITICAL field-name mapping: `dropped.commands` populates from
      // `installed.resources.prompts` (the cascade primitive at
      // `orchestrators/marketplace/shared.ts::cascadeUnstagePlugin`), so
      // the filter MUST wire dropped.commands -> resources.prompts. The
      // other three axes are name-identical (skills, agents, mcpServers).
      if (!localOutcome.ok) {
        // Rethrows on AG-5 and on a refusal (D-SI-02); otherwise folds the partial drop
        // into the record in place and returns the cause for the sentinel.
        cascadeFailure = foldPartialCascadeFailure(plugin, installed, localOutcome);
        await tx.save();
        routeEffect.removeAfterSave = localOutcome.dropped.hooks.length > 0;
        return;
      }

      transaction.commitPluginRemoval(mp, { plugin });
      if (opts.pendingReplacement) {
        mp.pendingReplacements ??= [];
        mp.pendingReplacements.push(opts.pendingReplacement);
      }

      forgottenBy = await settleTargetDeclaration(transaction, layerPaths, {
        layers,
        state,
        locations,
        targetIsLocal: local,
        marketplace,
        plugin,
        dependents,
      });

      // D-05-03 / D-05-10: the sweep runs on THIS arm only -- the named plugin
      // is off disk and out of the snapshot -- and before the one save, so the
      // members' removals and the primary's land in a single write. It runs in
      // standalone mode only: the orchestrated outcome carries no member rows
      // to report a sweep, and the reconcile caller never sets the option
      // (D-05-08).
      if (opts.prune === true && !orchestrated) {
        prunedMembers.push(
          ...(await sweepOrphans({
            snapshot: { ...snapshot, index: sweepIndex },
            initiallyGone: new Set([primaryKey]),
            cwd,
            locations,
            keepData,
            cascade,
            transaction,
            recordConfigWrite: discardConfigWrite,
          })),
        );
        dependents = survivingDependents(dependents, prunedMembers);
        forgottenBy = survivingDependents(forgottenBy, prunedMembers);
        mcpConfigNotices.push(...prunedMembers.flatMap((member) => member.mcpConfigNotices));
      }

      // WR-04: explicit save on the mutating success arm, ONCE, after the
      // primary's commit, the config write-back and the sweep. State persists
      // AFTER the config write-back (a write-back throw aborts the save,
      // keeping the record intact for retry); the member body never throws,
      // so a member failure cannot abort it, while the sweep's own config
      // step can, as the primary's write-back can (PRUNECFG-01).
      await tx.save();
      routeEffect.removeAfterSave = true;
    });
  } catch (err) {
    // PU-7 propagation: AG-5 (or any other cascade failure), a held lock, or
    // the D-05-07 refusal thrown when a declarer could not be read. State was
    // NOT saved (guard contract); the plugin record stays intact for retry.
    const cause = err as Error;
    return emitCascadeFailure({
      ctx,
      run,
      marketplace,
      scope,
      plugin,
      cause,
      removedVersion,
      staleWorkflowCommand: retiredWorkflowCommand,
      mcpConfigNotices,
      orchestrated,
    });
  }

  // WB-01 / CFG-03 / T-56-03-04: invalid-config abort. No state mutation
  // (the closure returned before reading state); no write-back.
  if (invalidConfigBasename !== undefined) {
    return emitConfigInvalid({
      ctx,
      run,
      marketplace,
      scope,
      plugin,
      configBasename: invalidConfigBasename,
      orchestrated,
    });
  }

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- `alreadyGone` is mutated inside the withLockedStateTransaction closure above; TS flow analysis cannot prove the closure executed, so it sees the variable as still `false`. The check is required at runtime.
  if (alreadyGone) {
    return emitAlreadyGone({ ctx, run, marketplace, scope, plugin, orchestrated });
  }

  if (kept.row !== undefined) {
    return emitKeptInstalled({ ctx, run, marketplace, scope, plugin, row: kept.row });
  }

  if (routeEffect.removeAfterSave) {
    dropCachedHooks(hooksRouting, scope, marketplace, plugin);
  }

  // TR-03: non-AG-5 cascade partial-failure surface.
  if (cascadeFailure !== undefined) {
    return emitCascadeFailure({
      ctx,
      run,
      marketplace,
      scope,
      plugin,
      cause: cascadeFailure,
      removedVersion,
      staleWorkflowCommand: retiredWorkflowCommand,
      mcpConfigNotices,
      orchestrated,
    });
  }

  await transaction.runPostCommitCleanup({
    completionCache,
    locations,
    marketplace,
    plugin,
    // DATA-01 / D-02-04: omission is the deletion default.
    keepData,
    pluginRoot: removedRoot,
  });
  await finalizePrunedMembers({
    members: prunedMembers,
    hooksRouting,
    completionCache,
    locations,
    scope,
    keepData,
    transaction,
  });

  // PU-8 reload hint: set explicitly on the row below (severity: "info",
  // needsReload: true, D-03/D-06) because uninstall is a realized,
  // state-changing transition; notify() aggregates each row's fields into
  // the cascade's overall trailer -- a per-variant-status decision, not a
  // per-cascade resource count. Control reaches this point only when
  // alreadyGone is false (early-returned above) AND the catch did not
  // intercept a cascade failure (early-returned via `emitCascadeFailure`),
  // so `removedVersion` was assigned by the closure.
  //
  // CMC-24 / D-13-05 / D-13-06: emit via PluginUninstalledMessage.
  // The uninstalled variant has NO per-row soft-dep predicate fields by
  // construction -- MSG-SD-3 is structurally enforced: the renderer CANNOT
  // emit `{requires pi-subagents}` / `{requires pi-mcp-adapter}` markers on
  // (uninstalled) rows. There are no aggregated PI_*_NOT_LOADED trailers on
  // uninstall success per D-13-07 + MSG-SD-3 (the soft-dep state
  // is no-op for the operator after uninstall -- the content is gone, so no
  // marker is useful). Catalog reference: the `/claude:plugin uninstall
  // <plugin>@<marketplace>` "Success" arm in `docs/output-catalog.md`.
  //
  // IN-02: the `removedVersion !== undefined` guard is kept because the
  // variable is typed `string | undefined` (hoisted from inside the
  // withLockedStateTransaction closure; the type system cannot prove the
  // closure ran). The renderer suppresses the `v<version>` token on
  // undefined or empty anyway, so the empty-version edge case is handled
  // structurally.
  // D-06-06: the orchestrated arm deliberately carries NO dependents. On the
  // reconcile surface the same fact is already reported, and reported better:
  // the load-time check gives each unsatisfied dependent its own row with the
  // full remedy naming both parties, where a dependents brace here would only
  // list names. Carrying both would state one fact twice inside a single
  // emission, which the single-emit discipline treats as a defect.
  const outcome: UninstallPluginOutcome = {
    status: "uninstalled",
    name: plugin,
    ...(removedVersion !== undefined && { version: removedVersion }),
    ...workflowKeptMember(workflowKept),
    ...mcpConfigNoticesMember(mcpConfigNotices),
  };
  if (orchestrated) {
    return outcome;
  }

  // PRUNE-04: the cardinality stays `single` with members present -- the user
  // named ONE plugin, and the pruned rows are that uninstall's consequence
  // (the install cascade's precedent), so no tally line joins the report.
  const uninstalledRow = composeUninstalledRow({
    plugin,

    ...(removedVersion !== undefined && { version: removedVersion }),
    keepData,
    dependents,
    note: forgottenNote(forgottenBy, path.basename(layerPaths.target)),
    staleWorkflowCommand: retiredWorkflowCommand,
    workflowKept,
  });
  notifyWithContext(
    ctx,
    run,
    UNINSTALL_CONTEXT,
    composeRemovalBlocks({
      primary: { marketplace, row: uninstalledRow },
      members: prunedMembers,
      scope,
    }),
    undefined,
    "single",
  );
  notifyMcpConfigNotices(ctx, run, mcpConfigNotices);
  return outcome;
}

/** Bind uninstall orchestration to one required cohesive transaction owner. */
export interface UninstallPluginOperation {
  (
    opts: UninstallPluginOptions & { notifications: { mode: "orchestrated" } },
  ): Promise<UninstallPluginOutcome>;
  (opts: UninstallPluginOptions): Promise<UninstallPluginOutcome | undefined>;
}

export function createUninstallPlugin(
  transaction: UninstallTransaction,
  hooksRouting: UninstallHooksRouting,
  completionCache: CompletionCache,
): UninstallPluginOperation {
  function configuredUninstallPlugin(
    opts: UninstallPluginOptions & { notifications: { mode: "orchestrated" } },
  ): Promise<UninstallPluginOutcome>;
  function configuredUninstallPlugin(
    opts: UninstallPluginOptions,
  ): Promise<UninstallPluginOutcome | undefined>;
  function configuredUninstallPlugin(
    opts: UninstallPluginOptions,
  ): Promise<UninstallPluginOutcome | undefined> {
    return uninstallPluginWithTransaction(transaction, hooksRouting, completionCache, opts);
  }

  return configuredUninstallPlugin;
}

export type { DeclarationSnapshot };
