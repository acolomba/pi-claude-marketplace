---
phase: 04-subagent-hooks
plan: 06
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, foreground-child, subagent-start, subagent-stop, stop-failure, agent-tool, cucumber]
requires:
  - phase: 04-05
    provides: the SubagentStop lane of settle.ts, the StopFailure child identity, and the real-child harness column `final model call`
provides:
  - subagent-lifecycle.ts createSubagentLifecycle, the parent's observer of a foreground pi-subagents child (tool_execution_update and tool_result)
  - the 17th pi.on registration, tool_execution_update
  - child-root-session.ts readSessionHeaderId, exported
  - settle.ts laneFires, showStopNotices, and runStopFailureEvent, exported for the observer
  - the Agent response fields agentId, totalDurationMs, and totalToolUseCount (HMAT-01)
  - StopFailureEvent agent_id and agent_type, which take the place of the context's child identity
affects: [04-07, 04-08, 04-09, 04-11]
tech-stack:
  added: []
  patterns:
    - "The parent observes a foreground child from the subagent tool's updates and result, keyed by tool call id, with a claim taken before the first await"
    - "Facts the observer learns reach the PostToolUse view through withToolFacts and add no stdin member"
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
    - test/bridges/hooks/subagent-lifecycle.test.ts
  modified:
    - extensions/pi-claude-marketplace/platform/pi-api.ts
    - extensions/pi-claude-marketplace/bridges/hooks/child-root-session.ts
    - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts
    - extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/bridges/hooks/child-root-session.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/architecture/hooks-lifecycle.test.ts
    - test/index.test.ts
    - test/bridges/hooks/payloads/tool-event-facts.test.ts
    - test/bridges/hooks/tool-result-agent.test.ts
    - test/bridges/hooks/payloads/stop-failure.test.ts
    - features/lib/hook-run-tokens.ts
    - features/step_definitions/hook/runs.steps.ts
    - features/hook/agent-tool.feature
    - features/plugin/subagent-child.feature
key-decisions:
  - "A foreground pi-subagents child runs SubagentStart at the first update whose session header reads, and SubagentStop at its result before the Agent call's PostToolUse hooks; a block, stop, or context answer cannot reach it and writes one debug line (HEVT-05, HEVT-06, D-RG4-04)"
  - "A failed foreground child runs SubagentStart if not started, then StopFailure with its agent_id and agent_type and the error of its last update, and no SubagentStop; a stopped, interrupted, or detached child runs no end event (HEVT-07, R9)"
  - "The foreground Agent response names agentId, totalDurationMs, and totalToolUseCount when the observer has them; totalTokens, usage, and outputFile stay out (HMAT-01, R4)"
requirements-completed: [HEVT-05, HEVT-06, HEVT-07, HMAT-01]
duration: 85min
completed: 2026-12-16
actuals:
  tokens: 20578
  tasks: 3
  commits: 3
plan_head_before: a218c2cc691d7a53b3f70a39a54c2047d5deb207
plan_head_after: 41794ac72f759b7f05a86526d569cc3fa08ef9ac
coverage:
  - id: D1
    description: "A foreground child gives PreToolUse(Agent), SubagentStart, SubagentStop, and PostToolUse(Agent) in that order, each once"
    requirement: HEVT-05
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real foreground child of an ordinary agent runs no plugin hook for its tool calls"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#HEVT-05 / HMAT-01: an update of a foreground child runs SubagentStart, and its result runs SubagentStop, then PostToolUse with the child id"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-05: two overlapping updates of one call start the child once"
        status: pass
    human_judgment: false
  - id: D2
    description: "SubagentStop of a foreground child carries agent_id, agent_type, stop_hook_active false, last_assistant_message, and agent_transcript_path; its answers cannot reach the child"
    requirement: HEVT-06
    verification:
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-06: the result runs SubagentStop after the start with the child's fields and stop_hook_active false"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#D-RG4-04: a SubagentStop block, stop, or context cannot reach the child and writes one debug line"
        status: pass
    human_judgment: false
  - id: D3
    description: "A failed foreground child gives SubagentStart, StopFailure with its identity, and PostToolUseFailure in order, and no SubagentStop; a stopped, interrupted, or detached child and a background launch run nothing"
    requirement: HEVT-07
    verification:
      - kind: other
        ref: "features/plugin/subagent-child.feature#A real foreground child whose model call fails runs SubagentStart, StopFailure, and PostToolUseFailure in order"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HEVT-07: a failed call of a started child runs StopFailure with the child's identity and no SubagentStop"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#R9: a ${flag} child runs no end event when its call ${fails|returns}"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/payloads/stop-failure.test.ts#HEVT-07: the identity of an observed foreground child takes the place of ${label}"
        status: pass
    human_judgment: false
  - id: D4
    description: "The foreground Agent response names agentId, totalDurationMs, and totalToolUseCount, and never totalTokens, usage, or outputFile"
    requirement: HMAT-01
    verification:
      - kind: other
        ref: "features/hook/agent-tool.feature#A single Agent call under a tool allowlist without subagent_launch reaches the tool hooks as Agent"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/tool-result-agent.test.ts#HMAT-01: names the child's id and totals in Claude Code's field order"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/subagent-lifecycle.test.ts#HMAT-01: gives the child's id and the totals of its last update"
        status: pass
    human_judgment: false
---

# Phase 04 Plan 06: The parent observes a foreground child Summary

A foreground pi-subagents child runs in the parent's process without extensions, so its own events never reach the bridge. The parent now watches the subagent tool's updates and result. It runs `SubagentStart` and `SubagentStop` for a child that completes, and `SubagentStart` and `StopFailure` for one that fails, in Claude Code's order around the Agent call's tool hooks. The Agent response now names the child's id and its totals.

## Performance

- **Duration:** about 85 min (2026-12-16T09:11Z to 2026-12-16T10:37Z)
- **Tasks:** 3 of 3
- **Files:** 2 created, 19 modified

## What was built

- **The observer (`bridges/hooks/subagent-lifecycle.ts`).** `createSubagentLifecycle` keeps one entry per tool call id, at most 64, and drops the oldest with one debug line. A call counts when its tool is `subagent`, its input starts one child (`isAgentSubagentCall`), and the tool view proves the tool is pi-subagents' own. `onUpdate` notes the agent and session file of each update, and the totals and failure facts of its first result and progress snapshot. The first update whose session header reads runs `SubagentStart`. The claim is taken before the first await, and a header that does not read yet gives it back with a debug line. `beforeToolResult` stands aside on `asyncId`, then starts the child if no update did, then runs `SubagentStop` (`stop_hook_active` false, `last_assistant_message`, `agent_transcript_path`) through the settle lane's matcher and notices. A context, block, or stop answer writes one debug line. A failed call runs `StopFailure` with the error of the last update, as the main session builds it. A stopped, interrupted, or detached child runs neither event. Each public method catches every error and writes one debug line that names only the tool call id and the failure class. No debug line holds the task, the output, or the error text.
- **The router (`event-router.ts`).** The bridge registers `tool_execution_update` (17 `pi.on` calls), and the `tool_result` registration awaits `beforeToolResult` and gives its facts to the PostToolUse view through `withToolFacts`. The observer is not gated by the child event policy, so a background child observes its own foreground children.
- **Shared pieces.** `readSessionHeaderId` (`child-root-session.ts`) is exported. `settle.ts` exports `laneFires`, `showStopNotices`, and `runStopFailureEvent`, the StopFailure bucket run that the main lane now calls too. `pi-api.ts` re-exports `ToolExecutionUpdateEvent`.
- **The Agent response (`tool-result-agent.ts`, `payloads/tool-event-facts.ts`).** `HookToolFacts` gains `hookAgentId`, `hookAgentDurationMs`, and `hookAgentToolCount`, which add no stdin member. `agentToolResponse` places `agentId` after `prompt`, and `totalDurationMs` and `totalToolUseCount` after `resolvedModel`, in Claude Code's order.
- **StopFailure (`payloads/stop-failure.ts`).** `StopFailureEvent` gains optional `agent_id` and `agent_type`. When the event names both, they take the place of the context's child identity.
- **Harness.** In a hook run table, the `agentId` of an Agent response reads as a session ordinal, and its `totalDurationMs` as `{milliseconds}` (`features/lib/hook-run-tokens.ts`, `features/step_definitions/hook/runs.steps.ts`).
- **Scenarios.** "A real foreground child of an ordinary agent runs no plugin hook for its tool calls" now records `SubagentStart` and `SubagentStop` (named) between `PreToolUse Agent` and `PostToolUse Agent`. The new scenario "A real foreground child whose model call fails runs SubagentStart, StopFailure, and PostToolUseFailure in order" expects `PreToolUse Agent`, `SubagentStart` (named), `StopFailure` (named), `PostToolUseFailure Agent`, and no `SubagentStop`. The PostToolUse row of "A single Agent call ... reaches the tool hooks as Agent" now holds `"agentId":"second"`, `"totalDurationMs":{milliseconds}`, and `"totalToolUseCount":0`.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | 26c5f032 | feat(hooks): run SubagentStart and SubagentStop for a foreground child |
| 2 | 8e5a846c | feat(hooks): name the child and its totals in the Agent response |
| 3 | 41794ac7 | feat(hooks): run StopFailure for a failed foreground child |

## Red evidence

**Task 1.** `/tmp/claude-1000/s/146450685420/scratchpad/04-06-red-task1.txt`: the extended scenario with no source change, at a218c2cc. It failed at `Then the plugin's hooks record these runs in order:`, because the rows `main | SubagentStart | | named` and `main | SubagentStop | | named` were missing (7 steps, 6 passed, 1 failed, 33.4 s). Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-06-green-task1.txt` (1 scenario passed, 34.1 s).

**Task 2.** `/tmp/claude-1000/s/146450685420/scratchpad/04-06-red-task2.txt`: the rewritten row and the harness change, with the Task 1 source. It failed at `Then the hooks record these runs:`. The actual response was `{"status":"completed","prompt":"Review the README.","agentType":"demo:reviewer",...,"resolvedModel":"faux/faux-1"}`, and the expected one has `"agentId":"second"`, `"totalDurationMs":{milliseconds}`, and `"totalToolUseCount":0` (14 steps, 13 passed, 1 failed, 23.4 s). The run gave progress updates, so the totals are pinned in the scenario as well as in unit cases.

**Task 3.** `/tmp/claude-1000/s/146450685420/scratchpad/04-06-red-task3.txt`: the new scenario with the Task 2 source. It failed at `Then the plugin's hooks record these runs in order:`, because the row `main | StopFailure | | named` was missing (7 steps, 6 passed, 1 failed, 31.9 s). `SubagentStart` already ran there, from the Task 1 update path. Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-06-green-task3.txt` (7 steps passed, 34.9 s).

**Scenario times.** Both real-child scenarios carry `@mcp`, so each runs in the adapter lifecycle leg and the builtin all leg.

| Scenario | adapter | builtin |
| -------- | ------- | ------- |
| A real foreground child of an ordinary agent runs no plugin hook for its tool calls (extended) | 34.1 s, 33.7 s | 27.3 s |
| A real foreground child whose model call fails runs SubagentStart, StopFailure, and PostToolUseFailure in order (new) | 34.9 s, 32.0 s | 27.6 s |

## Verification

- Task 1 `<verify>` passed, all of it: the five unit files (739 tests), direct coverage of the lifecycle, child-root-session, event-router, and dispatch pairs (and settle), the six greps, `npm run check:features`, the peer install, both anchored runs (`1 scenario (1 passed)`), and the adapter run of `subagent-child.feature` with `agent-tool.feature` (29 scenarios, 374 steps, 1m 17s). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-06-verify-task1.txt`.
- Task 2 `<verify>` passed: the lifecycle, tool-event-facts, tool-result-agent, dispatch, and event-router unit files (739 tests), direct coverage of four pairs, both greps, `check:features`, the peer install, and the adapter run of `agent-tool.feature` with `subagent-child.feature` (29 scenarios, 374 steps, 1m 3s). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-06-verify-task2.txt`.
- Task 3 `<verify>` passed: the lifecycle, stop-failure, and settle unit files (206 tests), direct coverage of the lifecycle and stop-failure pairs (and settle and event-router), `check:features`, the peer install, the title grep, the anchored run under both profiles, and the adapter run of `subagent-child.feature` (24 scenarios, 297 steps, 1m 3s). `agent-tool.feature` passed again under the adapter profile after Task 3 (6 scenarios). Output: `/tmp/claude-1000/s/146450685420/scratchpad/04-06-verify-task3.txt`.
- Plan `<verification>` after Task 3: the lifecycle, event-router, hooks-lifecycle, index, dispatch, and hooks index unit files (802 tests). `npx fallow dupes` exited 0.
- Rule 13: `test/index.test.ts`, `test/bridges/hooks/index.test.ts`, `translation-context.test.ts`, `runtime.test.ts`, `settle.test.ts`, and `subagent-start.test.ts` passed after Task 1 (276 tests). `test/index.test.ts` needed the new registration in its strong mock.
- All three commit hooks (`npm run check:commit`) passed on the first attempt. The full `npm run check` is left to the orchestrator.
- Load: `uptime` showed load averages from 2.9 to 4.6 at the end. No run timed out.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The observer classifies the call itself, and `dispatch.ts` is unchanged**
- **Found during:** Task 1
- **Issue:** the PreToolUse path of `dispatch.ts` returns on an empty bucket before its agent check, so it cannot tell the observer that a call is an Agent call. Its `agentToolCheck` is private.
- **Fix:** the observer runs the same checks on each update's `args` and each result's `input`: the name `subagent`, `isAgentSubagentCall`, and the tool view's `agentTool` proof. The router gives the facts to the PostToolUse view with `withToolFacts`.
- **Files modified:** none in `dispatch.ts`
- **Commit:** 26c5f032

**2. [Rule 3 - Blocking] `test/index.test.ts` gained the `tool_execution_update` expectation**
- **Found during:** Task 1 (Rule 13 run)
- **Issue:** the strong mock of the extension API refused the new `pi.on` call, and 54 cases failed.
- **Fix:** one more `when(...)` expectation, in registration order. The two expected registration lists in `event-router.test.ts` also gained the new event.
- **Files modified:** test/index.test.ts, test/bridges/hooks/event-router.test.ts
- **Commit:** 26c5f032

**3. [Rule 2 - Missing] `settle.ts` changed in Tasks 1 and 3**
- **Found during:** Tasks 1 and 3
- **Issue:** the observer needs the SubagentStop lane's matcher and notices, and the StopFailure bucket run. Copying them would fail `fallow dupes`.
- **Fix:** `laneFires` and `showStopNotices` are exported, and `runStopFailure` now builds its event and calls the new exported `runStopFailureEvent`. `laneEvent` was not reused, because it needs an `AssistantMessage`.
- **Files modified:** extensions/pi-claude-marketplace/bridges/hooks/settle.ts
- **Commits:** 26c5f032, 41794ac7

**4. [Rule 3 - Blocking] The harness's session ordinals live in `runs.steps.ts`**
- **Found during:** Task 2
- **Issue:** the plan named only `features/lib/hook-run-tokens.ts`, but the session ordinals are built in `features/step_definitions/hook/runs.steps.ts`.
- **Fix:** `hook-run-tokens.ts` exports `agentResponseSession` and `projectAgentTotals`, and `runs.steps.ts` uses them.
- **Files modified:** features/lib/hook-run-tokens.ts, features/step_definitions/hook/runs.steps.ts
- **Commit:** 8e5a846c

**5. [Rule 3 - Blocking] The new failure scenario carries `@mcp`, and its failing agent has the tool `Bash`**
- **Found during:** Task 3
- **Issue:** the real-child When step names a stub MCP server, so `check:features` needs an MCP tag (the plan said "untagged"). With an empty `tools` cell, pi-subagents ran the failing child in the background even with `asyncByDefault` false.
- **Fix:** the scenario is tagged `@mcp` and runs under both profiles (times above). The agent row has `tools` `Bash`, which its one `bash` call needs.
- **Files modified:** features/plugin/subagent-child.feature
- **Commit:** 41794ac7

**6. [Rule 3 - Blocking] The failed child's row in "pi-subagents ran the real children" has an empty agent cell**
- **Found during:** Task 3
- **Issue:** the harness reads a foreground child's agent from the result of `tool_execution_end`. A failed result has empty `details`, so it names no agent.
- **Fix:** the row states what the harness sees, with an empty agent cell. The hook rows name the child (`named`). `subagent-hooks.steps.ts` did not change.
- **Files modified:** features/plugin/subagent-child.feature
- **Commit:** 41794ac7

### Other notes

- `index.ts` had two comments that said "15 pi.on call sites", which was stale before this plan. Both now say 17.
- `readSessionHeaderId` gained two direct cases, and the child-root-session tests are grouped by the function they call.

**Total deviations:** 6 auto-fixed (5 blocking, 1 missing piece). **Impact:** one module left unchanged, three exports from `settle.ts`, a harness edit in a file the plan did not name, one tag, and one empty table cell.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The tracer gate reused the verify run.** Task 1's `<verify>` ran in full on the tree that was then committed, and the commit hook passed `check:commit` with no file change. The gate did not run it a second time.
- **The totals are checked in the observer, not in `agentToolResponse`.** The observer reads untyped details and keeps only non-negative safe integers. The response function receives typed facts and adds each one that is set.
- **"Aborted" reads as `interrupted`.** pi-subagents 0.89.2's `SingleResult` has `stopped`, `interrupted`, `detached`, and `timedOut`, and no `aborted` field. A child with `stopped`, `interrupted`, or `detached` set to `true` runs no end event. A timed-out child runs `StopFailure` (R9: "an error, a time limit included").
- **The StopFailure error type of a foreground child comes from the main-session classifier.** In the scenario, a 400 gives `invalid_request`. Claude Code gave `unknown` for its probe's 400 (04-UPSTREAM-PROBE section 5). The plan named the existing classifier, and no error text is pinned.
- **A failure with no update before it runs nothing.** Without an update, the observer has no session file to read the child's id from, so it writes the debug line "names no child". Claude Code would still run `SubagentStart` and `StopFailure`.
- **The debug lines of the failure arm use the `SubagentStop:` prefix** ("the result of tool call X names no child", "the result of tool call X failed (<class>)"), and the shared StopFailure run keeps its `settle:` prefix for a dropped `systemMessage`.
- **A result that shows a detached child gives the Agent response no child facts.**
- **Both real-child scenarios carry `@mcp`** (Deviation 5), so each adds about 27 to 35 s to two CI legs.

## Self-Check: PASSED

- Files exist: every path in key-files.
- Commits exist on the branch: 26c5f032, 8e5a846c, 41794ac7.
- `commits: 3` is `git rev-list --count a218c2cc..41794ac7`.
