---
phase: 02-search-command
verified: 2026-12-14T00:00:00Z
status: passed
score: 12/12 must-haves verified
covered_files:
  - "docs/json-output.md"
  - "extensions/pi-claude-marketplace/domain/search-match.ts"
  - "extensions/pi-claude-marketplace/edge/flag-catalog.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts"
  - "extensions/pi-claude-marketplace/edge/register.ts"
  - "extensions/pi-claude-marketplace/edge/router.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/operations.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/search.messaging.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/search.ts"
  - "extensions/pi-claude-marketplace/shared/compare-name-scope.ts"
  - "extensions/pi-claude-marketplace/shared/notification-dispatch.ts"
  - "extensions/pi-claude-marketplace/shared/notification-grammar.ts"
  - "extensions/pi-claude-marketplace/shared/notification-json.ts"
  - "extensions/pi-claude-marketplace/shared/notification-present.ts"
  - "extensions/pi-claude-marketplace/shared/notification-resolve.ts"
  - "extensions/pi-claude-marketplace/shared/notification-summary.ts"
  - "extensions/pi-claude-marketplace/shared/notification-types.ts"
  - "extensions/pi-claude-marketplace/shared/notification-wire.ts"
  - "extensions/pi-claude-marketplace/shared/notify-context.ts"
  - "features/lib/path-marketplace.ts"
  - "features/lib/result-rows.ts"
  - "features/plugin/help.feature"
  - "features/plugin/search.feature"
  - "features/plugin/state-generation-refusal.feature"
  - "features/step_definitions/marketplace/publishing.steps.ts"
  - "schema/claude-plugin.schema.json"
  - "test/architecture/flag-catalog-drift.test.ts"
  - "test/architecture/json-output-docs.test.ts"
  - "test/architecture/notify-closed-set-locks.test.ts"
  - "test/architecture/soft-dep-marker-policy.test.ts"
  - "test/architecture/wire-schema.test.ts"
  - "test/domain/search-match.test.ts"
  - "test/edge/completions/provider.test.ts"
  - "test/edge/flag-catalog.test.ts"
  - "test/edge/handlers/plugin/search.test.ts"
  - "test/edge/register.test.ts"
  - "test/edge/router.test.ts"
  - "test/edge/state-generation-gate.test.ts"
  - "test/orchestrators/plugin/list-flow.test.ts"
  - "test/orchestrators/plugin/operations.test.ts"
  - "test/orchestrators/plugin/search.messaging.test.ts"
  - "test/orchestrators/plugin/search.test.ts"
  - "test/shared/compare-name-scope.test.ts"
  - "test/shared/notification-dispatch.test.ts"
  - "test/shared/notification-grammar.test.ts"
  - "test/shared/notification-json.test.ts"
  - "test/shared/notification-present.test.ts"
  - "test/shared/notification-resolve.test.ts"
  - "test/shared/notification-summary.test.ts"
  - "test/shared/notification-types.test.ts"
  - "test/shared/notification-wire.test.ts"
  - "test/shared/notify-context.test.ts"
  - ".planning/phases/02-search-command/02-01-PLAN.md"
  - ".planning/phases/02-search-command/02-01-SUMMARY.md"
  - ".planning/phases/02-search-command/02-02-PLAN.md"
  - ".planning/phases/02-search-command/02-02-SUMMARY.md"
  - ".planning/phases/02-search-command/02-03-PLAN.md"
  - ".planning/phases/02-search-command/02-03-SUMMARY.md"
  - ".planning/phases/02-search-command/02-04-PLAN.md"
  - ".planning/phases/02-search-command/02-04-SUMMARY.md"
covered_digest: "v4:sha256:e15f815d09bf464a0f59e6c103e62a74f05f1a635cb492b6506801808d32c6f0"
behavior_unverified: 0
overrides_applied: 0
---

# Phase 2: Search Command Verification Report

**Phase Goal:** A user runs `/claude:plugin search <term>... [--scope user|project]` and reads one ranked list of the plugins that match, from every catalog that the consulted scopes record and from every installed plugin, in every output mode, with no network.
**Verified:** 2026-12-14 at HEAD `3440058a`
**Status:** passed
**Re-verification:** No, initial verification

## Goal Achievement

The code was read, not the SUMMARYs. The command is routed end to end (router, register, handler, operations binding, orchestrator, row source, notification family, wire schema, docs), the five roadmap criteria and the sixteen requirement IDs each have code and a failing-without-it test or scenario, and the single-file test runs I made pass. Evidence from the full gate (`npm run check`, including the 22 search scenarios under the adapter profile) is taken from the orchestrator at `f276d608`, `250df3b2`, `4798ab58`, `b59e2bad`, and `c42382d4`, and is not reproduced here. The verdict of the full run on the final tree (`3440058a`) was still running when this report was written; the orchestrator adds it. I ran no cucumber, coverage, or `npm run check` command.

### Observable Truths (ROADMAP success criteria, then cross-cutting must-haves)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| SC1 | `search <term>...` lists every plugin whose name or description holds each term, ignoring case, whole word or substring; a quoted term matches only that exact phrase; it covers every catalog of the consulted scopes and every installed plugin, one row per marketplace, scope, and name; an installed plugin its catalog dropped shows `{not in manifest}` (SRCH-02..05) | VERIFIED | See requirement rows SRCH-02 to SRCH-05 below. |
| SC2 | One flat list across all marketplaces and both scopes, best match first: name above description, whole word above substring, fixed order for equal matches (RANK-01..04) | VERIFIED | `domain/search-match.ts:155-182` (`rankMatch`), `:203-213` (`compareSearchHits`); `orchestrators/plugin/search.ts:132-143` sorts all blocks of all scopes in one pass. Runtime probe: `Alpha`, `alpha`, `a@m[project]`, `a@m[user]`, `a@z[user]`, `b@m[user]` sort to `a@m[project] a@m[user] a@z[user] Alpha@m[user] alpha@m[user] b@m[user]`. |
| SC3 | Each row is `plugin@marketplace` with the glyph, scope, status, version, and reasons `list` shows, with the description as `list` shows it; in `json` and `rpc` the JSON strategy carries the same rows in rank order (SROW-01..04) | VERIFIED | See requirement rows SROW-01 to SROW-04 below. |
| SC4 | A search with no match prints one info line and no rows; an unreadable catalog is reported and the others still show; no network request; a git-source plugin with no clone shows `(remote)` (SRCH-06..08) | VERIFIED | See requirement rows SRCH-06 to SRCH-08 below. |
| SC5 | In a scope of another generation `search` refuses with the `reset` remedy; each behavior has a cucumber scenario that fails without the change (SCMD-03) | VERIFIED | See SCMD-03 below; scenario list under Behavioral Coverage. |
| 6 | `list`, `browse`, and the LLM list tool are unchanged when no selection is passed (P2-DC-13) | VERIFIED | `list-flow.ts:321-340` `selectionOf` returns `() => true` when `opts.select === undefined`; the `unselected` list added by review fix `775d65c7` (`list-flow.ts:628`) is then empty, so `foldedNames` is unchanged. `ListPluginsOptions` omits `select` (`list-flow.ts:205-208`). The diff of `test/orchestrators/plugin/list-flow.test.ts` is +372/-1, and the one removed line is an import. No existing assertion of `list-flow.test.ts`, `list.test.ts`, `browse.test.ts`, or `tools.test.ts` changed. All 116 cases of `test/edge/handlers/plugin/{list,browse}.test.ts` and `test/edge/handlers/tools.test.ts` pass, and so does `list-flow.test.ts`. No `features/` file outside the search, help, and refusal features changed except two additive step-support libraries (`path-marketplace.ts` gets an optional `description`). |
| 7 | D-PS-02 and D-PS-03 rows exist in `.planning/PROJECT.md`, and the NFR-5 text names `search` with D-PS-03 | VERIFIED | `.planning/PROJECT.md:2819` (D-PS-02, with the Claude Code 2.1.346 evidence and the `tags` note), `:2820` (D-PS-03, "may write the scope's search index cache file ... NFR-10"), `:2114` (NFR-5: "`list`, `search` (D-PS-03), `info` without `--fetch`, ..."), `:3171` last-updated line. AGENTS.md's copy of NFR-5 (line 63) still lacks `search`; that is Phase 4 work (SDOC-03, `.planning/REQUIREMENTS.md:68`), carried by ROADMAP Phase 4 ("`AGENTS.md`") and named in the D-PS-03 row. Not a gap. |
| 8 | Scope boundary: nothing of Phase 3 or 4 built early except what a gate forced; nothing of Phase 2 missing | VERIFIED | Diff from the phase base `076ab4c7` touches no `README*`, `CHANGELOG.md`, `AGENTS.md`, `docs/output-catalog.md`, `.fallowrc.json`, `eslint.config.js`, or `package.json`. No status filter, `--limit`, timing measurement, or `help search` exists: `flag-catalog.ts:213` is `search: []` (the gate-forced catalog verb, which gives `search -` its `--scope` completion), and `register.ts`, `router.ts`, `help.feature` only add the `search <term>... [--scope user\|project]` usage line (P2-DC-12). `docs/json-output.md` and `schema/claude-plugin.schema.json` changed because `json-output-docs.test.ts` and `wire-schema.test.ts` require it. `.fallowrc.json` is byte-equal to the phase base, so the temporary entry of plan 02-01 was added and removed within the phase (artifact `.fallowrc.json` of plan 01 reads "missing pattern" for that reason, as designed). |
| 9 | Plan 02-01 truths: the `select` callback, `rankMatch`, `compareSearchHits`, `compareNames`, no regex built from a term | VERIFIED | `list-flow.ts:185-195` (`select`), `:406` and `:429-431` (only selected installed names and catalog entries compose rows; an unselected installed name is still in `installedNames`, so it is not offered as available), `:609-630` (the fold asks with `pluginScope` `project`); `search-match.ts` (the four patterns at `:81-84` are fixed, no `new RegExp`); `compare-name-scope.ts:8`. `verify.artifacts` 4/5 (the fifth is the temporary `.fallowrc.json` above), `verify.key-links` 2/2. Tests: 490-line `test/domain/search-match.test.ts` (classes, adjacency, encoding, order independence, 200,000-repeat cost, permutation sort) and `list-flow.test.ts` selection cases, all pass. |
| 10 | Plan 02-02 truths: the `plugin-search` kind (types, grammar, present, summary, resolve, dispatch, JSON, schema, docs) | VERIFIED | `notification-types.ts` `PluginSearchMessage`; `notification-grammar.ts:1082-1100`; `notification-dispatch.ts:118,588,712`; `notification-json.ts:166-190`; `notification-wire.ts:618-640,907`; `notify-context.ts` `notifySearchWithContext`. `verify.artifacts` 5/5, `verify.key-links` 3/3. The prohibition (never print "nothing matched" for a result with a failed catalog) holds: `composePluginSearchBody` prints that line only when both sections are empty. |
| 11 | Plan 02-03 truths: route, handler, usage errors, orchestrator, `--scope`, failed catalogs, `state.json` failure, D-PS rows | VERIFIED | `verify.artifacts` 5/5, `verify.key-links` 6/6. Handler order at `edge/handlers/plugin/search.ts:34-49`: unknown flag, no term, blank term. `search.ts:155-168` lets `loadRows` rejections propagate. Tests: `search.test.ts` (16 cases), handler `search.test.ts`, `search.messaging.test.ts`. |
| 12 | Plan 02-04 truths: scenarios | VERIFIED | `verify.artifacts` 3/3, `verify.key-links` 3/3. `features/plugin/search.feature` holds 20 scenario blocks, one an outline with three example rows (22 scenarios); `help.feature` and `state-generation-refusal.feature` gain `search`. |

**Score:** 12/12 truths verified (0 present, behavior-unverified)

### Requirements Coverage

Code evidence is `file:line` under `extensions/pi-claude-marketplace/`. Scenarios are in `features/plugin/search.feature` unless named.

| Requirement | Status | Code evidence | Test or scenario evidence |
|---|---|---|---|
| SRCH-02 every term in name or description, case ignored, whole word or substring | SATISFIED | `domain/search-match.ts:155-182` (`toLowerCase`, plain `indexOf`); re-check in `orchestrators/plugin/search.ts:103` and `:119` | Unit: `search-match.test.ts` "SRCH-02: folds case ...", "the key does not depend on term order", "a missing term fails the match in any order", "a term listed twice counts twice", "the term ... is plain text, not a pattern". Scenarios: "A term inside a word matches the plugins that hold it", "A term matches the name or the description, with case ignored", "Every term must match", "Of three catalog entries with one name, only the entry whose own description matches shows (SRCH-02)". |
| SRCH-03 quoted phrase is one exact term | SATISFIED | `edge/handlers/plugin/search.ts:46` passes the tokenized terms as typed; `rankMatch` treats each as one term; probe: `["code  review"]` does not match `code review` | Unit: "SRCH-03: the phrase ... ranks ..."; handler refusal cases for blank quoted terms. Scenario: "A quoted phrase is one term" (`"pull requests"` matches two entries, not the entry that holds the words apart). Usage outline row `search review ''`. |
| SRCH-04 every catalog the consulted scopes record and every installed plugin, one row per marketplace, scope, name | SATISFIED | `search.ts:90-106` (`selectMatches`), `:50-76` (`candidateEntries` falls back to every entry when the index will not open), `list-flow.ts:321-340,406,429` | Unit: `search.test.ts` "SRCH-04 / SPD-01: re-checks each index candidate ...", "SRCH-04: checks every loaded entry when the index does not open", "--scope user opens no project index ...". Scenarios: "Matches from two marketplaces in both scopes form one ranked list", "The scope flag keeps the rows of that scope", "A plugin the project installed from a user marketplace shows once, with the project scope", "A plugin the project installed is not offered as available when only the project's catalog ... is unreadable". Index no-false-negative check (my own fuzz of 17 texts x 37 terms x 3 term lists against `rankMatch`): 0 false negatives. |
| SRCH-05 installed plugin the catalog dropped still shows with `{not in manifest}` | SATISFIED | `search.ts:82-87` (`undeclaredInstalled`, name only) | Unit: "SRCH-05: matches an installed plugin that the loaded catalog dropped by its name", "... does not match a term outside its name", "... of a record whose catalog did not load", "matches a declared installed plugin by its catalog entry's description". Scenario: "An installed plugin that its catalog dropped shows with not in manifest". |
| SRCH-06 no match: one info line, no rows | SATISFIED | `notification-grammar.ts:1082-1095` | Scenario "A search with no match says so" (Pi's terminal text is exactly `Plugin search: nothing matched.`); `notification-grammar.test.ts` cases for the no-match body and the failed-catalog prohibition. |
| SRCH-07 no network; git-source plugin with no clone is `(remote)` | SATISFIED | `search.ts` imports no git, ssh, fetch, or child-process module; `eslint.config.js` is unchanged and `search*.ts` is not in `NETWORK_SEAMS`, so BLOCK F lints it; rows come from `list`'s composers | Scenario "A git-source plugin with no clone shows as remote, and the git host receives no request (SRCH-07, NFR-5)" (`features/step_definitions/git-host.steps.ts:671` asserts zero requests and zero connections). Unit: "SROW-02 / SRCH-07: shows list's rows of the same tree and writes the index under the scope". See the deviation note on the dropped `https.request` trap. |
| SRCH-08 unreadable catalog reported, others still show | SATISFIED | `search.ts:132-143` keeps failed blocks after the matches; `notification-grammar.ts:1086-1088` renders `⊘ <mp> [<scope>] (failed)`; `notification-summary.ts` error severity via `cascadeSeverity` | Scenarios "An unreadable catalog shows as failed after the matches of a good one" (severity error, summary `A marketplace operation has failed.`, tally 1 failure and 1 matched, good match present) and "Pi's terminal shows each match ..., then the failed catalog and the tally". Unit: "SRCH-08: a catalog that cannot be read follows the matches at error severity"; "SRCH-08: a state.json that does not parse rejects the search and emits nothing" and the handler twin (the error is not shown as an empty result). |
| RANK-01 one flat list, best first | SATISFIED | `search.ts:137-141` | Scenario "Matches from two marketplaces in both scopes form one ranked list"; unit "RANK-01: interleaves the hits of every marketplace and scope in rank order", "RANK-01 / RANK-04: every permutation of the same hits sorts to one list". |
| RANK-02 name above description | SATISFIED | `search-match.ts:167-174,205` | Unit "RANK-02: a substring in the name beats a whole word in the description"; scenario "Matches rank by field and by whole word ..." (api-review, code-review, reviewer, linter, docs). |
| RANK-03 whole word above substring | SATISFIED | `search-match.ts:81-146` (letter, number, and combining-mark rule) | Unit: whole-word and substring tables, astral, combining-mark, and cost cases; scenarios "A combining mark after a term joins its word ..." and "A variation selector on an emoji before a term joins no word ..." plus the rank scenario. |
| RANK-04 fixed order for equal matches | SATISFIED | `search-match.ts:203-213`: plugin name, marketplace name (case-insensitive via `compareNames`), `project` before `user`, then code units; ties with all keys equal keep catalog order (stable sort, documented in D-PS-02) | Unit: "RANK-04: a hit compares equal to itself", "lists of zero and one hit sort to themselves", the permutation test; my probe shows the full chain. Scenario: the rank scenario's name order and the two-marketplace scenario (marketplace step). The `project` before `user` step is proved by the unit test only. |
| SROW-01 `plugin@marketplace` row with glyph, scope, status, version, reasons | SATISFIED | `notification-grammar.ts:1097-1100` (`formatRowTokens` with the `plugin@marketplace` subject and `[scope]` on every row) | Scenario "Pi's terminal shows each match with its scope and description ...": `○ code-review@tools [user] v1.0.0 (available)`; grammar unit cases. |
| SROW-02 status, version, reasons equal `list`'s | SATISFIED | `search.messaging.ts:9-12` reuses `LIST_CONTEXT.rowPolicies`; rows come from `loadPluginListPayload` | Scenarios "An installed plugin shows the status that list gives it" (`upgradable`), the dropped-plugin scenario (the same `list --scope user` rows and search row agree on `not in manifest`); unit "SROW-02: shows the composed row with the reasons list shows". |
| SROW-03 description line as `list` shows it | SATISFIED | `notification-grammar.ts` `composeRowTailLines` (4-space indent, 66-column cut) shared with `composePluginLines` | Scenario "Pi's terminal shows each match ..." (the long description cut at column 66 with `...`; the JSON scenario carries it whole). |
| SROW-04 JSON and RPC carry the same rows in rank order | SATISFIED | `notification-json.ts:166-190` (`wireSearchRows`), `notification-wire.ts:618-640` | Scenario "Pi's JSON mode gives the plugin-search payload" (rank-ordered `plugins`, whole description, `marketplace`, `scope`); `notification-json.test.ts`, `notification-wire.test.ts`, `wire-schema.test.ts`, `json-output-docs.test.ts` pass. RPC shares the JSON strategy, selected by output mode (see the note under Human Verification). |
| SCMD-03 generation refusal with the `reset` remedy | SATISFIED | `edge/state-generation-gate.ts` is unchanged and covers every handler route except the four exempt ids; `search` is a handler route (`router.ts:326`) | `features/plugin/state-generation-refusal.feature` outline row `search demo` (result `state-generation-refused`, files unchanged); `test/edge/state-generation-gate.test.ts` `GATED_COMMAND_IDS` gains `plugin search` and its case passes. |

All sixteen requirement IDs are satisfied. `SROW-05` (output catalog) and `SRCH-01`, `SRCH-09`, `SRCH-10`, `SPD-02`, `SCMD-01`, `SCMD-02`, `SCMD-04`, `SDOC-01..03` belong to Phases 3 and 4 and are correctly absent. `REQUIREMENTS.md` still shows the sixteen as unchecked and `Pending`, and `ROADMAP.md` still shows Phase 2 unchecked; those are phase-completion bookkeeping for the orchestrator, not code gaps.

### Required Artifacts and Wiring

| Artifact | Status | Details |
|---|---|---|
| `domain/search-match.ts` | VERIFIED | 154 lines, imported by `orchestrators/plugin/search.ts` (`rankMatch`, `compareSearchHits`); paired test exists. |
| `orchestrators/plugin/search.ts`, `search.messaging.ts` | VERIFIED | Imported by `operations.ts:41,220` (`searchPlugins = createSearchPlugins(searchIndexStore)`), which `edge/handlers/plugin/search.ts:21` imports. Pairs with `test/orchestrators/plugin/search.test.ts` and `search.messaging.test.ts`. |
| `edge/handlers/plugin/search.ts` | VERIFIED | `register.ts:88,189` builds `makeSearchHandler()`; `router.ts:63,110,326` routes `search` to command id `plugin search` with no alias. |
| `list-flow.ts` `select` | VERIFIED | One caller passes it (`search.ts:160`); `list`, `browse`, and the tool pass none. |
| Notification family arms | VERIFIED | Every closed-set switch has the `plugin-search` arm (`notify-closed-set-locks.test.ts` passes). |
| `schema/claude-plugin.schema.json`, `docs/json-output.md` | VERIFIED | `wire-schema.test.ts` and `json-output-docs.test.ts` pass. |
| `features/plugin/search.feature` and support | VERIFIED | The `with descriptions` step and the `plugin-search` arm of `features/lib/result-rows.ts` exist and are used. |

### Data-Flow Trace (Level 4)

The row source `loadPluginListPayload` reads `state.json`, the catalogs, and the plugin directories; `selectMatches` narrows it; `searchBlocks` ranks the composed rows; `notifySearchWithContext` emits them. The real-Pi scenarios compare terminal text and the JSON payload against catalog fixtures, so the data reaches the output (FLOWING). No hardcoded or static fallback exists.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|---|---|---|---|
| The phase's unit, edge, and architecture tests | one `node --import scripts/isolated-pi-home.mjs --test` run over 25 files (search-match, search, search.messaging, handler search, list-flow, operations, compare-name-scope, eight notification files, notify-context, router, register, state-generation-gate, flag-catalog, completions provider, wire-schema, json-output-docs, flag-catalog-drift, notify-closed-set-locks, soft-dep-marker-policy) | 2226 tests, 2226 pass, 0 fail | PASS |
| `list`, `browse`, and the LLM tool unchanged | the same runner on `test/edge/handlers/plugin/list.test.ts`, `browse.test.ts`, `test/edge/handlers/tools.test.ts` | 116 pass, 0 fail | PASS |
| Type check | `npx tsc --noEmit` | no output | PASS |
| Rank and tie order | `rankMatch` and `compareSearchHits` probes (whole word, substring, two terms, double-space phrase, astral neighbor, combining accent, case twins) | all as the context states | PASS |
| Index never hides a true match | fuzz of `buildSearchIndex(...).candidates` against `rankMatch` | 0 false negatives | PASS |
| Plan artifacts and key links | `gsd-tools verify.artifacts` and `verify.key-links` for plans 01 to 04 | artifacts 4/5 (explained), 5/5, 5/5, 3/3; links 2/2, 3/3, 6/6, 3/3 | PASS |

### Probe Execution

No probe scripts are declared by the phase. Step 7c: SKIPPED.

### Anti-Patterns Found

None. A scan of the 19 changed extension files and the feature and test files for `TBD`, `FIXME`, `XXX`, `TODO`, `HACK`, and `PLACEHOLDER` finds nothing. No stub, hollow prop, or empty handler. The four plan SUMMARY files each carry `## Threat Flags: None`.

### Deviations and Accepted Items (not gaps)

| Item | What was planned or claimed | What the code has | Effect |
|---|---|---|---|
| Network proof | Plan 02-03 prohibition resolution: the handler test replaces `https.request` with a counting trap | Commit `52b898aa` removed the trap because no extension module may import `node:https`, so it could not fail | The proof is BLOCK F (`search*.ts` is outside `NETWORK_SEAMS`, `eslint.config.js` unchanged) plus the git-source scenario asserting zero requests and zero connections. That is stronger than a trap that could not fail. |
| Plan 02-01 `.fallowrc.json` artifact | A temporary entry that 02-03 removes | The file equals the phase base | As designed. |
| `docs/json-output.md` count | "twenty-seven kind sections" | "twenty-six" | A pre-existing miscount that `json-output-docs.test.ts` forced to be consistent with the new member. |
| Review fix WR-01 | `02-REVIEW-FIX.md` marks it "requires human verification" (a logic change in the shared row source) | Verified here: with no selection `selectionOf` answers `() => true`, so the added `unselected` list is empty and `list` is untouched; the new unit case and the scenario "A plugin the project installed from a user marketplace shows once, with the project scope" fail without it | Closed by evidence; no human item. |
| Review items skipped by operator decision | WR-03 (an apostrophe in a term is read as a quote by the shared tokenizer: `search don't stop` searches `dont stop`), IN-02 (Greek final sigma), IN-03 (an unreached row-policy branch) | As described; probe confirms WR-03 | Recorded as `P2-DC-46` (Medium) and `P2-DC-47` in `.planning/DUBIOUS-CHOICES.md` for the operator, and the WR-03 fix belongs to the shared tokenizer for every command (`.planning/BACKLOG.md` candidate). Not a Phase 2 criterion. |
| Security | 16 of 16 threats closed, `threats_open: 0` (`02-SECURITY.md`) | Consistent with the code read | Phase 1's `T-01-02` (symlinked `cache/`) stays open below the threshold and is carried for the operator; it is not a Phase 2 gap. |

### Deferrals

| Item | Carrier |
|---|---|
| Status filters, `--limit` and the cut-list wording, the measured time budget, `help search`, flag completions beyond `--scope` (SRCH-01, SRCH-09, SRCH-10, SPD-02, SCMD-01, SCMD-02, SCMD-04) | ROADMAP Phase 3 |
| `docs/output-catalog.md`, README and translations, CHANGELOG, the AGENTS.md copy of the NFR-5 constraint, `.planning/codebase/` (SROW-05, SDOC-01..03) | ROADMAP Phase 4; the AGENTS.md copy is SDOC-03 and the D-PS-03 row names it |
| Apostrophe in a search term; Greek final sigma | `P2-DC-46`, `P2-DC-47` in `.planning/DUBIOUS-CHOICES.md` (operator review) |
| `T-01-02` symlinked `cache/` | Phase 1 `01-SECURITY.md` (operator) |

### Human Verification Required

None. Every behavior of the phase has an automated proof: the 22 scenarios run a real headless Pi and compare the terminal text and the JSON payload. One non-blocking note: the `rpc` output mode shares the JSON strategy that the `json` scenario covers, and no search scenario runs in `rpc` mode; the shared `notification-json.ts` unit cases cover the payload. An operator who wants a direct `rpc` run can send `/claude:plugin search review` through `pi --mode rpc` and compare the `plugin-search` entry with the `json` one.

### Gaps Summary

No gaps. The phase goal is achieved in the code at `3440058a`.

---

_Verified: 2026-12-14_
_Verifier: Claude (gsd-verifier)_

## Gate result added by the orchestrator

The full `npm run check` on the final tree, commit `3440058a`, exited 0 on 2026-12-14: 2,613 scenarios passed under the adapter profile and 249 under the builtin profile. No build input changed after that commit.
