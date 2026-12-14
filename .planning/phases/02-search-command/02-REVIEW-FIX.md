---
phase: 02-search-command
fixed_at: 2026-12-14T15:18:32Z
review_path: .planning/phases/02-search-command/02-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 5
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

---

_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
