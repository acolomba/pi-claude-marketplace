---
phase: 01-hooks-in-foreground-children
verified: 2026-12-25T17:20:55Z
status: passed
score: 15/15 must-haves verified
covered_files:
  - .fallowrc.json
  - .planning/phases/01-hooks-in-foreground-children/01-01-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-01-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-02-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-02-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-03-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-03-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-04-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-04-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-05-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-05-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-06-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-06-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-07-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-07-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-08-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-08-SUMMARY.md
  - .planning/phases/01-hooks-in-foreground-children/01-09-PLAN.md
  - .planning/phases/01-hooks-in-foreground-children/01-09-SUMMARY.md
  - docs/agents-compatibility.md
  - docs/hooks-compatibility.md
  - docs/skills-commands-compatibility.md
  - extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/index.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts
  - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/workflow-status.ts
  - extensions/pi-claude-marketplace/child-hooks.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/agent-call.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/subagent-tools.ts
  - extensions/pi-claude-marketplace/fork-child.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/start-limits.ts
  - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
  - extensions/pi-claude-marketplace/platform/required-child-extensions.ts
  - extensions/pi-claude-marketplace/shared/child-hooks-slot.ts
  - features/agent/frontmatter.feature
  - features/hook/agent-isolation.feature
  - features/hook/foreground-children.feature
  - features/hook/mcp-tool-sessions.feature
  - features/lib/agent-files.ts
  - features/lib/extension-ceiling.ts
  - features/lib/pi-rpc.ts
  - features/lib/real-subagent-child.ts
  - features/lib/saved-sessions.ts
  - features/lib/turn-records.ts
  - features/plugin/subagent-child.feature
  - features/skill/fork.feature
  - features/step_definitions/hook/foreground-children.steps.ts
  - features/step_definitions/hook/runs.steps.ts
  - features/step_definitions/hook/tool-failure.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/hooks/child-lane.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-adapters.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/mcp-tool-view.test.ts
  - test/bridges/hooks/observed-subagent.test.ts
  - test/bridges/hooks/routing-state.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/subagent-lifecycle.test.ts
  - test/bridges/hooks/subagent-start.test.ts
  - test/bridges/hooks/workflow-status.test.ts
  - test/child-hooks.test.ts
  - test/domain/components/hooks/agent-call.test.ts
  - test/domain/components/hooks/subagent-tools.test.ts
  - test/fork-child.test.ts
  - test/index.test.ts
  - test/integration/agent-hook-guard-conformance.test.ts
  - test/integration/pi-subagents-action-conformance.test.ts
  - test/integration/required-child-extension-conformance.test.ts
  - test/orchestrators/fork/fork-launch.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/fork/run-fork.test.ts
  - test/orchestrators/run-settings/start-limits.test.ts
  - test/orchestrators/run-settings/tool-limits.test.ts
  - test/platform/required-child-extensions.test.ts
  - test/shared/child-hooks-slot.test.ts
covered_digest: "v4:sha256:050194d307723287a17056a830b1e22ca9461b990ba90a2be3f67658885f0bb4"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 15/15
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 1: Hooks in Foreground Children Verification Report

**Phase Goal:** A plugin's guard, start and stop hooks work inside a subagent that the main session waits for, as they do in Claude Code
**Verified:** 2026-12-25T17:20:55Z
**Status:** passed
**Re-verification:** Yes, of the commits after `718503d3`. This report describes `ef4134a3`, with Pi 1.11.0 and pi-subagents 0.91.0.

The earlier verifications ran on `f98597a6` and `882546d3`, with Pi 1.9.1 and pi-subagents 0.89.2. This one judged each must-have again from the code. It ran the tests, scenarios and mutations below, with a temporary home. `npm run check` was not run here. CI run 51818067092 ran the same checks on `ef4134a3`, and all 13 jobs passed.

After this verification, three passages of `docs/hooks-compatibility.md` changed: the row for a child in another Pi, the moment of the ceiling check, and the source of SAGAP-06. They answer findings of this report. One constant in `EXT/domain/components/hooks/subagent-tools.ts` became a `Set`, with the same behavior. The fingerprint above holds both.

### The commits after `718503d3`

| Change | Check | Result |
| --- | --- | --- |
| Pull request review fixes (`07d48de5` to `9a952706`) | Read in `BH/child-lane.ts`, `BH/subagent-lifecycle.ts`, `BH/settle.ts`, `EXT/orchestrators/fork/` | The lane tries a closed-lane notice again when it did not show. The observer settles a missing start at the child's end. A fork whose plugin agent cannot be read fails, and does not fall back to `general-purpose`. No must-have lost a part. |
| Merge of `main` (`96b146a4`): Pi floor 1.11, pi-subagents floor 0.91 | The registry in the installed peer, `src/shared/required-child-extensions.js` | Same symbol, version 1 and `bySession` map. An entry may now also carry `requireForAllRunners`. `EXT/platform/required-child-extensions.ts:70-92` accepts that, and keeps the entries of another host as they are. |
| The same merge: a required extension whose startup handler fails now ends the launch (`child-session.js:592-621` of the peer) | The `session_start` handler in `BH/event-router.ts:2046`, `attachChildHooks` in `EXT/shared/child-hooks-slot.ts:143-162` | The handler catches every error, and the attach never rejects. So the entry still cannot end a launch. |
| Split tools of pi-subagents 0.91 (`ef4134a3`) | `EXT/index.ts:218-225` refreshes the offer before each pi-subagents tool call that can start a child. `BH/subagent-lifecycle.ts:183-187` follows `subagent`, `subagent_workflow` and `subagent_resume`. | An unknown tool or operation counts as one that starts a child, so the offer fails to the safe side |

Short forms: `EXT` is `extensions/pi-claude-marketplace`, `BH` is `EXT/bridges/hooks`, `TBH` is `test/bridges/hooks`, `FC` is `features/hook/foreground-children.feature`, `SC` is `features/plugin/subagent-child.feature`, `FORK` is `features/skill/fork.feature`, `GUIDE` is `docs/hooks-compatibility.md`.

## Goal Achievement

### Observable Truths (roadmap success criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A `PreToolUse` guard blocks a call of a waiting fork, of a plugin agent and of an in-process workflow child, and the input names the child | ✓ VERIFIED | `FC:8` "A PreToolUse hook blocks a call of the waiting subagent `<agent>`" (a plugin's agent, `delegate`, the user's own agent) and `FC:133` "A PreToolUse hook blocks a call of a workflow child in pi's own process", now through `subagent_workflow`. In a fork, `FORK:915` shows the name of the agent, and `FORK:991` "A PreToolUse hook blocks a call of a waiting fork" shows the block. |
| 2 | `SubagentStart` context is in the first model request, and a `SubagentStop` block makes the child go on | ✓ VERIFIED | `SC:732` "A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more" |
| 3 | No event of a child runs twice, and a child that cannot run its own hooks is still observed | ✓ VERIFIED, one named exception | See "Each event once". The exception is a retry by pi-subagents (warning 1). `FC:169` shows an observed single child under a ceiling, and the new `FC:205` shows each observed child of a workflow. |
| 4 | A limited fork still refuses a forbidden tool, also when a hook fails, and the main session's environment and hook state do not change | ✓ VERIFIED | See "No tool limit is lifted". `FORK:952` and `FORK:1028`. State: `TBH/event-router.test.ts:10263` compares the main session's hooks and environment before and after, and `FC:275` "A waiting subagent leaves the main session's background hook running". |
| 5 | The documents say which children run hooks and which do not, with evidence | ✓ VERIFIED, one kind missing | `GUIDE:43-75` "Which children run your hooks": a table of eleven kinds of child, the scenarios by title, and "not verified" where nothing ran. It names the split tools of 0.91. It does not name a child that pi-subagents places on a `machine` (warning 2). |

### Requirements Coverage

| Requirement | Status | Code | Proof |
| --- | --- | --- | --- |
| FCH-01 | ✓ SATISFIED | `BH/child-lane.ts:204-336` (`laneOwner`, `attach`, `decide`), `EXT/child-hooks.ts`, `EXT/platform/required-child-extensions.ts:143-244` | `FC:8`, `FC:58` (a hook rewrites the command), `FC:133`; `FORK:991` |
| FCH-02 | ✓ SATISFIED | The same bridge on the child's Pi API, `registerHooksBridgeWith` in `BH/event-router.ts:1947` | `FC:90` "The feedback of PostToolUse and PostToolUseFailure hooks reaches a waiting subagent"; `TBH/event-router.test.ts:9976` |
| FCH-03 | ✓ SATISFIED | `startContext` and `subagentStartPart` in `BH/event-router.ts:513, 522`, `markSubagentStarted` in `BH/runtime.ts:957` | `SC:732`; `TBH/event-router.test.ts:10016` |
| FCH-04 | ✓ SATISFIED | `beforeSettleHandlerFor` and `continuesBounded` in `BH/settle.ts:232, 769` | `SC:732` for one block; `TBH/settle.test.ts:2722` for eight blocks and the ninth. A hook slower than one second loses its block (SAGAP-10). The peer still has that limit in 0.91 (`FINAL_STOP_GRACE_MS`), and `GUIDE:528` names it. |
| FCH-05 | ✓ SATISFIED, one named exception | Marks in `BH/runtime.ts:638, 957`, reports in `BH/child-lane.ts:127-200`, `runStart`, `startAtEnd` and `ranItsEnd` in `BH/subagent-lifecycle.ts:465, 506, 533`, `unmarkedChild` in `BH/observed-subagent.ts` | See "Each event once" and warning 1 |
| FCH-06 | ✓ SATISFIED | `createChildHooksOffering` in `EXT/index.ts:134-213`, `EXT/fork-child.ts:93-133` | `FC:8` over three agents, `FC:133`, `FORK:915`; `test/integration/required-child-extension-conformance.test.ts:132` against pi-subagents 0.91.0; `test/index.test.ts:4133` for each call that refreshes the offer |
| FCH-07 | ✓ SATISFIED | `EXT/fork-child.ts:116-132`, `attachChildHooks` in `EXT/shared/child-hooks-slot.ts:143` | See "No tool limit is lifted"; `test/child-hooks.test.ts:53, 66`; `test/fork-child.test.ts:871` |
| FCH-08 | ✓ SATISFIED | `foreground` and the project folder in `BH/runtime.ts:580-636`, `cleanUpAfterEarlierLoad` in `BH/event-router.ts:2369` | `FC:239` (untrusted project) and `FC:275`; `TBH/event-router.test.ts:10209, 10230, 10263` |
| FCH-09 | ✓ SATISFIED | `HOOK_AGENT_PREFIX` and the launch check in `BH/child-lane.ts:217-225`; the skip in `BH/dispatch.ts:472-483` | `features/hook/agent-isolation.feature:170` "The inspection does not start a second check"; `test/orchestrators/fork/hook-guard.test.ts:122` |
| FCH-10 | ✓ SATISFIED | `GUIDE:43-75, 105-126, 400-540`, `docs/agents-compatibility.md:113`, `docs/skills-commands-compatibility.md:355-374`, `CHANGELOG.md:15`, `.planning/upstream/` | Read. No current user text says that a foreground child runs no hook. The drafts and three passages of `GUIDE` still name 0.89.2 as the version that was read or run (info 3). |

No requirement of this phase is orphaned: the plans claim all ten.

**Score:** 15/15 (5 success criteria and 10 requirements). The plan truths restate these or add detail, and none failed.

### The claim "no tool limit is lifted"

Read: `fork-child.ts` registers the first judge (116), the reader of the launch (117), the hooks (131) and the last judge (132), in that order, in one file. Pi 1.11.0 runs `tool_call` handlers in the order of registration and stops at the first block (`emitToolCall` in its `runner.js:972`). Both judges refuse until a launch was read. The claim on the session is set (124) before the launch is read (125), so `child-hooks.ts` never opens a lane in a fork, also when the launch is gone.

The unit tests of `test/fork-child.test.ts` cover the rewritten call, the failing hooks code, the launch that goes away while a hook runs, the launch that was gone before the first run, and the session that cannot be claimed (737, 794, 871, 932, 955, 971). `FORK:1069` covers a detached fork.

An independent test ran in the first verification, on `f98597a6`. It joined the real `fork-child.ts`, `child-hooks.ts`, lane and judge with a hook that rewrites every Bash command to `rm notes`, under the rule `Bash(rm *)`. It was not run again. In `fork-child.ts` and `child-hooks.ts` only comments changed since then:

| Case | Result |
| --- | --- |
| The hook rewrites an allowed call | refused, on the rewritten input |
| The same after the launch was deleted (detached), and in a later run | refused |
| The child's agent name changes later | every call refused |
| The launch is gone before the first run | every call refused, and no hook saw the call |
| The claim slot holds something else | every call refused |
| The factory of the hooks rejects | a forbidden call is refused, an allowed one runs |
| The launch of an agent hook | no hook ran, and the limit held |
| Control with no rule | the rewrite ran, so the cases above test something |

An ordinary foreground child still does not get the limits of the main session's open run (FGCHILDLIMIT-01). That state is older than this phase, and the maintainer confirmed it on 2026-12-24.

### The claim "each event once"

Read: the main session skips an event only for its mark (`BH/subagent-lifecycle.ts:490, 543, 786`). The mark of the start stands before the start hooks run, and the mark of the end before the end hooks run (`BH/settle.ts:263, 371`). A new turn clears the end mark (`BH/event-router.ts:2268`). `session_shutdown` closes the report first, and pi-subagents 0.91 still answers only after it disposed of the session (`finish` in its `execution.js`), so an open report at the answer means a detached fork.

`SC` and `features/hook/agent-isolation.feature` passed: a single child (691, 732), a failed child (770), a chain (800), a background workflow in Pi's process (852), runner children (878) and background children. `FORK:1069` "A waiting fork that the user detaches goes on under its limits and runs its own end hooks" records one start and one end.

### Behavioral Spot-Checks

All runs are of this verification, on `ef4134a3`.

| Run | Result | Status |
| --- | --- | --- |
| `FC`, `FORK`, `SC` and `agent-isolation.feature`, profile adapter | 96 scenarios passed | ✓ PASS |
| Test files of the seams: fork child, child entry, slot, registry adapter, subagent bus, lane, both observers, settle, workflow status, tool view, fork runner and guard, run settings, the subagent tool table, three peer conformance files | 1538 passed, 0 failed | ✓ PASS |
| `test/index.test.ts` and `TBH/event-router.test.ts`, names with `FCH` | 51 passed, 0 failed | ✓ PASS |
| CI run 51818067092 on `ef4134a3` | 13 of 13 jobs passed | ✓ PASS |

Each mutation below was made in a copy of `ef4134a3`:

| Mutation | Scenarios that failed |
| --- | --- |
| The observer ignores the marks | 6 of 6 scenarios of `SC` with a foreground or an in-process child |
| No last judge in `fork-child.ts` | `FORK:952` and `FORK:1028` (2 of 2) |
| `fork-child.ts` attaches no hooks | `FORK:915` and `FORK:991` (2 of 2) |
| The child entry does nothing | 11 of 14 in `FC`. The three that passed do not need the child's own hooks: `FC:169`, `FC:205` and `FC:275`. |

These mutations ran only in the first verification, on `f98597a6`:

| Mutation | Scenarios that failed |
| --- | --- |
| The launch is read again at each call (WR-01) | the detached fork |
| An open report counts as ended (WR-02) | the detached fork, with an extra `StopFailure` |
| The session's end does not stop the start hooks (WR-03) | "Interrupting pi while a waiting subagent's start hook runs ..." |
| A removed plugin closes the lane (WR-04) | "A guard still blocks a waiting subagent after another pi removed a second plugin with hooks" |
| The lane does not check for an agent hook's child | "The inspection does not start a second check" |

### Required Artifacts and Key Links

All artifacts of the nine plans exist and are substantive (`verify.artifacts`: all passed). `verify.key-links` reports most links as "Target not referenced in source". That is a false result, because it looks for the full path and the code imports relative paths. Each code link was read: `index.ts` publishes the offer (173-189), makes it at the end of the load (606) and before each launch (218-225, 341, 391), passes the reports to the runtime (347) and `offersHooks` to the fork runner (388). `child-lane.ts` calls `registerHooksBridge` (331). `fork-child.ts` calls `attachChildHooks` between its two judges (131). The mutations show that the main links carry the behavior.

### Data-Flow Trace

Not applicable to a rendered view. The hook input of a child comes from the child's session, the main session's identity and the installed hooks on disk. The scenarios check the recorded input field by field.

### Probe Execution

No plan declares a `probe-*.sh`.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` in the files under `extensions/` and `features/` that changed since `718503d3`, or in the child entries and the lane.

| # | Where | Finding | Severity |
| --- | --- | --- | --- |
| 1 | `forgetFormerLoad`, `BH/child-lane.ts:192` | When a provider aborts a run after a compaction, pi-subagents can start the child again once within the same call. `SubagentStart` then runs twice, and a `StopFailure` of the first attempt can come before the real end. Before this phase the main session ran one start. The code of 0.91 still has the path (`planAbortRecovery` in its `execution.js`), but not for a workflow child. It was not reproduced. `GUIDE:448` describes it, and FGCHILDRETRY-01 records it. This is the one exception to FCH-05. | ⚠️ Warning |
| 2 | The table in `GUIDE:47-59` | pi-subagents can place a waiting child in another Pi, on another machine or in a pane of this one, with `machine`. It then leaves out this extension's entry (`child-launch.js:80-82` of 0.91), so the main session's hooks do not reach that child. Only a copy of this extension that the other Pi loads could run hooks there. The table names no such child, so a user cannot see there that a guard may not hold. Read in the peer's code, not run. The child is not in Pi's own process, so FCH-01 and FCH-06 do not cover it. | ⚠️ Warning |
| 3 | `GUIDE:65`, `GUIDE:126, 526, 528`, `.planning/upstream/` | `GUIDE:65` says that the ceiling is checked "before each `subagent` call". The code now checks before each pi-subagents tool call that can start a child. The other passages name runs and reads of 0.89.2, two of them with a date. | ℹ️ Info |

The earlier report had an item on two ticked sign-off lines in `01-VALIDATION.md`. They are no longer ticked, and the file says why, so the item is closed.

Read in the code and unit-tested, but not run with a real child: a child that is no fork and moves to the background, and a reload while a child works. The children of `/run` and of another extension's delegation were only read. `GUIDE` or D-FCH-04 says so. The `reviewer` child of `subagent_refine` was also only read: it gets the hooks, but the main session does not follow that tool, so under a ceiling with `denyExtensions` neither side runs its start and end.

### Human Verification Required

None. No plan has a `<human-check>` block or a prohibition. D-FCH-01 to D-FCH-05 wait for the maintainer's confirmation, which is recorded and is not a gap.

### Gaps Summary

No gap blocks the goal. Two warnings stand: the retry in item 1, and the missing kind of child in item 2.

---

_Verified: 2026-12-25T17:20:55Z_
_Verifier: Claude (gsd-verifier)_
