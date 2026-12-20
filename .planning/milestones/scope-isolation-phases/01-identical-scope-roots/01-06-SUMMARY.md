---
phase: 01-identical-scope-roots
plan: 06
subsystem: reset
tags: [scope-roots, reset, sweep, lock, race]

requires:
  - phase: 01-identical-scope-roots
    provides: "scopeRootsRelation and ScopeRootsRelation in persistence/scope-roots.ts, and the command gate that refuses reset before it starts (plan 01-02)"
provides:
  - "ScopeRootsChangedError in shared/errors.ts (readonly relation: shared | uncertain; a message that names no path)"
  - "sweepScope options gain cwd; sweepScope takes a defaulted third parameter relate = scopeRootsRelation"
  - "recheckScopeRoots: the first statement of sweepLocked (under the scope lock) and of sweepWithoutRoot (before the unlocked removals)"
  - "reset.ts sweepForRebuild passes cwd: opts.cwd, and the composition type's sweep options declare cwd"
affects: [01-08 docs]

actuals:
  tokens: 8100
  tasks: 2
  commits: 2
plan_head_before: c1e0ea7b1cba69651aa69744e733afcf03cbeaac
plan_head_after: 08597c1828b7f1fdf3e164e3614a2c4ebfd9e4ab

tech-stack:
  added: []
  patterns:
    - "A destructive step that holds a lock checks the scope roots again as its first statement and throws a typed error, which the step's existing catch turns into the scope's one failed row"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - test/shared/errors.test.ts
    - test/orchestrators/reset/sweep.test.ts
    - test/orchestrators/reset/reset.test.ts

key-decisions:
  - "The recheck lives in one helper, recheckScopeRoots, that both sweep paths call first; the refused row reuses failureRow, so classifyReadPassThrow gives it reason unreadable and no reason joins the closed set"
  - "The relation parameter's type is written inline in the exported sweepScope signature, and the private alias derives from it, because fallow reports an exported signature that names a same-file private type (private-type-leak)"
  - "The tests' relation stub answers shared only for the working folder the sweep should pass, and distinct for any other folder, so a sweep or reset that passed the wrong folder fails the case without asserting stub calls"

patterns-established:
  - "Recheck-under-lock: compute the scope-roots relation again after the lock is taken, before the first read and write"

requirements-completed: [ISO-05]

coverage:
  - id: D1
    description: "A locked sweep whose roots became shared after the lock refuses with one failed row (unreadable, no path), returns no result, and leaves state.json, the absent base config, the extension folder, the agent files, and mcp-adapter.json byte for byte; with distinct roots it sweeps as before"
    requirement: ISO-05
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts (ISO-05 locked cases)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A reset run whose sweep finds the roots shared for the reset's own folder reports that row and does not rebuild the scope"
    requirement: ISO-05
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/reset.test.ts#ISO-05: a sweep that finds the scope roots of the reset's folder one store under its lock reports its row, and the scope is not rebuilt"
        status: pass
    human_judgment: false
  - id: D3
    description: "A scope with no extension folder whose roots are shared or uncertain refuses with one row and keeps its marked mcp-adapter.json and mcp.json entries and its agent files; a refused sweep retried with distinct roots sweeps"
    requirement: ISO-05
    verification:
      - kind: unit
        ref: "test/orchestrators/reset/sweep.test.ts (ISO-05 / RST-02 rootless cases and the retry case)"
        status: pass
    human_judgment: false
  - id: D4
    description: "ScopeRootsChangedError carries its relation and a message that names no path"
    requirement: ISO-05
    verification:
      - kind: unit
        ref: "test/shared/errors.test.ts#ScopeRootsChangedError"
        status: pass
    human_judgment: false

duration: 22min
completed: 2026-12-18
status: complete
---

# Phase 1 Plan 06: Reset rechecks the scope roots before its first write Summary

**Reset passes its working folder to each sweep. Each sweep checks the scope roots again, under the scope lock or just before its unlocked removals, and throws `ScopeRootsChangedError` when the roots became one folder or cannot be told apart. The scope gets one failed row, changes nothing, and is not rebuilt.**

## Performance

- **Duration:** about 22 min of work, plus about 21 min for the full `npm run check`
- **Started:** 2026-12-18T20:10:00Z
- **Completed:** 2026-12-18T20:33:00Z
- **Tasks:** 2
- **Files modified:** 6

## Accomplishments

- `ScopeRootsChangedError` in `shared/errors.ts` has a readonly `relation` (`shared` or `uncertain`). Its message is `the project and user scopes became one store while the reset ran, so nothing was changed`, which names no path. Its doc comment cites ISO-05 and D-SI-01.
- `sweepScope` takes `cwd` in its options and a defaulted third parameter `relate = scopeRootsRelation`. `index.ts` still passes the real `sweepScope` unchanged.
- `recheckScopeRoots` is the first statement of `sweepLocked`, which runs after the lock is taken and before `readEarlierState`, the config read, and the config write. It is also the first statement of `sweepWithoutRoot`, before the config read and the marker-checked removals (RST-02). The existing catch of `sweepScope` turns the throw into the scope's one `invalid-block` row, with reason `unreadable` and a redacted cause.
- `sweepForRebuild` in `reset.ts` passes `cwd: opts.cwd`. A sweep that returns no result is not rebuilt, as before.
- The state lock keeps its path and options. Nothing in `transaction/with-state-guard.ts` changed.

## Task Commits

1. **Task 1: A reset whose roots became one store after the gate refuses that scope under its lock (tracer)** - `51ddda3a` (feat)
2. **Task 2: The unlocked sweep re-checks too, and a retry after the roots part sweeps normally** - `08597c18` (feat)

Tracer gate (Task 1): auto mode is off, and the human-verify mode is end-of-phase with an automated-only `<verify>`. The verify command was run again after the commit hook passed, and it was green, so the plan went on to Task 2.

## Files Created/Modified

- `extensions/pi-claude-marketplace/shared/errors.ts` - `ScopeRootsChangedError`
- `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts` - the `cwd` option, the `relate` parameter, and `recheckScopeRoots` on both sweep paths
- `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts` - passes `cwd: opts.cwd`; the composition type declares `cwd`
- `test/shared/errors.test.ts` - the error's case for each relation
- `test/orchestrators/reset/sweep.test.ts` - `sweepOptions(locations, keepData)` now sets `cwd`; five ISO-05 cases
- `test/orchestrators/reset/reset.test.ts` - a reset run composed with the real sweep and a shared relation for its folder

## TDD Gate Compliance (Task 2)

- **RED:** `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=tap --test-name-pattern="ISO-05" test/orchestrators/reset/sweep.test.ts` exited 1. The target `ISO-05 / RST-02: a scope with no extension root whose scope roots are shared refuses with one row and keeps its marked entries and agent files` failed on its first assertion: expected `undefined`, actual `{ kind: 'swept', view: { marketplaces: [], workflowNames: [] } }`. `gsd-tools check tdd-red-evidence` returned `RED_EVIDENCE_OK` (`target_test_failed`). Semantic assessment: the target ran and failed on the planned assertion, because the unlocked sweep removed the marked entries with no recheck. The uncertain case and the retry case failed the same way. There was no load or fixture fault.
- **GREEN:** after the recheck went into `sweepWithoutRoot`, all 44 cases of `sweep.test.ts` pass, and direct coverage of `sweep.ts` is 100%.
- **Commit shape:** the plan's executor protocol asks for one commit per task. A test-only RED commit would also fail the commit hook's direct coverage run. So RED and GREEN share commit `08597c18`, and the RED evidence above is the record.

## Verification

- Task 1 verify: the owner tests of the three pairs (253 cases), `npm run typecheck`, `npm run fallow`, and direct coverage of `shared/errors.ts`, `orchestrators/reset/sweep.ts`, and `orchestrators/reset/reset.ts` all passed.
- Task 2 verify: `sweep.test.ts` (44 cases), `npm run typecheck`, `npx fallow dupes`, and direct coverage of `sweep.ts` all passed.
- Fail-without-change checks (each change was undone afterwards): with the `sweepLocked` recheck removed, the locked shared case fails. With `cwd: "/elsewhere"` in place of `cwd: opts.cwd` in `reset.ts`, the reset case fails.
- The commit hook (`check:commit`) passed on both commits.
- **`npm run check` on `08597c18`, the final code commit: exit 0.** The cucumber adapter profile ran 2707 scenarios and the builtin profile ran 249, and all passed. The reset features and the reset scenarios of `shared-scope-roots.feature` were among them.
- Acceptance greps: `export class ScopeRootsChangedError extends Error` occurs once in `errors.ts`. `ScopeRootsChangedError` occurs 3 times in `sweep.ts`, `cwd: opts.cwd` occurs 2 times in `reset.ts`, and `ISO-05` occurs 4 times in `sweep.test.ts`.

## Behavioral Coverage

The refusal that a user can see ships with its scenarios in `features/plugin/shared-scope-roots.feature` (plan 01-02): scoped, unscoped, old generation, and retry after restart. This plan closes a race between the command gate and the sweep's first write. A scenario cannot reach that window without a race, so unit tests carry its proof.

## Decisions Made

See key-decisions in the frontmatter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fallow private-type-leak on the relation parameter**
- **Found during:** Task 1 (`npm run fallow`)
- **Issue:** A private alias `RelateScopeRoots` in the exported `sweepScope` signature failed `fallow dead-code` as a private type leak.
- **Fix:** The signature writes the function type inline, and the private alias derives from it (`NonNullable<Parameters<typeof sweepScope>[2]>`), as `SweepOptions` already did.
- **Files modified:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts`
- **Commit:** `51ddda3a`

**2. [Process] RED and GREEN for Task 2 share one commit**
- See TDD Gate Compliance above. The plan's protocol asks for one commit per task, and the commit hook would refuse a commit with a failing test.

Otherwise, the plan was executed as written.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-01-14 is mitigated by the recheck on both sweep paths. T-01-15 is mitigated because the error message names no path and the row goes through `failureRow`'s redaction.

## Self-Check: PASSED

- All six modified files exist, and commits `51ddda3a` and `08597c18` are ancestors of HEAD.
