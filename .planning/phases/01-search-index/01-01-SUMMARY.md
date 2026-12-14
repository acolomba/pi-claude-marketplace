---
phase: 01-search-index
plan: 01
status: complete
subsystem: search
tags: [minisearch, search-index, persistence, marketplace-add]

requires: []
provides:
  - "minisearch ^7.2.0 runtime dependency (lock 7.2.0), one importer: domain/search-index.ts"
  - "domain/search-index.ts: SearchEntry, SearchOrigin, SearchCandidate, SearchIndex, buildSearchIndex, loadSearchIndex"
  - "persistence/search-index-io.ts: SearchIndexStore { open, refresh }, createSearchIndexStore, searchIndexStore"
  - "ScopedLocations.searchIndexFile(marketplace) -> <cacheDir>/search/<marketplace>.json"
  - "settleAddedMarketplace awaits searchIndexStore.refresh(locations, name) after the state save"
  - "D-PS-01 Key Decisions row in .planning/PROJECT.md"
affects: [01-02, 01-03, 01-04, 01-05, search command]

actuals:
  tokens: 13600
  tasks: 2
  commits: 2
plan_head_before: 14b7608cc91248e654f732917d4d2b075a14272c
plan_head_after: 96f4f7db358cedd1dee256549e106d4092ee187d

tech-stack:
  added: [minisearch@7.2.0]
  patterns:
    - "Index value as an object literal with methods (candidates, savedIndex), so Phase 2's first caller needs no fallow exemption"
    - "Store factory plus process-wide store in one file, with the accepted unused-export marker on the factory"
    - "Never-reject eager step: refresh wraps its whole body in one try and logs under the search-index tag"

key-files:
  created:
    - extensions/pi-claude-marketplace/domain/search-index.ts
    - extensions/pi-claude-marketplace/persistence/search-index-io.ts
    - test/domain/search-index.test.ts
    - test/persistence/search-index-io.test.ts
  modified:
    - package.json
    - package-lock.json
    - extensions/pi-claude-marketplace/persistence/locations.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
    - test/persistence/locations.test.ts
    - test/orchestrators/marketplace/add.test.ts
    - test/edge/register.test.ts
    - test/orchestrators/plugin/bootstrap.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - .planning/PROJECT.md

key-decisions:
  - "D-PS-01: MiniSearch ^7.2.0 is the search library, a candidate filter only, with domain/search-index.ts as its sole importer"
  - "The file write and the WR-01 re-stat live in a separate saveWhenUnchanged step, because sonarjs/no-invariant-returns rejects a rebuild that always returns the same value"

patterns-established:
  - "Search index envelope { schemaVersion: 1, manifestPath, stamp: { size, mtimeMs }, entries, index }, written as one line by atomicWriteText"

requirements-completed: [SIDX-01, SIDX-02, SIDX-03]

coverage:
  - id: D1
    description: "The pure index returns every plugin a plain lowercase substring scan finds, ANDs words, and keeps only name and description"
    requirement: SIDX-01
    verification:
      - kind: unit
        ref: "test/domain/search-index.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "The file store writes a one-line envelope, a second store answers from the file alone, and every stale or foreign file is rebuilt"
    requirement: SIDX-02
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "marketplace add leaves <extensionRoot>/cache/search/<name>.json that a store with a rejecting reader opens"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/add.test.ts#SIDX-03: marketplace add leaves a search index that a fresh store opens from the file"
        status: pass
    human_judgment: false
  - id: D4
    description: "searchIndexFile refuses unsafe names and symlinked intermediate directories (NFR-10)"
    requirement: SIDX-02
    verification:
      - kind: unit
        ref: "test/persistence/locations.test.ts"
        status: pass
    human_judgment: false

duration: 27 min
completed: 2026-12-14
---

# Phase 1 Plan 01: Search Index Tracer Summary

**MiniSearch-backed candidate filter over each catalog's plugin names and descriptions, saved by `marketplace add` as a one-line file under `cache/search/` that a fresh store answers from without reading the catalog.**

## Performance

- **Duration:** about 27 min
- **Started:** 2026-12-14T06:41:16Z
- **Completed:** 2026-12-14T07:08Z
- **Tasks:** 2 of 2
- **Files:** 14 (4 created, 10 modified)

## Accomplishments

- `domain/search-index.ts` is the only module that imports `minisearch`. It lowercases whole texts, splits them with MiniSearch's default splitter, and stores each word with all of its endings of two or more code points. Queries AND their words with prefix matching. A term list with no query word of two or more code points makes every plugin a candidate.
- `persistence/search-index-io.ts` holds the typebox envelope (`schemaVersion: 1`, `manifestPath`, `stamp`, `entries`, `index`). `open` reuses the file only when the catalog path and the stamp match and the saved index loads. Any other file is rebuilt. `refresh` rebuilds a recorded marketplace and never rejects. A catalog that changes during the read gets no file (WR-01).
- `ScopedLocations.searchIndexFile` gives `<cacheDir>/search/<marketplace>.json` after `assertSafeName` and `assertPathInside`.
- `settleAddedMarketplace` calls `searchIndexStore.refresh(locations, name)` between the completion-cache step and the mirror seeding.
- `.planning/PROJECT.md` has the D-PS-01 row and a new `_Last updated:` line.

## Task Commits

1. **Task 1: tracer, from `marketplace add` to an index file that a fresh store opens:** `8f68cc8c` (feat(search): index a marketplace catalog when it is added)
2. **Task 2: record D-PS-01:** `96f4f7db` (docs: record MiniSearch as the search library)

## Dependency install

- The precondition `npm view minisearch@7.2.0 dist.integrity` printed `sha512-dqT2XBYUOZOiC5t2HRnwADjhNS2cecp9u+TJRiJ1Qp/f5qjkeT5APcGPjHw+bz89Ms8Jp+cG4AlE+QZ/QnDglg==` (met). `npm view` shows only `prepublishOnly` among lifecycle scripts, and no install script.
- I ran `npm install --save --ignore-scripts minisearch@^7.2.0`, which exited 0.
- `git diff --stat` of `package-lock.json` for Task 1 was `package-lock.json | 7 +++++++` (`1 file changed, 7 insertions(+)`). The diff holds only the root `"minisearch": "^7.2.0"` line and the `node_modules/minisearch` entry (version 7.2.0, the registry tarball, the expected integrity, MIT). `package.json` changed by one line (A4 holds).

## Verification (commands run, results)

- `npx tsc --noEmit -p .` exited 0 the first time it ran. A1 holds: the default import and the type imports of `minisearch` typecheck under NodeNext.
- `npx eslint --fix <4 sources + 4 tests>`: the first run reported `sonarjs/no-invariant-returns` on `rebuild`. I moved the save into `saveWhenUnchanged`, and the run then exited 0.
- `node_modules/.bin/fallow dead-code --fail-on-issues --format human` reported "No issues found" with no `unused-type` marker. A5 holds.
- `node_modules/.bin/fallow health --fail-on-issues` exited 0, and `node_modules/.bin/fallow dupes --fail-on-issues` exited 0.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/search-index.test.ts` passed 25 tests.
- The same command on `test/persistence/search-index-io.test.ts` passed 15 tests.
- On `test/persistence/locations.test.ts` it passed 43 tests.
- On `test/orchestrators/marketplace/add.test.ts` it passed 255 tests.
- `npm run test:coverage:direct -- <source>` exited 0 for each of `domain/search-index.ts`, `persistence/search-index-io.ts`, `persistence/locations.ts`, and `orchestrators/marketplace/add.ts`, at 100%.
- The first `npm run test:modules` had 8 failures, all scope-tree enumerations (see Deviations). After the update it exited 0.
- I ran these tracer `<verify>` commands again after the Task 1 commit:
  - The `--test-name-pattern 'SIDX-03: marketplace add leaves a search index that a fresh store opens from the file'` run passed 1 test.
  - The four-file run passed 338 tests.
  - The dependency, single-importer, and call-site grep gate exited 0.
  - The `searchIndexFile(marketplace: string): Promise<string>` grep exited 0.
  - `git diff --quiet 14b7608c HEAD -- .fallowrc.json` exited 0, so `.fallowrc.json` is unchanged.
- Task 2:
  - The row and `_Last updated:` grep gate exited 0, and the row-above-Evolution check exited 0.
  - `git show --stat HEAD` gives `.planning/PROJECT.md | 3 +++`, with three insertions and no deletions.

### Pre-commit hook results

- Task 1:
  - `SKIP=npm-check pre-commit run --files <13 paths>` exited 0 and rewrote nothing.
  - `git commit -F … -- <13 paths>` exited 0. In the pre-commit pass, `npm run check:commit` passed: package files were staged, so it ran all pairs. In the commit-msg pass it skipped and gitlint passed.
- Task 2:
  - `SKIP=npm-check pre-commit run --files .planning/PROJECT.md` exited 0 and rewrote no line.
  - `git commit` exited 0, and no hook failed.

## Files Created/Modified

- `extensions/pi-claude-marketplace/domain/search-index.ts`: the pure index (word rules, build, load, candidates)
- `extensions/pi-claude-marketplace/persistence/search-index-io.ts`: the envelope schema, the stamp, `open`, `refresh`, and the process-wide `searchIndexStore`
- `extensions/pi-claude-marketplace/persistence/locations.ts`: `searchIndexFile` in the interface and in the bundle
- `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts`: the refresh call and the extended doc comment
- `test/domain/search-index.test.ts`: the contract test against a plain scan, AND, the candidate shape, duplicates, extra fields, round trip, and load failures
- `test/persistence/search-index-io.test.ts`: the envelope, file reuse, five rebuild rows, ENOENT, both WR-01 cases, refresh logging, an empty catalog, and a stale-entries refresh
- `test/persistence/locations.test.ts`: `LOCATION_KEYS`, the contained path, a symlink row, and an unsafe-name row
- `test/orchestrators/marketplace/add.test.ts`: the new SIDX-03 case and two tree expectations
- `test/edge/register.test.ts`, `test/orchestrators/plugin/bootstrap.test.ts`, `test/orchestrators/reconcile/apply.test.ts`: tree expectations only
- `package.json`, `package-lock.json`: the dependency
- `.planning/PROJECT.md`: the D-PS-01 row and the `_Last updated:` line

## Decisions Made

- I followed the plan as specified: `atomicWriteText` writes a one-line envelope, `refresh` rebuilds whatever the file holds, the memory map is left for 01-02, and the factory plus the process-wide store sit in one file with the `unused-export` marker.
- `candidates` spreads `origin` and the normalized entry, `{ ...origin, ...entry }`. Normalization keeps only `name` and `description`, and `description` only when the entry has one, so the candidate shape stays exact.
- `loadSearchIndex` normalizes the entries it receives too, because typebox `Type.Object` admits extra properties in a saved envelope.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Moved the save out of `rebuild`**
- **Found during:** Task 1, ESLint
- **Issue:** `sonarjs/no-invariant-returns` failed `rebuild` as the plan describes it: both of its paths return the build.
- **Fix:** A module-private `saveWhenUnchanged(indexFile, manifestPath, before, index)` takes the second stamp, returns early on a WR-01 mismatch, and otherwise writes. `rebuild` reads, builds, awaits the save, and returns. The behavior is unchanged.
- **Files modified:** `extensions/pi-claude-marketplace/persistence/search-index-io.ts`
- **Commit:** `8f68cc8c`

**2. [Rule 3 - Blocking] Tree expectations of other owner tests (allowed by the plan's `test:modules` instruction)**
- **Found during:** Task 1, `npm run test:modules` (8 failures)
- **Issue:** These cases list a scope tree after an add, and the add now writes `cache/`, `cache/search/`, and `cache/search/<name>.json`.
- **Fix:** I added those paths only, and changed no other expectation:
  - `test/orchestrators/marketplace/add.test.ts` "swallows each cache hygiene failure without rewriting the durable add" (the `names` and `plugins` subtests). The final tree is now the committed tree plus the three index paths: the index step runs after the snapshot taken at the completion-cache step. The plan named the D-03-INV tree update in the same file.
  - `test/orchestrators/plugin/bootstrap.test.ts` `bootstrappedScopeTree()`, used by three cases: "D-PL8-19: adds the canonical marketplace…", "converges on a second bootstrap…", and "writes into the user scope only…". It now includes `cache/search/claude-plugins-official.json`.
  - `test/edge/register.test.ts` "runs registered bootstrap through the supplied lifecycle cache and the real add": the user tree now includes `cache/search/claude-plugins-official.json`.
  - `test/orchestrators/reconcile/apply.test.ts`:
    - "RECON-01: adds every declared marketplace… (first/middle/last)": the project tree now includes `cache/search/alfa-mp.json` and `zulu-mp.json`.
    - "RECON-04: both scopes reconcile in one invocation…": the project tree includes `p-mp.json`, and the user tree includes `u-mp.json`.
- **Files modified:** the four test files above
- **Commit:** `8f68cc8c`

**Total deviations:** 2 auto-fixed (both Rule 3). **Impact:** the store behaves as the plan specifies. Three test files outside the plan's file list changed, as its `test:modules` instruction allowed.

## Issues Encountered

None.

## Known Stubs

None. `SearchIndexStore` has no `drop` and no memory copy yet. Plans 01-02 and 01-04 add them, as the plan's artifact table assigns.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- Ready for 01-02: the memory map keyed by the absolute index file path, failed-save handling (`search index save failed for SCOPE/NAME: …`), the 64-code-point long-word cap, the lone-surrogate rule, and the document-count check in `loadSearchIndex`.
- For 01-02:
  - `saveWhenUnchanged` is where the failed-save `try` goes.
  - `rebuild` and `saveWhenUnchanged` take `readCatalog` and their other arguments as plain parameters, with no closure over the factory.
  - A memory map would need to be passed in, or the steps moved into the factory, within the complexity ceilings.
- The three store-touching call sites still to come (update, remove, reset) and the PUP-2 sync will change tree expectations in owner tests the same way. Expect `cache/search/<name>.json` entries in any test that lists a scope tree after a catalog change.
- A2, the check under Pi's real loader, remains for 01-05.

## Self-Check: PASSED

- All four created files exist on disk.
- Commits `8f68cc8c` and `96f4f7db` are ancestors of HEAD on `features/plugin-search`.
- The plan made 2 commits (`git rev-list --count 14b7608c..HEAD` = 2).
