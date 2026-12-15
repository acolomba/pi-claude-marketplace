---
phase: 04-documentation
plan: 01
subsystem: docs
tags: [output-catalog, json-output, catalog-uat, search]

requires:
  - phase: 03
    provides: the search command with its limit, filters, and cut-list tally
provides:
  - the `/claude:plugin search <term>...` section of the output catalog, 13 states, each proven by a fixture
  - the `### Search row shape` Conventions subsection and the search exceptions in four Conventions subsections
  - the `plugin-search` sentence in the Success tally `count` row of the JSON reference
affects: [04-02, 04-03]

actuals:
  tokens: 6600
  tasks: 3
  commits: 3
plan_head_before: 8512289097e77fef67a700f2d83d40205a9c8caf
plan_head_after: 0084848003cc3fe1dbd692f87e54a53c597196b3

tech-stack:
  added: []
  patterns:
    - "A raw-surface catalog fixture can state the info severity (RawSurfaceFixture)"

key-files:
  created:
    - test/architecture/catalog-uat/fixtures/plugin-search.ts
  modified:
    - docs/output-catalog.md
    - docs/json-output.md
    - test/architecture/catalog-uat/fixture-maps.ts
    - test/architecture/catalog-uat/fixture-types.ts
    - test/architecture/catalog-uat/catalog-contract.test.ts
    - test/architecture/catalog-uat/catalog-wire.test.ts
    - test/architecture/catalog-uat/catalog-parser.test.ts

key-decisions:
  - "The catalog intro names notifySearchWithContext beside notifyUsageError and notifyUsageInfo as the emitters of the search blocks"
  - "The shared-parser sentence of Usage errors says that search never prints Too many arguments."

patterns-established:
  - "Search result fixtures emit one block of one row per match, as searchPlugins does"

requirements-completed: [SROW-05]

duration: 40min
completed: 2026-12-14
status: complete
---

# Phase 4 Plan 01: The search section of the output catalog Summary

**The output catalog gained a `search` section with 13 states. A fixture renders each block through the dispatch helpers that the command calls. The catalog also gained a Search row shape convention. The JSON reference now says that the success count of a search counts the matches that the limit cut.**

## Performance

- Duration: about 40 min
- Tasks: 3 of 3
- Files: 8 (1 created, 7 modified)

## Commits

| Task | Commit   | Title                                                            |
| ---- | -------- | ---------------------------------------------------------------- |
| 1    | 94de307c | docs(catalog): show a ranked search result in the output catalog |
| 2    | b6e485a3 | docs(catalog): show every search output in the output catalog    |
| 3    | 00848480 | docs: describe the search row and the cut-list count             |

Each commit passed the pre-commit hook. The Task 1 and Task 2 commits ran `npm run check:commit`.

## Rendered blocks

The scratch render script (`openNotificationRun` plus `makeCtx`, run under `scripts/isolated-pi-home.mjs`) printed these byte lengths. Every block equals the block in the plan, byte for byte. No block differed.

| State                       | Bytes | Severity argument |
| --------------------------- | ----- | ----------------- |
| `search-ranked`             | 241   | none (1 argument) |
| `search-description`        | 243   | none              |
| `search-nothing-matched`    | 31    | none              |
| `search-failed-catalog`     | 194   | `error`           |
| `search-cut`                | 920   | none              |
| `search-cut-failed-catalog` | 996   | `error`           |
| `search-status-filter`      | 138   | none              |
| `search-no-term`            | 180   | `error`           |
| `search-blank-term`         | 174   | `error`           |
| `search-unknown-flag`       | 168   | `error`           |
| `search-limit-no-value`     | 196   | `error`           |
| `search-limit-invalid`      | 208   | `error`           |
| `search-help`               | 516   | `info`            |

The 13 blocks hold 4,205 bytes. `EXPECTED_UTF8_BYTES` is 63,967 after Task 1 and 67,931 after Task 2. The counts are now 25 modules, 26 sections, and 359 states. `PRESENTED.length` is 373.

A check during Task 1 changed one character of the `search-ranked` block. The contract test then failed with `byte-mismatch: /claude:plugin search <term>...::search-ranked`. The block was restored before the commit.

## Verification

- Task 1: the contract, wire, and parser tests ran 80 tests, all passed. The greps printed 1, 1, and 2. `tsc`, ESLint, and `npm run fallow` exited 0, and both pre-commit runs exited 0.
- Task 2: the catalog readers ran 313 tests, all passed. The greps printed 13, 1, 1, 1, `missing=0`, and 1. `tsc`, ESLint, and `npm run fallow` exited 0, so `fallow dupes` found no clone group. Both pre-commit runs exited 0. No `fallow-ignore` marker was added.
- Task 3: the catalog readers ran 257 tests, all passed. The greps printed 1, 0, 1, and 1. The subsection gate printed 1, 2, 1, 1, and `min=1`. The JSON gate printed 1. In the first pre-commit run, mdformat padded the JSON table again. The second run exited 0.
- `npm run check` was not run. The orchestrator runs it after the wave.

## The copied help text

The fixture holds a copy of the five `help search` lines, because `SEARCH_HELP` is private to `edge/handlers/plugin/help.ts`. A one-off grep compared each line with `help.ts` in this plan (`missing=0`). No test compares them later. Only the default limit is bound to the code, through `DEFAULT_SEARCH_LIMIT`. The usage line is bound through `SEARCH_USAGE`. `test/edge/handlers/plugin/help.test.ts` and `features/plugin/help.feature` pin the real text.

## Deviations from Plan

One small fix outside the task that made the text:

- Task 3: the `search-no-term` note (Task 2) said the handler checks for an unknown flag first. `withParsedArgs` runs the `--scope` checks of `parseArgs` before that. The note now says so. The Task 3 commit holds this fix, because the note is in `docs/output-catalog.md`.

## Decisions made

- The search section intro says that "every output ends with the tally line, except the output for no match", not "except when nothing matched". A probe rendered a search with no match and one failed catalog. It printed the tally `Plugin search: 1 failure`, so the plan's wording was not true for that case.
- The line-3 intro clause names `notifySearchWithContext` too, not only `notifyUsageError` and `notifyUsageInfo`. The result blocks of the section come from `notifySearchWithContext`, not from `notify()`.
- In the Usage errors section, `search` is in the list of commands that the shared argument parser serves. One added sentence says that `search` takes any number of terms and so never prints `Too many arguments.`. The surplus-positional check is in `parseCommandArgs`, and `search` uses `parseArgs`. The sentence links to the search section.
- The Search row shape subsection also names the error summary line `A marketplace operation has failed.`, which comes first when a catalog failed. It also says that `<m> matched` counts the matches that are not shown.
- The fixture helpers take an optional `RowExtras` object (`reasons`, `description`) for `available` and `installed` rows. `fallow dupes` found no clone group with this shape.
- Each fixture puts every match in its own block, as `searchBlocks` in `orchestrators/plugin/search.ts` does.
- The plan's data shows `code-review@tools` as installed in some states and as available in others. The states are separate examples, so this data stays as the plan gives it.

## Left as found

These statements of the Usage errors section are older than `search` and are not true. The orchestrator decides on them:

- The first sentence of the section reads `Routed via notifyUsageError(ctx, UsageErrorMessage)`. The real call form also takes `run`: `notifyUsageError(ctx, run, message)`.
- The `usage-error` block under it (`Usage: /claude:plugin <subcommand> [args]` and `Subcommands: install, ...`) shows text that no code prints.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: test/architecture/catalog-uat/fixtures/plugin-search.ts
- FOUND: 94de307c, b6e485a3, 00848480 (each an ancestor of HEAD)
