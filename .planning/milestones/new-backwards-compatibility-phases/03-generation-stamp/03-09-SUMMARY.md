---
phase: 03-generation-stamp
plan: 09
subsystem: test-fixtures
tags: [state, generation, fixtures, gen-01, rmv-01]
status: complete
requires:
  - "STATE_SCHEMA_VERSION exported from persistence/state-io.ts"
  - "the shared seeds stamped with the constant (marketplace-seed.ts, mcp-plugin-seed.ts)"
provides:
  - "edge handler, hooks bridge, architecture, state guard, and integration fixtures that write the current generation"
  - "the list of migration-subject tests and type pins the removal handles"
affects: [the removal, which flips the reader to one generation and deletes the migration]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/03-generation-stamp/03-09-SUMMARY.md
  modified:
    - test/edge/handlers/plugin/pending.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/index.test.ts
    - test/bridges/hooks/mcp-server-table.test.ts
    - test/architecture/config-state-consistency.test.ts
    - test/architecture/workflows-marker-coverage.test.ts
    - test/architecture/hooks-lifecycle.test.ts
    - test/transaction/with-state-guard.test.ts
    - test/integration/concurrent-install.test.ts
    - test/integration/hooks-dispatch-end-to-end.test.ts
    - test/integration/mcp-server-records.test.ts
    - test/integration/standalone-prune.test.ts
    - test/integration/workflow-kind-inversion.test.ts
key-decisions:
  - "GEN-01: the state guard's expected on-disk bytes interpolate STATE_SCHEMA_VERSION in the same literal, so the byte assertion keeps its meaning and follows the flip"
  - "GEN-01: the IsExact pins of ExtensionState['schemaVersion'] to 1 | 2 | 3 in compat-01-no-expansion and hooks-foundation are contracts about the accepted version set, so they stay for the removal"
  - "Every fixture this plan converted already carried every member STATE_SCHEMA requires; only the version changed"
metrics:
  duration: "about 1 h 15 min"
  completed: 2026-12-06
actuals:
  tokens: 2200
  tasks: 3
  commits: 3
plan_head_before: bbe1dabb0d1db4dcad4c3bd781888341007d063e
plan_head_after: 2571d4ff105554e534c0d988ed842ca59e4dc173
---

# Phase 3 Plan 09: Edge, Hooks, Architecture, Guard, and Integration Fixtures Summary

**Thirteen of the plan's 38 files wrote state at a literal version 1, 2, or 3; they now write `STATE_SCHEMA_VERSION`, and a strict-reader probe over all 38 files fails only in the two tests whose subject is the migration.**

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | Stamp the edge handler tests and prove the probe recipe | `55c6e26f` |
| 2 | Stamp the hooks bridge, architecture, and state-guard tests | `c936f2ca` |
| 3 | Stamp the integration tests; probe the whole plan | `2571d4ff` |

## What changed

- `test/edge/handlers/plugin/pending.test.ts`: the cold git source case's raw project `state.json` was version 2. The other fourteen edge handler files seed state only through `marketplace-seed.ts` (already converted); their `schemaVersion: 1` lines are `claude-plugins.json` configs and wire payloads, which stay.
- `test/bridges/hooks/event-router.test.ts` (22 sites), `index.test.ts`, `mcp-server-table.test.ts`; `test/architecture/config-state-consistency.test.ts` (two `saveState` seeds; the config at line 178 stays 1), `workflows-marker-coverage.test.ts`, `hooks-lifecycle.test.ts`: every `ExtensionState` literal and stub `loadState` result now uses the constant.
- `test/transaction/with-state-guard.test.ts`: every fixture outside the legacy-read case, including the three expected-bytes strings and the injected-save log line, which now interpolate the constant. The three `persistMigration` uses stay for the removal.
- `test/integration/{concurrent-install,hooks-dispatch-end-to-end,mcp-server-records,standalone-prune,workflow-kind-inversion}.test.ts`: the seeded state's version. `mcp-server-records.test.ts` was the strict-probe residue that the foundation plan named.
- Unchanged, because they write no readable state of their own: `manifest-read-agreement`, the remaining integration files (they seed through `mcp-plugin-seed.ts` or the commands themselves), and both `-child.ts` modules (they run `installPlugin` and `applyReconcile`, which write through `saveState`).

## Verification

- Each task's verify command passed in the worktree: the edge handler suite (667 tests), the ten task 2 files (395 tests), the eleven integration files (29 tests), and `npm run typecheck`.
- After the last commit: `npm run check:static` (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features) and `npm run test:unpaired` both exit 0. `npx fallow dupes` exits 0 before each commit.
- Acceptance greps: edge 0; hooks/architecture/guard 1 (`with-state-guard.test.ts:255`, the expected snapshot inside the listed legacy-read case); integration 0.
- Not run here: `npm run check` on the combined tree (the wave gate).

## Strict-reader probe

Recipe as planned (`git archive HEAD` into the scratchpad, `node_modules` symlinked, `loadState` patched to fail a non-object root, throw `StateGenerationError` for any version but `STATE_SCHEMA_VERSION`, take `marketplaces` as parsed with no fill and no persist, and `STATE_SCHEMA.schemaVersion` as `Type.Literal(STATE_SCHEMA_VERSION)`), constant kept at 3.

- One run over the fifteen edge handler files took 8 to 9 seconds; the whole-plan run over all 36 test files took 29 seconds; `tsc --noEmit` of the copy took about 94 seconds.
- Last run (HEAD `2571d4ff`): 871 tests, 869 pass, 2 fail, both listed below. `tsc` reports two errors in the plan's files, both type pins listed below.
- Baseline before any change: 1 failure in the edge files, 49 in the task 2 files (48 in `event-router.test.ts` and the architecture files), 13 in the integration files.

## Failing without the change

No scenario: the plan changes test fixtures only. Under the strict probe, before the change, the converted tests failed (for example `pending.test.ts` "previews a planned install of a cold git source without opening a connection (NFR-5)" rendered `{unreadable}`, and every `mcp-server-records.test.ts` case failed in `saveState` with `/schemaVersion: must be equal to constant`).

## Migration tests left for the removal

- `test/transaction/with-state-guard.test.ts`, "keeps a legacy state read in memory when migration persistence is disabled": writes a version 1 document with no `manifestPath` and asserts the filled snapshot and `persistMigration: false`.
- `test/integration/load-reconcile-race.test.ts`, "Concurrent first-load race: two first applies against state with legacy autoupdate and no claude-plugins.json leave one config whose single marketplace carries the legacy autoupdate": seeds a version 1 state with the legacy `autoupdate` member for the D-13 first-load capture.
- Type pins (fail `tsc` once the schema is a literal, no runtime failure): `test/architecture/compat-01-no-expansion.test.ts:743` and `test/architecture/hooks-foundation.test.ts:37`, `IsExact<ExtensionState["schemaVersion"], 1 | 2 | 3>`, with their comments about the migration. `compat-01-no-expansion.test.ts` "COMPAT-01: the default state declares the current schema version" also expects the literal `3` and will need the new value.

## Strict probe residue

None. No failure in the plan's files came from a file the plan does not own.

## Deviations from Plan

**1. [Rule 3 - Blocking] Probe recipe: `--import` path must be absolute.** With the plan's `--import ./scripts/isolated-pi-home.mjs`, the forked children of `load-reconcile-race.test.ts` (and `concurrent-install.test.ts`) run in another working directory, cannot resolve the relative path, and exit 1 before `ready`. The probe used `--import "$PWD/scripts/isolated-pi-home.mjs"`, as the verify commands already do. The copy's test file was not changed for the recorded runs.

**2. The commit hook ran no npm checks.** With a pathspec commit from this worktree, pre-commit reported `(no files to check)` for prettier and `npm run check:commit`, so the hook checked nothing for these test files. Prettier and ESLint were run on each task's files before committing, and `check:static` plus `test:unpaired` were run on the final tree (both pass).

**3. `node scripts/install-test-peers.mjs` was not run.** The worktree's `node_modules/.cache/optional-peers` is a link to the main checkout's installed peers; the integration files pass with them.

**4. No plan-head ledger file.** The worktree guard refused compound `git rev-parse --git-dir` commands; `plan_head_before` is the dispatch base `bbe1dabb`. Commit message files were written to the session scratchpad instead of the git dir, as the orchestrator asked.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: commits `55c6e26f`, `c936f2ca`, `2571d4ff` on HEAD
- FOUND: every modified file listed above (13 test files)
