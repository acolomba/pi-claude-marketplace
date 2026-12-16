---
phase: 05-plain-scan-and-match-fields
verified: 2026-12-15T13:45:00Z
status: human_needed
score: 5/5 must-haves verified
covered_files:
  - ".planning/phases/05-plain-scan-and-match-fields/05-01-PLAN.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-01-SUMMARY.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-02-PLAN.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-02-SUMMARY.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-03-PLAN.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-03-SUMMARY.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-04-PLAN.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-04-SUMMARY.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-05-PLAN.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-05-SUMMARY.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-06-PLAN.md"
  - ".planning/phases/05-plain-scan-and-match-fields/05-06-SUMMARY.md"
  - "extensions/pi-claude-marketplace/domain/components/plugin.ts"
  - "extensions/pi-claude-marketplace/domain/search-match.ts"
  - "extensions/pi-claude-marketplace/edge/handlers/plugin/search.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts"
  - "extensions/pi-claude-marketplace/orchestrators/plugin/search.ts"
  - "features/plugin/search.feature"
  - "package-lock.json"
  - "package.json"
covered_digest: "v4:sha256:b0ff68502fdf31f668108a4c9e6cb49d760f5bcd26c499fe9992b14a547c650c"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Decide whether two catalog entries that share a plugin name and a description should share their display names (D-PS-11, P5-DC-08)"
    expected: "Either the maintainer accepts the rule as recorded (both rows show when the display name of either entry matches), or the maintainer asks for each row to match by its own entry's display name, which needs an internal display-name field on a composed row (backlog DISPLAYNAME-01)"
    why_human: "D-PS-11 is a maintainer-locked row. The fix round amended it, on the run's own authority, to say that two entries of one name and one description rank alike. Review 2 (WR-01) showed this can show a row whose own name, display name, and description do not hold the term, and it can push a real match out under --limit. No test can settle whether that edge is acceptable."
---

# Phase 5: Plain Scan and Match Fields Verification Report

**Phase Goal:** A search finds its matches by scanning the entries of each catalog, with no index file and no search library, prints the same results as before, and also matches a term against a plugin's display name and its marketplace's name.
**Verified:** 2026-12-15, at HEAD `2f8adcde`
**Status:** human_needed
**Re-verification:** No, initial verification

## Goal Achievement

### Observable Truths (ROADMAP success criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | `package.json` and `package-lock.json` do not list `minisearch`, no module imports it, and no command reads, writes, or removes a search index file (SCAN-01) | VERIFIED | `git diff d2b49fa2 HEAD -- package.json package-lock.json` removes only the `minisearch` entries. `git ls-files` shows no `search-index*` file outside `.planning/phases/01-search-index/`. `git grep -i "minisearch\|search-index\|searchIndex\|SearchIndex"` over `extensions`, `test`, `features`, `scripts`, configs, `docs`, READMEs, CHANGELOG, `AGENTS.md`, and `.planning/codebase/` finds only the git-submodule `searchIndex` port (an unrelated name), one test title and fixture that proves a leftover `cache/search/tools.json` stays untouched, and `agents-index` text. `git grep dropMarketplace` hits are the completion cache, not a search index. `persistence/`, `orchestrators/marketplace/`, and `orchestrators/reset/` contain no search code. |
| 2 | Every search scenario and unit test of Phases 2 and 3 still passes with its rows, order, and counts unchanged (SCAN-02) | VERIFIED | Probe over random catalogs (below): 4,800 searches give byte-identical output from the old tree (with MiniSearch and its index files) and the new tree. Unit files run here: 366 tests pass. The diff of `features/plugin/search.feature` against `d2b49fa2` removes no expectation: only four scenario tags (SIDX to SCAN) and the old help line change. |
| 3 | A term longer than the limit is refused with a usage error and the usage text, and a scenario shows it (SCAN-03) | VERIFIED | `edge/handlers/plugin/search.ts`: `Array.from(term).length > 256` counts code points. The check is last in the handler's order and runs before `searchPlugins` is called, so no catalog is read. Handler tests (run here, 165 pass) cover 257 letters, 257 astral characters, a quoted phrase, order against blank, unknown flag, and `--limit 0`, and accept 256 letters and 256 astral characters. The cucumber scenario passes and fails when the limit is mutated (below). |
| 4 | `search <term>` lists a plugin whose `displayName` holds the term, ranked with the name matches, and a plugin whose marketplace name holds the term, ranked below the description matches (SMF-01, SMF-02) | VERIFIED | `domain/search-match.ts`: `nameFieldMatch` takes the better class of name and display name; a marketplace-only match returns `NO_CREDIT` with `pluginFieldMatches` 0, and a description match has 1, so it sorts below for one term. Scenarios `SMF-01` (display name `zeta-deploy` sorts before the description match `lint`) and `SMF-02` pass here and fail under mutation. A non-text display name is not read: `PLUGIN_ENTRY_SCHEMA` takes `Type.Unknown()`, `list-flow.ts` passes it on only when `typeof === "string"`, and nothing else reads `displayName`. `domain/manifest.ts` and `domain/plugin-resolver.ts` are byte-equal to `d2b49fa2`. |
| 5 | D-PS-02 states the upstream filter as read on 2026-12-15, and a new row records the removal and reverses D-PS-01 (SMF-03) | VERIFIED | `.planning/PROJECT.md` D-PS-02 names the 2.1.322 binary, the date, the tested fields, and the two differences that stay (every term must match, and the ranking). D-PS-10 says "reverses D-PS-01"; D-PS-01 carries "Reversed by D-PS-10"; D-PS-11 and D-PS-12 record the fields and the cap. |

**Score:** 5/5 truths verified (0 present, behavior-unverified). One decision item stays for the maintainer (below).

### Hand checks asked for

**1. No code, dependency, test, or current document names the removed index.** Pass for code, dependencies, tests, `AGENTS.md`, `.planning/codebase/`, `README*.md`, `CHANGELOG.md`, `docs/`, and `.planning/PROJECT.md` (D-PS-01 row, D-PS-10, and history only). One residue, a warning: `.planning/ROADMAP.md` lines 85 to 96 ("Milestone rules") still say the new runtime dependency changes `package.json`, that `search` reads "the index files", and that "the index files sit under `<scopeRoot>/pi-claude-marketplace/`". These are Phase 1 rules left in force, not dated history. Planning only; no code or user document is affected. `node_modules/minisearch` exists in the worktree, as an untracked leftover of an earlier install; it is not a dependency.

**2. The scan gives the results of the old search (SCAN-02).** `/tmp/claude-1000/s/148827282301/scratchpad/p5verify/probe.mts` runs the real row source (`loadPluginListPayload`) over seeded `state.json` files and catalogs, once in a `git archive` of `d2b49fa2` (real MiniSearch index, node_modules linked) and once in this tree. Two runs, 12 seeds (seeds 101 to 112) with 25 random term sets each, over `{both scopes, project only}` x `{no filter, --installed, --available, --unavailable}` x `{limit 3, limit 20}`: 4,800 searches. Catalogs hold 0 to 39 plugins per marketplace, 1 to 2 marketplaces per scope in both scopes, about 20 percent installed, an installed plugin that its catalog dropped, a twin entry with the same name and another description, missing descriptions, upper-case and accented text, plugins whose directory is missing (`unavailable`), no `displayName`, and marketplace names (`qzxj01` and so on) that hold no letter of any term. Terms: whole words, substrings, one letter, upper case, quoted phrases with a space, and 1 to 3 terms per search (1,712 with more than one, 928 mixed case). Result: `cmp old12.json new12.json` is IDENTICAL, covering the notification text of every search: 2,204 "nothing matched", 1,949 row lists, and 647 cut lists with `not shown`. A first run (seeds 1 to 10) differed in 8 searches only because my probe named marketplaces `qzxp0` and `qzxu0`, and a term `p` matched `qzxp0`. The new tree added the matching row after the description matches, which is the SMF-02 rule at work and not a regression. I fixed the probe names and ran again.

**3. The limit is in code points and applies before any file is read.** Verified above (truth 3). The state-generation gate of the router (GEN-03, pre-existing, every command but reset, help, and reload) reads `state.json` of both scopes before any handler runs, as it does for the blank-term refusal; the handler itself and the catalogs are not read.

**4. Rank and non-text display names.** Verified above (truth 4). A non-text display name changes nothing in any command by construction: the entry schema already allowed unknown keys, the only readers are the `typeof` guard in `list-flow.ts` and the search (and only the search passes `select`), and the manifest loader and resolver are unchanged from before the phase. The scenario "An entry whose display name is not text still matches by its name, and its catalog still loads" passes.

**5. Documents.** README.md and README.es.md (lines 445 and 459), the CHANGELOG entry, `SEARCH_HELP`, `docs/output-catalog.md` (lines 630, 778 to 802, 870), and `.planning/codebase/ARCHITECTURE.md` (search bullets of the edge, orchestrator, and domain layers, and the Search request path) say what the code does: four fields, scan, no file written, the 256 cap, the refusal order, the rank of display name and marketplace name, and display names recorded in both passes. `.planning/codebase/TESTING.md` line 215 matches the timing script, which keeps its `first` and `changed` states without budgets. `docs/json-output.md` names the four fields and no index. None of README, CHANGELOG, or help mentions the 256 limit; the catalog does. That is an omission, not a false statement.

### Behavioral Spot-Checks (run here)

| Behavior | Command | Result | Status |
| --- | --- | --- | --- |
| Rank, cap, schema unit tests | `node --import scripts/isolated-pi-home.mjs --test test/domain/search-match.test.ts test/edge/handlers/plugin/search.test.ts test/domain/components/plugin.test.ts` | 165 pass, 0 fail | PASS |
| Search, list-flow, help unit tests | same, `test/orchestrators/plugin/search.test.ts test/orchestrators/plugin/list-flow.test.ts test/edge/handlers/plugin/help.test.ts` | 201 pass, 0 fail | PASS |
| New scenarios (adapter profile) | `npx cucumber-js --profile adapter features/plugin/search.feature --name "SMF\|SCAN-03"` | 5 scenarios, 44 steps, all pass | PASS |
| The scenarios fail without the change | Same command in a `git archive HEAD` copy with three mutations: marketplace-only match credited as a description match; display name not read; cap raised to 100,000 | 4 of 5 fail (SCAN-03, both display-name scenarios, SMF-02); the non-text display-name scenario still passes, as it should | PASS |
| Scan equals old index search | `probe.mts` old vs new, 4,800 searches | byte-identical | PASS |

### Required Artifacts

| Artifact | Expected | Status | Details |
| --- | --- | --- | --- |
| `domain/search-index.ts`, `persistence/search-index-io.ts`, their tests | removed | VERIFIED | not in `git ls-files` |
| `ScopedLocations.searchIndexFile`, refresh and drop calls | removed | VERIFIED | `git diff --stat d2b49fa2 HEAD` shows the deletions in `locations.ts`, `marketplace/{add,remove,update}.ts`, `plugin/update-flow.ts`, `reset/reset.ts`, `plugin/operations.ts`; no search hit remains in those directories |
| `domain/search-match.ts` | `rankMatch(terms, fields)`, third rank number | VERIFIED | read in full |
| `orchestrators/plugin/search.ts` | scan, display names recorded in both passes | VERIFIED | read in full; no import of `persistence/` or `platform/git` |
| `edge/handlers/plugin/search.ts` | 256 code-point cap, before any read | VERIFIED | read in full |
| `domain/components/plugin.ts` | optional `displayName` | VERIFIED | `Type.Optional(Type.Unknown())` |
| `features/plugin/search.feature` | scenarios for cap, display name, marketplace name | VERIFIED | 5 scenarios, run |

### Key Link Verification

| From | To | Via | Status |
| --- | --- | --- | --- |
| `plugin/operations.ts` | `createSearchPlugins()` | no store argument | WIRED |
| `plugin/search.ts` | `list-flow.ts` `select` hook | candidates carry `displayName` when it is text | WIRED |
| `plugin/search.ts` | `domain/search-match.ts` `rankMatch` / `compareSearchHits` | both passes, via `hitOfEachKey` | WIRED |
| `edge/handlers/plugin/search.ts` | `notifyUsageError` + `SEARCH_USAGE` | `termError` | WIRED |

### Requirements Coverage

| Requirement | Status | Evidence |
| --- | --- | --- |
| SCAN-01 | SATISFIED | truth 1 |
| SCAN-02 | SATISFIED | truth 2, probe |
| SCAN-03 | SATISFIED | truth 3 |
| SMF-01 | SATISFIED, with the item below | truth 4 |
| SMF-02 | SATISFIED | truth 4 |
| SMF-03 | SATISFIED | truth 5 |

No orphaned requirement: REQUIREMENTS.md maps exactly these six to Phase 5.

### Anti-Patterns Found

None blocking. No `TBD`, `FIXME`, or `XXX` in the files of the phase's code. Not run: `npm run check`, `tsc`, ESLint, fallow, the rest of the cucumber suite, the `builtin` profile (the orchestrator has `npm run check` running).

### Human Verification Required

#### 1. Two entries with one name and one description share their display names

**Test:** Read D-PS-11 (last two sentences) and P5-DC-08, then reproduce: a catalog with `deploy` v1.0.0 (display name `Deployer`, description `Ships builds`), `deploy` v2.0.0 (display name `Review Deployer`, same description), `alpha` and `beta` (description `code review`). `search review` shows `deploy` v1.0.0, and `4 matched`. With `--limit 2`, only the two `deploy` rows show, and `alpha` and `beta` are cut. Upstream's panel would show v2.0.0, `alpha`, and `beta`. The scenario "Of two entries with one name and one description, a match through the display name of the second shows and counts both" pins this result.
**Expected:** The maintainer either accepts the rule, or asks for per-row display names (backlog DISPLAYNAME-01 describes the carrier).
**Why human:** The row is maintainer-locked and the run amended it. The edge needs two catalog entries that share a name and a description, so it is rare, and the count and the cut agree with the rows shown. The roadmap criteria hold either way.

### Gaps Summary

No gap blocks the roadmap goal. All five success criteria hold in the code and in tests that ran here; the scan equals the old index search over 4,800 random searches. Open items: the decision above, and the stale "Milestone rules" text in `.planning/ROADMAP.md` (warning, planning only).

---

_Verified: 2026-12-15_
_Verifier: Claude (gsd-verifier)_

## Note of 2026-12-16

Phase 6 added the status cache under the search. Files that this report covers changed after it, and it was not repeated. The behavior that is still in force was checked on the final code by the Phase 6 verification, the integration check of the milestone audit, and `npm run check`.
