---
phase: 02-search-command
fixed_at: 2026-12-14T17:33:45Z
review_path: .planning/phases/02-search-command/02-REVIEW.md
iteration: 3
findings_in_scope: 16
fixed: 13
skipped: 3
status: partial
---

# Phase 2: Code Review Fix Report

**Fixed at:** 2026-12-14T15:18:32Z
**Source review:** `.planning/phases/02-search-command/02-REVIEW.md`
**Iteration:** 1

**Summary:**

- Findings in scope: 8 (5 warnings, 3 info)
- Fixed: 5 (WR-01, WR-02, WR-04, WR-05, IN-01)
- Skipped: 3 (WR-03, IN-02, IN-03), each by operator decision
- Verification ran in the main checkout of the `features/plugin-search` worktree (no isolated review-fix worktree).

## Fixed Issues

### WR-01: A search shows an `(available)` row for a plugin installed in the project scope when the clone's catalog does not load

**Disposition:** fixed: requires human verification (logic change in the shared row source)
**Commit:** `775d65c7` fix(search): keep a project-installed plugin out of available rows
**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts`, `test/orchestrators/plugin/list-flow.test.ts`, `features/plugin/search.feature`

**Applied fix:** The caller now computes the selection (`selectionOf`) and passes it to `enumerateMarketplacePlugins` as a `selected` predicate. `buildMarketplaceMessage` and `computeOrphanFold` each call it once, at the point where the enumeration called it before. `computeOrphanFold` adds every installed name of the project clone that the selection did not pick to `foldedNames`, so the user block's `excludeFromAvailable` no longer depends on the project-side selection. With no `select` (`list`, `browse`, the LLM list tool), the selection picks every name, the added set is empty, and the output stays byte-identical. Every existing `list-flow.test.ts` case passes unchanged.

**Tests:**

- `test/orchestrators/plugin/list-flow.test.ts`: "SRCH-04: a plugin installed in the project clone is not offered as available in the user block when only the user call selects it" (`seedFoldOfferingAlphaAndBeta(..., "unreadable")`, selection project `[]`, user `["alpha"]`, expects `[{ name: "mp1", scope: "user", plugins: [] }]`). It failed before the fix with an `available` alpha row and passes after.
- `features/plugin/search.feature`: "A plugin the project installed from a user marketplace shows once, with the project scope (SROW-02, D-13-17)". The search shows `alpha@official [project] installed` and `beta@official [user] available`, and no `(available)` twin. This scenario guards the fold key alignment of the common shape. It passes both before and after the fix, because both records read the same catalog there.

**Accepted consequence:** when the project clone's catalog does not load, a plugin installed there matches by name only, so a term that only its description holds finds nothing for it.

### WR-02: Duplicate plugin names in one catalog make search show the non-matching row and hide the matching one

**Disposition:** fixed
**Commit:** `cd012a82` fix(search): rank each shown row by its own description
**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`, `test/orchestrators/plugin/search.test.ts`

**Applied fix:** The selection (`selectMatches`) still picks the names of the entries that match, so rows are composed only for matches (SPD-01). The search then checks and ranks each composed row with `rankMatch(terms, row.name, row.description)` (`rankedRows`), shows every row that matches, and counts each one. The hits map and `hitKey` are gone. Every row kind carries its catalog entry's description: installed rows through `lookupDeclaredPlugin`, candidate rows (available, remote, partially-available, unavailable, and the probe-failure row) through `candidateRowFields`. A `{not in manifest}` row, or a row of a catalog that did not load, has no description and matches by name only, as before. ESLint and fallow pass (cognitive complexity under 15).

**Tests:**

- "SRCH-02: of two catalog entries with one name, shows only the entry whose own description matches". It failed before the fix (showed v2.0.0 "Ships builds") and passes after.
- "RANK-03: shows and counts every matching catalog entry of one name, each ranked by its own description". It failed before the fix (one row, tally 1) and passes after: the whole-word "Code review" entry comes before the "A reviewer" entry, and the tally is 2.

**Changed existing cases:** Three cases in `search.test.ts` used fake rows without the catalog description that `list`'s row source always gives a row ("SRCH-04: checks every loaded entry when the index does not open", "RANK-01: interleaves the hits of every marketplace and scope in rank order", "SRCH-05: matches a declared installed plugin through its catalog entry once"). Their rows now carry the description, and their expected text gains the description line. A reviewer may want to check this. The last case keeps its unrealistic `{not in manifest}` reason beside a declared entry. That reason was there before this change.

### WR-04: The whole-word rule counts combining marks as word boundaries

**Disposition:** fixed
**Commit:** `7140616d` fix(search): count combining marks as part of a word
**Files modified:** `extensions/pi-claude-marketplace/domain/search-match.ts`, `test/domain/search-match.test.ts`, `.planning/phases/02-search-command/02-CONTEXT.md`

**Applied fix:** `ENDS_WITH_WORD_CHARACTER` and `STARTS_WITH_WORD_CHARACTER` are now `(?:\p{L}|\p{N}|\p{M})`, in the alternation form (the comment keeps the V8 note). The one whole-word sentence in 02-CONTEXT.md "The match" now says letters, numbers, and combining marks. The match itself and the index are unchanged, because only the whole-word class changed.

**Tests:** "RANK-03: a Devanagari prefix before a virama is only a substring", "RANK-03: re before a combining acute accent is only a substring", "RANK-03: view after a combining acute accent is only a substring". All three failed before the fix and pass after. "RANK-03: view after a precomposed e with acute is only a substring" passes before and after. Every string is built with `String.fromCodePoint`.

### WR-05: The handler test's NFR-5 network trap cannot fail

**Disposition:** fixed (trap removed)
**Commit:** `52b898aa` test(search): drop the network trap that could not fail
**Files modified:** `test/edge/handlers/plugin/search.test.ts`

**Applied fix:** The `https.request` trap, its `transportCalls` assertions, and the NFR-5 claim in the header are removed. A `fetch` double would have the same flaw here: the seeded marketplaces are path sources, so no plausible regression of `search` would call `fetch` for them. The header now names the no-network proof: the scenario "A git-source plugin with no clone shows as remote, and the git host receives no request", and BLOCK F in `eslint.config.js`. The two delegating cases are now titled `SRCH-04: searches ... and shows its matches`.

**Tests:** The handler test passes, and the direct coverage of `edge/handlers/plugin/search.ts` stays at 100%.

### IN-01: The doc gives the wrong meaning for a search row's `scope` on installed rows

**Disposition:** fixed
**Commit:** `eb92436a` docs: give the meaning of a search row's scope for installed plugins
**Files modified:** `docs/json-output.md`

**Applied fix:** The `scope` row of the Search row table now reads: "For an installed plugin, the scope it is installed in. For any other plugin, the scope of the marketplace record that lists it." This was checked against `searchBlocks` (the block scope is `pluginScopeOrFallback(row, block.scope)`) and `wireSearchRows` (which copies the block scope). `SEARCH_ROW` in `notification-wire.ts` uses the shared `SCOPE` with no description string, so the schema did not change and was not regenerated.

**Tests:** `test/architecture/json-output-docs.test.ts` and `test/architecture/wire-schema.test.ts` pass.

## Skipped Issues

### WR-03: An apostrophe in a search term silently changes the terms

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts:21`
**Reason:** Operator decision: accepted and tracked. The apostrophe handling belongs to the shared tokenizer.
**Original issue:** `tokenizeArgs` treats every `'` as a quote toggle, so `search don't` searches `dont`.

### IN-02: Context-dependent `toLowerCase` makes some all-caps terms miss text they appear in

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:68-73`
**Reason:** Operator decision: this follows the locked rule (`toLowerCase()`, no normalization, D-PS-02).
**Original issue:** Greek capital sigma folds differently at the end of a word, so `ΟΔΟΣ` misses `ΟΔΟΣΑ`.

### IN-03: A `plugin-search` sent through plain `notify()` resolves under the central row policy

**File:** `extensions/pi-claude-marketplace/shared/notification-present.ts:141-142`
**Reason:** Operator decision: accepted. No caller reaches that branch. The only producer goes through `notifySearchWithContext`.
**Original issue:** The exhaustive switch arm uses `CENTRAL_ROW_POLICY`, not `list`'s row policies.

## Follow-up

- `.planning/DUBIOUS-CHOICES.md` P2-DC-14 still says a whole word is bounded by characters that are "not letters or digits". This run left it as it was, because the instruction limited the edit to the 02-CONTEXT.md sentence.

## Pass 2

**Fixed at:** 2026-12-14T16:05:38Z
**Source review:** `.planning/phases/02-search-command/02-REVIEW.md`, section "Pass 2"
**Iteration:** 2

**Summary:**

- Findings in scope: 4 (2 warnings, 2 info)
- Fixed: 4 (IN-05, IN-04, WR-06, WR-07), in that order, one commit each
- Skipped: 0
- The frontmatter counts are for both passes together: 12 in scope, 9 fixed, 3 skipped (WR-03, IN-02, IN-03 from pass 1).
- Verification ran in the main checkout of the `features/plugin-search` worktree (no isolated review-fix worktree). Every revert used to prove that a test fails was a temporary edit of the tracked file, undone with `git checkout --` before anything was staged.

### IN-05: A variation selector or a mark on a non-letter counts as part of a word

**Disposition:** fixed: requires human verification (the whole-word rule changed)
**Commit:** `39fa5dd9` fix(search): join a combining mark only to a letter or number
**Files modified:** `extensions/pi-claude-marketplace/domain/search-match.ts`, `test/domain/search-match.test.ts`, `.planning/phases/02-search-command/02-CONTEXT.md`

**Applied fix:** `ENDS_WITH_WORD_CHARACTER` is now `/(?:\p{L}|\p{N})\p{M}*$/u`: the text before an occurrence ends in a word only when it ends in a letter or a number, with or without marks after it. `STARTS_WITH_WORD_CHARACTER` is unchanged, because a mark right after an occurrence sits on its last character. The comment says both rules. The one whole-word sentence of "The match" in 02-CONTEXT.md now says the same. Nothing else in 02-CONTEXT.md changed.

**Tests:** New cases, every string built with `String.fromCodePoint`: "RANK-03: review after an emoji with a variation selector is a whole word" (U+26A1 U+FE0F), "... after a combining mark after a space is a whole word", "... after a combining mark at the start of the text is a whole word", and "RANK-03: review after a letter with an astral combining mark is only a substring" (U+1D167). The NFD, virama, astral, and edge cases keep their results (54 of 54 pass).

**Fails without the fix:** with the pass-1 pattern `/(?:\p{L}|\p{N}|\p{M})$/u` put back, the three whole-word cases fail (51 pass, 3 fail).

### IN-04: Rows with equal keys keep the input order, against the comment and CONTEXT

**Disposition:** fixed (wording only)
**Commit:** `d946dac2` docs(search): say that rows with every key equal keep catalog order
**Files modified:** `extensions/pi-claude-marketplace/domain/search-match.ts` (comment on `compareSearchHits`), `.planning/phases/02-search-command/02-CONTEXT.md` ("The rank")

**Applied fix:** The comment and the CONTEXT sentence no longer say that the order is total. Two rows with the same rank, name, marketplace, and scope come from two catalog entries with one name. They compare equal, and the stable sort keeps the catalog order, as in `list`: `orderPluginListBlocks` sorts by name and scope only, with a stable sort. No code changed.

**Tests:** None needed. The direct coverage of `search-match.ts` stays at 100%.

### WR-06: No test guards the selection's own match check

**Disposition:** fixed
**Commit:** `288364a6` test(search): assert the names the selection lets through
**Files modified:** `test/orchestrators/plugin/search.test.ts` (no production change)

**Applied fix:** `createRowSource` now records the set that each `select` call returns (`picks`). The case is now titled "SRCH-04 / SPD-01: re-checks each index candidate against the loaded catalog entry and selects only the matches". It asserts `picks` is `[new Set(["code-review"])]`, so a selection that lets `deploy` through, and so resolves it on disk, fails. The case "SRCH-05: matches a declared installed plugin by its catalog entry's description" (the old title said "... through its catalog entry once") now builds the row that `composeRecordRow` builds for a declared plugin: no `reasons` key, no `{not in manifest}`. Its title now claims only what the assertions prove: the plugin matches through the catalog description, because "ships" is only in the description. A Set of names cannot show a name counted twice, so the title no longer says "once".

**Fails without the behavior:** I replaced the selection's filter in `search.ts` with `.filter(() => true)` as a temporary edit, then restored it with `git checkout --`. The re-check case then fails. The actual value is `Set(2) { 'code-review', 'deploy' }`, against the expected `Set(1) { 'code-review' }`. The other 15 cases pass, as the review found before this change.

### WR-07: The visible changes shipped with no scenario that fails without them

**Disposition:** fixed
**Commit:** `4cd44f8e` test(search): add scenarios for the row and rank changes of search
**Files modified:** `features/plugin/search.feature`

**Applied fix:** Four scenarios, all built from existing steps (no new step, no harness change):

1. "Of two catalog entries with one name, only the entry whose own description matches shows (SRCH-02)". The table step writes one plugin directory per row, so two `alpha` rows would race on one `plugins/alpha/plugin.json`. The scenario offers one `alpha`, then uses `publishes this manifest:` to list two entries that point at `./plugins/alpha`, with "Reviews code" and "Ships builds" (the pattern `list.feature` uses for a raw catalog). Both entries say version 1.0.0. An available row shows the version of the plugin's own `plugin.json`, so a second entry version would never show and would only mislead a reader. `search reviews` lists only the "Reviews code" row, and the tally counts 1.
2. "A combining mark after a term joins its word, so the term ranks below a whole word (RANK-03)": `accent-kit` "re + U+0301 + view helper" (NFD) and `plain-kit` "re tool". `search re` lists `plain-kit` first.
3. "A variation selector on an emoji before a term joins no word, so the term ranks as a whole word (RANK-03)": `zap-kit` "U+26A1 U+FE0F review tool" and `base-kit` "reviewer tool". `search review` lists `zap-kit` first. This scenario covers the IN-05 change of this pass. It was not in the brief, but the project's behavioral-test rule applies to that change too.
4. "A plugin the project installed is not offered as available when only the project's catalog of a shared marketplace folder is unreadable (SRCH-04, D-13-17)". This is the WR-01 state; see below.

The `texthooks` fixers left the feature file byte-for-byte unchanged: `cmp` after `pre-commit run`, and a code-point check of the committed file (two `r e U+0301 v i e w` cells, two `U+26A1 U+FE0F` cells, no precomposed `é`). The Devanagari fallback was not needed.

**Fails without the fix** (each a temporary revert, restored with `git checkout --` before staging; adapter profile, one scenario at a time):

- Scenario 1, with `search.ts` from `cd012a82^`: "the result lists these plugins" fails. The run shows "Ships builds" where "Reviews code" is expected.
- Scenario 2, with both patterns back to `(?:\p{L}|\p{N})`: the row order is `accent-kit`, `plain-kit`, against the expected `plain-kit`, `accent-kit`.
- Scenario 3, with `search-match.ts` from `39fa5dd9^`: the row order is `base-kit`, `zap-kit`, against the expected `zap-kit`, `base-kit`.
- Scenario 4, with `list-flow.ts` from `775d65c7^`: the fields step fails. The tally success count is 2, not 1. A probe that accepted 2 showed the extra row: `alpha@tools [user] (available) "Reviews code"`.

**WR-01 state through scenario steps:** reachable. The fold needs a project record and a user record with one `marketplaceRoot`, and the project record's catalog must fail while the user record's catalog loads. A file source's root is the folder two levels above the manifest file (`add.ts`). So the user scope adds the directory `{home}/marketplaces/tools`, and the project scope adds the file `{home}/marketplaces/tools/project/marketplace.json`. The two records share one root and read two manifests. The scenario installs `alpha` in the project scope, then writes `not json` into the project's file with the existing step `has the file ... at its root with this text:`. A git source does not reach this state: its project clone has its own root, so `list` shows no fold, only a failed project block beside the user block. A first try with a deleted project checkout showed this, and `list` and `search` agree there. The `list-flow.test.ts` case stays as the unit proof.

**Gates for this commit:** `npm run check:features` exits 0. `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: 22 scenarios, 22 passed. None of these scenarios is an MCP scenario, so the builtin profile does not run them.

### Gates at `4cd44f8e`

`npm run test:modules`, `npm run test:unpaired`, `npx tsc --noEmit`, and `npm run fallow` each exit 0. Each fix commit also passed its focused tests, the direct coverage of its changed source (100%), ESLint on its changed files, and the pre-commit hook with `npm run check:commit`. `npm run check` was not run; the orchestrator runs it.

### Follow-up

- `.planning/DUBIOUS-CHOICES.md` P2-DC-14 still says a whole word is bounded by characters that are "not letters or digits". After IN-05 the rule is: before an occurrence, not a letter or a number with any marks after it; after it, not a letter, a number, or a mark. This run left that file unchanged, as in pass 1.

## Pass 3

**Fixed at:** 2026-12-14T17:33:45Z
**Source review:** `.planning/phases/02-search-command/02-REVIEW.md`, section "Pass 3"
**Iteration:** 3

**Summary:**

- Findings in scope: 4 (2 warnings, 2 info)
- Fixed: 4 (WR-08 with IN-07 in one commit, then IN-06, then WR-09)
- Skipped: 0
- The frontmatter counts are for all three passes together: 16 in scope, 13 fixed, 3 skipped (WR-03, IN-02, IN-03 from pass 1).
- Verification ran in the main checkout of the `features/plugin-search` worktree (no isolated review-fix worktree). Each mutant was either a scratch copy outside the repository or a temporary edit of a tracked file, undone with `git checkout --` before anything was staged.

### WR-08: The whole-word scan grows with the square of the text (also IN-07)

**Disposition:** fixed: requires human verification (the scan changed; the rule did not)
**Commit:** `06be6977` fix(search): check a whole word at the occurrence, not over the text
**Files modified:** `extensions/pi-claude-marketplace/domain/search-match.ts`, `test/domain/search-match.test.ts`

**Applied fix:** I used an explicit walk, not the sticky lookbehind. A probe showed that V8 moves a sticky `/u` pattern back to the start of a surrogate pair when `lastIndex` falls between its halves. At that position, the lookbehind and a sticky after-test both answered `true` where the old patterns answered `false`. The walk gives the old answer there by construction.

- `endsInWord(text, at)` walks back over the run of marks right before the occurrence and then tests one code point with `/^(?:\p{L}|\p{N})$/u`. `codePointBefore` reads each code point from the two code units before a position with `/.$/su`. Those two units always hold the whole last code point of `text.slice(0, end)`, and a surrogate half whose partner lies at or after `end` stays alone, as it does in the slice.
- `startsWord(text, at)` tests `/^(?:\p{L}|\p{N}|\p{M})/u` on `text.slice(at, at + 2)`. The first code point of `text.slice(at)` depends only on those two code units, so the answer is the same as before and the cost is constant.
- `fieldMatch` now runs the after-check first. Without this order, a term made of marks in a long run of marks walks back over the whole run at every occurrence, which is quadratic again. With the order, only the last occurrence in a run walks back.
- The alternation form stays (`(?:\p{L}|\p{N})`), and so does the V8 note.
- The comment describes the rule and why each check reads only the code points next to the occurrence (cost). **IN-07 is folded in here:** the comment now says that a mark right after an occurrence makes it a substring, even after an emoji term (an emoji before U+FE0F). The rule did not change, so 02-CONTEXT.md did not change.

**Equivalence (scratch run, not committed):** the HEAD `search-match.ts` (old) and the new one gave the same `rankMatch` result on 300,000 random cases, with **0 differences**. Each text has 0 to 9 code points from: `a`, `b`, `Z`, `7`, `0`, space, `-`, U+0301, U+094D, the astral mark U+1D167, the astral letter U+10400, the emoji U+1F600 and U+26A1, U+FE0F, and the lone surrogates U+D801 and U+DC00. In 70% of cases the term is a slice of 1 to 3 code units of the text, which can split a surrogate pair. Otherwise it is 0 to 2 random items. Results: 136,349 whole-word, 89,941 substring, 73,710 no match. 71,573 terms start or end with a surrogate code unit. Script: `/tmp/claude-1000/s/148827282301/scratchpad/fix3/equiv.ts`.

**Timings** (one `rankMatch(["a"], "x", text)` call, Node 26.15.0, `/tmp/claude-1000/s/148827282301/scratchpad/fix3/time.ts`). "Chars" is the code-unit length of the text:

| Text | 10,000 chars old / new | 100,000 chars old / new | 200,000 chars old / new |
| ---- | ---------------------- | ----------------------- | ----------------------- |
| `ab` repeated | 77 ms / 1.7 ms | 7,561 ms / 3.7 ms | 32,232 ms / 7.3 ms |
| `a` + U+0301 repeated | 1,114 ms / 2.7 ms | 117,775 ms / 7.6 ms | 531,114 ms / 13.4 ms |
| `a` repeated | 150 ms / 3.8 ms | 15,481 ms / 7.7 ms | 62,279 ms / 15.8 ms |
| `b` U+0301 `a` space repeated | 541 ms / 3.8 ms | 57,164 ms / 11.0 ms | 228,258 ms / 24.5 ms |
| U+0301 repeated, term U+0301 | 1,668 ms / 3.8 ms | 180,383 ms / 27.8 ms | 694,559 ms / 62.6 ms |

At 400,000 chars the new code takes 15 to 116 ms, so its cost is linear.

**Tests:** All 54 existing cases pass with no changed expectation. There are four new cost rows, "RANK-03: a whole-word check costs the same at any position in 200,000 repeats of <unit>". Each row builds the description with `unit.repeat(200_000)` and asserts `{ searchRank, withinFiveSeconds }` as one value:

| Row | Unit, term | What it pins |
| --- | ---------- | ------------ |
| r1 | `a` + U+0301, `a` | the review's case |
| r2 | `a`, `a` | the review's case |
| r3 | `b` U+0301 `a` space, `a` | the walk back: only here does the after-check let every occurrence through |
| r4 | U+0301, U+0301 | the after-check runs first |

All four rows run in 19 to 93 ms (the focused run). I did not use `{ timeout }`. A `node:test` timeout cannot fail a synchronous test: a scratch test that busy-waited for 500 ms under `{ timeout: 100 }` passed. So each row measures its own time, and the 5-second bound leaves a wide margin for a slow CI runner.

**Fails without the fix** (scratch copies of the committed test file, each importing a mutant, one row per process):

| Mutant | r1 | r2 | r3 | r4 |
| ------ | -- | -- | -- | -- |
| A: the HEAD source (old slice patterns) | fails after 1,982 s | fails after 68 s | fails after 3,762 s | fails after 745 s |
| B: the new code with the before-check first | passes, 118 ms | passes, 89 ms | passes, 112 ms | fails after 3,419 s |
| C: the new code with the old slice pattern as the before-check | passes, 56 ms | passes, 50 ms | fails after 3,767 s | passes, 51 ms |

Each failure is the assertion `withinFiveSeconds: false`, and `searchRank` is correct. On the old code, a failing row takes minutes to report, because a synchronous call cannot be interrupted.

**Gates for this commit:** focused tests 58 of 58 pass. `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/search-match.ts` exits 0 (100% lines, branches, and functions). `npx tsc --noEmit`, ESLint on both files, and `npm run fallow` each exit 0. The pre-commit hook passed.

### IN-06: The WR-06 assertion guards only the catalog-entry half of the selection

**Disposition:** fixed
**Commit:** `3f966dd8` test(search): assert what the selection picks for undeclared plugins
**Files modified:** `test/orchestrators/plugin/search.test.ts`

**Applied fix:** Two cases now return `picks` and assert it. They are the two cases for undeclared installed plugins, one for each source of `undeclaredInstalled`:

- "SRCH-05: a dropped plugin does not match a term outside its name" (the catalog loaded but does not declare the plugin) asserts `[new Set()]`.
- "SRCH-05: matches by name the installed plugins of a record whose catalog did not load" asserts `[new Set(["code-review"])]`.

I left the optional SRCH-04 assertion for catalog entries with no description out of scope.

**Fails without the behavior:** I made a temporary mutant of `search.ts` that lets through every entry with no description (`entry.description === undefined || rankMatch(...) !== undefined`). With it, 14 cases pass and 2 fail:

- The dropped-plugin case: actual `[ Set(1) { 'code-review' } ]`, expected `[ Set(0) {} ]`.
- The case where the catalog did not load: actual `[ Set(2) { 'code-review', 'deploy' } ]`, expected `[ Set(1) { 'code-review' } ]`.

### WR-09: The duplicate-name scenario passes an implementation that keeps the first row of a name

**Disposition:** fixed
**Commit:** `f8f28aa6` test(search): put the matching duplicate entry between two others
**Files modified:** `features/plugin/search.feature`, `test/orchestrators/plugin/search.test.ts`

**Applied fix:**

- **The scenario:** the catalog lists three `alpha` entries in this order: "Ships builds", "Reviews code", "Ships tests". The tally and the row table are unchanged. The title now says "Of three catalog entries with one name, ...", because "two" was no longer true.
- **The unit case:** the same three descriptions, with the versions 1.0.0, 2.0.0, and 3.0.0, so the output shows which row was kept. The expected row is now `v2.0.0 "Reviews code"`. Its title says "of three catalog entries".

**Fails without the behavior:** I made two temporary mutants of `searchBlocks`. Each keeps one row of a name before the ranking: keep-first uses `findIndex`, and keep-last uses `findLastIndex`.

- **Unit case:** both mutants fail it. The actual output is `Plugin search: nothing matched.`, against the `v2.0.0` "Reviews code" row. The existing RANK-03 case for every matching entry fails as well.
- **Scenario** (adapter profile, by name): both mutants fail it at "Then the result has these fields". The result has no tally, because nothing matched.

**Gates for this commit:** `npm run check:features` exits 0. `npm run test:cucumber:profile -- --profile adapter features/plugin/search.feature`: 22 scenarios, 22 passed. Focused tests 16 of 16 pass. `npx tsc --noEmit`, ESLint, and `npm run fallow` each exit 0.

### Gates at `f8f28aa6`

`npm run test:modules` and `npm run test:unpaired` each exit 0. `npm run check` was not run; the orchestrator runs it.

### For a reviewer

- I used the explicit walk, not the review's sticky lookbehind, because the lookbehind gives a different answer when a term splits a surrogate pair (see WR-08).
- The cost rows measure their own time with a 5-second bound instead of `{ timeout }`. The existing case "returns a line of 100,000 parent segments unchanged" in `test/domain/skill-sibling-paths.test.ts` relies on `{ timeout: 2000 }` for a synchronous call, so it cannot fail on time. That case is outside this change.

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 3_
