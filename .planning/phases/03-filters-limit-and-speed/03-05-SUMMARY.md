---
phase: 03-filters-limit-and-speed
plan: 05
subsystem: edge
status: complete
tags: [search, help, usage, limit]

requires:
  - phase: 03-filters-limit-and-speed
    provides: "the search handler's full usage line and `DEFAULT_SEARCH_LIMIT` in the flag catalog (03-04)"
provides:
  - "`SEARCH_USAGE`, the exported usage line of the search handler"
  - "the `help search` topic: the search usage line and five plain lines, the last one reading `DEFAULT_SEARCH_LIMIT`"
  - "the help usage `Usage: /claude:plugin help [marketplace|search]`"
  - "the last line of the top-level usage, `help [marketplace|search]`"
affects: [phase 4 docs (docs/output-catalog.md still shows the old help usage)]

actuals:
  tokens: 18245
  tasks: 3
  commits: 3
plan_head_before: bdf9b84392817e8c620022df2cbcc25a111aa741
plan_head_after: ad2c9610611c72a9b3e27bf6c9ca072abeee4be1

tech-stack:
  added: []
  patterns:
    - "A help topic's text is built once at module level from the constants it explains, and its unit test builds the expected text from the same constants"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
    - extensions/pi-claude-marketplace/edge/router.ts
    - test/edge/handlers/plugin/help.test.ts
    - test/edge/register.test.ts
    - test/edge/router.test.ts
    - test/shared/notification-grammar.test.ts
    - test/architecture/flag-catalog-drift.test.ts
    - features/plugin/help.feature
    - features/plugin/usage-errors.feature
    - features/plugin/state-generation-refusal.feature

key-decisions:
  - "The help unit test also covers `search` in the json and rpc machine-mode cases, beside `marketplace` and `market`"
  - "Feature tables whose widest cell grew were realigned so every column stays padded to its widest cell"

requirements-completed: [SCMD-01, SCMD-04]

duration: 35min
completed: 2026-12-14
---

# Phase 3 Plan 05: `help search` and the help usages that name it Summary

**`/claude:plugin help search` prints the search usage line and five plain lines that explain terms, phrases, the status filters, and `--limit` with its default of `DEFAULT_SEARCH_LIMIT`. The help usage and the last line of the top-level usage now read `help [marketplace|search]`; the top-level `search` line is unchanged.**

## Performance

- Duration: about 35 minutes
- Tasks: 3 of 3
- Files modified: 11

## Accomplishments

- `edge/handlers/plugin/search.ts` exports its usage line as `SEARCH_USAGE`; the search handler's usage errors and `help search` print the same line.
- `edge/handlers/plugin/help.ts` answers `search` through `notifyUsageInfo` with the usage line, then:
  - `  A plugin matches when each term is in its name or its description. Case does not matter.`
  - `  Quotes make a phrase one term: search "code review".`
  - `  A status flag keeps only the matches with that status, as list shows them.`
  - `  With two or more status flags, a match with any of those statuses stays.`
  - `  --limit <n> shows at most <n> matches, the best first. The default is ${DEFAULT_SEARCH_LIMIT}.`
- The help usage is `Usage: /claude:plugin help [marketplace|search]`, and the header comment of `help.ts` names both topics.
- `topLevelUsage` ends with `  help [marketplace|search]`; the line `  search <term>... [--scope user|project]` stays (the top-level usage lists no verb's filters).

## Task Commits

1. `4f0ba216` feat(help): add a help topic for search
2. `d53f6720` feat(help): name the search topic in the help usage
3. `ad2c9610` feat(help): name the search topic in the top-level usage

Each commit passed the pre-commit hook (`npm run check:commit`).

## Failing before each change (SCMD-04)

- Task 1: the new scenario "Help for the search topic shows the search usage" failed with `usage-error` / `Unknown help topic: "search".` (6 scenarios, 5 passed, 1 failed). The unit case could not load before `SEARCH_USAGE` was exported.
- Task 2: with the expectations changed and the source not, 14 unit tests failed (help handler unknown-topic, surplus, and unknown-flag cases in tui, json, and rpc; the register test's help usage cases and its `help` command-case rows), and 5 scenarios failed: "Help for an unknown topic is rejected with the help usage" and the four `help marketplace ...` rows of `usage-errors.feature` (128 scenarios, 123 passed).
- Task 3: 11 unit tests failed (router and register expected top-level usage, with and without later commands), and 5 scenarios failed: the four top-level usage cells of `help.feature` and the usage cell of `state-generation-refusal.feature` (164 scenarios, 159 passed).

## Verification

- Task 1: help and search unit tests 56/56 pass; direct coverage of `help.ts` and `search.ts` exit 0; `help.feature` + `search.feature` under the adapter profile 44/44 scenarios pass; `tsc`, `npm run fallow`, `npm run check:features` exit 0.
- Task 2: help, register, and grammar unit tests 607/607 pass; direct coverage of `help.ts` exit 0; `help.feature` + `usage-errors.feature` 128/128 scenarios pass; both old-usage gates exit 0.
- Task 3: router, register, drift, and help unit tests 662/662 pass; direct coverage of `router.ts` exit 0; `help.feature` + `state-generation-refusal.feature` + `usage-errors.feature` 164/164 scenarios pass; `tsc`, `npm run fallow`, `npm run check:features` exit 0; the old-line gate over `extensions test features` exits 0.
- The output-catalog tests (`test/architecture/catalog-uat/*.test.ts`, `notify-closed-set-locks.test.ts`) pass with `docs/output-catalog.md` unchanged: 87/87.

## Decisions Made

- The help unit test adds `search` to the json and rpc usage-info cases as well as the tui case, so each mode pins the topic.
- The widened feature tables were realigned to keep their column padding.

## Deviations from Plan

None - plan executed exactly as written.

## For Phase 4

`docs/output-catalog.md` line 5518 still shows `Usage: /claude:plugin help [marketplace]` in the surplus-argument example. No test reads that example; Phase 4 owns the file.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All 11 modified files exist; commits 4f0ba216, d53f6720, and ad2c9610 are ancestors of HEAD.
