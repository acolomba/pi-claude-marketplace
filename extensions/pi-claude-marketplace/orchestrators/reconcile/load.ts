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
// pass, MCP move, warnings and routing rebuild, and its report replaces the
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
// scopes. It never runs the autoapply apply step, and its AMIG-01 MCP move is a
// no-op, so a child that loads this extension changes no installation state.
// The MIG-01 config migration and `loadState`'s legacy migration still run:
// both are idempotent, and the parent's load runs them before any child
// exists. The child still prints pending's block.
//
// What still runs, per scope, project first (MSG-GR-3):
//   - the shared locked read pass (`read-pass.ts`): the MIG-01 first-run
//     config migration, the legacy state migration inside `loadState`, the
//     LOAD-01 verdict and the plan. It writes nothing to state.json (WR-05);
//   - the AMIG-01 MCP move (D-22), which skips the owners the plan names
//     because `apply` installs or rewrites them (AMIG-04);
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
// IL-2: one migration notice, then the pending block, then the warnings; a load
// with nothing to report is silent (RECON-05).
//
// GEN-02: before anything else, the load asks the generation probe
// (`state-generation.ts`) which scopes hold a `state.json` of another
// generation. The probe reads through the load's own reader with no migration
// write, so it writes and locks nothing. Each such scope gets one
// `state-generation-skipped` warning, project first, before any other row of
// the load, and then no apply step, read pass, MCP move, pending block,
// warning row or hook routing rebuild: every file under it stays as it was,
// with autoapply on or off and in a pi-subagents child. The other scope loads
// as before. An autoapply load applies the scopes it would apply less the
// skipped ones: with one left, the apply step gets that `scope`; with none, no
// apply step runs. A failed warning is debug-logged and the load goes on
// (NFR-2).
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
  notifyMcpMigration,
  notifyReconcileAborted,
  notifyStateGenerationSkipped,
} from "../../shared/notification-dispatch.ts";
import { otherGenerationScopes } from "../state-generation.ts";

import { composePendingReport, notifyPendingReport } from "./pending.ts";
import { closeScopePass, notifyScopeOutcomes, openScopePass } from "./read-pass.ts";

import type { NotificationContext } from "../../platform/pi-api.ts";
import type { SubagentChildEnv } from "../../platform/subagent-child.ts";
import type { CompletionCache } from "../../shared/completion-cache.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { Scope } from "../../shared/types.ts";
import type { InstallHooksRouting } from "../plugin/install-disable-cascade.ts";
import type { PerEntryOutcome } from "./apply-outcomes.ts";
import type { ReconcileStateReader, ScopePassAccumulators } from "./read-pass.ts";
import type { ApplyReconcileOptions, McpMigrationStep } from "./types.ts";

export interface LoadReconcileOptions {
  readonly ctx: NotificationContext;
  /** D-05 / D-07: the load's run, opened once per `resources_discover`. */
  readonly run: NotificationRun;
  /** Project-scope cwd (ignored for the user scope). */
  readonly cwd: string;
  /** D-LOC-01: whether Pi trusts the project at `cwd` (`ctx.isProjectTrusted()`). */
  readonly projectTrusted: boolean;
  /** Lifecycle-owned route effects shared with registered hook callbacks. */
  readonly hooksRouting: InstallHooksRouting;
  /** AAP-02: the completion cache an autoapply load hands the apply step. */
  readonly completionCache: CompletionCache;
  /**
   * AMIG-01 injection seam for the MCP move. Production callers (index.ts)
   * omit it and `mcp-migration.ts::migrateLegacyMcpEntries` applies.
   */
  readonly migrateMcpEntries?: McpMigrationStep;
}

const SCOPES: readonly Scope[] = ["project", "user"];

/** GEN-02: `scopes` without the `skipped` ones, in their order. */
function without(scopes: readonly Scope[], skipped: readonly Scope[]): readonly Scope[] {
  return scopes.filter((scope) => !skipped.includes(scope));
}

/**
 * GEN-02: warns once for each scope of another generation, project first, and
 * returns those scopes. A refused warning is debug-logged, so the load goes on
 * (NFR-2).
 */
async function warnOtherGenerations(
  reader: ReconcileStateReader,
  opts: LoadReconcileOptions,
): Promise<readonly Scope[]> {
  const others = await otherGenerationScopes(opts.cwd, { read: reader.loadState });
  for (const { scope, found } of others) {
    try {
      notifyStateGenerationSkipped(opts.ctx, opts.run, scope, found);
    } catch (notifyErr) {
      hookDebugLog(`state-generation notify failed: ${errorMessage(notifyErr)}`, "env");
    }
  }

  return others.map(({ scope }) => scope);
}

/** MGRT-02 / AMIG-01: the MCP move of a pi-subagents background child, which moves nothing. */
const NO_MCP_MOVE: McpMigrationStep = () => Promise.resolve();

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
      ...(opts.migrateMcpEntries !== undefined && { migrateMcpEntries: opts.migrateMcpEntries }),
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
  await readOnlyPass(reader, await autoapplyScopes(applyReconcile, opts, skipped), opts);
}

/**
 * The read-only pass over `scopes`, project first, then the migration notice,
 * pending's block and the warnings. The MCP move is `opts.migrateMcpEntries`.
 * No scope prints nothing.
 */
async function readOnlyPass(
  reader: ReconcileStateReader,
  scopes: readonly Scope[],
  opts: LoadReconcileOptions,
): Promise<void> {
  if (scopes.length === 0) {
    return;
  }

  const accumulators: ScopePassAccumulators = {
    outcomes: [],
    migration: { rows: [], notices: [] },
  };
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
      migrateMcpEntries: opts.migrateMcpEntries,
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
  notifyMcpMigration(opts.ctx, opts.run, accumulators.migration);
  if (report.marketplaces.length > 0) {
    notifyPendingReport(opts.ctx, opts.run, report);
  }

  notifyScopeOutcomes(opts.ctx, opts.run, accumulators.outcomes);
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
 */
export function createLoadReconcile(
  reader: ReconcileStateReader,
  applyReconcile: (opts: ApplyReconcileOptions) => Promise<void>,
  env: SubagentChildEnv = process.env,
): (opts: LoadReconcileOptions) => Promise<void> {
  return async function loadReconcile(opts: LoadReconcileOptions): Promise<void> {
    const skipped = await warnOtherGenerations(reader, opts);
    if (isSubagentChild(env)) {
      await readOnlyPass(reader, without(SCOPES, skipped), {
        ...opts,
        migrateMcpEntries: NO_MCP_MOVE,
      });
      return;
    }

    await loadReconcileWithReader(reader, applyReconcile, opts, skipped);
  };
}
