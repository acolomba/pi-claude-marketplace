---
phase: 03-filters-limit-and-speed
plan: 03
subsystem: orchestrators
status: complete
tags: [search, limit, status-filters, row-source]

requires:
  - phase: 03-filters-limit-and-speed
    provides: "the `candidates` of each `select` call (03-01) and the `omitted` count of the search tally (03-02)"
provides:
  - "`DEFAULT_SEARCH_LIMIT` (20) in `edge/flag-catalog.ts`, which the search handler passes as the limit"
  - "`SearchPluginsOptions.limit` and `SearchPluginsOptions.filters`"
  - "the two-pass search: the first pass ranks every candidate and composes no row, the second composes the rows shown"
  - "the exact `matched` and `not shown` counts, with and without a status filter"
affects: [03-04 command-line flags, 03-06 measurement]

actuals:
  tokens: 11800
  tasks: 2
  commits: 2
plan_head_before: 872c4b4e
plan_head_after: 545e301589ae3fad34a23369cbcd916898ea7be7

tech-stack:
  added: []
  patterns:
    - "A selection that composes nothing ranks the row source's candidates; a second call selects only the chosen names"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
    - extensions/pi-claude-marketplace/edge/flag-catalog.ts
    - features/plugin/search.feature
    - test/orchestrators/plugin/search.test.ts
    - test/orchestrators/plugin/operations.test.ts

key-decisions:
  - "A first-pass hit records no installed flag; the mode decides which candidates are ranked, so the flag had no reader"
  - "The selection key is `JSON.stringify([scope, mpName])` of the call"
  - "Under a file-status filter the chosen hits are the unsorted first-pass hits; the second pass ranks the composed rows"

requirements-completed: [SRCH-09, SRCH-10]

duration: 45min
completed: 2026-12-14
---

# Phase 3 Plan 03: The default limit and the filter-aware two-pass search Summary

**`/claude:plugin search` now shows at most 20 rows, the best first, composes only those rows with no filter or `--installed` alone, and its tally counts every match and the ones it did not show (`Plugin search: 21 matched, 1 not shown`). It also takes `list`'s five status filters and passes them to the row source in both passes.**

## Performance

- **Duration:** about 45 min
- **Tasks:** 2 of 2
- **Files modified:** 6

## Accomplishments

- `DEFAULT_SEARCH_LIMIT = 20` is exported from `edge/flag-catalog.ts`; the handler passes it as `limit`.
- `createSearchPlugins` calls the row source twice with the same base options (`ctx`, `cwd`, `scope` when set, `mcpImplementation`, and the filters). The first selection ranks the call's candidates with `rankMatch`, records the hits, and answers an empty set. The second answers the chosen names of its call.
- `matched` is the rows shown plus `omitted`. `omitted` is 0 when no row shows and never below 0, and the tally carries it only when it is above 0. Failed catalogs come from the pass whose rows are shown, after the rows, and are never cut. When nothing is chosen, no second pass runs.
- The index now opens only for a call that has a not-installed candidate that the mode ranks. Installed candidates are ranked directly.
- `candidateEntries`, `undeclaredInstalled`, `selectMatches`, and the `CatalogEntry`/`MatchSource` aliases are gone. The `MarketplaceManifest` import went with them.

## How the first pass keys its records and how the mode is chosen

- Key: each hit carries the call's `pluginScope` and `mpName`. `chosenNames` groups the chosen hits by `selectionKey(scope, mpName)` (`JSON.stringify([scope, mpName])`). The second selection looks up its call's own key. The row source asks once per record, and a folded clone call has the project scope, so one key names one call. A call whose scope differs from `opts.scope` records no hit, so it gets an empty set.
- Mode (`searchModeOf`, decided once per search): `byFiles` is true when any of `available`, `unavailable`, `partial`, `remote` is set. Installed candidates are ranked when no filter is set or `installed` is true. Not-installed candidates are ranked, and the index opened, when no filter is set or `byFiles`. With `byFiles` false (no filter or `--installed` alone), the search sorts the hits with `compareSearchHits`, chooses the first `limit`, and counts `omitted` from the first pass's hit count. With `byFiles` true, it chooses every hit, and the total is the number of match rows that the second pass composes.

## Task Commits

1. **Task 1: show the first 20 matches and count the rest**: `bd74e785` (feat(search): show the first 20 matches and count the rest)
2. **Task 2: pass the status filters to the row source**: `545e3015` (feat(search): pass the status filters to the row source)

## Scenario and cases that failed before the change

Task 1:

- Scenario "A search shows the first 20 matches and says how many it did not show" (`features/plugin/search.feature:288`) failed on the 872c4b4e source: the terminal showed `review-21` and `Plugin search: 21 matched` where the scenario expects 20 rows and `Plugin search: 21 matched, 1 not shown`.
- New unit cases that failed before the source change: `SRCH-09: of 25 matches, selects and composes only the first 20 and counts the 5 it leaves out` (the row-count proof), `SRCH-09: lists a failed catalog after the rows shown, uncut and uncounted`, `SRCH-09 / WR-02: selects two matching catalog entries of one name by that name, ...`, `SRCH-09: when fewer rows compose than were chosen, ...`, `SRCH-04: ranks a record's installed plugins without opening its index`, `SRCH-04: the index narrows only the plugins that are not installed`. Three existing cases failed on their rewritten two-pass expectations (`picks` and `requests`).
- New cases that passed before the change and guard edges: `a list exactly as long as the limit has no not-shown part`, `when no chosen row composes, counts no match and no row left out`, `with no match, loads the rows once and reports the failed catalogs of that load`.

Task 2 (all four failed against the Task 1 source):

- `SRCH-10: with --installed alone, ranks only the installed plugins, opens no index, and cuts them to the limit` (30 installed and 5 not installed, limit 20: `30 matched, 10 not shown`)
- `SRCH-10: with --available, selects every match that is not installed and counts only the rows the filter keeps` (22 available and 3 remote: `22 matched, 2 not shown`)
- `SRCH-10: with --installed --available, selects every match and counts the rows composed`
- `SRCH-10: a filter that no match passes counts no match`

## Verification

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` on the search, edge search, operations, and flag-catalog tests: 99 pass, 0 fail after Task 1; the three-file run after Task 2: 60 pass, 0 fail.
- `npm run test:coverage:direct` for `orchestrators/plugin/search.ts`, `edge/handlers/plugin/search.ts`, `edge/flag-catalog.ts`, `orchestrators/plugin/operations.ts`: each exit 0 (100%).
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: 23 scenarios, 221 steps passed, after each task. The git-source scenario stays green.
- `npx tsc --noEmit`, `npx eslint` on the changed files, `npm run fallow`, `npm run check:features`, `npx fallow dupes`: exit 0.
- Grep gates: `opts.limit` in the search code = 3; `platform/git` in the search = 0; `not shown` in the feature = 1; `DEFAULT_SEARCH_LIMIT` in the handler code = 2; `filters` in the search code = 11; row-status comparisons in the search = 0; `.fallowrc.json`, `eslint.config.js`, `rule-packs/architecture.json` equal 38fb7c3c.
- Both commits passed the pre-commit hook, `npm run check:commit` included.

## Decisions Made

- A first-pass hit records no installed flag, though the plan mentions one. The mode decides which candidates are ranked, so nothing would read the flag.
- The selection key is `JSON.stringify([scope, mpName])`, so no separator character can make two keys equal.
- Under a file-status filter the search does not sort the first-pass hits, because it chooses all of them. The second pass sorts the composed rows.
- The `filters` spread uses `...(opts.filters ?? {})`, so no possibly-undefined value is spread.
- Test rig: `withDefaultLimit` wraps the search and adds `limit: 20` unless a case sets one. `requests` records `filters` as a list of the set flags, only when one is set. The rig's `keptBy` stands in for `list`'s filters: with any flag set, a row passes the flag that has its status's name. Generators: `reviewNames(count, stem)`, `toolsOffering`, `toolsWithInstalled`, `toolsLines`; the row helpers `declaredInstalled` and `remote` were added.
- The scenario sits before "Pi's JSON mode gives the plugin-search payload", after the other terminal scenario.

## Deviations from Plan

None. The test helper `installed` now builds on a new `declaredInstalled`, so that the new installed-only cases can show a row with no `not in manifest` reason. Every existing case keeps its rows.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: the six modified files.
- FOUND: `bd74e785` and `545e3015` are ancestors of HEAD.
