---
phase: 03-generation-stamp
plan: 05
subsystem: tests
tags: [state, generation, fixtures, gen-01, rmv-01]
status: complete
requires:
  - "STATE_SCHEMA_VERSION exported from persistence/state-io.ts"
provides:
  - "the install-family plugin orchestrator tests write and expect STATE_SCHEMA_VERSION, with no literal 2 or 3 state version"
  - "a strict-reader probe report: all 22 files pass with no migration"
affects: [the flip and removal, which no longer needs these files]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/03-generation-stamp/03-05-SUMMARY.md
  modified:
    - test/orchestrators/plugin/install-flow-dependency-ledger.test.ts
    - test/orchestrators/plugin/install-flow-cascade-context.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - test/orchestrators/plugin/install-disable-cascade.test.ts
    - test/orchestrators/plugin/operations.test.ts
    - test/orchestrators/plugin/bootstrap.test.ts
    - test/orchestrators/plugin/carried-marketplace-adds.test.ts
    - test/orchestrators/plugin/dependency-bindings.test.ts
    - test/orchestrators/plugin/dependency-index.test.ts
    - test/orchestrators/plugin/dependency-move.test.ts
    - test/orchestrators/plugin/constraint-fold.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/orchestrators/plugin/fetch.test.ts
    - test/orchestrators/plugin/materialize-latest.test.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - test/orchestrators/plugin/clone-gc.test.ts
key-decisions:
  - "GEN-01: an assertion that the writer stamped 3 (install-flow-ledger's readPersistedProvenance checks, bootstrap's loadState results) now expects STATE_SCHEMA_VERSION; it still asserts that the writer stamps the current generation"
  - "GEN-01: every state literal in these files was already a complete record (typed ExtensionState or passed to saveState, which validates), so only the version changed; no record member was added"
requirements-completed: []
metrics:
  duration: "about 1 h"
  completed: 2026-12-06
actuals:
  tokens: 10100
  tasks: 3
  commits: 3
plan_head_before: bbe1dabb0d1db4dcad4c3bd781888341007d063e
plan_head_after: c9abcb57c80a1c3e64481cf52b83a04c64ffae86
---

# Phase 3 Plan 05: Install-Family Generation Fixtures Summary

**The 22 install-family plugin orchestrator test files now build and expect state with `STATE_SCHEMA_VERSION`, and all 1544 of their tests pass under the strict reader that reads one generation with no migration.**

## Performance

- **Duration:** about 1 h, most of it in commit hooks under a machine load near 30
- **Tasks:** 3 of 3
- **Files:** 20 changed, 115 insertions, 69 deletions. `install-flow.test.ts` and `install-flow-planning.test.ts` needed no change: their state comes from the shared seeds that the foundation plan converted.
- **One probe run:** about 20 s for the six install-flow files (451 tests), 14 s for the ten files of Task 2 (417 tests), and 27 s to 40 s for all 22 files (1544 tests), plus about 1 minute for `tsc --noEmit`.

## Task Commits

1. **Task 1: Stamp the install-flow tests and prove the probe recipe** - `97ccae56`
2. **Task 2: Stamp the install outcome, cascade, and dependency tests** - `6dccddf7` (also stamps the install ledger's `seedPathMarketplaceWithPlugin` state, which Task 1 missed)
3. **Task 3: Stamp the info, list, fetch, and clone tests** - `c9abcb57`

## What changed

- Every state `schemaVersion: 2` or `schemaVersion: 3` in the 20 files is now `schemaVersion: STATE_SCHEMA_VERSION`, imported from `persistence/state-io.ts`. This includes the typed `ExtensionState` literals, the states passed to `saveState`, and the assertions on a state that a test seeded or the writer wrote.
- `claude-plugins.json` configs, `agents-index.json` documents, and wire payloads keep their `schemaVersion: 1`.
- `writeFile(stateJsonPath, "{")` in `carried-marketplace-adds.test.ts` and `dependency-move.test.ts` stays: it tests the invalid-JSON path, which the removal keeps.
- No assertion changed meaning.

## Verification

- Each task's verify command: the task's files pass on the current reader (451, 417, and 676 tests), and `npm run typecheck` is clean.
- The acceptance greps for `schemaVersion"?: *[23]\b` return 0 for each of the three file groups.
- `npx fallow dupes` exits 0 before each commit.
- Every commit passed the commit hook (`check:commit`). Task 2's commit failed twice in the hook on the known load flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs". It passed alone (44 of 44), and the third attempt passed. One other attempt failed in gitlint because the title was 85 characters long, and the title was shortened.
- Not run here: `npm run check` on the combined tree. That is the wave gate.

## Strict probe

The probe copies HEAD into the scratchpad, links `node_modules`, and changes `persistence/state-io.ts` there only. A root that is not a plain object fails with `failed schema validation`. A `schemaVersion` other than `STATE_SCHEMA_VERSION` throws `StateGenerationError`. The `marketplaces` member is used as parsed, with no migration and no persist. `STATE_SCHEMA`'s `schemaVersion` is `Type.Literal(STATE_SCHEMA_VERSION)`. The constant stays 3.

- Before the plan: 444 of 1544 tests failed, and 32 type errors were in the plan's files. In every failure, `saveState` refused a state of version 2 (`/schemaVersion: must be equal to constant`).
- Last run, HEAD `c9abcb57`: 1544 of 1544 pass, and no type error is in the plan's files.

## Failing without the change

No scenario: the plan changes test fixtures only. Under the strict probe, the 444 tests listed above fail on the tree before the plan.

## Migration tests left for the removal

None. No test in these 22 files has a migration as its subject.

## Strict probe residue

None. No test in the plan's files fails under the probe, so no shared helper outside the plan causes a failure.

For the record, the probe's `tsc` still reports type errors (a literal 1 or 2 where the probe's type is 3) in files that other plans own, such as `plugin/uninstall.test.ts` (22), `bridges/hooks/event-router.test.ts` (26), `plugin/update-flow.test.ts` (15), `transaction/with-state-guard.test.ts` (14), `persistence/migrate-config.test.ts` (13), `marketplace/update.test.ts` (12), and `plugin/shared.test.ts` (11). The other wave-2 plans convert these files in their own worktrees, so this tree does not have their changes.

## Deviations from Plan

**1. [Rule 1 - Bug] Task 1 missed one seed in the install ledger test**
- **Found during:** Task 2 (the acceptance grep over the install-flow files returned 1)
- **Issue:** Task 1 changed the state literals line by line, and line 828 (`seedPathMarketplaceWithPlugin`'s state, `schemaVersion: 3`) was missed. The probe still passed, because 3 is the current value.
- **Fix:** stamped with the constant in Task 2's commit.
- **Files modified:** test/orchestrators/plugin/install-flow-ledger.test.ts
- **Commit:** `6dccddf7`

**2. Commit message files are in the session scratchpad**
- The orchestrator asked for the message files in the scratchpad, not in the git dir that the plan names. The plan-head ledger was not written under the git dir. `plan_head_before` is the dispatch base `bbe1dabb`.

**3. The probe overlays the working tree between commits**
- To fix before committing, the probe script can copy the plan's test files from the working tree over the HEAD copy. Each task's final probe, and the last probe over all 22 files, ran from HEAD alone, as the plan specifies.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: commits 97ccae56, 6dccddf7, c9abcb57 on HEAD
- FOUND: all 20 modified test files; `STATE_SCHEMA_VERSION` appears in test/orchestrators/plugin/install-flow-ledger.test.ts and install-outcome.test.ts
