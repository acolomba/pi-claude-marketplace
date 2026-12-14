---
phase: 02-search-command
reviewed: 2026-12-14T16:15:15Z
depth: standard
files_reviewed: 53
files_reviewed_list:
  - docs/json-output.md
  - extensions/pi-claude-marketplace/domain/search-match.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/search.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
  - extensions/pi-claude-marketplace/shared/compare-name-scope.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-present.ts
  - extensions/pi-claude-marketplace/shared/notification-resolve.ts
  - extensions/pi-claude-marketplace/shared/notification-summary.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - extensions/pi-claude-marketplace/shared/notification-wire.ts
  - extensions/pi-claude-marketplace/shared/notify-context.ts
  - features/lib/path-marketplace.ts
  - features/lib/result-rows.ts
  - features/plugin/help.feature
  - features/plugin/search.feature
  - features/plugin/state-generation-refusal.feature
  - features/step_definitions/marketplace/publishing.steps.ts
  - schema/claude-plugin.schema.json
  - test/architecture/flag-catalog-drift.test.ts
  - test/architecture/json-output-docs.test.ts
  - test/architecture/notify-closed-set-locks.test.ts
  - test/architecture/soft-dep-marker-policy.test.ts
  - test/architecture/wire-schema.test.ts
  - test/domain/search-match.test.ts
  - test/edge/completions/provider.test.ts
  - test/edge/flag-catalog.test.ts
  - test/edge/handlers/plugin/search.test.ts
  - test/edge/register.test.ts
  - test/edge/router.test.ts
  - test/edge/state-generation-gate.test.ts
  - test/orchestrators/plugin/list-flow.test.ts
  - test/orchestrators/plugin/operations.test.ts
  - test/orchestrators/plugin/search.messaging.test.ts
  - test/orchestrators/plugin/search.test.ts
  - test/shared/compare-name-scope.test.ts
  - test/shared/notification-dispatch.test.ts
  - test/shared/notification-grammar.test.ts
  - test/shared/notification-json.test.ts
  - test/shared/notification-present.test.ts
  - test/shared/notification-resolve.test.ts
  - test/shared/notification-summary.test.ts
  - test/shared/notification-types.test.ts
  - test/shared/notification-wire.test.ts
  - test/shared/notify-context.test.ts
findings:
  critical: 0
  warning: 3
  info: 4
  total: 7
  necessity: 0
status: issues_found
---

# Phase 2: Code Review Report

**Reviewed:** 2026-12-14T14:41:54Z
**Depth:** standard
**Files Reviewed:** 53
**Status:** issues_found

## Summary

Scope: `git diff 29b6b9d2 HEAD` minus `.planning/`, 53 files. The search orchestrator, the edge handler, the match and rank module, the `select` hook in `list-flow.ts`, the new `plugin-search` notification kind (types, present, summary, resolve, grammar, JSON, wire schema, docs), the route wiring, and the tests and scenarios were read in full or as diffs, with their callees where needed.

What holds, and how it was checked:

- **The index is a true superset of `rankMatch`.** A seeded fuzz of 3,000 catalogs and 30,000 queries ran against both `buildSearchIndex` and the `loadSearchIndex` round trip. The text drew on `İ`, `Σ/ς`, combining marks, NFD, astral and lone-surrogate code units, `\t`, `\n`, NBSP, `$`, ligatures, and Kelvin. It found no candidate miss. Phrases with spaces, punctuation-only terms, one-character terms, and words over 64 code points also hold.
- **The fold of a project install under a user marketplace gives the right row** when both records read the same catalog. A real-tree scratch run showed `● alpha@mp1 [project] v1.0.0 (installed)`, which matches `list`.
- **`list`, `browse`, and the LLM tool are unchanged** with no `select`. The predicate is `() => true`, and no other path changed.
- **The grammar split is byte-identical** for every earlier kind: `formatRowTokens` reproduces the old `formatPluginRow` token by token.
- **No pattern is built from a term, and no path comes from a term.** `search.ts` names no git surface. The index write goes through `locations.searchIndexFile`.

Main concerns:

- WR-01: the fold's exclusion set depends on the project-side selection. A clone whose catalog does not load lets search show an `(available)` row that `list` never shows. No search-level test covers the fold at all.
- WR-02: duplicate plugin names in one catalog make search show the non-matching row and hide the matching one.
- WR-03: an apostrophe in a free-text term silently rewrites the terms.
- WR-04: the whole-word rule treats combining marks as word boundaries.
- WR-05: the handler test's NFR-5 network trap cannot fail.

`.claude/gsd-core/references/necessity-review.md` was read. No finding met its evidence rule.

## Warnings

### WR-01: A search shows an `(available)` row for a plugin installed in the project scope when the clone's catalog does not load

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts:594-616` (with `:395-403`, `:782-802`), `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:86-91`

**Issue:** `computeOrphanFold` builds `foldedNames`, which becomes `excludeFromAvailable` for the user block, from the project-side rows. With a selection, those rows are only the selected ones (`Object.keys(installedRecords).filter(selected)`). So a project-installed plugin that the project-side selection did not pick is missing from `excludeFromAvailable`. If the user-side selection picks it, the user enumeration composes it as `(available)`. The code comment at `:398-399` covers this hazard only for the record's own scope, not across the fold.

The search reaches this state whenever the two selections disagree. That happens when the project clone's catalog does not load: the project side then matches by name only (`undeclaredInstalled`), while the user side matches the catalog description. `list-flow.test.ts` seeds exactly this shape (`seedFoldOfferingAlphaAndBeta(..., "unreadable")`), so the project treats it as reachable (BOUND-03).

**Failing scenario (reproduced on a real tree):**
- User record `mp1` with catalog entry `alpha`, description "Reviews code".
- Project clone record `mp1`: same `marketplaceRoot`, a `manifestPath` that does not load, `alpha` installed.

`/claude:plugin list` prints `● alpha [project] v1.0.0 (installed)` under `● mp1 [user]` and no available `alpha`. `/claude:plugin search reviews` prints:

```text
○ alpha@mp1 [user] v1.0.0 (available)
    Reviews code

Plugin search: 1 matched
```

That row is not one `list` shows (SROW-02), and it claims that an installed plugin is not installed.

Separately, no search-level test or scenario exercises the fold. `search.test.ts` uses a fake row source that never yields a folded row, and `search.feature` installs only into a project-scope marketplace. So the `pluginScopeOrFallback` key alignment in `searchBlocks` (`search.ts:137`) is unguarded for the D-MF-04 shape, which is the common one.

**Fix:** In `list-flow.ts`, make the exclusion independent of the selection. Exclude every installed name of the project clone record that is not folded, not only the folded rows:

```ts
// computeOrphanFold
const fold = foldOrphanListRows(projectSideRows);
const unselectedInstalled = Object.keys(projectMp.plugins).filter((n) => !fold.foldedNames.has(n));
return { folded: fold.folded, foldedNames: new Set([...fold.foldedNames, ...unselectedInstalled]) };
```

Limit the extra names to the ones the selection did not pick, so that `list` without `select` stays byte-identical. Then add two tests:
1. A `list-flow.test.ts` case: `seedFoldOfferingAlphaAndBeta(home, cwd, "unreadable")` with `selectionByScope({ project: [], user: ["alpha"] })`. It expects no `alpha` row.
2. A search-level case, unit or cucumber, for a project install under a user marketplace. It expects `● <p>@<mp> [project] ... (installed)`.

### WR-02: Duplicate plugin names in one catalog make search show the non-matching row and hide the matching one

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:107-113`, `:136-138`

**Issue:** The selection is by name, and both maps are keyed by `(scope, marketplace, name)`. `loadMarketplaceManifest` does not reject duplicate entry names, so `list` shows one row per entry. If any duplicate matches, the row source composes every entry with that name. `rows.set(...)` keeps the last one composed, whether or not that entry matched.

**Failing scenario (reproduced):** A catalog holds `alpha` 1.0.0 "Reviews code" and `alpha` 2.0.0 "Ships builds". `list` shows both rows. `search reviews` prints `○ alpha@mp1 [user] v2.0.0 (available)` with the description "Ships builds". That row holds no "reviews", which breaks SRCH-02. The matching 1.0.0 row is missing. The hit's rank was also computed from the other entry.

**Fix:** In `searchBlocks`, keep every composed row per key. Show the rows whose own `name`/`description` pass `rankMatch(terms, row.name, row.description)`, and count each one. Alternatively, rank per row instead of per name: the row carries the catalog description that `rankMatch` reads. Add a unit case with two same-name entries.

### WR-03: An apostrophe in a search term silently changes the terms

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts:21` (through `edge/args.ts:75-106`)

**Issue:** `search` is the first verb that takes free text, and it reuses `tokenizeArgs`. That tokenizer treats every `'` as a quote toggle and does not report a quote left open. Natural English input therefore changes meaning with no error.

**Failing scenario (verified with `parseArgs`):**
- `search don't` gives the terms `["dont"]`. The description "Don't repeat yourself" is not matched, and the user sees `Plugin search: nothing matched.`.
- `search it's broken` gives `["its broken"]`: one phrase instead of two AND terms, and the apostrophe is gone.
- `search can't find lint` gives `["cant find lint"]`.

A clean "nothing matched" for a query that should match is the failure SRCH-08 aims to rule out for catalogs.

**Fix:** In the search handler, refuse a quote left open with a usage error, for example `Unclosed quote in search terms.`. This needs a tokenizer variant, or a flag on `tokenizeArgs`'s result, that reports `inSingle || inDouble` at the end. The other handlers then keep their behavior. Add handler cases for `don't` and `it's broken`, and one scenario row in the usage-error outline.

### WR-04: The whole-word rule counts combining marks as word boundaries, so word prefixes rank as whole words

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:14-15`

**Issue:** A neighbor counts as a word character only if it is `\p{L}` or `\p{N}`. Combining marks (`\p{M}`) are inside a word in many scripts, but here they read as boundaries. So a prefix of a word gets the whole-word class, which inflates RANK-03.

**Failing scenario (verified):**
- `rankMatch(["रिव"], "रिव्यू", undefined)` gives `wholeWordMatches: 1`. The next character is the virama U+094D (Mn).
- `rankMatch(["ह"], "हिंदी", undefined)` gives a whole word. Almost every consonant prefix in Devanagari, Bengali, Thai, and similar scripts does the same.
- `rankMatch(["re"], "réview", undefined)` (NFD "réview") gives a whole word, but `rankMatch(["re"], "review", undefined)` gives a substring.

This breaks the rule's own example: `review` is not a whole word in `reviewer`. The code follows the literal text of P2-DC-14 ("neither a letter nor a digit"), so the decision text needs the same change.

**Fix:** Count marks as word characters, keeping the alternation that the V8 note requires:

```ts
const ENDS_WITH_WORD_CHARACTER = /(?:\p{L}|\p{M}|\p{N})$/u;
const STARTS_WITH_WORD_CHARACTER = /^(?:\p{L}|\p{M}|\p{N})/u;
```

Amend P2-DC-14 / RANK-03, and add the Devanagari and NFD cases to `test/domain/search-match.test.ts`.

### WR-05: The handler test's NFR-5 network trap cannot fail

**File:** `test/edge/handlers/plugin/search.test.ts:37-39`, `:127`, `:141`

**Issue:** The test replaces `https.request` with a trap and asserts `transportCalls() === 0` as the D-PS-03 / NFR-5 proof (header at `:8-10`). The fallow rule `architecture/no-network-modules` bans `node:https` and `https` in every extension file, so nothing the search can reach could ever call `https.request`. The assertion holds whatever the code does. The extension's real network surfaces are global `fetch` (`platform/hosted-manifest-fetch.ts`) and the git and ssh child processes (`platform/git-process.ts`), and the trap watches neither.

**Failing scenario:** Suppose a regression makes `search` download a hosted catalog through `fetch`, or start `git ls-remote`. All three delegating handler tests still pass, with `transportCalls() === 0`.

**Fix:** Trap what can really reach the network. Use `t.mock.method(globalThis, "fetch", ...)`, which throws. For the git surface, rely on the cucumber step `the git host receives no request`, which this phase already uses, together with BLOCK F. Otherwise drop the trap and its NFR-5 claim from the header, so that the test does not suggest a proof it does not give.

## Info

### IN-01: The doc gives the wrong meaning for a search row's `scope` on installed rows

**File:** `docs/json-output.md:696`
**Issue:** The doc calls `scope` the "Scope of the marketplace record that lists the plugin." For an installed plugin, the search row carries the plugin's install scope (CONTEXT: "the plugin's scope for an installed plugin"). In the fold case, that is `project` while `list` lists the plugin under the `user` record, so a JSON reader who follows the doc misreads it.
**Fix:** Write "Install scope for an installed plugin; otherwise the scope of the marketplace record that lists it." Phase 4 owns the doc text, but this line was added in this phase.

### IN-02: Context-dependent `toLowerCase` makes some all-caps terms miss text they appear in

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:68-73`
**Issue:** The term and the text are folded separately with `toLowerCase()`, and Greek capital sigma folds to `ς` at the end of a word and to `σ` elsewhere. So `rankMatch(["ΟΔΟΣ"], "ΟΔΟΣΑ", undefined)` is `undefined`: the term folds to `οδος` and the text to `οδοσα`. This follows the locked rule (`toLowerCase()`, no normalization). The index agrees with it (no superset break), so only the user's expectation fails.
**Fix:** Record it as a known limit in D-PS-02, or fold `ς` to `σ` in the term, the text, and the index words together. That changes the index word rule, so it needs a `schemaVersion` bump.

### IN-03: A `plugin-search` sent through plain `notify()` resolves under the central row policy, not `list`'s

**File:** `extensions/pi-claude-marketplace/shared/notification-present.ts:141-142`
**Issue:** The arm that the exhaustive switch requires resolves `plugin-search` rows with `CENTRAL_ROW_POLICY`. That policy drops content reasons on `available` and `remote` rows, which `LIST_CONTEXT` keeps (CONTEXT: "The search must use `list`'s policies"). Today the only producer goes through `notifySearchWithContext`, so nothing shows the difference. A future caller of `notify()` would print rows that differ from `list`'s, and the dispatch tests that call `notify()` with `plugin-search` do not catch it, because their rows carry no reasons.
**Fix:** Have the arm use `LIST_CONTEXT.rowPolicies`. The shared layer cannot import an orchestrator, so pass the search policy in, or move that policy table into `shared/`. Otherwise add a comment that `plugin-search` must go through `notifySearchWithContext`.

---

_Reviewed: 2026-12-14T14:41:54Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Pass 2

**Reviewed:** 2026-12-14T15:30:26Z
**Scope:** the fix commits `775d65c7` (WR-01), `cd012a82` (WR-02), `7140616d` (WR-04), `52b898aa` (WR-05), `eb92436a` (IN-01): `git diff d52c6b50 HEAD -- . ':(exclude).planning'`, 9 files. Read in full: `orchestrators/plugin/search.ts`, `domain/search-match.ts`, the changed parts of `list-flow.ts` (`selectionOf`, `enumerateMarketplacePlugins`, `computeOrphanFold`, `buildMarketplaceMessage`, `loadPluginListPayload`), and their row sources `list-installed-row.ts`, `list-candidate-row.ts`, and `list-orphan-fold.ts`. Also read: the changed tests, the new scenario, `02-REVIEW-FIX.md`, and `02-CONTEXT.md`.

**Checks run (no repository writes):** `npx tsc --noEmit` is clean. `npx eslint` without a cache is clean on the three source files and the three changed unit tests. Two scratch scripts from pass 1 ran again on real trees under a scratch HOME: `fold.mts` (unreadable and readable clone catalog) and `dup.mts`. The pass 1 superset fuzz ran again: 30,000 queries, 0 misses. A whole-word probe ran over ASCII, digits, astral letters and marks, text edges, and emoji. One mutant ran: a scratch copy of `search.ts` with the selection's match filter removed, under a scratch copy of `search.test.ts`.

### Pass 1 findings after the fixes

| Finding | Result | Evidence |
| ------- | ------ | -------- |
| WR-01 | closed | `fold.mts unreadable`: `list` shows `● alpha [project] v1.0.0 (installed)`, and `search reviews` now gives `Plugin search: nothing matched.` instead of the `(available)` row. `search alpha` gives `● alpha@mp1 [project] v1.0.0 (installed)`. With `readable`, search shows the folded row with its description, as `list` does. The exclusion cannot hide a row that `list` shows. `composeInstalledListRow` returns only the five statuses that `foldOrphanListRows` folds (`list-installed-row.ts:265-331`, `list-orphan-fold.ts:31-38`). Search passes no status filter. So with a selection, `foldedNames` is every installed name of the clone (the selected ones folded and the rest added at `list-flow.ts:628`). Without a selection, `list` folds the same set. A disabled, stale, or `{not in manifest}` record is folded in `list` too. Without a selection, `selectionOf` returns `() => true`, `unselected` is empty, and `select` runs once per enumerated record, at the same point as before: for an own block after the failed-header guard (`list-flow.ts:665`, `:687`), and for the clone before its enumeration (`:609-624`). The new `list-flow.test.ts` case fails without the fix: the project pick `[]` composes no row, `foldedNames` is empty, and the user pick composes `alpha` as available. |
| WR-02 | closed (one test regression: WR-06) | `dup.mts`: `search reviews` shows only `alpha v1.0.0 "Reviews code"`, and `search ships` shows only `v2.0.0 "Ships builds"`. Every row kind carries its catalog entry's description, read by `list`'s loader. Available, remote, partially-available, unavailable, and the probe-failure row use `candidateRowFields` (`list-candidate-row.ts:44-53`, `:104-113`, `:139-160`). Installed, upgradable, partially-installed, partially-upgradable, and disabled use `descriptionField` from the `lookupDeclaredPlugin` entry (`list-installed-row.ts:257-262`). No row takes a description from `plugin.json`. `{not in manifest}` rows and rows whose catalog did not load carry none, and the selection matches those by name only (`search.ts:82-87`), so SRCH-05 is intact. A folded row and its selection read the clone's own catalog. The order is unchanged (`compareSearchHits`), and the tally is `matches.length`, the number of rows shown. With duplicate entries, an installed row takes the first entry's description, so a term that only the second entry holds selects the name but the row check drops the row. That agrees with the one row `list` shows. |
| WR-03 | open (accepted by the operator) | Not changed. |
| WR-04 | closed (one side effect: IN-05) | ASCII (`code review`, `code-review`, `code_review`, `reviewer`), digits (`2review`, `v22`), astral letters before and after, and occurrences at either edge of the text give the same classes as before. The virama, NFD acute, and astral-mark cases are now substrings. `fieldMatch` returns `"none"` only when no occurrence exists (`search-match.ts:37-55`), so the change moves the rank only. Which plugins match does not change, and the Phase 1 superset contract holds by construction. The fuzz run again found 0 misses. |
| WR-05 | closed | The trap, its assertions, and the NFR-5 claim are gone. The header points to the scenario at `search.feature:313` and to BLOCK F. The two delegating cases still assert the exact single emission, so they prove "searches and shows its matches". The second case (`Review --scope project`) is really a `--scope` case, but its `SRCH-04` title is harmless. |
| IN-01 | closed | The doc line matches the code. The block scope is `pluginScopeOrFallback(row, block.scope)` (`search.ts:120`), and `wireSearchRows` copies it (`notification-json.ts:185-190`). |
| IN-02 | open (accepted, locked rule) | Not changed. |
| IN-03 | open (accepted) | Not changed. |

The new scenario at `search.feature:290` can fail. If the fold broke, the project block would also list `beta` and `alpha` and the tally would no longer be 2. If `rankedRows` used `block.scope`, `alpha` would read `user`. It does not cover the WR-01 state, as the fix report says. No comment in the fix diff cites a review ID or a phase. `.planning/DUBIOUS-CHOICES.md:538-542` (P2-DC-14) still says "letters or digits". It is outside this review's scope, but the decision text now disagrees with the code.

### Pass 2 warnings

#### WR-06: No test guards the selection's own match check any more, so SPD-01 can regress silently

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:101-105`, `test/orchestrators/plugin/search.test.ts:188-213`, `:619-648`

**Issue:** Since the WR-02 fix, `rankedRows` (`search.ts:114-125`) checks every composed row again with the same `rankMatch`. A row that the selection should not have let through is now dropped before output. The `rankMatch` filter in `selectMatches` is now the only thing that keeps SPD-01 ("composes rows only for the hits it shows. It resolves no other plugin on disk"), and no test observes it. Without that filter, every name the index proposes (a superset) and every undeclared installed plugin is composed, so each one is resolved on disk.

The mutant shows this. A scratch copy of `search.ts` has `.filter((entry) => rankMatch(...) !== undefined)` replaced by `.filter(() => true)`. All 16 tests of `search.test.ts` still pass, as they do on the real source. Two titles claim more than their assertions prove:
- "SRCH-04: re-checks each index candidate against the loaded catalog entry": the fake rows for `deploy` and `ghost` carry no description, so the row check drops them whether or not the selection did.
- "SRCH-05: matches a declared installed plugin through its catalog entry once": the fake row source composes one row per name and the selection is a `Set`, so the case cannot fail by counting twice. Its fixture also puts `{not in manifest}` beside a catalog description, and `composeRecordRow` cannot build that row (`list-installed-row.ts:257-262`, `:317-319`).

**Failing scenario:** A change drops the selection's match check, or trusts the index proposals as they are. Search then composes and resolves on disk every proposed plugin of every catalog. No unit test and no scenario fails.

**Fix:** Have `createRowSource` record the set that each `select` call returns, and assert it in the re-check case:

```ts
// createRowSource
const picks: ReadonlySet<string>[] = [];
// ... after `const picked = await select(...)`:
picks.push(picked);
// in "SRCH-04: re-checks each index candidate ...":
assert.deepStrictEqual(picks, [new Set(["code-review"])]);
```

Another way: give the fake `deploy` row a description that holds "review" while its catalog entry does not. A composed `deploy` row would then show, and the case would fail. In the "once" case, build the declared row without the `not in manifest` reason.

#### WR-07: The visible output changes of WR-02 and WR-04 ship with no scenario that fails without them

**File:** `features/plugin/search.feature` (no such scenario), for the changes at `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:114-143` and `extensions/pi-claude-marketplace/domain/search-match.ts:15-16`

**Issue:** CLAUDE.md, under "Behavioral tests": "A change to `/claude:plugin` behavior that a user can see ships with a cucumber scenario under `features/` that fails without the change. Unit tests and direct coverage do not replace it." WR-02 changes which rows `search` prints for a catalog that has two entries with one name, and it changes the tally. WR-04 changes the rank order of the results. Each has a unit test that fails without it, but no scenario does. The fix report says that the one new scenario (`search.feature:290`) passes both before and after its fix. WR-01 has the same gap. Its state (the clone's catalog does not load while the user record's catalog does) may not be reachable through the scenario steps, because the clone shares the user record's `marketplaceRoot`. If it is not reachable, say so in the fix record, so that the unit test stands in for the scenario on purpose.

**Failing scenario:** Revert `cd012a82` or `7140616d`. The whole cucumber suite stays green.

**Fix:** Add two scenarios to `search.feature`:
1. Use `offers these plugins with descriptions:` with two `alpha` rows (1.0.0 "Reviews code", 2.0.0 "Ships builds"). `search reviews` lists only `alpha` 1.0.0, and the tally is 1. First confirm that the publishing step accepts a repeated name.
2. A rank case where only a combining mark decides the class. Plugin `a` has the description "réview kit" in NFD (`re` + U+0301 + `view`), and plugin `b` has "re tool". `search re` lists `b` before `a`. Without the fix, both are whole-word matches and the order is `a`, `b`. Check that the pre-commit text fixers keep the NFD sequence in the feature file. If they do not, use a Devanagari description.

### Pass 2 info

#### IN-04: Rows with equal keys now exist, and their order depends on the input, against the comment and CONTEXT

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:105-109`, `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:136-141`
**Issue:** Since the WR-02 fix, two rows can share name, marketplace, and scope (two catalog entries with one name). When their ranks are equal, `compareSearchHits` returns 0, and the stable sort keeps the row source's order, which is the catalog order. This was checked on a real tree: `search alpha` over [1.0.0 "Reviews code", 2.0.0 "Ships builds"] lists 1.0.0 first, and over the same two entries in reverse order it lists 2.0.0 first. RANK-04 still holds (the same catalog gives the same list). But the doc comment ("the order is total and never depends on the input order") and `02-CONTEXT.md:40` ("so the order is total") are no longer true for these rows.
**Fix:** Say in the comment and in CONTEXT that rows sharing every key keep the catalog order, as in `list`. Another way: add a last key, such as the version, then the description.

#### IN-05: A variation selector or a mark on a non-letter now counts as part of a word

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:15-16`
**Issue:** `\p{M}` counts every mark as a word character, whatever it attaches to. Emoji variation selector-16 (U+FE0F) is Mn, so `rankMatch(["fast"], "⚡️fast", undefined)` now gives `wholeWordMatches: 0`, while `"⚡fast"` gives 1. A mark after a space (`" ́fast"`) also gives 0. Only the rank changes.
**Fix:** Count a mark only after a letter or a number. Keep the start pattern, because a mark right after an occurrence belongs to the occurrence's last character.

```ts
const ENDS_WITH_WORD_CHARACTER = /(?:\p{L}|\p{N})\p{M}*$/u;
```

Probe results for this pattern: NFD `re` + acute gives true, the virama case true, emoji + VS16 false, space + mark false, an astral letter true, an astral mark after a letter true.

_Reviewed (pass 2): 2026-12-14T15:30:26Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_

## Pass 3

**Reviewed:** 2026-12-14T16:15:15Z
**Scope:** the second round of fix commits: `39fa5dd9` (IN-05), `d946dac2` (IN-04), `288364a6` (WR-06), and `4cd44f8e` (WR-07). That is `git diff ee16c2a1 HEAD -- . ':(exclude).planning'`, 4 files: `domain/search-match.ts`, `test/domain/search-match.test.ts`, `test/orchestrators/plugin/search.test.ts`, and `features/plugin/search.feature`. Also read: the "Pass 2" sections of this file and `02-REVIEW-FIX.md`, the IN-04 and IN-05 sentences of `02-CONTEXT.md`, `orchestrators/plugin/search.ts`, the candidate loop of `list-flow.ts` and `orderRows` in `list-orphan-fold.ts`, the file-source root rule in `orchestrators/marketplace/add.ts:2125-2131`, `.pre-commit-config.yaml`, and the cucumber skill with its `features.md` and `steps.md` rules.

**Checks run (no repository writes, no `npm run` script):**

- A probe of `rankMatch` on the current source: ASCII (`code review`, `code-review`, `code_review`, `reviewer`), digits (`2review`, `v22`), an astral letter on each side, NFD `re` + U+0301, the virama, `ह` in `हिंदी`, U+26A1 with and without U+FE0F, a space and then a mark, a mark at the start of the text, a letter with the astral mark U+1D167, a digit and then a mark, a ZWJ emoji sequence, a keycap (`1` U+FE0F U+20E3), 50 marks after a letter, and lone surrogates.
- Timings of the whole-word scan with the pass 1, pass 2, and pass 3 patterns, on a long run of marks and on texts of 3,000, 10,000, and 100,000 characters with one occurrence every two characters.
- A byte-level read of the committed feature file (`git show 4cd44f8e:features/plugin/search.feature`).
- Three mutants of `orchestrators/plugin/search.ts`, each run against a scratch copy of `search.test.ts` that imports the real modules: the selection's filter replaced by `() => true`; the index proposals trusted as they are; and every entry with no description let through.

### Pass 2 findings after the fixes

| Finding | Result | Evidence |
| ------- | ------ | -------- |
| WR-06 | closed (one gap left: IN-06) | With `.filter(() => true)` in `selectMatches`, the case "SRCH-04 / SPD-01: re-checks each index candidate ..." fails: `picks` is `Set(2) {'code-review', 'deploy'}`, and the other 15 cases pass. A second mutant, which trusts the index proposals and filters only the undeclared installed plugins, fails the same case. So the selection's filter of catalog entries is now guarded. The renamed SRCH-05 case is honest: "ships" is only in the catalog description, and the fake row now has the shape that `composeRecordRow` builds for a declared plugin (no `reasons` key). If the selection matched this plugin by name only, it would select nothing, and the case would fail. |
| WR-07 | closed (one weak scenario: WR-09) | All four scenarios use existing steps, use `Given`, `When`, and `Then` only, have sentence-case titles that cite IDs and no review or phase references, and compare the whole tally and the whole row set. The fix report shows each one failing when its fix is reverted, and the code supports each claim. **(a)** The duplicate-name scenario (`search.feature:216`) is a legitimate catalog: two entries with one name and one source can appear in a real `marketplace.json`, and `list` shows both. `publishes this manifest:` is the step that `refused-name.feature` and `hook/configuration.feature` already use for raw catalogs. But a "keep the first row of a name" implementation passes it (WR-09). **(b)** The committed file holds exactly two `r e U+0301 v i e w` cells, two `U+26A1 U+FE0F` cells, and no precomposed `é`. No configured fixer can rewrite them: Prettier formats only `.js`, `.json`, and `.ts`, and the texthooks hooks (`fix-smartquotes`, `fix-spaces`, `fix-unicode-dashes`, `fix-ligatures`, `forbid-bidi-controls`) change neither a combining mark nor U+FE0F. If an editor applied NFC to the NFD cell, `re` would no longer be a substring of `réview`. Scenario `:172` would then list one row and fail. So that cell needs no guard. If an editor dropped U+FE0F from scenario `:194`, the scenario would still pass, but it would no longer prove the IN-05 change, because a bare `⚡` was never a word character. The unit cases build the same strings with `String.fromCodePoint`, so the rule stays guarded either way. A one-line `#` comment above `:194` (feature files already hold such comments, such as `companion-missing.feature:60`) would warn a future editor. It is optional, and I do not count it as a finding. **(c)** The WR-01 scenario (`:388`) uses only what a user can do. A file source's root is the folder two levels above the manifest file (`add.ts:2131`). So when the user scope adds the folder `tools` and the project scope adds `tools/project/marketplace.json`, the two records share one root and read two catalogs. That is the same upstream rule, and no harness trick is involved. The second `has the file ... with this text:` step stands for a hand edit that breaks the project's catalog. The title is long, but it says the precondition and the result, and the full row table proves that `alpha` does not show. |
| IN-04 | closed | The comment (`search-match.ts:108-114`) and `02-CONTEXT.md:40` match the code. `compareSearchHits` returns 0 only for one rank, one exact name, one exact marketplace, and one scope. `Array.prototype.sort` is stable. The row source puts the available rows of one block in catalog order (the candidate loop at `list-flow.ts:429`), and `orderRows` (`list-orphan-fold.ts:50-64`) sorts by name and scope only, with a stable sort. An installed name gets only one row. |
| IN-05 | closed, but its pattern adds a slowdown (WR-08) | Probe results for the current source: NFD `re` + acute, the virama, `ह`, a letter or digit followed by any marks (50 included), and the astral mark after a letter are all substrings. Emoji + U+FE0F, a bare emoji, a ZWJ sequence, a space and then a mark, and a mark at the start of the text are all whole words. ASCII, digits, astral letters, and the edges of the text give the same classes as before. A keycap `1️⃣` counts as a word, because its base is a digit; that agrees with the rule. A run of 100,000 marks costs about 4 ms per test, so the pattern has no catastrophic backtracking: each run of marks is read once after the letter that starts it. The Phase 1 index superset contract still holds. `fieldMatch` returns `"none"` only when `indexOf` finds no occurrence (`search-match.ts:40-58`). The pattern decides only between `"substring"` and `"whole word"`, so it changes the rank, not which plugins match. But the scan cost grows with the square of the text length (WR-08). |

Accepted findings that stay open: WR-03, IN-02, and IN-03 (operator decisions, pass 1).

### Pass 3 warnings

#### WR-08: The IN-05 pattern makes the whole-word scan grow with the square of the text, so one long catalog description can stall Pi for seconds or minutes

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:18`, `:47-49`

**Issue:** `fieldMatch` tests `ENDS_WITH_WORD_CHARACTER` against `text.slice(0, at)` once for each occurrence until it finds a whole word. The pass 1 and pass 2 patterns (`(?:\p{L}|\p{N})$` and `(?:\p{L}|\p{N}|\p{M})$`) match one code point before `$`. For that shape, V8 checks only the end of the string, so each test costs the same at any length. The pass 3 pattern `(?:\p{L}|\p{N})\p{M}*$` has no fixed length, so V8 tries every start position from the start of the slice. Each test then costs time in proportion to the text before the occurrence, and a field with many occurrences and no whole word costs time in proportion to the square of its length. `rankMatch` runs on the main thread, and a search calls it up to twice for each matching entry (once in `selectMatches`, once in `rankedRows`). A catalog author controls the description, and no code limits its length.

**Failing scenario (measured, one `fieldMatch` call, term `a`, no whole-word occurrence):**

| Text | pass 2 pattern | pass 3 pattern |
| ---- | -------------- | -------------- |
| 3,000 chars of `ab` | 0.8 ms | 8.1 ms |
| 3,000 chars of `a` + U+0301 | 2.1 ms | 115 ms |
| 10,000 chars of `ab` | 0.6 ms | 86 ms |
| 10,000 chars of `a` + U+0301 | 1.2 ms | 1,399 ms |
| 100,000 chars of `ab` | 5.9 ms | 8,873 ms |
| 100,000 chars of `a` + U+0301 | 13 ms | 133,249 ms |

A realistic description of 2,000 English characters costs about 2 ms with the term `e`, so normal catalogs do not show it. A catalog with one 100,000-character description freezes the user's Pi session for minutes on a one-letter search, and the time is lost twice for that entry. IN-05 introduced this slowdown. At `ee16c2a1` the same inputs took milliseconds.

**Fix:** Look back from the occurrence instead of scanning the slice. A sticky lookbehind tested at `at` on the whole text reads only the run of marks before the occurrence and one code point before that:

```ts
// The text before `at` ends in a letter or number and any marks after it.
const WORD_BEFORE = /(?<=(?:\p{L}|\p{N})\p{M}*)/uy;

function endsInWord(text: string, at: number): boolean {
  WORD_BEFORE.lastIndex = at;
  return WORD_BEFORE.test(text);
}
// in fieldMatch:
if (!endsInWord(text, at) && !STARTS_WITH_WORD_CHARACTER.test(text.slice(at + term.length))) {
```

A fuzz of 300,000 random strings of letters, digits, marks (BMP and astral), U+FE0F, astral letters, emoji, spaces, and punctuation gave the same answer as the current pattern for every string. The answers differ only when `at` falls between the two halves of a surrogate pair, which needs a term that starts with a lone low surrogate. The 100,000-character `a` + U+0301 case then takes 10.5 ms. A loop that walks back over marks one code point at a time and then tests one code point with `/^(?:\p{L}|\p{N})$/u` works as well. Keep the comment's V8 note next to whichever form lands. The existing RANK-03 cases prove the classes. No timing test is needed, because the change is in the structure of the code.

**Before the phase closes:** must be fixed. It is a regression of this round, the fix is a few lines, and the existing unit cases already pin the behavior it must keep.

#### WR-09: The duplicate-name scenario passes an implementation that keeps the first row of a name

**File:** `features/plugin/search.feature:216-245` (the catalog at `:221-231`)

**Issue:** The cucumber skill's first review question is "Would a plausible wrong implementation still pass the scenario?". The matching entry ("Reviews code") is the first of the two. The pre-fix code kept the last composed row for a name, so it fails the scenario, which is what the fix report proved. But an implementation that keeps the first composed row of a name, or that drops a second row with the same name, marketplace, and scope, shows "Reviews code" and a tally of 1, and passes. That is a likely shape for a future "deduplicate the rows" change, which IN-04's equal-key rows invite. The unit case "RANK-03: shows and counts every matching catalog entry of one name" catches a first-row implementation. The scenario that ships for this user-visible change does not.

**Failing scenario:** `searchBlocks` gains `if (!seen.has(key)) { seen.add(key); keep(row); }` before it ranks the rows. `search reviews` still shows `alpha@tools [user] 1.0.0 (available) "Reviews code"` and `Plugin search: 1 matched`. The scenario passes.

**Fix:** Put the matching entry between two entries that do not match, so a first-row implementation shows "Ships builds" and a last-row implementation shows "Ships tests":

```json
"plugins": [
  { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0", "description": "Ships builds" },
  { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0", "description": "Reviews code" },
  { "name": "alpha", "source": "./plugins/alpha", "version": "1.0.0", "description": "Ships tests" }
]
```

The title, the tally, and the row table stay as they are. Make the same change in the unit case "SRCH-02: of two catalog entries with one name ..." (`search.test.ts:320`), which has the same weakness. Then revert `cd012a82` and check that the scenario still fails.

**Before the phase closes:** fix it. It is a change to one doc string. The product behavior is correct, so the operator can accept it instead, but only by writing that decision down.

### Pass 3 info

#### IN-06: The WR-06 assertion guards only the catalog-entry half of the selection

**File:** `test/orchestrators/plugin/search.test.ts:567-594`, for `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts:101-105`
**Issue:** `picks` is asserted in one case only, and that case has two entries with descriptions. In a mutant, the selection lets through every entry that has no description. That includes every installed plugin that the catalog does not declare (`undeclaredInstalled` gives `{ name }` only) and every catalog entry with no description. With that mutant, all 16 cases pass: `rankedRows` drops the extra rows before output. So when a catalog dropped an installed plugin, or failed to load, SPD-01 ("composes rows only for the hits it shows") can still regress without a failing test.
**Fix:** Return `picks` in "SRCH-05: a dropped plugin does not match a term outside its name" and assert `assert.deepStrictEqual(picks, [new Set()])`. Optionally, assert `[new Set(["reviewer", "deploy"])]` in "SRCH-04: checks every loaded entry when the index does not open", where `lint` has no description.
**Before the phase closes:** can be accepted. An undeclared installed plugin is rare, and the rows shown stay correct. The fix is two lines, though.

#### IN-07: A variation selector after an emoji term makes the occurrence only a substring

**File:** `extensions/pi-claude-marketplace/domain/search-match.ts:12-13`, `:19`
**Issue:** The comment says that "a mark right after an occurrence sits on the occurrence's last character, so it continues the word". That is true only when the last character is a letter or a number. `rankMatch(["⚡"], "go ⚡️ fast", undefined)` gives `wholeWordMatches: 0`, and the same text without U+FE0F gives 1. This is the after-side twin of IN-05. Only the rank changes.
**Fix:** Accept it and change the comment to "a mark right after an occurrence that ends in a letter or number continues the word". Alternatively, skip the marks after the occurrence when its last code point is not a letter or a number. That needs a rule change in 02-CONTEXT.md and P2-DC-14.
**Before the phase closes:** can be accepted. Emoji search terms are rare, and the match does not change.

### Pass 3 notes

- No comment or test title in the fix diff cites a review ID, a pass, or a phase. `SPD-01` is a real requirement (`.planning/REQUIREMENTS.md`). `picks` is used, and no test helper is left unused.
- `.planning/DUBIOUS-CHOICES.md` P2-DC-14 still says "letters or digits". The fix report records this as a follow-up. It is outside this review's scope.

_Reviewed (pass 3): 2026-12-14T16:15:15Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
