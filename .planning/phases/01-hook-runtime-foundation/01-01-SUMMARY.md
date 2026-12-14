---
phase: 01-hook-runtime-foundation
plan: 01
subsystem: hooks
status: complete
tags: [hooks, environment, cucumber, harness]
requires: []
provides:
  - "CLAUDE_CODE_CHILD_SESSION, CLAUDE_PID, and CLAUDE_EFFORT in every hook command's environment (HVAR-01, HVAR-02)"
  - "HookEnvContext.effort"
  - "The `{pi pid}` run token (projectPiPid) and the world's set of started Pi pids (rememberStartedPi, startedPis)"
affects: [01-10, 01-11]
tech-stack:
  added: []
  patterns:
    - "Per-hook variables set after the session spread in prepareHookEnv, never on process.env"
    - "A launch callback (onPiStarted) reports each started Pi's pid to the scenario world"
key-files:
  created:
    - test/architecture/hook-run-tokens.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
    - test/bridges/hooks/hook-env.test.ts
    - test/bridges/hooks/dispatch-exec.test.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
    - test/architecture/hooks-async-rewake.test.ts
    - features/lib/hook-run-tokens.ts
    - features/lib/pi-process.ts
    - features/lib/pi-tui.ts
    - features/lib/pi-one-shot.ts
    - features/lib/subagent-hook-session.ts
    - features/support/world.ts
    - features/step_definitions/hook/runs.steps.ts
    - features/step_definitions/hook/tool-use.steps.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - "22 feature files under features/hook, features/plugin, and features/skill"
key-decisions:
  - "CLAUDE_EFFORT is the dispatch context's level with no mapping (D-PG6-10); with no level, an inherited value is deleted"
  - "CLAUDE_CODE_SESSION_ATTENDED is never set or removed by prepareHookEnv (D-RG1-01)"
  - "A one-shot Pi (json or print mode) reports its pid through OneShotLaunch.onPiStarted, which the world's oneShotPiLaunch fills"
requirements-completed: [HVAR-01, HVAR-02, HVAR-03]
duration: 28 min
completed: 2026-12-14
estimate:
  tokens: 90000
  tasks: 2
actuals:
  tokens: 147000
  tasks: 2
  commits: 2
plan_head_before: 45baef439668a314f729f58df9f062a7ec8b973a
plan_head_after: 4301456d
coverage:
  - deliverable: "Per-hook CLAUDE_CODE_CHILD_SESSION, CLAUDE_PID, CLAUDE_EFFORT in both lanes; CLAUDE_CODE_SESSION_ATTENDED untouched"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/bridges/hooks/hook-env.test.ts"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/dispatch-exec.test.ts#A real hook child (whole environment)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/async-rewake/registry.test.ts#registers one child and rewakes the idle session through complete public cleanup"
        status: pass
      - kind: unit
        ref: "test/architecture/hooks-async-rewake.test.ts#keeps PreToolUse hook environments equal across sync and async lanes except the marker"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/bridges/hooks/hook-env.test.ts"
        status: pass
  - deliverable: "`{pi pid}` token and every whole-runs table and complete-mcp-input record updated"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/architecture/hook-run-tokens.test.ts"
        status: pass
      - kind: command
        ref: "npm run check:features"
        status: pass
      - kind: cucumber
        ref: "npm run test:cucumber:profile -- --profile builtin features/hook features/plugin/subagent-child.feature features/plugin/project-locality.feature features/plugin/project-trust.feature features/skill/model-reads.feature"
        status: pass
      - kind: cucumber
        ref: "adapter profile over the same paths: 344 of 352 passed before the one-shot fix; the 8 json-mode failures then passed in a rerun of features/hook/session-end.feature, features/hook/session.feature, features/plugin/subagent-child.feature (69 of 69)"
        status: pass
---

# Phase 01 Plan 01: Per-hook Claude Code variables Summary

Every hook command now gets `CLAUDE_CODE_CHILD_SESSION=1`, `CLAUDE_PID` (Pi's own pid), and `CLAUDE_EFFORT` (the session's Claude level, or none) from `prepareHookEnv`, in both dispatch lanes, without touching Pi's `process.env`. The cucumber harness states the new variables in all 215 whole-runs tables and 6 complete-mcp-input records through a `{pi pid}` token.

## Performance

- Duration: about 28 min (17:05Z to 17:33Z)
- Tasks: 2 of 2
- Files: 37 changed (36 planned files plus `features/lib/pi-one-shot.ts`)

## Accomplishments

- `prepareHookEnv` sets `CLAUDE_CODE_CHILD_SESSION` and `CLAUDE_PID` after the session spread, sets `CLAUDE_EFFORT` from `HookEnvContext.effort`, and deletes an inherited `CLAUDE_EFFORT` when the context has no level (HVAR-01, HVAR-02). It does not touch `CLAUDE_CODE_SESSION_ATTENDED` (HVAR-03, D-RG1-01).
- New hook-env cases cover replacement of inherited values (`0`, `1`, empty), each of the five levels, removal with no level, a lane `extra` that names the variables, the three `CLAUDE_CODE_SESSION_ATTENDED` inputs, and an unchanged `process.env`. Against the old `hook-env.ts`, 15 cases across the four test files fail.
- The real-spawn tests of both lanes expect the two new keys and no inherited `CLAUDE_EFFORT`. The lane-parity test also pins the two values.
- `projectPiPid` maps a `CLAUDE_PID` to `{pi pid}` only for the exact decimal pid of a Pi that the scenario started. The world keeps those pids in an instance field. The pids come from the run's Pi, `usePiWith`, `startProfilePi` (which covers `restartPi`), `startSessionInAnotherProject`, `startTuiSession` (from the bridge's ready line), one-shot Pis, and subagent hook sessions.
- A throwaway script (kept in the scratch directory, not committed) added the columns to 215 tables in 22 feature files, added `CLAUDE_EFFORT` to the three effort tables, and changed the 6 JSON records.

## Task Commits

1. Task 1: per-hook variables in prepareHookEnv: `4eeb34d5` (feat)
2. Task 2: the `{pi pid}` token and the scripted table edit: `4301456d` (test)

## Verification run

- Task 1 `<verify>`: the four unit files (293 pass), `npm run test:coverage:direct -- test/bridges/hooks/hook-env.test.ts` (exit 0), and the three non-comment grep counts (each at least 1). All of `test/bridges/hooks/**` and `test/architecture/**` passed too (3,200 tests).
- Task 2 `<verify>`: `test/architecture/hook-run-tokens.test.ts` (11 pass), `npm run check:features` (exit 0), the three grep counts (0, 0, and at least 1). Adapter profile: the first run had 8 failures, all json-mode scenarios (see the deviation below). After the fix, a rerun of the three affected feature files passed 69 of 69. The full adapter run was not repeated after the fix. Builtin profile over all the listed paths: 32 of 32 passed.
- Plan `<verification>`: the five unit files together, 304 pass.

## Decisions Made

- Tables were re-padded so that each column is as wide as its widest cell, as the plan says. Many existing tables had ragged padding, so the re-pad also changed columns that got no new cell in 45 tables. That is whitespace only.
- `onPiStarted` is optional on `SubagentHookSessionOptions` and on `OneShotLaunch`. So `test/integration/subagent-hook-ownership.test.ts`, which builds the options by hand, needs no change.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] One-shot json-mode Pis were not in the started-pid set**
- Found during: Task 2, adapter cucumber run
- Issue: 8 scenarios in `session.feature` and `session-end.feature` run hooks in a one-shot Pi that `runOneShotPi` (`features/lib/pi-one-shot.ts`) spawns. The plan did not list that file, so their `CLAUDE_PID` showed raw (for example `1651484`). Pi did not re-exec itself. The pid was a real Pi that the harness had not recorded.
- Fix: `OneShotLaunch` gained an optional `onPiStarted` callback, which `runOneShotPi` calls right after the spawn. The world's `oneShotPiLaunch()` fills it with `rememberStartedPi`. `sessionOptions` in subagent-hooks.steps.ts reuses that callback for subagent hook sessions.
- Files modified: `features/lib/pi-one-shot.ts`, `features/support/world.ts`, `features/step_definitions/plugin/subagent-hooks.steps.ts`
- Verification: the three affected feature files pass under the adapter profile (69 of 69)
- Commit: `4301456d`

**2. [Rule 1 - Bug] A test compared process.env directly**
- Found during: Task 1
- Issue: `assert.deepStrictEqual(process.env, copy)` fails because `process.env` is an exotic object, not a plain one.
- Fix: the new cases compare `{ ...process.env }` with the copy.
- Commit: `4eeb34d5`

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug). **Impact:** one file outside the plan's list (`features/lib/pi-one-shot.ts`). No change in scope.

## Questionable decisions

- Commit attribution: the orchestrator's rules file names `Claude Fable 5.2` in the `Co-Authored-By` line. The session's attribution instruction names `Claude Opus 5.5`, which is the model that ran this plan. I used `Claude Opus 5.5`. The other option was to copy the rules file's line as written.
- Re-padding: I followed the plan's rule of minimal column widths. In 45 already-ragged tables this rewrote padding in columns that did not change. The other option was to keep each column's old width and only pad the new cells, which gives a smaller diff.
- The effort tables: in the `tool-use.feature` outline, the UserPromptSubmit row also gets `CLAUDE_EFFORT=<level>`, although its `effort` stdin cell is empty. The plan asks for this because the variable comes from the dispatch context, and the scenarios pass. The other option was to treat the variable as following the stdin field per event, which the plan and Claude Code's contract do not support.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 01-02. Plan 01-10 adds the launch-environment scenarios for HVAR-02 and HVAR-03 on top of this harness.

## Self-Check: PASSED

- FOUND: test/architecture/hook-run-tokens.test.ts
- FOUND: 4eeb34d5 (ancestor of HEAD)
- FOUND: 4301456d (ancestor of HEAD)
