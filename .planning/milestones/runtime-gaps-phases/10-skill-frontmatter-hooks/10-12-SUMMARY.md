---
phase: 10-skill-frontmatter-hooks
plan: 12
subsystem: testing
tags: [cucumber, skills, hooks, notification]
requires:
  - phase: 10-11
    provides: Session boundaries and replay of active skill hooks
provides:
  - Eight scenarios for session changes, plugin changes and idle notifications
affects: [10-14, 10-15]
actuals:
  tokens: 4518
  tasks: 3
  commits: 3
  plan_head_before: 8c5e31e31b581588a504623be172a437a9ec8ef3
  plan_head_after: 007f2d8612bccf6cd9f9332b40283fc7b9c7b96f
tech-stack:
  added: []
  patterns: [Wait for the final model call or idle witness before checking hook runs]
key-files:
  created: []
  modified:
    - features/skill/hooks.feature
    - features/hook/idle-notification.feature
key-decisions:
  - Use the existing setup step that accepts install warnings and rejects failures.
patterns-established: []
requirements-completed: [FMRUN-06]
coverage:
  - id: D1
    description: Compaction preserves hooks. Continued, forked and new sessions start without them.
    requirement: FMRUN-06
    verification:
      - kind: e2e
        ref: npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Disable, uninstall and update stop active hooks. Restarting the skill runs the replacement.
    requirement: FMRUN-06
    verification:
      - kind: e2e
        ref: npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Only the plugin records an idle notification in the terminal.
    requirement: FMRUN-06
    verification:
      - kind: e2e
        ref: "features/hook/idle-notification.feature#A skill's Notification hook for idle_prompt does not run"
        status: pass
    human_judgment: false
duration: 5h 14m
completed: 2026-12-21
status: complete
---

# Phase 10 Plan 12: Skill hook lifetime Summary

**Eight scenarios show when skill hooks stop, when they survive and which hook runs at the idle prompt.**

## Performance

- **Duration:** 5h 14m elapsed, including gaps between dispatches
- **Started:** 2026-12-20T21:46:22Z (worktree creation)
- **Completed:** 2026-12-21T03:00:28Z
- **Tasks:** 3
- **Files modified:** 2

## Accomplishments

- Compaction keeps a skill's hooks active. Continue and fork leave them off even after reload. A new session starts without them.
- Disable and uninstall stop the hooks immediately and across reload. After update, the replacement runs only when the user starts the skill again.
- After the user types `/skill:demo-watch`, the terminal waits for a hook run and the idle witness. Only the plugin's `notice` records `idle_prompt` after the 1000 ms delay.

## Task Commits

1. **Session lifetime** - `4d3d1fa2` (test)
2. **Plugin changes** - `ccca6d5d` (test)
3. **Idle notification** - `007f2d86` (test)

## Files Created/Modified

- `features/skill/hooks.feature` adds four session scenarios and three plugin scenarios.
- `features/hook/idle-notification.feature` adds the terminal scenario.

## Verification

The adapter profile passed 22 scenarios and 332 steps after Task 1, then 25 scenarios and 400 steps after Task 2. The focused terminal run passed one scenario and 16 steps. `npm run check:features` passed. All 302 documentation citations name scenario lines.

| Scenario | Mutation | Failing step |
| --- | --- | --- |
| Compaction | Remove the typed start | `Then the hooks record these runs:` missed the Bash run |
| Continue | Omit the session boundary append | `Then the hooks record no runs` found a run after reload |
| Fork | Omit the session boundary append | `Then the hooks record no runs` found a run after reload |
| Disable | Omit `dropPluginSkillHooks` | `Then the hooks record no runs` found a run after disable |
| Uninstall | Omit `dropPluginSkillHooks` | `Then the hooks record no runs` found a run after uninstall |
| Update | Omit `dropPluginSkillHooks` | `Then the hooks record no runs` found a run before the next start |
| Idle prompt | Remove `Notification` from `NEVER_RUN_FROM_A_SKILL` | `Then the hooks record these runs:` found an extra `skill-notice` |

Each restoration passed `cmp -s`. The commits changed only feature files. The negative assertions follow the last scripted model call or the idle witness.

## Decisions Made

The setup accepts an install warning so the terminal assertion can test D-RG10-03. The update scenario checks version 2.0.0 in the installation record and the name of the replacement hook.

## Questionable decisions

- R8 exempts `/new` from a red run. Pi rebuilds every extension in `agent-session-runtime.js`, so this extension has no line that clears the previous instance's hooks to mutate.
- No scenario starts a skill in a pi-subagents background child. Unit tests cover the factory's no-op starter.
- The install step accepts warnings while install still reports `[watch] dropped fields: hooks`. Plan 10-14 owns the diagnostic.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The strict setup step stopped on the install warning before the terminal opened. The existing `which did not fail` step allowed the scenario to reach the hook assertion. The local test server needed permission to bind loopback.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 10-13. FMRUN-06 remains open across plans. The orchestrator runs the full check.

## Self-Check: PASSED

Both feature files exist. All three commits are ancestors of HEAD. The GSD subject search returned no matches because project commit titles omit plan IDs. The plan ledger and Git ancestry confirm all three commits.
