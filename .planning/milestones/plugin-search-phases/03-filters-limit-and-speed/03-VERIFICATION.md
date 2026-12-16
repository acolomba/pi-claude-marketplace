---
phase: 03-filters-limit-and-speed
verified: 2026-12-14T23:30:00Z
status: passed
score: 38/38 must-haves verified (5 roadmap criteria, 33 plan truths)
covered_files:
  - ".planning/phases/03-filters-limit-and-speed/03-01-PLAN.md"
  - ".planning/phases/03-filters-limit-and-speed/03-01-SUMMARY.md"
  - ".planning/phases/03-filters-limit-and-speed/03-02-PLAN.md"
  - ".planning/phases/03-filters-limit-and-speed/03-02-SUMMARY.md"
  - ".planning/phases/03-filters-limit-and-speed/03-03-PLAN.md"
  - ".planning/phases/03-filters-limit-and-speed/03-03-SUMMARY.md"
  - ".planning/phases/03-filters-limit-and-speed/03-04-PLAN.md"
  - ".planning/phases/03-filters-limit-and-speed/03-04-SUMMARY.md"
  - ".planning/phases/03-filters-limit-and-speed/03-05-PLAN.md"
  - ".planning/phases/03-filters-limit-and-speed/03-05-SUMMARY.md"
  - ".planning/phases/03-filters-limit-and-speed/03-06-PLAN.md"
  - ".planning/phases/03-filters-limit-and-speed/03-06-SUMMARY.md"
  - ".planning/phases/03-filters-limit-and-speed/03-07-PLAN.md"
  - ".planning/phases/03-filters-limit-and-speed/03-07-SUMMARY.md"
  - "docs/json-output.md"
  - "extensions/pi-claude-marketplace/edge/completions/provider.ts"
  - "extensions/pi-claude-marketplace/edge/flag-catalog.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/list.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/shared.ts"
  - "extensions/pi-claude-marketplace/edge/router.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/search.ts"
  - "extensions/pi-claude-marketplace/shared/compare-name-scope.ts"
  - "extensions/pi-claude-marketplace/shared/notification-grammar.ts"
  - "extensions/pi-claude-marketplace/shared/notification-json.ts"
  - "extensions/pi-claude-marketplace/shared/notification-resolve.ts"
  - "extensions/pi-claude-marketplace/shared/notification-types.ts"
  - "extensions/pi-claude-marketplace/shared/notification-wire.ts"
  - "features/plugin/help.feature"
  - "features/plugin/search.feature"
  - "features/plugin/state-generation-refusal.feature"
  - "features/plugin/usage-errors.feature"
  - "features/step_definitions/completion.steps.ts"
  - "schema/claude-plugin.schema.json"
  - "test/live-uat/search-timing.mjs"
  - "test/orchestrators/plugin/search.test.ts"
covered_digest: "v4:sha256:28e7ad7b48dd781f86421419cb6ffeca6ece2aad58838b1f36425d65a053f381"
behavior_unverified: 0
overrides_applied: 0
re_verification: true
gaps: []
deferred: []
---

# Phase 3: Filters, Limit, and Speed Verification Report

**Phase Goal:** A user narrows a search with the status filters of `list` and with a row limit, and `help` and the completions show the full command line. A recorded measurement shows that a search on a large catalog stays within its time budget.
**Verified:** 2026-12-14 (first pass at 497b6346; re-verified at 391c8848 and again at d4aa9abf)
**Status:** passed
**Re-verification:** Yes. The first pass passed 38/38 at 497b6346. Commit 391c8848 then changed one source file, so I re-read the diff and re-ran the affected tests. Phase 4 then changed documents, one export, and three feature rows; see the section "Re-verification at d4aa9abf".

The phase goal is met. The code exists, it is wired, and the tests that I ran pass. I did not run the cucumber suite or `npm run check` (the orchestrator runs them; the full `npm run check` passed on 391c8848, exit 0, 2,634 adapter and 249 builtin scenarios, as the orchestrator reports). I judged the scenarios by reading them and the red-run evidence in the summaries.

## Re-verification after commit 391c8848

The only source change since 497b6346 is in `orchestrators/plugin/search.ts`, `rankAllCandidates`: the first pass now does `for (const hit of await candidateHits(...)) { hits.push(hit); }` where it did `hits.push(...(await candidateHits(...)))`. It is the fix for the security audit's F-03-01 (03-SECURITY.md).

- **Same hits, same order.** Both forms append the array's elements to `hits` in the array's order. `candidateHits` and the code after the loop (`return new Set()`, `firstHits`, `placeOf`, the counts) are untouched. The diff touches nothing else outside `test/orchestrators/plugin/search.test.ts`.
- **Same counts.** `matched` is still `hits.length`, `omitted` is still `max(0, total - limit)`. The new unit case "SRCH-09: counts every match of a catalog too large to pass as the arguments of one call" has 200,000 matches and `--limit 1`, and expects one row and `Plugin search: 200000 matched, 199999 not shown`.
- **The case guards the fix.** In this Node, `push(...array)` throws `RangeError` at 130,000 elements and at 200,000 (ok at 100,000), so the old form fails the new case, as 391c8848 says. I did not run the old source, because I may not change source files.
- **Tests.** `test/orchestrators/plugin/search.test.ts` and `test/edge/handlers/plugin/search.test.ts`, run with `scripts/isolated-pi-home.mjs`: 69 pass, 0 fail. `npx tsc --noEmit`: exit 0.
- **Timing.** 391c8848 was not measured again (03-MEASUREMENT.md says so). The change swaps one `push` call for a loop of `push` calls over arrays of at most a few thousand hits. I expect no change in the budgets, but no run shows it.

No must-have changes status. The score stays 38/38.

## Re-verification at d4aa9abf

`verification.status` printed `stale` because Phase 4 changed three covered files: `docs/json-output.md`, `extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts`, and `features/plugin/search.feature`. I read each diff from 391c8848 to d4aa9abf.

- **`help.ts`.** `SEARCH_HELP` gained `export` and a `fallow-ignore-next-line unused-export` marker. `git diff e5005db5..HEAD -- extensions/` shows no other production change. The text, the usage line, and the help topic are the same, so criterion 4 (SCMD-01) holds.
- **`features/plugin/search.feature`.** The usage-error outline was renamed to "A search with no usable term, limit, or scope reports a usage error" and gained three rows: `--scope` with no value, `--scope team`, and `--bad --scope team` (the scope error comes before the unknown flag). No existing scenario or row changed. The handler (`edge/handlers/plugin/search.ts:85-122`) is unchanged: `withParsedArgs(parseArgs, ...)` refuses a bad `--scope` first, then `rejectUnknownFlag`, then `--limit`, then terms. The new rows therefore agree with the code and add coverage for SRCH-01 and SCMD-04. The file now holds 45 scenarios and outline rows.
- **`docs/json-output.md`.** The `count` row of the success tally now says that in a `plugin-search` payload it counts every match, also the ones `omitted` counts. The `omitted` row (line 422) still reads "positive integer, optional, present only when the list is cut" and matches `notification-wire.ts` (`minimum: 1`). SRCH-09 is documented correctly.
- **Other covered files** (`list-flow.ts`, `search.ts`, `notification-*.ts`, `schema/`, `search-timing.mjs`, the unit tests, the other features): no commit after 391c8848 touches them. The measurement is unaffected because no code on the measured path changed.
- **Tests** (isolated Pi home): `test/edge/handlers/plugin/help.test.ts` 23 pass, 0 fail; `test/edge/handlers/plugin/search.test.ts` 33 pass, 0 fail; `test/orchestrators/plugin/search.test.ts` 36 pass, 0 fail; `test/architecture/json-output-docs.test.ts` 121 pass, 0 fail. `npx tsc --noEmit`: exit 0. I did not run the cucumber suite, `npm run check`, lint, or fallow.

No must-have, requirement (SRCH-01, SRCH-09, SRCH-10, SPD-02, SCMD-01, SCMD-02, SCMD-04), or prohibition regressed. The score stays 38/38 and the status stays `passed`.

## Goal Achievement

### Roadmap success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | SRCH-01: the full command line runs; no `--scope` searches both scopes; no term is a usage error | VERIFIED | `edge/handlers/plugin/search.ts:22-23` (`SEARCH_USAGE` holds the whole line), `:25` (`parseFlagNames("search")`), `:85-122` (scan, refusals, then `searchPlugins` with `terms`, `limit`, `filters`, optional `scope`). With no `parsed.scope` the search passes none, and `orchestrators/plugin/search.ts:131` keeps every scope. Scenarios: "Matches from two marketplaces in both scopes form one ranked list", "The scope flag keeps the rows of that scope", Outline "A search with no usable term, limit, or scope reports a usage error" (row `search`) in `features/plugin/search.feature`. Unit: `test/edge/handlers/plugin/search.test.ts`. |
| 2 | SRCH-10: each filter keeps only matches of that status; two filters keep either, as in `list` | VERIFIED | The search copies no predicate. `statusFilterOptions` (`edge/handlers/plugin/shared.ts:208`) builds the five flags, `orchestrators/plugin/search.ts:316` spreads them into both row-source calls, and `list-flow.ts` `shouldShow` (`:247`) stays the one rule. `list.ts` uses the same helper. Scenarios: Outline "A status filter keeps only the matches that list shows with that status (SRCH-10)" (installed, available, unavailable, partial), "Two status filters keep the matches of either one", "The remote filter keeps the git-source plugin not yet cloned, and the git host receives no request", "A status filter that no match passes says nothing matched". Unit: `search.test.ts` SRCH-10 cases (`:1186`, `:1228`, `:1269`, `:1310`). |
| 3 | SRCH-09: at most 20 rows by default, `--limit <n>` sets another number, a cut list says how many it left out, rows composed only for the rows shown | VERIFIED | Default: `flag-catalog.ts:174` (`DEFAULT_SEARCH_LIMIT = 20`), passed by `search.ts:80`. Cut: `orchestrators/plugin/search.ts:201-216` (`firstHits`, `placeOf`), `:271-292` (`notifySearch`, `omittedCount`). Text: `notification-grammar.ts` `successParts` gives `Plugin search: 21 matched, 1 not shown`. JSON: `notification-json.ts` `wireOmittedField`, `notification-wire.ts` `omitted: Integer(minimum 1)`, `schema/claude-plugin.schema.json`, `docs/json-output.md`. Compose only what shows: `search.ts:319-329` (`cutBeforeCompose` is true unless one of the four file-status filters is set; the second pass selects only the chosen names). With the four file-status filters every match is composed, as CONTEXT says (P3-DC-03). Scenarios: "A search shows the first 20 matches and says how many it did not show", "The limit flag sets how many matches show, and the tally counts the rest", "Pi's JSON mode gives the number of matches the limit leaves out", "A limit above the number of matches leaves nothing out", "The limit flag may stand before the terms", "When the limit flag stands more than once, the last one counts", "The limit applies to the matches that the status filter keeps". Unit: `search.test.ts:783` (25 matches: select and compose only 20), `:814`, `:846`, `:943` (limit table), `:1052`, `:1082`. |
| 4 | SCMD-01, SCMD-02: `help` lists `search`; `help search` shows usage; completions offer `search` and each flag; the flag catalog is the one source | VERIFIED | `help.ts:19-28,53-56` (`help search` topic, usage `Usage: /claude:plugin help [marketplace\|search]`), `router.ts:180` (top-level `search` line unchanged), `router.ts:202` (`help [marketplace\|search]`). Catalog: `flag-catalog.ts:153-177,227` (`search: [...STATUS_FILTER_FLAG_ENTRIES, LIMIT_FLAG_ENTRY]`). The handler reads `parseFlagNames("search")`, and completions read `completionFlagEntries`. `test/architecture/flag-catalog-drift.test.ts` pins the parse set and the omitted set. Scenarios: `help.feature` "Help shows the plugin usage", "Help for the search topic shows the search usage", "Help for an unknown topic is rejected with the help usage"; `search.feature` "The completions offer the search command (SCMD-02)", "Search completes its flags (SCMD-02)", "After --limit the completions offer nothing (SCMD-02)". |
| 5 | SPD-02, SCMD-04: a recorded measurement meets the budgets on 5,000 plugins; scenarios cover the listed behaviors; each fails without the change | VERIFIED (two notes) | See the next two sections. Note 1: the record names commit `6254a7ca`, not HEAD (warning W-1). Note 2: RPC mode and the "rows composed only for rows shown" contract have unit tests but no scenario (info I-1). |

### Plan must-haves (truths)

All 33 truths in the `must_haves.truths` of the seven plans hold. Grouped evidence:

| Plan | Truths | Status | Evidence |
|------|--------|--------|----------|
| 03-01 | 5 | VERIFIED | `list-flow.ts:191-207` (`select` input gains `candidates`), `:352-378` (`rowCandidatesOf`: installed records first with the lookup's description, then uninstalled, unexcluded catalog entries), `:378-395` (`selectionOf` builds candidates only after the `select === undefined` return), `:662-697` (BOUND-01 early return when the user catalog failed; filter-aware `unselected`). Unit: `test/orchestrators/plugin/list-flow.test.ts` (354 added lines, no assertion removed; the one removed line is a comment). |
| 03-02 | 4 | VERIFIED | `notification-types.ts` (`omitted?`), `notification-resolve.ts:246-252` (kept only when above 0 in a success with count above 0), `notification-grammar.ts` `successParts`, `notification-json.ts` `wireOmittedField`, `notification-wire.ts` `omitted` with `minimum: 1`, schema and docs updated. `test/architecture/wire-schema.test.ts` and `json-output-docs.test.ts` pass. |
| 03-03 | 5 | VERIFIED | `search.ts` two passes (`rankAllCandidates`, then the chosen names). `omittedCount` is `max(0, total - limit)` and 0 when no row shows. The module names no git surface (BLOCK F). The git-source scenario still shows the remote row and no host request. |
| 03-04 | 6 | VERIFIED | Usage-error order in `search.ts:87-111` (unknown flag, `--limit`, no term, blank term). Error texts at `:69` and `:74` match CONTEXT word for word. `limitOf` takes the last value. `list` handler, tests, and features unchanged (see criterion 7 below). |
| 03-05 | 5 | VERIFIED | `help.ts` `SEARCH_HELP` has the usage line plus five plain lines, the last built from `DEFAULT_SEARCH_LIMIT`. One constant feeds the help text, the flag description, and the handler. |
| 03-06 | 5 | VERIFIED | See the SPD-02 section. |
| 03-07 | 3 | VERIFIED | `provider.ts` `flagValueCompletions`: `prevToken === LIMIT_FLAG && verbFlags.includes(LIMIT_FLAG)` gives `[]`. `list` has no `--limit`, so it completes as before. Unit and scenario cover `--limit ` and `--limit -`, and `--limit 5 -` offering the seven flags again. |

### Prohibitions (all `status: resolved`, `verification: test`)

| Prohibition | Status | Evidence |
|-------------|--------|----------|
| 03-01: MUST NOT change rows of `list`, `browse`, LLM list tool with no selection | VERIFIED | Candidates are built after the no-selection return. `git diff 38fb7c3c HEAD` shows no change to `test/edge/handlers/plugin/list.test.ts`, `features/plugin/list.feature`, `features/plugin/list-filters.feature`, `test/edge/handlers/tools.test.ts`, or any browse test. The only removed line in `list-flow.test.ts` is a comment. `list` tests pass (99-test run below). |
| 03-02: MUST NOT print or serialize a `not shown` of 0 or below, or one on another kind | VERIFIED | Resolver drops `omitted` unless above 0; the wire schema requires `minimum: 1`; `wireTally` is unchanged. Unit cases for 0, 1.5, string. |
| 03-03: MUST NOT print a negative, 0, or inconsistent `not shown` | VERIFIED | `search.ts:290-292`; unit cases at `search.test.ts:1052`, `:1082`. |
| 03-03: MUST NOT copy `list`'s filter rule | VERIFIED | `grep` of `search.ts` finds no status comparison on a row. `searchModeOf` only decides what to rank and whether to cut early. |
| 03-03: MUST NOT reach the network or start git | VERIFIED | `search.ts` imports no `platform/git`. Scenarios "A git-source plugin with no clone shows as remote, and the git host receives no request (SRCH-07, NFR-5)" and the `--remote` one. |
| 03-04: MUST NOT run a search with an invalid `--limit` | VERIFIED | `search.ts:67-75,91-95`: refuses before any file is read. Outline rows for a missing value, `0`, `ten`. |
| 03-04: MUST NOT change what `list` accepts or shows | VERIFIED | `list.ts` diff is the `statusFilterOptions` swap only. |
| 03-05: MUST NOT add the filters or `--limit` to the top-level `search` line | VERIFIED | `router.ts:180` is `  search <term>... [--scope user\|project]`; `help.feature` pins it. |
| 03-06: MUST NOT write outside the sandbox or touch the real `~/.pi/agent` | VERIFIED | I ran a copy of the script with the variable unset, wrong, and set to a non-empty directory: each exited 1 with `REFUSED` and wrote nothing. The code checks before any file is made (`checkSandbox`, `enterSandbox`). |
| 03-06: MUST NOT record an unmeasured number | VERIFIED (with W-1) | The record's table has the script's format and the numbers agree with my own run. |
| 03-07: MUST NOT offer a flag right after `--limit` | VERIFIED | Provider unit cases and the scenario "After --limit the completions offer nothing". |

### Artifacts

| Artifact | Status | Details |
|----------|--------|---------|
| `orchestrators/plugin/list-flow.ts` (`readonly candidates`) | VERIFIED | Substantive, used by `search.ts`. |
| `shared/notification-grammar.ts` (`not shown`), `notification-wire.ts` (`omitted`) | VERIFIED | Wired through resolve, json, schema, docs. |
| `schema/claude-plugin.schema.json` (`"omitted"`), `docs/json-output.md` (`omitted` row) | VERIFIED | `wire-schema.test.ts` and `json-output-docs.test.ts` pass. |
| `orchestrators/plugin/search.ts` (`opts.limit`), `edge/flag-catalog.ts` (`DEFAULT_SEARCH_LIMIT`) | VERIFIED | |
| `features/plugin/search.feature` (`not shown`, `--limit`) | VERIFIED | 34 scenarios and outlines, listed below. |
| `edge/handlers/plugin/shared.ts` (`statusFilterOptions`), `search.ts` (`[--limit <n>]`) | VERIFIED | |
| `edge/handlers/plugin/help.ts` (`SEARCH_USAGE`), `search.ts` (`export const SEARCH_USAGE`), `router.ts` (`help [marketplace\|search]`) | VERIFIED | |
| `test/live-uat/search-timing.mjs`, `03-MEASUREMENT.md` (`\| met \|`) | VERIFIED | |
| `edge/completions/provider.ts` (`LIMIT_FLAG`), `features/step_definitions/completion.steps.ts` (`has no suggestions`) | VERIFIED | |

### Key links

| From | To | Via | Status |
|------|----|-----|--------|
| `list-flow.ts` | `domain/manifest-lookup.ts` | `manifestLookupFor` in `rowCandidatesOf` (`list-flow.ts:356`) | WIRED |
| `search.test.ts` | `list-flow.ts` | fake row source passes `candidates` | WIRED |
| `notification-resolve.ts` | `notification-grammar.ts` | `omitted` copied to `ResolvedTallySuccess`, printed by `successParts` | WIRED |
| `notification-json.ts` | `notification-wire.ts` | `wireOmittedField` writes the field `PLUGIN_SEARCH_PAYLOAD` declares | WIRED |
| `notification-wire.ts` | `schema/claude-plugin.schema.json` | `schema:generate`; `wire-schema.test.ts` passes | WIRED |
| `edge/handlers/plugin/search.ts` | `flag-catalog.ts` | `parseFlagNames("search")`, `LIMIT_FLAG`, `DEFAULT_SEARCH_LIMIT` (`search.ts:15,25,80`) | WIRED |
| `orchestrators/plugin/search.ts` | `list-flow.ts` | both passes call `loadPluginListPayload`; the first ranks `select`'s `candidates` | WIRED |
| `orchestrators/plugin/search.ts` | `shared/notify-context.ts` | `notifySearchWithContext` gets `tally.omitted` (`search.ts:277-281`) | WIRED |
| `search.ts` handler | `handlers/plugin/shared.ts` | `statusFilterOptions(filterFlags)` at `:119`; `list.ts` uses it too | WIRED |
| `completions/provider.ts` | `flag-catalog.ts` | `completionFlagEntries`, `LIMIT_FLAG`, `parseFlagNames` | WIRED |
| `help.ts` | `search.ts` handler / `flag-catalog.ts` | `SEARCH_USAGE`, `DEFAULT_SEARCH_LIMIT` | WIRED |
| `search-timing.mjs` | `index.ts` | dynamic import after sandbox checks; calls the registered `claude:plugin` handler | WIRED |

## SPD-02: the measurement

`03-MEASUREMENT.md` records a run of `test/live-uat/search-timing.mjs`: 5,000 plugins in one path-source marketplace in the user scope, ten installed, 20 runs per row, median against budget. Every budgeted row reads `met`. The script does what the record says: `search-timing.mjs:107-113` fixes the budgets (150, 150, 300, 300), `:426-436` runs `first` (20 child processes, budget 500) and `changed` (20 runs with the manifest switched between two sizes, budget 1500), `:314` times from the handler call to the notification, and the script exits 1 on a missed budget (`:441`). The expected match counts (5 and 4) are checked per run, so a search that returned nothing cannot pass. The `e --available` row has no budget (P3-DC-03, P3-DC-22).

The record names commit `6254a7ca`, which is before two later changes to the measured path (`8ea22cb8`, the binary-search cut; `1d2c8417`, the single name collator). So I ran the script myself at HEAD 497b6346. I used a copy under the scratchpad with the sandbox moved there and without the 15-second `e --available` row. A full `npm run check` ran on the same machine at the same time. The results:

| State | Query | Median ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|
| later | `search quartz relay` | 35.5 | 44.0 | 150 | met |
| later | `search zzqxj` | 12.7 | 16.2 | 150 | met |
| later | `search e` | 95.0 | 108.9 | 300 | met |
| later | `search quartz relay --available` | 31.0 | 40.5 | 300 | met |
| first | `search quartz relay` | 298.4 | 329.7 | 500 | met |
| changed | `search quartz relay` | 751.1 | 939.3 | 1500 | met |

Every budget held on 497b6346. The record in `03-MEASUREMENT.md` now also holds a second run on 497b6346 ("Later run on the reviewed code"), with every budgeted row met: `search e` 89.0 ms (budget 300), `search quartz relay` 37.5 ms, `search zzqxj` 11.9 ms, `--available` 30.8 ms, first 290.2 ms (budget 500), changed 684.8 ms (budget 1500). Its numbers agree with my own run above. Commit 391c8848 came after both runs.

## SCMD-04: the scenario set

`features/plugin/search.feature` has these scenarios (Phase 2 and Phase 3): matching (term inside a word; name or description with case ignored; every term; quoted phrase; combining mark and variation selector), ranking (field and whole word, ties by name), merge with installed plugins (installed status, dropped entry, project clone shown once, project clone not offered as available), the merge of two marketplaces in both scopes, the scope flag, a failed catalog, the search with no match, the filters (four outline rows, two filters together, `--remote`, a filter no match passes), the limit (default 20 with 21 matches, `--limit` in text and JSON, above the match count, before the terms, last one wins, with a filter), the usage-error outline (nine rows since Phase 4), the completions (`search`, its flags, none after `--limit`), and the git-source scenarios with no host request (NFR-5). `help.feature` covers `help search`, the new usage line, and the new last line of the top-level usage. `usage-errors.feature` and `state-generation-refusal.feature` pin the new help usage.

"Each one fails without the change". Evidence by scenario group:

| Group | Evidence |
|-------|----------|
| Phase 2 scenarios (matching, ranking, merge, no match, no network) | 02-04-SUMMARY: each mutation applied to the feature, exactly the new scenarios failed. |
| Default limit, 21 matches | 03-03-SUMMARY: failed on the 872c4b4e source (21 rows, no `not shown`). |
| Filters, `--limit` in text and JSON, above the count, with a filter, usage-error rows, "Search completes its flags" | 03-04-SUMMARY: 10 and 11 scenarios failed against the previous source. Most fail because the old handler refused the flag. They fail without the change, but a few would not catch a wrong cut or wrong filter rule: unit cases cover those. |
| `help search`, new help usage, new last line | 03-05-SUMMARY: 1, 5, and 5 scenarios failed before each change. |
| After `--limit` offers nothing | 03-07-SUMMARY: RED run recorded. |
| "The completions offer the search command" | 03-REVIEW-FIX: fails with `search` removed from `TOP_LEVEL_SUBCOMMANDS`. |
| `--limit` before terms; last one wins (three values) | 03-REVIEW-FIX: two local breaks each failed one scenario; 497b6346 gave the last-limit scenario three values so a "keep the smallest" rule fails it. The scenario `search review --limit 1 --limit 9 --limit 2` has 5 matches and expects 2 rows and `3 not shown`. By arithmetic, a rule that keeps the smallest or the first value (1) would show 1 row and `4 not shown`, and a rule that keeps the largest (9) would show 5 rows and no tally, so each fails the scenario. The orchestrator's note that three mutants were run is not recorded in any file I read (03-REVIEW-DISPOSITION.md lists only IN-08 as fixed), so I take it as an unrecorded claim and rely on the arithmetic. |

Behaviors with a unit test and no scenario: RPC mode, and "rows composed only for the rows shown" (not visible to a user). Both are named in 03-07-SUMMARY and P3-DC-25.

## Locked decisions of 03-CONTEXT.md

| Decision | Status | Evidence |
|----------|--------|----------|
| `--limit requires a value: a whole number, 1 or more.` | VERIFIED | `search.ts:69`; outline row in `search.feature`. |
| `Invalid --limit value: "<x>". Must be a whole number, 1 or more.` | VERIFIED | `search.ts:74`; outline rows `0` and `ten`. |
| Usage-error order: unknown flag, `--limit`, no term, blank term | VERIFIED | `search.ts:87-111`; unit cases. |
| `Usage: /claude:plugin help [marketplace\|search]` | VERIFIED | `help.ts:19`; `usage-errors.feature`, `help.feature`. |
| Top-level `search <term>... [--scope user\|project]` unchanged; last line `help [marketplace\|search]` | VERIFIED | `router.ts:180,202`; `help.feature` row 1. |
| No completion after `--limit` | VERIFIED | `provider.ts` `flagValueCompletions`; scenario and unit cases. |
| Tally `Plugin search: <m> matched, <n> not shown`; JSON `omitted`; `schemaVersion` stays 1 | VERIFIED | `notification-grammar.ts`, `notification-wire.ts`, `docs/json-output.md`. |
| Failed marketplaces are never cut | VERIFIED | `search.ts:279`; unit case `:970`. |

## `list`, `browse`, and the LLM list tool

Unchanged in what they show. Evidence:

- `git diff 38fb7c3c HEAD` touches no test or feature of `list`, `browse`, or the LLM list tool (`list.test.ts`, `list.feature`, `list-filters.feature`, `tools.test.ts`).
- `list-flow.ts`: `selectionOf` returns before it builds candidates when `select` is absent; the filter-aware `unselected` is empty when every name is selected; the BOUND-01 return skips only rows that the failed header discards.
- `shared/compare-name-scope.ts` now builds one `Intl.Collator(undefined, {sensitivity:"base"})`. By ECMA-402 this equals `localeCompare` with those arguments, so the order of `list` does not change (see I-2).
- 03-REVIEW.md reaches the same finding (line 68).

## Tests run (read-only, isolated Pi home)

| Run | Result |
|-----|--------|
| 16 files: `list-flow`, `search`, `operations`, `notification-resolve`, `-grammar`, `-json`, `-wire`, `flag-catalog`, handler `search`, `shared`, `help`, `list`, `register`, `router`, `completions/provider`, `flag-catalog-drift` | 1729 pass, 0 fail |
| `wire-schema`, `notify-producer-wire-coverage`, `notify-context`, `list` handler, `browse` | 99 pass, 0 fail |
| `json-output-docs`, `gate-targets` | 122 pass, 0 fail |
| `npx tsc --noEmit` | exit 0 |
| Re-verification at 391c8848: `test/orchestrators/plugin/search.test.ts`, `test/edge/handlers/plugin/search.test.ts` | 69 pass, 0 fail |
| Re-verification at 391c8848: `npx tsc --noEmit` | exit 0 |
| Timing script at HEAD (scratchpad copy) | all six budgeted rows met |

Total: 1950 unit and architecture tests, 0 failures.

## Requirements coverage

| Requirement | Status | Evidence |
|-------------|--------|----------|
| SRCH-01 | SATISFIED | Criterion 1. |
| SRCH-09 | SATISFIED | Criterion 3. |
| SRCH-10 | SATISFIED | Criterion 2. |
| SPD-02 | SATISFIED | Measurement section; budgets also met on my HEAD run. |
| SCMD-01 | SATISFIED | Criterion 4: `help` lists `search`, `help search` shows the usage and five lines. |
| SCMD-02 | SATISFIED | Criterion 4: one catalog feeds the handler, the completions, and the drift test. |
| SCMD-04 | SATISFIED | Scenario set above; each Phase 3 scenario has a recorded red run; Phase 2 scenarios have mutation runs. |

No orphaned requirements: `REQUIREMENTS.md` maps exactly these seven IDs to Phase 3, and the plans claim them all.

## Anti-patterns

No `TBD`, `FIXME`, or `XXX` marker in the changed source files. No stub, empty return, or hardcoded empty data flows to output. The data flow is real: the index and catalogs feed candidates, candidates feed ranking, the chosen names feed the second row-source call, and the rows reach `notifySearchWithContext`.

## Findings (no blockers)

| ID | Severity | Finding |
|----|----------|---------|
| W-1 | Warning, closed | `03-MEASUREMENT.md` named only commit `6254a7ca`. It now holds a second run on `497b6346` that includes `8ea22cb8` and `1d2c8417`, with every budget met (`search e` 89.0 ms). Only `391c8848` (one `push` per hit) is unmeasured; see the note in the re-verification section. |
| I-1 | Info | RPC mode of `search` and the compose-only-shown contract have unit tests and no scenario (P3-DC-25). |
| I-2 | Info | `1d2c8417` changes `compareNames` in `shared/compare-name-scope.ts`, which `list` and reconcile also use. The order is the same by specification and the commit reports 300,000 equal comparisons. 03-REVIEW.md said this change "needs a decision row", and `.planning/DUBIOUS-CHOICES.md` has no row for it. It had no third review pass (03-REVIEW-DISPOSITION.md says so). **Still open in the repo.** The orchestrator said the row is P3-DC-29 in `.planning/DUBIOUS-CHOICES.md`. It is not there: that file ends at P3-DC-28. P3-DC-29 ("a change to the name comparison that `list` also uses", Medium, open) exists only in the scratchpad draft `/tmp/claude-1000/s/148827282301/scratchpad/plugin-search-dubious-choices.md`, and its text matches the facts above. It must be copied into the repo file. |
| I-3 | Info | `search e --available` takes about 15 s on 5,000 plugins and has no budget (P3-DC-03, P3-DC-22, recorded as open). Not a gap against any criterion. |
| I-4 | Info | IN-07 skipped by decision: `search --limit --scope user review` names `review` as the bad `--limit` value. The command is refused either way. |
| I-5 | Info | Commit `391c8848` (F-03-01): a catalog with 130,000 or more matches made the search fail with a `RangeError`. Fixed and covered by a unit case with 200,000 matches. Not re-measured for speed. |

## Human verification

None required. No truth is left present-but-behavior-unverified: the transitions and counts (cut, omitted, fold, completions) have passing unit tests that I ran.

---

_Verified: 2026-12-14 (re-verified at 391c8848 and d4aa9abf)_
_Verifier: Claude (gsd-verifier)_

## Restamp after the milestone audit (ff950aa6)

The milestone audit added four scenarios to `features/plugin/search.feature` (a search after a marketplace update, after a marketplace remove, after a reset, and after a hand edit of a local catalog), in commit `ff950aa6`. The commit changes no other file, and no scenario that this report relies on changed. The orchestrator regenerated `covered_digest` for that one covered file and did not run the verifier again. `npm run check` on `ff950aa6` is the evidence that the tree still passes.

## Note of 2026-12-16

Phase 5 replaced the index with a scan, and Phase 6 added the status cache and new time budgets. Files that this report covers changed after it, and it was not repeated. The behavior that is still in force was checked on the final code by the Phase 6 verification, the integration check of the milestone audit, and `npm run check`.
