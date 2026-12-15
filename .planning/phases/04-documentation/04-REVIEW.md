---
phase: 04-documentation
reviewed: 2026-12-15T02:50:55Z
depth: deep
files_reviewed: 20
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
  - test/architecture/catalog-uat/catalog-contract.test.ts
  - test/architecture/catalog-uat/catalog-parser.test.ts
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/catalog-uat/fixture-maps.ts
  - test/architecture/catalog-uat/fixture-types.ts
  - test/architecture/catalog-uat/fixtures/plugin-search.ts
  - test/live-uat/README.md
findings:
  critical: 0
  warning: 5
  info: 5
  total: 10
  necessity: 0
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
