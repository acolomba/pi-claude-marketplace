// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)
import { locationsFor } from "../../persistence/locations.ts";

import { RESET_APPLIED_CONTEXT } from "./reset.messaging.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, loadState } from "../../persistence/state-io.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { PluginTransportContext } from "../github-transport.ts";
import type { BuiltinRegistrationStepInput } from "../mcp/builtin-registration-step.ts";
import type { PerEntryOutcome } from "../reconcile/apply-outcomes.ts";
import type { ScopePassAccumulators } from "../reconcile/read-pass.ts";
import type { ApplyReconcileOptions } from "../reconcile/types.ts";

type ResetComposition = Parameters<typeof createResetScopes>[0];
type ResetRunOptions = Parameters<ReturnType<typeof createResetScopes>>[0];

/** What every scope of one reset run shares. */
interface ResetRun {
  readonly composition: ResetComposition;
  readonly opts: ResetRunOptions;
  readonly accumulators: ScopePassAccumulators;
  readonly mcpConfigNotices: McpConfigNotice[];
  readonly transportContext: PluginTransportContext;
}

/** D-MB-10: brings Pi's built-in MCP registrations in line with the records on disk. */
async function resyncBuiltin(run: ResetRun): Promise<void> {
  await run.composition.resyncBuiltin({
    pi: run.composition.pi,
    ctx: run.opts.ctx,
    snapshot: run.opts.run,
  });
}

/** Drops the hooks routing of every plugin the sweep removed, as `uninstall` does. */
function dropRoutes(
  hooksRouting: ResetRunOptions["hooksRouting"],
  scope: Scope,
  swept: ExtensionState,
): void {
  for (const [marketplace, record] of Object.entries(swept.marketplaces)) {
    for (const plugin of Object.keys(record.plugins)) {
      hooksRouting.removePluginConfigFromCache(scope, marketplace, plugin);
    }
  }

  hooksRouting.rebuildRoutingTables();
}

/** Drops the completion caches of every marketplace the sweep removed, as `marketplace remove` does. */
async function dropCompletionCaches(
  completionCache: ResetRunOptions["completionCache"],
  locations: ScopedLocations,
  scope: Scope,
  swept: ExtensionState,
): Promise<void> {
  for (const marketplace of Object.keys(swept.marketplaces)) {
    // eslint-disable-next-line no-await-in-loop -- each cache drop follows the sweep that removed its files
    const pluginCachePath = await locations.pluginCacheFile(marketplace);
    // eslint-disable-next-line no-await-in-loop -- each cache drop follows the sweep that removed its files
    await completionCache.dropMarketplaceCache(pluginCachePath, scope, marketplace);
  }

  await completionCache.invalidateMarketplaceNames(locations.marketplaceNamesCacheFile, scope);
}

/**
 * D-NBC-01: one scope of a reset run. The sweep removes the scope's records and
 * files; a sweep that refuses has already pushed its row, so the scope stops
 * there and the next scope still runs (D-NBC-05, RST-08). Otherwise the session
 * caches drop what the sweep removed, the built-in MCP resync unregisters its
 * servers, and the rebuild runs apply's step code for the scope (D-NBC-03).
 */
async function resetScope(run: ResetRun, scope: Scope): Promise<void> {
  const { composition, opts, accumulators } = run;
  const locations = locationsFor(scope, opts.cwd);
  const swept = await composition.sweepScope(locations, {
    keepData: opts.keepData,
    outcomes: accumulators.outcomes,
    mcpConfigNotices: run.mcpConfigNotices,
  });
  if (swept === undefined) {
    return;
  }

  dropRoutes(opts.hooksRouting, scope, swept);
  await dropCompletionCaches(opts.completionCache, locations, scope, swept);
  await resyncBuiltin(run);
  await composition.rebuildScope(
    {
      ctx: opts.ctx,
      run: opts.run,
      cwd: opts.cwd,
      hooksRouting: opts.hooksRouting,
      completionCache: opts.completionCache,
      transportContext: run.transportContext,
    },
    scope,
    accumulators,
  );
}

/**
 * D-NBC-01 / RST-01: creates the reset operation. It runs the project scope,
 * then the user scope, or only the scope it is given. Each scope is swept, then
 * rebuilt through apply's step code; after the last scope a second built-in
 * MCP resync registers the rebuilt servers. The run reports one cascade
 * labelled `Reset`. The module writes no config file and names no git
 * surface: the rebuild port is its only path to the network (RST-07,
 * D-NBC-03).
 */
export function createResetScopes(composition: {
  readonly loadState: typeof loadState;
  readonly pi: BuiltinRegistrationStepInput["pi"];
  readonly resyncBuiltin: (input: BuiltinRegistrationStepInput) => Promise<void>;
  readonly sweepScope: (
    locations: ScopedLocations,
    options: {
      readonly keepData: boolean;
      readonly outcomes: PerEntryOutcome[];
      readonly mcpConfigNotices: McpConfigNotice[];
    },
  ) => Promise<ExtensionState | undefined>;
  readonly rebuildScope: (
    opts: ApplyReconcileOptions & { readonly transportContext: PluginTransportContext },
    scope: Scope,
    accumulators: ScopePassAccumulators,
  ) => Promise<void>;
  readonly reportPasses: (
    opts: Pick<ApplyReconcileOptions, "ctx" | "run">,
    accumulators: ScopePassAccumulators,
    extras: {
      readonly context: typeof RESET_APPLIED_CONTEXT;
      readonly mcpConfigNotices: readonly McpConfigNotice[];
    },
  ) => boolean;
  readonly newTransportContext: () => PluginTransportContext;
}): (opts: {
  readonly ctx: ExtensionContext;
  readonly run: NotificationRun;
  readonly cwd: string;
  readonly hooksRouting: ApplyReconcileOptions["hooksRouting"];
  readonly completionCache: ApplyReconcileOptions["completionCache"];
  readonly scope?: Scope;
  readonly keepData: boolean;
}) => Promise<void> {
  return async function resetScopes(opts): Promise<void> {
    const scopes: readonly Scope[] = opts.scope === undefined ? ["project", "user"] : [opts.scope];
    const run: ResetRun = {
      composition,
      opts,
      accumulators: { outcomes: [], migration: { rows: [], notices: [] } },
      mcpConfigNotices: [],
      // D-SG-18: one transport context, shared by every rebuild of the run.
      transportContext: composition.newTransportContext(),
    };

    for (const scope of scopes) {
      // eslint-disable-next-line no-await-in-loop -- the project scope finishes before the user scope, as apply runs them
      await resetScope(run, scope);
    }

    await resyncBuiltin(run);
    composition.reportPasses({ ctx: opts.ctx, run: opts.run }, run.accumulators, {
      context: RESET_APPLIED_CONTEXT,
      mcpConfigNotices: run.mcpConfigNotices,
    });
  };
}
