---
phase: 01-search-index
plan: 03
status: complete
subsystem: search
tags: [minisearch, search-index, marketplace-update, plugin-update, pup-2]

requires:
  - phase: 01-search-index (plan 01)
    provides: "searchIndexStore.refresh(locations, marketplace), ScopedLocations.searchIndexFile, settleAddedMarketplace index step"
  - phase: 01-search-index (plan 02)
    provides: "refresh leaves a memory copy keyed by the absolute index file path; failed saves log and never reject"
provides:
  - "refreshOneMarketplace awaits searchIndexStore.refresh(locations, name) inside its snapshot.changed block, after the completion-cache drop and before cascadeAutoupdates"
  - "refreshFramed<T>(locations, source, refresh: () => Promise<T>): Promise<T> returns the refresh's value after the scope lock is released"
  - "syncMarketplaceBySwap returns Promise<CloneSwapResult[\"kind\"]>"
  - "syncOnce awaits searchIndexStore.refresh(locations, mpName) after refreshFramed when the swap kind is replaced"
  - "A test that the install route's settle through DEFAULT_MARKETPLACE_ADD writes the index"
affects: [01-04, 01-05, search command]

actuals:
  tokens: 3308
  tasks: 2
  commits: 2
plan_head_before: e4936ce2c39463e0d9dc74d7780095eb9ac29cd3
plan_head_after: 48ec4ddefc216158fe2eb8b0dbba4cc942b07494

tech-stack:
  added: []
  patterns:
    - "A post-lock eager step: the locked body returns a value (the swap kind) through withExistingScopeLock, and the index step runs on that value after the lock is released"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
    - test/orchestrators/marketplace/update.test.ts
    - test/orchestrators/plugin/install-flow-cascade-context.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - test/orchestrators/plugin/update-flow.test.ts

key-decisions:
  - "The PUP-2 index step keys on the swap kind `replaced` only: a current or kept checkout keeps its catalog, a path catalog is checked by its stamp at query time, and a hosted catalog changes only through `marketplace update`"

patterns-established:
  - "A module-private function that runs under the scope lock returns the fact the caller needs (here the swap kind), so a post-lock step needs no state read of its own"

requirements-completed: [SIDX-03]

coverage:
  - id: D1
    description: "A marketplace update whose catalog changed leaves an index file with the new catalog's entries, and the update still reports (updated)"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/update.test.ts#SIDX-03: a marketplace update that changes the catalog rewrites its search index"
        status: pass
    human_judgment: false
  - id: D2
    description: "A marketplace update that finds the catalog unchanged writes no index file"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/update.test.ts#SIDX-03: a marketplace update that finds the catalog unchanged writes no search index"
        status: pass
    human_judgment: false
  - id: D3
    description: "An install's settle of an added marketplace through the real add seam writes that marketplace's index file"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-cascade-context.test.ts#SIDX-03: settling a marketplace that an install added writes its search index"
        status: pass
    human_judgment: false
  - id: D4
    description: "A PUP-2 sync that moves a new clone in leaves an index of the new catalog, with the record's manifestPath and a stamp equal to the live catalog file's stat"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts#SIDX-03: a plugin update whose marketplace sync moves a new clone in rewrites the search index"
        status: pass
    human_judgment: false
  - id: D5
    description: "A PUP-2 sync that finds the clone current writes no index file"
    requirement: SIDX-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts#SIDX-03: a plugin update whose marketplace sync finds the clone current writes no search index"
        status: pass
    human_judgment: false

duration: 15 min
completed: 2026-12-14
---

# Phase 1 Plan 03: Search Index Update Writers Summary

**`marketplace update` rebuilds a catalog's search index when the catalog changed, and the PUP-2 sync of `plugin update` rebuilds it after the scope lock is released when a new clone moved in. A test proves that an install's settle of an added marketplace writes the index too.**

## Performance

- **Duration:** about 15 min
- **Started:** 2026-12-14T07:42:23Z
- **Completed:** 2026-12-14T07:57Z
- **Tasks:** 2 of 2
- **Files:** 5 modified

## Accomplishments

- `orchestrators/marketplace/update.ts`: `refreshOneMarketplace` awaits `searchIndexStore.refresh(locations, name)` inside `if (snapshot.changed)`, after the completion-cache `try`/`catch` and before `cascadeAutoupdates`. The kept branch returns earlier, and an unchanged catalog skips the block, so neither writes an index. Every route that runs `refreshOneMarketplace` gets the step: `updateMarketplace`, `updateAllMarketplaces`, the hosted `refreshRecord`, and the background autoupdate pass. None of those callers changed.
- `orchestrators/plugin/update-flow.ts`:
  - `refreshFramed<T>` returns `await withExistingScopeLock(...)`. Its `catch` is unchanged.
  - `syncMarketplaceBySwap` returns `swapped.kind` after `logKeptSync`.
  - `syncOnce` keeps the kind that `refreshFramed` returns and, for `replaced` only, awaits `searchIndexStore.refresh(locations, mpName)`. The call sits after the awaited `refreshFramed`, outside the lock callback. `syncOnce` keeps `Promise<void>` (through `MarketplaceSyncs`), and its one call site, `syncs.syncOnce(t.scope, t.marketplace, t.locations)`, is unchanged.
- No call needs a `try` of its own: `refresh` never rejects.

## Task Commits

1. **Task 1: rebuild the index when `marketplace update` changes a catalog, and prove the install route:** `3c409f8c` (feat(search): rebuild the search index after a catalog update)
2. **Task 2: rebuild the index when the PUP-2 sync moves a new clone in:** `48ec4ddef` (feat(search): rebuild the search index after a plugin update re-clone)

## Test-first record (seen failing before the code existed)

The repository forbids a separate failing-test commit, because the hook runs the staged tests. Each task's tests and code went in one commit. I ran the new tests against the old code first.

- Task 1, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern 'SIDX-03' test/orchestrators/marketplace/update.test.ts`: exit 1, 2 tests, 1 pass, 1 fail.
  - "SIDX-03: a marketplace update that changes the catalog rewrites its search index" failed with `ENOENT … cache/search/official.json`: the update ran, and no index file existed. This is the intended reason.
  - "SIDX-03: a marketplace update that finds the catalog unchanged writes no search index" passed, as expected before and after the change.
- Task 1, the install-route case "SIDX-03: settling a marketplace that an install added writes its search index" passed before the update.ts change, as expected: `settleAddedMarketplace` has had its index step since 01-01. The case proves the install route reaches that step through `settleAddedMarketplaces` and `DEFAULT_MARKETPLACE_ADD`.
- Task 2, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-name-pattern 'SIDX-03' test/orchestrators/plugin/update-flow.test.ts`: exit 1, 2 tests, 1 pass, 1 fail.
  - "SIDX-03: a plugin update whose marketplace sync moves a new clone in rewrites the search index" failed with `ENOENT … cache/search/mp.json`. This is the intended reason.
  - "SIDX-03: a plugin update whose marketplace sync finds the clone current writes no search index" passed, as expected before and after.

## Verification (commands run, results)

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/update.test.ts test/orchestrators/plugin/install-flow-cascade-context.test.ts`: exit 0, 203 tests, 203 pass.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts`: exit 0 (100%, quiet pass).
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-cascade-context.ts`: exit 0 (100%, quiet pass).
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/update-flow.test.ts`: exit 0, 296 tests, 296 pass.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts`: exit 0 (100%, quiet pass).
- `npx tsc --noEmit -p .`: exit 0 after each task.
- `npx eslint <source> <tests>` for each task: exit 0.
- `node_modules/.bin/fallow health --fail-on-issues --format human`: exit 0, "0 above threshold", after each task. No ceiling tripped, so no helper was extracted.
- `node_modules/.bin/fallow dead-code --fail-on-issues --format human`: exit 0, "No issues found", after each task.
- `node_modules/.bin/fallow dupes --fail-on-issues --format human`: exit 0, "No code duplication found".
- `npm run test:modules`: exit 0 after Task 1, and exit 0 again after Task 2 before its commit. No owner test's tree or debug-log expectation needed a change.
- Acceptance greps:
  - `grep -q 'searchIndexStore.refresh(locations, name)' …/marketplace/update.ts`: exit 0.
  - `grep -q 'searchIndexStore.refresh(locations, mpName)' …/plugin/update-flow.ts`: exit 0.
  - `git diff --quiet e4936ce2 HEAD -- .fallowrc.json eslint.config.js rule-packs`: exit 0.
  - A grep of the added lines under `extensions` and `test` for `P1-DC|Pitfall|plan 0|phase N|wave` found nothing (exit 1).
- Diff reading:
  - In update.ts, the call is inside `if (snapshot.changed)`, after the completion-cache `try`/`catch`, before `cascadeAutoupdates`.
  - In update-flow.ts, the call comes after the awaited `refreshFramed`, outside the lock callback.
- `git log --oneline -2` shows the two task commits.

### Pre-commit hook results

- Task 1:
  - `SKIP=npm-check pre-commit run --files <3 paths>` exited 0 and rewrote nothing.
  - `git commit -F … -- <3 paths>` exited 0. `npm run check:commit` passed in the pre-commit pass, which ran the direct coverage of `update.ts` and `install-flow-cascade-context.ts`. gitlint passed.
- Task 2:
  - `SKIP=npm-check pre-commit run --files <2 paths>` exited 0 and rewrote nothing.
  - `git commit -F … -- <2 paths>` exited 0. `npm run check:commit` passed, and gitlint passed.

## Files Created/Modified

- `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts`: the import and the changed-catalog index step
- `test/orchestrators/marketplace/update.test.ts`: the changed and unchanged cases. The changed case also asserts the `(updated)` notification, which shows that the command completed (T-01-14).
- `test/orchestrators/plugin/install-flow-cascade-context.test.ts`: the install-route settle case and the `readFile` import
- `extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts`: the generic `refreshFramed`, the returned swap kind, and the post-lock index step
- `test/orchestrators/plugin/update-flow.test.ts`: the replaced and current sync cases

## Decisions Made

- I followed the plan as specified. The replaced case's remote catalog lists `hello` at 1.0.1 and a second entry `fresh` with no description. The extra entry did not disturb the update, so its expected entries are `[{ name: "hello" }, { name: "fresh" }]`, written as a literal and not computed from the catalog.
- The unchanged and current cases assert that the file is absent with `pathExists`, the helper both test files already import.

## Deviations from Plan

None - plan executed exactly as written. The update cases seed no installed plugins, and their `pluginUpdate` stub rejects ("no plugin cascade expected"), so a cascade that ran anyway would show in the notification. The model case passes a stub that resolves, so this differs from it only in the stub's body.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

- For 01-04 (`drop` in remove and reset, and the catalog-only proof):
  - `searchIndexStore` is now imported by `add.ts`, `update.ts`, and `update-flow.ts`. `remove.ts` and `reset.ts` are the remaining call sites.
  - `refresh` leaves a memory copy in the process-wide store. A test of a remove or a reset that follows an update in one process should assert on the index FILE in its own temporary scope, or open through a fresh `createSearchIndexStore`.
  - No owner test needed a tree change here, because no existing test lists a scope tree after a changed update or a replaced PUP-2 sync. A `remove` or `reset` that now deletes `cache/search/<name>.json` may change listings in its own owner tests.
- For 01-05 (phase gate): the hosted `refreshRecord`, `updateAllMarketplaces`, and the background autoupdate reach the new step only through `refreshOneMarketplace`. No test of their own was added, as the plan's route map allows.

## Self-Check: PASSED

- All five modified files exist on disk.
- Commits `3c409f8c` and `48ec4ddef` are ancestors of HEAD on `features/plugin-search`.
- `git rev-list --count e4936ce2..HEAD` = 2.
