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

## Follow-up: end each workflow child when it finishes

The coordinator asked, after the plan, for each in-process workflow child to end when that child finishes, as in Claude Code, and not at the workflow's result.

### Probe result

Probe R8a ran the fixture's real foreground workflow as a two-step `chain` and as `parallel`, once with every child answering and once with the first child getting the HTTP 400 answer. `04-RESEARCH.md` records it beside R8.

- Each child's end state (`completed` or `failed`) arrives in a live update of the workflow call. In the chain it arrives before the next child's `subagent_launch`, and in every run it arrives before the outer `tool_execution_end`. Pi awaits the update handlers before the tool result.
- The end row holds `childId`, `state`, `runId`, and `sessionFile`, with no `agent` and no `activity`. A later update can show the child `running` with `activity` again, so the first end state wins.
- A failed workflow returns `isError: true` with empty details. The chain stops at the failed step. In `parallel`, the other child completes and its row says `completed`.
- The last assistant message of the session file of a completed child holds the text "Done.", which equals the result's `finalOutput` "Done.". No difference was found. A failed child's last assistant message has empty content, `stopReason: "error"`, and `errorMessage` "400: ..." from the stub.

So the end state arrives in time, and the change went ahead.

### What changed

- `subagent-lifecycle.ts`: a followed workflow child ends at the first update that shows an end state. `completed` runs SubagentStop and `failed` runs StopFailure. `paused`, `stopped`, `rejected`, and `detached` run nothing. The end is claimed before the first await, so overlapping updates and the result end a child once. A start in progress is awaited first, so the order stays start, then end. The result ends only a child that no update ended. The two comments that cited R9 now cite HEVT-07.
- `bounded-read.ts`: `readFileTail`, a bounded read of a file's end with the checks of `readFileHead`.
- New `child-last-message.ts`: `readChildLastMessage` reads at most 1 MiB from the end of the child's session file. It skips the line that the read starts inside, and returns the joined text blocks and the `errorMessage` of the last assistant message. A file that does not read gives nothing: the field is left out, and the error classifies as for an empty text. Neither text goes into a debug line.
- Fixture and steps: `runRealSubagentWorkflow` takes a shape, `parallel` or `chain`. A `chain` turns pi-subagents' workflow scripts off. The children's session files now come from the update rows, because a failed workflow's result names no child. A new step compares, in order, only the runs of SubagentStart, SubagentStop, and StopFailure.
- Scenario: the in-process workflow scenario now runs a two-step chain. `left` answers and `right` fails. In order: SubagentStart and SubagentStop of `left`, then SubagentStart and StopFailure of `right`, all in the main session. The full any-order table has no SubagentStop for `right`. No error text is pinned.

### Commits

- dfffd1bf docs(planning): record when a workflow child end reaches the parent
- 0b18a5af fix(hooks): end each workflow child when that child finishes
- 75690e87 docs(planning): end a workflow child at its update in the rulings

### Red evidence

Before the lifecycle change, the new scenario failed at the ordered step: the runs were SubagentStart `left`, SubagentStart `right`, and nothing else. SubagentStop `left` and StopFailure `right` were missing. Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-08f-red.txt`. Green after the change: `/tmp/claude-1000/s/146450685420/scratchpad/04-08f-green.txt`. Mutation checks of the lifecycle unit tests: removing the end claim, the result's skip of an ended child, or the rule that only `completed` and `failed` run an event each failed four or more cases.

### Verification

- Typecheck, ESLint on the changed files, `npm run check:features`, and `npm run fallow` passed.
- 100% direct coverage for `subagent-lifecycle`, `child-last-message`, and `bounded-read`.
- Rule 13: `test/index.test.ts`, `event-router`, `child-root-session`, and `agent-tool-source` tests: 442 passed.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/subagent-child.feature`: 26 scenarios passed in 72 s (load 7.58 before and 7.35 after). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-08f-feature.txt`.

### CI time

The changed scenario took 34.6 s of cucumber time (40 s wall). The parallel form it replaced took about 33.6 s, so it adds about 1 s to the adapter lifecycle leg (254 s). The longer leg is still the components leg at 446 s, and 1.5 times 446 s is 669 s, under the 20-minute timeout.

### Questionable decisions

- **The in-process scenario now runs a `chain`, not `parallel`.** The order of a child's end against the next child's start shows only in a chain. The in-process lane of the named `parallel` workflow keeps unit proof only. The runner scenario still runs `parallel`.
- **The ordered step compares only the child events.** SubagentStop of `left` runs at its end update, while the next launch's `PreToolUse` for `Agent` can run at the same time. So the step leaves the other events to the any-order table.
- **A child first seen in an end row is not followed.** This matches the rule that a child never seen with `activity` never starts.
- **The 64-entry cap can drop an ended child.** With more than 64 followed children, a stale `running` row of a dropped, ended child could start it again. Below the cap this cannot happen.
- **The text blocks are joined with no separator.** This matched `finalOutput` in the probe, which had one text block. A child whose last message holds more than one text block was not probed.
- **The error comes from `errorMessage` whatever the `stopReason`.** Only a `failed` row reads it.
- **A last assistant line longer than 1 MiB gives nothing.** The field is left out.

### Second follow-up: the order of a workflow's children

The full check found that a later child's SubagentStart could run before an earlier child's SubagentStop had finished (failure 2 of `/tmp/claude-1000/s/146450685420/scratchpad/check-04-w9.log`, under a load of 44 from another session).

**Cause, confirmed.** Pi starts the handler of each update without waiting for the one before, and pi-subagents groups its updates in 100 ms steps, so one update can show the end of `left` and the start of `right`. The lifecycle handled the rows of an update at the same time, and the handlers of two updates in parallel. Nothing ordered the end of one child before the start of the next. Six new unit cases failed on the old code (`/tmp/claude-1000/s/146450685420/scratchpad/04-08g-red-unit-full.txt`). In each, the first child's SubagentStop hook is held open:
- an update that starts the second child;
- one update with both rows, in each of the two orders;
- a held StopFailure;
- an end whose hooks reject;
- a bridge load while the second child waits.

**The launch.** A workflow's `subagent_launch` call is a nested tool call. Its `tool_call` event carries Pi's own `parentToolCallId`, the id of the outer `subagent` call (Pi 1.9.1, `ToolCallEventBase` in `extensions/types.d.ts`). The tie is reliable. The input's `workflowRunId` is not always that id: pi-subagents 0.89.2 sets it to `encodeIndexSegment(toolCallId)`, which encodes or hashes an id that is not a portable path segment. In the probe the two were equal (`call_4`). The lifecycle keys the wait by `parentToolCallId`. The red run of the extended scenario on the old code, on a quiet machine, recorded the second PreToolUse for `Agent` before SubagentStop of `left` (`/tmp/claude-1000/s/146450685420/scratchpad/04-08g-chain-red-quiet.txt`). The new router case failed on the old code too (`/tmp/claude-1000/s/146450685420/scratchpad/04-08g-red-router.txt`).

**What changed (`subagent-lifecycle.ts`, `event-router.ts`):**
- The end of a followed child is claimed as its update arrives, before the other rows and before any await. Each workflow call keeps its ends in progress.
- A child that starts from a running row waits for the ends in progress of its own workflow call. A start that an end asks for waits for no end, so two ends cannot wait for each other (a unit case runs two of them in one update).
- The waiters use `Promise.allSettled`, so a failed or rejected end releases them.
- After a bridge load, a waiting start runs no hook. Its header read finds a newer generation.
- Two workflow calls do not wait for each other.
- The router's `tool_call` handler waits for `beforeLaunch`, the ends in progress of the `subagent_launch` call's parent, before the PreToolUse hooks. The wait applies when the plugin has no PreToolUse hook too.
- The chain scenario's ordered step now also compares the PreToolUse runs for `Agent`: PreToolUse, then SubagentStart and SubagentStop of `left`; then PreToolUse, then SubagentStart and StopFailure of `right`.

**Commit:** f1827853 fix(hooks): start the next workflow child after the previous one ends

**Runs of the anchored chain scenario, after the fix** (`/tmp/claude-1000/s/146450685420/scratchpad/04-08g-chain-g1.txt` to `g5.txt`). The load came from `node -e` loops that I started; each loop ended on its own after 150 s, and the script stopped them after the run.

| Run | Own load processes | Load average after | Result | Wall time |
| --- | --- | --- | --- | --- |
| g1 | 0 | 2.14 | passed | 42 s |
| g2 | 0 | 1.75 | passed | 42 s |
| g3 | 24 | 17.51 | passed | 57 s |
| g4 | 28 | 28.44 | passed | 78 s |
| g5 | 40 | 39.11 | passed | 86 s |

**Verification:**
- typecheck, ESLint on the changed files, `check:features`, and `npm run fallow`: passed.
- 100% direct coverage for the `subagent-lifecycle` and `event-router` pairs.
- `test/index.test.ts`, `event-router`, `subagent-lifecycle`, `child-root-session`, `agent-tool-source`, and `hooks-lifecycle`: 548 passed.
- Adapter runs: `features/plugin/subagent-child.feature`, 26 scenarios passed in 91 s, and `features/hook/agent-tool.feature`, 9 passed in 62 s. During both runs another session put the load at about 20.

**CI time.** The scenario takes 42 s of wall time on a quiet machine, 2 s more than before. 1.5 times the longer leg (446 s plus 3 s) is about 674 s, still under 20 minutes.

**Questionable decisions:**
- **The launch waits only for ends that the lifecycle has claimed.** Pi runs the update handlers of the extensions one after another. If an extension loaded before this one holds an update open, this extension may claim the end of `left` only after the next launch has passed. The case was not seen.
- **The launch does not check that `subagent_launch` is pi-subagents' tool.** It waits only for ends that the lifecycle follows under the parent call, and only a proved pi-subagents workflow call has them.
- **A running row waits for every end of its workflow call.** In a `parallel` workflow, a child that starts while a sibling ends waits for that end. Claude Code has no parallel form like this.
- **A start that an end asks for does not wait.** If `right` ends before its start ran, its SubagentStart can run before SubagentStop of `left`. The coordinator required this rule, because waiting could make two ends wait for each other.

### Third follow-up: a child that ends before an update shows it running

The full check failed on the anchored chain scenario: the second child ran its PreToolUse for `Agent` but neither SubagentStart nor StopFailure (`/tmp/claude-1000/s/146450685420/scratchpad/check-04-fix.log`).

**Cause, confirmed.** The lifecycle started a workflow child only at a running row with `activity`, and followed no child it had not seen that way. pi-subagents adds `activity` only to the rows it sends while the child's in-process progress is `running`, and it sends rows at most every 100 ms. The right child fails at its second model call, so its window is short. Rows recorded in a real run on a quiet machine: the right child showed `activity` once, 34 ms before its `failed` row (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-rows.log`). Three more runs, each under 36 busy loops on 28 cores, passed, with windows of 38 to 57 ms. So the failure needs a slower machine than these runs gave. Two new unit cases failed on the old code with no event at all (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-chain-red-unit.txt`).

**Keys, from the pi-subagents 0.89.2 source.** Each child of a workflow runs through `runs.run(key, ...)`. The same `key` is the `key` of its `subagent_launch` input (`workflowChildLaunchArgs`), the `childId` of its rows (`workflowChildSummary`), and the `workflowKey` of its `results` entry. pi-subagents compiles `tasks` and the named `parallel` workflow to keys `task-<n>`, a `chain` to `step-<n>` (`step-<n>-<m>` for a parallel step), `/run` to `run`, and `/prompt-workflow` to `prompt-<n>-<name>`. A script names its own keys. Keys are unique in one workflow run: a second `runs.run` with a used key gets the first launch (`scripted-workflow.js`, `seenKeys` and `launches`). A child that a resumed workflow reuses from its journal, or reattaches to, returns before the launch approval, so it has no launch. A child with `resume` on its item passes the approval with its own key and runs as a new child. A nested workflow runs in the child's own session, so its launches and rows reach that session's handlers and not the parent's. A `runs.host` command step has no launch and no row.

**What changed (`subagent-lifecycle.ts`).**
- At the `tool_result` of a `subagent_launch` call that is pi-subagents' own, did not fail, has a `parentToolCallId`, and names a `key` and a non-empty `agent`, the lifecycle records the agent under the parent call. A blocked or refused launch fails, so it starts nothing.
- A row that shows the end of a child with no entry starts that child, just before its end event, when the child has a launch record and the row's `runId` is a run that pi-subagents did not announce on `subagent:async-started`. The claim is made as the update arrives, before any await, so the next launch waits for it.
- At the workflow's result, a launched child that no row reported starts and ends at its `results` entry by the same rule.
- A running row without `activity` still starts nothing. A runner child's launch row can arrive before pi-subagents announces its run (the launch observer runs before `runAsyncPath` emits the event), so only an end row is a sure sign: a runner child's run is announced when the runner starts, before the child can end.
- A child with no launch record, under an allowlist without `subagent_launch`, keeps the old rule.
- The launches live in the entry of the workflow call, so the 64-call cap bounds them, and pi-subagents' 64 children per run bound one call.

**Proof of the runner sign.** The real runner scenario (`features/plugin/subagent-child.feature`, "Each runner child of a foreground workflow ...") passed with the change (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-runner-green.txt`). With the background-run check removed from the new rule, it failed: the main session ran SubagentStart and SubagentStop for the runner children, which run their own (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-runner-mutation.txt`). A real run with a temporary log showed that the launch results reach the lifecycle under the parent call (`call_4`), after the child's first running row and before its end row (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-launches.log`).

**No new scenario.** A chain whose second child makes no tool call before it fails passed its ordered step in two runs on the old code, so the child still showed `activity` there, and the scenario was not kept. The anchored chain scenario is the behavioral proof; its red run is the full check's.

**Runs of the anchored chain scenario, after the fix** (`/tmp/claude-1000/s/146450685420/scratchpad/04-fix2-chain-run-1.txt` to `-10.txt`). The load came from 36 `timeout 70` busy loops that the script started before each loaded run; each ended on its own, and the script waited for them. The load average is the one-minute value when the run started, before the loops raised it.

| Run | Load | Load average at start | Result | Cucumber time |
| --- | --- | --- | --- | --- |
| 1 | none | 1.22 | passed | 38 s |
| 2 | none | 2.47 | passed | 38 s |
| 3 | none | 2.68 | passed | 39 s |
| 4 | none | 2.94 | passed | 38 s |
| 5 | none | 2.70 | passed | 37 s |
| 6 | none | 2.63 | passed | 38 s |
| 7 | 36 loops | 5.24 | passed | 73 s |
| 8 | 36 loops | 23.54 | passed | 72 s |
| 9 | 36 loops | 28.49 | passed | 72 s |
| 10 | 36 loops | 28.94 | passed | 75 s |

**Questionable decisions:**
- **A launched child that ends before any `activity` starts at its end.** Its SubagentStart runs after the child has finished, just before its end event. A running row cannot start it, because no sure sign tells an in-process child from a runner child at that row.
- **The launch is recorded when the tool result says it passed.** A `tool_result` handler of an extension that runs after this one could still turn the result into an error; pi-subagents would then not start the child, and the record would stay unused. The case was not seen.
- **The earlier decision "A child first seen in an end row is not followed" is reversed** for a child with a launch record.
