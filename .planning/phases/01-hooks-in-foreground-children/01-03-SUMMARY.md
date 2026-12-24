---
phase: 01-hooks-in-foreground-children
plan: "03"
subsystem: hooks
tags: [hooks, foreground-child, subagents, notifications, async-hooks]
requires:
  - phase: 01-hooks-in-foreground-children
    provides: "runtime.host, runtime.foregroundChild and runtime.recordSubagentEnd (01-01)"
provides:
  - Notices of a foreground child's hooks in the main session, at six of the seven notice sites
  - The skip of agent hooks in a foreground child, with one debug line for each event
  - The mark that a foreground child's own end event has begun
affects: [01-04, 01-05, 01-06, 01-07, 01-08]
tech-stack:
  added: []
  patterns:
    - "Each notice site asks runtime.host({ pi, ctx }) once and uses its pi for the run and its ctx for the notice. Hooks keep the child's own pi and ctx."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
    - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
    - test/bridges/hooks/dispatch.test.ts
    - test/bridges/hooks/event-adapters.test.ts
    - test/bridges/hooks/subagent-start.test.ts
    - test/bridges/hooks/settle.test.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
key-decisions: []
requirements-completed: []
coverage:
  - id: D1
    description: "Tool hook, rewrite, stop and start notices of a foreground child show in the main session with today's text, and nothing shows on the child"
    requirement: FCH-02
    verification:
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#notices of a foreground child (D-FCH-02)"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-adapters.test.ts#D-FCH-02: a discarded input rewrite of a foreground child shows its notice in the main session"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-start.test.ts#D-FCH-02: a failed start hook of a foreground child shows its notice in the main session, and the child gets the other hooks' context"
        status: pass
    human_judgment: false
  - id: D2
    description: "An installed agent hook starts no check in a foreground child, and the other hooks of the event run"
    requirement: FCH-09
    verification:
      - kind: unit
        ref: "test/bridges/hooks/dispatch.test.ts#D-FCH-05: a foreground child skips agent hooks with one debug line per event and runs the others"
        status: pass
      - kind: behavioral
        ref: "features/hook/agent-isolation.feature#A background child skips an installed agent check"
        status: pass
    human_judgment: false
  - id: D3
    description: "SubagentStop sends a foreground child back at most 8 times in a row, and the cap notice shows in the main session"
    requirement: FCH-04
    verification:
      - kind: unit
        ref: "test/bridges/hooks/settle.test.ts#D-FCH-02: eight SubagentStop blocks in a row send a foreground child back, and the ninth ends it with the cap notice in the main session"
        status: pass
    human_judgment: false
  - id: D4
    description: "The mark of a foreground child's end stands before its end hooks run, and only its own end event sets it"
    requirement: FCH-05
    verification:
      - kind: unit
        ref: "test/bridges/hooks/settle.test.ts#D-FCH-04"
        status: pass
    human_judgment: false
actuals:
  tokens: 10570
  tasks: 3
  commits: 3
plan_head_before: 40a68047d6bdbff812f8231ac0e664ffb3c052e5
plan_head_after: 323bcfcb948c23930e42402eb2543ec15c48268b
duration: 18min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 03: Start, end and notices of a foreground child Summary

What a hook of a foreground child shows the user now appears in the main session, with the text and the label of today. An installed agent hook starts no check in such a child. The child also leaves a mark as soon as its own end event begins.

No production code creates the runtime of a foreground child yet, so no user sees a change. The requirements FCH-02, FCH-04, FCH-05 and FCH-09 stay open, because later plans of this phase carry them too.

## What was built

- `dispatch.ts`: `showHookNotices` uses the host of the runtime. The skip of agent hooks covers both kinds of child. The debug line of a background child is the same as before.
- `event-adapters.ts` and `subagent-start.ts`: `showAdapterNotice` and `showStartNotices` use the host.
- `settle.ts`: the notices of the Stop boundary, the cap notice and the held stop reason use the host. `recordSubagentEnd(true)` runs before the SubagentStop hooks, and before the StopFailure hooks after `error` or `length`.
- `async-rewake/registry.ts`: the summary of an `asyncRewake` hook uses the host. The wake goes to the child's own session.

`observed-subagent.ts` is the one file below `bridges/hooks` that still has `openNotificationRun(pi`.

## Task commits

1. Tool hook notices, and the skip of agent hooks: `125ba413`
2. Rewrite, stop and start notices: `733795c9`
3. The mark of the child's end, and its last notices: `323bcfcb`

## Checks

Node v26.15.1, on the tree of each commit. All passed.

| Command | Scope | Result |
| --- | --- | --- |
| `npm run test:coverage:direct --` | the test files of each task | exit 0, 100% for the five pairs |
| `npm run typecheck`, `npm run fallow` | the repository, once for each task | exit 0 |
| `npx eslint --max-warnings 0` | the changed files | no finding |
| `npm run test:cucumber:profile -- --profile adapter` with the two scenario names of task 1 | `features/hook/agent-isolation.feature`, `features/hook/agent-tool.feature` | 2 scenarios, 34 steps passed |
| pre-commit hooks, `check:commit` included | each commit | exit 0 |

`npm run check`, all cucumber features and all coverage did not run here. The orchestrator runs them.

Of the new cases, 5 of 7 failed on the old code in task 1, 5 of 6 in task 2, and 12 of 15 in task 3. The case of the stale context in task 1 passed at first, because the child and the main session failed with the same text. I gave them different texts. The three cases of task 3 that passed say when no mark may stand. I put the mark into `runStopFailureEvent`, into `showStopNotices` and at every settle, one at a time, and at least one of the three failed each time.

## Deviations from Plan

1. In task 1 the code came before the tests. I ran the tests on the old source to see them fail. Each task is one commit, because the commit hook refuses failing tests.
2. The plan says that the mark stays unset for a child whose identity is unknown. That holds after `stop`, where such a child runs no SubagentStop hook. After `error` or `length` it does run its StopFailure hooks, as today, so the mark is set. Without it the main session would run the event again.
3. The plan says that a notice writes one debug line when the main session is gone. `host()` then answers with the child itself. Its interface shows nothing and normally does not throw, so the notice is lost without a line. A context that throws writes the one line.
4. `settle.ts` has a small private function, `noticeTarget`, for its two sites. The context and the run go together to the functions that show the notices, which keeps their parameter lists short. No new module.
5. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.

No locked decision changed, and no package was installed.

## For the later plans

- The seventh site, `runObservedSubagentStop` in `observed-subagent.ts`, still shows its notices with its own `pi` and `ctx`.
- `marks.ended` means that the end event has begun, not that its hooks finished. A SubagentStop block leaves it set until the child's next `turn_start`.
- The mark is also set when the child has no hook for the event.
- An aborted child, and a child of unknown identity that ended with `stop`, have no mark. The main session observes their end as today.
- Each child keeps its own record of the start failures that it showed. So a hook that cannot start is reported once for each child.

## Pending decisions

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The ten files exist, and the three commits are ancestors of HEAD.
