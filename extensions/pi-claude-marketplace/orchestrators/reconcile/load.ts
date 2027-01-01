// orchestrators/reconcile/load.ts
//
// APL-03 / D-02 / D-04: the reconcile step of a load (session start and
// `/reload`). A load changes no installation state: it never installs,
// uninstalls, enables, disables or backfills. `/claude:plugin apply` makes
// those changes (APL-01).
//
// AAP-02 / AAP-D1: the one exception is the `autoapply` setting. When the
// effective value (`config-merge.ts::effectiveAutoapply`, the most specific config
// file that sets it) is true, the load runs the injected apply step instead of
// the read-only pass below, and returns. The apply step runs the same read
// pass, MCP load step, warnings and routing rebuild, and its report replaces the
// pending block. When the apply step throws (AAP-03), the read-only pass runs
// for both scopes instead.
//
// D-LOC-01: the apply step covers the project scope only when Pi trusts the
// project (`ctx.isProjectTrusted()`), as Claude Code loads no project-scope
// plugin before the workspace is trusted. In a project Pi does not trust the
// apply step covers the user scope only (D-LOC-01), and the read-only pass
// covers the project scope and its pending block.
//
// AAP-03 / NFR-2: an apply step that throws (GHB-03 ends its pass) is reported
// as `reconcile-aborted`, and the read-only pass below then runs for both
// scopes, so the routing table and the warnings are rebuilt and the pending
// block lists what the apply step did not make.
//
// MGRT-02 / D-MB-12: a pi-subagents background child (`isSubagentChild`, read
// from the environment when the load runs, since the marker may be set after
// this extension's factory) runs only the read-only pass below, for both
// scopes. It never runs the autoapply apply step, and its MCP load step is a
// no-op, so a child that loads this extension changes no installation state.
// The child still prints pending's block.
//
// What still runs, per scope, project first (MSG-GR-3):
//   - the shared locked read pass (`read-pass.ts`): the merged config load,
//     the LOAD-01 verdict and the plan. It writes nothing to state.json (WR-05);
//   - the MCP load step, the D-PG10-25 option hold-back; the load moves
//     nothing out of `mcp.json` (RMV-03). A throw out of it becomes a failed
//     row among the warnings, naming `mcp-adapter.json` or the `state.json`
//     it read (NFR-2). In a project Pi does not trust, it runs for the user
//     scope only, so the load writes nothing to the project (D-PO1-06);
//   - the per-session warnings: the unreadable declarer and the
//     `{not in manifest}` warning (D-18);
//   - the hook routing rebuild (DISP-02).
//
// D-05 / D-06: after the passes, the load prints the block `pending` prints,
// built by the same composer (`composePendingReport`) over every scope whose
// read pass did not throw. It ends with the apply trailer and never with the
// `/reload` hint, since the load changed nothing. A matching state prints no
// block. The block reports an invalid config (CFG-03), a layer gap (LAYER-06)
// and a source mismatch, so the load does not report them a second time. A
// scope whose read pass threw (a corrupt state.json, a held lock) keeps its row
// among the warnings and stays out of the block, so it is reported once.
//
// WR-01: one scope's failure becomes one row and the other scope still runs.
// IL-2: the MCP load step's notices, through `notifyMcpConfigNotices`, then
// the pending block, then the warnings; a load with nothing to report is
// silent (RECON-05).
//
// GEN-02: before anything else, the load asks the generation probe
// (`state-generation.ts`) which scopes hold a `state.json` of another
// generation. The probe reads through the load's own reader, which writes
// nothing, so it writes and locks nothing. Each such scope gets one
// `state-generation-skipped` warning, project first, before any other row of
// the load, and then no apply step, read pass, MCP load step, pending block,
// warning row or hook routing rebuild: every file under it stays as it was,
// with autoapply on or off and in a pi-subagents child. The other scope loads
// as before. An autoapply load applies the scopes it would apply less the
// skipped ones: with one left, the apply step gets that `scope`; with none, no
// apply step runs. A failed warning is debug-logged and the load goes on
// (NFR-2).
//
// ISO-04 / D-SI-01: when this project's `.pi` folder is, or may be, the Pi
// agent folder (`scopeRoots` is not `distinct`), the two scopes share one
// store. Before anything else the load sends one `scope-roots-shared` warning,
// then reads that store once, as the user scope, and skips the project scope,
// in a project Pi trusts or not. It probes the generation of the user scope
// only, runs the read-only pass over it with no MCP load step, and never runs
// the apply step, even with autoapply on, so it writes nothing to the shared
// store. The pending block still reports what apply would change. A failed
// warning is debug-logged and the pass still runs (NFR-2).
//
// WISO-05 / D-SI-02: the project's and the user's saved workflow folders can be
// one folder while the scope roots stay distinct, as when Pi runs in the home
// folder. The project's workflows there show in every project. When
// `workflowDirs` is not `distinct`, the load sends one
// `workflow-folder-shared` warning that names the enabled project plugins with
// workflows, after the generation warnings and before the apply step and the
// read-only pass. It reads the project's records only when it loads the
// project scope: Pi trusts the project, the scope roots are distinct, and the
// project is of this generation. A pi-subagents child sends none, because its
// parent's load does. No such plugin, or records that cannot be read, sends
// none. A failed warning is debug-logged and the load goes on (NFR-2).
//
// NFR-5: this module is outside `NETWORK_SEAMS` in eslint.config.js. It names
// no git surface. Its read-only pass calls no operation that clones; only the
// injected apply step, run when autoapply is on, may reach the network
// (AAP-D1).

import { effectiveAutoapply, loadAutoapplyFiles } from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { isSubagentChild } from "../../platform/subagent-child.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import {
  notifyMcpConfigNotices,
  notifyReconcileAborted,
  notifyScopeRootsShared,
  notifyStateGenerationSkipped,
  notifyWorkflowFolderShared,
} from "../../shared/notification-dispatch.ts";
import { otherGenerationScopes } from "../state-generation.ts";
import { otherScopePlacingPlugins } from "../workflow-claims.ts";

import { warnHookConflicts } from "./hook-conflicts.ts";
import { composePendingReport, notifyPendingReport } from "./pending.ts";
import { closeScopePass, notifyScopeOutcomes, openScopePass } from "./read-pass.ts";

import type { DirectoryRelation } from "../../platform/directory-identity.ts";
import type { SubagentChildEnv } from "../../platform/subagent-child.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { ScopeRootsOverlap } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { HookNameReader } from "../plugin/hook-names.ts";
import type { InstallHooksRouting } from "../plugin/install-disable-cascade.ts";
import type { ScopeRootsRelation } from "../scope-roots.ts";
import type { PerEntryOutcome } from "./apply-outcomes.ts";
import type { HookConflictLoad } from "./hook-conflicts.ts";
import type { ReconcileStateReader, ScopePassAccumulators } from "./read-pass.ts";
import type { ApplyReconcileOptions, McpLoadStep } from "./types.ts";

export interface LoadReconcileOptions extends HookConflictLoad {
  /** D-LOC-01: whether Pi trusts the project at `cwd` (`ctx.isProjectTrusted()`). */
  readonly projectTrusted: boolean;
  /**
   * ISO-04 / D-SI-01: the relation of the two scope roots of `cwd`, computed
   * once for this load. Unless it is `distinct`, the load reads the shared
   * store once, as the user scope, and writes nothing.
   */
  readonly scopeRoots: ScopeRootsRelation;
  /**
   * WISO-05 / D-SI-02: the relation of the project's and the user's saved
   * workflow folders, computed once for this load. Unless it is `distinct`,
   * the load names the project plugins that keep workflows there.
   */
  readonly workflowDirs: DirectoryRelation;
  /** Lifecycle-owned route effects shared with registered hook callbacks. */
  readonly hooksRouting: InstallHooksRouting & HookNameReader;
  /** AAP-02: the completion cache an autoapply load hands the apply step. */
  readonly completionCache: CompletionCache;
  /**
   * D-PG10-25: injection seam for the MCP load step. Production callers
   * (index.ts) omit it and the option hold-back runs; a pi-subagents child
   * runs `NO_MCP_LOAD_STEP` (D-MB-12).
   */
  readonly mcpLoadStep?: McpLoadStep;
}

const SCOPES: readonly Scope[] = ["project", "user"];

/** ISO-04: the one scope a load reads while the two scope roots share one store. */
const USER_ONLY: readonly Scope[] = ["user"];

/** GEN-02: `scopes` without the `skipped` ones, in their order. */
function without(scopes: readonly Scope[], skipped: readonly Scope[]): readonly Scope[] {
  return scopes.filter((scope) => !skipped.includes(scope));
}

/**
 * GEN-02: warns once for each of `scopes` of another generation, project
 * first, and returns those scopes. A refused warning is debug-logged, so the
 * load goes on (NFR-2).
 */
async function warnOtherGenerations(
  reader: ReconcileStateReader,
  opts: LoadReconcileOptions,
  scopes: readonly Scope[],
): Promise<readonly Scope[]> {
  const others = await otherGenerationScopes(opts.cwd, { scopes, read: reader.loadState });
  for (const other of others) {
    try {
      notifyStateGenerationSkipped(opts.ctx, opts.run, other);
    } catch (notifyErr) {
      hookDebugLog(`state-generation notify failed: ${errorMessage(notifyErr)}`, "env");
    }
  }

  return others.map(({ scope }) => scope);
}

/**
 * MGRT-02 / D-MB-12 / ISO-04 / D-PO1-06: the MCP load step of a pi-subagents
 * background child, of a load over a shared store, and of the project scope in
 * a project Pi does not trust. It writes nothing.
 */
const NO_MCP_LOAD_STEP: McpLoadStep = () => Promise.resolve();

/**
 * AAP-02 / D-LOC-01: runs the apply step when the configs turn autoapply on,
 * for both scopes in a project Pi trusts and for the user scope otherwise.
 * Only a trusted project's own configs count, so an untrusted project cannot
 * turn on an apply of the user scope. Returns the scopes the read-only pass
 * still covers: none after an apply step of both scopes, the project scope
 * after one of the user scope, and both scopes when autoapply is off or the
 * apply step threw (AAP-03). GEN-02: neither step covers a `skipped` scope.
 */
async function autoapplyScopes(
  applyReconcile: (opts: ApplyReconcileOptions) => Promise<void>,
  opts: LoadReconcileOptions,
  skipped: readonly Scope[],
): Promise<readonly Scope[]> {
  const files = await loadAutoapplyFiles(
    locationsFor("project", opts.cwd),
    locationsFor("user", opts.cwd),
  );
  const autoapply = effectiveAutoapply(
    opts.projectTrusted ? files : files.filter((file) => file.scope === "user"),
  );
  const enabled = autoapply.status === "valid" && autoapply.enabled;
  if (enabled) {
    return applyLoadScopes(applyReconcile, opts, skipped);
  }

  return without(SCOPES, skipped);
}

/**
 * D-LOC-01 / GEN-02: the apply step of an autoapply load, and the scopes the
 * read-only pass still covers. The step covers the scopes D-LOC-01 gives it
 * less the `skipped` ones: none left runs no step, one left is passed as its
 * `scope`, and both pass no `scope`.
 */
async function applyLoadScopes(
  applyReconcile: (opts: ApplyReconcileOptions) => Promise<void>,
  opts: LoadReconcileOptions,
  skipped: readonly Scope[],
): Promise<readonly Scope[]> {
  const [first, ...rest] = without(opts.projectTrusted ? SCOPES : ["user"], skipped);
  if (first === undefined) {
    return without(SCOPES, skipped);
  }

  try {
    await applyReconcile({
      ctx: opts.ctx,
      run: opts.run,
      cwd: opts.cwd,
      hooksRouting: opts.hooksRouting,
      completionCache: opts.completionCache,
      ...(rest.length === 0 && { scope: first }),
      ...(opts.mcpLoadStep !== undefined && { mcpLoadStep: opts.mcpLoadStep }),
    });
    return without(SCOPES, [first, ...rest, ...skipped]);
  } catch (err) {
    // A failed notify must not skip the read-only pass and its routing rebuild.
    try {
      notifyReconcileAborted(opts.ctx, opts.run, err);
    } catch (notifyErr) {
      hookDebugLog(`reconcile-abort notify failed: ${errorMessage(notifyErr)}`, "env");
    }

    return without(SCOPES, skipped);
  }
}

async function loadReconcileWithReader(
  reader: ReconcileStateReader,
  applyReconcile: (opts: ApplyReconcileOptions) => Promise<void>,
  opts: LoadReconcileOptions,
  skipped: readonly Scope[],
): Promise<void> {
  const before = opts.hooksRouting.hookNameClaims();
  await readOnlyPass(reader, await autoapplyScopes(applyReconcile, opts, skipped), opts);
  await warnHookConflicts(opts, before, without(opts.projectTrusted ? SCOPES : USER_ONLY, skipped));
}

/**
 * The read-only pass over `scopes`, project first, then the MCP load step's
 * notices, pending's block and the warnings. The MCP load step is
 * `opts.mcpLoadStep`, and in a project Pi does not trust the project scope has
 * none (D-PO1-06). No scope prints nothing.
 */
async function readOnlyPass(
  reader: ReconcileStateReader,
  scopes: readonly Scope[],
  opts: LoadReconcileOptions,
): Promise<void> {
  if (scopes.length === 0) {
    return;
  }

  const accumulators: ScopePassAccumulators = { outcomes: [], mcpLoadStepNotices: [] };
  const readableScopes: Scope[] = [];

  for (const scope of scopes) {
    // D-06: pending's block reports these rows, so the load drops them.
    const configOutcomes: PerEntryOutcome[] = [];
    // eslint-disable-next-line no-await-in-loop -- each scope's pass edits shared hooks routing
    const readResult = await openScopePass({
      ...accumulators,
      reader,
      scope,
      cwd: opts.cwd,
      mcpImplementation: opts.run.softDeps.mcpImplementation,
      mcpLoadStep:
        scope === "project" && !opts.projectTrusted ? NO_MCP_LOAD_STEP : opts.mcpLoadStep,
      configOutcomes,
    });
    if (readResult !== undefined || configOutcomes.length > 0) {
      readableScopes.push(scope);
    }

    if (readResult !== undefined) {
      // eslint-disable-next-line no-await-in-loop -- each scope's pass edits shared hooks routing
      await closeScopePass(scope, readResult, opts.cwd, opts.hooksRouting, accumulators.outcomes);
    }
  }

  const report = await composePendingReport({
    cwd: opts.cwd,
    scopes: readableScopes,
    mcpImplementation: opts.run.softDeps.mcpImplementation,
  });
  notifyMcpConfigNotices(opts.ctx, opts.run, accumulators.mcpLoadStepNotices);
  if (report.marketplaces.length > 0) {
    notifyPendingReport(opts.ctx, opts.run, report);
  }

  notifyScopeOutcomes(opts.ctx, opts.run, accumulators.outcomes);
}

/**
 * ISO-04: the one warning that the project scope is read as the user scope,
 * or skipped. A refused warning is debug-logged, so the load goes on (NFR-2).
 */
function warnScopeRootsShared(opts: LoadReconcileOptions, relation: ScopeRootsOverlap): void {
  try {
    notifyScopeRootsShared(opts.ctx, opts.run, relation);
  } catch (notifyErr) {
    hookDebugLog(`scope-roots notify failed: ${errorMessage(notifyErr)}`, "env");
  }
}

/**
 * WISO-05 / D-SI-02: the one warning that names the project plugins whose
 * workflows are, or may be, in the user's workflow folder. Sends nothing while
 * the folders are distinct, when the load does not read the project scope, and
 * when there is no such plugin or the records cannot be read. A refused
 * warning is debug-logged, so the load goes on (NFR-2).
 */
async function warnWorkflowFolderShared(
  opts: LoadReconcileOptions,
  skipped: readonly Scope[],
  readPlacing: typeof otherScopePlacingPlugins,
): Promise<void> {
  const { workflowDirs } = opts;
  if (workflowDirs.kind === "distinct" || !opts.projectTrusted || skipped.includes("project")) {
    return;
  }

  const placing = await readPlacing(opts.cwd, "user");
  if (placing.kind === "unreadable" || placing.plugins.length === 0) {
    return;
  }

  try {
    notifyWorkflowFolderShared(opts.ctx, opts.run, workflowDirs.kind, placing.plugins);
  } catch (notifyErr) {
    hookDebugLog(`workflow-folder notify failed: ${errorMessage(notifyErr)}`, "env");
  }
}

/**
 * GEN-02 / MGRT-02 / ISO-04: the generation warnings for `scopes`, then the
 * read-only pass over the ones of this generation with no MCP load step, so
 * the load writes nothing.
 */
async function readOnlyLoad(
  reader: ReconcileStateReader,
  opts: LoadReconcileOptions,
  scopes: readonly Scope[],
): Promise<void> {
  const skipped = await warnOtherGenerations(reader, opts, scopes);
  await readOnlyPass(reader, without(scopes, skipped), {
    ...opts,
    mcpLoadStep: NO_MCP_LOAD_STEP,
  });
}

/**
 * Creates the load's reconcile step with one required selected-state reader
 * and the apply step an autoapply load runs (AAP-02). The single production
 * composition lives in the extension entry point, which binds `loadState` and
 * its apply operation once per extension load and hands the step to its
 * `resources_discover` handler.
 *
 * MGRT-02: `env` is read on every load, never copied, so a child marker set
 * after this call still makes the next load a child load.
 *
 * WISO-05: `readPlacing` reads which project plugins keep workflows.
 */
export function createLoadReconcile(
  reader: ReconcileStateReader,
  applyReconcile: (opts: ApplyReconcileOptions) => Promise<void>,
  env: SubagentChildEnv = process.env,
  readPlacing: typeof otherScopePlacingPlugins = otherScopePlacingPlugins,
): (opts: LoadReconcileOptions) => Promise<void> {
  return async function loadReconcile(opts: LoadReconcileOptions): Promise<void> {
    if (opts.scopeRoots.kind !== "distinct") {
      warnScopeRootsShared(opts, opts.scopeRoots.kind);
      await readOnlyLoad(reader, opts, USER_ONLY);
      return;
    }

    if (isSubagentChild(env)) {
      await readOnlyLoad(reader, opts, SCOPES);
      return;
    }

    const skipped = await warnOtherGenerations(reader, opts, SCOPES);
    await warnWorkflowFolderShared(opts, skipped, readPlacing);
    const timeout = Number(env.CLAUDE_CODE_SYNC_PLUGIN_INSTALL_TIMEOUT_MS);
    if (
      env.CLAUDE_CODE_SYNC_PLUGIN_INSTALL === "1" &&
      Number.isInteger(timeout) &&
      timeout > 0 &&
      timeout <= 2_147_483_647 &&
      opts.ctx.mode !== "tui"
    ) {
      await loadReconcileWithReader(
        reader,
        (request) =>
          applyReconcile({ ...request, marketplaceSignal: AbortSignal.timeout(timeout) }),
        opts,
        skipped,
      );
      return;
    }

    await loadReconcileWithReader(reader, applyReconcile, opts, skipped);
  };
}
