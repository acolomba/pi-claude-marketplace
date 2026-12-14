---
phase: 03-filters-limit-and-speed
plan: 06
subsystem: orchestrators
status: complete
tags: [search, timing, spd-02, live-uat, limit]

requires:
  - phase: 03-filters-limit-and-speed
    provides: "the two-pass search with the limit (03-03) and the search's filters and `--limit` on the command line (03-04)"
provides:
  - "`test/live-uat/search-timing.mjs`, the operator-run timing script for a catalog of 5,000 plugins"
  - "`03-MEASUREMENT.md`, the recorded numbers of one run, every budgeted row met"
  - "the search chooses its first `limit` hits without sorting every hit"
affects: [phase 4 docs (test/live-uat/README.md)]

actuals:
  tokens: 5431
  tasks: 2
  commits: 3
plan_head_before: 5f3f0b3f8e360604bdcde61ccaa3fcfecccd2b38
plan_head_after: 3eaf3f38

tech-stack:
  added: []
  patterns:
    - "A bounded, ordered selection of the first `limit` hits replaces a full sort and a cut; it chooses the same hits as a stable sort"

key-files:
  created:
    - test/live-uat/search-timing.mjs
    - .planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - test/orchestrators/plugin/search.test.ts

key-decisions:
  - "The broad search missed its budget because of a full sort of every hit with the costly name comparison; the fix is in the search, not in the shared comparison"
  - "The second pass's sort is unchanged: it sorts at most `limit` rows except under a file-status filter, whose broad row has no budget"
  - "The test host passes `mode: \"tui\"`, `hasUI`, `isProjectTrusted`, and `sessionManager`, which the command handler needs and the canary's host predates"

requirements-completed: [SPD-02]

duration: 95min
completed: 2026-12-14
---

# Phase 3 Plan 06: The search timing on a catalog of 5,000 plugins Summary

**A committed operator-run script times `/claude:plugin search` on a sandboxed catalog of 5,000 plugins. The broad search first missed its 300 ms budget (664.0 ms); the search now chooses its first 20 hits without sorting all of them, and the recorded run meets every budget (`search e`: 151.2 ms).**

## Performance

- **Duration:** about 95 min, most of it in three runs of the script (about 7 minutes each) and two commit hooks
- **Tasks:** 2 of 2
- **Files:** 2 created, 2 modified

## Accomplishments

- `test/live-uat/search-timing.mjs`: refuses to run, and writes nothing, unless `PI_CODING_AGENT_DIR` resolves to `<repo>/tmp/pi-uat/search-timing/agent`, an existing empty directory, and `<root>/work` does not exist. It then sets `HOME` to `<root>/work/home`, builds the seeded catalog, loads the extension with a dynamic `import()`, adds the marketplace, installs ten plugins, and times the states and queries the CONTEXT fixes. It checks the match counts (5 for narrow, 0 for no match, 4 for narrow with `--available`), prints the machine and the table, and exits 1 on any missed budget. The first-search state runs in 20 child processes that check the same sandbox.
- The record `03-MEASUREMENT.md` copies the table of the final run at `6254a7ca`.
- The search change (`firstHits` in `orchestrators/plugin/search.ts`) with one new unit case.

## Measurement

See `.planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md`. The final run (commit `6254a7ca`, Intel Xeon E5-2680 x 28, 62.8 GiB, Linux 7.3.4, Node v26.15.0):

| State | Query | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| later | `search quartz relay` | 20 | 38.9 | 32.4 | 137.9 | 150 | met |
| later | `search zzqxj` | 20 | 12.6 | 8.5 | 18.3 | 150 | met |
| later | `search e` | 20 | 151.2 | 130.8 | 266.4 | 300 | met |
| later | `search quartz relay --available` | 20 | 34.9 | 27.4 | 96.4 | 300 | met |
| later | `search e --available` | 20 | 14442.8 | 12635.7 | 16488.6 | - | no budget |
| first | `search quartz relay` | 20 | 285.7 | 254.3 | 583.3 | 500 | met |
| changed | `search quartz relay` | 20 | 677.3 | 647.4 | 797.2 | 1500 | met |

## The miss, its cause, and the change

- Before: the first run of the script, on `5f3f0b3f` with the same script, gave `later` / `search e` a median of 664.0 ms (min 592.1, max 1108.2) against 300 ms. The other budgeted rows were met (narrow 42.3, no match 12.3, narrow `--available` 29.9, first 277.3, changed 669.8).
- Cause: a CPU profile of 20 broad searches (`node --cpu-prof`) put 13.8 s of 20.8 s of samples in `compareNames` (`localeCompare` with `sensitivity: "base"`), called from `compareSearchHits`, called from the search's `[...first.hits].sort(compareSearchHits).slice(0, opts.limit)`. All 5,000 hits were sorted, about 60,000 comparisons, to keep 20.
- Change (`6254a7ca`): `firstHits(hits, limit)` keeps the best `limit` hits in order. A hit that does not sort before the last one kept costs one comparison; a better one is inserted after every kept hit that is not after it, so the chosen hits equal those of a stable sort and a cut. Only `createSearchPlugins`'s choice in the cut-before-compose mode changed; `list-flow.ts`, `search-index-io.ts`, `compare-name-scope.ts`, and `search-match.ts` are unchanged, so `list`, `browse`, and the LLM list tool show what they showed.
- After: `search e` 151.2 ms in the recorded run.

## Task Commits

1. **Task 1: the timing script**: `65fa9013` (test(search): add a timing script for a large catalog)
2. **Task 2, fix on a miss**: `6254a7ca` (perf(search): choose the first matches without sorting every hit)
3. **Task 2, record**: `3eaf3f38` (docs(planning): record the search timing on a large catalog)

## Verification

- `node --check test/live-uat/search-timing.mjs`: exit 0.
- Refusal with `PI_CODING_AGENT_DIR` unset: exit 1, stderr `[search-timing] REFUSED: PI_CODING_AGENT_DIR is unset.`, no `work` directory.
- Refusal with a `mktemp -d` directory: exit 1, stderr names `PI_CODING_AGENT_DIR (...) is not <repo>/tmp/pi-uat/search-timing/agent`, the directory stayed empty, no `work` directory.
- `npm run fallow`: exit 0 after Task 1 and after the fix.
- `git diff --quiet 38fb7c3c -- package.json .fallowrc.json eslint.config.js rule-packs/architecture.json`: exit 0.
- The run command: exit 0 at `6254a7ca` (the table above).
- `grep -cE '\| met +\|' 03-MEASUREMENT.md`: 6. Missed rows: 0. `search-timing.mjs` in the record: 2.
- `git diff --quiet 38fb7c3c --` the list, browse, and tools tests, the four features, and `package.json`: exit 0.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/search.test.ts`: 30 pass, 0 fail.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`: exit 0 (100%).
- `npx tsc --noEmit`, `npx eslint` and `npx prettier --check` on the changed files: exit 0.
- Each commit passed the pre-commit hook; the script and fix commits ran `npm run check:commit`, which passed.

## Tests added

- `SRCH-09 / SPD-02: from a catalog in mixed order, selects the first 20 matches in rank and name order`: 25 matches offered in the order `(i * 7) % 25`, limit 20. It checks the rows, the tally `25 matched, 5 not shown`, and the second pass's selection. It passes before and after the change: it pins that the bounded choice equals the full sort. The speed itself is proven by the recorded run, not by a unit test (no time gate, P3-DC-07).

## Decisions Made

- The fix stays in `search.ts`. A cached `Intl.Collator` in `shared/compare-name-scope.ts` would also cut the cost, but that file is outside the plan and orders `list`'s rows too.
- The selection uses `findIndex` and `splice` over the kept list instead of a binary search, because `noUncheckedIndexedAccess` makes index reads possibly undefined and the extension cannot use `!` or `as`; at most `limit` (20) comparisons per accepted hit.
- The second pass's full sort of composed rows stays: it sorts at most `limit` rows except under a file-status filter, whose broad row has no budget.
- The script's host gives the `ctx` members the handler reads now (`mode: "tui"`, `hasUI`, `isProjectTrusted`, `sessionManager`); the canary's host has no `mode`.
- Marker plugins are at fixed positions 17, 1033, 2049, 3071, 4093; the installed ten are positions 17, 5, 404, 777, 1500, 2222, 2900, 3333, 4000, 4999; the catalog variant adds the word `Revised.` to the catalog description of plugin 2500.
- The later queries run in turn within each of the 20 rounds, not in five blocks, so a slow drift of the machine spreads over every query.
- The script checks the match count of each budgeted query with a known count, so a broken catalog cannot pass with fast, empty results.
- The trial run that found the miss ran before the Task 1 commit, with the same script text, to debug the host before committing.

## Deviations from Plan

None in scope. The plan's `files_modified` allowed the search change; `list-flow.ts`, `search-index-io.ts`, and their tests were not touched.

## Notes for later

- `test/live-uat/README.md` does not list `search-timing.mjs` yet; Phase 4 owns that doc.
- `tmp/pi-uat/search-timing` was removed after the run.
- `search e --available` takes about 14.4 s on this machine. It has no budget (P3-DC-03): it composes about 4,990 rows. It was not profiled.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: `test/live-uat/search-timing.mjs`, `03-MEASUREMENT.md`, and the two modified files.
- FOUND: `65fa9013`, `6254a7ca`, `3eaf3f38` are ancestors of HEAD.
