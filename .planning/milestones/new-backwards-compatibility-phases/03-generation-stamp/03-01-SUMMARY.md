---
phase: 03-generation-stamp
plan: 01
subsystem: state
tags: [state, generation, gen-01, gen-02, gen-03]
requires:
  - "loadState and its unsupported-version branch (persistence/state-io.ts)"
  - "the agent grants step (orchestrators/mcp/agent-grants-step.ts)"
  - "reset's tolerant reader (orchestrators/reset/legacy/earlier-state.ts)"
provides:
  - "StateGenerationError (shared/errors.ts): readonly stateJsonPath and found; message ends with '; run /claude:plugin reset to rebuild its scope'"
  - "otherGenerationScopes(cwd, { scopes?, read? }): Promise<readonly OtherGeneration[]> (orchestrators/state-generation.ts)"
  - "STATE_SCHEMA_VERSION = 3 exported from persistence/state-io.ts"
  - "the agent grants step skips a scope of another generation (GEN-02)"
  - "five shared test seeds stamped with STATE_SCHEMA_VERSION"
affects: [the load warning, the command gate, the fixture plans, and the flip, which consume the error, the probe, and the constant]
actuals:
  tokens: 18300
  tasks: 3
  commits: 3
plan_head_before: 5b34704d582d2fc51ad4828cd81b8534d20edf1e
plan_head_after: 13a5243e879d7264b80e405f13163e26a8f4ffd6
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/state-generation.ts
    - test/orchestrators/state-generation.test.ts
    - .planning/phases/03-generation-stamp/03-01-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/agent-grants-step.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/earlier-state.ts
    - features/lib/earlier-version-state.ts
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
    - features/mcp-server/agent-grants.feature
    - features/plugin/import.feature
    - features/plugin/state-migration.feature
    - test/shared/errors.test.ts
    - test/persistence/state-io.test.ts
    - test/orchestrators/mcp/agent-grants-step.test.ts
    - test/orchestrators/reset/legacy/earlier-state.test.ts
    - test/index.test.ts
    - test/edge/handlers/tools.test.ts
    - test/orchestrators/plugin-path.test.ts
    - test/orchestrators/marketplace/list.test.ts
    - test/orchestrators/marketplace/background-pass.test.ts
    - test/orchestrators/scope-fanout.test.ts
    - test/orchestrators/mcp/builtin-registration-step.test.ts
    - test/orchestrators/reconcile/autoapply-setting.test.ts
    - test/orchestrators/scope-state-seeds.ts
    - test/orchestrators/plugin/install-flow-fixture.ts
    - test/orchestrators/plugin/seed-unconstrained-target.ts
    - test/edge/handlers/marketplace-seed.ts
    - test/integration/mcp-plugin-seed.ts
key-decisions:
  - "GEN-03: loadState computes found with a private storedGeneration (decimal text of a finite number, none for an absent key or a non-object root, unknown otherwise) and accepts the set none, 1, 2, 3, so every branch is reachable today and which files load is unchanged"
  - "GEN-02 / NFR-2: otherGenerationScopes reads through loadState with persistMigration false, keeps only StateGenerationError, and takes an injectable read whose type is inlined in OtherGenerationOptions (fallow private-type-leak)"
  - "GEN-02: the grants step asks the probe only after needsAgentGrantRewrite finds work, logs 'agent grants of the <scope> scope skipped: its state.json is of another generation' on the mcp channel, and returns before the lock"
  - "PENV-01: the index.test unreadable-state seed is a current-generation document whose marketplace mp has no source, so it keeps pinning the unreadable path whatever the load later does with another generation"
  - "GEN-01: reset's tolerant reader adds STATE_SCHEMA_VERSION to its set; the harness's newer-schema writer imports the constant; RELEASE_SHAPES stay literal"
patterns-established: []
requirements-completed: []
duration: about 2 h
completed: 2026-12-06
status: complete
---

# Phase 3 Plan 01: Generation Foundation Summary

**`loadState` now raises a typed `StateGenerationError` with a closed `found` value and a message that names `/claude:plugin reset`; `otherGenerationScopes` finds the scopes of another generation and the agent grants step uses it to leave such a scope's files alone; `STATE_SCHEMA_VERSION` (still 3) is the one source of the current generation in the reader, reset's tolerant reader, the harness writer, and the five shared seeds.**

GEN-01, GEN-02, and GEN-03 are advanced, not completed: the load warning, the command gate, and the flip land in later plans.

## Performance

- **Duration:** about 2 h (the start time was not recorded)
- **Completed:** 2026-12-06
- **Tasks:** 3 of 3
- **Files:** 28 changed (2 created), 508 insertions, 151 deletions

## Accomplishments

- `StateGenerationError` in `shared/errors.ts` (readonly `stateJsonPath`, `found`); the unsupported-version branch of `loadState` throws it. A string, `null`, or any other non-number value reads as `unknown`, so no text from the file reaches a message (T-03-01).
- `orchestrators/state-generation.ts`: `otherGenerationScopes(cwd, options)`, project first, read-only, ignores every failure but the typed one (T-03-02). 100% direct coverage.
- The agent grants step skips a scope of another generation before the lock (T-03-03); a unit test and a new `@own-implementation` scenario pin it.
- The refusal message ends with `; run /claude:plugin reset to rebuild its scope`; every exact-text assertion follows it, and the import scenario's `diagnostic` row shows it with the path redacted.
- The four newer-record scenarios of `state-migration.feature` and its description sentence are gone (11 to 7 scenarios).
- `STATE_SCHEMA_VERSION` is exported and used everywhere the reader stamped 3; reset's reader accepts it and refuses one more.

## Task Commits

1. **Task 1: A scope of another generation keeps its agent files through an MCP switch** - `2adbfdd4` (feat)
2. **Task 2: Name the reset in the refusal message** - `c32fb467` (feat)
3. **Task 3: Export the generation constant and stamp the shared seeds with it** - `13a5243e` (refactor)

## Verification

- Task 1: the four unit files pass; direct coverage of `state-generation.ts`, `state-io.ts`, `agent-grants-step.ts`, and `errors.ts` is complete; `agent-grants.feature` passes under the adapter profile (22 scenarios run there; 28 scenario headers in the file); `check:features` passes.
- Task 2: the twelve unit files pass, and the whole unit suite (`npm test`) passes; `import.feature`, `state-migration.feature`, and `agent-grants.feature` pass under the adapter profile (64 scenarios); `check:features` passes.
- Task 3: `typecheck`, the twelve listed unit files plus the probe test (930 tests), `npm test`, and `npm run test:integration` pass; the reset, earlier-release, refused-name, and state-migration scenarios pass under the adapter profile (31 scenarios); `check:features` passes.
- Every commit passed the pre-commit hook (`check:commit`). The wave gate (`npm run check` on the combined tree with plan 03-02) has not run here.

## Failing without the change

- `features/mcp-server/agent-grants.feature`, "A new session after a switch to Pi's built-in MCP leaves the agents of a project scope of another generation as they are (GEN-02)": run with the skip disabled, the last step, `Then the files of the project scope are unchanged`, fails; the restart rewrote `agents/pi-claude-marketplace-demo-runner.md`, `pi-claude-marketplace/agents-index.json`, and `pi-claude-marketplace/agents-staging/`. With the skip the scenario passes.
- `features/plugin/import.feature`, "Importing with an unsupported state version hides the state file path": on the tree before Task 2 the `diagnostic` row fails, because the message there has no `; run /claude:plugin reset to rebuild its scope`. This follows from the text; the scenario was not run against the earlier tree.

## Strict probe residue

The probe (HEAD `13a5243e` in a scratch copy, `loadState` reading only `STATE_SCHEMA_VERSION`, no migration, a non-object root failing schema validation) passed every case whose state came from a converted seed: `install-flow.test.ts`, `update-cascade.test.ts`, `test/edge/handlers/marketplace/list.test.ts`, `marketplace/update.messaging.test.ts`, and `test/integration/mcp-verdict-list.test.ts`. The failures all come from a literal version in the test file itself, outside the five seeds:

- `test/orchestrators/plugin-options.test.ts:122` ("the load apply in a trusted project sets both scopes ..."): its own project state at line 132 writes `schemaVersion: 2`, so the project scope's options are missing.
- `test/orchestrators/plugin-path.test.ts:107` and `:152`: their own states at lines 114 and 162 write `schemaVersion: 2`.
- `test/integration/mcp-server-records.test.ts` (all 6 cases): its own `seedProject` (line 113) writes `schemaVersion: 1`, so the install records nothing. The plan named this file as a dependent of `mcp-plugin-seed.ts`, but it seeds its state itself.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A test pinned the old error name**
- **Found during:** Task 2
- **Issue:** `test/orchestrators/marketplace/list.test.ts:541` pinned `name: "Error"` for the unsupported-version rejection, so Task 1's typed error broke it. The Task 1 hook ran only the staged pairs, so it did not see this; the test failed between `2adbfdd4` and `c32fb467`.
- **Fix:** the expected name is `StateGenerationError`; the whole unit suite then passed.
- **Files modified:** test/orchestrators/marketplace/list.test.ts
- **Commit:** `c32fb467`

**2. [Rule 3 - Blocking] fallow private-type-leak**
- **Found during:** Task 1 commit (the hook's `fallow` step)
- **Issue:** `OtherGenerationOptions` referenced a private `StateRead` type.
- **Fix:** the read's function type is inlined in the option.
- **Files modified:** extensions/pi-claude-marketplace/orchestrators/state-generation.ts
- **Commit:** `2adbfdd4`

**3. [Rule 3 - Coverage] How `found` renders `none`**
- **Found during:** Task 1
- **Issue:** today a file with no `schemaVersion` still loads, so a `none` branch reached only from the throw would be dead code and fail the 100% branch gate.
- **Fix:** `storedGeneration` maps an absent key and a non-object root to `none`, and the accepted set is `none, 1, 2, 3`, so the branch runs on every such load. What loads is unchanged.
- **Files modified:** extensions/pi-claude-marketplace/persistence/state-io.ts
- **Commit:** `2adbfdd4`

**4. Ordering: the index.test seed used a literal 3 until the constant existed**
- Task 2 needs the current-generation seed before Task 3 exports the constant, so Task 2 wrote `schemaVersion: 3` and Task 3 switched it, and the readable case of `state-generation.test.ts`, to `STATE_SCHEMA_VERSION`. Both files are in the plan's `files_modified`; Task 3's list did not name them.

**5. The newer-generation refusal is a row of the existing loop**
- In `earlier-state.test.ts`, "refuses a state.json one generation newer" is a named row (`STATE_SCHEMA_VERSION + 1`) of the data-driven refusal loop that held the literal `"4"`, not a second copy of its body, so no clone group forms. "reads a state.json of the current generation" is its own case.

**6. Seed records needed only the version**
- The five seeds already wrote every required member: two are typed `ExtensionState` and the others go through `saveState`, which validates the schema. Only `schemaVersion` changed. `test/integration/mcp-plugin-seed.ts:102` was a state, not a config, and is converted; the config at `marketplace-seed.ts:127` stays 1.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: extensions/pi-claude-marketplace/orchestrators/state-generation.ts
- FOUND: test/orchestrators/state-generation.test.ts
- FOUND: commits 2adbfdd4, c32fb467, 13a5243e on HEAD
