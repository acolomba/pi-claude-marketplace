---
phase: 01-search-index
reviewed: 2026-12-14T08:56:04Z
depth: standard
files_reviewed: 22
files_reviewed_list:
  - extensions/pi-claude-marketplace/domain/search-index.ts
  - extensions/pi-claude-marketplace/persistence/search-index-io.ts
  - extensions/pi-claude-marketplace/persistence/locations.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - package.json
  - test/domain/search-index.test.ts
  - test/persistence/search-index-io.test.ts
  - test/persistence/locations.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/plugin/update-flow.test.ts
  - test/orchestrators/plugin/install-flow-cascade-context.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep.test.ts
  - test/edge/register.test.ts
  - test/orchestrators/plugin/bootstrap.test.ts
  - test/orchestrators/reconcile/apply.test.ts
findings:
  critical: 0
  warning: 2
  info: 4
  total: 6
  necessity: 1
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-14T08:56:04Z
**Depth:** standard
**Files Reviewed:** 22
**Status:** issues_found

## Structural Findings (fallow)

`fallow audit --max-crap 30` over the repository: verdict pass.

| Kind | Count |
|---|---|
| unused_exports | 0 |
| unused_files | 0 |
| duplicates | 0 |
| circular_dependencies | 0 |
| total | 0 |

## Narrative Findings (AI reviewer)

## Summary

I reviewed both new modules and their tests in full. For the eight changed source files and the other test files, I reviewed the phase's hunks (`git diff 14b7608c HEAD`) and the functions around them.

**The superset contract holds.** A fuzz probe ran 20,000 random catalogs. Each name and description drew from an alphabet with these hard cases:

- `İ`, `ß`, `ẞ`, `Σ`/`σ`/`ς`, the Kelvin sign
- precomposed and combining `é`, a lone U+0301
- ligatures, `ǅ`/`ǈ`
- astral emoji and lone high and low surrogates
- tab, `-`, `.`, `_`, `+`

Each term was a random substring of an entry, sometimes with a second random term. The probe checked every term against the plain lowercase scan, on the built index and on a `toJSON` → `JSON` → `loadJS` round trip. It found 0 false negatives.

Why it holds:

- Index time and query time lowercase the whole string before the split, and both split with the same character-class regex. So a query word is always a substring of one indexed word.
- MiniSearch's `prefix: true` and the per-query `tokenize`/`processTerm` override reach every string subquery.
- An `undefined` description is skipped by MiniSearch's `fieldValue == null` check.
- The long-word and lone-surrogate rules only make the candidate set larger.

**Other checks that passed:**

- **Stale answers:** the stamp comparison and WR-01 hold. I found no path where `open` returns an index for a stamp other than the one it read at entry.
- **Never-reject:** `refresh` and `drop` cannot reject.
- **Call sites:** all five run only after their command committed. None of them takes a lock.
- **Project rules:** NFR-10 (`assertSafeName` and `assertPathInside`), NFR-1 (`atomicWriteText`, which creates the parent directory), NFR-5 (`drop` does only local `rm`), and the layer rules all hold.
- **Hermetic tests:** every new test uses a temporary cwd, `withHermeticHome`, or `createHermeticEnvironment`.

**The real gap is trust in the saved file.** `loadSearchIndex` checks only `documentCount`, and the envelope's `entries` stand in for the catalog. A file that parses and passes that check, but whose content is inconsistent, can do two things until the catalog's stamp changes:

- make `candidates` throw on every query (WR-01)
- return wrong plugins and miss real ones (WR-02)

Probes confirmed both, and neither case has a test.

## Warnings

### WR-01: A saved index that passes `loadJS` but is inconsistent makes `candidates` throw on every query

**File:** `extensions/pi-claude-marketplace/domain/search-index.ts:167-183` (the only check is at 175), with the throw at `search-index.ts:133-143`
**Issue:** `MiniSearch.loadJS` copies `documentCount`, `fieldIds`, `fieldLength`, `averageFieldLength`, and `documentIds` from the file without checking them against each other (see `instantiateMiniSearch` in `node_modules/minisearch/dist/es/index.js:1537`). The only check after loading is `documentCount === entries.length`, and the file itself supplies that number. Two broken shapes load without error and then fail inside `MiniSearch.search`, which `candidates` calls outside any `try`:

- **`fieldLength` emptied:** `this._fieldLength.get(docId)[fieldId]` throws `TypeError: Cannot read properties of undefined (reading '0')`.
- **`fieldIds` missing:** `this._fieldIds[field]` throws `Cannot read properties of undefined (reading 'name')`.

`open` then keeps this index as the memory copy, because the stamp matched. So every later search in the process fails in the same way, and so does every new process, until the catalog's size or mtime changes or a `refresh` runs.

I reproduced this through the real store. I wrote the catalog, built the file, set `index.fieldLength = {}`, and opened the index twice from a new store. Both opens returned an index whose `candidates(["alpha"])` threw, with 0 catalog reads. This breaks SIDX-05 ("never fails the search") for a hand-edited or corrupted file, which is the case SIDX-05 names.

**Fix:** Do both of these:

1. In `loadSearchIndex`, check the saved structure before you accept it. For example:

   ```ts
   function savedShapeHolds(saved: AsPlainObject, count: number): boolean {
     const ids = Object.entries(saved.documentIds ?? {});
     return (
       isDeepStrictEqual(saved.fieldIds, { name: 0, description: 1 }) &&
       ids.length === count &&
       ids.every(([shortId, id]) => Number(shortId) === id && id >= 0 && id < count) &&
       Object.keys(saved.fieldLength ?? {}).length === count &&
       Object.values(saved.fieldLength ?? {}).every((lengths) => Array.isArray(lengths) && lengths.length === 2)
     );
   }
   ```

2. Make `candidates` keep the superset when it fails: wrap the `miniSearch.search(...)` call and return every entry if it throws.

```ts
let ids: number[];
try {
  ids = miniSearch.search({ ... }).map((hit) => hit.id as number);
} catch {
  return entries.map((entry) => ({ ...origin, ...entry }));
}
```

Add a `loadSearchIndex` test for each loadable shape that is wrong: no `fieldIds`, empty `fieldLength`, shifted `documentIds`, and empty `index`. Add a store test that `open` rebuilds from such a file. The current "does not load" cases (`5`, `{}`, `serializationVersion: 99`) all fail inside `loadJS`, so they never exercise this path.

### WR-02: The file's `entries` and `documentIds` are trusted, so a damaged file gives wrong candidates and misses real plugins

**File:** `extensions/pi-claude-marketplace/persistence/search-index-io.ts:133-142`, `extensions/pi-claude-marketplace/domain/search-index.ts:143-146`
**Issue:** `readSavedIndex` accepts the envelope when its `manifestPath` and stamp match, then builds the index from `envelope.entries`. The catalog is never read on this path. The only cross-check is that the entry count equals the `documentCount` that the file itself claims. Two probes showed the effect:

- **Entries renamed:** I changed the entries to `[{name:"zzz"},{name:"yyy"}]` and kept the original count. `candidates(["alpha"])` returned `{name:"zzz"}`, a plugin that does not exist, and the real `alpha` was never a candidate. That is a false negative against the catalog.
- **`documentIds` shifted:** with `documentIds` changed to `{"0":5,"1":6}`, the search hits get ids that `hits.has(position)` never matches. The index loads but returns no candidates for any word query.

`alwaysCandidates` is also computed from the file's `entries`, so the long-word rule protects no one in this case. The memory copy then serves the bad answer with no further file read, until the catalog's stamp changes. The existing test "refresh replaces a current file whose entries are stale" (`test/persistence/search-index-io.test.ts:222`) shows that a damaged-entries file is a case the authors considered, but only `refresh` repairs it. `open`, the query path, does not.

**Fix:** Bind the saved payload to itself so that a damaged file fails validation and is rebuilt:

1. Add a `digest` field to the envelope: SHA-256 over `JSON.stringify({entries, index})`, computed in `save`. `readSavedIndex` recomputes it and rejects the file on a mismatch. Raise `schemaVersion` to 2, as the comment at the literal requires.
2. Together with WR-01's `documentIds` check, this closes both failure modes without a catalog read on the warm path, so the test "a second store answers from the file without reading the catalog" still holds.

Add store tests for a file with renamed entries of the same count, and for one with shifted `documentIds`. Each should expect a rebuild (reader called once) and correct candidates.

## Info

### IN-01: The lockfile does not reach users, so the caret range lets a different MiniSearch run the saved format and the query

**File:** `package.json:10`
**Issue:** D-PS-01 (`.planning/PROJECT.md:2818`) relies on "`package-lock.json` pins 7.2.0". But npm ignores a dependency's `package-lock.json` when a user installs the package. This package publishes no `npm-shrinkwrap.json`, and its `files` list leaves the lockfile out. So a Pi user who installs the extension gets the newest `minisearch@7.x`.

Two things depend on MiniSearch internals that semver does not cover:

- **The saved format:** `toJSON` and `loadJS` with no validation. `loadJS` checks only `serializationVersion`.
- **The superset contract:** how `executeQuery` merges the query object's `tokenize`/`processTerm` into string subqueries, and how prefix search works.

CI tests only the locked 7.2.0. `schemaVersion` tracks this extension's word rules, not the library version.

**Fix:** Pin `"minisearch": "7.2.0"` exactly, or write the installed MiniSearch version into the envelope and treat a different version as a mismatch. Either way, correct the D-PS-01 rationale.

### IN-02: The reset test cannot catch a search-index drop that moves after the rebuild

**File:** `test/orchestrators/reset/reset.test.ts:333-364`
**Issue:** The test proves that the file is gone after `resetScopes`. The harness fakes the sweep and the rebuild, and the drop goes through the process-wide `searchIndexStore`, so the drop never appears in `harness.log`.

Suppose a later change moved `searchIndexStore.drop` from `dropCompletionCaches` to after `rebuildSwept`. In a real reset, that would delete the index file and memory copy that the rebuild's `marketplace add` had just written. The test would still pass, because the fake rebuild writes no index. This is the "sequence assertion" gap that the unit-test rules warn about.

**Fix:** Make the fake `rebuildScope` write a sentinel index file. Then assert that the file still exists after `resetScopes`, and that the file seeded before the reset is gone. Alternatively, inject the store into `createResetScopes`'s composition so that the drop shows in the log between `cache drop` and `names drop`.

### IN-03: A rebuild in flight in another process can write the index file back after `drop`

**File:** `extensions/pi-claude-marketplace/persistence/search-index-io.ts:169-185`, `:242-251`
**Issue:** `rebuild` compares the catalog stamp before and after the read. It never checks whether the marketplace is still recorded. Here is a sequence that leaves an orphan file:

1. Process A starts `open` for a path-source marketplace, reads its stamp, and starts reading the catalog.
2. Process B runs `marketplace remove`. That deletes the record and, through `drop`, the index file. A path-source catalog stays on disk, so its stamp does not change.
3. Process A finishes the build, finds the stamp unchanged, and saves `cache/search/<name>.json` for a marketplace that is no longer recorded.

The same thing can happen inside one process once Phase 2's `open` can run at the same time as a command. The result is harmless: a later re-add runs `refresh`, which rebuilds unconditionally, and `reset` sweeps `cache/`. It is still a derived file with no owner, outside what `drop` promises.

**Fix:** Accept and document this ("an orphan index file is possible after a concurrent remove; it is never read for an unrecorded marketplace"). Or have Phase 2's search path skip marketplaces that are not recorded, which it must do anyway.

### IN-04: Already handled elsewhere: in a real reset, the sweep and add's `refresh` already do what reset's search-index `drop` does

**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:215-216`
**Category:** necessity
**Issue:** The drop has two parts, and each is already covered:

- **The file:** in a real reset, `sweep-removals.ts:97` (`childrenRemoval(locations.extensionRoot, …)`) removes all of `cache/`, including `cache/search/`. `test/orchestrators/reset/sweep.test.ts:112` now seeds `cache/search/mp.json` to prove it.
- **The memory copy:** CONTEXT gives the reason as "so the rebuild's `marketplace add` writes a fresh file even for a path-source catalog whose stamp did not change". But `settleAddedMarketplace` calls `refresh`, and `refresh` → `rebuild` neither reads the memory copy nor the file (`search-index-io.ts:216-233`). It always rebuilds and saves.

A copy left behind for a marketplace that the rebuild does not add again is never served for a different catalog, because every `open` compares the stamp and the path. This is judgment, not proof: Phase 2's open path does not exist yet.

**Fix:** Keep the call as a cheap extra safeguard, and change the comment to give a reason that holds, such as releasing memory for marketplaces the reset removed. Or remove it. If you keep it, IN-02 applies.

---

_Reviewed: 2026-12-14T08:56:04Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
