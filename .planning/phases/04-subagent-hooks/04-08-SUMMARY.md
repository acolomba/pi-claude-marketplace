---
phase: 04-subagent-hooks
plan: 08
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, workflow, subagent-start, subagent-stop, stop-failure, event-bus, cucumber, ci]
requires:
  - phase: 04-06
    provides: the foreground child observer (claims, the header read, SubagentStop at the result, the 64-entry cap)
  - phase: 04-07
    provides: the PreToolUse Agent run of each workflow launch and the harness settings steps for workflow children
provides:
  - the workflow lane of the observer, keyed by the tool call id and the child's key
  - StopFailure in place of SubagentStop for an in-process workflow child whose result entry fails pi-subagents' own success rule
  - platform/subagent-bus.ts (createSubagentBus, SubagentBus), created once per extension load
  - RegisterHooksBridgeOptions.isBackgroundRun, passed from index.ts to the observer
  - runRealSubagentWorkflow in the real-child fixture, and two any-order hook-run steps
  - the measured adapter leg times in the D-CF1-16 row
affects: [04-09, 04-10, 04-11]
tech-stack:
  added: []
  patterns:
    - "A factory-time bus reader keeps only what it needs (the run id) with a bounded list, as the MCP status tracker does"
key-files:
  created:
    - extensions/pi-claude-marketplace/platform/subagent-bus.ts
    - test/platform/subagent-bus.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/bridges/hooks/subagent-lifecycle.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/index.test.ts
    - features/lib/real-subagent-child.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - features/plugin/subagent-child.feature
    - .planning/PROJECT.md
key-decisions:
  - "An in-process workflow child is followed once an update shows it with `activity`, keyed by the tool call id and its `childId`, and ends at the `results` entry whose `workflowKey` is that key (HEVT-07, D-RG4-04)"
  - "A workflow child whose run id pi-subagents announced on `subagent:async-started` runs no parent event; the bus keeps only the id, at most 256 (HEVT-07)"
  - "The adapter legs ran 254 s (lifecycle) and 446 s (components) locally; 1.5 times 446 s is 669 s, so the 20-minute behavioral timeout stays (D-CF1-16)"
requirements-completed: [HEVT-05, HEVT-06, HEVT-07]
duration: 46min
completed: 2026-12-16
actuals:
  tokens: 11898
  tasks: 3
  commits: 3
plan_head_before: 8f63ed7e91f00f22dbbd8abf90e2fe630a18062b
plan_head_after: 5f9960df14fb7d1621bcc9c684ee1638c8707be3
coverage:
  - id: D1
    description: "Each in-process child of a foreground workflow runs one SubagentStart and one SubagentStop in the main session, after its PreToolUse Agent launch"
    requirement: HEVT-07
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#Each in-process child of a foreground workflow runs SubagentStart and SubagentStop once in the main session"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: an in-process child starts once at the update whose header reads and stops at its result entry"
        status: pass
    human_judgment: false
  - id: D2
    description: "An in-process workflow child whose result entry shows an error, a non-zero exit code, or a time-out runs StopFailure and no SubagentStop; a stopped, interrupted, or detached child runs no end event; a started child with no entry writes one debug line"
    requirement: HEVT-07
    verification:
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: a result entry with ${label} runs StopFailure with the child's identity and no SubagentStop"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: a result entry that shows its child ${flag} runs no end event"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: a started child with no result entry runs no end event and writes one debug line"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each runner child of a foreground workflow runs its own SubagentStart and SubagentStop, and the main session runs neither"
    requirement: HEVT-07
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#Each runner child of a foreground workflow runs its own SubagentStart and SubagentStop, and the main session runs neither"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: a child whose run id the bus announced is never started, even with activity"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-07: a registration passes its bus reader, so a background run starts no child"
        status: pass
    human_judgment: false
  - id: D4
    description: "The bus subscribes once to subagent:async-started, keeps only string ids, at most 256, oldest first out, and ignores a throwing getter"
    requirement: HEVT-07
    verification:
      - kind: unit
        ref: "test/platform/subagent-bus.test.ts#HEVT-07: subscribes once to subagent:async-started and knows no run before a payload"
        status: pass
      - kind: unit
        ref: "test/platform/subagent-bus.test.ts#T-04-34: the 257th run id drops the oldest"
        status: pass
      - kind: unit
        ref: "test/platform/subagent-bus.test.ts#T-04-33: a payload with ${label} records nothing and does not throw"
        status: pass
    human_judgment: false
  - id: D5
    description: "Two children of one workflow, and two workflows at once with one child key, keep their entries apart"
    requirement: HEVT-07
    verification:
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: two children of one call keep their entries apart by key"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: two workflows at once keep children of one key apart by tool call id"
        status: pass
    human_judgment: false
  - id: D6
    description: "The D-CF1-16 row records both adapter legs, and the behavioral timeout covers 1.5 times the longer one"
    requirement: HEVT-07
    verification:
      - kind: unit
        ref: "test/architecture/behavioral-shard-coverage.test.ts"
        status: pass
    human_judgment: false
---

# Phase 04 Plan 08: Workflow children run SubagentStart and SubagentStop once Summary

A foreground workflow of pi-subagents starts several children from one call. A child that runs in the parent's process now runs SubagentStart and SubagentStop once in the main session, or StopFailure when its result entry fails pi-subagents' own success rule. A child that runs in a background runner runs its own events, and the parent stands aside for it. A small bus reader of `subagent:async-started` tells the parent which runs are background runs.

## Performance

- **Duration:** about 46 min (2026-12-16T11:51Z to 2026-12-16T12:37Z)
- **Tasks:** 3 of 3
- **Files:** 2 created, 10 modified

## What was built

- **The workflow lane (`subagent-lifecycle.ts`).** `onUpdate` reads `details.workflowChildren.children` of a proved `subagent` call in workflow mode. A child row with a string `childId` and `activity` gets an entry keyed by the tool call id and the key, and SubagentStart runs once its session header reads. A child never seen with `activity` gets no entry. At the result, each entry of the call is matched to the `results` entry whose `workflowKey` is its key. The halted cases (stopped, interrupted, detached) run nothing. An error, a non-zero `exitCode`, or `timedOut` runs StopFailure with the child's `agent_id` and `agent_type`. Every other entry runs SubagentStop with the entry's `finalOutput`. A result that holds `asyncId` forgets the entries and runs nothing. A followed child with no entry, as in a failed workflow with empty details, writes `SubagentStop: the result of tool call <id> holds no entry of a workflow child` once. Each workflow child takes one of the observer's 64 entries.
- **The bus (`platform/subagent-bus.ts`).** `createSubagentBus(events)` subscribes once to `subagent:async-started`, checks the payload with a typebox schema (`id` a string; `toolCallId`, `workflowKey`, `parentWorkflowRunId` optional strings), and keeps only the id. A list holds at most 256 ids, oldest first out, and a repeated id keeps its place. A throwing getter records nothing.
- **Wiring.** `index.ts` creates the bus once at factory time, beside the MCP status tracker, and passes `isBackgroundRun` to `registerHooksBridge`. `RegisterHooksBridgeOptions.isBackgroundRun` reaches `createSubagentLifecycle`, whose defaulted last parameter treats every run as not background. The observer skips a workflow child whose `runId` (from its row, or from its result entry) the bus reports, at the update and at the result.
- **Harness.** `features/lib/real-subagent-child.ts` gained `runRealSubagentWorkflow`: the scripted main model calls `subagent` once with `{workflow: "parallel", args: {tasks}, async: false}`, and the fixture reads each child's session file from `details.results`. `subagent-hooks.steps.ts` gained the workflow When step and the Then step "the plugin's hooks record these runs in any order:". The runner scenario uses the existing step "the real children's hooks record these runs in any order, and no main-session run names a child:".
- **Scenarios (`features/plugin/subagent-child.feature`).** Two new scenarios, untagged, so they run in the adapter leg only:
  - "Each in-process child of a foreground workflow runs SubagentStart and SubagentStop once in the main session" (async-by-default false). Run time: 33.6 s executing, 38 s wall.
  - "Each runner child of a foreground workflow runs its own SubagentStart and SubagentStop, and the main session runs neither" (async-by-default unset). Run time: 38.8 s executing, 44 s wall.
- **CI measurement (`.planning/PROJECT.md`).** The D-CF1-16 row now ends with "Measured locally on 2026-12-16 after the runtime-gaps subagent scenarios: the adapter lifecycle leg ran 254 s and the adapter components leg ran 446 s." 1.5 times 446 s is 669 s (11 min 9 s), under the 20-minute `timeout-minutes` of the behavioral job, so `ci.yml` did not change.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | 9803cf65 | feat(hooks): run SubagentStart and SubagentStop for workflow children |
| 2 | 7fc6ebdb | feat(hooks): stand aside for workflow children in background runners |
| 3 | 5f9960df | docs(planning): record the measured adapter CI legs |

## Red evidence

**Task 1.** `/tmp/claude-1000/s/146450685420/scratchpad/04-08-red-task1.txt`: the in-process scenario with the source at 8f63ed7e. 1 scenario failed (6 steps: 5 passed, 1 failed). The failing step was `Then the plugin's hooks record these runs in any order:`: the four rows `main SubagentStart demo:left first`, `main SubagentStart demo:right second`, `main SubagentStop demo:left first`, and `main SubagentStop demo:right second` were missing from the actual runs. Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-08-green-task1.txt`. The unit cases were also checked against two source mutations (the failure rule and the activity check turned off): four cases failed, as `/tmp/claude-1000/s/146450685420/scratchpad/04-08-mutation-task1.txt` shows.

**Task 2.** The runner scenario passed before the source change: `/tmp/claude-1000/s/146450685420/scratchpad/04-08-red-task2.txt` (1 scenario passed, 37.6 s). Runner children never show `activity`, so the Task 1 code already stood aside for them. As the plan allows, the scenario stays as the guard of the runner lane. To show that it guards the lane, the activity check was turned off once: the scenario then failed at its Then step, with the four parent SubagentStart and SubagentStop rows of `demo:left first` and `demo:right second` added to the main session (`/tmp/claude-1000/s/146450685420/scratchpad/04-08-red-task2-mutation.txt`). The bus check is proved by the unit cases "HEVT-07: a child whose run id the bus announced is never started, even with activity" and "HEVT-07: a started child whose result entry names a run the bus announced runs no end event", and by the router case "HEVT-07: a registration passes its bus reader, so a background run starts no child". That case failed when the router stopped passing the option. Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-08-green-task2.txt`.

## Verification

- Task 1 `<verify>` passed: the lifecycle unit file (77 tests), its direct coverage, the `workflowKey` and `exitCode` greps, `npm run check:features`, the peer install, the title grep, the anchored run (`1 scenario (1 passed)`), and the adapter run of `subagent-child.feature` (25 scenarios, 303 steps). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-08-verify-task1a.txt` and `/tmp/claude-1000/s/146450685420/scratchpad/04-08-verify-task1b.txt`. The tracer gate ran the anchored scenario again on the committed tree and passed (`/tmp/claude-1000/s/146450685420/scratchpad/04-08-tracer-gate.txt`).
- Task 2 `<verify>` passed: the bus, lifecycle, event-router, and index unit files (494 tests), direct coverage of the bus, lifecycle, index, and event-router pairs, the two greps, `npm run check:features`, the peer install, the title grep, the anchored run, and the adapter run of `subagent-child.feature` (26 scenarios, 309 steps, 71 s). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-08-verify-task2a.txt`, `/tmp/claude-1000/s/146450685420/scratchpad/04-08-green-task2.txt`, and `/tmp/claude-1000/s/146450685420/scratchpad/04-08-verify-task2b.txt`.
- Task 3 `<verify>` passed: the behavioral shard coverage test, the D-CF1-16 greps, and the bound check (M=446, T=20). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-08-verify-task3.txt`. The commit changed `.planning/PROJECT.md` by 1 insertion and 1 deletion.
- Rule 13: `test/index.test.ts` and `test/bridges/hooks/event-router.test.ts` passed after Task 1 (402 tests) and after Task 2. `npm run fallow` and ESLint on the changed files exited 0 before each source commit. Each commit hook passed on the first attempt and changed no file.
- Leg measurements: lifecycle 254 s (load 2.59 before, 8.93 after; `/tmp/claude-1000/s/146450685420/scratchpad/04-08-leg-lifecycle.txt`). The first components run took 473 s (load 8.93 before, 19.97 after), while another session ran its checks (`/tmp/claude-1000/s/146450685420/scratchpad/04-08-leg-components.txt`). After the load fell under 10, the components leg ran again in 446 s, with load 4.86 before, a peak of 12.43, and 10.90 after (`/tmp/claude-1000/s/146450685420/scratchpad/04-08-leg-components-2.txt`). All runs passed: 1738 and 974 scenarios.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The bus method is a readonly function property**
- **Found during:** Task 2
- **Issue:** `index.ts` passes `isBackgroundRun` to the bridge. A method member would need a wrapper arrow, which the index direct coverage could not reach without a workflow event, or an unbound method reference, which ESLint refuses.
- **Fix:** `SubagentBus` declares `readonly isBackgroundRun: (runId: string) => boolean`, and `index.ts` passes `subagentBus.isBackgroundRun`.
- **Files modified:** extensions/pi-claude-marketplace/platform/subagent-bus.ts, extensions/pi-claude-marketplace/index.ts
- **Commit:** 7fc6ebdb

**2. [Rule 3 - Blocking] The index test's bus mock states the second subscription**
- **Found during:** Task 2
- **Issue:** the strict bus mock of `test/index.test.ts` expected one `events.on` call and one `pi.events` read.
- **Fix:** it now also expects `events.on("subagent:async-started", ...)` once, and two `pi.events` reads.
- **Files modified:** test/index.test.ts
- **Commit:** 7fc6ebdb

**3. [Rule 2 - Missing] Task 2 reworded three comments that Task 1 added**
- **Found during:** Task 2
- **Issue:** Task 1 added comments that cited the rulings R9 and R19. Comments cite durable IDs.
- **Fix:** the new comments cite HEVT-07. The two R9 comments that were there before this plan are unchanged.
- **Files modified:** extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
- **Commit:** 7fc6ebdb

**Total deviations:** 3 auto-fixed (2 blocking, 1 missing piece). **Impact:** a property-typed bus member, one test mock, and comment wording.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **A child seen with `activity` before its header reads starts at the result.** As in the single lane (D-RG4-04), SubagentStart then runs just before SubagentStop. A child never seen with `activity` never starts, even when its result entry names a session file.
- **The no-entry debug line covers every followed child.** It is written for a child with no `results` entry whether or not SubagentStart ran.
- **Workflow children share the 64-entry cap with single children.** The 65th entry drops the oldest with the existing line `SubagentStart: dropped the oldest foreground child of 64`. The other option was a separate cap per workflow.
- **The runner scenario was not red.** Runner children never show `activity`, so the Task 1 code already passed it. It is kept as the guard of the runner lane, and a mutation run showed that it fails when the activity check is gone. The bus check has unit and router proof only.
- **The bus check also runs at the result.** A child whose row named no run id but whose result entry names a background run gets no end event. pi-subagents sets `runId` on both today.
- **The components leg was measured twice.** The first run (473 s) overlapped another session's checks, and the load reached 19.97. The recorded number is the second, quieter run (446 s). Either number leaves the 20-minute timeout in place.
- **The tracer gate ran the anchored scenario only.** The full Task 1 verify ran on the same tree just before the commit, and the commit hook changed no file.

## Self-Check: PASSED

- Files exist: every path in key-files.
- Commits exist on the branch: 9803cf65, 7fc6ebdb, 5f9960df.
- `commits: 3` is `git rev-list --count 8f63ed7e..5f9960df`.
