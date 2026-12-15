---
phase: 05-plain-scan-and-match-fields
fixed_at: 2026-12-15T00:00:00Z
review_path: .planning/phases/05-plain-scan-and-match-fields/05-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 5: Code Review Fix Report

**Fixed at:** 2026-12-15
**Source review:** `.planning/phases/05-plain-scan-and-match-fields/05-REVIEW.md`
**Iteration:** 1
**Where it ran:** in this worktree (`features/plugin-search`), with no separate fix worktree. Every check below ran here, so a reader can rerun it from this tree.

**Summary:**

- Findings in scope: 5 (2 warnings, 3 info, all in the fix brief)
- Fixed: 5
- Skipped: 0

## Fixed Issues

### WR-02: One non-string `displayName` failed the whole catalog

**Commit:** `25c9a12c` fix(catalog): set aside one entry whose display name is not text

**Files modified:** `extensions/pi-claude-marketplace/domain/manifest.ts`, `extensions/pi-claude-marketplace/domain/plugin-resolver.ts` (two comment references), `test/domain/manifest.test.ts`, `test/domain/plugin-resolver.test.ts` (one comment reference), `features/plugin/search.feature`, `test/architecture/partial-vocabulary-guard.test.ts`

**Applied fix:**

- `normalizeDependencyEntries` is now `isolateInvalidEntries`. A new helper, `isolatedEntry`, also sets aside an entry whose `displayName` is present and is not a string, `null` included. It uses the same stub (`{ name, source: { source: "unsupported" } }`), writes a debug-log line that names the field, and drops an entry with no name. The stub keeps `dependencies` only when they are the defect. The doc of the loader, the `comparisonJson` doc, and the two references in `domain/plugin-resolver.ts` name the new function.
- `PLUGIN_ENTRY_SCHEMA` still declares `displayName` as optional text. No other field changed.
- The search scenario now reads: `tools` lists `code-review` and `review-bot`, and `review-bot` has `"displayName": 1`. The search shows `code-review` as available and `review-bot` as `(unavailable) {unsupported source}`, the row that `list` shows, and `Plugin search: 2 matched`.
- New manifest tests: a display name of `42`, of `null`, an entry with no name, a good entry beside a bad one (whose stub drops its valid dependencies), and an entry with a bad display name and invalid dependencies (the stub keeps the dependencies). Two schema rows cover a catalog entry that is not an object (`42`, `null`). The refactor moved that branch, so the rows keep direct coverage at 100%.

**Proof:**

- Without the fix (the `HEAD` `manifest.ts` restored for one run), the new scenario fails and shows `⊘ tools [user] (failed)` and `Plugin search: 1 failure`. With the fix, it passes.
- A probe feature in the scratchpad (not committed) ran `list`, `info`, and `install` for a bad display name and for bad dependencies. With a bad display name, all three show `⊘ bad (unavailable) {unsupported source}` and make no claim about dependencies. With bad dependencies, `list` and `info` show the same row, and `install` shows `(failed) {invalid manifest}` with `declares an unusable dependency (dependencies.0: Invalid input)`.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/manifest.ts`: rc=0.

### WR-01: Two entries with one name and one description shared the first entry's display name

**Commit:** `a810626c` fix(search): rank entries of one name and description alike

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`, `test/orchestrators/plugin/search.test.ts`, `features/plugin/search.feature`

**Applied fix:** The brief's suggested rule. Both passes record every candidate's display name in a `Map<key, Set<string>>` under the key (scope, marketplace, name, description), through one function, `recordDisplayNames`. One function, `bestHit`, ranks a candidate or a composed row with each display name under its key and keeps the best hit. The first pass now ranks after the row source has named every candidate, so it sees every display name under a key. So two entries that share a key match and rank alike in both passes, and the count and the cut agree with the rows. A row still carries no display name, so the JSON output does not change.

**Tests:**

- The test that expected the false row is now one of two data rows: "a display-name match of the first / the second shows and counts both rows". Each expects both rows, `2 matched`, and the selection `{deploy}`.
- The four reproductions from the review: the catalog `deploy` v1 `Deployer`, `deploy` v2 `Review Deployer`, `alpha`, `beta` (`code review`), with a limit of 20 (4 rows, `4 matched`) and a limit of 2 (both `deploy` rows, `4 matched, 2 not shown`). The two-entry case covers both display-name orders.
- A test that two matching display names rank with the better one: `deploy` sorts above `alpha`. If the code took the last display name, `deploy` would tie `alpha` and sort after it by name.
- A new scenario. AGENTS.md asks for one for a change that a user can see. `Of two entries with one name and one description, a match through the display name of the second shows and counts both (SMF-01)` checks the JSON result: 3 rows and `tally success count 3`.

**Proof:**

- With the `HEAD` `search.ts` restored for one run, three of the new unit tests fail: the order where the second display name matches, and both limit rows. The order where the first display name matches passed before too, because the old code showed both rows. That outcome is now correct by the rule. The new scenario also fails, with `tally success count` 1 against the expected 3.
- `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`: rc=0.
- `test/live-uat/search-timing.mjs` (sandbox under `tmp/pi-uat/search-timing`, removed after the run): every budget met. Later searches: `quartz relay` median 45.6 ms (budget 150), `zzqxj` 23.0 ms (150), `e` 91.4 ms (300), `quartz relay --available` 40.9 ms (300).

### IN-02: `select` passed `mpRecord` and `manifest`, which nothing read

**Commit:** `49024031` refactor(list): drop the unread record and catalog from select

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts`, `test/orchestrators/plugin/list-flow.test.ts`, `test/orchestrators/plugin/search.test.ts`

**Applied fix:** I traced the readers first. The only production caller of `select` is `orchestrators/plugin/search.ts`, and it reads `pluginScope`, `mpName`, and `candidates`. The other `select:` names in the tree belong to other interfaces (marketplace add and update, the submodule step). So both fields left the input type, its doc comment, and `selectionOf`. In the list-flow tests, the selection double recorded the two fields. It now records each call's `candidates`, so the fold tests still tell the project clone's call (`alpha`, installed) apart from the user call (`beta`, not installed). The `recordedMarketplace` helper went with them. In the search test double, `mpRecord: recordOf(seeded)` and `manifest: seeded.manifest` are gone. `recordOf`, `installedRecord`, and `manifestPathOf` were used only for that, and by the one real-tree seed, which now writes its record inline.

**Proof:** `npx tsc --noEmit -p tsconfig.json` rc=0. `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts` rc=0. The search unit tests pass (46).

### IN-03: The display-name scenario passed even when a display name ranked as a description

**Commit:** `0f82a247` test(search): make the display-name scenario prove its rank

**Files modified:** `features/plugin/search.feature`

**Applied fix:** The plugin found by its display name is now `zeta-deploy`, which sorts after the description match `lint` by name. Only a name-class rank puts it before `lint`.

**Proof:** For one run, `termRank` in `domain/search-match.ts` was changed to match the display name as part of the description. The scenario then failed and showed `zeta-deploy` after `lint`. The source was then restored, and `git status` showed no change to it.

### IN-01: The third rank number holds only for one term (records)

**Commit:** `51da90f9` docs(planning): record how search treats display names and ranks

**Files modified:** `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`

**Applied fix:** No code change, as the finding allows.

- In D-PS-11, the rank clause now says that for one term, a match through the marketplace name alone sorts below a description match. For several terms, name matches and whole-word matches still compare first, so a plugin with more whole-word matches can sort above one whose terms all match its own text.
- D-PS-02 and the "Target features" ranking bullet say "for one term" in the same place.
- In D-PS-11, the display-name clause now says that only the entry is set aside, or dropped when it has no name, as in Claude Code 2.1.322.
- In D-PS-11, the two-entries clause now states the WR-01 rule.
- The status column of D-PS-11 records the amendment.
- `ARCHITECTURE.md` (the search layer bullet and request-path steps 2 and 4) now describes the display names that both passes record.

**Checked and left unchanged:** `README.md`, `README.es.md`, `CHANGELOG.md`, `docs/json-output.md`, `docs/output-catalog.md`, and the rest of `.planning/codebase/`. They name the four match fields only and make none of the three corrected statements. `docs/research/parity-gaps/core.md` (CORE-10) is a dated research note about showing `displayName`, so I left it as it is.

## Deviations from the brief

1. **"Change the schema test that pins the old result."** No schema test pinned the catalog failure. The only display-name schema tests are in `test/domain/components/plugin.test.ts`: an entry validator row that rejects `displayName: 1`, and a `@ts-expect-error`. Both still state the entry schema, which the brief keeps, so they stay. The scenario was the pin of the old result, and it changed.
2. **`test/architecture/partial-vocabulary-guard.test.ts`:** `maskUpstreamSourceSentinel` used `replace`, which masked only the first `source: { source: "unsupported" }` in `test/domain/manifest.test.ts`. The new tests spell the stub more than once, so the guard failed in the commit hook. It now uses `replaceAll`, so it still masks only that exact sentinel in the same two files.
3. **Extra tests beyond the brief:** the two schema rows for entries that are not objects (direct coverage), the test that keeps invalid dependencies on a stub, the best-of-two display names test (direct coverage of the comparison branch), and the WR-01 scenario (AGENTS.md "Behavioral tests").
4. **The WR-01 scenario checks the JSON result, not pi's terminal.** In a full-feature run, the terminal capture showed only one of two identical `deploy` rows, but it showed both when the scenario ran alone. A probe run showed both rows every time. So the scenario uses the result fields and the plugins table, as the earlier "three entries with one name" scenario does.
5. **Fallow health:** the first version of `isolateInvalidEntries` had cognitive complexity 16 (limit 15), and the commit hook refused it. The per-entry work moved into `isolatedEntry`.
6. **A commit attempt that failed for an outside reason:** the first `git commit` of WR-01 passed the pre-commit stage. Then pre-commit's stash restore failed on an `index.lock` held by another process, and no commit was made. Before the retry, I copied the unstaged IN-02 edits to the scratchpad and reset those two files to `HEAD`. The retry went through, and the edits were then copied back. No `git stash` was used.

## Checks run (all in this worktree, under `scripts/isolated-pi-home.mjs` or the cucumber world's temporary home)

| Check | Exit code |
| --- | --- |
| `npx cucumber-js --profile adapter features/plugin/search.feature` (final tree, 54 scenarios) | 0 |
| `node --import scripts/isolated-pi-home.mjs --test` on `test/domain/manifest.test.ts`, `test/orchestrators/plugin/search.test.ts`, `test/domain/plugin-resolver.test.ts`, `test/architecture/partial-vocabulary-guard.test.ts` (364 tests) | 0 |
| `npm run test:coverage:direct -- extensions/pi-claude-marketplace/domain/manifest.ts` | 0 |
| `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/search.ts` | 0 |
| `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts` | 0 |
| `npx tsc --noEmit -p tsconfig.json` | 0 |
| `test/live-uat/search-timing.mjs` | 0 |
| The commit hook (`npm run check:commit`) on each of the five commits | 0 |

**Not run:** `npm run check` (the orchestrator runs it). The `builtin` cucumber profile: none of the changed scenarios is an MCP scenario, so that profile does not select them. The rest of the cucumber suite.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

---

_Fixed: 2026-12-15_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_

## After the second review

The second review (`05-REVIEW-2.md`) found one blocker and two warnings in these fixes. The orchestrator fixed them.

- **B-1:** the entry stub for a bad display name is taken out. `domain/manifest.ts`, `domain/plugin-resolver.ts`, and their tests are again as before the WR-02 fix. The entry schema accepts any `displayName`, and `list`'s candidates carry it only when it is text. So WR-02 stays fixed, because the catalog loads, and no other command changes. The scenario shows that the entry still matches by its name.
- **W-1:** the rule for two entries that share one name and one description stays, and it is logged for the maintainer (P5-DC-08). Each key is now ranked once, which removes the cost that the security audit measured (F-05-01).
- **W-2:** the comment it names went with the stub. The wider parity question is backlog entry ENTRYSTUB-01.
