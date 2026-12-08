---
phase: 06-legacy-fence
plan: 08
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires: []
provides:
  - "five shared seed helpers that build marketplace records holding lastSuccessfulManifest"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
  - "wave-2 fixture plans (records built outside the helpers)"
tech-stack:
  added: []
  patterns:
    - "a seed helper writes its catalog from one local string and saves that string as the record's baseline"
key-files:
  created: []
  modified:
    - test/orchestrators/plugin/install-flow-fixture.ts
    - test/orchestrators/scope-state-seeds.ts
    - test/orchestrators/plugin/marketplace-seed.ts
    - test/orchestrators/plugin/seed-unconstrained-target.ts
    - test/integration/mcp-plugin-seed.ts
decisions:
  - "seedCatalogScope reads the baseline back from manifestPath, as the plan says, rather than changing publishCatalog to return its string"
  - "marketplaceRecord, which writes no catalog, holds JSON.stringify({ name, plugins: [] })"
metrics:
  duration: "~100 min (most of it waiting on a machine at load 50-100)"
  completed: 2026-12-07
actuals:
  tokens: 2600
  tasks: 2
  commits: 2
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: f4eabfb4b8839e1019c75542d76b519b9d74a68c
---

# Phase 6 Plan 08: Shared seed helpers hold a saved baseline Summary

Every marketplace record that the five shared test seed helpers build now
holds `lastSuccessfulManifest`, the exact catalog text the helper wrote (or an
empty catalog with the record's name for `marketplaceRecord`), so the 06-18
flip that makes the field required leaves no `tsc` error in the helpers and
fails no case in the eleven files built only on them (RMV-06, decision 1).

## Starting values

Worked on base `e676c948` (contains `bb0b112d`; `git merge-base HEAD e676c948`
printed `e676c948`, so no merge was needed). Values match the plan's HEAD values:

| Gate | HEAD value (`bb0b112d`) | This tree |
|------|------|------|
| `grep -c lastSuccessfulManifest` in each of the five helpers | 0 | 0 |
| `persistence/state-io.ts` field | `Type.Optional(Type.String())` at 431 | same, line 431 |
| Flip check `tsc` errors in each helper | 1 | 1 for the four untouched helpers after Task 1 (fixture: 0) |

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The install fixture's catalog scope holds its catalog as the baseline | 5be4e7a4 | test/orchestrators/plugin/install-flow-fixture.ts |
| 2 | The scope-state, marketplace, unconstrained-target, and MCP seeds hold a baseline | f4eabfb4 | test/orchestrators/scope-state-seeds.ts, test/orchestrators/plugin/marketplace-seed.ts, test/orchestrators/plugin/seed-unconstrained-target.ts, test/integration/mcp-plugin-seed.ts |

- `seedCatalogScope` hoists `manifestPath` into a local and sets
  `lastSuccessfulManifest: await readFile(manifestPath, "utf8")` after
  `publishCatalog` wrote it. `publishCatalog` and `offerGitPlugin` are unchanged.
- `seedMarketplaceRecord`, `seedUnconstrainedTarget`, and `seedMcpPlugin` hoist
  their `JSON.stringify(...)` catalog into `const catalog`, write it, and save
  it as `lastSuccessfulManifest`.
- `marketplaceRecord` sets `lastSuccessfulManifest: JSON.stringify({ name, plugins: [] })`.

## Flip check

Run on a copy of the whole tracked tree (working-tree contents) with the field
flipped to `Type.String()` (`grep -c` printed 1), `node_modules` symlinked, the
copy removed afterwards.

**Task 1** (after the fixture edit, before Task 2):
- `tsc`: exit 2 overall (71 files still error; other plans own them). 0 errors
  in `install-flow-fixture.ts`; 0 errors in `install-flow-planning.test.ts`,
  `install-flow-dependency-ledger.test.ts`, `install-flow.test.ts`.
- Tests: the three files, 57 tests, 57 pass, 0 fail.

**Task 2** (after all five helpers):
- `tsc`: exit 2 overall (67 files still error; other plans own them). 0 errors
  in each of the five helpers; 0 errors in each of the eleven files built only
  on them (`plugin-options`, `plugin-path`, `reset/reset`,
  `marketplace/update.messaging`, `plugin/update-cascade`,
  `integration/mcp-adapter-entry-conformance`, `integration/mcp-verdict-list`,
  `integration/mcp-verdict-update`, `install-flow-planning`,
  `install-flow-dependency-ledger`, `install-flow`).
- Tests: the eleven files, 203 tests, 203 pass, 0 fail.

## Real-tree runs

- Task 1: the seven fixture users, 486 tests, 486 pass; `npm run typecheck` and
  `npm run lint` exit 0.
- Task 2: the fifteen users the verify names, 923 tests, 923 pass.
- `npm run check` (one full run, at load average 50 to 100 from the parallel
  executors): `check:static` passed (typecheck, lint, lint:workflows, fallow,
  format:check, test:corresponding, check:features). `test:unpaired` failed
  only on the known flake `test/architecture/ssh-git-host.test.ts` "fails a
  reset, naming the pid, while a held probe still runs"; that file passed alone
  (44/44). The remaining stages were then run by hand:
  - `test:unpaired`: passed.
  - `test:integration`: 226/227; the one failure was
    `test/integration/subagent-hook-ownership.test.ts` "a main load stops the
    waiting hook of a child whose Pi died..." (`set_model did not finish within
    30000 ms`). It also failed alone at load ~56, and passed alone (1/1) once
    the load fell to ~17. The file runs real Pi processes through
    `features/lib` and imports none of the five helpers.
  - `test:cucumber` adapter profile: 2567/2571. The four failures were
    timeouts or load races (`subagent-child.feature:432` step timeout,
    `credentials.feature:280` one 401 request fewer than expected,
    `hook/async.feature:508` hook start not logged in 19.9 s,
    `state-generation.feature:155` Pi's "No models available" warning
    rendered before the reload line). All four timed out again at load ~100,
    then passed together (4/4, 53/53 steps) at load ~17. Cucumber uses
    `features/lib`, not the test helpers this plan changes.
  - `test:cucumber` builtin profile (skipped by the adapter failure): 249/249.
  - `test:coverage:direct:all`: passed, `coverage/direct.lcov` 402 records.

## Deviations from Plan

None - plan executed exactly as written. No case changed outcome, subject, or title.

## Stragglers

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both task commits (5be4e7a4, f4eabfb4) are ancestors of HEAD; the five modified helpers exist and each holds one `lastSuccessfulManifest` line; `git show --name-only --format= 5be4e7a4 f4eabfb4 -- extensions` prints nothing.
