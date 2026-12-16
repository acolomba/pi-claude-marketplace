---
phase: 04-documentation
verified: 2026-12-14T22:30:00Z
status: passed
score: 18/18 must-haves verified (4 roadmap criteria, 13 plan truths, 1 truth-sampling check)
covered_files:
  - ".planning/PROJECT.md"
  - ".planning/codebase/ARCHITECTURE.md"
  - ".planning/codebase/CONCERNS.md"
  - ".planning/codebase/INTEGRATIONS.md"
  - ".planning/codebase/STACK.md"
  - ".planning/codebase/STRUCTURE.md"
  - ".planning/codebase/TESTING.md"
  - ".planning/phases/04-documentation/04-01-PLAN.md"
  - ".planning/phases/04-documentation/04-01-SUMMARY.md"
  - ".planning/phases/04-documentation/04-02-PLAN.md"
  - ".planning/phases/04-documentation/04-02-SUMMARY.md"
  - ".planning/phases/04-documentation/04-03-PLAN.md"
  - ".planning/phases/04-documentation/04-03-SUMMARY.md"
  - "AGENTS.md"
  - "CHANGELOG.md"
  - "README.es.md"
  - "README.md"
  - "docs/json-output.md"
  - "docs/output-catalog.md"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/help.ts"
  - "features/plugin/search.feature"
  - "test/architecture/catalog-uat/catalog-contract.test.ts"
  - "test/architecture/catalog-uat/catalog-parser.test.ts"
  - "test/architecture/catalog-uat/catalog-wire.test.ts"
  - "test/architecture/catalog-uat/fixture-maps.ts"
  - "test/architecture/catalog-uat/fixture-types.ts"
  - "test/architecture/catalog-uat/fixtures/plugin-search.ts"
  - "test/live-uat/README.md"
covered_digest: "v4:sha256:9ba7c4bc0922baf05a1a702b571a9542f331ea80141c58df59640ba98eb08c2d"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: gaps_found
  previous_score: 17/18
  gaps_closed:
    - "Every sampled factual statement in the changed documents is true to the code (docs/output-catalog.md:865, the help topics, fixed by 1568d3ea)"
  gaps_remaining: []
  regressions: []
deferred: []
---

# Phase 4: Documentation Verification Report

**Phase Goal:** The output catalog, the READMEs, the CHANGELOG, the recorded decisions, `AGENTS.md`, and the codebase map describe `search` and its index as they stand.
**Verified:** 2026-12-14 at HEAD 1568d3ea (initial verification at 9a3ceaba)
**Status:** passed
**Re-verification:** Yes. After the fix of the one gap, commit 1568d3ea.

Re-verification result: the gap is closed. `git diff 9a3ceaba..1568d3ea --stat` shows one file, `docs/output-catalog.md`, 1 insertion and 1 deletion, so nothing else moved. The new sentence at `docs/output-catalog.md:865` reads: "`help` has two topics: `marketplace`, for the marketplace commands, and `search`, the one topic for a single command (SCMD-01)." `help.ts` serves exactly two topics: `marketplace` (and its alias `market`) at `:46-49`, and `search` at `:51-54`; any other topic is an "Unknown help topic" error. The sentence agrees with ARCHITECTURE.md (`handlers/plugin/help.ts` "prints `help search`, the one help topic for a single command"). A grep of `docs/output-catalog.md`, `docs/json-output.md`, `README.md`, `README.es.md`, `CHANGELOG.md`, `test/live-uat/README.md`, `AGENTS.md`, `.planning/PROJECT.md` (D-PS-01 to D-PS-09), and `.planning/codebase/*.md` for "help topic", "own help", and "help search/marketplace" found no other sentence with the claim. The catalog tests were run again: 201 pass, 0 fail. The rest of this report is the initial verification, with the gap section rewritten as closed.

The goal is met: all four roadmap criteria and all thirteen plan truths hold, and all 18 facts I sampled beyond them are true. I did not run `npm run check`, lint, fallow, or cucumber. I read the scenarios and the earlier review and security reports instead. The orchestrator reports a green `npm run check` at 20544d81, 09df345b, and 8db8562f.

## Roadmap success criteria

| # | Criterion | Status | Evidence |
|---|-----------|--------|----------|
| 1 | SROW-05: the catalog documents the row form and every output of `search` | VERIFIED | `docs/output-catalog.md:628-866`: section `## /claude:plugin search <term>...` right after the `list` section, with 15 states (`search-ranked`, `-description`, `-nothing-matched`, `-failed-catalog`, `-cut`, `-cut-failed-catalog`, `-status-filter`, `-no-term`, `-blank-term`, `-unknown-flag`, `-limit-no-value`, `-limit-invalid`, `-scope-no-value`, `-scope-invalid`, `-help`). `### Search row shape` (`:62`) holds the row form and the tally parts. `fixtures/plugin-search.ts` has 15 fixtures, and `fixture-maps.ts` registers them. Each result fixture calls `notifySearchWithContext` with `SEARCH_CONTEXT`; each usage fixture calls `notifyUsageError` with `SEARCH_USAGE`; the help fixture prints the exported `SEARCH_HELP`. The catalog tests compare each block byte for byte. The one false prose sentence of the first pass is fixed (see truth sampling, row 18). |
| 2 | SDOC-01: both READMEs document terms, phrases, flags, the limit, and no network | VERIFIED | `README.md:445-459` and `README.es.md:445-459`: name or description, each term, a quoted phrase, best first, the status flags of `list` (the five flags stand in the `list` examples right above, `:438-442`), `--limit` with the default 20, `--scope`, no network, and installed plugins that left their catalog. The four example lines are identical in both files (checked with `diff` of the `claude:plugin search` lines). Both files have 643 lines. The Spanish uses `mercados` and `ámbito` as the rest of the file does. |
| 3 | SDOC-02: the CHANGELOG records the command | VERIFIED | `CHANGELOG.md:5-10`: first entry under `## [Unreleased]`, a top line that stands alone and four sub-bullets (terms and phrases, ranking and the limit, the five filters, no network and installed plugins). No internals. The top line ends with `(#PR)`: known open item, no pull request exists yet. |
| 4 | SDOC-03: decision rows, NFR-5 text, `AGENTS.md`, and `.planning/codebase/` | VERIFIED | `.planning/PROJECT.md:2818-2826` holds D-PS-01 to D-PS-09. The NFR-5 line of `PROJECT.md:2114` and of `AGENTS.md:63` is byte-equal (`diff` printed no difference) and names `search` (D-PS-03). `.planning/codebase/` has the search in ARCHITECTURE (component table, edge, orchestrator, persistence, domain, request path, state, network boundary), STACK (minisearch), STRUCTURE, INTEGRATIONS, TESTING, and CONCERNS (T-01-02). `AGENTS.md` imports STACK, CONVENTIONS, and ARCHITECTURE. |

## Plan must-haves

Where a review fix replaced a planned fact on purpose, I judged the intent.

| Plan | Truth | Status | Evidence |
|------|-------|--------|----------|
| 04-01 | The section has the states the plan lists | VERIFIED (superseded letter) | The plan said 13 states. The tree has 15: the two `--scope` usage errors were added after review (WR-08). The intent, every output of `search`, is met and wider. |
| 04-01 | Each block equals the real output | VERIFIED | `catalog-contract.test.ts`, `catalog-wire.test.ts`, and `catalog-parser.test.ts` pass (see Tests). The fixture imports `SEARCH_HELP` from `help.ts` where the plan copied the text (WR-01): stronger than planned. |
| 04-01 | Conventions describe the search row and tally; the old exclusivity sentences name `search` as the exception | VERIFIED | `docs/output-catalog.md:19,41,42,49,58,62-76,187`. Three rows of the token table are back to their `list` text, and one paragraph above the table (`:187`) covers search rows, as the orchestrator described. |
| 04-01 | Help usage reads `help [marketplace|search]` | VERIFIED | `docs/output-catalog.md:5780` is the only `help [marketplace` line, and it has `|search]`; it equals `USAGE` in `help.ts:19`. |
| 04-01 | `json-output.md` `count` row says a search counts every match | VERIFIED | `docs/json-output.md:965`. The code: `search.ts:282` sets `count: shown.length + omitted`. |
| 04-02 | README part, placed after the `list` examples and before `info` | VERIFIED | `README.md:445-459`, `info` follows at `:461`. |
| 04-02 | `README.es.md` has the same part, same examples, same commit | VERIFIED | Same lines and examples. The same-commit rule follows from the single diff of both files in `git diff 85122890..HEAD`; I did not trace the commit. |
| 04-02 | CHANGELOG entry: top line, at most four sub-bullets, each at most 40 words, `(#PR)`, no internals | VERIFIED | `CHANGELOG.md:5-10`. |
| 04-02 | `test/live-uat/README.md` lists `search-timing.mjs` with the run line and sandbox rule | VERIFIED | Table row, section `## Search timing`. The run line equals `search-timing.mjs:45` and `RUN_LINE` (`:65-67`). The sandbox rule matches `checkSandbox` (`:131-165`: absolute, resolves to `<repo>/tmp/pi-uat/search-timing/agent`, exists, `lstat` directory so not a link, empty, `work` absent). The budgets table matches `LATER_QUERIES` (`:108-112`) and the `first` and `changed` budgets. |
| 04-03 | D-PS-04 to D-PS-09 exist, each marked as made by the autonomous run, naming DUBIOUS-CHOICES ids; a new `_Last updated:` line | VERIFIED | `PROJECT.md:2818-2826`, last-updated lines at `:3179` and `:3181`. |
| 04-03 | `AGENTS.md` NFR-5 line equals the PROJECT.md one | VERIFIED | `diff` of the two lines: identical. |
| 04-03 | `.planning/codebase/` describes the command and index, each statement names an existing file | VERIFIED | See the sampled facts. Every path I followed exists. |
| 04-03 | D-PS-01..03 checked against the code | VERIFIED | D-PS-01: `package.json:10` `^7.2.0`, `package-lock.json:3970` 7.2.0 with the quoted integrity, `domain/search-index.ts` is the only importer, no rule-pack entry for minisearch, semver, or acorn. D-PS-02: `compareSearchHits` orders by name matches, whole-word matches, name, marketplace, scope. D-PS-03 matches the code. Its sentence "changes in Phase 4" is now in the past tense of the work, a stale tense rather than a false fact. |

### Prohibitions

| Prohibition | Status | Evidence |
|-------------|--------|----------|
| 04-01: no hand-written example, no unproven block | VERIFIED | Catalog tests pass; state count pinned at 361 in three tests. |
| 04-02: no README change without the same change in `README.es.md` | VERIFIED | Both files differ from `85122890` by 16 lines each with the same shape. |
| 04-02: no internals in the CHANGELOG entry | VERIFIED | Read the entry: no library name, no test. |
| 04-03: no statement about code that does not exist, no unmeasured number | VERIFIED | The numbers in D-PS-06 and TESTING.md equal `03-MEASUREMENT.md`'s second run as the rows quote it; I did not re-measure. |

## Truth sampling

I checked 18 statements against the code. All 18 are true after 1568d3ea (17 at the first pass).

| # | Statement (document) | Code evidence | Result |
|---|----------------------|---------------|--------|
| 1 | The order of checks: `--scope`, unknown flag, `--limit`, no term, blank term (catalog `search-no-term`, ARCHITECTURE) | `edge/handlers/plugin/search.ts:84-122` (`withParsedArgs(parseArgs...)` first, then the four checks in that order) | true |
| 2 | The default limit is 20 (catalog, README, CHANGELOG, D-PS-04) | `edge/flag-catalog.ts:174` | true |
| 3 | A description is cut at 66 characters (catalog, D-PS-07) | `shared/notification-grammar.ts:117` `DESCRIPTION_MAX_COLS = 66` | true |
| 4 | Ties go by plugin name, then marketplace, then scope (catalog, D-PS-02) | `domain/search-match.ts:144-153` | true |
| 5 | `<m> matched` counts every match, also those not shown (catalog, `json-output.md`) | `orchestrators/plugin/search.ts:282` | true |
| 6 | No match prints `Plugin search: nothing matched.` and no tally (catalog, D-PS-08) | `shared/notification-grammar.ts:1092` | true |
| 7 | A failed catalog shows as a header after the rows and one blank line, with no clone note (catalog, D-PS-09) | `composePluginSearchBody` `:1078-1096` | true |
| 8 | With `--available`, `--unavailable`, `--partial`, or `--remote` the search composes every match (D-PS-05, ARCHITECTURE) | `search.ts:73-85` `searchModeOf`, `:324` | true |
| 9 | The JSON kind `plugin-search` has `plugins` and `marketplaces` and an `omitted` of 1 or more (D-PS-07) | `shared/notification-wire.ts:629-639` | true |
| 10 | The index file is `<extensionRoot>/cache/search/<marketplace>.json`, schema version 2, header with size, mtime, and digest, written with `atomicWriteText` (ARCHITECTURE, STACK) | `persistence/locations.ts:441-446`, `search-index-io.ts:33,53-55,138,206` | true |
| 11 | `refresh` runs after add, after an update that changed the catalog, and after a plugin-update sync that replaced the checkout; `drop` runs in remove and reset (ARCHITECTURE, INTEGRATIONS, CONCERNS) | `marketplace/add.ts:1406`, `update.ts:1031`, `update-flow.ts:383-386`, `remove.ts:1226`, `reset/reset.ts:216` | true |
| 12 | `compareNames` builds one `Intl.Collator` at module load (ARCHITECTURE) | `shared/compare-name-scope.ts:9` | true |
| 13 | `domain/search-index.ts` is the only importer of `minisearch`; no rule-pack rule names it (STACK, D-PS-01) | `grep` over `extensions` and `test`; `rule-packs/architecture.json` and `.fallowrc.json` hold 0 hits | true |
| 14 | `searchIndexFile` checks containment from `cache/`, so it follows a link at `cache/`; `pluginCacheFile` has the same limit; `marketplaceNamesCacheFile` is a plain path (CONCERNS T-01-02) | `locations.ts:280-281,437,441-446`; `path-containment.ts:122-128` ("the boundary itself is trusted") | true |
| 15 | The search is not in `NETWORK_SEAMS`; the state-generation gate does not exempt `search` (ARCHITECTURE) | `eslint.config.js` seam list has no `search`; `edge/state-generation-gate.ts:22-26` exempts reset, both help ids, reload only | true |
| 16 | `search-timing.mjs` refuses a linked or non-empty sandbox and has the budgets 150, 150, 300, 300, 500, 1,500 (live-UAT README, D-PS-06, TESTING) | `search-timing.mjs:108-112,126-165` | true |
| 17 | Only `manifest-absence-canary.mjs` starts a live Pi; `engine-scratch.mjs` is imported by the two workflow canaries (TESTING) | `spawn` of `pi.cliPath` at `manifest-absence-canary.mjs:633`; imports at `workflow-agent-failure-canary.mjs:55` and `workflow-storage-canary.mjs:48` | true |
| 18 | `help` has two topics, `marketplace` and `search`, and `search` is the one topic for a single command (catalog `:865`, as reworded by 1568d3ea; first pass: "the only command with its own help topic") | `help.ts:46-54` serves `marketplace` and `search` only; `USAGE` is `help [marketplace\|search]`; ARCHITECTURE uses the same wording | true (was false at 9a3ceaba) |

## Gaps

None. Gap 1 of the first pass (`docs/output-catalog.md:865` claimed `search` was the only command with its own help topic) is closed by 1568d3ea. The byte pin of 68,324 counts fenced blocks only, and the catalog tests still pass.

## Tests run (read-only, isolated Pi home)

| Run | Result |
|-----|--------|
| `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/catalog-uat/*.test.ts test/architecture/json-output-docs.test.ts` | 201 pass, 0 fail (first pass and again at 1568d3ea) |
| `git diff 9a3ceaba..1568d3ea --stat` | `docs/output-catalog.md` only, 1 insertion, 1 deletion |
| `git diff 85122890..HEAD --stat -- extensions/` | one file, `edge/handlers/plugin/help.ts`, 2 insertions and 1 deletion: `const SEARCH_HELP` becomes `export const SEARCH_HELP` with a `fallow-ignore-next-line unused-export` comment. No behavior change. |
| Scenario count of `features/plugin/search.feature` | 32 scenarios, 9 outline rows, 4 outline rows: 45 |
| Pins | 361 states (`catalog-contract.test.ts:21`, `catalog-parser.test.ts:101`, `catalog-wire.test.ts:759`), 375 presented (`catalog-wire.test.ts:545`), 68,324 bytes (`catalog-contract.test.ts:22`) |

## Requirements coverage

| Requirement | Status | Evidence |
|-------------|--------|----------|
| SROW-05 | SATISFIED | Criterion 1: 15 byte-proven states and the row-shape conventions. The help-topic sentence is fixed. |
| SDOC-01 | SATISFIED | Criterion 2. |
| SDOC-02 | SATISFIED | Criterion 3. `(#PR)` is the known open item. |
| SDOC-03 | SATISFIED | Criterion 4. |

## Known open items (not gaps)

- The CHANGELOG top line ends with `(#PR)`. The pull request step replaces it (P4-DC-01).
- `04-VALIDATION.md` is being finalized by the orchestrator. It is a bookkeeping file, not a gap; no must-have depends on it.
- `04-SECURITY.md` records F-04-01 and F-04-02 as fixed in the documents, and T-01-02 as open and not accepted by the operator. CONCERNS.md carries T-01-02.
- No time budget was measured again for 391c8848; D-PS-06 and TESTING.md say so.

## Human verification (notes, not blocking)

1. **Spanish translation quality.** `README.es.md:445-459` reads naturally to me and keeps the file's own terms. A native speaker should confirm.
2. **Plain-language quality of the README and CHANGELOG passages.** They follow short active sentences. A reader outside the field should confirm.

## Anti-patterns

None. No `TBD`, `FIXME`, or `XXX` marker in the phase's changed files, other than the intended `(#PR)` placeholder.

---

_Verified: 2026-12-14 (re-verified at 1568d3ea)_
_Verifier: Claude (gsd-verifier)_

## Restamp after the milestone audit (ff950aa6)

The milestone audit added four scenarios to `features/plugin/search.feature` (a search after a marketplace update, after a marketplace remove, after a reset, and after a hand edit of a local catalog), in commit `ff950aa6`. The commit changes no other file, and no scenario that this report relies on changed. The orchestrator regenerated `covered_digest` for that one covered file and did not run the verifier again. `npm run check` on `ff950aa6` is the evidence that the tree still passes.

## Note of 2026-12-16

Phases 5 and 6 rewrote the documents for the scan and the status cache. Files that this report covers changed after it, and it was not repeated. The behavior that is still in force was checked on the final code by the Phase 6 verification, the integration check of the milestone audit, and `npm run check`.
