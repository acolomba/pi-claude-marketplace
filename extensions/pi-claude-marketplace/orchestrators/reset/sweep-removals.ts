// fallow-ignore-file unused-file -- consumed once index.ts composes the reset command (D-NBC-01)
// orchestrators/reset/sweep-removals.ts
//
// RST-02: the per-kind removals of the reset sweep. Each removal stops at its
// first failure and returns it, so the sweep reports one row and leaves
// `state.json` for the next run (D-NBC-05).

import { readdir, rm } from "node:fs/promises";
import path from "node:path";

import { assertPathInside } from "../../shared/path-safety.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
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
  const rootFailure = await removeChildren(
    locations.extensionRoot,
    locations.extensionRoot,
    keptInRoot,
  );
  if (rootFailure !== undefined || keepData) {
    return rootFailure;
  }

  return removeChildren(
    locations.extensionRoot,
    locations.dataRoot,
    new Set([SHARED_DATA_DIRECTORY]),
  );
}

/**
 * Removes each child of `directory` whose name `kept` does not hold, in name
 * order. NFR-10: the directory must lie inside `boundary` with no symbolic
 * link on the way, and so must each child that is not itself a link. `rm`
 * does not follow a link, so a link child loses only the link.
 */
async function removeChildren(
  boundary: string,
  directory: string,
  kept: ReadonlySet<string>,
): Promise<RemovalFailure | undefined> {
  let entries: Dirent[];
  try {
    await assertPathInside(boundary, directory, SWEEP_LABEL);
    entries = await listDirectory(directory);
  } catch (error: unknown) {
    return { basename: path.basename(directory), error };
  }

  for (const entry of entries.filter((child) => !kept.has(child.name))) {
    try {
      // eslint-disable-next-line no-await-in-loop -- D-NBC-05: the sweep stops at the first failure
      await removeEntry(boundary, path.join(directory, entry.name), entry);
    } catch (error: unknown) {
      return { basename: entry.name, error };
    }
  }

  return undefined;
}

async function removeEntry(boundary: string, target: string, entry: Dirent): Promise<void> {
  if (!entry.isSymbolicLink()) {
    await assertPathInside(boundary, target, SWEEP_LABEL);
  }

  await rm(target, { recursive: true, force: true });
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
