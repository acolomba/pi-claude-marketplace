---
phase: 03-generation-stamp
plan: 03
subsystem: reconcile
tags: [reconcile, load, generation, gen-02, autoapply, discovery, cucumber]
status: complete
requires:
  - "otherGenerationScopes (orchestrators/state-generation.ts)"
  - "notifyStateGenerationSkipped (shared/notification-dispatch.ts)"
  - "StateGenerationError and STATE_SCHEMA_VERSION"
provides:
  - "the load's GEN-02 pre-check: one state-generation-skipped warning per scope of another generation, first, project first"
  - "the scope exclusion on every load path: autoapply off and on, trusted or not, after an aborted apply step, and in a pi-subagents child"
  - "a silent plugin PATH skip for a scope of another generation"
  - "discovery keeps offering the staged skills and prompts of a scope of another generation"
  - "the {newer schema version} run token for a found cell"
  - "features/plugin/state-generation.feature (5 scenarios)"
affects:
  - "the command gate plan (state-generation-refusal.feature): its results tables must state needs reload and found, with {newer schema version}"
  - "the late scenario plan: its tables state found; the token covers only the newer-schema step's value"
  - "the removal plan: the load header comment still names the legacy migration"
tech-stack:
  added: []
  patterns:
    - "the load computes the skipped scopes once and subtracts them from the apply step's scopes and the read-only pass"
key-files:
  created:
    - features/plugin/state-generation.feature
    - .planning/phases/03-generation-stamp/03-03-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/load.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin-path.ts
    - extensions/pi-claude-marketplace/orchestrators/discover.ts
    - test/orchestrators/reconcile/load.test.ts
    - test/orchestrators/plugin-path.test.ts
    - test/orchestrators/discover.test.ts
    - features/mcp-server/agent-grants.feature
    - features/lib/run-tokens.ts
    - test/architecture/run-tokens.test.ts
    - .agents/skills/cucumber/rules/features.md
decisions:
  - "GEN-02: the probe runs through the load's own reader before the child check, so a pi-subagents child warns the same way"
  - "GEN-02 / D-LOC-01: the apply step's scopes are D-LOC-01's scopes less the skipped ones; one left is passed as `scope`, none runs no step; the read-only pass returns early for an empty scope list, so a load with both scopes skipped prints only the two warnings"
  - "GEN-02: a found cell equal to STATE_SCHEMA_VERSION + 1 reads as {newer schema version}, because the results steps compare every field and the plan forbids pinning the number"
metrics:
  duration: "about 1 h 45 min"
  completed: 2026-12-06
actuals:
  tokens: 12000
  tasks: 3
  commits: 4
plan_head_before: bbe1dabb0d1db4dcad4c3bd781888341007d063e
plan_head_after: d4654b6f22d318479c5c1236c9fb24508f29d7ba
---

# Phase 3 Plan 03: Generation Load Summary

**A load now warns once for each scope whose `state.json` is of another generation, before any other row and project first, and then leaves that scope alone on every path (autoapply off or on, trusted or not, after an aborted apply step, in a pi-subagents child). The other scope loads as before, the plugin PATH refresh adds no second warning, and the staged skills and prompts of the skipped scope stay offered.**

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| (harness) | A run token for the newer schema version | `5cae84e5` |
| 1 | A load warns once for a project scope of another generation and leaves it as it was | `e372b888` |
| 2 | Autoapply, the pi-subagents child, both scopes, and the staged skills | `87f03a9e` |
| 3 | Stamp this plan's test fixtures with the current generation | `d4654b6f` |

## What changed

- `orchestrators/reconcile/load.ts`: `warnOtherGenerations` asks `otherGenerationScopes(opts.cwd, { read: reader.loadState })` and emits `notifyStateGenerationSkipped` per hit, each in a try/catch that debug-logs a refused notify (NFR-2). `without(scopes, skipped)` removes the skipped scopes from the autoapply step (`applyLoadScopes`) and from every read-only pass. The header comment says what a load does with a scope of another generation.
- `orchestrators/plugin-path.ts`: a `StateGenerationError` skips the scope with no `skipped` entry; every other failure keeps its entry.
- `orchestrators/discover.ts`: `isRecordReadable` returns true for `StateGenerationError`; a malformed record still withholds the scope's files.
- `features/plugin/state-generation.feature` (new, 5 scenarios) and the restart scenario of `features/mcp-server/agent-grants.feature` (now one warning row).
- Unit tests: 3 load cases for Task 1, 7 for Task 2 (four autoapply variants, an aborted apply step, the child, both scopes), the plugin PATH silent skip beside a malformed file, and discovery for a scope of another generation in each scope.

## Verification

- Task 1: `load.test.ts`, `plugin-path.test.ts`, and `test/index.test.ts` pass; direct coverage of `load.ts` and `plugin-path.ts` passes; `state-generation.feature` and `agent-grants.feature` pass under the adapter profile (23 scenarios); `check:features` passes.
- Task 2: `load.test.ts` and `discover.test.ts` pass; direct coverage of `load.ts` and `discover.ts` passes; `state-generation.feature` passes under the adapter profile (5 scenarios) and the builtin profile (0 scenarios: none carries an MCP tag); `check:features`, ESLint, `fallow health`, and `fallow dupes` pass.
- Task 3: the three test files (77 tests) and `npm run typecheck` pass.
- Every commit passed the commit hook (`check:commit`). The wave gate (`npm run check` on the combined tree) has not run here.

## Failing without the change

Each scenario was run against the plan's base sources (`load.ts`, `plugin-path.ts`, `discover.ts` at `bbe1dabb`, with this plan's feature file and token), and the Task 2 scenarios also against the Task 1 tree (`e372b888`):

- "A load warns once for a project scope of another generation and changes none of its files (GEN-02)": on the base, `Then the session reports these results:` fails. The reload reports a `reconcile-applied-cascade` error (2 failures) and a `plugin-path-skipped` warning that names the state.json path, and no `state-generation-skipped` row.
- The agent-grants restart scenario: on the base, it reports the same two rows (this plan replaced them).
- "With autoapply on, a load warns once for a project scope of another generation and applies nothing there (GEN-02, AAP-02)": on the Task 1 tree, `Then the session reports these results:` fails: the apply step reads the project scope and adds a `reconcile-applied-cascade` error row. On the base it fails at the same step.
- "A load offers the skills a project scope of another generation already staged": on the Task 1 tree, `Then the session offers these skills:` fails: no skill is offered. On the base it fails earlier, at the results step.
- "A load warns for a user scope of another generation and still loads the project scope" and "A load warns for both scopes of another generation, project first": on the base, `Then the session reports these results:` fails with the unreadable-record cascade row and the `plugin-path-skipped` warning. Both pass on the Task 1 tree, because Task 1 already covers a load with autoapply off; the plan expected them to fail before Task 2.

## Migration tests left for the removal

None. No test in the three files has a migration as its subject. The cases that rewrite a state at another generation now write `STATE_SCHEMA_VERSION + 1`.

## Strict probe residue

None. The probe (HEAD `d4654b6f` in a scratch copy; `loadState` refuses a non-object root as `failed schema validation`, throws `StateGenerationError` for any `schemaVersion` but `STATE_SCHEMA_VERSION`, absent included, and reads `marketplaces` as it is with nothing persisted; the constant kept at 3) passed all 77 tests of `load.test.ts`, `plugin-path.test.ts`, and `discover.test.ts`. A control run of `test/persistence/state-io.test.ts` in the same copy failed 35 of 98 tests, so the copy's reader was strict. The copy was deleted.

## Deviations from Plan

**1. [Rule 3 - Blocking] The results steps compare every field, so a `found` column is required.**
- **Found during:** Task 1, the first scenario run.
- **Issue:** the plan says `Then the session reports these results:` compares only the stated columns. It does not: `namesLike` in `features/lib/field-rows.ts` adds every field the result has, so a table with only `kind`, `severity`, and `scope` fails on the missing `needs reload` and `found` columns. The plan also forbids pinning the found value, because the newer-schema step writes `STATE_SCHEMA_VERSION + 1`, which the removal changes.
- **Fix:** a new run token. `projectTokens` reads a `found` value equal to `STATE_SCHEMA_VERSION + 1` as `{newer schema version}`; any other value stays as written, so the late plan's 1, 2, 3 and the import scenario's 999 are unaffected. Every table of this plan states `kind | severity | needs reload | scope | found`, with `{newer schema version}` in `found`. Two architecture test cases pin the projection; `.agents/skills/cucumber/rules/features.md` documents the token.
- **Files modified (outside the plan's `files_modified`):** `features/lib/run-tokens.ts`, `test/architecture/run-tokens.test.ts`, `.agents/skills/cucumber/rules/features.md`. No other wave-2 plan lists them.
- **Commit:** `5cae84e5`
- **Consequence:** the acceptance check `grep -cE '[|] *found *[|]' features/plugin/state-generation.feature` returns 5, not 0. No table states a number; the guard's purpose holds. The command gate plan's refusal scenarios hit the same step contract: their tables need `needs reload` and `found` too, and `{newer schema version}` serves them.

**2. Feature title.** The plan names the feature "Installation record generation". `check:features` requires the title to be the function and capability of the file name, so the title is "Plugin state generation" (`features/plugin/state-generation.feature`).

**3. Commit message files.** Per the dispatch, the messages were written to the session scratchpad, not to the git directory.

**4. The `scopes.length === 0` check moved into `readOnlyPass`.** A pi-subagents child with both scopes skipped would otherwise run an empty pass; one early return now serves the trusted autoapply case and the child.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-03-06: the skipped set is removed from the apply step's scopes and from every read-only pass before either runs; the scenarios compare every file of the project scope with autoapply off and on, and the user scope's config and record bytes. T-03-07: the probe ignores every read failure but the typed one, and each warning is caught and debug-logged.

## Self-Check: PASSED

- FOUND: features/plugin/state-generation.feature
- FOUND: commits 5cae84e5, e372b888, 87f03a9e, d4654b6f on HEAD
