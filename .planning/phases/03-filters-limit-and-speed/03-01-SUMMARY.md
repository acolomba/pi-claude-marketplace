---
phase: 03-filters-limit-and-speed
plan: 01
subsystem: orchestrators
tags: [list, search, row-source, fold]

requires:
  - phase: 02-search-command
    provides: the `select` callback of `PluginListPayloadOptions` and the fold under a selection
provides:
  - the `candidates` member of each `select` input, in compose order (SRCH-09)
  - the fold's catalog guard: no clone selection under a failed user catalog (BOUND-01)
  - the filter-aware fold exclusion: a selection never changes which rows the fold shows (SRCH-10)
affects: [03-03 two-pass search with the cut and the exact count]

actuals:
  tokens: 6000
  tasks: 2
  commits: 2

plan_head_before: 3f7725b6
plan_head_after: 4771b95d

tech-stack:
  added: []
  patterns:
    - "A discriminated `CatalogOffer` says which catalog entries a block offers as rows, instead of a set whose absence carries a meaning"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/orchestrators/plugin/search.test.ts

key-decisions:
  - "The `selectionOf` member is `catalogOffer: { kind: \"none\" } | { kind: \"uninstalled\"; excluding: ReadonlySet<string> }`"
  - "The candidate element type is derived inside list-flow.ts as a module-private alias of the inline member, so no new exported type appears"
  - "The user catalog is read once in each loop of `loadPluginListPayload` and passed to `computeOrphanFold` and `buildMarketplaceMessage`"

patterns-established:
  - "Candidates are built only after the no-selection return of `selectionOf`, so `list`, `browse`, and the LLM list tool build none"

requirements-completed: [SRCH-09, SRCH-10]

coverage:
  - id: D1
    description: "Each selection call names its row candidates in compose order, and each candidate carries its row's name and description"
    requirement: SRCH-09
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/list-flow.test.ts#SRCH-09 cases"
        status: pass
    human_judgment: false
  - id: D2
    description: "With a selection, the fold shows what list shows under the same flags; a failed user catalog asks no clone selection"
    requirement: SRCH-10
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/list-flow.test.ts#SRCH-10 and BOUND-01 fold cases"
        status: pass
      - kind: e2e
        ref: "npm run test:cucumber:profile -- --profile adapter (list, list-filters, browse, model-tools, search features)"
        status: pass
    human_judgment: false

duration: 20min
completed: 2026-12-14
status: complete
---

# Phase 3 Plan 01: Row candidates and fold rules Summary

**Each `select` call of the shared row source now gets the record's row candidates (name, description, installed) in compose order, and the fold no longer depends on the selection's answer or asks a selection under a failed user catalog.**

## Performance

- **Duration:** about 20 min
- **Completed:** 2026-12-14
- **Tasks:** 2 of 2
- **Files modified:** 3

## Accomplishments

- `PluginListPayloadOptions.select` takes `candidates`, declared inline. `rowCandidatesOf` builds them from `mpRecord.plugins` (description from `manifestLookupFor`, only when the entry is `declared`), then, when the catalog loaded and the block offers entries, one candidate per catalog entry that is neither installed nor excluded (WR-02).
- `selectionOf` takes a `SelectionRecord` with `catalogOffer`. `computeOrphanFold` passes `{ kind: "none" }`; `buildMarketplaceMessage` passes `{ kind: "uninstalled", excluding }`, where `excluding` defaults to an empty set.
- `computeOrphanFold` adds the clone's unselected installed names to `foldedNames` only when `filtersPassive(opts)` or `opts.installed === true` (SRCH-10).
- The user catalog is loaded in the user loop before the fold. `computeOrphanFold` returns `EMPTY_ORPHAN_FOLD` when it did not load (BOUND-01). `buildMarketplaceMessage` takes the loaded `ScopedManifest` as an argument, and the project loop loads its catalog before its call.
- The fake row source in `test/orchestrators/plugin/search.test.ts` passes `candidates` built as the real source builds them. No assertion of that file changed.

## Task Commits

1. **Task 1: name the row candidates of each selection call** - `deb1425a` (feat)
2. **Task 2: keep a selection from changing the folded rows** - `4771b95d` (fix)

## Behavior cases

Task 1 (all five failed against the 38fb7c3c source, four with `TypeError: Cannot read properties of undefined (reading 'map')` and one with `candidates: undefined`):

- `SRCH-09 / WR-02: a block's own call names its installed records, then one candidate per catalog entry not installed, each with the name and description of its row` (alpha, beta twice, gamma with no description; also compares the composed rows' name and description)
- `SRCH-09: an installed record that the loaded catalog does not declare is an installed candidate with no description, at its state.json position`
- `SRCH-09: with no filter, the fold's clone call names only the clone's installed records (readable clone catalog), and the user call leaves them out`
- the same case with an `unreadable` clone catalog
- `SRCH-09: the candidates of each call do not depend on the selection's answer`

Task 2 (run against the Task 1 source):

- Failed before the change: `SRCH-10: under --available, a selection offers a plugin installed only in the project clone as available, as list does`; `SRCH-10: the user call's candidates name the rows the user block composes under {"available":true}`; `BOUND-01: a fold under a user catalog that cannot be read asks no selection and shows the failed header alone`.
- Passed before and after (regression guards): `SRCH-10: under --installed --available, ... shows no row`; `SRCH-10: the user call's candidates ... under {}`; `D-13-17: with no selection, the fold shows the rows list shows under {}`, `{"available":true}`, and `{"installed":true}`.

## Verification

- Focused unit run (list-flow, edge list, browse, tools, both search tests): 275 tests, 275 pass, 0 fail.
- `npm run test:coverage:direct -- .../list-flow.ts`: exit 0 after each task.
- `npx eslint` on the changed files, `npx tsc --noEmit`, `npm run fallow`, `npx fallow dupes`: exit 0.
- `readonly candidates` gate: 1.
- Guards: the seven list, browse, and tool test and feature files equal 38fb7c3c; no removed non-comment line in `list-flow.test.ts`; `.fallowrc.json`, `eslint.config.js`, `rule-packs/architecture.json` unchanged.
- Adapter-profile cucumber run of list, list-filters, browse, model-tools, and search features: 73 scenarios passed, 1075 steps passed.
- Both commits passed the pre-commit hook, `npm run check:commit` included.

## Decisions Made

- `catalogOffer` names the `selectionOf` member that says which catalog entries a block offers; its kinds are `none` and `uninstalled` (with `excluding`).
- The candidate element type is a module-private alias derived from the exported inline member (`RowCandidate`), and the record argument of `selectionOf` is a module-private `SelectionRecord` interface.
- To give the fold fixture descriptions without editing `seedFoldOfferingAlphaAndBeta`, a new test helper `describeFoldCatalog` rewrites the user catalog file after seeding. In the readable fixture the clone shares that file.
- The Task 1 test helper is `recordCandidates(answer)`, with `everyCandidate` as the answer that selects every candidate.
- The Task 2 no-selection guard cases are titled under D-13-17 (the fold rule), because they pin the fold's rows under three filter sets.

## Deviations from Plan

None - plan executed exactly as written. The Task 1 source edit was made before the cases were written; the red run was then taken by checking out the 38fb7c3c version of `list-flow.ts`, running the new cases (5 of 5 failed for the missing member), and re-applying the change.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts, test/orchestrators/plugin/list-flow.test.ts, test/orchestrators/plugin/search.test.ts
- FOUND: deb1425a, 4771b95d (ancestors of HEAD)
