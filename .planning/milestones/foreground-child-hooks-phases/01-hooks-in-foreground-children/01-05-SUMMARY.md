---
phase: 01-hooks-in-foreground-children
plan: "05"
subsystem: hooks
tags: [hooks, foreground-child, forks, tool-limits, agent-hooks]
requires:
  - phase: 01-hooks-in-foreground-children
    provides: "runtime.childReports and runtime.host (01-01), attachChildHooks and the slot (01-02)"
provides:
  - The entry of a waiting fork, which judges each call before and after the hooks
  - The permission for hooks in the launch of a fork, with Claude Code's name of the agent
  - The option offersHooks of createForkRunner, and a start that is reported once
  - An observer of forks that runs only the events without a mark
affects: [01-06, 01-07, 01-08, 01-09]
tech-stack:
  added: []
  patterns:
    - "One file registers the first judge, the reader of the launch, the hooks and the last judge."
    - "Both judges read the launch at each call, so a child without its launch refuses every call."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/fork-child.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
    - test/fork-child.test.ts
    - test/orchestrators/fork/fork-launch.test.ts
    - test/orchestrators/fork/run-fork.test.ts
    - test/orchestrators/fork/hook-guard.test.ts
    - test/bridges/hooks/observed-subagent.test.ts
    - test/integration/agent-hook-guard-conformance.test.ts
key-decisions: []
requirements-completed: []
coverage:
  - id: D1
    description: "A hook that rewrites an allowed call of a fork into a forbidden one is refused, and no hook sees a call that was forbidden from the start"
    requirement: FCH-07
    verification:
      - kind: unit
        ref: "test/fork-child.test.ts#D-FCH-03: the last judge refuses a command that a hook made forbidden"
        status: pass
      - kind: unit
        ref: "test/fork-child.test.ts#D-FCH-03: no hook sees a call that the model's own input makes forbidden"
        status: pass
    human_judgment: false
  - id: D2
    description: "Both limits hold with no factory, a malformed one, and one that throws or rejects after it registered a hook"
    requirement: FCH-07
    verification:
      - kind: unit
        ref: "test/fork-child.test.ts#FCH-07"
        status: pass
    human_judgment: false
  - id: D3
    description: "The launch of a waiting fork permits hooks only while the session's own offer stands, and the runner reports the start once"
    requirement: FCH-06
    verification:
      - kind: unit
        ref: "test/orchestrators/fork/run-fork.test.ts#D-FCH-03"
        status: pass
      - kind: unit
        ref: "test/orchestrators/fork/run-fork.test.ts#D-FCH-04"
        status: pass
    human_judgment: false
  - id: D4
    description: "The main session runs only the fork events without a mark, under the session id of a child that left a report"
    requirement: FCH-05
    verification:
      - kind: unit
        ref: "test/bridges/hooks/observed-subagent.test.ts#D-FCH-04"
        status: pass
    human_judgment: false
  - id: D5
    description: "The launch of an agent hook's child permits no hooks, also when pi-subagents plans a required entry after the guard"
    requirement: FCH-09
    verification:
      - kind: unit
        ref: "test/orchestrators/fork/hook-guard.test.ts#D-FCH-05"
        status: pass
      - kind: integration
        ref: "test/integration/agent-hook-guard-conformance.test.ts#D-FCH-05"
        status: pass
    human_judgment: false
actuals:
  tokens: 19372
  tasks: 3
  commits: 3
plan_head_before: c7207729f78f8329dc7f2ee4c8784529db53d0ab
plan_head_after: 899481387ba645637bf0f74dbd0f10128f5e5a38
duration: 23min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 05: Hooks between the tool limits of a waiting fork Summary

The child of a waiting fork can now run the main session's hooks between two checks of its tool limits. A hook that rewrites an allowed call into a forbidden one is refused. The main session leaves an event of the fork to the child when the child marked it.

Nothing offers hooks to a fork yet, so no user sees a change. The requirements FCH-01, FCH-05, FCH-06, FCH-07 and FCH-09 stay open, because later plans of this phase carry them too.

## What was built

- `fork-child.ts`: registers the first judge, the reader of the launch, the hooks of the main session's factory and the last judge, in this order. The entry is asynchronous now, and Pi waits for it.
- `fork-launch.ts`: a launch can hold `hooks: { claudeAgent }`. The stored copy is frozen, and another shape makes the launch unreadable. `readForkLaunch` answers `missing` for a slot that was never written.
- `run-fork.ts`: the option `offersHooks`. With a standing offer the launch permits hooks, and the start is reported at the first update that shows work, or at the end. Without it the order of calls is the same as before.
- `observed-subagent.ts`: the observer of forks skips a marked event and names a child with a report by its session id. The notices of an observed child go through `runtime.host`.
- `hook-guard.ts` did not change. Tests now pin that its launch has no `hooks`.

## Task commits

1. Judge a fork's call before and after its hooks: `104c6c80`
2. The fork's runner believes the child's marks: `7db2e227`
3. The child of an agent hook may run no hooks: `89948138`

## Checks

Node v26.15.1, pi-subagents 0.89.2 from the optional peer cache, on the tree of each commit. All passed.

| Command | Scope | Result |
| --- | --- | --- |
| `npm run test:coverage:direct --` | the test files of each task | exit 0, 100% for the five pairs |
| `node --test test/integration/agent-hook-guard-conformance.test.ts` | with the isolated Pi home | 4 tests passed |
| `npm run typecheck` | the repository, once for each task | exit 0 |
| `npm run fallow` | the repository, tasks 1 and 2 | exit 0 |
| `npx eslint --max-warnings 0` | the changed files | no finding |
| `npm run test:cucumber:profile -- --profile adapter` with the three scenario names of task 2 | `features/skill/fork.feature` | 3 scenarios, 44 steps passed |
| `npm run test:cucumber:profile -- --profile adapter` | `features/skill/fork.feature`, `features/hook/agent-isolation.feature`, on the tree of the last commit | 40 scenarios, 575 steps passed |
| pre-commit hooks, `check:commit` included | each commit | exit 0 |

`npm run check`, all other features, the `builtin` profile and all coverage did not run here. The orchestrator runs them.

The new cases of tasks 1 and 2 ran on the old code first. All of them failed there except those that pin behavior that must not change. Task 3 changes no production code, so I added `hooks` to the guard's launch for a moment: both new test titles and two older cases failed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] A child whose launch is gone refuses every call**

- **Found during:** Task 1
- **Issue:** the entry kept the launch that it read at the start of a run. The runner deletes the launch as soon as a stop or a shutdown ends the wait, and that can happen while the child still runs its SubagentStart hooks. Then the entry of ordinary children finds no launch, takes the fork for an ordinary child and opens its hooks after the last judge. A rewrite there could pass a limit. I found this by reading the code and did not reproduce it with a real child.
- **Fix:** both judges read the launch at each call. Without a launch they refuse the call.
- **Files modified:** `extensions/pi-claude-marketplace/fork-child.ts`, `test/fork-child.test.ts`
- **Commit:** `104c6c80`

### Other differences

2. `ForkChild` and the type of the runner's hooks stand only in `observed-subagent.ts`. `run-fork.ts` imports them, because fallow reports the second copy as a clone. `ForkHooks` is now `ForkHookObserver`.
3. With an offer, the hooks of the start also run inside the wait when they run after the child's answer. So a stop during them ends the fork at once, as it does today, and no end is reported.
4. The ledger file for the first commit was left over from an earlier milestone with the same plan number. I set it to the HEAD of this plan's start.
5. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.

No locked decision changed, and no package was installed.

## For the later plans

- The extension's factory must pass `offersHooks` to `createForkRunner`. It must answer for this session's own offer, and not for the one that the slot holds.
- `index.ts` must give the main session's runtime the same `childReports` object as `createChildHooks` returns. Without it the observer finds no report, and every event of a fork runs twice.
- When the offer stands, SubagentStart of a fork whose child left no mark moves from the start of the wait to the first sign of work. A scenario that waits for the event before the child answers will see it later.
- `agent_id` of a fork's events is the child's session id when the child left a report. The two scenarios in `features/skill/fork.feature` that check the events must then expect that id.
- A fork that a stop ends before it showed work reports no start while the offer stands. Without the offer the start has already run by then.
- The debug lines of the observer still name the fork by its request id.
- The factory's hooks register while the child loads, and Pi waits for them. A factory that never ends would hold the child's start.

## Pending decisions

None.

## Known Stubs

None. `offersHooks` has no caller yet, as the plan says.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The ten files exist, and the three commits are ancestors of HEAD.
