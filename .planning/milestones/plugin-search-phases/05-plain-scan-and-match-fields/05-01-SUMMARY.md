---
phase: 05-plain-scan-and-match-fields
plan: 01
subsystem: search
tags: [search, scan, minisearch-removal, marketplace]

requires:
  - phase: 03-filters-limit-and-speed
    provides: the two-pass search over list's row source, and the SIDX index writers this plan reverses
provides:
  - "createSearchPlugins(loadRows = loadPluginListPayload): the search ranks every candidate of each catalog with rankMatch, with no index store"
  - "searchPlugins = createSearchPlugins() in orchestrators/plugin/operations.ts"
  - "marketplace add, marketplace update, plugin update's marketplace sync, and marketplace remove no longer refresh or drop an index"
affects: [05-03 (reset drop, index modules, searchIndexFile, minisearch), 05-04, 05-05, 05-06]

actuals:
  tokens: 15970
  tasks: 3
  commits: 3
plan_head_before: 2e199a10ba40a32f58e9fb92503a524b3f1b471b
plan_head_after: a51d83765e668d966f46d50342ddf3145ca84d46

tech-stack:
  added: []
  patterns:
    - "The first pass of the search ranks the candidates that list's row source names, installed ones first, with no narrowing step"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - test/orchestrators/plugin/search.test.ts
    - test/orchestrators/plugin/operations.test.ts
    - test/orchestrators/marketplace/add.test.ts
    - test/orchestrators/plugin/install-flow-cascade-context.test.ts
    - test/edge/register.test.ts
    - test/orchestrators/plugin/bootstrap.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/marketplace/update.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
    - test/orchestrators/marketplace/remove.test.ts

key-decisions:
  - "The search narrows no candidate before rankMatch; the test that proved the index narrowing is removed with the behavior (D-PS-10, SCAN-01)"
  - "The index writers are reversed with reverse patches of the index commits' hunks; reset keeps its drop until the index modules go"

patterns-established: []

requirements-completed: [SCAN-01, SCAN-02]

coverage:
  - id: D1
    description: "The search ranks every catalog entry directly and opens, reads, writes, or removes no index file"
    requirement: SCAN-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/search.test.ts#SROW-02 / SRCH-07 / SCAN-01: shows list's rows of the same tree, writes no file, and leaves an earlier index file as it was"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/operations.test.ts#SCAN-01: searchPlugins matches by scanning the catalog and writes no file"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every earlier search result keeps its rows, order, and counts"
    requirement: SCAN-02
    verification:
      - kind: unit
        ref: "node --test test/orchestrators/plugin/search.test.ts (31 tests)"
        status: pass
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature (49 scenarios, file unchanged since d2b49fa2)"
        status: pass
    human_judgment: false
  - id: D3
    description: "marketplace add, marketplace update, plugin update's sync, and marketplace remove write or drop no index"
    requirement: SCAN-01
    verification:
      - kind: unit
        ref: "add, cascade-context, register, bootstrap, apply, update, update-flow, and remove tests"
        status: pass
    human_judgment: false

duration: 75min
completed: 2026-12-15
status: complete
---

# Phase 5 Plan 01: The Plain Scan Summary

**`/claude:plugin search` ranks every catalog entry with `rankMatch` directly, with no index store, and only `reset` still touches an index file.**

## Performance

- **Duration:** about 75 min
- **Completed:** 2026-12-15T14:23:46Z
- **Tasks:** 3 of 3
- **Files modified:** 16

## Accomplishments

- `orchestrators/plugin/search.ts`: `proposedCandidates` is gone. `candidateHits` is synchronous: for a call of another scope it returns no hit, else it ranks the installed candidates (when the mode ranks them), then the candidates that are not installed (when the mode ranks them), each in candidate order. `rankAllCandidates` keeps the one-push-per-hit loop and its stack comment, and its `select` returns `Promise.resolve(new Set())`. `createSearchPlugins(loadRows = loadPluginListPayload)` takes no store. The file header now says that the first pass ranks every candidate of each catalog itself (D-PS-10) and that the module writes no file (D-PS-03).
- `orchestrators/plugin/operations.ts`: `searchPlugins = createSearchPlugins()`. The store import is gone.
- `marketplace add`, `marketplace update`, plugin update's marketplace sync, and `marketplace remove` no longer refresh or drop an index. `update-flow.ts` again has the plain `refreshFramed` and a `syncMarketplaceBySwap` that returns nothing.
- `git grep -l searchIndexStore -- extensions` now lists only `orchestrators/reset/reset.ts` and `persistence/search-index-io.ts`, which 05-03 removes.

## Task Commits

1. **Task 1: The search ranks every catalog entry, with no index store** - `1e302ab6` (refactor)
2. **Task 2: marketplace add no longer refreshes an index** - `eae1b508` (refactor)
3. **Task 3: marketplace update, plugin update's sync, and marketplace remove stop writing or dropping an index** - `a51d8376` (refactor)

## Removed tests

- `test/orchestrators/plugin/search.test.ts`: `SRCH-04: the index narrows only the plugins that are not installed`. Its stub store proposed no candidate, so the not-installed `reviewer` entry did not match. With the scan, `reviewer` matches `review` too, so the test could only prove the removed narrowing. ROADMAP Phase 5 criterion 2 exempts it as a test of the removed behavior.
- Through the reverse patches, the tests of the removed writers went with them:
  - `test/orchestrators/marketplace/add.test.ts`: `SIDX-03: marketplace add leaves a search index that a fresh store opens from the file`
  - `test/orchestrators/plugin/install-flow-cascade-context.test.ts`: `SIDX-03: settling a marketplace that an install added writes its search index`
  - `test/orchestrators/marketplace/update.test.ts`: `SIDX-03: a marketplace update that changes the catalog rewrites its search index` and `SIDX-03: a marketplace update that finds the catalog unchanged writes no search index`
  - `test/orchestrators/plugin/update-flow.test.ts`: `SIDX-03: a plugin update whose marketplace sync moves a new clone in rewrites the search index` and `SIDX-03: a plugin update whose marketplace sync finds the clone current writes no search index`
  - `test/orchestrators/marketplace/remove.test.ts`: `SIDX-03: marketplace remove deletes the marketplace's search index`
- The expected scope trees of the add, register, bootstrap, and apply tests lost their `cache/` and `cache/search/` lines (the `cache/` line of the D-03-INV add test stays, because that test seeds `cache/unrelated.json`).

## Retitled tests

All in `test/orchestrators/plugin/search.test.ts` unless named:

| Old title | New title |
|-----------|-----------|
| `SRCH-04 / SPD-01: re-checks each index candidate against the loaded catalog entry and selects only the matches` | `SCAN-01 / SPD-01: ranks each loaded catalog entry and selects only the matches` |
| `SRCH-04: checks every loaded entry when the index does not open` | `SCAN-01: ranks every loaded catalog entry by its name and description` |
| `--scope user opens no project index, selects nothing there, and passes the run's MCP implementation` | `SCAN-01: --scope user selects nothing in the project scope and passes the run's MCP implementation` |
| `opens no index for a record whose catalog did not load` | `SCAN-01: selects nothing from a record whose catalog did not load` |
| `SRCH-04: ranks a record's installed plugins without opening its index` | `SCAN-01: ranks a record's installed plugins directly` |
| `SRCH-10: with --installed alone, ranks only the installed plugins, opens no index, and cuts them to the limit` | `SRCH-10 / SCAN-01: with --installed alone, ranks only the installed plugins and cuts them to the limit` |
| `SROW-02 / SRCH-07: shows list's rows of the same tree and writes the index under the scope` | `SROW-02 / SRCH-07 / SCAN-01: shows list's rows of the same tree, writes no file, and leaves an earlier index file as it was` |
| `searchPlugins matches through the bound file index store and writes the index` (operations.test.ts) | `SCAN-01: searchPlugins matches by scanning the catalog and writes no file` |

Every other assertion of the kept tests is as it was at d2b49fa2: the same notifications, picks, and requests. Only the `opened` assertions of the stub store went (six of them).

## Decisions Made

Choices the plan left open:

- The leftover-file test writes `{` to `cache/search/tools.json` under the project extension root, runs `listPlugins` in the arrange step, takes the sorted recursive `readdir` of the hermetic root after it, then runs the search as the act. It asserts the two notifications, the same sorted listing, and that the file still reads `{`. With the old store the file would have been rebuilt, so the test fails against the old code.
- The operations test compares the sorted recursive `readdir` of the project extension root before and after the search, as the plan says. With the old store, `cache/search/mp.json` would appear.
- The new doc of `candidateHits` cites SRCH-02 and SRCH-05 and says that the installed ones are ranked first. The new doc of `createSearchPlugins` starts "The search over `loadRows`, `list`'s row source."
- The `--scope user` test title says "selects nothing in the project scope" rather than "ranks no project entry", because the notification is what proves it.
- `npx fallow dupes` found no clone group after Task 1, so no tests were merged. `search.test.ts` holds 31 tests.

## Deviations from Plan

1. **[Rule 3 - Blocking] Removed the type alias `RowCandidate` in `search.ts`.** Only `proposedCandidates` used it, so `tsc` (TS6196) and ESLint (`no-unused-vars`) failed. Task 1, commit `1e302ab6`.
2. **Commit trailer.** The brief asked for `Co-Authored-By: Claude Fable 5.2`. The plan's run constraint 4 asks for the line that names the session's model, and this session runs on Claude Opus 5.5, so the three task commits carry `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
3. **Run constraint 2 did not apply.** `git status` was clean when the run started. `.planning/BACKLOG.md`, `.planning/DUBIOUS-CHOICES.md`, and `05-CONTEXT.md` had no uncommitted edits. None of them was staged or changed.

**Total deviations:** 1 auto-fixed (Rule 3), plus 2 process notes. **Impact:** none on scope.

## Check results

Task 1:
- `node --import scripts/isolated-pi-home.mjs --test` of search, operations, and the search handler tests: exit 0, 88 tests, 0 failed.
- `npm run test:coverage:direct` for `search.ts` and `operations.ts`: exit 0 and exit 0.
- `npx tsc --noEmit`: exit 0 (after deviation 1). ESLint on the four files: exit 0. `npm run fallow`: exit 0. `npx fallow dupes`: exit 0.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: exit 0, 49 scenarios and 454 steps passed.
- The greps printed 0, 0, 0, 31 tests (so the range check prints 1), 7 `SCAN-01`, and 1 `cache/search/tools.json`. The feature file guard printed 1 (unchanged since d2b49fa2).
- `SKIP=npm-check pre-commit run --files ...` run twice: exit 0 and exit 0. The commit hook (`npm run check:commit` included) passed.

Task 2:
- `git apply -R --check` of both patches: exit 0. The diff held only the store import, the refresh call, its doc lines, the two SIDX-03 tests, and the tree lines.
- The five test files: exit 0, 866 tests, 0 failed. `add.ts` direct coverage: exit 0. `tsc`: exit 0. ESLint on the six files: exit 0. `npm run fallow`: exit 0.
- The greps printed 0, 0, and 0.
- pre-commit twice: exit 0 and exit 0. The commit hook passed.

Task 3:
- `git apply -R --check`: exit 0. The diff held only the imports, the refresh and drop calls, their doc lines, the `refreshFramed` and `syncMarketplaceBySwap` shapes, and the five SIDX-03 tests.
- The three test files: exit 0, 516 tests, 0 failed. Direct coverage of `update.ts`, `update-flow.ts`, and `remove.ts`: exit 0 each. `tsc`: exit 0. `npm run fallow`: exit 0.
- Cucumber `features/plugin/search.feature` under `adapter`: exit 0, 49 scenarios passed.
- The greps printed 0, 2 (`reset.ts` and `search-index-io.ts`), and 99.
- pre-commit twice: exit 0 and exit 0. The commit hook passed.

Not run: `npm run check` (the orchestrator runs it after the wave), the cucumber `builtin` profile, and the integration suite.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All 16 modified files exist, and `05-01-SUMMARY.md` exists.
- Commits `1e302ab6`, `eae1b508`, and `a51d8376` are ancestors of HEAD.
