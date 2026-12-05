// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)
// orchestrators/reset/sweep.ts
//
// RST-02 / RST-08 / D-NBC-05: removes every artifact the current build writes
// for one scope. The sweep takes the scope's lock before it reads or removes
// any file, and it validates what it reads before the first deletion. It
// removes `state.json` last, so a sweep that stops leaves the records, and
// the next `reset` sweeps again.

import { rm } from "node:fs/promises";
import path from "node:path";

import { loadState } from "../../persistence/state-io.ts";
import { errorMessage } from "../../shared/errors.ts";
import { pathExists } from "../../shared/fs-utils.ts";
import { redactAbsolutePaths } from "../../shared/redact-absolute-paths.ts";
import { withExistingScopeLock } from "../../transaction/with-state-guard.ts";
import { classifyReadPassThrow } from "../reconcile/apply-outcomes.ts";

import { clearExtensionRoot } from "./sweep-removals.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { McpConfigNotice } from "../../shared/notification-types.ts";
import type { Scope } from "../../shared/types.ts";
import type { PerEntryOutcome } from "../reconcile/apply-outcomes.ts";
import type { RemovalFailure } from "./sweep-removals.ts";

type SweepOptions = Parameters<typeof sweepScope>[1];

/** One removal of the sweep, in the order D-NBC-05 fixes. */
type SweepStep = () => Promise<RemovalFailure | undefined>;

/**
 * Sweeps one scope. Returns the state read before the sweep when it ran to the
 * end, an empty state when it removed nothing on purpose, and `undefined` when
 * it refused or stopped, with its row pushed to `options.outcomes`.
 */
export async function sweepScope(
  locations: ScopedLocations,
  options: {
    readonly keepData: boolean;
    readonly outcomes: PerEntryOutcome[];
    readonly mcpConfigNotices: McpConfigNotice[];
  },
): Promise<ExtensionState | undefined> {
  try {
    // A scope with no extension root holds no records, and the lock helper
    // creates nothing, so the sweep takes no lock and creates no root.
    if (!(await pathExists(locations.extensionRoot))) {
      return emptyState();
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

async function sweepLocked(
  locations: ScopedLocations,
  options: SweepOptions,
  assertLockHeld: () => void,
): Promise<ExtensionState | undefined> {
  const state = await loadState(locations.extensionRoot, { persistMigration: false });
  const steps: readonly SweepStep[] = [
    () => clearExtensionRoot(locations, options.keepData),
    async () => {
      assertLockHeld();
      await rm(locations.stateJsonPath, { force: true });
      return undefined;
    },
  ];
  for (const step of steps) {
    // eslint-disable-next-line no-await-in-loop -- D-NBC-05: each removal finishes before the next, and state.json goes last
    const failure = await step();
    if (failure !== undefined) {
      options.outcomes.push(failureRow(locations.scope, failure.basename, failure.error));
      return undefined;
    }
  }

  return state;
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

function emptyState(): ExtensionState {
  return { schemaVersion: 3, marketplaces: {} };
}
