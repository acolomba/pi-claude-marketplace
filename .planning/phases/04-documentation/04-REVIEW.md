---
phase: 04-documentation
reviewed: 2026-12-15T02:50:55Z
reviewed_pass_2: 2026-12-15T03:16:33Z
reviewed_pass_3: 2026-12-15T03:58:26Z
pass: 3
depth: deep
files_reviewed: 21
files_reviewed_list:
  - .planning/PROJECT.md
  - .planning/codebase/ARCHITECTURE.md
  - .planning/codebase/CONCERNS.md
  - .planning/codebase/INTEGRATIONS.md
  - .planning/codebase/STACK.md
  - .planning/codebase/STRUCTURE.md
  - .planning/codebase/TESTING.md
  - AGENTS.md
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/json-output.md
  - docs/output-catalog.md
  - features/plugin/search.feature
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixture-maps.ts
  - test/architecture/catalog-uat/fixture-types.ts
  - test/architecture/catalog-uat/fixtures/plugin-search.ts
  - test/live-uat/README.md
findings:
  critical: 0
  warning: 2
  info: 1
  total: 3
  necessity: 0
fixed_from_pass_1: 10
fixed_from_pass_2: 4
status: issues_found
---

# Phase 4: Code Review Report

**Reviewed:** 2026-12-15T02:50:55Z
**Depth:** deep
**Files Reviewed:** 20 (`git diff 85122890..HEAD -- . ':(exclude).planning/phases'`)
**Status:** issues_found

## Summary

Phase 4 changes documents and the catalog fixtures. I read each added sentence against the code it describes.

Most statements are true. The checked parts are: the 13 catalog blocks, the Search row shape, the README passage and its Spanish copy, the CHANGELOG entry, D-PS-04 to D-PS-09, the AGENTS.md NFR-5 line, and the search statements of the six codebase map files. The AGENTS.md NFR-5 line is byte-equal to the PROJECT.md line. The Spanish README says the same thing as the English one, and its four example lines are identical.

I ran these tests alone under `scripts/isolated-pi-home.mjs`. `catalog-contract.test.ts` passed 5 of 5, `catalog-parser.test.ts` passed 15 of 15, `catalog-wire.test.ts` passed 60 of 60, and `json-output-docs.test.ts` passed 121 of 121.

The fixtures render each of the 13 states through the helpers the command calls. The result states go through `notifySearchWithContext` with `SEARCH_CONTEXT`. The usage errors go through `notifyUsageError` with `SEARCH_USAGE`. The help goes through `notifyUsageInfo`. The wire test calls both `emit` and `present`, so the hand-labeled `present` of `searchFixture` cannot drift from `emit` without a failure.

The pin changes are typed constants, and they agree with the document. The deltas are all +13 or +1: 346 to 359 states, 25 to 26 sections, 24 to 25 modules, and 360 to 373 presented sources. The byte count went from 63,726 to 67,931, a delta of 4,205, which is the sum the 04-01 summary reports for the 13 blocks. The contract test reads the document, so a pin that disagrees fails.

Within one state, no fixture shows a plugin in two incompatible states.

The `fixture-types.ts` change is sound and minimal. It moves the optional `"warning" | "error"` severity from `FixtureBase` to `CatalogFixtureBase` and widens the required raw-surface severity to add `"info"`. Every existing raw-surface fixture still type-checks with the same meaning, because the change only widens. A seam or dispatch fixture still expresses info by omitting the field. The contract test then expects one notify argument. Only the JSDoc was left stale (WR-05).

Two kinds of defect remain:

- Some statements are false or contradicted. The catalog's status-token table contradicts the search section (WR-02). The Usage errors section overstates what the search section shows (WR-03). TESTING.md misdescribes the timing script (WR-04).
- One copy can drift silently: the `help search` lines in the fixture (WR-01).

### What I did not check

- I did not run `npm run check`, ESLint, `tsc`, `fallow`, mdformat, markdownlint, or the cucumber suite.
- I did not check the upstream evidence of D-PS-02 (Claude Code docs and binary).
- For the CONCERNS.md T-01-02 entry, I checked only the containment walk, `assertPathInside` in `shared/path-containment.ts:122-142` called from `locations.ts:441-446`. I did not check whether `atomicWriteText` creates the missing `search/` directory under a link target, which the "Impact" sentence relies on.
- I did not check statements of the map files that the diff did not add.
- I did not count words per sentence beyond the CHANGELOG 25-word and 40-word limits, which hold.
- The two old Usage errors statements that the 04-01 summary leaves as found are out of scope. One is the `notifyUsageError(ctx, UsageErrorMessage)` form. The other is the `Subcommands: install, ...` block that no code prints. Neither contradicts the search section.

## Warnings

### WR-01: The fixture's copy of the `help search` lines can drift from the code with no failing test

**File:** `test/architecture/catalog-uat/fixtures/plugin-search.ts:76-85`
**Issue:** `SEARCH_HELP_LINES` is a hand-written copy of the five prose lines of the private `SEARCH_HELP` in `extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts:21-28`. Only `SEARCH_USAGE` and `DEFAULT_SEARCH_LIMIT` are bound to the code.

Any other change to `help.ts` makes `test/edge/handlers/plugin/help.test.ts:32-36` and `features/plugin/help.feature:38` fail. Those two hold their own copies, so the editor updates them. But the fixture and the `search-help` catalog block (`docs/output-catalog.md:826-837`) still agree with each other, so the contract test stays green, and the catalog goes stale silently. These changes would go unnoticed:

- the wording of any of the five lines;
- an added, removed, or reordered line;
- a change of indent;
- a change of the join order, such as a usage line that no longer comes first.

The catalog's top line claims that each block equals what the command emits, so this is the one block where that claim depends on a manual copy.

The fixture comment says the handler "needs Pi's command context, which the catalog mock does not give". At run time, the `search` topic reads only what `notifyUsageInfo` reads (`help.ts:42-55`). The barrier is the static `ExtensionCommandContext` type.

**Fix:** Bind the fixture to the real text. Export it from `help.ts` with the marker that CONVENTIONS.md accepts for a test-only export:

```ts
// fallow-ignore-next-line unused-export -- the catalog fixture renders the real `help search` text.
export const SEARCH_HELP = [ /* unchanged */ ].join("\n");
```

Then delete `SEARCH_HELP_LINES` and import `SEARCH_HELP` in `fixtures/plugin-search.ts`.

### WR-02: The status token reference contradicts the search section

**File:** `docs/output-catalog.md:194`, `:195`, `:198`
**Issue:** The table still says:

- line 194: `(available)` has "no scope bracket per MSG-PL-6 / SNM-11";
- line 195: `(remote)` has "No scope bracket (SNM-11)";
- line 198: `(upgradable)` appears on the "plugin-list surface only".

The same document now says the opposite. Line 73 says "The `[<scope>]` bracket is on every row". The `search-ranked` block shows `○ code-review@extras [project] v2.0.0 (available)`.

The code agrees with the search section. `composeSearchMatchLines` (`shared/notification-grammar.ts:1097-1102`) always writes `[${mp.scope}]`. A search row is any `list` row except `failed` (`orchestrators/plugin/search.ts:54`), and the row policies of `SEARCH_CONTEXT` include `upgradable` and `remote` (`orchestrators/plugin/list.messaging.ts:63,69`). So a search shows `(upgradable)` rows, and it shows `(available)` and `(remote)` rows with a bracket.

The phase patched the `<name>` and `[<scope>]` bullets and the "Conditional plugin-row scope bracket" subsection, but not the token table.

**Fix:** In row 194 and row 195, add "except on a `search` row, which always carries the bracket (see [Search row shape](#search-row-shape))". In row 198, replace "plugin-list surface only" with "plugin-list and `search` surfaces (advisory)".

### WR-03: The Usage errors section says the search section shows each search usage error, but it shows five of seven

**File:** `docs/output-catalog.md:5767`
**Issue:** The sentence "the [search section](#claudeplugin-search-term) shows each of its usage errors" is false. The `search` handler runs `parseArgs` through `withParsedArgs` (`edge/handlers/plugin/search.ts:97`, `edge/handlers/plugin/shared.ts:316-327`), so it also prints two more errors under `SEARCH_USAGE`:

- `--scope requires a value: "user" or "project".` (`edge/args.ts:51`)
- `Invalid --scope value: "<x>". Must be "user" or "project".` (`edge/args.ts:53`)

The search section shows neither. Its own note at line 776 even names "the `--scope` checks".

The same paragraph lists `search` among the commands to which "the shared argument parser applies these messages". But the `Unknown flag` of `search` comes from `scanSearchTokens` and `rejectUnknownFlag` (`search.ts:69-70,99`), not from `parseArgs`.

**Fix:** Write "and the [search section](#claudeplugin-search-term) shows its other usage errors". You can also add the two `--scope` states to the search section, with fixtures through `usageFixture`.

### WR-04: TESTING.md misdescribes how the timing script runs

**File:** `.planning/codebase/TESTING.md:215`
**Issue:** Two statements in this line are false:

- "`search-timing.mjs` is the exception to the live Pi process". `workflow-storage-canary.mjs` and `workflow-agent-failure-canary.mjs` also run with no live Pi. `test/live-uat/README.md:8-9` says "no -- it drives the extension and the engine's storage layer" and "no -- it drives the engine, not a Pi session".
- "It loads the extension in one Node process". The `first` state spawns 20 child processes (`test/live-uat/search-timing.mjs:24-26`, `firstSearchChild` at `:317-319`, and the loop at `:426-429`). Each child loads the extension. The 04-02 summary changed the live UAT README wording for this same reason, but TESTING.md kept the false form.

**Fix:** "`test/live-uat/search-timing.mjs` needs no live Pi (SPD-02, D-PS-06). It loads the extension in Node with a stand-in for Pi, and its `first` state starts 20 child processes that each load it once."

### WR-05: The `FixtureBase` JSDoc names expectations that the interface no longer holds

**File:** `test/architecture/catalog-uat/fixture-types.ts:7`
**Issue:** The comment "The input and expectations every catalog fixture states." sits on an interface that holds only `pi` now, because this change moved `expectedSeverity` to `CatalogFixtureBase` and `RawSurfaceFixture`. The `typescript-style` skill classes a misleading comment as a warning.
**Fix:** `/** The input every catalog fixture states. */`

## Info

### IN-01: The summary-line sentence is out of order and holds only for one failed catalog

**File:** `docs/output-catalog.md:76`; `.planning/PROJECT.md:2826` (D-PS-09)
**Issue:** Line 76 reads "after the rows and one blank line (SRCH-08). Then the output starts with the line `A marketplace operation has failed.`". "Then" makes the start of the output read as a step after the failed header.

The literal is also right only for one failed catalog. With two, `buildSummaryLineForCascade` (`shared/notification-summary.ts:294-295`) gives `Some marketplace operations have failed.`, by the catalog's own wording rule (`A` for a single row, `Some` for more than one). D-PS-09 quotes the same singular form.

**Fix:** "When a catalog failed, the output starts with the error summary line, such as `A marketplace operation has failed.`, and a blank line." Use the same "such as" in D-PS-09.

### IN-02: D-PS-08 leaves the summary line out of the failed-and-no-match output

**File:** `.planning/PROJECT.md:2825`
**Issue:** "When nothing matched and a catalog failed, the output is the failed row and `Plugin search: 1 failure`, at error severity." At error severity, the renderer adds the summary line before the body (`notification-resolve.ts` and `notification-summary.ts:343-348`). So the real output is three parts: the summary line, the failed row, and the tally. The next row, D-PS-09, says the output starts with the summary, so the table disagrees with itself. P2-DC-21 has the same wording.
**Fix:** "...the output is the error summary line, the failed row, and `Plugin search: 1 failure`, at error severity."

### IN-03: D-PS-05 cites P3-DC-22 for a number that P3-DC-22 does not hold

**File:** `.planning/PROJECT.md:2822`
**Issue:** "Residual (P3-DC-22, open): `search e --available` took a median of 14,547.5 ms ... at commit `497b6346`." P3-DC-22 (`.planning/DUBIOUS-CHOICES.md:1084-1095`) records "median 14.4 seconds", the first run's 14,442.8 ms at `6254a7ca`. The 14,547.5 ms value is in the second table of `03-MEASUREMENT.md`, which P3-DC-33 covers. The number is true, but the cited entry does not say it.
**Fix:** "Residual (P3-DC-22, open; second run in `03-MEASUREMENT.md`, P3-DC-33): ..."

### IN-04: The `search-cut` fixture types the limit as a literal, so the catalog prose about the default can go stale

**File:** `test/architecture/catalog-uat/fixtures/plugin-search.ts:72`, `:175-178`; `docs/output-catalog.md:716`
**Issue:** `LINT_MATCHES` has a literal length of 20, and the counts `57` and `37` are literals. If `DEFAULT_SEARCH_LIMIT` changes, the `search-help` block fails, as it should. But the `search-cut` block still renders 20 rows and passes, and its note "the default limit of 20 shows the best 20" goes stale silently.

More generally, the contract proves the rendering of each message, not the order or the counts that `searchPlugins` builds. These are typed into the fixture: the RANK-04 order of `search-ranked`, the one block per match, and `count = shown + omitted`. `features/plugin/search.feature` is the guard for them.

**Fix:** `Array.from({ length: DEFAULT_SEARCH_LIMIT }, ...)` and `omitted: 57 - DEFAULT_SEARCH_LIMIT`, so a change of the default fails the `search-cut` block too.

### IN-05: The section intro says every output ends with the tally line

**File:** `docs/output-catalog.md:628`
**Issue:** "Every output ends with the tally line, except the output for no match." The same section shows five usage errors and the help output, and none of them ends with a tally line.
**Fix:** "Every search result ends with the tally line, except the result for no match."

---

_Reviewed: 2026-12-15T02:50:55Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

## Pass 2

**Reviewed:** 2026-12-15T03:16:33Z
**Depth:** deep
**Scope:** `git diff 20544d81..09df345b -- . ':(exclude).planning/phases'` (commits 4b06a1a5 and 676fa8e1; 09df345b changes only `.planning/phases`), plus the documents of this phase where a corrected wording could still stand.
**Status:** issues_found

### Summary

All ten pass-1 findings are fixed, and each fix is true to the code. The fixes added two new false or unbound statements (WR-06, WR-08), and left one contradiction next to a fixed line (WR-07).

What I ran, each test alone under `scripts/isolated-pi-home.mjs` with a temporary `PI_CODING_AGENT_DIR`:

- `catalog-contract.test.ts`: 5 of 5 pass. `catalog-parser.test.ts`: 15 of 15. `catalog-wire.test.ts`: 60 of 60. `json-output-docs.test.ts`: 121 of 121. `test/edge/handlers/plugin/help.test.ts`: 23 of 23. `test/edge/handlers/plugin/search.test.ts`: 33 of 33.
- A scratch test (`/tmp/claude-1000/s/148827282301/scratchpad/review-4b/scope-errors.test.ts`, read-only) ran `makeSearchHandler()` through `createNotificationBoundary`. It printed:
  - for `review --scope`: `--scope requires a value: "user" or "project".` + blank line + `SEARCH_USAGE`, severity `error`.
  - for `review --scope team`: `Invalid --scope value: "team". Must be "user" or "project".` + blank line + `SEARCH_USAGE`, severity `error`.
  - for `review --bogus --scope team` and `--scope team --limit ten`: the `--scope` error, so the `--scope` check comes before the unknown-flag and `--limit` checks.

  These are byte-equal to the two new catalog blocks (`docs/output-catalog.md:830-834`, `:841-845`).

### Pass-1 findings

| ID    | Verdict         | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----- | --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WR-01 | Fixed           | `help.ts:21-29` exports the same array, and `makeHelpHandler` still prints it (`:54-56`). So behavior does not change. The marker is `fallow-ignore-next-line unused-export -- <reason>`, the form CONVENTIONS.md "Suppressions" accepts for "an export that, outside its own module, only a test uses". It is the same form as `git-process.ts:1228` and `search-index-io.ts:235`. The fixture imports `SEARCH_HELP` (`fixtures/plugin-search.ts:2`, `:200`, `:202`) and has no copy. `help.test.ts:30` keeps its own literal on purpose, as the owner test.                     |
| WR-02 | Fixed           | Rows `(available)` (`output-catalog.md:194`), `(remote)` (`:195`), and `(upgradable)` (`:198`). The `list` text of each row is unchanged, and only a `search` clause is added. True for `search`: `composeSearchMatchLines` (`notification-grammar.ts:1098-1102`) always writes `[${mp.scope}]`, and `SEARCH_CONTEXT.rowPolicies` is `LIST_CONTEXT.rowPolicies` (`search.messaging.ts:9-12`), which has `upgradable` and `remote` (`list.messaging.ts:63,69`). See IN-07 for the rows that still leave `search` out.                                                                   |
| WR-03 | Fixed, with new defects | The two states exist and match the real output (see the scratch run above). The no-term note (`:776`) and the "all seven" count are true: the search section has seven usage-error states (`:766-845`). But the rewritten Usage errors paragraph is false in its mechanism (WR-06), and nothing ties the two new literals to `search` (WR-08). Pass 1 was itself partly wrong here: it said that the `Unknown flag` of `search` sets `search` apart from the listed commands. But `list` (`list.ts:52`) and `help` (`help.ts:34`) print that error from their handlers too, not from `parseArgs`. |
| WR-04 | Fixed           | `TESTING.md:215` is true. `search-timing.mjs:317-319` spawns `process.execPath` with `--first-search-child`. `:427-428` runs it `RUNS` times, and `:72` sets `RUNS = 20`. The README (`test/live-uat/README.md:10`, `:288`, `:314`) agrees. See WR-07 for the line above it.                                                                                                                                                                                                                                                                                                                |
| WR-05 | Fixed           | `fixture-types.ts:7`. `FixtureBase` holds only `pi` (`:8-10`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| IN-01 | Fixed           | `output-catalog.md:76` and D-PS-09 (`PROJECT.md:2826`). `buildSummaryLine` sends `plugin-search` to `buildSummaryLineForCascade` (`notification-summary.ts:342-347`). `summaryPhrase` (`:253-271`) gives `A marketplace operation has failed.` for 1 and `Some marketplace operations have failed.` for more. Failed plugin rows cannot mix in, because `SearchRow` excludes `failed` (`orchestrators/plugin/search.ts:54`).                                                                                                                                                                                    |
| IN-02 | Fixed           | D-PS-08 (`PROJECT.md:2825`) now names the summary line, the failed row, and the tally. P2-DC-21 in `.planning/DUBIOUS-CHOICES.md` still has the old wording, which the fix report records as left open.                                                                                                                                                                                                                                                                                                                                                                                                |
| IN-03 | Fixed           | D-PS-05 (`PROJECT.md:2822`). `03-MEASUREMENT.md:52-66` has "Later run on the reviewed code", commit `497b6346…`, and the row `search e --available` with median `14547.5`.                                                                                                                                                                                                                                                                                                                                                                                                                |
| IN-04 | Fixed           | `fixtures/plugin-search.ts:73-78`, `:168-179`. The rows have `DEFAULT_SEARCH_LIMIT` entries, and `omitted` is `LINT_MATCH_COUNT - DEFAULT_SEARCH_LIMIT`. A new default changes the row count and the tally of both cut blocks, so the contract test fails. The comment above them overstates what fails (IN-06).                                                                                                                                                                                                                                                                                   |
| IN-05 | Fixed           | `output-catalog.md:628`: "Every search result ends with the tally line, except the result for no match."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

**Pins:** the three tests agree. `catalog-contract.test.ts:21-22` has 361 states and 68,324 bytes. `catalog-parser.test.ts:101` has 361 states. `catalog-wire.test.ts:545` has 375 presented and `:759` has 361 states. The module and section counts (25, 26) do not change, which is correct because no section or module was added. The contract test reads the document, so it is the proof for the byte count. I did not count the bytes again by hand.

**D-PS-05, D-PS-08, D-PS-09:** true as above. No other row of D-PS-01..09 quotes the corrected wording.

### Warnings

#### WR-06: The rewritten Usage errors paragraph gives a false account of which code prints which error

**File:** `docs/output-catalog.md:5791`
**Issue:** The paragraph now reads: "The shared argument parser applies these messages to `list`/`ls`, `pending`, `import`, `bootstrap`, `browse`, `reload`, and `help`. `search` prints its usage errors in two steps. First the shared parser `parseArgs` prints the two `--scope` errors. Then the search handler prints `Unknown flag` …".

Three statements in it are false:

- The new sentence calls `parseArgs` "the shared parser". So the sentence before it now reads as "`parseArgs` applies `Unknown flag` and `Too many arguments.`" to the seven commands. `parseArgs` (`edge/args.ts:31-64`) prints neither message. It throws only the two `--scope` errors. `help` and `browse`/`reload` do not call it at all: `help.ts:33-34` uses `tokenizeArgs` and `rejectUnknownFlag`, and `browse.ts:154` and `reload.ts:45` use `rejectArguments`.
- The paragraph contrasts `search` with those commands, but `search` uses the same shared helper. `search.ts:87` calls the shared `rejectUnknownFlag` (`shared.ts:227-237`), as `help`, `import` (`import.ts:47`), `bootstrap` (`bootstrap.ts:54`), and `pending` (through `withScopeOnlyArgs`, `shared.ts:349`) do. `list` prints its own `Unknown flag` (`list.ts:52`). This is the wrong premise from the second half of pass-1 WR-03, and the fix turned it into prose.
- "`parseArgs` prints". `parseArgs` throws. `withParsedArgs` (`shared.ts:316-329`) catches the throw and prints it with `notifyUsageError`.

The first sentence is older than this phase, and it was already half wrong. `import`, `bootstrap`, `browse`, and `reload` never print `Too many arguments.`. They print `import does not accept positional arguments.` (`import.ts:53`), `bootstrap takes no arguments.` (`bootstrap.ts:59`), and `<verb> takes no arguments.` (`browse.ts:154`, `reload.ts:45`), and `features/plugin/usage-errors.feature:149-150` pins two of these. The fix rewrote this paragraph and left the error in place, and the new `parseArgs` sentence makes it read as a fact about one function.

**Fix:** Describe the helpers, not one "shared parser". For example:

> Each handler prints these messages through the helpers in `edge/handlers/plugin/shared.ts`. `Unknown flag` comes from `rejectUnknownFlag` for `pending`, `import`, `bootstrap`, `browse`, `reload`, `help`, and `search`, and from the `list` handler itself for `list`/`ls`. `Too many arguments.` is the extra-argument error of `list`/`ls`, `pending`, and `help`. `import`, `bootstrap`, `browse`, and `reload` word their own (`… takes no arguments.`). A handler that reads `--scope` runs `parseArgs` through `withParsedArgs` first, and that step prints the two `--scope` errors. `search` takes any number of terms, so it never prints `Too many arguments.`. The [search section](#claudeplugin-search-term) shows all seven of its usage errors.

#### WR-07: TESTING.md still says the live UAT drivers run against a live Pi, next to the fixed line that says one does not

**File:** `.planning/codebase/TESTING.md:214`
**Issue:** The bullet says the drivers in `test/live-uat/*.mjs` "exercise the extension against a live Pi process end-to-end". Its own example, `workflow-storage-canary.mjs`, needs no live Pi: `test/live-uat/README.md:9` says "no -- it drives the extension and the engine's storage layer". So does `workflow-agent-failure-canary.mjs` (`README.md:8`). That fact was the reason for pass-1 WR-04.

Before the fix, line 215 called `search-timing.mjs` "the exception", which matched line 214's general claim, even though both were wrong. The fix made line 215 true and dropped "the exception". Now line 214 says every driver uses a live Pi, and line 215 says the next one does not. The line is older than this phase, but this phase edited the bullet after it.

**Fix:** "`test/live-uat/*.mjs` — standalone, human-invoked scripted drivers (e.g. `manifest-absence-canary.mjs`, `workflow-storage-canary.mjs`) that check runtime behavior the offline suites cannot; some start a live Pi, and `test/live-uat/README.md` says which; run manually via …".

#### WR-08: The two new `--scope` catalog blocks are literals that no test ties to `search`, so they can drift silently

**File:** `test/architecture/catalog-uat/fixtures/plugin-search.ts:192-195`; `docs/output-catalog.md:826-847`, `:776`, `:5791`
**Issue:** `search-scope-no-value` and `search-scope-invalid` pass hand-typed messages to `usageFixture`, which renders them with `SEARCH_USAGE` (`:112-121`). The contract test then proves only that the catalog matches these literals. No test runs `search` with a bad `--scope`:

- the refusal table of `test/edge/handlers/plugin/search.test.ts:67-92` has no `--scope` case;
- `features/plugin/search.feature` has none;
- the `--scope` outlines of `features/plugin/usage-errors.feature:154-219` list other commands, not `search`.

The other five search usage literals are each also asserted for `search` in `search.test.ts`. So these two are the WR-01 case again. These changes would leave every test green and the catalog false:

- New wording in `parseArgs` (`args.ts:51`, `:53`). The tests of the other commands would fail and be updated, but not the search blocks.
- `search` stops using `withParsedArgs(parseArgs, …)` (`search.ts:85`), for example by reading `--scope` in `scanSearchTokens`. Then the message, or the order "`--scope` first" stated at `:776` and `:5791`, changes.
- The check order changes, so `review --bogus --scope team` reports the unknown flag first. Today it reports the `--scope` error (scratch run above).

**Fix:** Add these rows to the refusal table in `test/edge/handlers/plugin/search.test.ts`:

```ts
{ args: "review --scope", refusal: '--scope requires a value: "user" or "project".' },
{ args: "review --scope team", refusal: 'Invalid --scope value: "team". Must be "user" or "project".' },
{ args: "review --bogus --scope team", refusal: 'Invalid --scope value: "team". Must be "user" or "project".' },
```

Add `search review --scope bad` and `search review --scope` rows to the two `--scope` outlines of `features/plugin/usage-errors.feature`. To also bind the catalog text to `parseArgs`, the fixture can take the message from `parseArgs` itself:

```ts
function parseArgsRefusal(args: string): string {
  try { parseArgs(args); } catch (error) { return (error as Error).message; }
  throw new Error(`parseArgs accepted ${args}`);
}
```

### Info

#### IN-06: The comment over the cut fixtures says a new default "fails them against the catalog prose"

**File:** `test/architecture/catalog-uat/fixtures/plugin-search.ts:73-74`
**Issue:** The contract test compares each rendered block with the fenced block in the catalog. It never reads the prose. A new `DEFAULT_SEARCH_LIMIT` changes the row count and the `not shown` count, so the block comparison fails. The prose under the block, "the default limit of 20 shows the best 20" and "`37 not shown`" (`docs/output-catalog.md:716`), is not checked. It gets fixed only because the editor must open that section to fix the block.
**Fix:** "The cut blocks show the default limit's rows, so a change of the default changes their rows and tally and fails them against the catalog; update the note under each block too."

#### IN-07: The token table names `search` on three of the ten statuses that a search row can have

**File:** `docs/output-catalog.md:189-190`, `:196-197`, `:199`, `:208`
**Issue:** A search row is any `list` row except `failed` (`orchestrators/plugin/search.ts:54`). Its statuses are `installed`, `available`, `partially-available`, `unavailable`, `upgradable`, `partially-installed`, `partially-upgradable`, `disabled`, and `remote` (`list.messaging.ts:58-70`). WR-02 added `search` to `(available)`, `(remote)`, and `(upgradable)`. The "Where it appears" cell of `(installed)`, `(partially-installed)`, `(partially-available)`, `(unavailable)`, `(partially-upgradable)`, and `(disabled)` still lists only the `list`/`info` and cascade surfaces. Also, `(remote)` mentions a `search` row only in its bracket clause, and not in its list of surfaces (`:195`). None of these cells says "only", so none contradicts the search section. But a reader who looks up a token learns about `search` only for three of them.
**Fix:** Add "and `search` (see [Search row shape](#search-row-shape))" to each of those cells, or add one sentence above the table: "A `search` row can carry every plugin-row token of `list` except `(failed)`, always with the scope bracket."

### What I did not check in pass 2

- I did not run `npm run check`, ESLint, `tsc`, `fallow`, Prettier, mdformat, markdownlint, or the cucumber suite, as the dispatch asked. So I did not confirm that `fallow` takes the `help.ts` marker without a stale or unused report. I did not confirm that the D-07-06 gate-target scan accepts the new import in the fixture either. The fix report says `npm run fallow` and the commit hook passed.
- I did not mutate `help.ts`, `args.ts`, or `DEFAULT_SEARCH_LIMIT` to watch a test fail, because a check was running in this worktree. The drift claims in WR-08 and IN-06 come from reading the tests and fixtures.
- I did not count the catalog bytes by hand. The passing contract test is the evidence for 68,324.
- I read the files of this phase that the dispatch named only for the wordings that the pass-1 findings corrected. I did not review them again in full. The handler header comment of `edge/handlers/plugin/search.ts:6-9` leaves out the `--scope` step, but that file is outside this diff.

_Reviewed (pass 2): 2026-12-15T03:16:33Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

## Pass 3

**Reviewed:** 2026-12-15T03:58:26Z
**Depth:** deep
**Scope:** `git diff 09df345b..8db8562f -- . ':(exclude).planning/phases'` (commits a1ec59de, 77384107, 48e0b53f, 574fa9d7, ca175f01). The diff changes `.planning/codebase/CONCERNS.md`, `.planning/codebase/TESTING.md`, `docs/output-catalog.md`, `features/plugin/search.feature`, `test/architecture/catalog-uat/fixtures/plugin-search.ts`, and `test/live-uat/README.md`.
**Status:** issues_found

### Summary

Six of the seven items are fixed, and the fixes are true to the code. WR-08 is fixed only in part: the fix binds the two `--scope` literals, but the "`--scope` first" order that the catalog states in two places is still unpinned, which the fix report records as open. The F-04-01 fix gives an incomplete list of the commands that reach the linked index file (WR-09). The TESTING.md fix made one small statement false for `engine-scratch.mjs` (IN-08).

What I ran, under `scripts/isolated-pi-home.mjs` with `PI_CODING_AGENT_DIR` in `/tmp/claude-1000/s/148827282301/scratchpad/review-4c/agent`:

- `catalog-contract.test.ts`, `catalog-wire.test.ts`, and `catalog-parser.test.ts`: 80 of 80 pass. The byte pin (68,324) counts only the fenced blocks (`catalog-contract.test.ts:304`), and this pass changed prose only, so the pin did not need to move.
- `grep -cxF` and `grep -cF` of the two `--scope` messages and the `search` usage line in `docs/output-catalog.md` and `features/plugin/search.feature`: each message is one whole line of the catalog and one cell of the outline. The usage line is equal once the Gherkin escape `\|` is read as `|`.

### Pass-2 findings

| ID    | Verdict | Evidence |
| ----- | ------- | -------- |
| WR-06 | Fixed   | I checked each clause of `docs/output-catalog.md:5793` against the handlers. **`rejectUnknownFlag` (`edge/handlers/plugin/shared.ts:227-238`):** `help` (`help.ts:34`), `import` (`import.ts:47`), `bootstrap` (`bootstrap.ts:54`), and `search` (`search.ts:87`) call it directly. `browse` (`browse.ts:154`) and `reload` (`reload.ts:45`) call it through `rejectArguments` (`shared.ts:255`). `pending` (`pending.ts:32`) and `apply` (`apply.ts:32`) call it through `withScopeOnlyArgs` (`shared.ts:349`). No other file calls it. **Other flag checks:** `list` (`list.ts:52`), `info` (`info.ts:46`), and `fetch` (`fetch.ts:63`) scan their own tokens. `install` and `update` use `parsePositionalsWithFlags` (`shared.ts:146`). `uninstall`, `enable`, `disable`, `reinstall`, `prune`, `reset`, `autoapply`, and `marketplace add`/`remove` use `extractLocalFlag` (`edge/handlers/shared.ts:102`). The other `marketplace` verbs use `parseCommandArgs` (`args-schema.ts:96`). `marketplace help` is checked in `router.ts:433-441`. **`Too many arguments.`:** `list` (`:60`), `help` (`:39`), `pending` and `apply` (`shared.ts:354`), `install` (`:69`), `update` (`:48`), `fetch` (`:71`), `info` (`:54`), `reinstall` (`:47`), `prune` (`:41`), `reset` (`:62`), `autoapply` (`:42`), and `uninstall`/`enable`/`disable` and every `marketplace` verb through `parseCommandArgs` (`args-schema.ts:101`). The exceptions are as the paragraph says: `search` has no positional limit, and `import` (`:53`), `bootstrap` (`:59`), `browse` (`:154`), `reload` (`:45`), and `marketplace help` (`router.ts:438`) word their own message. **`--scope`:** the two messages exist only in `edge/args.ts:51,53`, and `parseArgs` throws them. Each caller prints the thrown message as a usage error: `withParsedArgs` (`shared.ts:325-327`), `parseMapModelArgs` (`:187-191`), `parseArgsOrNotify` (`args-schema.ts:28-36`), and the `try` blocks of `bootstrap`, `import`, `fetch`, and `reinstall`. `search` wraps its whole body in `withParsedArgs(parseArgs, …)` (`search.ts:85`), so a `--scope` error comes first. "All seven": the search section has seven usage-error states. Commands checked: `help`, `import`, `bootstrap`, `browse`, `reload`, `pending`, `apply`, `search`, `list`, `info`, `fetch`, `install`, `update`, `uninstall`, `enable`, `disable`, `reinstall`, `prune`, `reset`, `autoapply`, `marketplace add`, `remove`, `info`, `list`, `update`, `autoupdate`, `noautoupdate`, and `help`. The two `--scope` notes of the search section (`:838`, `:850`) now say "throws", which is true. |
| WR-07 | Fixed, with a new small defect | `TESTING.md:214` agrees with the driver headers. Only `manifest-absence-canary.mjs` starts Pi: its Flow C spawns `pi.cliPath` (`:633`, `:713`). `workflow-agent-failure-canary.mjs` drives the engine only (header `:13-17`). `workflow-storage-canary.mjs` installs through the extension and reads back through the engine (header `:8-14`). `search-timing.mjs` loads the extension, and line 215 covers its children. `engine-scratch.mjs` holds the shared preconditions (header `:3-7`). The new wording makes one clause false for `engine-scratch.mjs`. See IN-08. |
| WR-08 | Partly fixed | `features/plugin/search.feature:77-78` adds `search review --scope` and `search review --scope team`. The step `the result has these fields:` compares every stated field with `deepStrictEqual` (`features/step_definitions/command.steps.ts:255-261`), so the outline asserts the whole message and the whole usage line. Both equal the catalog blocks `search-scope-no-value` and `search-scope-invalid` byte for byte (grep above). The first two drift cases of WR-08 now fail a scenario. The third does not: no test runs a line that holds a bad flag and a bad `--scope` together. See WR-08 (carried) below. |
| IN-06 | Fixed   | `fixtures/plugin-search.ts:73-75`. The contract test compares only the fenced blocks. A grep of `test`, `features`, and `scripts` for the note text ("default limit of", "best 20") finds nothing that reads the notes. |
| IN-07 | Fixed   | `docs/output-catalog.md:187`. The nine tokens are the members of `ListMsg` (`list.messaging.ts:43-53`) without `failed`, which is what `SearchRow` keeps (`orchestrators/plugin/search.ts:54`). `failed` is a real `list` plugin row (`list-flow.ts:1034-1052`), so "except `(failed)`" is needed. "Always carries the scope bracket" holds, because `composeSearchMatchLines` always writes `[${mp.scope}]`. The rows that say "no scope bracket" or "only" are `(available)`, `(remote)`, and `(upgradable)`. `git diff 85122890..8db8562f -- docs/output-catalog.md` shows no change to them, so they are back to their text from before the phase. That text is true for `list`. |

**Security items of 04-SECURITY.md:**

- **F-04-02: fixed.** `test/live-uat/README.md:303-307` agrees with `checkSandbox` (`search-timing.mjs:131-165`). `isDirectory` (`:126-128`) uses `lstatSync` on `AGENT`, so a linked `agent` is refused. The path check is the text comparison `path.resolve(raw) !== AGENT` (`:141-143`), and no ancestor is tested. `rm -rf tmp/pi-uat/search-timing` follows a link in a parent component (`tmp`, `tmp/pi-uat`) and removes only the link itself when the last component is a link, as the sentence says.
- **F-04-01: fixed in part.** These statements are true: `open` and `refresh` take the path through `targetOf` (`search-index-io.ts:121-131`), `drop` calls `searchIndexFile` and then `rm` (`:290-297`), and `searchIndexFile` starts its walk at `cacheDir` (`locations.ts:441-446`). So the fix approach covers all three. The direct call sites are as cited: `add.ts:1406`, `update.ts:1031` (after the changed-catalog check), `update-flow.ts:385` (only when `kind === "replaced"`), `remove.ts:1226`, and `reset.ts:216`. The `reset` sentence is right: `dropCompletionCaches` runs only after `sweepScope` returns `swept` (`reset.ts:264-266`). That result needs every step to succeed (`sweep.ts:193-209`), `clearExtensionRoot` among them, and that step removes the `cache` child as a link and does not follow it (`sweep-removals.ts:164-178`). The branch with no extension root drops over an empty view. The sweep keeps the root directory itself with its lock, neutral directory, and data (`sweep-removals.ts:83-88`), so "removed the extension root" means its contents. ARCHITECTURE.md uses the same wording, so I do not report it. But the list of commands that reach the file leaves out several. See WR-09.

### Warnings

#### WR-08 (carried): the "`--scope` first" order is stated twice in the catalog, and no test pins it

**File:** `docs/output-catalog.md:778` and `:5793`; `features/plugin/search.feature:69-78`
**Issue:** The catalog says "First the shared parser `parseArgs` checks `--scope`" (`:778`) and "`search` runs `parseArgs` through `withParsedArgs` before its other checks, so a `--scope` error comes first" (`:5793`). This is true today: `search.ts:85-88` runs `parseArgs` before `rejectUnknownFlag`, and the pass-2 scratch run of `review --bogus --scope team` printed the `--scope` error. But the outline has no row that holds a bad flag together with a bad `--scope`, and neither does the refusal table of `test/edge/handlers/plugin/search.test.ts`. Suppose the handler moves the `--scope` read into `scanSearchTokens` after the unknown-flag check. Then both outline rows still pass, and both catalog statements become false. The fix report lists this as open ("The order '`--scope` first' … stays unpinned").
**Fix:** Add one row to the outline in `features/plugin/search.feature`:

```gherkin
      | search review --bad --scope team | Invalid --scope value: "team". Must be "user" or "project".      |
```

You can also add the same case to the refusal table of `test/edge/handlers/plugin/search.test.ts`.

#### WR-09: the CONCERNS.md T-01-02 entry names only some of the commands that write or delete the index file through the link

**File:** `.planning/codebase/CONCERNS.md:64`
**Issue:** The fix of F-04-01 lists the ways through the link: `refresh` "after `marketplace add`, after a `marketplace update` that changed the catalog, and after the marketplace sync of plugin update", and `drop` "in `marketplace remove`". It then says "The callers are `orchestrators/marketplace/{add,update,remove}.ts` and `orchestrators/plugin/update-flow.ts`". F-04-01 was raised because a reader who decides on T-01-02 from CONCERNS.md alone sees only part of the reach. The list is still incomplete, because the refresh and the drop sit in shared code that other commands run:

- **Writes.** `refresh` runs in `settleAddedMarketplace` (`add.ts:1376-1406`). Every add calls it: "both standalone and reconcile-driven adds settle" (`add.ts:1815-1818`). So `apply` (`reconcile/apply.ts:365`), `import` (`import/execute.ts:1451`), `bootstrap` (`plugin/bootstrap.ts:138`), and an `install` that adds a marketplace that only the user scope records (`plugin/install-outcome.ts:575-577`, through `install-flow-ledger.ts:1179` and `install-flow-dependency-ledger.ts:388`, `:681`) all write through the link. So does reset's rebuild, but it runs after the sweep removed the link. A load with `autoapply` on runs `apply` in a trusted project (`index.ts:222-225`). The background autoupdate pass calls `updateMarketplace` (`marketplace/background-pass.ts:209`) and so reaches `update.ts:1031`.
- **Deletes.** `apply`'s marketplace removal calls `removeMarketplace` (`reconcile/apply.ts:245`), and that call reaches `runPostRemoveCleanup` and `drop` (`remove.ts:1368`, `:1226`). In the T-01-02 setting, a cloned repository ships the `cache` link, a `state.json` that records marketplace `X`, and a `claude-plugins.json` that leaves `X` out. Then `/claude:plugin apply` deletes `<link target>/search/X.json`, and the load's own pending block asks the user to run that command.
- **"The callers are …"** leaves out `orchestrators/reset/reset.ts:216`, a direct caller of `drop` that the sentence before it names.

Each sentence of the entry is true on its own. The defect is that the list reads as complete, and it is the same kind of gap that F-04-01 reported.
**Fix:** Name the shared steps, not single commands:

> The index store's `refresh` writes the same file through the link whenever a marketplace is added or its catalog changes. A marketplace is added by `marketplace add` and by the adds of `apply` (and of a trusted load with `autoapply` on), `import`, `bootstrap`, and `install` (for a marketplace that only the user scope records). The catalog changes in a `marketplace update` that changed it (the background autoupdate pass included) and in the marketplace sync of plugin update when the sync replaced the checkout. Its `drop` deletes the file through the link in `marketplace remove` and in `apply`'s marketplace removal. `reset` also runs `drop` … The direct callers are `orchestrators/marketplace/{add,update,remove}.ts`, `orchestrators/plugin/update-flow.ts`, and `orchestrators/reset/reset.ts`.

### Info

#### IN-08: TESTING.md says `engine-scratch.mjs` is run with `node` and is in no import graph

**File:** `.planning/codebase/TESTING.md:214`
**Issue:** The fix added `engine-scratch.mjs` to the subject of the bullet `test/live-uat/*.mjs`. The bullet still ends "run manually via `node test/live-uat/<file>.mjs`, never picked up by any `npm test*` script or import graph". `engine-scratch.mjs` has only exports and no top-level code (`:21`, `:27`), so running it with `node` does nothing. Two drivers import it: `workflow-agent-failure-canary.mjs:55` and `workflow-storage-canary.mjs:48`.
**Fix:** "… plus `engine-scratch.mjs`, a module that the two workflow canaries import for the preconditions they share. … Run each driver manually via `node test/live-uat/<file>.mjs`. No `npm test*` script runs them, and no extension or test module imports them."

### What I did not check in pass 3

- I did not run `npm run check`, ESLint, `tsc`, `fallow`, Prettier, mdformat, markdownlint, or the cucumber suite, as the dispatch asked. I did not run the two new outline rows. The fix report says `search.feature` passed 44 of 44 under the adapter profile and that its red run failed both rows. I confirmed only that the step compares whole fields and that the literals equal the catalog.
- I did not run `search-timing.mjs` or plant a link to test F-04-02. The README sentence is checked against the code only. I did not check whether the extension, once loaded, writes outside `HOME` and `PI_CODING_AGENT_DIR`, for example to `os.tmpdir()`. That makes the older sentence "writes only under `<repo>/tmp/pi-uat/search-timing/`" unchecked.
- For WR-09, I traced the call sites by reading the code. I did not run a probe through a linked `cache` for `apply`, `import`, `bootstrap`, `install`, or the background pass. I did not check whether `apply` adds or removes a marketplace in the project scope when that scope is not trusted. Only the load's autoapply checks trust (`index.ts:222-225`).
- I did not check `.planning/` records outside the diff, such as the T-01-02 text of 01-SECURITY.md through 03-SECURITY.md.

_Reviewed (pass 3): 2026-12-15T03:58:26Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_

## After pass 3

Pass 3 was the last review pass. The orchestrator fixed its three open items without a further review: WR-08 in `c2b2ff85` (one more outline row, with a red run), and WR-09 and IN-08 in `9a3ceaba`. `04-REVIEW-FIX.md` ("Pass 3 fixes") holds the detail. The frontmatter counts are the state at the end of pass 3, before these fixes.
