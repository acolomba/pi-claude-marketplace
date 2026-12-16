---
phase: 05-plain-scan-and-match-fields
plan: 03
subsystem: search
tags: [search, dependency-removal, minisearch, reset, locations]

requires:
  - phase: 05-plain-scan-and-match-fields
    provides: "05-01 left reset as the last user of the index store"
provides:
  - "No index module, no index store, no searchIndexFile path, and no minisearch dependency in the extension"
  - "reset drops only the completion caches of each marketplace that its sweep removed"
  - "The four search scenarios after catalog changes cite SCAN-01"
affects: [05-06 (documents that still name the index)]

actuals:
  tokens: 18801
  tasks: 2
  commits: 2
plan_head_before: 11daf10bea388cf858df97cb6ebd6959aadbb650
plan_head_after: 891ee9c6a474dc7e27a306cc53a6fff1ae27f9ad

tech-stack:
  added: []
  removed: [minisearch]
  patterns:
    - "A dependency leaves by the reverse patch of the commit that added it, checked by a numstat gate, never by an npm command"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - test/orchestrators/reset/reset.test.ts
    - extensions/pi-claude-marketplace/persistence/locations.ts
    - test/persistence/locations.test.ts
    - features/plugin/search.feature
    - package.json
    - package-lock.json
  deleted:
    - extensions/pi-claude-marketplace/domain/search-index.ts
    - extensions/pi-claude-marketplace/persistence/search-index-io.ts
    - test/domain/search-index.test.ts
    - test/persistence/search-index-io.test.ts

key-decisions:
  - "The four retitled scenarios were edited by a sed that matched only their four titles; no step changed"

patterns-established: []

requirements-completed: [SCAN-01, SCAN-02]

coverage:
  - id: D1
    description: "The index modules, their tests, and minisearch are gone, and reset drops no index"
    requirement: SCAN-01
    verification:
      - kind: unit
        ref: "node --test reset.test.ts, sweep.test.ts, plugin/search.test.ts (99 tests); direct coverage of reset.ts 100%; tsc, fallow, test:corresponding green"
        status: pass
    human_judgment: false
  - id: D2
    description: "package.json and package-lock.json differ from d2b49fa2 by exactly 1 and 7 removed lines"
    requirement: SCAN-01
    verification:
      - kind: other
        ref: "git diff --numstat d2b49fa2 -- package.json package-lock.json prints 0/7 0/1"
        status: pass
    human_judgment: false
  - id: D3
    description: "ScopedLocations has no searchIndexFile; no file outside .planning names the index, the library, or a SIDX ID"
    requirement: SCAN-01
    verification:
      - kind: unit
        ref: "node --test locations.test.ts (41 tests); direct coverage of locations.ts 100%; the three code-tree greps print 0"
        status: pass
    human_judgment: false
  - id: D4
    description: "The four search scenarios after a catalog change keep their steps and pass, citing SCAN-01"
    requirement: SCAN-02
    verification:
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature: 50 scenarios, 459 steps passed"
        status: pass
    human_judgment: false

duration: 13min
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 03: Remove the search index modules, the index path, and MiniSearch Summary

The extension no longer ships the search index: `reset` drops only the completion caches, the two index modules and their tests are deleted, `minisearch` left `package.json` and `package-lock.json` by a reverse patch, `ScopedLocations.searchIndexFile` is gone, and the four scenarios that search after a catalog change cite SCAN-01.

## Performance

- Duration: about 13 minutes of execution (2026-12-15T15:05Z to 2026-12-15T15:18Z)
- Tasks: 2
- Files: 7 modified, 4 deleted
- Task 1 hook wall time: 181 s (the full commit hook, with `npm run check:commit` running direct coverage for every source-test pair, because the commit staged the dependency files)
- Task 2 hook wall time: 112 s

## Accomplishments

- `reset.ts` lost the store import, the `searchIndexStore.drop` call with its `no-await-in-loop` line, and got back its one-line doc of `dropCompletionCaches`; `reset.test.ts` lost the SIDX-05 case (reverse patch of `8f68cc8c^..d2b49fa2`).
- `domain/search-index.ts`, `persistence/search-index-io.ts`, `test/domain/search-index.test.ts`, and `test/persistence/search-index-io.test.ts` are deleted (1,673 lines).
- `minisearch` left by the reverse patch of `8f68cc8c`. Numstat against `d2b49fa2`: `package-lock.json` 0 added, 7 removed; `package.json` 0 added, 1 removed. No npm command ran; `node_modules/minisearch` is still on disk, and the next `npm ci` removes it.
- `ScopedLocations.searchIndexFile`, its doc, its implementation, and its test rows (member list, path table, containment table, name-check table) are gone (reverse patch). CodeGraph and `git grep` find no caller.
- The four scenario titles end in `(SCAN-01)` instead of `(SIDX-03)`, `(SIDX-03)`, `(SIDX-05)`, and `(SIDX-04)`.

## Task Commits

1. Task 1 (tracer), reset drops no index, and the modules and MiniSearch leave together: `aa2aa601` refactor(search): remove the search cache modules and MiniSearch
2. Task 2, the scope paths lose the index path, and the scenarios cite SCAN-01: `891ee9c6` refactor(search): drop the cache path that search no longer uses

## Files Created/Modified

- `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts`: no index drop.
- `test/orchestrators/reset/reset.test.ts`: the index case and its two imports removed.
- `extensions/pi-claude-marketplace/persistence/locations.ts`: no `searchIndexFile`.
- `test/persistence/locations.test.ts`: its rows removed.
- `features/plugin/search.feature`: four titles retitled.
- `package.json`, `package-lock.json`: `minisearch` removed.
- Deleted: the two index modules and their tests.

## Decisions Made

- The scenario titles were changed by one `sed` that matched only the four titles (anchored on `Scenario: A search after ...` and the SIDX ID at the line end); the diff shows four changed lines and no step change.
- The tracer gate after Task 1 relied on the verify run on the same tree plus the commit hook's `check:commit` pass; the tree did not change between the verify and the commit.

## Deviations from Plan

None - plan executed exactly as written. The line numbers of the four scenarios moved by 9 (811, 861, 908, 944 instead of 802, 852, 899, 935) because 05-02 added a scenario; the titles were found by text, so this did not matter. The plan's interfaces named `d2b49fa2`; no task file changed between `d2b49fa2` and `11daf10b` except `features/plugin/search.feature` (05-02's new scenario), so both reverse patches applied cleanly.

## Check Results

Task 1:
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reset/reset.test.ts test/orchestrators/reset/sweep.test.ts test/orchestrators/plugin/search.test.ts`: exit 0, 99 tests, 99 pass, 0 `not ok`.
- `CI=1 npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/reset/reset.ts`: exit 0, 100% (branches 77/77, functions 26/26, lines 455/455).
- `npx tsc --noEmit`: exit 0. `npm run fallow`: exit 0. `npm run test:corresponding`: exit 0.
- Numstat gate: `0/7 0/1 `.
- Files on disk: 0. Importers of the modules or `minisearch`: 0. Names of the index outside `.planning`: 13, all in `locations.ts` and its test (as expected before Task 2).
- `SKIP=npm-check pre-commit run --files <4 existing files>`: exit 0 twice. Commit hook, `npm run check:commit` included: passed (181 s).

Task 2:
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/locations.test.ts`: exit 0, 41 tests, 0 fail.
- `CI=1 npm run test:coverage:direct -- extensions/pi-claude-marketplace/persistence/locations.ts`: exit 0, 100% (branches 32/32, functions 12/12, lines 454/454).
- `npx tsc --noEmit`: exit 0. `npm run fallow`: exit 0. `npm run check:features`: exit 0.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: exit 0, 50 scenarios (50 passed), 459 steps (459 passed).
- `SIDX-0` in the feature: 0. Retitled `(SCAN-01)` scenarios: 4. Index names outside `.planning`: 0. SIDX IDs under `extensions test features docs scripts`: 0. `cache/search` outside the sweep test and the search test: 0.
- `SKIP=npm-check pre-commit run --files <3 files>`: exit 0 twice. Commit hook, `npm run check:commit` included: passed (112 s).

Not run: `npm run check` (the orchestrator runs it after the wave), the cucumber `builtin` profile, and the integration suite.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- MISSING as intended: the four deleted files.
- FOUND: aa2aa601, 891ee9c6 (ancestors of HEAD).
