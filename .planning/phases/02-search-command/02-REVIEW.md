---
phase: 02-search-command
reviewed: 2026-12-14T14:41:54Z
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
  warning: 5
  info: 3
  total: 8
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
- `rankMatch(["re"], "réview", undefined)` (NFD "réview") gives a whole word, but `rankMatch(["re"], "review", undefined)` gives a substring.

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
