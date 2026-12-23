---
phase: 16-hooks-for-a-typed-shell-line
plan: "01"
subsystem: hooks
tags: [hooks, user_bash, shell line, parity, evidence, compatibility]
requires: []
provides:
  - A guard scenario that fails when a UserPromptSubmit or PreToolUse hook runs for a typed shell line
  - A terminal step that types a shell line and then prompts, in one recorded turn
  - The decision row D-RG16-01 and its evidence page
  - The closing state of HEVT-10
affects: [17-close, HEVT-10]
tech-stack:
  added: []
  patterns: [A terminal turn that starts before an action, so it records each hook run of the action]
key-files:
  created:
    - features/hook/shell-line.feature
    - docs/research/claude-typed-shell-lines.md
  modified:
    - features/step_definitions/session.steps.ts
    - .planning/PROJECT.md
    - .planning/REQUIREMENTS.md
    - docs/hooks-compatibility.md
    - docs/research/claude-hooks-vs-pi-events.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
key-decisions:
  - "D-RG16-01: a shell line that the user types with ! runs no hook, as in Claude Code, and the extension listens to no user_bash event."
requirements-completed: [HEVT-10]
actuals:
  tokens: 11573
  tasks: 3
  commits: 3
plan_head_before: ef12a1ecabfc685fe5923bc36f6e5b3acbdd9adf
plan_head_after: b55b47873b9f7b6d0a1096b3ee1bdd8ab50e897a
duration: 18min
completed: 2026-12-23
status: complete
---

# Phase 16 Plan 01: Hooks for a typed shell line Summary

A shell line that the user types with `!` in Pi's terminal runs no hook, as in Claude Code, and a scenario now fails if somebody adds a handler for such a line. No file under `extensions/` changed. HEVT-10 closes in state 2 by D-RG16-01. That decision was settled autonomously and waits for the maintainer's review.

## What was built

- `features/hook/shell-line.feature` has one scenario, `A shell line that the user types with ! runs no hook`. It types `!echo typed-$((20 + 22))` in a real Pi terminal, then prompts the model. Its first table states every hook run of both. Its second table states every message that the model got, with the output of the line.
- `features/step_definitions/session.steps.ts` has the new step and the private helper `actThenPromptInTerminal`. The reload step uses the helper too.
- `docs/research/claude-typed-shell-lines.md` holds the four runs of Claude Code 2.1.348, what the source of Pi 1.9.1 says, six runs of Pi, and the four items that were not verified.
- `.planning/PROJECT.md` has the row D-RG16-01, directly before D-PS-01.
- `.planning/REQUIREMENTS.md` has HEVT-10 ticked, with a closing sentence, and its row reads `Complete`.
- `docs/hooks-compatibility.md` has the section "Typed shell lines". The event map no longer says that Claude Code has no `!` line. PC-08 is closed in both comparison pages.

## Task commits

1. Task 1: `b7575523` `test(hooks): guard a typed shell line against running hooks`
2. Task 2: `a0a740cb` `docs(hooks): record that a typed shell line runs no hook`
3. Task 3: `b55b4787` `docs(hooks): say what a typed shell line runs`

## The red run of the guard

The scenario passes on today's code, because the extension already does what D-RG16-01 says. To show that it can fail, a temporary handler on `user_bash` in `bridges/hooks/event-router.ts` ran the `PreToolUse` hooks for the typed line. The scenario then exited with code 1:

```text
Failed scenarios:
  1) A shell line that the user types with ! runs no hook # features/hook/shell-line.feature:7
       Then the hooks record these runs: # features/step_definitions/hook/runs.steps.ts:185
           AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
           + actual - expected
               [
           +     'PreToolUse',
           +     'first',
           +     '',
           +     'Bash',
           +     '{tool use 1}',
           +     '{"command":"echo typed-$((20 + 22))"}',
           +     '{project dir}',
           +     '',
           +     'guard',

1 scenario (1 failed)
14 steps (12 passed, 1 skipped, 1 failed)
exit 1
```

`git restore` took the handler out before anything was staged. The last check of Task 1 proves a clean `extensions/` tree.

## Verification

Node 26.15.1, Pi 1.9.1.

| Command                                                                   | Exit | Result                                       |
| ------------------------------------------------------------------------- | ---- | -------------------------------------------- |
| `npm run typecheck`                                                       | 0    |                                              |
| `npm run check:features`                                                  | 0    |                                              |
| `shell-line.feature`, adapter profile                                     | 0    | 1 scenario (1 passed)                        |
| the three scenarios of other features that share the helper, adapter      | 0    | 3 scenarios (3 passed)                       |
| `features/mcp-server/builtin-reload.feature`, builtin profile             | 0    | 1 scenario (1 passed)                        |
| no file under `extensions/` names `user_bash`, and its diff is empty      | 0    | run again after the last commit of the tasks |
| the check of Task 2                                                       | 0    | run again after the last commit of the tasks |
| the check of Task 3                                                       | 0    | run again after the last commit of the tasks |
| `npm run check:static`, once in the background while Task 1 was written   | 0    |                                              |
| `npm run check:commit`, by the commit hook of Task 1                      | 0    |                                              |

## Deviations from Plan

- **One more Pi run than the plan lists.** The plan let me run JSON mode once or cite Pi's source. I did both. The run used a scratch feature outside the repository and a temporary change of `features/lib/pi-json-mode.ts`, because the JSON step fails when the command prints no payload of this extension. Both are gone. The text reached the model as a prompt, and `UserPromptSubmit` ran. This is item 6 of the runs on the evidence page.
- **The guide names a second outcome for a plugin with a `PreSkillShellCommand` hook.** The plan says that such a plugin is `(partially-available)`. The guide already says that a plugin with no supported component is `(unavailable)`, so the new section names both and links the rule.
- **The second red run was not repeated.** The plan reports that the second table fails when the step never types the line. I did not run that again.
- `requirements-completed` holds HEVT-10, as the plan says, and the plan also ticks the requirement. The general rules for executors leave both to the coordinator.

## Decision that waits for the maintainer's review

D-RG16-01.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. No code of the extension changed, and no package was added.

## For the next phase

- `16-VERIFICATION.md` must name HEVT-10, or the milestone audit counts it as an orphan.
- The table of closing states takes D-RG16-01 and `features/hook/shell-line.feature` from here.
- `PreSkillShellCommand` still has no entry in `.planning/BACKLOG.md`. That is GAPS-04.

## Self-Check: PASSED

The two created files exist, the three commits are ancestors of HEAD, and the checks above ran with the exit codes that the table states.
