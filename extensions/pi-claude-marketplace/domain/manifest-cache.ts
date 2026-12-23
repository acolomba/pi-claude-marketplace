// domain/manifest-cache.ts
//
// NFR-8: in-memory memoization for the marketplace-manifest read seam. The real
// readFile + JSON.parse + MARKETPLACE_VALIDATOR.Check stays in domain/manifest.ts
// (CACHE-06); this module adds ONLY `stat` calls per read and NEVER a `readFile`.
//
// Decisions:
//   D-01: a `createManifestCache(loader)` factory that OWNS its own Map (no
//         module-global map, and no test-only clear/reset hook on the public
//         surface). Tests get a guaranteed cold start by constructing a fresh
//         instance.
//   D-02: a `stat()` failure (ENOENT/EACCES) is a PURE MISS -- the Map is not
//         touched and the loader is invoked directly so the natural error
//         propagates byte-identically. stat failures are NOT negative-cached.
//   D-03: hits return the loaded value BY REFERENCE (no structuredClone per hit);
//         negative entries re-throw the EXACT value the loader threw -- stored
//         and re-thrown unchanged (Error or otherwise) so no structured field
//         (e.g. `.code`) is dropped, consistent with the stat-fail miss path.
//         The seam preserves the raw JSON.parse value, so callers MUST treat the
//         result as READ-ONLY.
//   D-04: unbounded -- no entry-count cap, no entry expiry/removal policy, and
//         no in-flight promise de-dup (sequential awaits only; concurrency
//         de-dup is out of scope).
//
// Invalidation is per-read: the file identity (inode, size, modification time,
// and change time) is compared against the stored entry (CACHE-02). Any change
// reloads and refreshes the entry, discarding a prior success OR a prior failure
// (CACHE-05 invalidation arm). The status cache checks the catalog with the same
// identity, so it never keeps facts of a catalog that this cache served from
// before a replacement (D-PS-14). The loader reads the file independently of this
// module's stat, so an entry is keyed by the stat taken before the load, and it
// is kept only when a stat taken after the load is the same. A file that changes
// during the load is read again by the next call, and its outcome is never kept
// (WR-01, SCACHE-04).
//
// On a file system that stores whole seconds, a second change in the same step
// can leave the identity as it was: `marketplace remove` and then `marketplace
// add` can give the new catalog the inode of the old one, and git or an edit can
// rewrite the catalog of a local folder in place. So an outcome that was read in
// such a step is not kept (D-PS-14, `canHideNextChange`).
//
// Residual risk (accepted): the rule needs a file system clock that is less than
// two seconds behind the clock of this process, and a file system with finer
// times can also give two changes in one clock tick the same time. Content
// hashing is a deliberate non-goal.

import { stat } from "node:fs/promises";

import { canHideNextChange, fileIdentity } from "../shared/file-identity.ts";

/**
 * Discriminated on `ok`: a positive outcome guarantees `value` (D-03
 * by-reference), a negative outcome carries the exact `thrown` value (D-03
 * re-throw) -- held as `unknown` and re-thrown unchanged so no structured field
 * is dropped.
 */
type ManifestLoadOutcome =
  | { readonly ok: true; readonly value: unknown } // raw JSON.parse value on success
  | { readonly ok: false; readonly thrown: unknown }; // exact thrown value on failure

/** A cached load outcome tagged with the file identity it was keyed under. */
type ManifestCacheEntry = { readonly identity: string } & ManifestLoadOutcome;

/**
 * The real read+parse+validate, injected so it stays in domain/manifest.ts
 * (keeping the sole marketplace.json file read at the seam -> CACHE-06) and is
 * swappable with a counting wrapper in tests (-> CACHE-01).
 */
export type ManifestLoader = (manifestPath: string) => Promise<unknown>;

/**
 * Build a per-path memoizing cache around `load`. A repeated read of an
 * unchanged file serves the entry of its identity from memory (CACHE-01/
 * CACHE-05) by reference (D-03) after a single `stat` -- never a file-content
 * read (CACHE-06). A miss or a changed file reloads, and the outcome is stored
 * under the stat taken before the load only when the file did not change during
 * the load (WR-01) and its next change must show (D-PS-14).
 *
 * The Map is keyed by `manifestPath` (a per-path entry struct, NOT a composite
 * key with the identity); the last write per path wins.
 */
export function createManifestCache(load: ManifestLoader): {
  load(manifestPath: string): Promise<unknown>;
} {
  const entries = new Map<string, ManifestCacheEntry>();

  return {
    async load(manifestPath: string): Promise<unknown> {
      const checkedAt = Date.now();
      let identity: string;
      try {
        identity = fileIdentity(await stat(manifestPath, { bigint: true }));
      } catch {
        // D-02: stat failure = pure miss -> real load; natural error propagates
        //       byte-identically. NOT negative-cached.
        return load(manifestPath);
      }

      const hit = entries.get(manifestPath);
      if (hit?.identity === identity) {
        if (hit.ok) {
          return hit.value; // CACHE-01 hit, D-03 by-reference
        }

        throw hit.thrown; // CACHE-05 negative hit, D-03 same value re-thrown
      }

      // Miss or changed identity -> reload (CACHE-02), discarding a prior
      // success OR failure (CACHE-05 invalidation arm).
      let outcome: ManifestLoadOutcome;
      try {
        outcome = { ok: true, value: await load(manifestPath) };
      } catch (err) {
        outcome = { ok: false, thrown: err };
      }

      // WR-01: an outcome of a file that changed or vanished during the load
      // goes to this caller only, and so does one that the next change could
      // leave under the same identity (D-PS-14).
      const after = await stat(manifestPath, { bigint: true }).catch(() => undefined);
      if (
        after !== undefined &&
        fileIdentity(after) === identity &&
        !canHideNextChange(after, checkedAt)
      ) {
        entries.set(manifestPath, { identity, ...outcome });
      }

      if (!outcome.ok) {
        throw outcome.thrown; // CACHE-05: the exact thrown value, kept or not
      }

      return outcome.value;
    },
  };
}
