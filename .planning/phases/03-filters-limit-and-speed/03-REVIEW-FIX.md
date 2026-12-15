---
phase: 03-filters-limit-and-speed
fixed_at: 2026-12-14T23:55:00Z
review_path: .planning/phases/03-filters-limit-and-speed/03-REVIEW.md
iteration: 1
pass: 1
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Phase 3: Code Review Fix Report

**Fixed at:** 2026-12-14T23:55:00Z
**Source review:** .planning/phases/03-filters-limit-and-speed/03-REVIEW.md
**Pass:** 1

**Summary:**

- Findings in scope: 7 (1 critical, 1 warning, 5 info)
- Fixed: 7
- Skipped: 0

**Where verification ran:** in the main checkout of the `features/plugin-search` worktree. No separate worktree was made. The full `npm run check` was not run; each commit ran the focused checks below and the pre-commit hook (`npm run check:commit`).

## Fixed Issues

### CR-01: `firstHits` is quadratic in the limit

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`, `test/orchestrators/plugin/search.test.ts`
**Commit:** 8ea22cb8 (`perf(search): keep the best hits by binary search, not a linear scan`)

**What changed:** when the limit is at least the hit count, `firstHits` sorts every hit with `compareSearchHits` (a stable sort). Otherwise it keeps the best `limit` hits as before, but a new private helper, `placeOf`, finds each kept hit's place by binary search: the first kept hit that sorts after it, so a hit follows the hits it ties with. A hit that does not sort before the last kept hit still costs one comparison. Five new unit cases (one per limit: 3, 4, 6, 7, and 1e20 of 6 matches) pin the chosen names and the shown order. The catalog has two name matches, three description matches of equal rank, and one name in two catalog entries. The limit-4 case cuts between the two entries of that name.

**How verified:**

- A property check (a copy of the reviewer's script, adapted to extract both functions and strip their types) compared `firstHits` with `[...hits].sort(compareSearchHits).slice(0, limit)` on 20,000 random lists with duplicate keys, tied ranks, and names that differ only in case. Limits: 1, 2, 3, 5, 8, n - 1, n, n + 1, 1e20, and Infinity. Result: 195,175 cases, 0 mismatches. A mutant with a lower bound (`< 0` in place of `<= 0`) gave 7,433 mismatches, so the check discriminates.
- Timing, with the reviewer's script (the real `createSearchPlugins`, a fake row source, 5,000 not-installed hits of equal rank for `e`, seeded random order), three runs each, temp `PI_CODING_AGENT_DIR`:

  | Limit | Before (old code, this machine) | After the fix |
  | ----- | ------------------------------- | ------------- |
  | 20    | 79-98 ms                        | 55-105 ms     |
  | 100   | 304 ms                          | 116-123 ms    |
  | 500   | (review: 5232 ms)               | 229-293 ms    |
  | 5000  | (review: 77792 ms)              | 833-939 ms    |
  | 1e20  | (review: 76911 ms)              | 776-895 ms    |

  The full sort and cut that the cut replaced ran 664-718 ms at limits 20 and 500 and 884-916 ms at 5000 on this machine (the code was swapped in for the run and restored byte for byte). At a limit of 5000 or more, the fix runs that same full sort, so its time equals the old full sort. At limit 20 the time did not grow.
- `npx tsc --noEmit`, `npx eslint` on both files, `npx prettier --check`, `npm run fallow` (complexity included), and `npx fallow dupes`: all exit 0. `npm run test:coverage:direct -- extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`: 35 tests pass, branches 75/75, functions 28/28, lines 335/335.

### WR-01: No scenario shows the completions offering `search`

**Files modified:** `features/plugin/search.feature`
**Commit:** 5a55bbd4 (`test(search): show the search completion and where --limit may stand`)

**What changed:** the scenario "The completions offer the search command (SCMD-02)" sits before "Search completes its flags". It requests the completions for `sea` and compares the whole set: one suggestion, `search`, with the value `"search "` and no description.

**How verified:** it passes under the adapter profile. With `"search",` removed locally from `TOP_LEVEL_SUBCOMMANDS` in `edge/router.ts`, it fails: the actual set is empty, and the assertion shows the missing `search` row. The source was restored from a copy, and `git status` showed only the feature file changed. `npm run check:features` exits 0.

### IN-01: The docs say `matched` counts every match

**Files modified:** `docs/json-output.md`, `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`
**Commit:** 13cca276 (`docs: say what the search count means when a catalog changes`)

**What changed:** the `omitted` row of `docs/json-output.md` now says that `tally.success.count` counts every match the search found, and adds one sentence: if a catalog changes while a search runs, the search shows the rows it has, and the count can be lower. The comment on `omittedCount` names that case: the tally then counts the rows shown and the matches never chosen, and the count left out is never negative. mdformat realigned the table on the first pre-commit run.

**How verified:** no test pins the sentence. `test/architecture/json-output-docs.test.ts` checks only the structure of each row; it passes (121 tests) before and after the realignment. Pre-commit is clean on the second run.

### IN-02: The header of `search.ts` says the second pass composes only the rows shown

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/search.ts`
**Commit:** c68fa2e9 (`docs(search): correct two comments about search and its completions`)

**What changed:** the header now says that the second pass composes the rows of the chosen hits: only the rows shown when the filters do not depend on plugin files, else every match (SRCH-09, SRCH-10).

**How verified:** comment-only change. `npx eslint` exits 0, and pre-commit and the commit hook pass.

### IN-03: A completion provider comment says only `list` gets status filters

**Files modified:** `extensions/pi-claude-marketplace/edge/completions/provider.ts`
**Commit:** c68fa2e9 (same commit as IN-02)

**What changed:** branch 2b now says that a current token starting with `-` gets `--scope` plus the verb's catalog flags, and names `flagCompletions`. That function always starts with `--scope` and adds the verb's catalog entries.

**How verified:** comment-only change. `npx eslint` exits 0, and pre-commit and the commit hook pass.

### IN-04: `search-timing.mjs` checks containment in the parent only

**Files modified:** `test/live-uat/search-timing.mjs`
**Commit:** 07836dcd (`test(search): hold both timing processes inside the sandbox`)

**What changed:**

- `checkSandbox` refuses a `PI_CODING_AGENT_DIR` that is not absolute, before the `path.resolve` comparison. Both run before any `chdir`.
- A child also refuses unless the parent's `work/home` directory exists, beside `work` and `work/project`.
- A new `enterSandbox()` runs in the parent and in each child after `checkSandbox` and before the extension loads. It sets `PI_CODING_AGENT_DIR` to the resolved sandbox path, sets `HOME` to `work/home`, and moves into `work/project`. A child started by hand gets the sandbox HOME.
- The header's containment paragraph says so.

**How verified:**

- `node --check`: ok.
- The two refusal checks of the timing plan, run in bash exactly as written: unset (`REFUSED: PI_CODING_AGENT_DIR is unset.`) and a `mktemp -d` directory outside the sandbox (`REFUSED: PI_CODING_AGENT_DIR (/tmp/tmp.… -> /tmp/tmp.…) is not …/tmp/pi-uat/search-timing/agent.`). Both verify commands exit 0: exit 1, the message names the variable, and nothing was created.
- Two extra refusals, each leaving the agent dir empty and no `work` directory: a relative `tmp/pi-uat/search-timing/agent` (`is not an absolute path.`), and `--first-search-child` started by hand with no work directory (`the first-search child needs the parent's work directory …`).
- One full run with the plan's verify command: exit 0, every budget met. The 20 first-search children ran through the new child path. Medians (ms) against `03-MEASUREMENT.md`, which was not edited:

  | State   | Query                             | This run | Record  | Budget |
  | ------- | --------------------------------- | -------- | ------- | ------ |
  | later   | `search quartz relay`             | 38.4     | 38.9    | 150    |
  | later   | `search zzqxj`                    | 12.2     | 12.6    | 150    |
  | later   | `search e`                        | 138.5    | 151.2   | 300    |
  | later   | `search quartz relay --available` | 31.6     | 34.9    | 300    |
  | later   | `search e --available`            | 15170.5  | 14442.8 | -      |
  | first   | `search quartz relay`             | 295.4    | 285.7   | 500    |
  | changed | `search quartz relay`             | 669.1    | 677.3   | 1500   |

  The run was at commit c68fa2e9 (the CR-01 fix included), on the machine of the record (Intel Xeon E5-2680 x 28, 62.8 GiB, Linux 7.3.4-200.fc44.x86_64, Node v26.15.0). `tmp/pi-uat/search-timing` was removed afterwards.

### IN-05: Two `--limit` rules have unit coverage only

**Files modified:** `features/plugin/search.feature`
**Commit:** 5a55bbd4 (same commit as WR-01)

**What changed:** two scenarios, because one would prove two behaviors: "The limit flag may stand before the terms (SRCH-09)" runs `search --limit 2 review`, and "When the limit flag stands twice, the last one counts (SRCH-09)" runs `search review --limit 9 --limit 2`. Each expects the first two of five matches and `Plugin search: 5 matched, 3 not shown`.

**How verified:** both pass under the adapter profile. Two local breaks of `edge/handlers/plugin/search.ts`, each restored from a copy:

- `limitValues.at(-1)` changed to `.at(0)`: the last-wins scenario fails, showing five rows and `Plugin search: 5 matched`.
- `--limit` read only after a term (`token === LIMIT_FLAG && terms.length > 0`): one scenario fails, the before-the-terms one, which is the only new scenario with `--limit` before a term.

In each break the other new scenarios passed. `git status` then showed no source change.

## Decisions made

- CR-01: the binary search lives in a small private helper (`placeOf`), which keeps `firstHits` easy to read and well under the complexity limits. The unit cases go through `createSearchPlugins` and keep `firstHits` private. Through the public surface, two identical hits (one name in two catalog entries) cannot be told apart in the selection. So the cases pin the chosen names and the shown order, and the property check covers the arrival order of ties.
- WR-01 and IN-05 share one commit, because both add scenarios to `features/plugin/search.feature`. IN-02 and IN-03 share one commit, because both correct a comment.
- IN-04: the child also moves into the project directory, as the parent does, besides setting HOME.

---

_Fixed: 2026-12-14T23:55:00Z_
_Fixer: Claude (gsd-code-fixer)_
_Pass: 1_
