---
phase: 03-filters-limit-and-speed
plan: 04
subsystem: edge
status: complete
tags: [search, flags, limit, status-filters, completions, flag-catalog]

requires:
  - phase: 03-filters-limit-and-speed
    provides: "`SearchPluginsOptions.limit` and `filters`, and `DEFAULT_SEARCH_LIMIT` in the flag catalog (03-03)"
provides:
  - "`statusFilterOptions(flags)` in `edge/handlers/plugin/shared.ts`, used by the list and search handlers"
  - "`STATUS_FILTER_FLAG_ENTRIES`, one catalog constant that `list` and `search` share"
  - "`LIMIT_FLAG` (`--limit`) and its catalog entry, described from `DEFAULT_SEARCH_LIMIT`"
  - "the search handler's full command line: the five status filters and `--limit <n>`, with the usage errors in the CONTEXT's order"
affects: [03-05 help search, 03-07 completion after --limit, 03-06 measurement]

actuals:
  tokens: 10265
  tasks: 3
  commits: 3
plan_head_before: ca93fd2305e0016bc68e323af70409f9d8e3baec
plan_head_after: 0ecab05373a179242b252ed22733cb2d69fb17f8

tech-stack:
  added: []
  patterns:
    - "A module-private scan helper sorts a command line's tokens into terms, filter flags, unknown flags, and flag values; the handler reports from the sorted parts in a fixed order"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
    - extensions/pi-claude-marketplace/edge/flag-catalog.ts
    - test/edge/handlers/plugin/shared.test.ts
    - test/edge/handlers/plugin/search.test.ts
    - test/edge/flag-catalog.test.ts
    - test/architecture/flag-catalog-drift.test.ts
    - test/edge/register.test.ts
    - test/edge/completions/provider.test.ts
    - features/plugin/search.feature

key-decisions:
  - "The search handler collects every `--limit` value and every unknown flag in one scan (`scanSearchTokens`), then reports the first unknown flag, then the first bad `--limit` value, so the scan stays flat"
  - "A `--limit` value is valid when it matches `/^\\d+$/` and its number is at least 1; JavaScript's `\\d` is ASCII only"
  - "The provider test builds the five shared filter suggestions with one helper, `statusFilterSuggestions(head)`, for both `ls -` and `search -`"

requirements-completed: [SRCH-01, SRCH-09, SRCH-10, SCMD-02, SCMD-04]

duration: 50min
completed: 2026-12-14
---

# Phase 3 Plan 04: The search's status filters and `--limit` on the command line Summary

**`/claude:plugin search <term>... [--installed] [--available] [--unavailable] [--partial] [--remote] [--limit <n>] [--scope user|project]` now runs. The five filters and `--limit` come from the flag catalog, which `list` shares for the filters and which feeds the completions of `search -`. `list` is unchanged.**

## Performance

- **Duration:** about 50 min
- **Tasks:** 3 of 3
- **Files modified:** 11

## Accomplishments

- `statusFilterOptions(flags: ReadonlySet<string>)` in `edge/handlers/plugin/shared.ts` turns the five filter flags into the row source's `installed`/`available`/`unavailable`/`partial`/`remote` options. The list handler spreads it in place of its five inline spreads.
- `edge/flag-catalog.ts`: the shared filter-entry constant is `STATUS_FILTER_FLAG_ENTRIES` (list's five entries with their LIST-01 and RSTA-07 comments). `list` uses it as is; `search` uses `[...STATUS_FILTER_FLAG_ENTRIES, LIMIT_FLAG_ENTRY]`. `DEFAULT_SEARCH_LIMIT` moved above `LIMIT_FLAG_ENTRY`, whose description is `Show at most <n> matches (default: 20)`. `LIMIT_FLAG` is exported with a WR-01 comment.
- `edge/handlers/plugin/search.ts`: `ACCEPTED_FLAGS = parseFlagNames("search")` at module level. The scan helper is `scanSearchTokens`; `limitValueError` checks one value and `limitOf` takes the last value or the default. The errors come in this order: unknown flag, `--limit` error, no term, blank term. The handler passes `limit` and `filters: statusFilterOptions(filterFlags)` to `searchPlugins`. The usage line is the full command line.
- The completions of `search -` are `--scope`, the five filters with `list`'s descriptions, and `--limit`. Nothing in the provider changed; it reads the catalog.

## Task Commits

1. **Task 1: share the list handler's status filter options**: `db7e3404` (refactor(list): share the status filter options of the list handler)
2. **Task 2: the search takes list's five status filters**: `1d519795` (feat(search): add list's status filters to the search)
3. **Task 3: `--limit <n>`**: `0ecab053` (feat(search): add --limit to set how many matches show)

## Scenarios and cases that failed before the change

Task 1: the `statusFilterOptions` cases of `test/edge/handlers/plugin/shared.test.ts` failed on the missing export (the module did not load).

Task 2, against the 03-03 source (`ca93fd23`): `features/plugin/search.feature` under the adapter profile gave 30 scenarios, 20 passed, 10 failed. The 10: the three rows of the usage-error Outline (new usage cell), the four rows of "A status filter keeps only the matches that list shows with that status", "Two status filters keep the matches of either one", "The remote filter keeps the git-source plugin not yet cloned, and the git host receives no request", and "A status filter that no match passes says nothing matched". Each new scenario failed at its first `Then`, because the old handler answered `Unknown flag: "--installed".` (or the other filter) as a usage error. Unit cases: 21 failed across the four test files (the drift parse-set and top-level pins for search, the provider's search case, every search refusal case through the new usage constant, the `review --available` and `review --installed` delegating cases, and the register test's search rows).

Task 3, against the Task 2 source: 38 scenarios, 27 passed, 11 failed. The 11: the six rows of the usage-error Outline (usage cell, and the three new `--limit` examples), "The limit flag sets how many matches show, and the tally counts the rest", "Pi's JSON mode gives the number of matches the limit leaves out", "A limit above the number of matches leaves nothing out", "The limit applies to the matches that the status filter keeps", and "Search completes its flags". Unit cases: 37 failed (every `--limit` refusal and delegating case, the catalog's search entries case, the drift pins, the provider's search case, and the register test's search rows).

## Verification

- Task 1: `node --test` on shared and list tests: 106 pass, 0 fail. Direct coverage of `edge/handlers/plugin/shared.ts` and `edge/handlers/plugin/list.ts`: exit 0. `npx tsc --noEmit && npm run fallow`: exit 0. List guard diff: exit 0.
- Task 2: the eight-file `node --test` run: 740 pass, 0 fail. Direct coverage of `edge/handlers/plugin/search.ts` and `edge/flag-catalog.ts`: exit 0. Cucumber adapter on `search.feature`, `list.feature`, `list-filters.feature`: 57 scenarios (57 passed), 713 steps (713 passed). `npx tsc --noEmit && npm run fallow && npm run check:features`: exit 0. `npx fallow dupes`: exit 0. ESLint on the changed files: exit 0. List guard diff: exit 0.
- Task 3: the six-file `node --test` run: 659 pass, 0 fail. Direct coverage of `edge/handlers/plugin/search.ts`, `edge/flag-catalog.ts`, `edge/completions/provider.ts`: exit 0. Cucumber adapter on the three features: 65 scenarios (65 passed), 767 steps (767 passed). `npx tsc --noEmit && npm run fallow && npm run check:features`: exit 0. `npx fallow dupes`: exit 0. ESLint: exit 0. `grep -cF '[--limit <n>]'` on the handler: 2. Guard diff over list's tests and features, `.fallowrc.json`, `eslint.config.js`, and `rule-packs/architecture.json`: exit 0.
- Acceptance greps: `statusFilterOptions` in list.ts code = 2 and in search.ts code = 2; `search kit --available --unavailable` in the feature = 1; `"--limit"` in the catalog = 1; `search review --limit 2` = 2; `| omitted |` = 1.
- Each commit passed the pre-commit hook, `npm run check:commit` included. The full `npm run check` was not run (the orchestrator runs it).

## Decisions Made

- `scanSearchTokens` collects all unknown flags and all `--limit` values, and the handler reports the first of each. This keeps the scan flat for the complexity gates and gives the order the plan asks for: `--bogus --limit` names the unknown flag, `--limit` alone names the missing value before the missing term.
- `rejectUnknownFlag` is reused on the collected unknown flags, so the unknown-flag message and usage stay the shared ones.
- A valid value matches `/^\d+$/` (ASCII digits in JavaScript; the form Sonar's S6353 prefers over `[0-9]`) and `Number(value) >= 1`. `007` is 7; a 20-digit value is accepted and cuts nothing.
- `limitOf` reads `limitValues.at(-1)`; when there is no `--limit` it is `undefined` and the default applies. A missing value never reaches it, because the error is reported first.
- Task 2 passes `filters: statusFilterOptions(...)` always, `{}` when no filter is given. The orchestrator treats `{}` as no filter (`searchModeOf(filters = {})` and `...(opts.filters ?? {})`), so the no-filter search is unchanged.
- The provider test uses one helper, `statusFilterSuggestions(head)`, for the `ls -` and `search -` cases from the start, rather than waiting for `fallow dupes` to pair the two literal lists.
- The usage-error Outline was renamed to "A search with no usable term or limit reports a usage error", since it now holds the `--limit` examples. The `<n>` in its usage cell is not an Outline column, so Gherkin leaves it as written.
- The new scenarios sit at the end of `search.feature`. Each repeats its Givens, because a `Background` would apply to every scenario of the file.
- Handler test titles now cite `SRCH-09` and `SRCH-10` beside the existing IDs, and the header comment names the `--limit` error in the refusal order.

## Deviations from Plan

None. The flag catalog's header comment now names `search.ts` beside `info.ts` as a reader of `parseFlagNames`. This is a one-line accuracy fix in a file the plan lists.

## Issues Encountered

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: the eleven modified files.
- FOUND: `db7e3404`, `1d519795`, and `0ecab053` are ancestors of HEAD.
