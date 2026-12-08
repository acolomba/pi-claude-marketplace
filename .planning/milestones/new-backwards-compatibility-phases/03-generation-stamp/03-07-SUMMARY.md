---
phase: 03-generation-stamp
plan: 07
subsystem: state
tags: [state, generation, fixtures, gen-01, rmv-01]
status: complete
requires:
  - "STATE_SCHEMA_VERSION exported from persistence/state-io.ts (plan 03-01)"
provides:
  - "21 reconcile, reset, import, MCP step, fan-out, option, edge-deps, and persistence test files whose state fixtures carry STATE_SCHEMA_VERSION and complete records"
  - "the list of state-io migration tests that the removal rewrites"
affects: [the removal, which flips the constant to 4 and deletes the migration]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/03-generation-stamp/03-07-SUMMARY.md
  modified:
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/read-pass.test.ts
    - test/orchestrators/reconcile/plan.test.ts
    - test/orchestrators/reconcile/pending.test.ts
    - test/orchestrators/reconcile/notify.test.ts
    - test/orchestrators/reconcile/types.test.ts
    - test/orchestrators/reconcile/mcp-migration.test.ts
    - test/orchestrators/reconcile/option-withhold.test.ts
    - test/orchestrators/reconcile/autoapply-setting.test.ts
    - test/orchestrators/reconcile/convergence.test.ts
    - test/orchestrators/reconcile/delisted-plugins.test.ts
    - test/orchestrators/reconcile/dependency-verdict.test.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/reset/sweep.test.ts
    - test/orchestrators/import/execute.test.ts
    - test/orchestrators/mcp/builtin-registration-step.test.ts
    - test/orchestrators/scope-fanout.test.ts
    - test/orchestrators/plugin-options.test.ts
    - test/orchestrators/edge-deps.test.ts
    - test/persistence/migrate-config.test.ts
    - test/persistence/state-io.test.ts
key-decisions:
  - "GEN-01: apply.test.ts references the constant directly instead of a local helper; fallow dupes ignores **/*.test.* by default, so no clone group can form in a test file"
  - "GEN-01: a fixture that means another generation with 9 or 99 keeps that value; only a value that would collide with the next generation needs STATE_SCHEMA_VERSION + 1"
  - "GEN-01: every typed reset and sweep fixture is this build's record and takes the constant; sweep's raw 99 fixture and reset's persistMigration expectations stay"
  - "RMV-01: state-io tests whose subject is an earlier generation (version-1 and version-2 loads, the null legacy root, the fills, the background rewrite, the D-13 autoupdate scrub, and the version-1 save) stay for the removal"
metrics:
  duration: "about 1 h"
  completed: 2026-12-06
actuals:
  tokens: 17200
  tasks: 3
  commits: 3
plan_head_before: bbe1dabb0d1db4dcad4c3bd781888341007d063e
plan_head_after: 1223b90f50a9585cd26846e1fba755569b0afa2e
---

# Phase 3 Plan 07: Reconcile, Reset, and Persistence Fixture Stamp Summary

**The 21 test files now write and build `state.json` with `STATE_SCHEMA_VERSION` and complete records; under a strict-reader probe (one generation, no fills, no rewrite) every test passes except ten `state-io.test.ts` migration tests, which the removal rewrites.**

GEN-01 and RMV-01 are advanced, not completed: the flip and the removal land in a later plan.

## Performance

- **Duration:** about 1 h
- **Completed:** 2026-12-06
- **Tasks:** 3 of 3
- **Files:** 21 test files changed

## Accomplishments

- Every literal 2 or 3 state version in the 21 files outside the migration tests is now `STATE_SCHEMA_VERSION`, imported as a value from `persistence/state-io.ts`. Config, agents-index, and wire `schemaVersion` values are unchanged.
- Almost every converted record was already complete, because most fixtures go through `saveState`, which validates the schema. The probe found three records in `state-io.test.ts` that relied on a fill: `storedStateWithPluginKeys` and the "rejects a provenance outside the two modes" document lacked `resources.workflows`, and "reports the exact post-normalization schema failure" lacked `provenance`. Each now carries the member, and each asserts what it asserted before.
- The other probe failures before the change were version-only: `pending.test.ts` (48 cases, stored version 2), `edge-deps.test.ts` (35), `scope-fanout.test.ts` (12), and `plugin-options.test.ts` (1), plus compile errors in `types.test.ts`, `convergence.test.ts`, `execute.test.ts`, `migrate-config.test.ts`, and the same three files.
- Two titles that named the literal version now name the current generation: the version-contract row "schema version 3" is "the current schema version", and "saves exact version-3 bytes ..." is "saves exact current-generation bytes ...".

## Task Commits

1. **Task 1: Stamp the reconcile apply, read-pass, plan, pending, and notify tests** - `e0cad2a1` (test)
2. **Task 2: Stamp the other reconcile tests and the reset tests** - `61806b42` (test)
3. **Task 3: Stamp the import, MCP step, fan-out, option, edge-deps, and persistence tests; probe the whole plan** - `1223b90f` (test)

## Verification

- Each task's verify command passed: 553, 331, and 343 tests; `npm run typecheck` clean; `npx fallow dupes` reports no clone group.
- Acceptance greps: Task 1 files 0 (was 123); Task 2 reconcile files 0 (was 6); Task 3 files other than `state-io.test.ts` 0 (was 11); `state-io.test.ts` 16 (was 41), every one in a test listed below.
- Every commit passed the commit hook (`check:commit`). The wave gate (`npm run check` on the combined tree) has not run here.

### Strict-reader probe

A scratch copy of the tree (HEAD, with the plan's files copied over it from the worktree) had `persistence/state-io.ts` changed as the removal will: a non-object root fails schema validation, any `schemaVersion` other than `STATE_SCHEMA_VERSION` (absent included) throws `StateGenerationError`, the parsed `marketplaces` member is used as it is with no fill and no background persist, and `STATE_SCHEMA`'s `schemaVersion` is `Type.Literal(STATE_SCHEMA_VERSION)`. The constant stayed 3.

- One probe run over the six Task 1 files took 18 s of test time (553 tests) plus a whole-tree `tsc --noEmit`. A whole-plan run took 25 to 35 s of test time (1227 tests).
- Last whole-plan run (after the Task 3 commit, HEAD `1223b90f`): 1227 tests, 1217 pass, 10 fail, all ten listed below. `tsc` reports one error in the plan's files: `test/persistence/state-io.test.ts`, the `schemaVersion: 1` of "accepts and stores a version-1 empty state", also listed below.

## Failing without the change

No scenario: the plan changes test fixtures only.

## Migration tests left for the removal

All in `test/persistence/state-io.test.ts`. Each fails under the strict probe and stays as it is:

1. "loads schema version 1 through the state contract" (a row of the version-contract loop)
2. "loads schema version 2 through the state contract" (a row of the same loop)
3. "a nonpersisting legacy load leaves bytes intact while the default persists" (uses `persistMigration: false`)
4. "loads a null legacy root as empty state without replacing the stored bytes"
5. "upgrades a complete version-2 document to version 3 and preserves its stamp"
6. "migrates legacy state, persists exact bytes, and replays as a fixed point"
7. "D-04-03: fills an absent provenance with explicit on load and persists the upgraded document"
8. "accepts and stores a version-1 empty state" (its subject is the save schema accepting version 1; a type error under the probe)
9. "preserves legacy autoupdate while the config migration gate is closed"
10. "scrubs and persists legacy autoupdate when the config migration gate is open"

Left as they are and passing under the probe, but tied to the migration the removal deletes:

- `state-io.test.ts`: "names an unsupported schema version of ... as unknown (GEN-03)" passes `persistMigration: false`; "derives the config migration gate path from the public locations contract" pins the D-13 gate path; the `waitForReplacedBytes` helper serves only the background-rewrite tests.
- `test/orchestrators/reset/reset.test.ts`: its eight `persistMigration` references (the recording `loadState` port and its `persistMigration=false` log lines) stay for the removal.

## Strict probe residue

None. The probe failed in no file outside this plan.

## Deviations from Plan

**1. No local record helper in `apply.test.ts`.** The plan suggested one helper to keep the file free of clone groups. `fallow dupes` skips every `**/*.test.*` file by its default ignores (526 files; `--explain-skipped`), so no clone group can form there, and the plain constant reference keeps the 115 fixtures as they were. The one `schemaVersion: 3 as const` literal became a typed `const initialState: ExtensionState`, because a const assertion cannot apply to an identifier.

**2. The probe overlaid the working tree's plan files on the HEAD archive.** That lets the probe run before each commit as well as after it. The final whole-plan probe ran after the Task 3 commit, when the working tree matched HEAD.

**3. Commit message files lived in the session scratchpad**, as the orchestrator asked, not under the git dir. The plan-head ledger was not written under the git dir; `plan_head_before` is the dispatch base `bbe1dabb`.

**4. Task 2's first commit attempt failed `gitlint`** (title 73 > 72 characters); it was committed again with a shorter title, `test(reset): stamp reconcile and reset fixtures with the generation`.

**5. `migrate-config.test.ts`'s prototype-name fixture keeps its partial records.** "projects JSON-derived prototype-named marketplaces as own config entries" casts a JSON string to `ExtensionState` for the pure projection; its version is now the constant, through a template literal. Its marketplaces were never complete and no reader loads them, so they stay as they are.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
