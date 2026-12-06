// orchestrators/reset/sweep.ts
//
// RST-02 / RST-08 / D-NBC-05: removes every artifact the current build writes
// for one scope. The sweep takes the scope's lock before it reads or removes
// any file, and it validates what it reads before the first deletion. It
// removes `state.json` last, so a sweep that stops leaves the records, and
// the next `reset` sweeps again.

import { rm } from "node:fs/promises";
import path from "node:path";

import { unstageAllOwnedMcpServers } from "../../bridges/mcp/unstage.ts";
import {
  findLayerMarketplaceGaps,
  hasInvalidConfigLayer,
  loadMergedScopeConfig,
} from "../../persistence/config-merge.ts";
import { loadState } from "../../persistence/state-io.ts";
import { errorMessage } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";
import { classifyReadPassThrow } from "../reconcile/apply-outcomes.ts";

import {
  clearExtensionRoot,
  removeOwnedAgents,
  removeRecordedWorkflows,
} from "./sweep-removals.ts";

import type { ConfigLoadResult, ScopeConfig } from "../../persistence/config-io.ts";
import type { ScopeLoadOutcome } from "../../persistence/config-merge.ts";
import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { ContentReason, McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { PerEntryOutcome } from "../reconcile/apply-outcomes.ts";
import type { RemovalFailure } from "./sweep-removals.ts";

type SweepOptions = Parameters<typeof sweepScope>[1];

/**
 * What a sweep that did not refuse leaves: `swept` carries the state read
 * before its removals, and `untouched` means it removed nothing on purpose.
 */
export type SweepResult =
  { readonly kind: "swept"; readonly state: ExtensionState } | { readonly kind: "untouched" };

const UNTOUCHED: SweepResult = { kind: "untouched" };

const SWEEP_LABEL = "reset sweep";

// D-NBC-05: the remedy of a scope whose records have no config to rebuild from.
const MISSING_CONFIG_REMEDY =
  "claude-plugins.json is missing while state.json holds records; run /claude:plugin apply, which writes it from the records, then run /claude:plugin reset again";

/** One removal of the sweep, in the order D-NBC-05 fixes. */
type SweepStep = () => Promise<RemovalFailure | undefined>;

/**
 * Sweeps one scope. Returns `swept` when it ran to the end, `untouched` when
 * it removed nothing on purpose, and `undefined` when it refused or stopped,
 * with its row pushed to `options.outcomes`.
 */
export async function sweepScope(
  locations: ScopedLocations,
  options: {
    readonly keepData: boolean;
    readonly outcomes: PerEntryOutcome[];
    readonly mcpConfigNotices: McpConfigNotice[];
  },
): Promise<SweepResult | undefined> {
  try {
    // NFR-10: the removals trust the extension root as their boundary, so a
    // root, or a project `.pi`, that is a symbolic link refuses the scope
    // before anything follows it.
    await assertPathInside(sweepBoundary(locations), locations.extensionRoot, SWEEP_LABEL);
    if (!(await pathExists(locations.extensionRoot))) {
      return await sweepWithoutRoot(locations, options);
    }

    return await withExistingScopeLock(locations, (assertLockHeld) =>
      sweepLocked(locations, options, assertLockHeld),
    );
  } catch (error: unknown) {
    options.outcomes.push(
      failureRow(locations.scope, path.basename(locations.stateJsonPath), error),
    );
    return undefined;
  }
}

/** Where the scope's path check starts: the project's working directory, or the Pi agent directory. */
function sweepBoundary(locations: ScopedLocations): string {
  return locations.scope === "project" ? path.dirname(locations.scopeRoot) : locations.scopeRoot;
}

/**
 * RST-02: a scope with no extension root holds no records, but the agent files
 * and the `mcp-adapter.json` entries this extension wrote carry its markers, so
 * the sweep still removes them. The lock file lives in the root, and the lock
 * helper creates nothing; creating the root to lock it would leave a root the
 * scope did not have, so these two marker-checked removals run unlocked.
 */
async function sweepWithoutRoot(
  locations: ScopedLocations,
  options: SweepOptions,
): Promise<SweepResult | undefined> {
  if (configStopsReadPass(await loadMergedScopeConfig(locations))) {
    return UNTOUCHED;
  }

  return runSteps(options.outcomes, locations.scope, emptyState(), [
    () => removeOwnedMcpEntries(locations, options.mcpConfigNotices),
    () => removeOwnedAgents(locations.agentsDir),
  ]);
}

async function sweepLocked(
  locations: ScopedLocations,
  options: SweepOptions,
  assertLockHeld: () => void,
): Promise<SweepResult | undefined> {
  const state = await loadState(locations.extensionRoot, { persistMigration: false });
  // RST-07: the config is read only through the merged loader. The read pass
  // would run the MIG-01 first-run write, and the sweep writes no config.
  const config = await loadMergedScopeConfig(locations);
  if (config.base.status === "absent" && Object.keys(state.marketplaces).length > 0) {
    options.outcomes.push(
      failureRow(
        locations.scope,
        path.basename(locations.baseConfigJsonPath),
        new Error(MISSING_CONFIG_REMEDY),
        "not found",
      ),
    );
    return undefined;
  }

  // An invalid layer or a layer gap stops the rebuild's read pass, which
  // reports the config as `apply` does, so the sweep removes nothing.
  if (configStopsReadPass(config)) {
    return UNTOUCHED;
  }

  return runSteps(options.outcomes, locations.scope, state, [
    () => removeOwnedMcpEntries(locations, options.mcpConfigNotices),
    () => removeRecordedWorkflows(locations, state),
    () => removeOwnedAgents(locations.agentsDir),
    () => clearExtensionRoot(locations, options.keepData),
    async () => {
      assertLockHeld();
      await rm(locations.stateJsonPath, { force: true });
      return undefined;
    },
  ]);
}

/** Runs the removals in order; the first failure pushes its row and stops the sweep. */
async function runSteps(
  outcomes: PerEntryOutcome[],
  scope: Scope,
  state: ExtensionState,
  steps: readonly SweepStep[],
): Promise<SweepResult | undefined> {
  for (const step of steps) {
    // eslint-disable-next-line no-await-in-loop -- D-NBC-05: each removal finishes before the next, and state.json goes last
    const failure = await step();
    if (failure !== undefined) {
      outcomes.push(failureRow(scope, failure.basename, failure.error));
      return undefined;
    }
  }

  return { kind: "swept", state };
}

/**
 * RST-02 / AFILE-02: the first removal. Every owner's markers are checked
 * before the file's first write, so an unreadable or malformed file refuses
 * the scope before any other file changes (D-NBC-05).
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
function failureRow(
  scope: Scope,
  basename: string,
  error: unknown,
  reason: ContentReason = classifyReadPassThrow(error),
): PerEntryOutcome {
  return {
    kind: "invalid-block",
    scope,
    basename,
    reason,
    cause: new Error(redactAbsolutePaths(errorMessage(error))),
  };
}

function emptyState(): ExtensionState {
  return { schemaVersion: 3, marketplaces: {} };
}
