import { locationsFor } from "../../persistence/locations.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { notify } from "../../shared/notification-dispatch.ts";
import { ownValue } from "../../shared/own-key.ts";
import { SCOPES } from "../../shared/types.ts";
import { runScopeIsolated } from "../reconcile/read-pass.ts";
import { otherGenerationScopes } from "../state-generation.ts";

import { RESET_APPLIED_CONTEXT } from "./reset.messaging.ts";
import { readOtherScopeClaims } from "./sweep.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, loadState } from "../../persistence/state-io.ts";
import type { ExtensionContext } from "../../platform/pi-api.ts";
import type { NotificationRun } from "../../shared/notification-run.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { PluginTransportContext } from "../github-transport.ts";
import type { BuiltinRegistrationStepInput } from "../mcp/builtin-registration-step.ts";
import type { PerEntryOutcome, PluginUninstalledOutcome } from "../reconcile/apply-outcomes.ts";
import type { ScopePassAccumulators } from "../reconcile/read-pass.ts";
import type { ApplyReconcileOptions } from "../reconcile/types.ts";
import type { EarlierStateView } from "./legacy/earlier-state.ts";
import type { SweepResult } from "./sweep.ts";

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

type SweptMarketplace = EarlierStateView["marketplaces"][number];

/** What a finished sweep read and kept. */
type SweptRecords = Extract<SweepResult, { readonly kind: "swept" }>;

// D-NBC-01: two scopes that both load sweep project first.
const SWEEP_ORDER: readonly Scope[] = ["project", "user"];

// D-NBC-01: the rebuilds run in the canonical scope order, user first.
const REBUILD_ORDER: readonly Scope[] = SCOPES;

/** The marketplace rows: `mp-added`, `mp-add-failed`, `mp-removed`, `mp-remove-failed`, `mp-remove-partial`. */
type MarketplaceRow = Extract<PerEntryOutcome, { readonly kind: `mp-${string}` }>;

function isMarketplaceRow(outcome: PerEntryOutcome): outcome is MarketplaceRow {
  return outcome.kind.startsWith("mp-");
}

/** The plugin rows: every `plugin-*` kind. */
type PluginRow = Extract<PerEntryOutcome, { readonly kind: `plugin-${string}` }>;

function isPluginRow(outcome: PerEntryOutcome): outcome is PluginRow {
  return outcome.kind.startsWith("plugin-");
}

/**
 * D-MB-10: brings Pi's built-in MCP registrations in line with the records on
 * disk. NFR-2: a failure goes to the debug log and stops nothing, as on the
 * load; the `/reload` the cascade asks for runs the resync again.
 */
async function resyncBuiltin(run: ResetRun): Promise<void> {
  try {
    await run.composition.resyncBuiltin({
      pi: run.composition.pi,
      ctx: run.opts.ctx,
      snapshot: run.opts.run,
    });
  } catch (err) {
    hookDebugLog(`MCP built-in resync skipped: ${errorMessage(err)}`, "mcp");
  }
}

/** The `marketplace/plugin` keys and the marketplaces that the scope's rows already name. */
function namedByRows(
  outcomes: readonly PerEntryOutcome[],
  scope: Scope,
): { readonly plugins: ReadonlySet<string>; readonly marketplaces: ReadonlySet<string> } {
  const plugins = new Set<string>();
  const marketplaces = new Set<string>();
  for (const outcome of outcomes) {
    if (outcome.scope !== scope) {
      continue;
    }

    if ("plugin" in outcome) {
      plugins.add(`${outcome.marketplace}/${outcome.plugin}`);
    } else if (isMarketplaceRow(outcome)) {
      marketplaces.add(outcome.marketplace);
    }
  }

  return { plugins, marketplaces };
}

/**
 * RST-07: a plugin the rebuild recorded that no row names is a dependency the
 * install step brought in; it gets one `installed` row marked
 * `dependency installed`.
 */
function pushDependencyRows(
  outcomes: PerEntryOutcome[],
  scope: Scope,
  rebuilt: ExtensionState,
  named: ReadonlySet<string>,
): void {
  for (const [marketplace, record] of Object.entries(rebuilt.marketplaces)) {
    for (const [plugin, pluginRecord] of Object.entries(record.plugins)) {
      if (!named.has(`${marketplace}/${plugin}`)) {
        outcomes.push({
          kind: "plugin-installed",
          scope,
          marketplace,
          plugin,
          version: pluginRecord.version,
          dependencies: [],
          dependencyInstalled: true,
        });
      }
    }
  }
}

/**
 * RST-07: the rows of what the reset removed for good. The rebuild reports
 * what it brings back; a plugin or a marketplace recorded before the sweep,
 * which the scope no longer records and which no row names, gets one
 * `uninstalled` or `removed` row here. The rebuilt maps are read by own key,
 * so a recorded name such as `constructor` names no prototype member.
 */
function pushRemovedRows(
  outcomes: PerEntryOutcome[],
  scope: Scope,
  swept: SweptRecords,
  rebuilt: Pick<ExtensionState, "marketplaces">,
  named: ReturnType<typeof namedByRows>,
): void {
  for (const marketplace of swept.view.marketplaces) {
    const kept = ownValue(rebuilt.marketplaces, marketplace.name);
    for (const plugin of marketplace.plugins) {
      const key = `${marketplace.name}/${plugin.name}`;
      if (ownValue(kept?.plugins, plugin.name) === undefined && !named.plugins.has(key)) {
        outcomes.push(uninstalledRow(scope, marketplace, plugin, swept.keptWorkflows));
      }
    }

    if (kept === undefined && !named.marketplaces.has(marketplace.name)) {
      outcomes.push({ kind: "mp-removed", scope, marketplace: marketplace.name });
    }
  }
}

/**
 * An earlier record may hold no version; its row then carries none. WISO-04:
 * the row says when the sweep left a workflow file of the plugin in place
 * (D-SI-02). A disabled record had no file to leave.
 */
function uninstalledRow(
  scope: Scope,
  marketplace: SweptMarketplace,
  plugin: SweptMarketplace["plugins"][number],
  keptWorkflows: ReadonlySet<string>,
): PluginUninstalledOutcome {
  const workflowKept = plugin.enabled && plugin.workflows.some((name) => keptWorkflows.has(name));
  return {
    kind: "plugin-uninstalled",
    scope,
    marketplace: marketplace.name,
    plugin: plugin.name,
    ...(plugin.version === undefined ? {} : { version: plugin.version }),
    ...(workflowKept && { workflowKept }),
  };
}

function sweptRows(
  scope: Scope,
  swept: SweptRecords,
): ReadonlyMap<string, PluginUninstalledOutcome> {
  const rows = new Map<string, PluginUninstalledOutcome>();
  for (const marketplace of swept.view.marketplaces) {
    for (const plugin of marketplace.plugins) {
      rows.set(
        plugin.name + "@" + marketplace.name,
        uninstalledRow(scope, marketplace, plugin, swept.keptWorkflows),
      );
    }
  }

  return rows;
}

/** RST-07: the rows the rebuild's own steps leave out, all read against the rows before them. */
function pushUnreportedRows(
  outcomes: PerEntryOutcome[],
  scope: Scope,
  swept: SweptRecords,
  rebuilt: ExtensionState,
): void {
  const named = namedByRows(outcomes, scope);
  pushDependencyRows(outcomes, scope, rebuilt, named.plugins);
  pushRemovedRows(outcomes, scope, swept, rebuilt, named);
}

/** Drops the hooks routing of every plugin the sweep removed, as `uninstall` does. */
function dropRoutes(
  hooksRouting: ResetRunOptions["hooksRouting"],
  scope: Scope,
  swept: EarlierStateView,
): void {
  for (const marketplace of swept.marketplaces) {
    for (const plugin of marketplace.plugins) {
      hooksRouting.removePluginConfigFromCache(scope, marketplace.name, plugin.name);
    }
  }

  hooksRouting.rebuildRoutingTables();
}

/**
 * Drops the completion cache of every marketplace the sweep removed, as
 * `marketplace remove` does. A failed drop goes to the debug log and stops
 * neither the other drops nor the reset (SCACHE-05).
 */
async function dropCompletionCaches(
  completionCache: ResetRunOptions["completionCache"],
  locations: ScopedLocations,
  swept: EarlierStateView,
): Promise<void> {
  for (const { name } of swept.marketplaces) {
    try {
      // eslint-disable-next-line no-await-in-loop -- each cache drop follows the sweep that removed its files
      const pluginCachePath = await locations.pluginCacheFile(name);
      // eslint-disable-next-line no-await-in-loop -- each cache drop follows the sweep that removed its files
      await completionCache.dropMarketplaceCache(pluginCachePath);
    } catch (err) {
      hookDebugLog(`post-reset cache drop failed: ${errorMessage(err)}`);
    }
  }
}

/**
 * D-NBC-03: runs apply's step code for the scope. D-SI-02: its steps read the
 * other claimants' workflow names with reset's own reader, as the sweep did, so
 * a record of an earlier release refuses no plugin the sweep removed (RST-06).
 */
async function rebuildScope(
  run: ResetRun,
  scope: Scope,
  rows?: ReadonlyMap<string, PluginUninstalledOutcome>,
): Promise<void> {
  const { opts } = run;
  await run.composition.rebuildScope(
    {
      ctx: opts.ctx,
      run: opts.run,
      cwd: opts.cwd,
      hooksRouting: opts.hooksRouting,
      completionCache: opts.completionCache,
      transportContext: run.transportContext,
      readWorkflowClaims: readOtherScopeClaims,
      ...(rows && { sweptPlugins: new Set(rows.keys()) }),
    },
    scope,
    run.accumulators,
  );
}

/** What a sweep that did not refuse leaves for the scope's rebuild. */
interface SweptScope {
  readonly scope: Scope;
  readonly locations: ScopedLocations;
  readonly result: SweepResult;
}

/**
 * D-NBC-01: sweeps one scope of a reset run. The sweep removes the scope's
 * records and files; a sweep that refuses has already pushed its row, so the
 * scope stops there and the next scope still runs (D-NBC-05, RST-08). After a
 * sweep that removed something, the session caches drop what it removed.
 */
async function sweepForRebuild(run: ResetRun, scope: Scope): Promise<SweptScope | undefined> {
  const { composition, opts, accumulators } = run;
  const locations = locationsFor(scope, opts.cwd);
  const result = await composition.sweepScope(locations, {
    cwd: opts.cwd,
    keepData: opts.keepData,
    outcomes: accumulators.outcomes,
    mcpConfigNotices: run.mcpConfigNotices,
  });
  if (result === undefined) {
    return undefined;
  }

  if (result.kind === "swept") {
    dropRoutes(opts.hooksRouting, scope, result.view);
    await dropCompletionCaches(opts.completionCache, locations, result.view);
  }

  return { scope, locations, result };
}

/**
 * D-NBC-01: rebuilds one swept scope. A sweep that left the scope untouched
 * leaves its config to the rebuild's read pass, which reports the config and
 * stops; the records it kept are not the rebuild's, so they get no rows.
 */
async function rebuildSwept(run: ResetRun, swept: SweptScope): Promise<void> {
  if (swept.result.kind !== "swept") {
    await rebuildScope(run, swept.scope);
    return;
  }

  const { result } = swept;
  const rows = sweptRows(swept.scope, result);
  await rebuildScope(run, swept.scope, rows);
  const { outcomes } = run.accumulators;
  for (const [index, change] of outcomes.entries()) {
    if (change.scope === swept.scope && change.kind === "plugin-key-changed") {
      const removed = rows.get(change.plugin + "@" + change.marketplace);
      if (removed) {
        outcomes[index] = { ...change, ...removed };
      }
    }
  }

  await runScopeIsolated(swept.scope, run.accumulators.outcomes, async () => {
    const rebuilt = await run.composition.loadState(swept.locations.extensionRoot);
    pushUnreportedRows(run.accumulators.outcomes, swept.scope, result, rebuilt);
  });
}

/**
 * ISO-05: a sweep whose recheck found the scope roots one store refuses the
 * whole run, so no scope is rebuilt: a rebuild would write the shared store.
 * Each scope swept before that refusal reports what it removed, as a rebuild
 * that brought nothing back would.
 */
function reportUnrebuilt(run: ResetRun, swept: readonly SweptScope[]): void {
  const { outcomes } = run.accumulators;
  for (const { scope, result } of swept) {
    if (result.kind === "swept") {
      pushRemovedRows(outcomes, scope, result, { marketplaces: {} }, namedByRows(outcomes, scope));
    }
  }
}

/**
 * D-NBC-01: every scope is swept before any scope is rebuilt, and the user
 * scope is rebuilt before the project scope. A project rebuild reads the user
 * scope's records, so it must find them swept or rebuilt, never in a shape
 * this release does not read. After the sweeps, the built-in MCP resync
 * unregisters the servers they removed.
 */
async function sweepThenRebuild(run: ResetRun, scopes: readonly Scope[]): Promise<void> {
  const swept: SweptScope[] = [];
  for (const scope of scopes) {
    // eslint-disable-next-line no-await-in-loop -- the sweeps run in turn, because a project sweep reads the user scope's records
    const result = await sweepForRebuild(run, scope);
    if (result !== undefined) {
      swept.push(result);
    }
  }

  if (swept.some(({ result }) => result.kind === "swept")) {
    await resyncBuiltin(run);
  }

  if (swept.some(({ result }) => result.kind === "roots-changed")) {
    reportUnrebuilt(run, swept);
    return;
  }

  for (const scope of REBUILD_ORDER) {
    const target = swept.find((entry) => entry.scope === scope);
    if (target !== undefined) {
      // eslint-disable-next-line no-await-in-loop -- the project rebuild reads the user scope, so the user scope rebuilds first
      await rebuildSwept(run, target);
    }
  }
}

/**
 * D-NBC-02 / DATA-01: the rows the run reports. `--keep-data` keeps every
 * plugin's data directory (`clearExtensionRoot`), so under the flag every
 * plugin row of the run says so, failed rows included; every other row is
 * reported as it is. A refused scope pushes only `invalid-block` rows, and an
 * untouched scope only config rows, so neither claims the flag. The flag is
 * set here, not where the rows are pushed, because apply's step code pushes
 * the rebuild's rows and must not learn it. The run's own outcomes stay as
 * they were.
 */
function reportedAccumulators(run: ResetRun): ScopePassAccumulators {
  if (!run.opts.keepData) {
    return run.accumulators;
  }

  return {
    outcomes: run.accumulators.outcomes.map((outcome) =>
      isPluginRow(outcome) ? { ...outcome, dataKept: true } : outcome,
    ),
    mcpLoadStepNotices: run.accumulators.mcpLoadStepNotices,
  };
}

/** Sends the run's one cascade under the `Reset` label; returns whether it was sent. */
function reportRun(run: ResetRun): boolean {
  return run.composition.reportPasses(
    { ctx: run.opts.ctx, run: run.opts.run },
    reportedAccumulators(run),
    { context: RESET_APPLIED_CONTEXT, mcpConfigNotices: run.mcpConfigNotices },
  );
}

/**
 * Runs the sweeps and the rebuilds. APPLYTHROW-01: a throw ends the run after
 * earlier steps have committed, so their rows and the `/reload` hint go out
 * before the throw reaches the caller.
 */
async function resetEachScope(run: ResetRun, scopes: readonly Scope[]): Promise<void> {
  try {
    await sweepThenRebuild(run, scopes);
  } catch (err) {
    reportRun(run);
    throw err;
  }
}

/**
 * GEN-02 / D-NBC-01: the scopes a reset runs on. A given scope runs alone, and
 * no generation is read. With no scope, the scopes whose `state.json` is of
 * another generation run, or both scopes when neither is. A read failure that
 * is not a generation error chooses no scope, because the probe ignores it.
 * When both are of another generation, the user scope sweeps first: the project
 * sweep refuses while the user scope's records do not load, so a user sweep
 * that fails leaves the project scope as it was.
 */
async function scopesToReset(
  read: ResetComposition["loadState"],
  opts: ResetRunOptions,
): Promise<readonly Scope[]> {
  if (opts.scope !== undefined) {
    return [opts.scope];
  }

  const others = await otherGenerationScopes(opts.cwd, { read });
  if (others.length === 0) {
    return SWEEP_ORDER;
  }

  return SCOPES.filter((scope) => others.some((other) => other.scope === scope));
}

/**
 * D-NBC-01 / RST-01: creates the reset operation. Given a scope, it resets that
 * scope alone. With no scope, it resets the scopes whose `state.json` is of
 * another generation (GEN-02), or both scopes when neither is. It sweeps each
 * scope (`scopesToReset` gives the order), then rebuilds the user scope, then the
 * project scope, through apply's step code; after the last rebuild, or the
 * step that throws, a second built-in MCP resync registers the rebuilt
 * servers. The run reports one cascade labelled `Reset`. The sweep may write
 * the missing `claude-plugins.json` from the records (RST-06). The rebuild
 * writes changed catalog keys (D-CPL5-09). This module writes no
 * config file and names no git surface: the rebuild port is its only path to
 * the network (RST-07, D-NBC-03).
 */
export function createResetScopes(composition: {
  readonly loadState: typeof loadState;
  readonly pi: BuiltinRegistrationStepInput["pi"];
  readonly resyncBuiltin: (input: BuiltinRegistrationStepInput) => Promise<void>;
  readonly sweepScope: (
    locations: ScopedLocations,
    options: {
      readonly cwd: string;
      readonly keepData: boolean;
      readonly outcomes: PerEntryOutcome[];
      readonly mcpConfigNotices: McpConfigNotice[];
    },
  ) => Promise<SweepResult | undefined>;
  readonly rebuildScope: (
    opts: ApplyReconcileOptions & {
      readonly transportContext: PluginTransportContext;
      readonly readWorkflowClaims: typeof readOtherScopeClaims;
      readonly sweptPlugins?: ReadonlySet<string>;
    },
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
    const scopes = await scopesToReset(composition.loadState, opts);
    const run: ResetRun = {
      composition,
      opts,
      accumulators: { outcomes: [], mcpLoadStepNotices: [] },
      mcpConfigNotices: [],
      // D-SG-18: one transport context, shared by every rebuild of the run.
      transportContext: composition.newTransportContext(),
    };

    try {
      await resetEachScope(run, scopes);
    } finally {
      // A scope that rebuilt before a later one threw still gets its servers
      // registered; `resyncBuiltin` never throws, so the error stays the one thrown.
      await resyncBuiltin(run);
    }

    // D-NBC-05: a run with no row at all says so once, as apply does. Reset
    // is never a load, so no load-origin check applies.
    if (!reportRun(run)) {
      notify(opts.ctx, opts.run, { kind: "reconcile-pending-empty", command: "reset" });
    }
  };
}
