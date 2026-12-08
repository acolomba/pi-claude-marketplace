---
phase: 06-legacy-fence
plan: 06
subsystem: hooks
tags: [async-rewake, orphan-reap, rmv-06, rmv-08]
status: complete

requires: []
provides:
  - killOrphanGroup sends SIGKILL to the orphan's process group only; a failed group kill reaches the caller's catch with no bare-pid kill
affects: []

actuals:
  tokens: 1600
  tasks: 2
  commits: 2
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: 2b2d975467af79976b653fd08dcc5e07c5bdffe5

tech-stack:
  added: []
  patterns:
    - "A test that seeds a pid-table orphan for the reap spawns it detached, as production spawns every async hook"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
    - test/bridges/hooks/event-router.test.ts

key-decisions:
  - "killOrphanGroup stays a named one-line function with its doc, as the plan's artifact asks, rather than being inlined at its two callers"
  - "The event-router reload case's orphan is spawned detached (process.platform !== \"win32\", the same form as hook-script-cleanup.test.ts) instead of the case being reworked, so it still proves the reload reaps a real orphan with SIGKILL"

requirements-completed: [RMV-06, RMV-08]

duration: 130min
completed: 2026-12-07
---

# Phase 6 Plan 06: Group-only orphan kill Summary

The async-rewake orphan reap now sends SIGKILL only to the process group an orphan leads (`probes.killProbe(-pid, "SIGKILL")`). The fallback that killed the bare pid when the group kill failed is gone, so a pid that leads no group (one an earlier release left, or a reused pid) is never killed.

## Performance

- Tasks: 2 of 2
- Commits: 2 (`c028d016`, `2b2d9754`)

## Task Commits

| Task | Name | Commit | Files |
| ---- | ---- | ------ | ----- |
| 1 | An orphan's group is killed and nothing else | `c028d016` | `registry.ts`, `registry.test.ts` |
| 2 | The whole tree passes with the group-only kill | `2b2d9754` | `test/bridges/hooks/event-router.test.ts` (straggler) |

## Base

Worked on `e676c948` (HEAD already contained it; no merge needed).

## Starting values

Measured on `e676c948` before the first edit. All match the plan's `bb0b112d` values.

| Gate | HEAD value (plan) | Measured |
| ---- | ----------------- | -------- |
| `grep -c 'probes.killProbe(pid, "SIGKILL")' registry.ts` | 1 | 1 |
| `grep -c 'an earlier release spawned' registry.ts` | 1 | 1 |
| `grep -c 'kills an owned orphan alone when it leads no process group' registry.test.ts` | 1 | 1 |
| `grep -c '{ pid: 31_009, signal: "SIGKILL" }' registry.test.ts` | 1 | 1 |

After the commits each count is 0.

## What changed

- `killOrphanGroup` (`registry.ts`) is now the group kill alone. A throw reaches each caller's existing `catch`: the pid-table reap debug-logs `orphan <pid> kill failed`, and the child-journal reap returns `false`. The marker match, the owner check, and the Linux-only gate before the kill are unchanged. `async-rewake/pid-table.ts` is untouched.
- Its doc now says that every async hook is spawned `detached` and leads its own group, and that a pid leading no group is not killed because it may name a process that reused the pid (RMV-06).

## Deleted tests

- Deleted: "kills an owned orphan alone when it leads no process group". Its behavior (a bare-pid SIGKILL after an `ESRCH` group kill) no longer exists.
- Converted: "contains an owned orphan kill failure and still unlinks the table". The expected calls now end at `{ pid: -31_009, signal: "SIGKILL" }`. The case proves that a failed group kill is never followed by a kill of the bare pid, and that the table is still unlinked (`ENOENT`).

The registry file runs 150 tests and all pass. Direct coverage of `registry.ts` stays at 100% (`npm run test:coverage:direct` exits 0).

## Orphans

None. `npx fallow dead-code --fail-on-issues` exits 0 after the removal.

## Stragglers

- `test/bridges/hooks/event-router.test.ts` ("reload resets lifecycle state before hydrating routes, reaping orphans, and registering handlers"). The case seeds a pid-table orphan with a real `spawn` and waits for the reload's reap to kill it (`{ code: null, signal: "SIGKILL" }`). It spawned the orphan without `detached`, so the orphan stayed in the test runner's process group, and only the removed bare-pid fallback could kill it. After Task 1, the group kill got `ESRCH` and `await persistedOrphanExit` never resolved. The direct-coverage worker for `event-router.ts` hung for 53 minutes, until I killed it. Fixed in `2b2d9754` by spawning the orphan with `detached: process.platform !== "win32"`, the same form `test/architecture/hook-script-cleanup.test.ts` already uses. Failing before the fix: the case is cancelled at a 60 s `--test-timeout` (300 pass, 1 cancelled). After the fix: 301 of 301 pass, and direct coverage of `event-router.ts` exits 0. No other wave-1 plan lists this file in its `files_modified`.

## Deviations from Plan

**1. [Rule 1 - Bug] The event-router reload case relied on the removed fallback**
- **Found during:** Task 2 (`npm run check`, the `test:coverage:direct:all` stage)
- **Issue:** see `## Stragglers`. Task 1's own verify did not run this file, and the commit hook ran direct coverage for the staged pairs only, so the hang surfaced only in the full run.
- **Fix:** spawn the seeded orphan `detached`, as production spawns every async hook.
- **Files modified:** `test/bridges/hooks/event-router.test.ts`
- **Commit:** `2b2d9754`

No call list, count, or row order differed from the plan.

## Verification

- Task 1: the registry test file (150 pass), direct coverage of `registry.ts` (exit 0), `npm run typecheck` (exit 0), ESLint on both files with `--max-warnings 0` (exit 0), and `npx fallow dead-code --fail-on-issues` (exit 0). The commit hook's `npm run check:commit` passed.
- Task 2, first `npm run check` (after `c028d016`, load average about 60 to 70 from the parallel executors): exit 1. All static stages, `test:unpaired`, and `test:integration` passed. The adapter cucumber profile had 2 failures out of 2571:
  - `features/plugin/state-generation.feature:168`: an extra "No models available" banner. It passed when run alone.
  - `features/hook/async.feature:508` ("A background hook process that ignores SIGTERM stops at its timeout"): `the hook wake logged no start within 19945 ms`. It failed twice when run alone under the same load, and it also failed alone with the base (`e676c948`) `registry.ts` restored. So the failure was load, not this change. The scenario never reaches `killOrphanGroup`: it starts with no pid table.
  - I ran the builtin profile by hand (248 of 249 pass). The one failure was a 90 s Pi start timeout in `features/mcp-server/agent-grants.feature:332`, an area this plan does not touch. `test:coverage:direct:all` then hung on the straggler above.
- Task 2, second `npm run check` (after `2b2d9754`, load average about 10 to 14): **exit 0**. Adapter profile 2571 of 2571 scenarios pass, builtin profile 249 of 249, and the merged direct LCOV has 402 records.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-07 is mitigated: the bare-pid SIGKILL is removed, and the kill-failure case pins the call list with no bare-pid kill.

## Self-Check: PASSED

- `registry.ts`, `registry.test.ts`, and `event-router.test.ts` exist with the changes described.
- Commits `c028d016` and `2b2d9754` are ancestors of HEAD. `git rev-list --count e676c948..HEAD` is 2.
