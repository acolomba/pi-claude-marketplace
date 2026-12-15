---
phase: 04-documentation
fixed_at: 2026-12-15T03:10:26Z
review_path: .planning/phases/04-documentation/04-REVIEW.md
iteration: 1
pass: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 4: Code Review Fix Report

**Fixed at:** 2026-12-15T03:10:26Z
**Source review:** .planning/phases/04-documentation/04-REVIEW.md
**Pass:** 1

**Summary:**

- Findings in scope: 10 (5 warning, 5 info)
- Fixed: 10
- Skipped: 0

**Where verification ran:** in the main checkout of the `features/plugin-search` worktree. No separate worktree was made. The full `npm run check` was not run. Each commit ran the focused checks below and the pre-commit hook (`npm run check:commit`), which passed for both commits.

I checked each finding against the code before I fixed it. All ten are correct.

## Fixed Issues

### WR-01: The fixture's copy of the `help search` lines can drift from the code with no failing test

**Files modified:** `extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts`, `test/architecture/catalog-uat/fixtures/plugin-search.ts`
**Commit:** 4b06a1a5 (`docs(catalog): show the search --scope errors and bind its examples`)

**What changed:** `help.ts` exports its existing `SEARCH_HELP` constant, unchanged, with a `fallow-ignore-next-line unused-export` marker in the form that `createGitProcess` uses. The fixture imports it and no longer has its own copy. I did not call the real handler from the fixture. Its `ctx` parameter has Pi's `ExtensionCommandContext` type, so the fixture would need a cast, and the `present` hook would still need the text. The export is the smaller change. The behavior of `help.ts` does not change.

**How verified:** I changed `Case does not matter.` to `Case does not count.` in `help.ts`. Then `catalog-contract.test.ts` failed with `byte-mismatch: /claude:plugin search <term>...::search-help`. I restored the word, and `git diff` showed only the export and its marker. `help.test.ts` passes (23 tests). `npx tsc --noEmit`, `npm run lint`, and `npm run fallow` exit 0. The cucumber run of `features/plugin/help.feature` and `features/plugin/search.feature` under the adapter profile passes (48 scenarios). The commit hook ran the direct coverage of `help.ts` and passed.

### WR-02: The status token reference contradicts the search section

**Files modified:** `docs/output-catalog.md`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** in the `(available)` row, the `list` text stays, and the row adds `search`, where every row carries the scope bracket. The `(remote)` row says "No scope bracket (SNM-11), except on a `search` row, which always carries it". The `(upgradable)` row reads "plugin-list and `search` surfaces only (advisory)". Each row links to [Search row shape]. The code agrees: `composeSearchMatchLines` always writes `[${mp.scope}]`, and `SEARCH_CONTEXT.rowPolicies` is `LIST_CONTEXT.rowPolicies`, which holds `upgradable` and `remote`.

**How verified:** the catalog tests pass. mdformat realigned the table.

### WR-03: The Usage errors section says the search section shows each search usage error, but it shows five of seven

**Files modified:** `docs/output-catalog.md`, `test/architecture/catalog-uat/fixtures/plugin-search.ts`, `test/architecture/catalog-uat/catalog-contract.test.ts`, `test/architecture/catalog-uat/catalog-parser.test.ts`, `test/architecture/catalog-uat/catalog-wire.test.ts`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** I chose to add the two states. The Usage errors section does not show the `--scope` errors for any command, so the other option had no place to point to.

- Two new states in the search section: `search-scope-no-value` (`--scope requires a value: "user" or "project".`) and `search-scope-invalid` (`Invalid --scope value: "team". Must be "user" or "project".`). Each has a `usageFixture` that renders through `notifyUsageError` with `SEARCH_USAGE`, as the other five do. The messages are those of `parseArgs` (`edge/args.ts`). `makeSearchHandler` runs `parseArgs` through `withParsedArgs` with `SEARCH_USAGE`.
- The note under `search-no-term` now says that `parseArgs` checks `--scope` first, and then the handler checks the rest.
- The Usage errors paragraph no longer lists `search` among the commands of the shared parser. It says that `parseArgs` prints the two `--scope` errors, that the search handler prints `Unknown flag`, the two `--limit` errors, and the no-term and blank-term errors, and that the search section shows all seven.
- The pins come from the test run: states 359 to 361 (contract, parser, and wire tests), presented sources 373 to 375, and bytes 67,931 to 68,324. The byte delta of 393 is the UTF-8 length of the two new blocks (190 and 203 bytes), which I computed on its own before the run. The module count (25) and the section count (26) do not change.

**How verified:** the catalog tests, `json-output-docs.test.ts`, and `partial-vocabulary-guard.test.ts` pass (246 tests).

### WR-04: TESTING.md misdescribes how the timing script runs

**Files modified:** `.planning/codebase/TESTING.md`
**Commit:** 676fa8e1 (`docs(planning): correct the search decision rows and timing script map`)

**What changed:** the line now says that `test/live-uat/search-timing.mjs` needs no live Pi, that it loads the extension in Node with a stand-in for Pi, and that its `first` state starts 20 child processes that each load the extension once. This matches `firstSearchChild` (`spawn` of the script with `--first-search-child`) and the 20-run loop of the `first` state.

**How verified:** I read the script. Pre-commit is clean.

### WR-05: The `FixtureBase` JSDoc names expectations that the interface no longer holds

**Files modified:** `test/architecture/catalog-uat/fixture-types.ts`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** the comment reads `/** The input every catalog fixture states. */`.

**How verified:** comment-only change. `npm run lint` exits 0.

### IN-01: The summary-line sentence is out of order and holds only for one failed catalog

**Files modified:** `docs/output-catalog.md`, `.planning/PROJECT.md`
**Commits:** 4b06a1a5 (catalog), 676fa8e1 (D-PS-09)

**What changed:** the Search row shape bullet now says: when a catalog failed, the output starts with the error summary line and a blank line, and the line is `A marketplace operation has failed.` for one failed catalog and `Some marketplace operations have failed.` for more than one. D-PS-09 quotes the line as an example and gives both forms with the host `Error:` label. `summaryPhrase` in `shared/notification-summary.ts` builds both strings: the article is `Some` and the verb is `have failed` when the count is not 1.

**How verified:** I read `buildSummaryLineForCascade` and `summaryPhrase`. Pre-commit is clean.

### IN-02: D-PS-08 leaves the summary line out of the failed-and-no-match output

**Files modified:** `.planning/PROJECT.md`
**Commit:** 676fa8e1 (same commit as WR-04)

**What changed:** D-PS-08 now says that when nothing matched and a catalog failed, the output is the error summary line, the failed row, and the tally, such as `Plugin search: 1 failure`, at error severity. The SRCH-08 case "a failed catalog with no match prints no no-match line" in `test/shared/notification-dispatch.test.ts` and the SRCH-09 case in `test/orchestrators/plugin/search.test.ts` show this output.

**How verified:** I read both tests. Pre-commit is clean.

### IN-03: D-PS-05 cites P3-DC-22 for a number that P3-DC-22 does not hold

**Files modified:** `.planning/PROJECT.md`
**Commit:** 676fa8e1 (same commit as WR-04)

**What changed:** the residual still names P3-DC-22 as the open item for the decision. The number now cites its record: "On 5,000 plugins at commit `497b6346`, its median was 14,547.5 ms in the second run of `.planning/phases/03-filters-limit-and-speed/03-MEASUREMENT.md`." That record holds the value in its "Later run on the reviewed code" table. I did not edit DUBIOUS-CHOICES.md.

**How verified:** I read `03-MEASUREMENT.md`. Pre-commit is clean.

### IN-04: The `search-cut` fixture types the limit as a literal, so the catalog prose about the default can go stale

**Files modified:** `test/architecture/catalog-uat/fixtures/plugin-search.ts`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** the cut fixtures build `DEFAULT_SEARCH_LIMIT` rows, and their `omitted` value is `LINT_MATCH_COUNT - DEFAULT_SEARCH_LIMIT`, with `LINT_MATCH_COUNT = 57`. So a change of the default changes both cut blocks, and the contract test fails against the catalog.

**How verified:** the catalog tests pass with the default of 20. I did not change the default to watch the test fail.

### IN-05: The section intro says every output ends with the tally line

**Files modified:** `docs/output-catalog.md`
**Commit:** 4b06a1a5 (same commit as WR-01)

**What changed:** the intro reads "Every search result ends with the tally line, except the result for no match."

**How verified:** the catalog tests pass.

## Decisions made

- WR-01: I exported the constant and did not call the handler, for the reasons above.
- WR-03: I added the two states rather than pointing to the Usage errors section, which shows no `--scope` error. The two new fixtures use literal messages, as the five existing usage fixtures do.
- PROJECT.md gained a "Last updated" line for the corrections of D-PS-05, D-PS-08, and D-PS-09.
- The fixes are in two commits by file group: the catalog and its fixtures, then the planning files.

## Left open

- P2-DC-21 in `.planning/DUBIOUS-CHOICES.md` has the wording that IN-02 corrected in D-PS-08. This run may not edit that file.

---

_Fixed: 2026-12-15T03:10:26Z_
_Fixer: Claude (gsd-code-fixer)_
_Pass: 1_
