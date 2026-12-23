---
phase: 01-search-index
plan: 04
status: complete
subsystem: search
tags: [minisearch, search-index, marketplace-remove, reset, spd-01]

requires:
  - phase: 01-search-index (plan 01)
    provides: "SearchIndexStore, searchIndexStore, ScopedLocations.searchIndexFile, the search-index debug-log tag"
  - phase: 01-search-index (plan 02)
    provides: "the per-store memory map keyed by the absolute index file path; rebuild deletes the memory entry before it reads the catalog"
provides:
  - "SearchIndexStore.drop(locations, marketplace): deletes the memory copy and the index file, never rejects, logs `search index drop failed for NAME: ...` under `search-index`"
  - "runPostRemoveCleanup awaits searchIndexStore.drop(locations, name) after its completion-cache try and before the plugin-data loop and the partial-removal return"
  - "dropCompletionCaches (reset) awaits searchIndexStore.drop(locations, name) for each swept marketplace, after dropMarketplaceCache"
  - "Store cases for the unreadable catalog, the catalog-only answer (SPD-01), the process-wide store's fields (SIDX-01), and refresh idempotency"
affects: [01-05, search command]

actuals:
  tokens: 5305
  tasks: 2
  commits: 2
plan_head_before: a5d968a3ddeb4a1c6c5e3d630230a9a637d919d0
plan_head_after: 34a3e0302a9631a3608ce86699cda1bdf569eab2

tech-stack:
  added: []
  patterns:
    - "A post-commit drop step that cannot reject: one try around the path getter, the memory delete, and `rm(..., { force: true })`, with the failure in the debug log"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/search-index-io.ts
    - test/persistence/search-index-io.test.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - test/orchestrators/marketplace/remove.test.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/reset/sweep.test.ts

key-decisions:
  - "drop runs `rm` without `recursive`: a directory at the index path was not written by the store, so it stays and the failure is logged"
  - "SPD-01 stays open after this plan: the index half (catalog only, no plugin directory) is proven here; the row half belongs to the search command"

patterns-established:
  - "A test of the process-wide searchIndexStore uses its own temporary scope, because the memory map is keyed by absolute path"

requirements-completed: [SIDX-05]

coverage:
  - id: D1
    description: "drop deletes the file and the memory copy, so the next open reads the catalog again and writes the file again"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-03: drop deletes the file and the memory copy, so the next open rebuilds"
        status: pass
    human_judgment: false
  - id: D2
    description: "drop never rejects: a missing file and a second drop log nothing; a refused name and a directory at the index path log one `search index drop failed` line"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-03: drop of a marketplace with no index file resolves and logs nothing"
        status: pass
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-03: a second drop leaves no file and logs nothing"
        status: pass
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#NFR-10: drop of a name the index path refuses resolves and logs"
        status: pass
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-03: drop leaves a directory at the index path in place and logs"
        status: pass
    human_judgment: false
  - id: D3
    description: "marketplace remove deletes the marketplace's index file; outcome and notification unchanged"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/remove.test.ts#SIDX-03: marketplace remove deletes the marketplace's search index"
        status: pass
    human_judgment: false
  - id: D4
    description: "reset removes the index file of each swept marketplace; the harness log is unchanged; the sweep removes cache/search with the extension root"
    requirement: SIDX-05
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/reset.test.ts#SIDX-05: reset removes the search index of each marketplace it swept"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts#RST-02: clears the extension root, keeps the neutral directory and the shared data, and returns the swept records"
        status: pass
    human_judgment: false
  - id: D5
    description: "An unreadable catalog makes open reject with the reader's own error and keeps nothing in memory or on disk"
    requirement: SIDX-05
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-05: open rejects with the reader's own error and keeps nothing"
        status: pass
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-05: open over a catalog that is not JSON rejects with InvalidMarketplaceManifestError"
        status: pass
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-05: a catalog deleted after an open makes open reject and drops the memory copy"
        status: pass
    human_judgment: false
  - id: D6
    description: "The index answers from the catalog alone: missing plugin directories are candidates, and a plugin.json description never appears"
    requirement: SPD-01
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SPD-01: open answers from the catalog alone and never reads a plugin directory"
        status: pass
    human_judgment: false
  - id: D7
    description: "The process-wide store searches no tag or keyword"
    requirement: SIDX-01
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-01: the process-wide store searches no tag or keyword of a catalog entry"
        status: pass
    human_judgment: false
  - id: D8
    description: "Two refreshes over an unchanged catalog leave byte-identical files"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/persistence/search-index-io.test.ts#SIDX-03: two refreshes over an unchanged catalog leave byte-identical files"
        status: pass
    human_judgment: false

duration: 12 min
completed: 2026-12-14
---

# Phase 1 Plan 04: Search Index Drop on Remove and Reset Summary

**`SearchIndexStore.drop` deletes a marketplace's index file and memory copy and never rejects. `marketplace remove` (and `apply`'s removes) and `reset` call it. New store cases prove that an unreadable catalog keeps nothing and that the index answers from the catalog alone.**

## Performance

- **Duration:** about 12 min
- **Started:** 2026-12-14T08:15:15Z
- **Completed:** 2026-12-14T08:27:34Z
- **Tasks:** 2 of 2
- **Files:** 7 modified

## Accomplishments

- `persistence/search-index-io.ts`:
  - `SearchIndexStore` has a new member, `drop(locations, marketplace)`, with a doc comment.
  - The factory implements it in one `try`. The `try` gets the path from `await locations.searchIndexFile(marketplace)`, deletes the memory entry for that path, and runs `rm(indexFile, { force: true })`. The `catch` logs `search index drop failed for NAME: …` under `search-index`.
  - The file header names `drop`.
  - The store has no class, and `drop` takes no state lock.
- `orchestrators/marketplace/remove.ts`: `runPostRemoveCleanup` awaits `searchIndexStore.drop(locations, name)` directly after the completion-cache `try`/`catch`, before the plugin-data loop and the partial-removal return. The doc comment names the index drop. Its one caller, `runRemoveOutcome`, did not change, and neither did the routes that reach it (`marketplace remove`, `applyMarketplaceRemoves`).
- `orchestrators/reset/reset.ts`: `dropCompletionCaches` awaits `searchIndexStore.drop(locations, name)` in its loop, after `dropMarketplaceCache`. The line carries the same `no-await-in-loop` disable and reason as the lines above it. The doc comment now names the search index. Its one caller, `sweepForRebuild`, did not change.
- `rebuild` already deletes the memory entry before it reads the catalog, and it passes the reader's rejection on unchanged. No wrapping was added.

## Task Commits

1. **Task 1: add `drop` to the store and pin the unreadable-catalog and catalog-only rules:** `6a51fb2f` (feat(search): drop a search index with its marketplace)
2. **Task 2: drop the search index on `marketplace remove` and on `reset`:** `34a3e030` (feat(search): remove the search index on marketplace remove and reset)

## Test-first record (seen failing before the code existed)

The hook runs the staged tests, so each task's tests and code went in one commit. I ran the new tests against the old code first.

- Task 1, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/search-index-io.test.ts`: exit 1, 32 tests, 27 pass, 5 fail. All five `drop` cases failed with `TypeError: searchIndexes.drop is not a function`. This is the intended reason.
  - These new cases prove existing behavior, so they passed at once, as expected:
    - the reader's own error
    - the non-JSON catalog
    - the catalog deleted after an open
    - SPD-01
    - the process-wide store
    - refresh idempotency
  - The deleted-catalog case can fail. It resets the catalog's mtime to a fixed date before the first open and after it restores the bytes. It deletes the index file, then counts reader calls (3). If a memory copy were kept, the third open would use it, and the count would be 2.
- Task 2, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/remove.test.ts test/orchestrators/reset/reset.test.ts test/orchestrators/reset/sweep.test.ts`: exit 1, 124 tests, 122 pass, 2 fail.
  - "SIDX-03: marketplace remove deletes the marketplace's search index" failed on `pathExists(indexFile)`: `true !== false`. This is the intended reason.
  - "SIDX-05: reset removes the search index of each marketplace it swept" failed the same way.
  - The sweep test's new seed `cache/search/mp.json` passed at once, as the plan expects: the sweep removes the extension root's cache, so no expected tree changed.

## Verification (commands run, results)

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/search-index-io.test.ts`: exit 0, 32 tests, 32 pass.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/persistence/search-index-io.ts`: exit 0 (100%, quiet pass).
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/remove.test.ts test/orchestrators/reset/reset.test.ts test/orchestrators/reset/sweep.test.ts`: exit 0, 124 tests, 124 pass.
- `npm run test:coverage:direct -- <path>` for `orchestrators/marketplace/remove.ts`, `orchestrators/reset/reset.ts`, and `orchestrators/reset/sweep.ts`: each exit 0 (100%, quiet pass).
- `npx tsc --noEmit -p .`: exit 0 after each task.
- `npx eslint <changed sources and tests>`: exit 0 after each task.
- `node_modules/.bin/fallow dead-code --fail-on-issues --format human`, `fallow health --fail-on-issues`, and `fallow dupes --fail-on-issues`: each exit 0 after each task. No fallow exemption was added. Fallow did not report `drop` before its callers existed.
- `npm run test:modules`: exit 0 (quiet pass) before the Task 2 commit.
- Acceptance greps and diffs:
  - `grep -q 'searchIndexStore.drop(locations, name)'` on both remove.ts and reset.ts: exit 0.
  - `git diff --quiet a5d968a3 -- .fallowrc.json eslint.config.js rule-packs extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts`: exit 0. These files are unchanged.
  - A grep of the added lines under `extensions` and `test` for `P1-DC|Pitfall|plan 0|phase N|wave|T-01` found nothing (exit 1).
- Diff reading:
  - In remove.ts, the drop comes after the completion-cache `try` and before the plugin-data loop.
  - In reset.ts, it is inside the loop, after `dropMarketplaceCache`.
- `git log --oneline -2` shows the two task commits.

### Pre-commit hook results

- Task 1:
  - `SKIP=npm-check pre-commit run --files <2 paths>` exited 0 and rewrote nothing.
  - `git commit -F … -- <2 paths>` exited 0. `npm run check:commit` passed, and gitlint passed.
- Task 2:
  - `SKIP=npm-check pre-commit run --files <5 paths>` exited 0 and rewrote nothing.
  - `git commit -F … -- <5 paths>` exited 0. `npm run check:commit` passed, including the direct coverage of `sweep.ts`, because its test was staged. gitlint passed.

## Existing expectations changed

None. `npm run test:modules` passed with no change to any owner test's tree listing or debug-log expectation. The only edit to an existing helper is the planned seed line in `seedPopulatedScope` (`test/orchestrators/reset/sweep.test.ts`).

## Files Created/Modified

- `extensions/pi-claude-marketplace/persistence/search-index-io.ts`: `drop` on the interface and the factory, the `rm` import, and one header sentence
- `test/persistence/search-index-io.test.ts`:
  - a `drop` describe with five cases
  - five new `open` cases: the reader's own error, the non-JSON catalog, the deleted catalog, SPD-01, and the process-wide store
  - one `refresh` idempotency case
- `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts`: the import, the drop call, and the doc comment
- `test/orchestrators/marketplace/remove.test.ts`: the SIDX-03 remove case
- `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts`: the import, the drop call in the loop, and the doc comment
- `test/orchestrators/reset/reset.test.ts`: the SIDX-05 reset case and the `mkdir`/`writeFile`/`pathExists` imports
- `test/orchestrators/reset/sweep.test.ts`: the `cache/search/mp.json` seed

## Decisions Made

- The refused-name case is titled `NFR-10: …`, the containment requirement. I left out the plan's threat ID T-01-16, because it is a planning artifact and not a durable ID.
- Besides the plan's two `drop` behaviors, I added a case for a second `drop`: no file is left and nothing is logged. The plan's SIDX-03 idempotency truth names it.
- The SPD-01 case also asserts `candidates(["json"])` is `[]`. A word that appears only in the plugin's `plugin.json` description finds nothing.
- The process-wide store case also asserts that `alpha` finds the entry. This shows the empty `needle` answer is not an index that is empty.
- The remove case asserts the one notification as well as the outcome. The reset case asserts the whole harness log, so it shows the log is unchanged.
- SPD-01 is not marked complete, because the plan's flagged assumption keeps its row half for the search command. SIDX-03 stays pending until 01-05 finishes, because the ready-ids gate blocks it. SIDX-05 is marked complete.

## Deviations from Plan

None - plan executed exactly as written. The extra assertions and the second-drop case listed under Decisions Made add to the planned cases and change no behavior.

**Total deviations:** 0. **Impact:** none.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- For 01-05 (the real-Pi check and the phase gate):
  - All five eager index steps exist: add, update, PUP-2 sync, remove, and reset.
  - `drop` never rejects, so neither `marketplace remove` nor `reset` can fail because of it.
  - A real-Pi check of remove or reset should look for `<scopeRoot>/pi-claude-marketplace/cache/search/<name>.json` on disk. The memory copy cannot be seen from outside the process.
  - `npm run check` was not run here. The orchestrator runs it after this wave.
  - SIDX-03 becomes ready to mark complete once 01-05's SUMMARY exists.
  - SPD-01 stays open for the search command, which owns the row half.

## Self-Check: PASSED

- All seven modified files exist on disk.
- Commits `6a51fb2f` and `34a3e030` are ancestors of HEAD on `features/plugin-search`.
- `git rev-list --count a5d968a3..HEAD` = 2.
