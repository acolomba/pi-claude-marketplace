---
phase: 06-legacy-fence
plan: 15
subsystem: test-fixtures
tags: [RMV-06, fixtures, marketplace-record, lastSuccessfulManifest]
status: complete
requires:
  - "06-08 shared seed helpers that hold lastSuccessfulManifest"
provides:
  - "complete marketplace records in the extension load, registration, tools, plugin pending/uninstall/update handler, architecture, and hooks bridge tests"
affects:
  - "06-18 schema flip (lastSuccessfulManifest becomes required)"
tech-stack:
  added: []
  patterns:
    - "a seed writes its catalog from one local string and saves that string as the record's baseline"
    - "a seed that writes no catalog saves JSON.stringify({ name: <record name>, plugins: [] })"
key-files:
  created: []
  modified:
    - test/index.test.ts
    - test/edge/register.test.ts
    - test/edge/handlers/tools.test.ts
    - test/edge/handlers/plugin/pending.test.ts
    - test/edge/handlers/plugin/uninstall.test.ts
    - test/edge/handlers/plugin/update.test.ts
    - test/architecture/config-state-consistency.test.ts
    - test/architecture/manifest-read-agreement.test.ts
    - test/architecture/workflows-marker-coverage.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/mcp-server-table.test.ts
decisions:
  - "register.test.ts marketplaceRecordIn keeps the empty-catalog value although two of its cases run marketplace update: with the case's own catalog both path refreshes would report unchanged and the cases would lose their (updated) outcome"
  - "seedEnabledPlugin (index) and seedWorkflowPlugin (workflows-marker-coverage) hoist their catalog to a module constant, because a second site (an expected state, a separate record writer) must reuse the same string"
metrics:
  duration: "~45 min"
  completed: 2026-12-07
actuals:
  tokens: 2400
  tasks: 3
  commits: 3
plan_head_before: 5017031bb086816b39f017de1de543fe5ca82db2
plan_head_after: 2318ba3f35c53ac606eb30073bd204ebabcbc4bc
---

# Phase 6 Plan 15: Entry, edge, architecture, and hooks seeds hold a saved baseline Summary

Every marketplace record that the eleven test files build or write now holds
`lastSuccessfulManifest`: the exact catalog string the seed writes at the
record's `manifestPath`, or an empty catalog with the record's name when the
seed writes none. Under the 06-18 flip these files have no `tsc` error and no
failing case, and no case was left for the flip (RMV-06, decision 1).

## Starting values

Worked on base `5017031b` (HEAD was `5017031b`; no merge needed; the worktree
had all tracked files checked out). The start flip check ran on the eleven
files of this plan before any edit. It matches the plan's probe at `bb0b112d`
exactly, so wave 1 changed nothing here:

| File | `tsc` errors | Failing cases |
|------|------|------|
| test/bridges/hooks/event-router.test.ts | 7 | 45 |
| test/edge/handlers/tools.test.ts | 2 | 42 |
| test/edge/handlers/plugin/uninstall.test.ts | 0 | 39 |
| test/edge/register.test.ts | 2 | 28 |
| test/edge/handlers/plugin/update.test.ts | 0 | 24 |
| test/index.test.ts | 0 | 21 |
| test/architecture/manifest-read-agreement.test.ts | 0 | 12 |
| test/architecture/config-state-consistency.test.ts | 2 | 2 |
| test/architecture/workflows-marker-coverage.test.ts | 1 | 1 |
| test/edge/handlers/plugin/pending.test.ts | 0 | 1 |
| test/bridges/hooks/mcp-server-table.test.ts | 1 | 0 |

Total: 902 tests, 215 failing. Every failure came from the missing baseline.

## Tasks

| Task | Name | Commit | Files |
|------|------|--------|-------|
| 1 | The extension load cases record a saved baseline | 3b3fad49 | test/index.test.ts |
| 2 | The registration, tools, and plugin pending, uninstall, and update handler cases record a saved baseline | 5a24945d | the five edge files |
| 3 | The architecture and hooks bridge cases record a saved baseline | 2318ba3f | the three architecture and two hooks files |

Record sites and values:

- `index.test.ts`: `seedBlockingHookPlugin` (writes no catalog: empty `hooks`
  catalog); `seedEnabledPlugin` (catalog hoisted to `ENABLED_PLUGIN_CATALOG`,
  which the discovery-recovery case's `expectedState` also uses, because the
  case compares the state file after the load); the missing-dependency seed and
  `seedRecordedMcpPlugin` (catalog hoisted to a local); `seedUserOptionPlugin`
  (writes no catalog: empty `mp` catalog).
- `register.test.ts`: `marketplaceRecordIn` (empty catalog with the
  marketplace's name; see Deviations); `seedPrunableScope` (catalog hoisted).
  The third site already held the field: it is an expected state that `marketplace add` writes.
- `tools.test.ts`: `layoutMarketplace` (catalog hoisted);
  `seedUrlSourceMarketplace` (writes no catalog: empty catalog).
- `pending.test.ts`: the cold-git-source case (catalog hoisted).
- `uninstall.test.ts`: `seedInstalledPlugin` (empty `alpha` catalog; it is
  shared, it writes no catalog itself, and no uninstall case refreshes).
- `update.test.ts`: `seedMarketplace` (catalog hoisted; its cases run the
  PUP-2 sync, so the record holds the case's own catalog).
- `config-state-consistency.test.ts`: `pathMarketplaceRecord` (empty catalog;
  its case flips the autoupdate setting and refreshes nothing); the install
  case (catalog hoisted).
- `manifest-read-agreement.test.ts`: `seedScopedMarketplace` (catalog hoisted).
- `workflows-marker-coverage.test.ts`: `recordMarketplace` holds
  `MARKETPLACE_CATALOG`, the module constant `seedWorkflowPlugin` now writes.
- `event-router.test.ts`: four sites, none writes a catalog: empty catalogs
  named `user-catalog`, `project-catalog`, the `makeScopeState` marketplace,
  and `stale`.
- `mcp-server-table.test.ts`: `scopeState` (empty `<scope>-catalog`).

`npx fallow dupes --fail-on-issues` exited 0 before each commit; no clone
group was added.

## Flip check

Each run used a copy of the whole tracked tree with
`lastSuccessfulManifest: Type.String()` (`grep -c` printed 1), with
`node_modules` linked in. The copy was removed after the run.

**Task 1** (`test/index.test.ts`):
- `tsc`: 0 errors in the file. The run exits 2 overall: the remaining errors
  are in files that other plans own.
- Tests: 57 tests, 57 pass, 0 fail.

**Tasks 2 and 3** (the ten other files, one run after all edits):
- `tsc`: 0 errors in each of the ten files (exit 2 overall, all in files
  owned by other plans, e.g. `test/orchestrators/plugin/uninstall.test.ts` 23,
  `test/orchestrators/plugin/update-flow.test.ts` 19).
- Tests: 845 tests, 845 pass, 0 fail.

Real tree: `index.test.ts` 57/57; the ten other files 845/845. The commit hook
(`check:commit`: typecheck, lint, fallow, format, unpaired tests, direct
coverage of staged pairs) passed on each commit.

## Left for the flip

None. No case in these files changes its outcome when its record holds the
baseline.

## Stragglers

None.

## Deviations from Plan

**1. [Judgement call] `marketplaceRecordIn` in `test/edge/register.test.ts` keeps the empty-catalog value**
- **Found during:** Task 2
- **Issue:** The plan says a shared builder takes the case's catalog when one
  of its cases refreshes a marketplace. Two `marketplaceRecordIn` cases run
  `marketplace update` on a path record: "rebuilds completion rows through the
  cache that owns a successful registered update" and "D-PL2-10: the registered
  marketplace update runs the supplied missing-dependency step after its
  autoupdate". Both expect `(updated)`. With the case's own catalog as the
  baseline, `refreshRecord` finds no change and the outcome changes, so both
  cases would become cases left for the flip. Neither case is about the
  removed rule.
- **Fix:** The builder saves `JSON.stringify({ name, plugins: [] })`. That
  baseline differs from the catalog each update case writes, so both cases
  still report `(updated)`. Their subjects (completion rebuild after an update,
  the dependency step after an autoupdate) and their titles do not change. The
  other `marketplaceRecordIn` cases either write that same empty catalog or
  refresh nothing.
- **Commit:** 5a24945d

**2. [Environment] Commit messages written to the scratchpad**
- The worktree sandbox refuses writes to `$(git rev-parse --git-dir)`, so the
  three messages were written under the session scratchpad and passed with
  `git commit -F`.

**3. [Flake] The Task 3 commit hook failed once on `ssh-git-host.test.ts`**
- The hook failed only on the known flake "fails a reset, naming the pid,
  while a held probe still runs". The file failed alone once at load ~31, then
  passed alone 44/44. The commit then went through on the retry.

## Final gate

One full `npm run check` on `2318ba3f`, at load average 25 to 75 from the
parallel executors:

- `check:static`: passed (typecheck, lint, lint:workflows, fallow,
  format:check, test:corresponding, check:features).
- `test:unpaired`: passed.
- `test:integration`: 226/227. The one failure was
  `test/integration/subagent-hook-ownership.test.ts` "a main load stops the
  waiting hook of a child whose Pi died and keeps a live sibling's"
  (`set_model did not finish within 30000 ms`). It passed alone (1/1). The
  chain stopped there, so the rest ran by hand:
- `test:cucumber`, adapter profile: 2574/2576. Two failures:
  `features/hook/async.feature:508` (the hook `wake` logged no start within
  19.9 s) and `features/marketplace/credentials.feature:299` (the
  authenticated request was still `pending` at the assertion). Run alone,
  `credentials.feature:299` passed. `async.feature:508` timed out on hook
  start twice more, alone, at load average 74. This is the hook-start timeout
  that 06-08 also saw at load 100, and it passed there at load 17.
- `test:cucumber`, builtin profile: 249/249.
- `test:coverage:direct:all`: passed, `coverage/direct.lcov` 402 records.

The cucumber suite imports none of the eleven test files that this plan
changes. A grep over `features/` and `scripts/` finds none of them.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All three task commits (3b3fad49, 5a24945d, 2318ba3f) are ancestors of HEAD.
The eleven modified files exist. `git show --name-only --format= 3b3fad49
5a24945d 2318ba3f -- extensions test/edge/handlers/marketplace-seed.ts`
prints nothing.
