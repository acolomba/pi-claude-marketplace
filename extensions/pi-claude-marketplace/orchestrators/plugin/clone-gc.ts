// orchestrators/plugin/clone-gc.ts
//
// PURL-05 / PURL-06 / D-78-01: the shared clone garbage-collection primitive.
//
// The GC derives the set of still-referenced clone keys from the surviving
// Git and snapshot records (derive-not-persist -- NO refcount artifact) and
// deletes every `plugin-clones/<key>/` directory not in that live set.
// `uninstall`, `update`, `marketplace/remove`, and the other lifecycle
// operations call it AFTER their state mutation commits; a crash between state
// write and clone delete just leaves an orphan that the next idempotent pass
// removes (NFR-3 fail-clean).
//
// D-PL7-05: the GC runs under a fresh lock of the operation's scope, so it
// cannot delete a clone that a locked `fetch` or update preflight is reading.
// The module imports the transaction lock, loadState, the locations
// chokepoint, and node:fs/promises rm/readdir. It names no git surface, so any
// orchestrator -- even one that BLOCK F in `eslint.config.js` lints for git
// imports and identifiers -- can import it without introducing a git token.
// uninstall.ts is one such gated orchestrator.

import { AsyncLocalStorage } from "node:async_hooks";
import { readdir, rm } from "node:fs/promises";
import path from "node:path";

import { perCommitMirrorKey, snapshotKeyOf, SNAPSHOT_KEY } from "../../domain/clone-key.ts";
import { loadState } from "../../persistence/state-io.ts";
import { hookDebugLog } from "../../shared/debug-log.ts";
import { errorMessage } from "../../shared/errors.ts";
import { assertPathInside } from "../../shared/path-safety.ts";
import { snapshotReserved, withExistingScopeLock } from "../../transaction/with-state-guard.ts";

import type { ScopedLocations } from "../../persistence/locations.ts";
import type { ExtensionState, PluginInstallRecord } from "../../persistence/state-io.ts";

function liveCloneKey(record: PluginInstallRecord, pluginClonesDir: string): string | undefined {
  if (record.snapshot !== undefined) {
    return snapshotKeyOf(record, pluginClonesDir);
  }

  if (record.resolvedSha === undefined) {
    return undefined;
  }

  const segment = path.relative(pluginClonesDir, record.resolvedSource).split(path.sep)[0];
  return segment && !segment.startsWith("..") && !SNAPSHOT_KEY.test(segment) ? segment : undefined;
}

/**
 * D-78-01 Option A: derive the set of still-referenced clone keys from the
 * surviving plugin records. A snapshot contributes only its exact scoped key.
 * A Git record contributes a key only when it carries
 * `resolvedSha` (git-source); path/github-name plugins have no clone and
 * protect nothing. The key is the FIRST path segment of `resolvedSource`
 * relative to `pluginClonesDir` -- git-subdir plugins resolve to
 * `<key>/<subdir>`, so the segment is the clone root, not the subdir. A
 * `resolvedSource` outside `pluginClonesDir` yields a leading ".." (or empty)
 * segment and protects no cache dir.
 *
 * GIT-02 / D-16-07: a live per-commit key `<url12>-<sha12>`, or the
 * `<url12>-<sha12>-submodules` key of a copy whose submodules are filled
 * (D-SG-36), also keeps the URL-keyed mirror `<url12>` of the same URL, the
 * download cache a later `update` of that plugin fetches into. A mirror no
 * installed plugin's URL shares, such as one `fetch` warmed for a plugin that
 * is not installed, is not live.
 */
function deriveLiveCloneKeys(state: ExtensionState, pluginClonesDir: string): Set<string> {
  const liveKeys = new Set<string>();
  for (const marketplace of Object.values(state.marketplaces)) {
    for (const record of Object.values(marketplace.plugins)) {
      const key = liveCloneKey(record, pluginClonesDir);
      if (key !== undefined) {
        liveKeys.add(key);
        const mirrorKey = perCommitMirrorKey(key);
        if (mirrorKey !== undefined) {
          liveKeys.add(mirrorKey);
        }
      }
    }
  }

  return liveKeys;
}

/** The `plugin-clones/` entries on disk; a missing dir has none (NFR-3). */
async function readCloneKeys(locations: ScopedLocations): Promise<string[]> {
  try {
    await assertPathInside(locations.scopeRoot, locations.pluginClonesDir, "plugin clone cache");
    const entries = await readdir(locations.pluginClonesDir, { withFileTypes: true });
    return entries
      .filter(
        (entry) =>
          !entry.isFile() && (!entry.name.startsWith("snapshot-") || SNAPSHOT_KEY.test(entry.name)),
      )
      .map((entry) => entry.name);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      return [];
    }

    throw err;
  }
}

/**
 * PURL-05 / PURL-06 / D-78-01: delete every unreferenced `plugin-clones/<key>/`
 * directory, returning per-dir rm-failure leak strings (callers ignore them --
 * hygienic cleanup never becomes the primary path, D-19-01). A key in `keep`
 * stays even when unreferenced. When `candidates` is present, entries outside
 * that set are not delete targets (UPD-DEP-D1).
 *
 * Flow:
 *   1. Load the scope state and derive the live clone-key set. A record
 *      contributes a key for its snapshot or when it carries `resolvedSha` (git-source);
 *      path/github-name plugins have no clone and protect nothing. The key is
 *      the FIRST path segment of `resolvedSource` relative to `pluginClonesDir`
 *      (git-subdir plugins resolve to `<key>/<subdir>`, so the segment is the
 *      clone root, not the subdir) -- D-78-01 Option A.
 *   2. `readdir(pluginClonesDir)`; a missing dir is an ENOENT no-op that returns
 *      `[]` (idempotent, NFR-3). Any other errno rethrows.
 *   3. For each on-disk entry not in the live set, route through
 *      `pluginCloneDir(key)` (SC-7 chokepoint -- assertSafeName + assertPathInside
 *      enforce NFR-10 BEFORE any delete) then `rm(dir, { recursive, force })`
 *      inside a try/catch that records `<key>: <message>` leaks (D-19-01 swallow).
 */
async function garbageCollectPluginClones(
  locations: ScopedLocations,
  keep: ReadonlySet<string> = new Set(),
  candidates?: ReadonlySet<string>,
): Promise<string[]> {
  const state = await loadState(locations.extensionRoot);
  const liveKeys = deriveLiveCloneKeys(state, locations.pluginClonesDir);
  const entries = await readCloneKeys(locations);

  const leaks: string[] = [];
  for (const key of entries) {
    if (liveKeys.has(key) || keep.has(key) || candidates?.has(key) === false) {
      continue;
    }

    // SC-7 / NFR-10: every delete target routes through the chokepoint
    // (assertSafeName + assertPathInside) BEFORE the rm.
    // eslint-disable-next-line no-await-in-loop -- bounded IO: one recursive clone delete at a time
    const dir = await locations.pluginCloneDir(key);
    // eslint-disable-next-line no-await-in-loop -- the lease is checked immediately before deletion
    if (SNAPSHOT_KEY.test(key) && (await snapshotReserved(dir))) {
      continue;
    }

    try {
      // eslint-disable-next-line no-await-in-loop -- bounded IO: one recursive clone delete at a time
      await rm(dir, { recursive: true, force: true });
    } catch (err) {
      // D-19-01: a per-dir rm leak never throws out of GC; the next pass
      // retries (NFR-3).
      leaks.push(`${key}: ${errorMessage(err)}`);
    }
  }

  return leaks;
}

/**
 * D-PL7-05: the clone GC under a fresh lock of `locations`' scope. Clones and
 * records are per scope, so this scope's lock is the only one the GC needs.
 * The caller must hold no state lock: the lock uses `retries: 0` and is not
 * re-entrant. Never call it inside a `withStateGuard` closure either: that
 * guard saves after the closure, so the GC would read the old
 * `resolvedSource` and delete the clone the closure just recorded. While
 * another holder has the lock it rejects with StateLockHeldError, which every
 * caller traces and swallows (D-19-01); the next lifecycle operation retries.
 */
export function collectPluginClonesLocked(
  locations: ScopedLocations,
  keep?: ReadonlySet<string>,
): Promise<string[]> {
  const pending = collectionFor(locations);
  if (pending) {
    pending.full = true;
    for (const key of keep ?? []) {
      pending.keep.add(key);
    }

    return Promise.resolve([]);
  }

  return withExistingScopeLock(locations, () => garbageCollectPluginClones(locations, keep));
}

/**
 * Collects only the clone keys one operation owns, under the scope lock. A
 * candidate that another record still references stays. Entries outside the
 * candidate set are never delete targets, including a mirror another locked
 * operation warmed after the owner planned its cleanup.
 */
export function collectPluginCloneCandidatesLocked(
  locations: ScopedLocations,
  candidates: ReadonlySet<string>,
): Promise<string[]> {
  const pending = collectionFor(locations);
  if (pending) {
    for (const key of candidates) {
      pending.candidates.add(key);
    }

    return Promise.resolve([]);
  }

  return withExistingScopeLock(locations, () =>
    garbageCollectPluginClones(locations, new Set(), candidates),
  );
}

interface DeferredCollection {
  readonly candidates: Set<string>;
  readonly keep: Set<string>;
  full: boolean;
}

const collections = new AsyncLocalStorage<ReadonlyMap<string, DeferredCollection>>();

function collectionFor(locations: ScopedLocations): DeferredCollection | undefined {
  return collections.getStore()?.get(locations.extensionRoot);
}

/** A preview has no live record until install. Delay all sweeps of its scope until then. */
export async function withDeferredCloneCollection<T>(
  locations: ScopedLocations,
  step: (candidates: Set<string>) => Promise<T>,
): Promise<T> {
  const active = collectionFor(locations);
  if (active) {
    return step(active.candidates);
  }

  const pending: DeferredCollection = { candidates: new Set(), keep: new Set(), full: false };
  const scopes = new Map(collections.getStore());
  scopes.set(locations.extensionRoot, pending);
  try {
    return await collections.run(scopes, step, pending.candidates);
  } finally {
    await flushCollection(locations, pending);
  }
}

async function flushCollection(
  locations: ScopedLocations,
  { full, keep, candidates }: DeferredCollection,
): Promise<void> {
  if (!full && candidates.size === 0) {
    return;
  }

  try {
    const leaks = await withExistingScopeLock(locations, () =>
      garbageCollectPluginClones(locations, keep, full ? undefined : candidates),
    );
    for (const leak of leaks) {
      hookDebugLog(`deferred clone cleanup: ${leak}`);
    }
  } catch (err) {
    hookDebugLog(`deferred clone cleanup: ${errorMessage(err)}`);
  }
}
