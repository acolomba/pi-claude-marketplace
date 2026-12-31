// orchestrators/reset/sweep-removals.ts
//
// RST-02: the per-kind removals of the reset sweep. Each removal stops at its
// first failure and returns it, so the sweep reports one row and leaves
// `state.json` for the next run (D-NBC-05).

import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { lstat, open, readdir, rm, rmdir } from "node:fs/promises";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { isDeepStrictEqual } from "node:util";

import { isOwnedAgentFile } from "../../bridges/agents/marker.ts";
import { unstagePluginWorkflows } from "../../bridges/workflows/index.ts";
import { isErrnoException } from "../../shared/errors.ts";
import { assertPathInside } from "../../shared/path-safety.ts";

import { isPreTenAgentFile } from "./legacy/agent-marker.ts";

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

/** The kinds of files a sweep changed, even if a later step failed. */
export type SweepEffect = "base" | "agent" | "workflow" | "server" | "generated" | "data" | "state";

/** A reviewed directory includes every child that Reset can remove. */
export interface RemovalTarget {
  readonly target: string;
  readonly identity: string;
  readonly children?: readonly RemovalTarget[];
}

/** Private to a single Reset review. The browser receives only the counts. */
export interface RemovalTargets {
  readonly generated: readonly RemovalTarget[];
  readonly data: readonly RemovalTarget[];
  readonly agents: readonly RemovalTarget[];
}

/** The lock and the record of changes belong to the running sweep. */
export interface RemovalGuard {
  readonly effects: Set<SweepEffect>;
  readonly assertHeld: () => void;
  /** Expected link count and metadata after this sweep removes a sibling link. */
  removedLinks?: Map<string, string>;
}

/** Rejects a changed approval without disclosing a path or file contents. */
export function requireReviewed(actual: unknown, expected: unknown): void {
  if (!isDeepStrictEqual(actual, expected)) {
    throw new Error("Reset targets changed. Review Reset again.");
  }
}

/** Directory timestamps change when the state lock enters or leaves the root. */
export async function fileIdentity(target: string): Promise<string> {
  return (await removalIdentity(target)).identity;
}

async function linkedContent(target: string, key: string): Promise<string> {
  const handle = await open(
    target,
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const opened = await handle.stat({ bigint: true });
    requireReviewed(`${opened.dev}:${opened.ino}:${opened.mode}`, key);
    const hash = createHash("sha256");
    await pipeline(handle.createReadStream(), hash);
    return hash.digest("hex");
  } finally {
    await handle.close();
  }
}

async function removalIdentity(
  target: string,
  removedLinks?: ReadonlyMap<string, string>,
): Promise<{ identity: string; nextLink?: { key: string; stamp: string } }> {
  const info = await lstat(target, { bigint: true }).catch((error: unknown) => {
    if (isErrnoException(error) && error.code === "ENOENT") {
      return undefined;
    }

    throw error;
  });
  if (info === undefined) {
    return { identity: "" };
  }

  const key = `${info.dev}:${info.ino}:${info.mode}`;
  if (info.isDirectory()) {
    return { identity: key };
  }

  // Unlinking a sibling changes ctime. Only a link count we caused may reuse
  // the reviewed identity, with the same inode, mode, size, birth and edit time.
  const file = `${key}:${info.size}:${info.birthtimeNs}:${info.mtimeNs}:`;
  const link = file + info.nlink.toString();
  const previous = removedLinks?.get(link);
  const stamp = previous ?? `${link}:${info.ctimeNs}`;
  // Even the final link needs a fresh digest when we discount our own ctime change.
  const digest =
    info.isFile() && (info.nlink > 1n || previous !== undefined)
      ? await linkedContent(target, key)
      : "";
  return {
    identity: stamp + ":" + digest,
    ...(info.nlink > 1n && { nextLink: { key: file + (info.nlink - 1n).toString(), stamp } }),
  };
}

async function reviewedTree(
  directory: string,
  entries: readonly Dirent[],
  removedLinks?: ReadonlyMap<string, string>,
): Promise<RemovalTarget[]> {
  const targets: RemovalTarget[] = [];
  for (const entry of entries) {
    const target = path.join(directory, entry.name);
    // eslint-disable-next-line no-await-in-loop -- keep the walk bounded even for large marketplace clones
    const { identity } = await removalIdentity(target, removedLinks);
    if (entry.isDirectory()) {
      // eslint-disable-next-line no-await-in-loop -- walk directories in removal order and never descend into a link
      const children = await reviewedTree(target, await listDirectory(target), removedLinks);
      targets.push({ target, identity, children });
    } else {
      targets.push({ target, identity });
    }
  }

  return targets;
}

async function ownedAgents(
  directory: string,
  removedLinks?: ReadonlyMap<string, string>,
): Promise<RemovalTarget[]> {
  const agents: RemovalTarget[] = [];
  for (const entry of await listDirectory(directory)) {
    const target = path.join(directory, entry.name);
    // eslint-disable-next-line no-await-in-loop -- validate one candidate at a time in removal order
    if (entry.isFile() && (await ownsAgent(target))) {
      // eslint-disable-next-line no-await-in-loop -- bind each marker to the file that carries it
      agents.push({ target, identity: (await removalIdentity(target, removedLinks)).identity });
    }
  }

  return agents;
}

/** Lists exactly the removable files, including data with no installation record. */
export async function reviewRemovals(
  locations: ScopedLocations,
  keepData: boolean,
  removedLinks?: ReadonlyMap<string, string>,
): Promise<RemovalTargets> {
  await assertPathInside(locations.scopeRoot, locations.agentsDir, SWEEP_LABEL);
  const agents = await ownedAgents(locations.agentsDir, removedLinks);
  const generated = await reviewChildren(rootRemoval(locations), removedLinks);
  const data = keepData ? [] : await reviewChildren(dataRemoval(locations), removedLinks);
  return { agents, generated, data };
}

async function reviewChildren(
  removal: ListedRemoval,
  removedLinks?: ReadonlyMap<string, string>,
): Promise<RemovalTarget[]> {
  await removal.guard?.();
  const entries = await listDirectory(removal.directory);
  return reviewedTree(removal.directory, entries.filter(removal.removes), removedLinks);
}

// A recursive rm could pick up a new child after the directory check.
// Remove only reviewed leaves and use rmdir, which refuses a nonempty folder.
async function removeReviewed(
  files: readonly RemovalTarget[],
  guard: RemovalGuard,
  effect: SweepEffect,
): Promise<void> {
  for (const file of files) {
    // eslint-disable-next-line no-await-in-loop -- finish a reviewed child before starting its sibling
    const { identity, nextLink } = await removalIdentity(file.target, guard.removedLinks);
    requireReviewed(identity, file.identity);
    if (file.children === undefined) {
      guard.assertHeld();
      // eslint-disable-next-line no-await-in-loop -- stop at the first failure
      await rm(file.target);
      if (nextLink !== undefined) {
        guard.removedLinks ??= new Map<string, string>();
        guard.removedLinks.set(nextLink.key, nextLink.stamp);
      }
    } else {
      // eslint-disable-next-line no-await-in-loop -- only remove empty directories
      await removeReviewed(file.children, guard, effect);
      guard.assertHeld();
      // eslint-disable-next-line no-await-in-loop -- stop at the first failure
      await rmdir(file.target);
    }

    guard.effects.add(effect);
  }
}

/**
 * WLIF-01: removes the workflow envelope of each recorded name. A workflow
 * carries no marker, so its recorded name is its only ownership claim, and a
 * workflow no record names keeps its bytes. D-SI-02 / WISO-04: a name in
 * `keep` may be the other scope's in a shared folder, so its file stays.
 */
export async function removeRecordedWorkflows(
  locations: ScopedLocations,
  names: readonly string[],
  keep: ReadonlySet<string>,
): Promise<RemovalFailure | undefined> {
  const [firstName] = names;
  if (firstName === undefined) {
    return undefined;
  }

  try {
    const { failed } = await unstagePluginWorkflows({
      locations,
      previousWorkflowNames: names,
      keep,
    });
    return workflowFailure(failed);
  } catch (error: unknown) {
    // NFR-10: the bridge throws only a containment refusal of a recorded name.
    return { basename: firstName, error };
  }
}

/**
 * AG-5 / RST-05: removes each regular file of the agents directory that
 * carries the generated basename prefix and the current marker or the pre-0.10
 * marker. Any other file is the user's and keeps its bytes.
 */
export async function removeOwnedAgents(
  agentsDir: string,
  guard?: RemovalGuard & Pick<RemovalTargets, "agents">,
): Promise<RemovalFailure | undefined> {
  if (guard !== undefined) {
    try {
      requireReviewed(await ownedAgents(agentsDir, guard.removedLinks), guard.agents);
      await removeReviewed(guard.agents, guard, "agent");
      return undefined;
    } catch (error: unknown) {
      return { basename: path.basename(agentsDir), error };
    }
  }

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
  guard?: RemovalGuard & Pick<RemovalTargets, "generated" | "data">,
): Promise<RemovalFailure | undefined> {
  const rootFailure = await clearChildren(rootRemoval(locations), "generated", guard);
  if (rootFailure !== undefined || keepData) {
    return rootFailure;
  }

  return clearChildren(dataRemoval(locations), "data", guard);
}

async function clearChildren(
  removal: ListedRemoval,
  kind: "generated" | "data",
  guard?: RemovalGuard & Pick<RemovalTargets, "generated" | "data">,
): Promise<RemovalFailure | undefined> {
  if (guard === undefined) {
    return removeListed(removal);
  }

  try {
    requireReviewed(await reviewChildren(removal, guard.removedLinks), guard[kind]);
    await removeReviewed(guard[kind], guard, kind);
    return undefined;
  } catch (error: unknown) {
    return { basename: path.basename(removal.directory), error };
  }
}

function rootRemoval(locations: ScopedLocations): ListedRemoval {
  const keptInRoot = new Set([
    path.basename(locations.stateLockFile),
    GIT_NEUTRAL_DIRECTORY,
    path.basename(locations.stateJsonPath),
    path.basename(locations.dataRoot),
  ]);
  return childrenRemoval(locations.extensionRoot, locations.extensionRoot, keptInRoot);
}

function dataRemoval(locations: ScopedLocations): ListedRemoval {
  return childrenRemoval(
    locations.extensionRoot,
    locations.dataRoot,
    new Set([SHARED_DATA_DIRECTORY]),
  );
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

async function ownsAgent(target: string): Promise<boolean> {
  return (await isOwnedAgentFile(target)).ok || (await isPreTenAgentFile(target));
}

async function removeIfOwnedAgent(target: string): Promise<void> {
  if (await ownsAgent(target)) {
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
    if (isErrnoException(error) && error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}
