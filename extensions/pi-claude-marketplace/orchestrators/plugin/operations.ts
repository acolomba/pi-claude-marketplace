// orchestrators/plugin/operations.ts
//
// Production composition owner for the plugin operations. Each flow module
// keeps its semantic factory and its injected read or transaction contract;
// this owner binds those contracts to the concrete Node implementations, so a
// command boundary asks for an operation rather than assembling one.
//
// Reinstall is bound once, by `createReinstallOperation` below.
// `edge/register.ts` hands that single-plugin operation to `reinstall-flow.ts`'s
// bulk `createNodeReinstallPlugins` for `/claude:plugin reinstall`.
//
// `apply`'s catalog move is bound by `createConvergeOperation` below, from the
// same update operations factory the extension entry point binds for `update`
// (D-26).
//
// Fetch, info, picker details, and search are bound as values rather than behind a factory: no
// caller has an owner to bind into them. A caller passes the status cache with
// each search (SCACHE-01).

import { mkdtemp, readdir, readFile, rm, stat } from "node:fs/promises";

import { runPhases } from "../../transaction/phase-ledger.ts";
import { withLockedStateTransaction } from "../../transaction/with-state-guard.ts";
import { cascadeUnstagePlugin } from "../marketplace/shared.ts";

import { createSetPluginEnabled } from "./enable-disable.ts";
import { createFetchPlugins } from "./fetch.ts";
import { makePresenceProbe } from "./git-source-probe.ts";
import { createGetPluginInfo } from "./info.ts";
import {
  createInstallMissingDependency,
  createInstallPlugin,
  createRenamePreview,
  createUpdateDependencyResolver,
} from "./install-flow.ts";
import { runInstallLedger } from "./install-outcome.ts";
import { resolveListCandidate } from "./list-candidate-version.ts";
import { createLoadPluginDetails } from "./plugin-details.ts";
import { createPrunePlugin } from "./prune.ts";
import { createReinstallPlugin } from "./reinstall-flow.ts";
import { createSearchPlugins } from "./search.ts";
import { loadTargetLayers, writeAdoptingConfigEntries } from "./shared.ts";
import { createUninstallPlugin, REAL_UNINSTALL_TRANSACTION } from "./uninstall.ts";
import { createPluginUpdateOperations } from "./update-flow.ts";

import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { PluginConvergeFn } from "../types.ts";
import type {
  EnableDisableHooksRouting,
  EnableDisableTransaction,
  SetPluginEnabledOperation,
} from "./enable-disable.ts";
import type { FetchStatus } from "./fetch.ts";
import type { PluginInfoReader } from "./info.ts";
import type { InstallHooksRouting } from "./install-disable-cascade.ts";
import type {
  InstallMissingDependencyOptions,
  InstallMissingDependencyOutcome,
  InstallTransaction,
} from "./install-flow.ts";
import type { PruneRestoreOps } from "./prune-rollback.ts";
import type { PrunePluginOptions } from "./prune.ts";
import type { ReinstallHooksRouting, ReinstallPluginFn } from "./reinstall-flow.ts";
import type { UninstallHooksRouting, UninstallPluginOperation } from "./uninstall.ts";
import type { UpdateHooksRouting } from "./update-cascade.ts";
import type { PluginUpdateOperations } from "./update-flow.ts";

// The one concrete binding of install's semantic transaction contract. It is
// module-private so no caller can pass a half-real transaction: the only way to
// reach the production ledger and state lock is through the operation below.
const INSTALL_TRANSACTION: InstallTransaction = {
  runPhases: (...args) => runPhases(...args),
  withLockedStateTransaction: (...args) => withLockedStateTransaction(...args),
};

// The one concrete binding of enable/disable's semantic transaction contract,
// module-private for the same reason as `INSTALL_TRANSACTION`. Every member is
// a capability another module owns, so the whole binding lives here.
//
// `runInstallLedger` is the guard-FREE ledger body: the enable branch calls it
// while already holding this scope's `withLockedStateTransaction` lock, and
// `proper-lockfile` is configured `retries: 0` and is not re-entrant, so a
// second guard on the same lock file would self-deadlock (`ELOCKED` ->
// `StateLockHeldError`).
const ENABLE_DISABLE_TRANSACTION: EnableDisableTransaction = {
  cascadeUnstagePlugin,
  runInstallLedger,
  loadTargetLayers,
  withLockedStateTransaction,
  writeConfigEntries: writeAdoptingConfigEntries,
};

/**
 * Composes the install operation from its production transaction owners and the
 * caller's routing and completion-cache owners. Constructing the operation runs
 * no work of its own -- only invoking the returned operation does.
 */
export function createInstallOperation(
  hooksRouting: InstallHooksRouting,
  completionCache: CompletionCache,
): ReturnType<typeof createInstallPlugin> {
  return createInstallPlugin(INSTALL_TRANSACTION, hooksRouting, completionCache);
}

/** D-CPL5-09: bind the same owners without executing an install. */
export function createRenamePreviewOperation(
  hooksRouting: InstallHooksRouting,
  completionCache: CompletionCache,
): ReturnType<typeof createRenamePreview> {
  return createRenamePreview(INSTALL_TRANSACTION, hooksRouting, completionCache);
}

/**
 * MISS-01: composes the reload-driven missing-dependency install operation
 * from the SAME production transaction owner `createInstallOperation` binds,
 * on that function's own pattern. Constructing the operation runs no work of
 * its own -- only invoking the returned operation does.
 */
export function createDependencyInstallOperation(
  hooksRouting: InstallHooksRouting,
  completionCache: CompletionCache,
): (opts: InstallMissingDependencyOptions) => Promise<InstallMissingDependencyOutcome> {
  return createInstallMissingDependency(INSTALL_TRANSACTION, hooksRouting, completionCache);
}

/**
 * Composes the enable/disable operation from its production transaction owners
 * and the caller's routing owner. Constructing the operation runs no work of
 * its own -- only invoking the returned operation does.
 *
 * D-CPL5-07: with `completionCache`, a typed enable also installs the missing
 * optional dependencies of what it enabled. An enable that `apply` or `import`
 * makes installs none, so those callers leave it out.
 */
export function createEnableOperation(
  hooksRouting: EnableDisableHooksRouting,
  completionCache?: CompletionCache,
): SetPluginEnabledOperation {
  return createSetPluginEnabled(
    ENABLE_DISABLE_TRANSACTION,
    hooksRouting,
    undefined,
    undefined,
    completionCache && createDependencyInstallOperation(hooksRouting, completionCache),
  );
}

/**
 * Composes the uninstall operation from its production transaction owner and
 * the caller's routing and completion-cache owners. Constructing the operation
 * runs no work of its own -- only invoking the returned operation does.
 *
 * Uninstall's binding is the one this module imports rather than builds: three
 * of its six members are steps of the uninstall algorithm itself, private to
 * `uninstall.ts`, and exporting them to reassemble the binding here would leak
 * that module's internals to every importer (D-03).
 */
export function createUninstallOperation(
  hooksRouting: UninstallHooksRouting,
  completionCache: CompletionCache,
): UninstallPluginOperation {
  return createUninstallPlugin(REAL_UNINSTALL_TRANSACTION, hooksRouting, completionCache);
}

// The one concrete binding of the prune backup operations. `mkdtemp` appends
// six random characters to the prefix `preparePruneRollback` passes, so every
// sweep gets its own backup directory under the scope's extension root. `rm`
// removes it.
const NODE_PRUNE_RESTORE_OPS: PruneRestoreOps = { createBackupRoot: mkdtemp, removeBackup: rm };

/**
 * Composes the standalone orphan sweep with uninstall's transaction owner and
 * the Node-backed backup operations.
 */
export function createPruneOperation(
  hooksRouting: UninstallHooksRouting,
  completionCache: CompletionCache,
): (options: PrunePluginOptions) => Promise<void> {
  return createPrunePlugin(
    REAL_UNINSTALL_TRANSACTION,
    hooksRouting,
    completionCache,
    NODE_PRUNE_RESTORE_OPS,
  );
}

/**
 * Composes the single-plugin reinstall operation from the caller's routing and
 * completion-cache owners. Constructing the operation runs no work of its own
 * -- only invoking the returned operation does.
 *
 * The operation materializes through the shared runner that `update` uses, so
 * it may clone a git source on a cache miss and list a constrained
 * dependency's tags (NFR-5 as amended by D-03-03; D-18-04, D-18-07). This
 * module names no git surface itself: the runner reaches git through its own
 * seams, which keeps this module inside the network-free gate.
 */
export function createReinstallOperation(
  hooksRouting: ReinstallHooksRouting,
  completionCache: CompletionCache,
): ReinstallPluginFn {
  return createReinstallPlugin(hooksRouting, completionCache);
}

// The one concrete binding of fetch's status capability. Both members are
// fs-only reads -- the presence probe `git-source-probe.ts` owns and the
// offline version rule `list` uses (`list-candidate-version.ts`) -- which is
// what keeps this composition inside the network-free gate: fetch reaches git
// only through the clone-cache seam it defaults internally, never through
// anything named here (NFR-5).
const NODE_FETCH_STATUS: FetchStatus = { makePresenceProbe, resolveListCandidate };

/**
 * Fetches plugins through the Node-backed status capability. Reaching the value
 * runs no work of its own -- only invoking it does.
 */
export const fetchPlugins = createFetchPlugins(NODE_FETCH_STATUS);

// The one concrete binding of info's read-only filesystem capability. Text
// reads are UTF-8 and directory listings carry Node directory entries, because
// info classifies component files by their entry kind.
const NODE_PLUGIN_INFO_READER: PluginInfoReader = {
  isRegularFile: async (filePath) => (await stat(filePath)).isFile(),
  readTextFile: (filePath) => readFile(filePath, "utf8"),
  listDirectory: (directoryPath) => readdir(directoryPath, { withFileTypes: true }),
};

/**
 * Reads plugin information through the Node-backed reader capability. Reaching
 * the value runs no work of its own -- only invoking it does.
 */
export const getPluginInfo = createGetPluginInfo(NODE_PLUGIN_INFO_READER);

/** The picker shares info's file reader and the offline clone probe. */
export const loadPluginDetails = createLoadPluginDetails({
  ...NODE_PLUGIN_INFO_READER,
  makePresenceProbe,
});

/**
 * Searches by scanning the consulted catalogs, and writes nothing but the
 * status cache that its caller passes (D-PS-03, D-PS-10, SCACHE-01). Reaching
 * the value runs no work of its own -- only invoking it does.
 */
export const searchPlugins = createSearchPlugins();

/**
 * Composes the update operations the extension entry point binds for
 * `update` and the autoupdate cascade. UPD-DEP-D1: each settles the closure of
 * the version it moves a plugin to through install's cascade, bound to the
 * SAME production transaction owner `createInstallOperation` binds.
 * Constructing the operations runs no work of their own.
 */
export function createUpdateOperations(
  hooksRouting: UpdateHooksRouting,
  completionCache: CompletionCache,
): PluginUpdateOperations {
  return createPluginUpdateOperations(
    hooksRouting,
    completionCache,
    undefined,
    process.env,
    createUpdateDependencyResolver(INSTALL_TRANSACTION, hooksRouting, completionCache),
    undefined,
    createDependencyInstallOperation(hooksRouting, completionCache),
  );
}

/**
 * D-26: composes `apply`'s catalog-move operation from the caller's routing
 * and completion-cache owners. A move runs the shared runner `update` uses,
 * under the converge policy, and not reinstall: reinstall deletes the plugin
 * data directory and overwrites the agent files a user edited, which a move
 * the user did not name must never do. Constructing the operation runs no work
 * of its own -- only invoking the returned operation does.
 *
 * Like reinstall, the runner may clone a git source on a cache miss (NFR-5,
 * D-11); this module names no git surface itself.
 */
export function createConvergeOperation(
  hooksRouting: UpdateHooksRouting,
  completionCache: CompletionCache,
): PluginConvergeFn {
  return createPluginUpdateOperations(hooksRouting, completionCache).convergePlugin;
}
