// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)
// orchestrators/reset/sweep-removals.ts
//
// RST-02: the per-kind removals of the reset sweep. Each removal stops at its
// first failure and returns it, so the sweep reports one row and leaves
// `state.json` for the next run (D-NBC-05).

import { readdir, rm } from "node:fs/promises";
import path from "node:path";

import { isOwnedAgentFile } from "../../bridges/agents/marker.ts";
import { unstagePluginWorkflows } from "../../bridges/workflows/index.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState } from "../../persistence/state-io.ts";
import type { Dirent } from "node:fs";

/** The entry a removal could not remove, and why. */
export interface RemovalFailure {
  readonly basename: string;
  readonly error: unknown;
}

const SWEEP_LABEL = "reset sweep";

// SG-PRC-03: every git command without a working directory runs in this
// directory, so a sweep never removes it from under a running command.
const GIT_NEUTRAL_DIRECTORY = "git-neutral";

// D-NBC-02: live sessions keep their hook env files, their saved hook output,
// and the async-rewake records here, so the sweep keeps it with or without
// `keepData`.
const SHARED_DATA_DIRECTORY = "_shared";

/**
 * WLIF-01: removes the workflow envelopes the records name, each name once. A
 * workflow carries no marker, so its recorded name is its only ownership
 * claim, and a workflow no record names keeps its bytes.
 */
export async function removeRecordedWorkflows(
  locations: ScopedLocations,
  state: ExtensionState,
): Promise<RemovalFailure | undefined> {
  const names = recordedWorkflowNames(state);
  const [firstName] = names;
  if (firstName === undefined) {
    return undefined;
  }

  try {
    const { failed } = await unstagePluginWorkflows({ locations, previousWorkflowNames: names });
    return workflowFailure(failed);
  } catch (error: unknown) {
    // NFR-10: the bridge throws only a containment refusal of a recorded name.
    return { basename: firstName, error };
  }
}

/**
 * AG-5: removes each regular file of the agents directory that carries the
 * generated basename prefix and a marker. Any other file is the user's and
 * keeps its bytes.
 */
export async function removeOwnedAgents(agentsDir: string): Promise<RemovalFailure | undefined> {
  return removeListed({
    directory: agentsDir,
    removes: (entry) => entry.isFile(),
    remove: removeIfOwnedAgent,
  });
}

/**
 * RST-02 / RST-04: removes every child of the extension root except the lock
 * in use, the neutral git directory, `state.json` (the sweep removes it last),
 * and the data tree. Without `keepData`, it then removes every child of the
 * data tree except `_shared`.
 */
export async function clearExtensionRoot(
  locations: ScopedLocations,
  keepData: boolean,
): Promise<RemovalFailure | undefined> {
  const keptInRoot = new Set([
    path.basename(locations.stateLockFile),
    GIT_NEUTRAL_DIRECTORY,
    path.basename(locations.stateJsonPath),
    path.basename(locations.dataRoot),
  ]);
  const rootFailure = await removeListed(
    childrenRemoval(locations.extensionRoot, locations.extensionRoot, keptInRoot),
  );
  if (rootFailure !== undefined || keepData) {
    return rootFailure;
  }

  return removeListed(
    childrenRemoval(locations.extensionRoot, locations.dataRoot, new Set([SHARED_DATA_DIRECTORY])),
  );
}

function recordedWorkflowNames(state: ExtensionState): readonly string[] {
  const names = Object.values(state.marketplaces).flatMap((marketplace) =>
    Object.values(marketplace.plugins).flatMap((record) => record.resources.workflows),
  );
  return [...new Set(names)];
}

/** The `; `-joined failure text `marketplace remove` reports, named by the first failed workflow. */
function workflowFailure(
  failed: readonly { readonly name: string; readonly reason: string }[],
): RemovalFailure | undefined {
  const [firstFailure] = failed;
  if (firstFailure === undefined) {
    return undefined;
  }

  const reasons = failed.map((failure) => `${failure.name}: ${failure.reason}`).join("; ");
  return {
    basename: firstFailure.name,
    error: new Error(`Failed to remove ${failed.length} workflow(s): ${reasons}`),
  };
}

async function removeIfOwnedAgent(target: string): Promise<void> {
  if ((await isOwnedAgentFile(target)).ok) {
    await rm(target, { force: true });
  }
}

/** One directory a removal lists, the entries it removes, and how. */
interface ListedRemoval {
  readonly directory: string;
  /** NFR-10: runs before the directory is listed. */
  readonly guard?: () => Promise<void>;
  readonly removes: (entry: Dirent) => boolean;
  readonly remove: (target: string, entry: Dirent) => Promise<void>;
}

/**
 * Removes each entry of the directory that `removes` selects, in name order,
 * and stops at the first entry it cannot remove.
 */
async function removeListed(removal: ListedRemoval): Promise<RemovalFailure | undefined> {
  let entries: Dirent[];
  try {
    await removal.guard?.();
    entries = await listDirectory(removal.directory);
  } catch (error: unknown) {
    return { basename: path.basename(removal.directory), error };
  }

  for (const entry of entries.filter(removal.removes)) {
    try {
      // eslint-disable-next-line no-await-in-loop -- D-NBC-05: the sweep stops at the first failure
      await removal.remove(path.join(removal.directory, entry.name), entry);
    } catch (error: unknown) {
      return { basename: entry.name, error };
    }
  }

  return undefined;
}

/**
 * The children of `directory` whose name `kept` does not hold. NFR-10: the
 * directory must lie inside `boundary` with no symbolic link on the way, and
 * so must each child that is not itself a link. `rm` does not follow a link,
 * so a link child loses only the link.
 */
function childrenRemoval(
  boundary: string,
  directory: string,
  kept: ReadonlySet<string>,
): ListedRemoval {
  return {
    directory,
    guard: () => assertPathInside(boundary, directory, SWEEP_LABEL),
    removes: (entry) => !kept.has(entry.name),
    remove: async (target, entry) => {
      if (!entry.isSymbolicLink()) {
        await assertPathInside(boundary, target, SWEEP_LABEL);
      }

      await rm(target, { recursive: true, force: true });
    },
  };
}

/** The directory's entries sorted by name, or none when it does not exist. */
async function listDirectory(directory: string): Promise<Dirent[]> {
  try {
    const entries = await readdir(directory, { withFileTypes: true });
    return entries.sort((left, right) => left.name.localeCompare(right.name));
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw error;
  }
}
