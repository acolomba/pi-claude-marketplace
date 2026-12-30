// orchestrators/reset/sweep.ts
//
// RST-02 / RST-08 / D-NBC-05: removes every artifact the current build writes
// for one scope. The sweep takes the scope's lock before it reads or removes
// any file, and it validates what it reads before the first deletion. It reads
// `state.json` with reset's own tolerant reader, so it also reads what an
// earlier release wrote (RST-06). When the base config is absent and the
// records name something to declare, it writes `claude-plugins.json` from
// them once, before its first removal. It never runs the reconcile read pass,
// and it reads the config only through the merged loader. It removes
// the installation records last, so a sweep that stops can run again.
// A scope that remembers declined dependencies keeps those keys (D-CPL5-07).

import { rm } from "node:fs/promises";
import path from "node:path";

import { checkOwnedMcpServers, unstageAllOwnedMcpServers } from "../../bridges/mcp/unstage.ts";
import { loadConfig, saveConfig } from "../../persistence/config-io.ts";
import {
  findLayerMarketplaceGaps,
  hasInvalidConfigLayer,
  loadMergedScopeConfig,
} from "../../persistence/config-merge.ts";
import { locationsFor } from "../../persistence/locations.ts";
import { scopeRootsRelation } from "../../persistence/scope-roots.ts";
import { DEFAULT_STATE, loadState, saveState } from "../../persistence/state-io.ts";
import { workflowDirsRelation } from "../../persistence/workflow-dirs.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import {
  errorMessage,
  ScopeRootsChangedError,
  UserRecordUnreadableError,
} from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";
import { classifyReadPassThrow } from "../reconcile/apply-outcomes.ts";
import { leftoverWorkflowsOf, requireWorkflowKeep } from "../workflow-claims.ts";

import { configFromEarlierState, readEarlierState } from "./legacy/earlier-state.ts";
import { removeFormerWorkflows } from "./legacy/former-workflows.ts";
import { readLegacyMcpJson, removeLegacyMcpJsonEntries } from "./legacy/mcp-json.ts";
import {
  clearExtensionRoot,
  removeOwnedAgents,
  removeRecordedWorkflows,
} from "./sweep-removals.ts";

import type { McpConfigDoc } from "../../bridges/mcp/adapter-doc.ts";
import type { ConfigLoadResult, ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopeLoadOutcome } from "../../persistence/config-merge.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ScopeRootsRelation } from "../../persistence/scope-roots.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { PerEntryOutcome } from "../reconcile/apply-outcomes.ts";
import type { WorkflowClaims } from "../workflow-claims.ts";
import type { EarlierStateView } from "./legacy/earlier-state.ts";
import type { RemovalFailure } from "./sweep-removals.ts";

type SweepOptions = Parameters<typeof sweepScope>[1];

/** How the scope roots of a working folder relate (D-SI-01). */
type RelateScopeRoots = NonNullable<Parameters<typeof sweepScope>[2]>;

/**
 * What a sweep leaves: `swept` carries the records read before its removals and
 * the names of the recorded workflows whose files it kept for the other scope
 * (WISO-04), `untouched` means it removed nothing on purpose, and
 * `roots-changed` means its recheck found the scope roots one store and refused
 * the scope, with its row pushed (ISO-05).
 */
export type SweepResult =
  | {
      readonly kind: "swept";
      readonly view: EarlierStateView;
      readonly keptWorkflows: ReadonlySet<string>;
    }
  | { readonly kind: "untouched" }
  | { readonly kind: "roots-changed" };

const UNTOUCHED: SweepResult = { kind: "untouched" };

const ROOTS_CHANGED: SweepResult = { kind: "roots-changed" };

// What a scope with no `state.json` records.
const EMPTY_VIEW: EarlierStateView = { marketplaces: [], workflowNames: [] };

const SWEEP_LABEL = "reset sweep";

/** One removal of the sweep, in the order D-NBC-05 fixes. */
type SweepStep = () => Promise<RemovalFailure | undefined>;

/** The legacy `mcp.json` as read; no document means no marked entry. */
interface LegacyMcpRead {
  readonly document: McpConfigDoc | undefined;
}

/**
 * Sweeps one scope. Returns `swept` when it ran to the end, `untouched` when
 * it removed nothing on purpose, `roots-changed` when its recheck refused it,
 * and `undefined` when it refused or stopped for another reason, with its row
 * pushed to `options.outcomes` in both refusals. `options.cwd` is the reset's
 * working folder, whose scope roots the sweep checks again (ISO-05).
 * `options.relateWorkflowDirs` says whether the two scopes save their workflows
 * in one folder (D-SI-02).
 */
export async function sweepScope(
  locations: ScopedLocations,
  options: {
    readonly cwd: string;
    readonly keepData: boolean;
    readonly outcomes: PerEntryOutcome[];
    readonly mcpConfigNotices: McpConfigNotice[];
    readonly relateWorkflowDirs?: typeof workflowDirsRelation;
  },
  relate: (cwd: string) => Promise<ScopeRootsRelation> = scopeRootsRelation,
): Promise<SweepResult | undefined> {
  try {
    // NFR-10: the removals trust the extension root as their boundary, so a
    // root, or a project `.pi`, that is a symbolic link refuses the scope
    // before anything follows it.
    await assertPathInside(sweepBoundary(locations), locations.extensionRoot, SWEEP_LABEL);
    if (!(await pathExists(locations.extensionRoot))) {
      return await sweepWithoutRoot(locations, options, relate);
    }

    return await withExistingScopeLock(locations, (assertLockHeld) =>
      sweepLocked(locations, options, assertLockHeld, relate),
    );
  } catch (error: unknown) {
    options.outcomes.push(
      failureRow(locations.scope, path.basename(locations.stateJsonPath), error),
    );
    return error instanceof ScopeRootsChangedError ? ROOTS_CHANGED : undefined;
  }
}

/** Where the scope's path check starts: the project's working directory, or the Pi agent directory. */
function sweepBoundary(locations: ScopedLocations): string {
  return locations.scope === "project" ? path.dirname(locations.scopeRoot) : locations.scopeRoot;
}

/**
 * RST-02 / RST-05: a scope with no extension root holds no records, but the
 * agent files and the `mcp-adapter.json` and `mcp.json` entries this extension
 * wrote carry its markers, so the sweep still removes them. The lock file
 * lives in the root, and the lock helper creates nothing; creating the root to
 * lock it would leave a root the scope did not have, so these marker-checked
 * removals run unlocked.
 */
async function sweepWithoutRoot(
  locations: ScopedLocations,
  options: SweepOptions,
  relate: RelateScopeRoots,
): Promise<SweepResult | undefined> {
  // ISO-05: with no lock to take, the roots are checked again here, before
  // the config read and the first marker-checked removal.
  await recheckScopeRoots(options.cwd, relate);
  if (configStopsReadPass(await loadMergedScopeConfig(locations))) {
    return UNTOUCHED;
  }

  const legacyMcp = await readLegacyMcp(locations, options.outcomes);
  if (legacyMcp === undefined) {
    return undefined;
  }

  const swept = await runSteps(options.outcomes, locations.scope, [
    () => removeOwnedMcpEntries(locations, options.mcpConfigNotices),
    () => removeMarkedMcpJsonEntries(locations, legacyMcp.document, options.mcpConfigNotices),
    () => removeOwnedAgents(locations.agentsDir),
  ]);
  return swept ? { kind: "swept", view: EMPTY_VIEW, keptWorkflows: new Set() } : undefined;
}

async function sweepLocked(
  locations: ScopedLocations,
  options: SweepOptions,
  assertLockHeld: () => void,
  relate: RelateScopeRoots,
): Promise<SweepResult | undefined> {
  // ISO-05: the command gate checked the roots before the command ran. This
  // check runs under the lock, before the first read and the first write, so
  // roots that became one folder since then refuse the scope unchanged.
  await recheckScopeRoots(options.cwd, relate);
  // D-NBC-05: a record the reader refuses throws to `sweepScope`, which
  // reports it before anything is written or removed.
  const view = (await readEarlierState(locations.stateJsonPath)) ?? EMPTY_VIEW;
  // RST-07: the config is read only through the merged loader, never through
  // the reconcile read pass.
  const config = await loadMergedScopeConfig(locations);
  const projection = projectedConfig(config, view);
  // An invalid layer or a layer gap stops the rebuild's read pass, which
  // reports the config as `apply` does, so the sweep removes nothing.
  if (projection === undefined && configStopsReadPass(config)) {
    return UNTOUCHED;
  }

  // RST-05 / D-NBC-05: `mcp.json` and `mcp-adapter.json` are checked before
  // the config write, so a file of either that the sweep would refuse leaves
  // the scope as it was. A removal that fails later keeps the written config.
  const legacyMcp = await readLegacyMcp(locations, options.outcomes);
  if (legacyMcp === undefined || !(await checkAdapterMarkers(locations, options.outcomes))) {
    return undefined;
  }

  // WISO-04 / D-SI-02: in a shared workflow folder, a name the other scope
  // claims is that scope's file too, so the sweep leaves it in place. While a
  // claimant's record cannot be read, this throws to `sweepScope` before the
  // first write: a sweep would remove every plugin with workflows, and the
  // rebuild could place none of them again.
  const relateDirs = options.relateWorkflowDirs ?? workflowDirsRelation;
  const keptWorkflows = await requireWorkflowKeep(
    { cwd: options.cwd, scope: locations.scope, names: view.workflowNames, unchanged: "scope" },
    relateDirs,
    readOtherScopeClaims,
  );
  if (locations.scope === "project" && declaresPlugins(config, projection)) {
    await requireUserRecords(options.cwd);
  }

  if (projection !== undefined) {
    if (!(await writeConfigFromRecords(locations, projection, options.outcomes, assertLockHeld))) {
      return undefined;
    }

    // RST-07 / LAYER-06: the base config now on disk stays the source of
    // truth, and the rebuild's read pass reports a gap it still leaves.
    if (configStopsReadPass(await loadMergedScopeConfig(locations))) {
      return UNTOUCHED;
    }
  }

  // WISO-06: a disabled record has a file only when an enable stopped early.
  const disabledWorkflows = disabledWorkflowsOf(view);
  const leftoverWorkflows = await leftoverWorkflowsOf(
    options.cwd,
    locations.scope,
    disabledWorkflows,
    relateDirs,
    readOtherScopeClaims,
  );
  const swept = await runSteps(options.outcomes, locations.scope, [
    () => removeOwnedMcpEntries(locations, options.mcpConfigNotices),
    () => removeMarkedMcpJsonEntries(locations, legacyMcp.document, options.mcpConfigNotices),
    () =>
      removeRecordedWorkflows(
        locations,
        [...view.workflowNames, ...leftoverWorkflows],
        keptWorkflows,
      ),
    // RST-05: no other scope ever saved in the former directory.
    () => removeFormerWorkflows(locations, [...view.workflowNames, ...disabledWorkflows]),
    () => removeOwnedAgents(locations.agentsDir),
    () => clearExtensionRoot(locations, options.keepData),
    async () => {
      assertLockHeld();
      if (view.declinedOptionalDependencies === undefined) {
        await rm(locations.stateJsonPath, { force: true });
      } else {
        await saveState(locations.extensionRoot, {
          ...DEFAULT_STATE,
          declinedOptionalDependencies: [...view.declinedOptionalDependencies],
        });
      }

      return undefined;
    },
  ]);
  return swept ? { kind: "swept", view, keptWorkflows } : undefined;
}

/** Whether the rebuild has a plugin to install, from the configs or from the one the records give. */
function declaresPlugins(config: ScopeLoadOutcome, projection: ScopeConfig | undefined): boolean {
  return [config.merged.plugins, projection?.plugins ?? {}].some(
    (plugins) => Object.keys(plugins).length > 0,
  );
}

/**
 * D-NBC-01: throws `UserRecordUnreadableError` unless the user scope's records
 * load. A project install reads them with `loadState`, so the sweep asks that
 * same reader, not reset's own. A missing `state.json` loads as no records.
 */
async function requireUserRecords(cwd: string): Promise<void> {
  try {
    await loadState(locationsFor("user", cwd).extensionRoot);
  } catch (error: unknown) {
    hookDebugLog(`project reset refused, user scope records: ${errorMessage(error)}`);
    throw new UserRecordUnreadableError();
  }
}

/** The workflows that the disabled records of `view` keep by name (ENBL-18). */
function disabledWorkflowsOf(view: EarlierStateView): readonly string[] {
  return view.marketplaces.flatMap(({ plugins }) =>
    plugins.filter(({ enabled }) => !enabled).flatMap(({ workflows }) => workflows),
  );
}

/**
 * WISO-04: the workflows the scope other than `scope` claims. It reads them
 * with reset's own reader, because that scope can be of another generation,
 * which `loadState` refuses. A missing `state.json` claims no names, and one
 * the reader refuses is `unreadable`. The sweep and the rebuild after it both
 * ask it, so the rebuild refuses no plugin that the sweep could judge.
 */
export async function readOtherScopeClaims(cwd: string, scope: Scope): Promise<WorkflowClaims> {
  const other = locationsFor(scope === "user" ? "project" : "user", cwd);
  try {
    const view = (await readEarlierState(other.stateJsonPath)) ?? EMPTY_VIEW;
    return { kind: "read", names: new Set(view.workflowNames) };
  } catch (error: unknown) {
    hookDebugLog(
      `workflow claims of the ${other.scope} scope: ${errorMessage(error)}`,
      "workflows",
    );
    return { kind: "unreadable" };
  }
}

/**
 * ISO-05 / D-SI-01: throws `ScopeRootsChangedError` unless the scope roots of
 * `cwd` are two folders. A folder can become the Pi agent folder between the
 * command gate and the sweep; `sweepScope` turns the throw into the scope's
 * one failed row and `roots-changed`, and the reset rebuilds no scope.
 */
async function recheckScopeRoots(cwd: string, relate: RelateScopeRoots): Promise<void> {
  const relation = await relate(cwd);
  if (relation.kind !== "distinct") {
    throw new ScopeRootsChangedError(relation.kind);
  }
}

/**
 * Runs the removals in order and returns whether all of them finished; the
 * first failure pushes its row and stops the sweep.
 */
async function runSteps(
  outcomes: PerEntryOutcome[],
  scope: Scope,
  steps: readonly SweepStep[],
): Promise<boolean> {
  for (const step of steps) {
    // eslint-disable-next-line no-await-in-loop -- D-NBC-05: each removal finishes before the next, and state.json goes last
    const failure = await step();
    if (failure !== undefined) {
      outcomes.push(failureRow(scope, failure.basename, failure.error));
      return false;
    }
  }

  return true;
}

/**
 * RST-06: the base config the records give, only when the base config is
 * absent and the local one is not invalid. An existing base config, valid or
 * not, is the user's; the rebuild's read pass reports an invalid one. An
 * empty projection is none (FIX-02).
 */
function projectedConfig(
  config: ScopeLoadOutcome,
  view: EarlierStateView,
): ScopeConfig | undefined {
  if (config.base.status !== "absent" || config.local.status === "invalid") {
    return undefined;
  }

  return configFromEarlierState(view, validConfigOf(config.local));
}

/**
 * RST-06: writes `claude-plugins.json` and pushes its `config-written` row, or
 * pushes the failure row of the write. Returns whether the sweep goes on.
 * Like the state guards before they save, it first checks that the lock is
 * still held. RST-07: a base config that appeared after the sweep read the
 * configs is the user's, so it is kept, and the sweep goes on as for a scope
 * that had one.
 */
async function writeConfigFromRecords(
  locations: ScopedLocations,
  projection: ScopeConfig,
  outcomes: PerEntryOutcome[],
  assertLockHeld: () => void,
): Promise<boolean> {
  assertLockHeld();
  if ((await loadConfig(locations.baseConfigJsonPath)).status !== "absent") {
    return true;
  }

  const basename = path.basename(locations.baseConfigJsonPath);
  try {
    await saveConfig(locations.baseConfigJsonPath, projection, locations.scopeRoot);
  } catch (error: unknown) {
    outcomes.push(failureRow(locations.scope, basename, error));
    return false;
  }

  outcomes.push({ kind: "config-written", scope: locations.scope, basename });
  return true;
}

/**
 * RST-02 / AFILE-02: runs the first removal's refusal check of
 * `mcp-adapter.json` with no write. A refusal pushes its row and returns
 * `false`.
 */
async function checkAdapterMarkers(
  locations: ScopedLocations,
  outcomes: PerEntryOutcome[],
): Promise<boolean> {
  try {
    await checkOwnedMcpServers(locations);
    return true;
  } catch (error: unknown) {
    outcomes.push(failureRow(locations.scope, path.basename(locations.mcpAdapterJsonPath), error));
    return false;
  }
}

/**
 * RST-02 / AFILE-02: the first removal. Every owner's markers are checked
 * before the file's first write, so an unreadable or malformed file refuses
 * the scope before this step changes any file (D-NBC-05).
 */
async function removeOwnedMcpEntries(
  locations: ScopedLocations,
  notices: McpConfigNotice[],
): Promise<RemovalFailure | undefined> {
  try {
    const removal = await unstageAllOwnedMcpServers(locations);
    notices.push(...removal.notices);
    return undefined;
  } catch (error: unknown) {
    return { basename: path.basename(locations.mcpAdapterJsonPath), error };
  }
}

/**
 * RST-05: reads the scope's `mcp.json`, which releases before 0.20 wrote
 * plugin servers into. A refusal pushes its row and returns `undefined`.
 */
async function readLegacyMcp(
  locations: ScopedLocations,
  outcomes: PerEntryOutcome[],
): Promise<LegacyMcpRead | undefined> {
  try {
    return { document: await readLegacyMcpJson(locations.mcpJsonPath) };
  } catch (error: unknown) {
    outcomes.push(failureRow(locations.scope, path.basename(locations.mcpJsonPath), error));
    return undefined;
  }
}

/**
 * RST-05 / AFILE-04: removes the marked `mcp.json` entries, right after the
 * `mcp-adapter.json` ones, and keeps every entry of the user's.
 */
async function removeMarkedMcpJsonEntries(
  locations: ScopedLocations,
  document: McpConfigDoc | undefined,
  notices: McpConfigNotice[],
): Promise<RemovalFailure | undefined> {
  if (document === undefined) {
    return undefined;
  }

  try {
    notices.push(
      ...(await removeLegacyMcpJsonEntries(locations.mcpJsonPath, document, locations.scope)),
    );
    return undefined;
  } catch (error: unknown) {
    return { basename: path.basename(locations.mcpJsonPath), error };
  }
}

function configStopsReadPass(config: ScopeLoadOutcome): boolean {
  return (
    hasInvalidConfigLayer(config) ||
    findLayerMarketplaceGaps(validConfigOf(config.base), validConfigOf(config.local)).length > 0
  );
}

function validConfigOf(result: ConfigLoadResult): ScopeConfig {
  return result.status === "valid" ? result.config : {};
}

/** The row a refused or stopped scope gets; its cause names no absolute path. */
function failureRow(scope: Scope, basename: string, error: unknown): PerEntryOutcome {
  return {
    kind: "invalid-block",
    scope,
    basename,
    reason: classifyReadPassThrow(error),
    cause: new Error(redactAbsolutePaths(errorMessage(error))),
  };
}
