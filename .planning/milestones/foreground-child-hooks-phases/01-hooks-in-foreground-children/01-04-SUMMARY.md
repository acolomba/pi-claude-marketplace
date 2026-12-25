---
phase: 01-hooks-in-foreground-children
plan: "04"
subsystem: hooks
tags: [hooks, foreground-child, subagents, workflows]
requires:
  - phase: 01-hooks-in-foreground-children
    provides: "HooksRuntime with foreground and childReports (01-01), the slot and its asker (01-02), the marks of a child's start and end (01-03)"
provides:
  - createChildHooks, the factory that gives a child in Pi's process its hooks and keeps a report of what it ran
  - HOOK_AGENT_PREFIX, the one constant for the agent names of hook checks
  - The observer's rule that a mark moves an event to the child and a missing mark keeps it in the main session
affects: [01-05, 01-06, 01-07, 01-08, 01-09]
tech-stack:
  added: []
  patterns:
    - "A child's lane opens at its first run start. Opening it is the act that puts its report into the map."
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts
    - test/bridges/hooks/child-lane.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
    - test/bridges/hooks/subagent-lifecycle.test.ts
    - .fallowrc.json
key-decisions: []
requirements-completed: []
coverage:
  - id: D1
    description: "A child whose Pi API goes into the factory has its calls blocked by an installed hook from its first run on, and its SubagentStart hook runs once"
    requirement: FCH-01
    verification:
      - kind: unit
        ref: "test/bridges/hooks/child-lane.test.ts#D-FCH-02: an installed guard blocks a child's call from its first run on, and SubagentStart runs once"
        status: pass
    human_judgment: false
  - id: D2
    description: "The lane stays closed in the child of an agent hook, in a fork without permission, in a child with this whole extension, and in one that could not read every hook of the main session"
    requirement: FCH-05
    verification:
      - kind: unit
        ref: "test/bridges/hooks/child-lane.test.ts#D-FCH-05"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/child-lane.test.ts#D-FCH-04: a child that cannot read"
        status: pass
    human_judgment: false
  - id: D3
    description: "For a single child, the main session runs exactly the events that have no mark, and settles the start at the child's end"
    requirement: FCH-05
    verification:
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#a child that can run its own hooks"
        status: pass
    human_judgment: false
  - id: D4
    description: "The children of foreground and background workflows follow the same rule, each by its own session id"
    requirement: FCH-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#a workflow child that can run its own hooks"
        status: pass
    human_judgment: false
actuals:
  tokens: 18229
  tasks: 3
  commits: 3
plan_head_before: cf93b925d5eb106db2eb6123a07099e46dd4c3ed
plan_head_after: 3a66659d5224b1277dd54f621d54539f70fc80cc
duration: 30min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 04: One side runs each event Summary

A factory now gives a child in Pi's process the hooks of the main session, and it keeps a report of the events that the child ran itself. The main session reads that report. It skips an event that has a mark and runs an event that has none.

No production code calls the factory yet, so no user sees a change. The requirements of this plan stay open, because later plans of this phase carry them too.

## What was built

- `child-lane.ts`: `createChildHooks` gives `attach` and `reports`. `attach` registers the hooks bridge on the child's Pi API with a runtime of its own. The child's first run start decides once whether the hooks open.
- `agent-delegation.ts`: `HOOK_AGENT_PREFIX` holds the prefix `pcm-hook-`, and the lane uses the same constant.
- `subagent-lifecycle.ts`: `start` knows whether the child is at its end. While the child runs, a report, or one that can still come, leaves the start open. At the child's end the marks decide. A child that was halted gets no end event, but it still gets a start that nobody ran.
- `.fallowrc.json`: `child-lane.ts` is an entry, and `createChildHooks` is in `ignoreExports`, until it has a caller.

`event-router.ts` is still the one place under `bridges/hooks` that subscribes to `tool_call`.

## Task commits

1. The factory and its reports: `f425e056`
2. The rule for a single child: `d0316796`
3. The rule for workflow children and for a new load: `3a66659d`

## Checks

Node v26.15.1, on the tree of each commit. All passed.

| Command | Scope | Result |
| --- | --- | --- |
| `npm run test:coverage:direct --` | `child-lane`, `agent-delegation` and `subagent-lifecycle` tests | exit 0, 100% for the three pairs |
| `npm run typecheck`, `npm run fallow` | the repository, once for each task | exit 0 |
| `npx eslint --max-warnings 0` | the changed files | no finding |
| pre-commit hooks, `check:commit` included | each commit | exit 0 |

`npm run check`, the cucumber features and all coverage did not run here. The orchestrator runs them.

I broke the finished code on purpose to see the new cases fail:

- A lane that never opens failed 6 cases of `child-lane.test.ts`, and one without the comparison of the two tables failed 6. A lane that is always open failed more than 12.
- An observer that ignores the end mark failed 7 cases, and one that drops the start of a halted child failed 11.

In task 2, 15 of the 21 cases that I wrote first failed on the old code.

## Deviations from Plan

1. In task 1 the code came before the tests, and in task 3 the change to the callers came before them. The broken versions above stand in for the first failing run. Each task is one commit, because the commit hook refuses failing tests.
2. The plan says that a started report claims the start as soon as an update finds it. The observer reads the mark only at the child's end. pi-subagents shows a resumed child before its session loads again, so an update can still find the report of the former run.
3. The lane drops what a former load of the same session left at `session_start`, and not at the first run start. The time in which an old report can answer is shorter that way.
4. The child of an agent hook, a child with this whole extension, and a fork that the wrong entry asks for close the lane without a debug line, because nothing went wrong there. An agent name, a launch or a hooks file that cannot be read leaves one line.
5. `startAtEnd` and `settleStart` are two small private functions in `subagent-lifecycle.ts`. The first removes a clone that fallow reported.
6. The ledger file for the first commit was left over from an earlier milestone with the same plan number. I set it to the HEAD of this plan's start.
7. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.

No locked decision changed, and no package was installed.

## For the later plans

- `readLaunch` has three answers. `unreadable` closes the lane for both entries. `readForkLaunch` answers `unreadable` today when its slot was never written. Until plan 05 changes that to `missing`, no ordinary child can open its lane.
- For a fork, the key of a report is the name of its agent. The report holds the child's session id.
- `hooked` must give the keys of `parsedConfigEntries()` of the main session's runtime. The lane compares them as they are.
- `host` must answer with nothing once the main session closed. The factory then registers nothing, and no report is expected.
- `reports` belongs to one call of `createChildHooks`. Plan 06 must give the same object to the main session's runtime as `childReports`, and make a new one for each load.
- Plan 06 must take `child-lane.ts` out of `entry` and `createChildHooks` out of `ignoreExports`.
- Limits that stay:
  - A resumed child whose launch fails before its session loads still has the report of its former run, so the main session runs no event for that launch.
  - A child that still waits for a mark gets no start from the main session when its call leaves the 64 followed calls and shows no more update, or when the status file of its background workflow does not read 20 times in a row.
  - A resumed child gets its start twice if its lane stayed closed the first time and opens the second time within one load.

## Pending decisions

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The six files exist, and the three commits are ancestors of HEAD.
