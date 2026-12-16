---
phase: 04-subagent-hooks
plan: 12
subsystem: hooks
status: complete
gap_closure: true
tags: [hooks, pi-subagents, subagent-start, subagent-stop, background-workflow, status-file]
requires:
  - phase: 04-08
    provides: the in-process workflow child lane (claims, launch records, the launch wait) that the status rows reuse
  - phase: 04-11
    provides: the Subagent hooks documents and the WFBGCHILD-01 backlog entry that this plan closes
provides:
  - bridges/hooks/workflow-status.ts, the bounded reader of a background workflow's status.json and the 500 ms timer port
  - the observer follows a background workflow call of pi-subagents' own tool through the run's status file and runs SubagentStart and SubagentStop or StopFailure once per in-process child
  - a real-child scenario for a two-step background workflow in features/plugin/subagent-child.feature
  - WFBGCHILD-01 closed; hooks-compatibility, the research note, and ARCHITECTURE.md updated
affects: [04-verification]
tech-stack:
  added: []
  patterns:
    - "A background run's status file is read one read at a time on an unref'd, injected timer, and its rows go through the same claim code as a live update's rows"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/workflow-status.ts
    - test/bridges/hooks/workflow-status.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
    - test/bridges/hooks/subagent-lifecycle.test.ts
    - features/plugin/subagent-child.feature
    - features/lib/real-subagent-child.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - docs/hooks-compatibility.md
    - docs/research/claude-subagent-hooks.md
    - .planning/BACKLOG.md
    - .planning/codebase/ARCHITECTURE.md
key-decisions:
  - "The rows of a background run come from status.workflowChildren.children, kept only for a childId whose step in status.steps has async false, because that is where a real run puts the in-process children"
  - "The observer stops reading after 20 reads in a row that find no status (ten seconds), at an end state, at a bridge load, or when the 64-call cap drops the call"
  - "createSubagentLifecycle takes one SubagentFileReads bundle (readHeaderId and statusReader) as its last parameter, to stay within the 7-parameter limit"
requirements-completed: []
duration: 35min
completed: 2026-12-16
actuals:
  tokens: 27300
  tasks: 2
  commits: 2
plan_head_before: 9016962226d4fdace1be7b83f583c07b887b10b4
plan_head_after: 7d1cee0a86cbb57d94c8adee3a6e6f4c776483ce
---

# Phase 4 Plan 12: In-process children of a background workflow Summary

The main session now runs `SubagentStart` and `SubagentStop` (or `StopFailure`) once for each child that a background workflow runs in pi's own process. It does this by reading the run's `status.json` every half second, 8 MiB at most, on a timer that keeps no process alive.

## Performance

- **Duration:** about 35 min (2026-12-16T20:53Z to 21:28Z)
- **Tasks:** 2 of 2
- **Files:** 2 created, 9 modified

## What was built

- **Status reader.** `bridges/hooks/workflow-status.ts` reads `<asyncDir>/status.json` through `readFileHead` with an 8 MiB bound. It gives no status for a missing, truncated, unreadable, or non-JSON file, or for a file with no `state` string. Its rows are the `workflowChildren.children` rows whose `childId` is the `workflowKey` of a step with `async: false`, with `childId`, `state`, and, when present, `runId`, `agent`, and `sessionFile`. `WORKFLOW_STATUS_READER` pairs the read with `wait`, a 500 ms `unref`'d timer whose rejected callback is swallowed (NFR-2).
- **Observer.** At the result of a call of pi-subagents' own tool (D-RG4-01) with `details.mode: "workflow"`, `asyncId`, and `asyncDir`, `createSubagentLifecycle` keeps the call and follows the run. Each timed read goes through `claimEndRows`, now shared with the live-update path, and `onWorkflowChild` with the in-process flag, which skips the `activity` gate. A child whose run pi-subagents announced as a background run is still skipped. One read runs at a time, chained on the run. The reads stop at the read that shows the run outside `queued` and `running`, at a bridge load, when the cap drops the call, or after 20 reads in a row that find no status, which writes one debug line. The `subagent_launch` call of the next child reads once, then waits for the ends in progress, so a chain keeps Claude Code's order.
- **Scenario.** "Each in-process child of a background workflow runs SubagentStart and then SubagentStop once in the main session" runs a real two-step background `parallel` workflow with `asyncByDefault` false. It pins, for each child, one `SubagentStart` and then one `SubagentStop` in the main session, and the full stdin of each run.
- **Records.** `docs/hooks-compatibility.md` has a new lane row and a rewritten limit. The research note has a new "What this extension does" item, and its departure row now names SAGAP-01. BACKLOG closes WFBGCHILD-01, and ARCHITECTURE.md names `workflow-status.ts`.

## What a real status.json holds

A spike run of the fixture (dump in `/tmp/claude-1000/s/146450685420/scratchpad/04-12-status-dump.txt`) showed this for pi-subagents 0.89.2. `state` goes from `running` to `complete`. `steps[i]` holds `workflowKey`, `agent` (`demo:left`), `status`, `async: false` for an in-process child, `runId`, and `sessionFile`. `workflowChildren.children[i]` holds `childId`, `state`, `runId`, `agent`, `sessionName`, `sessionFile`, and `model`, with no `activity`. The in-process children have run ids, and pi-subagents announces them on `subagent:child-status`, not on `subagent:async-started`, so `isBackgroundRun` stays false for them. The plan's facts held. The reader joins the rows with the steps' `async` flag. It does not build rows from the steps.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | e704d23e | feat(hooks): run subagent events for in-process background children |
| 2 | 7d1cee0a | docs(hooks): describe the events of in-process background children |

## Verification

- Red run of the final scenario, with the base `subagent-lifecycle.ts` restored by a copy from `git show HEAD:`: exit 1, the per-child order step failed with no child runs (`/tmp/claude-1000/s/146450685420/scratchpad/04-12-red-final.txt`). An earlier red run of the first version of the scenario: `/tmp/claude-1000/s/146450685420/scratchpad/04-12-red-scenario.txt`.
- Green: the scenario passed 5 times in a row (`/tmp/claude-1000/s/146450685420/scratchpad/04-12-repeat-1.txt` to `04-12-repeat-5.txt`), each exit 0.
- `features/plugin/subagent-child.feature` under the adapter profile: 28 of 28 scenarios passed, before and after the fixture refactor (`04-12-feature-adapter.txt`, `04-12-feature-adapter2.txt`). `features/hook/agent-tool.feature`: 13 of 13 passed unchanged (`04-12-agent-tool.txt`).
- Unit tests: `workflow-status.test.ts` and `subagent-lifecycle.test.ts` together, 155 of 155 passed. The background-workflow block has 27 cases. `test/index.test.ts` with `event-router.test.ts`: 405 of 405 passed, and `test/bridges/hooks/index.test.ts`: 6 of 6.
- Direct coverage: `npm run test:coverage:direct` exit 0 for both pairs (100%).
- `npm run check:static`: exit 0 (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features).
- Task 2 `<verify>`: exit 0. `rg -n WFBGCHILD-01 docs .planning/BACKLOG.md` finds only the closed heading.
- Both commit hooks passed on the first try, `npm run check:commit` included for the first.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Steps file added**
- **Found during:** Task 1
- **Issue:** the scenario needs a When step that starts a background workflow and a Then step that checks the order of the events per child. Neither existed, and the plan's file list did not name `features/step_definitions/plugin/subagent-hooks.steps.ts`.
- **Fix:** added both steps there. The order step groups the runs by child in launch order, because the two children of a `parallel` workflow can interleave.
- **Commit:** e704d23e

**2. [Rule 3 - Blocking] The timer port takes a promise**
- **Found during:** Task 1
- **Issue:** a test could not await a timed read when `wait` took a `void` callback.
- **Fix:** `wait(next: () => Promise<void>)`, with the rejection swallowed in the reader and a test for that guard.
- **Commit:** e704d23e

**3. [Rule 3 - Blocking] Lint and fallow gates**
- **Found during:** Task 1, `npm run check:static`
- **Issue:** an eighth parameter of `createSubagentLifecycle` broke `max-params` (7). The two reader functions were exported with no production importer. The fixture's status poll was a clone of the detached child poll.
- **Fix:** `readHeaderId` and `statusReader` became one `SubagentFileReads` parameter, the reader functions are reached through `WORKFLOW_STATUS_READER`, and the fixture shares `endedRunStatus`.
- **Commit:** e704d23e

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **20 unread reads (ten seconds).** A run whose status file stays missing or unreadable for ten seconds is no longer followed. pi-subagents writes the file before the call returns, so a miss should be short. A longer stall would lose the events of that run.
- **`queued` counts as a live state.** The reads go on while the run is queued. A run that stays queued keeps one timer, which ends at the next bridge load.
- **Rows from `workflowChildren`, filtered by the steps.** The rows come from `workflowChildren.children`, kept only where the matching step has `async: false`. Building the rows from `steps` alone would also work for the dump that was read. The join keeps the row shape that the live-update path already reads.
- **8 MiB bound.** A status file over 8 MiB reads as no status and counts as a miss. The real file was a few kilobytes.
- **First read after 500 ms.** The first read waits one interval after the result. It does not read at once, because the children have not started yet at the result.
- **An unknown shape is "no status".** A file with no `state` string counts as a miss, not as a run with no rows, so a changed format stops the follow after ten seconds instead of following forever.

## Self-Check: PASSED
