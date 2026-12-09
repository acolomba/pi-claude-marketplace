---
phase: 03-generation-stamp
plan: 06
subsystem: state
tags: [state, generation, fixtures, gen-01, rmv-01]
requires:
  - "STATE_SCHEMA_VERSION exported from persistence/state-io.ts"
provides:
  - "the update, reinstall, enable-disable, uninstall, shared, prune, and prune-rollback plugin orchestrator tests write state at STATE_SCHEMA_VERSION"
  - "the list of migration-subject tests in these files that the removal handles"
affects: [the flip and RMV-01 removal, which deletes the two listed migration tests or rewrites them]
actuals:
  tokens: 9800
  tasks: 3
  commits: 3
plan_head_before: bbe1dabb0d1db4dcad4c3bd781888341007d063e
plan_head_after: fdde39fc3462912758f2b6af43788be17d871009
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/03-generation-stamp/03-06-SUMMARY.md
  modified:
    - test/orchestrators/plugin/update-flow.test.ts
    - test/orchestrators/plugin/update-preflight.test.ts
    - test/orchestrators/plugin/update-constraint-gate.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/reinstall-record.test.ts
    - test/orchestrators/plugin/reinstall-targets.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/plugin/prune.test.ts
    - test/orchestrators/plugin/prune-rollback.test.ts
key-decisions:
  - "GEN-01: every typed fixture was already a complete record (saveState and the ExtensionState type force it), and every raw state.json write that a test reads back was complete too, so only the version changed; no local record helper was needed"
  - "GEN-01: the expected values of loadState in uninstall.test.ts carry STATE_SCHEMA_VERSION, so they follow the flip with the reader"
  - "Configs, agents-index files, wire payloads, and the three malformed-JSON state writes in update-flow.test.ts keep their literal schemaVersion 1"
patterns-established: []
requirements-completed: []
duration: about 1 h 50 min
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 06: Plugin Orchestrator Fixture Stamp Summary

**The update, reinstall, enable-disable, uninstall, shared, prune, and prune-rollback tests now write every readable `state.json` and every `ExtensionState` literal at `STATE_SCHEMA_VERSION`; under the strict-reader probe only the two tests whose subject is the legacy migration fail.**

GEN-01 and RMV-01 are advanced, not completed: the flip and the removal land in a later plan.

## Performance

- **Duration:** about 1 h 50 min, most of it the commit hooks (about 10 to 12 minutes each under load)
- **Completed:** 2026-12-06
- **Tasks:** 3 of 3
- **Files:** 11 test files changed, 121 insertions, 83 deletions. `update-swap.test.ts` and `update-cascade.test.ts` needed no change.

## Accomplishments

- 80 state fixtures now use the constant: 23 in the update files, 13 in the reinstall and enable-disable files, 44 in the uninstall, shared, prune, and prune-rollback files. This count includes the four raw `state.json` writes in `update-flow.test.ts`, the four raw seeds in `enable-disable.test.ts`, and the two expected `loadState` results in `uninstall.test.ts`.
- No fixture in the 13 files keeps a literal state version 2 or 3. The only literal state versions left are 1, in the two migration tests listed below and in the three malformed-JSON writes of `update-flow.test.ts`, which a reader refuses at the parse whatever the version.
- No assertion changed. Every changed line is a `schemaVersion` value or the import of `STATE_SCHEMA_VERSION`, plus the line wraps that prettier made.

## Method

- To find typed fixtures, I type-checked a scratch copy in which `STATE_SCHEMA` accepts only the literal 4. The compiler then reported every `ExtensionState` or `saveState` literal with a literal 1, 2, or 3 (70 places in the 13 files). A script replaced exactly those properties. Raw JSON writes were classified by reading each one, and the runtime probe confirmed the result.
- The strict-reader probe follows the plan: `git archive HEAD` into a scratch copy, a symlink to `node_modules`, and `state-io.ts` changed the way the removal will (a non-object root fails with `failed schema validation`; any `schemaVersion` other than `STATE_SCHEMA_VERSION`, an absent one included, throws `StateGenerationError`; no migration, nothing persists; `Type.Literal(STATE_SCHEMA_VERSION)`; the constant stays 3). The copies were deleted afterwards.
- **One probe run:** 36 s for the five update files on HEAD, then 16 s for all 13 files (1,679 tests); the `tsc` pass of the copy adds about 1 to 2 minutes.

## Task Commits

1. **Task 1: Stamp the update tests and prove the probe recipe** - `c8fa7501` (test)
2. **Task 2: Stamp the reinstall and enable-disable tests** - `a7c1e089` (test)
3. **Task 3: Stamp the uninstall, shared, and prune tests; probe the whole plan** - `fdde39fc` (test)

## Verification

- Task 1: the five update files pass on the current reader (824 tests), and `npm run typecheck` passes. The strict probe on `c8fa7501` passes all 824 tests, with no type error in the plan's files.
- Task 2: the four files pass on the current reader (437 tests, 16 s), and `npm run typecheck` passes. The strict probe passes all 437 tests in 23 s. `enable-disable.test.ts` did not hang.
- Task 3: the four files pass on the current reader (418 tests), and `npm run typecheck` passes.
- Last probe, on `fdde39fc`, over all 13 files: 1,679 tests, 1,677 pass, 2 fail. Both failures are the migration tests listed below. The copy has no type error in the plan's files.
- `npx fallow dupes` exited 0 before each commit, and every commit passed the pre-commit hook (`check:commit`).

## Enable-disable and the probe

Before any conversion, a probe run over the 13 unconverted files printed the failures of `enable-disable.test.ts` and then printed nothing more for over 15 minutes. I stopped it, so I did not find the test that waited. The four raw state seeds of `enable-disable.test.ts` (lines 341, 615, 6339, 6809) wrote versions 2 and 3, and the strict reader refuses them. After they took the constant, the probe ran the file in seconds with no failure and no hang.

## Migration tests left for the removal

- `test/orchestrators/plugin/prune.test.ts`: "prunes legacy state with one durable save". It writes a version 1 state with a string source and no `manifestPath`, and it asserts `persistMigration: false`. Under the probe it fails with `StateGenerationError` (found `1`).
- `test/orchestrators/plugin/uninstall.test.ts`: "PU-6: legacy state record missing resources.agents/mcpServers loads + uninstall completes". It writes a version 1 record with no `agents`, `mcpServers`, `enabled`, or `provenance`. Under the probe it fails with `StateGenerationError` (found `1`). The PU-6 line in the file's header comment (line 120) describes this test.

The `persistMigration` uses in `prune.test.ts` are unchanged, as the plan requires.

## Strict probe residue

None.

## Failing without the change

No scenario: the plan changes test fixtures only. Without the change, the strict probe fails these files' tests that seed a literal 1, 2, or 3 (in the unconverted run, nearly every case of `enable-disable.test.ts`, for example).

## Deviations from Plan

### Auto-fixed Issues

**1. Commit title too long**
- **Found during:** Task 2 commit
- **Issue:** gitlint refused the title "test(plugin): stamp reinstall and enable fixtures with the state generation" (75 > 72).
- **Fix:** the Task 2 and Task 3 titles end with "with the generation". No commit was made by the refused attempt.

**2. Known load flake**
- **Found during:** Task 2's first commit attempt
- **Issue:** `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs" failed in the hook (missing expected rejection). It was the only failure.
- **Fix:** none needed. The retried commit passed the hook.

### Other notes

- `update-swap.test.ts` and `update-cascade.test.ts` are unchanged. `update-swap.test.ts`'s `schemaVersion: 1` lines are all `agents-index.json` documents, and its states come from `saveState` over state built elsewhere. `update-cascade.test.ts` uses the shared seeds that the foundation already stamped.
- `shared.test.ts`: the 11 converted literals are typed `ExtensionState` values; all of its other `schemaVersion: 1` lines are configs and stay.
- Commit messages went to the scratchpad, not the git directory, as the dispatch instructed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: commits c8fa7501, a7c1e089, fdde39fc on HEAD
- FOUND: all 11 modified test files; `update-swap.test.ts` and `update-cascade.test.ts` unchanged by design
