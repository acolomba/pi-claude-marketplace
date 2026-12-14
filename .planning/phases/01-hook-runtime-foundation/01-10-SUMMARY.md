---
phase: 01-hook-runtime-foundation
plan: 10
subsystem: hooks
status: complete
tags: [hooks, environment, cucumber, harness]
requires:
  - "01-01: prepareHookEnv sets CLAUDE_EFFORT from the session level and deletes an inherited one with no level"
provides:
  - "The Given `pi runs with a scripted model that reasons and inherits these variables:` in features/step_definitions/model.steps.ts"
  - "Two launch-environment scenarios in features/hook/process.feature (HVAR-02, HVAR-03)"
affects: []
tech-stack:
  added: []
  patterns:
    - "A profile Pi gets inherited variables only through the launch file and PI_LAUNCH_ENVIRONMENT_EXTENSION; the Given checks that Pi applied exactly them"
key-files:
  created: []
  modified:
    - features/step_definitions/model.steps.ts
    - features/hook/process.feature
key-decisions:
  - "The launch-environment Given takes a two-column name and value table and fails on a repeated name"
requirements-completed: [HVAR-02, HVAR-03]
duration: 7 min
completed: 2026-12-14
estimate:
  tokens: 45000
  tasks: 2
actuals:
  tokens: 1500
  tasks: 2
  commits: 2
plan_head_before: ef5b3cfe37e72f7b96736032038ca736a0b3e90d
plan_head_after: 1c687555016e6b1236cce4a74ff9c5a070a07cbb
coverage:
  - deliverable: "A hook gets the session effort level in place of an inherited CLAUDE_EFFORT and keeps an inherited CLAUDE_CODE_SESSION_ATTENDED"
    human_judgment: false
    verification:
      - kind: cucumber
        ref: "npx cucumber-js --profile adapter --name 'A hook command gets the session effort level and keeps an inherited attended flag'"
        status: pass
      - kind: command
        ref: "npx fallow dupes --fail-on-issues --format human --quiet"
        status: pass
  - deliverable: "At the thinking level minimal a hook gets no CLAUDE_EFFORT, although Pi inherited one"
    human_judgment: false
    verification:
      - kind: cucumber
        ref: "npx cucumber-js --profile adapter --name 'A hook command under the thinking level minimal gets no effort variable'"
        status: pass
      - kind: cucumber
        ref: "npm run test:cucumber:profile -- --profile adapter features/hook/process.feature"
        status: pass
      - kind: command
        ref: "npm run check:features"
        status: pass
---

# Phase 01 Plan 10: Launch-environment scenarios for the hook effort and attended flag Summary

A new Given starts a reasoning-model Pi that inherits `CLAUDE_EFFORT=max` and `CLAUDE_CODE_SESSION_ATTENDED=1` through the launch file. Two scenarios in `features/hook/process.feature` prove that a Stop hook gets `CLAUDE_EFFORT=high` at the level `high`, gets no `CLAUDE_EFFORT` at the level `minimal`, and gets the attended flag `1` unchanged in both (HVAR-02, HVAR-03, D-RG1-01).

## Performance

- Duration: about 7 min (19:15Z to 19:22Z)
- Tasks: 2 of 2
- Files: 2 changed

## Accomplishments

- `pi runs with a scripted model that reasons and inherits these variables:` reads a `| name | value |` table, writes it with `writeLaunchEnvironment`, starts Pi with no companion, `reasoningModel: true`, and `PI_LAUNCH_ENVIRONMENT_EXTENSION`, and asserts that `readAppliedLaunchEnvironments` equals `[variables]`. It sets nothing in the cucumber worker.
- "A hook command gets the session effort level and keeps an inherited attended flag" states every recorded column, with `CLAUDE_EFFORT` `high`, `CLAUDE_CODE_SESSION_ATTENDED` `1`, `CLAUDE_CODE_CHILD_SESSION` `1`, and `CLAUDE_PID` `{pi pid}`.
- "A hook command under the thinking level minimal gets no effort variable" states every recorded column, with no `effort` and no `CLAUDE_EFFORT` column, and `CLAUDE_CODE_SESSION_ATTENDED` `1`.

## Task Commits

1. Task 1: the launch-environment Given and the `high` scenario: `4abfd3f1` (test)
2. Task 2: the `minimal` scenario: `1c687555` (test)

## Verification run

- Task 1 `<verify>`: `npm run check:features` (exit 0); the three grep counts (2, 1, 2, each at least 1); `npx fallow dupes --fail-on-issues --format human --quiet` (exit 0, no clone group); the scenario under the adapter profile (1 of 1 passed). The tracer gate re-ran this `<verify>` before the commit, in `end-of-phase` mode, and it passed.
- Task 2 `<verify>`: `npm run check:features` (exit 0); the grep count (1); the scenario under the adapter profile (1 of 1 passed); `npm run test:cucumber:profile -- --profile adapter features/hook/process.feature` (11 of 11 scenarios passed).
- The commit hook's `npm run check:commit` passed on both commits.

## Each scenario can fail

I broke `extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts` in the working tree, ran the scenario, and restored the file with `git checkout -- <path>`. `git status --short` then showed no change to the file.

| Break | Scenario | Result |
|---|---|---|
| Comment out the whole `CLAUDE_EFFORT` block (the inherited `max` stays) | `high` scenario | Failed: the `CLAUDE_EFFORT` cell read `max`, not `high` |
| Add `delete env.CLAUDE_CODE_SESSION_ATTENDED` after the effort block | `high` scenario | Failed: the stated `CLAUDE_CODE_SESSION_ATTENDED` column was not recorded |
| Comment out only `delete env.CLAUDE_EFFORT` (no level keeps the inherited value) | `minimal` scenario | Failed: an unstated `CLAUDE_EFFORT` column with `max` |

## Decisions Made

- The Given takes a two-column `| name | value |` table, as the git-host Given with several variables does, and asserts the header. It fails when a name appears twice.
- I followed the plan's model step in `mcp-implementation.steps.ts`, which leaves the launch file to the next scenario's `Before()`. It does not add an `onRelease` removal, as one Given in `configuration.steps.ts` does.
- `CLAUDE_CODE_SESSION_ATTENDED` is the last column of each runs table.

## Deviations from Plan

None - plan executed exactly as written.

## Questionable decisions

- Step text: I used the plan's suggested text, `pi runs with a scripted model that reasons and inherits these variables:`. The other option was a text that names the environment, such as `... and these environment variables:`, as the git-host step says. "Inherits" says where the values come from, which is the point of D-RG1-01.
- The `minimal` scenario has no `effort` stdin column. The Stop payload holds no `effort` at `minimal`, and the runs step fails on a column that the run records and the table does not state. So the scenario also proves that the stdin field is absent. The other option was none: the table step requires every recorded column.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Plan 01-10 is the last plan of wave 2. The orchestrator runs `npm run check` on the combined tree next.

## Self-Check: PASSED

- FOUND: features/step_definitions/model.steps.ts
- FOUND: features/hook/process.feature
- FOUND: 4abfd3f1 (ancestor of HEAD)
- FOUND: 1c687555 (ancestor of HEAD)
