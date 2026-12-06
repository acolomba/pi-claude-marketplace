---
phase: 03-generation-stamp
plan: 08
subsystem: test-fixtures
tags: [state, generation, fixtures, gen-01, rmv-01]
status: complete
requires:
  - "STATE_SCHEMA_VERSION exported from persistence/state-io.ts"
provides:
  - "the marketplace orchestrator tests write, stub, and expect states of STATE_SCHEMA_VERSION with complete records and no legacy autoupdate member"
affects: [the flip, which can make loadState strict without touching these 9 files]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/03-generation-stamp/03-08-SUMMARY.md
  modified:
    - test/orchestrators/marketplace/add.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/orchestrators/marketplace/list.test.ts
    - test/orchestrators/marketplace/update.test.ts
    - test/orchestrators/marketplace/autoupdate.test.ts
    - test/orchestrators/marketplace/background-pass.test.ts
    - test/orchestrators/marketplace/info.test.ts
    - test/orchestrators/marketplace/remove.test.ts
decisions:
  - "A version a test uses only to make a scope unreadable (99 in list.test.ts and background-pass.test.ts) is now STATE_SCHEMA_VERSION + 1; the asserted message does not name the number, so no assertion changed."
  - "The two update.test.ts seed helpers stop writing a legacy autoupdate member on the marketplace record; the claude-plugins.json they write beside it already carries the value the orchestrators read."
  - "Two remaining matches of the acceptance grep are not state: a completion-cache file (add.test.ts:3225) and a schema-invalid local claude-plugins.json (autoupdate.test.ts:879). The conversion rule keeps both as they are."
requirements-completed: []
duration: about 1 h 15 min
completed: 2026-12-06
actuals:
  tokens: 2200
  tasks: 3
  commits: 3
plan_head_before: bbe1dabb0d1db4dcad4c3bd781888341007d063e
plan_head_after: 106f40ad
---

# Phase 3 Plan 08: Marketplace Fixtures Summary

**The marketplace orchestrator tests (add, shared, list, update, autoupdate, background-pass, info, remove) now write, stub, and expect `state.json` documents of `STATE_SCHEMA_VERSION` with complete records and no legacy `autoupdate` member, and all 777 of their tests pass under the strict-reader probe.**

GEN-01 and RMV-01 are advanced, not completed: the flip makes the reader strict in a later plan.

## Performance

- **Duration:** about 1 h 15 min
- **Tasks:** 3 of 3
- **Files:** 8 changed, 113 insertions, 96 deletions. `update.messaging.test.ts` is in the plan's list but writes no state of its own; it passed the probe unchanged.

## Task Commits

1. **Task 1: Stamp the marketplace add, shared, and list tests and prove the probe recipe** - `67b45b41`
2. **Task 2: Stamp the marketplace update, autoupdate, and background-pass tests** - `70cb0e6c`
3. **Task 3: Stamp the marketplace info and remove tests; probe the whole plan** - `106f40ad`

## What changed

- Every typed state these files save (`saveState`), every `loadState` stub, and every expected state of a `loadState` assertion names `STATE_SCHEMA_VERSION` instead of a literal 1, 2, or 3. The literal 1 states were all `saveState` calls in `update.test.ts`; `saveState` already validated them against the schema, so the records were complete and only the version changed.
- The two raw `state.json` fixtures (`add.test.ts` "keeps a committed path add successful when post-commit mirror seeding cannot reread its manifest", `info.test.ts` "a malformed stored marketplace record rejects without notifying or mutating files") already held complete records; only the version changed. The second one tests `normalizeStoredSource`, which stays in the reader, so it is not a migration test.
- `seedGithubMarketplace` and `seedPathMarketplace` in `update.test.ts` wrote a legacy `autoupdate` member on the marketplace record. The probe showed it: two tests ("drops a changed target after persistence and before its plugin cascade", "updateAllMarketplaces forwards the optional plugin cascade port") read the record back with `autoupdate: true`, because only the reader's D-13 scrub had removed it. The helpers no longer write it, and their comments no longer describe it.

## Strict probe

Recipe: `git archive HEAD` into a scratch copy, the plan's files copied over it, `node_modules` linked, and `persistence/state-io.ts` changed as the removal will (a non-object root fails schema validation, a `schemaVersion` other than `STATE_SCHEMA_VERSION` throws `StateGenerationError`, the parsed `marketplaces` member is used with no migration and nothing persists, `schemaVersion` is `Type.Literal(STATE_SCHEMA_VERSION)`, constant kept at 3).

- Before the change, over the 9 files: 292 of 777 tests failed (update 161, autoupdate 61, info 30, shared 22, list 16, add 1, remove 1), and `tsc` reported 17 errors in 6 of the files.
- After Task 1, the three files: 367 of 367 pass, no type error in them.
- After Task 2, first run: 319 of 321 (the two legacy `autoupdate` failures above); after the fix, 321 of 321.
- Last run, all 9 files at HEAD `106f40ad`: 777 of 777 pass, and `tsc` reports no error in any of the 9 files.
- One probe run's test step took 7 s for three files and 23 s for all nine under a load average near 17; the whole-project `tsc` step adds about a minute.

## Failing without the change

No scenario: the plan changes test fixtures only, and no user-visible behavior changes. Without the change, the strict-reader probe fails 292 tests in these files, as listed above.

## Migration tests left for the removal

None. No test in these 9 files has a migration as its subject.

## Strict probe residue

None. Every test of the 9 files passes under the probe. The whole-project `tsc` run in the copy reports type errors only in files that other plans own.

## Verification

- Each task's verify command: the task's test files pass on the current reader (367, 321, and 89 tests), and `npm run typecheck` is clean.
- `npx fallow dupes` found no duplication before each commit.
- Every commit passed the commit hook (`npm run check:commit`). The first task's commit failed three times on the known load flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs", which passed alone (44 of 44), and once on a title longer than 72 characters; it then passed.
- Acceptance greps: Task 3's files have 0 matches. Task 1's and Task 2's files each have 1 match that is not state (see the decisions above).
- Not run here: the wave gate (`npm run check` on the combined tree after every wave-2 plan merges).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Seed helpers wrote a legacy autoupdate member**
- **Found during:** Task 2 strict probe
- **Issue:** `seedGithubMarketplace` and `seedPathMarketplace` put `autoupdate` on the stored marketplace record, which the conversion rule forbids and which only the migration's scrub removed.
- **Fix:** the spread is gone; the config write beside it is unchanged, so every test still sees the same autoupdate value.
- **Files modified:** test/orchestrators/marketplace/update.test.ts
- **Commit:** `70cb0e6c`

**2. Process: commit message files and the probe copy**
- As the orchestrator asked, message files live in the session scratchpad, not the git dir. The probe copies HEAD and then the plan's files from the worktree, so a run before a commit checks the same content the commit holds; each task's last probe ran on a clean tree equal to its commit.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: the 8 modified test files
- FOUND: commits 67b45b41, 70cb0e6c, 106f40ad on HEAD
