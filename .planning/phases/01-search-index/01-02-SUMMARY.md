---
phase: 01-search-index
plan: 02
status: complete
subsystem: search
tags: [minisearch, search-index, persistence, unicode, wr-01]

requires:
  - phase: 01-search-index (plan 01)
    provides: "domain/search-index.ts, persistence/search-index-io.ts, ScopedLocations.searchIndexFile"
provides:
  - "Long-word cap: a word over 64 code points is stored whole; its plugin is a candidate for every non-empty query, recomputed from the entries on build and on load"
  - "Lone-surrogate query rule: a query word that holds \\p{Cs} is not sent to the index"
  - "loadSearchIndex refuses a saved index whose documentCount differs from the entries"
  - "SearchIndexStore memory copy per absolute index file path, checked against catalog path and stamp"
  - "Failed save logs `search index save failed for SCOPE/NAME: ...` under the search-index tag; open still answers"
affects: [01-03, 01-04, 01-05, search command]

actuals:
  tokens: 6773
  tasks: 2
  commits: 2
plan_head_before: 721e1486daa2e48b2ee915126e6225c9fffd0421
plan_head_after: 54041b9ee31d25571d720e10e3e4b9ae513454b4

tech-stack:
  added: []
  patterns:
    - "Store steps take one IndexTarget { indexFile, origin, manifestPath } built by targetOf, so the memory map can be passed to the module-level rebuild within the complexity ceilings"
    - "rebuild has a single return and records memory only inside its WR-01 `if`, which avoids sonarjs/no-invariant-returns without a separate save-when-unchanged step"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/search-index.ts
    - test/domain/search-index.test.ts
    - extensions/pi-claude-marketplace/persistence/search-index-io.ts
    - test/persistence/search-index-io.test.ts

key-decisions:
  - "The envelope schemaVersion stays 1 although the word rules changed: no release ships 01-01's rules, and an index saved under them holds every ending of a long word, so it still keeps the contract under the new candidates rule"
  - "The always-candidate set is computed in indexOver, the one place both buildSearchIndex and loadSearchIndex pass through, and is never stored in the envelope"
  - "rebuild saves first, then records the memory copy; the save's own try means a failed save still records the copy"

patterns-established:
  - "Memory copy { manifestPath, stamp, index } keyed by the absolute index file path; open order is stat, memory, file, rebuild (SIDX-04)"

requirements-completed: [SIDX-01, SIDX-02, SIDX-04]

coverage:
  - id: D1
    description: "The candidate set keeps the contract for long-word, astral, and lone-surrogate terms, and a 5,000-code-point word keeps the saved index under 50,000 characters"
    requirement: SIDX-01
    verification:
      - kind: unit
        ref: "test/domain/search-index.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A word of exactly 64 code points is expanded; only a longer word makes its plugin a candidate for an unrelated word, also after a reload"
    requirement: SIDX-01
    verification:
      - kind: unit
        ref: "test/domain/search-index.test.ts#only a word longer than 64 code points makes its plugin a candidate for an unrelated word"
        status: pass
    human_judgment: false
  - id: D3
    description: "loadSearchIndex refuses a saved index built over another number of entries"
    requirement: SIDX-01
    verification:
      - kind: unit
        ref: "test/domain/search-index.test.ts#SIDX-05: a saved index built over another number of entries does not load"
        status: pass
    human_judgment: false
  - id: D4
    description: "A store answers from memory while the catalog is unchanged, even after the file is deleted, and never uses a copy built from another catalog path"
    requirement: SIDX-02
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-02: open answers from memory without the file or the catalog while the catalog is unchanged"
        status: pass
    human_judgment: false
  - id: D5
    description: "Two stores over one directory: an older memory copy gives way to the newer file another store wrote; WR-01 keeps no memory copy and no file; a failed save logs and memory still answers"
    requirement: SIDX-04
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-04: a memory copy of an older catalog gives way to the file another store wrote"
        status: pass
    human_judgment: false

duration: 13 min
completed: 2026-12-14
---

# Phase 1 Plan 02: Search Index Hardening and Memory Copy Summary

**The pure index now keeps the SIDX-01 contract for any term string and grows linearly with a hostile long word, and the store keeps a memory copy per index file path that yields to a newer file from another process and survives a failed save.**

## Performance

- **Duration:** about 13 min
- **Started:** 2026-12-14T07:26:24Z
- **Completed:** 2026-12-14T07:39Z
- **Tasks:** 2 of 2
- **Files:** 4 modified

## Accomplishments

- `domain/search-index.ts`:
  - `MAX_EXPANDED_WORD_POINTS = 64`. `endingsOf` returns a longer word whole.
  - `indexOver` computes the positions whose lowercased name or description holds a `wordsOf` word longer than 64 code points (`flatMap` over the positions). `candidates` returns the MiniSearch hits plus that set, in catalog order, for a non-empty word list. An empty word list still returns every entry.
  - `LONE_SURROGATE = /\p{Cs}/u`. `queryWordsOf` drops a word that matches it.
  - `loadSearchIndex` returns `undefined` when `miniSearch.documentCount !== entries.length`.
  - Every length is counted in code points with `Array.from`.
- `persistence/search-index-io.ts`:
  - `createSearchIndexStore` owns a `Map<absolute index file path, { manifestPath, stamp, index }>`.
  - `open` takes the stamp. It returns the memory copy when the catalog path matches and the stamp is deep-equal, without a look at the file. Otherwise it tries the file and records a loaded file in memory. Otherwise it rebuilds.
  - `readSavedIndex` returns `{ stamp, index }`, so `open` records the copy without a non-null assertion.
  - `rebuild` deletes the memory entry first. It saves and records the copy only when the second stamp equals the first (WR-01).
  - `save` wraps `atomicWriteText` in its own `try` and logs `search index save failed for SCOPE/NAME: <errorMessage>` under `search-index`.
  - `refresh` keeps its single outer `try` and leaves a memory copy through `rebuild`.
  - `saveWhenUnchanged` is gone: its stamp check moved into `rebuild`, whose one `return` satisfies `sonarjs/no-invariant-returns`.

## Task Commits

1. **Task 1: keep the contract for any term and bound the index size:** `57402a41` (feat(search): bound long words and keep the contract for any term)
2. **Task 2: keep a memory copy per index file and prove two stores stay current:** `54041b9e` (feat(search): keep the search index in memory and on disk)

## Test-first record (seen failing before the code existed)

The repository forbids a separate failing-test commit, because the hook runs the staged tests. Each task's tests and code went in one commit. Before each source change I ran the new tests against the old code.

- Task 1, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-index.test.ts`: 40 tests, 35 pass, 5 fail:
  - "SIDX-01: candidates for a term that starts with a low surrogate include every plugin a plain scan finds" (the scan finds `emoji-bot`, the index does not)
  - "a catalog with one 5,000-code-point word saves an index under 50,000 characters" (took 1.5 s and failed the bound)
  - "only a word longer than 64 code points makes its plugin a candidate for an unrelated word" (`[]` instead of `["edge-65"]`)
  - "a reloaded index keeps a plugin with a word longer than 64 code points a candidate"
  - "SIDX-05: a saved index built over another number of entries does not load"
- Task 2, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/search-index-io.test.ts`: 21 tests, 18 pass, 3 fail:
  - "SIDX-02: open answers from memory without the file or the catalog while the catalog is unchanged" (reader count 2, expected 1)
  - "SIDX-02: open answers from the memory copy that refresh left" (reader count 2, expected 1)
  - "open answers from memory and logs when the index cannot be saved" (`open` rejected with `EISDIR` from the rename)
- These cases pass against the old code as well. They guard behavior that a wrong memory implementation would break:
  - SIDX-04, "a memory copy of an older catalog gives way to the file another store wrote".
  - "WR-01: a catalog that changes during the read leaves no memory copy and no file".
  - "open does not use a memory copy built from another catalog path with an equal stamp".

## Verification (commands run, results)

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-index.test.ts`: exit 0, 40 tests, 40 pass.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/search-index.ts`: exit 0 (100%, quiet pass).
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/search-index-io.test.ts`: exit 0, 21 tests, 21 pass. All 15 cases from 01-01 are unchanged and still pass.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/persistence/search-index-io.ts`: exit 0 (100%, quiet pass).
- `npx tsc --noEmit -p .`: exit 0 after each task.
- `npx eslint <source> <test>` for each task: exit 0.
- `node_modules/.bin/fallow health --fail-on-issues`: exit 0, "0 above threshold".
- `node_modules/.bin/fallow dead-code --fail-on-issues --format human`: exit 0, "No issues found". No `unused-type` marker was needed.
- `node_modules/.bin/fallow dupes --fail-on-issues --format human`: exit 0, "No code duplication found".
- `npm run test:modules`: exit 0, run once before the Task 2 commit. No scope-tree expectation needed a change.
- Acceptance greps:
  - `domain/search-index.ts` is the only file under `extensions test features scripts` that imports `minisearch`.
  - The source contains `MAX_EXPANDED_WORD_POINTS = 64`.
  - `search index save failed` appears in both the store and its test.
  - The store calls `loadSearchIndex(` and `atomicWriteText(`.
  - `git diff --quiet 721e1486 HEAD -- .fallowrc.json` exited 0.
  - The typebox envelope schema is unchanged. The only `schemaVersion` diff line is a re-indent inside `save`.
- Forbidden-reference grep (`P1-DC|Pitfall|plan 0|phase N|wave`) over the four files found nothing.

### Pre-commit hook results

- Task 1:
  - `SKIP=npm-check pre-commit run --files <2 paths>` exited 0 and rewrote nothing.
  - `git commit -F … -- <2 paths>` exited 0. `npm run check:commit` passed in the pre-commit pass, and gitlint passed.
- Task 2:
  - `SKIP=npm-check pre-commit run --files <2 paths>` exited 0 and rewrote nothing.
  - `git commit -F … -- <2 paths>` exited 0. `npm run check:commit` passed, and gitlint passed.

## Files Created/Modified

- `extensions/pi-claude-marketplace/domain/search-index.ts`: the long-word cap, the always-candidate set, the lone-surrogate rule, and the document-count check
- `test/domain/search-index.test.ts`: the contract table now runs over `contractEntries()`, which adds a 70-code-point word, `😀bot`, and `x😀y`. It has 8 new rows: a long-word middle, a term over 64 code points, two astral terms, and four lone-surrogate terms. New cases cover the middle of a long word, the size bound, the 64/65 boundary, the empty catalog, a reloaded long word, and the count mismatch.
- `extensions/pi-claude-marketplace/persistence/search-index-io.ts`: `MemoryCopy`, `IndexTarget`, `targetOf`, `save`, and the memory-aware `open`, `rebuild`, and `refresh`
- `test/persistence/search-index-io.test.ts`: a `writeCatalog` helper, which `createSearchScope` now uses, and six new cases (refresh memory, memory reuse, two stores, WR-01 memory, another catalog path, failed save)

## Decisions Made

- `schemaVersion` stays 1. Nothing has shipped the 01-01 word rules. A file saved under them stores every ending of a long word, and the always-candidate set is recomputed on load, so such a file still keeps the contract. The comment at the literal still requires the next shipped rule change to raise it.
- The always-candidate set lives in `indexOver`, so build and load compute it in the same way.
- `rebuild` saves, then records the copy. A failed save cannot stop the copy, because `save` catches its own error.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Removed `saveWhenUnchanged` and passed an `IndexTarget` to the store steps**
- **Found during:** Task 2
- **Issue:** The plan's notes allowed passing the memory map or moving steps into the factory. `rebuild(readCatalog, memory, indexFile, origin, manifestPath, before)` would carry six parameters.
- **Fix:** A module-private `IndexTarget { indexFile, origin, manifestPath }` from `targetOf(locations, marketplace, manifestPath)` feeds `readSavedIndex(target, stamp)` and `rebuild(readCatalog, memory, target, before)`. The WR-01 stamp check moved into `rebuild`, which now has one `return`, so `saveWhenUnchanged` is no longer needed. The new `save` holds the failed-save `try`. Behavior matches the plan.
- **Files modified:** `extensions/pi-claude-marketplace/persistence/search-index-io.ts`
- **Commit:** `54041b9e`

**2. [Rule 2 - Missing coverage] Added two cases beyond the plan's behavior list**
- **Found during:** Tasks 1 and 2
- **Issue:**
  - The plan requires the always-candidate set on load, but no listed case loads an index that holds a long word.
  - `refresh` now leaves a memory copy, but no listed case proves it.
- **Fix:**
  - Added "a reloaded index keeps a plugin with a word longer than 64 code points a candidate".
  - Added "SIDX-02: open answers from the memory copy that refresh left".
- **Files modified:** `test/domain/search-index.test.ts`, `test/persistence/search-index-io.test.ts`
- **Commits:** `57402a41`, `54041b9e`

**Total deviations:** 2 auto-fixed (1 Rule 3, 1 Rule 2). **Impact:** none on the planned behavior. Every file the plan names changed, and no other file changed.

## Issues Encountered

None.

## Known Stubs

None. `drop` arrives with 01-04, as the plan's artifact table assigns.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- For 01-03 (update writers): `searchIndexStore.refresh(locations, name)` now leaves a memory copy in the process-wide store, besides the file. The signatures of `open` and `refresh` are unchanged. `refresh` never rejects. A failed save inside it logs `search index save failed for SCOPE/NAME: …`, not `refresh failed`.
- For 01-04 (`drop` and the catalog-only proof):
  - `drop` must delete the memory entry `memory.delete(await locations.searchIndexFile(name))` as well as the file, inside one `try` that logs `search index drop failed for NAME: …`.
  - The map lives in the `createSearchIndexStore` closure as `memory`.
  - The key is the absolute path that `locations.searchIndexFile` returns.
  - Without the memory delete, a re-add of a path-source catalog with an unchanged stamp would answer from the old copy.
- Tests that use the process-wide `searchIndexStore` across temporary homes cannot collide, because the key is the absolute index file path.

## Self-Check: PASSED

- All four modified files exist on disk.
- Commits `57402a41` and `54041b9e` are ancestors of HEAD on `features/plugin-search`.
- `git rev-list --count 721e1486..54041b9e` = 2.
