---
phase: 01-hooks-in-foreground-children
verified: 2026-12-25T02:22:54Z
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
  - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
  - extensions/pi-claude-marketplace/child-hooks.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/fork-child.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
  - extensions/pi-claude-marketplace/platform/required-child-extensions.ts
  - extensions/pi-claude-marketplace/shared/child-hooks-slot.ts
  - features/agent/frontmatter.feature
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
  - test/bridges/hooks/observed-subagent.test.ts
  - test/bridges/hooks/routing-state.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/subagent-lifecycle.test.ts
  - test/bridges/hooks/subagent-start.test.ts
  - test/child-hooks.test.ts
  - test/fork-child.test.ts
  - test/index.test.ts
  - test/integration/agent-hook-guard-conformance.test.ts
  - test/integration/required-child-extension-conformance.test.ts
  - test/orchestrators/fork/fork-launch.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/fork/run-fork.test.ts
  - test/platform/required-child-extensions.test.ts
  - test/shared/child-hooks-slot.test.ts
covered_digest: "v4:sha256:d106c987e03260cb4d2507f10af8da48d5945f9d1b8ca2a2754b67a5c0f43d7a"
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
**Verified:** 2026-12-25T02:22:54Z
**Status:** passed
**Re-verification:** Yes, of the commits after `f98597a6`. This report describes `882546d3`.

The first verification ran the scenarios, tests and mutations below on a copy of `f98597a6`, outside the repository and with a temporary home. The second one read `git diff f98597a6 882546d3` against the code. Under `extensions/` that range changes one comment, so the results for the code still hold. `npm run check` was not run here. `01-VALIDATION.md` records it, and this report does not vouch for it.

### The commits after `f98597a6`

| Change | Check | Result |
| --- | --- | --- |
| `GUIDE`, D-FCH-01 and the comment in `EXT/platform/required-child-extensions.ts`: a late ceiling refuses each launch until the next check | `EXT/index.ts` offers at the end of the load, at each `subagent` call, and before each fork and each agent check, and nowhere else. pi-subagents refuses in `resolvePiLaunchToolPlan` while the entry stands. | The three texts agree with the code |
| D-FCH-03: path, MCP and proxy rules are judged before the hooks, whole-tool and command rules after them | The `early` and `late` judges in `EXT/orchestrators/run-settings/tool-limits.ts` | The text agrees with the code |
| New scenario "A PreToolUse hook blocks a call of a waiting fork" | All of `FORK` ran on a copy of `882546d3`: 36 scenarios passed. With the `attachChildHooks` line of `fork-child.ts` removed, the new scenario failed, because `write` ran. | It proves what its title says |
| `01-VALIDATION.md` is complete, with final evidence | Since `379ecffb`, where its gate ran, only documents, records, one comment and this scenario changed, as it says | See item 2 under "Anti-Patterns Found" |

Short forms: `EXT` is `extensions/pi-claude-marketplace`, `BH` is `EXT/bridges/hooks`, `TBH` is `test/bridges/hooks`, `FC` is `features/hook/foreground-children.feature`, `SC` is `features/plugin/subagent-child.feature`, `FORK` is `features/skill/fork.feature`, `GUIDE` is `docs/hooks-compatibility.md`.

## Goal Achievement

### Observable Truths (roadmap success criteria)

| # | Truth | Status | Evidence |
| --- | --- | --- | --- |
| 1 | A `PreToolUse` guard blocks a call of a waiting fork, of a plugin agent and of an in-process workflow child, and the input names the child | ✓ VERIFIED | `FC` "A PreToolUse hook blocks a call of the waiting subagent `<agent>`" (a plugin's agent, `delegate`, the user's own agent) and "A PreToolUse hook blocks a call of a workflow child in pi's own process". In a fork, `FORK` "The hooks of a waiting fork's child name its agent by its Claude agent name" shows the name. `FORK` "A PreToolUse hook blocks a call of a waiting fork" shows the block: the child's model gets the hook's reason, and the file is not written. |
| 2 | `SubagentStart` context is in the first model request, and a `SubagentStop` block makes the child go on | ✓ VERIFIED | `SC` "A real foreground child runs SubagentStart once, gets its context, and a SubagentStop block runs it once more". It fails with the entry silenced. |
| 3 | No event of a child runs twice, and a child that cannot run its own hooks is still observed | ✓ VERIFIED, one named exception | See "Each event once". The exception is a retry by pi-subagents (warning 1). `FC` "A subagent under a ceiling that denies extensions still starts, and the main session runs its start and stop hooks" shows the observed child. |
| 4 | A limited fork still refuses a forbidden tool, also when a hook fails, and the main session's environment and hook state do not change | ✓ VERIFIED | See "No tool limit is lifted". State: `TBH/event-router.test.ts:10228` compares `process.env` before and after, and `FC` "A waiting subagent leaves the main session's background hook running". |
| 5 | The documents say which children run hooks and which do not, with evidence | ✓ VERIFIED | `GUIDE` "Which children run your hooks": a table of eleven kinds of child, the scenarios by title, and "not verified" where nothing ran. The peer's code was read for the one-second limit (SAGAP-10) and the ceiling, and the text agrees. |

### Requirements Coverage

| Requirement | Status | Code | Proof |
| --- | --- | --- | --- |
| FCH-01 | ✓ SATISFIED | `BH/child-lane.ts` (`attach`, `decide`, `laneOwner`), `EXT/child-hooks.ts`, `EXT/platform/required-child-extensions.ts` | `FC` block outline, "A PreToolUse hook rewrites the command of a waiting subagent", "A PreToolUse hook blocks a call of a workflow child in pi's own process"; `FORK` "A PreToolUse hook blocks a call of a waiting fork" |
| FCH-02 | ✓ SATISFIED | The same bridge on the child's Pi API (`BH/event-router.ts`) | `FC` "The feedback of PostToolUse and PostToolUseFailure hooks reaches a waiting subagent"; `TBH/event-router.test.ts:9941` |
| FCH-03 | ✓ SATISFIED | `subagentStartPart` and `startContext` in `BH/event-router.ts`, `markSubagentStarted` in `BH/runtime.ts` | `SC` "A real foreground child runs SubagentStart once, gets its context, ..."; `TBH/event-router.test.ts:9981` |
| FCH-04 | ✓ SATISFIED | `beforeSettleHandlerFor` and `continuesBounded` in `BH/settle.ts` | The same scenario for one block; `TBH/settle.test.ts:2715` for eight blocks and the ninth. A hook slower than one second loses its block (SAGAP-10). That is the peer's rule, it holds in a background child too, and `GUIDE` names it. |
| FCH-05 | ✓ SATISFIED, one named exception | Marks in `BH/runtime.ts`, reports in `BH/child-lane.ts`, `ranItsEnd` and `startAtEnd` in `BH/subagent-lifecycle.ts`, `unmarkedChild` in `BH/observed-subagent.ts` | See "Each event once" and warning 1 |
| FCH-06 | ✓ SATISFIED | `EXT/index.ts` `createChildHooksOffering`, `EXT/fork-child.ts` | `FC` outline over three agents, the workflow scenario, `FORK` "The hooks of a waiting fork's child name its agent ..."; `test/integration/required-child-extension-conformance.test.ts` against pi-subagents 0.89.2 |
| FCH-07 | ✓ SATISFIED | `EXT/fork-child.ts`, `attachChildHooks` in `EXT/shared/child-hooks-slot.ts` | See "No tool limit is lifted"; `test/child-hooks.test.ts:53, 66` |
| FCH-08 | ✓ SATISFIED | `foreground` in `BH/runtime.ts`, `projectFolder`, `cleanUpAfterEarlierLoad` in `BH/event-router.ts` | `FC` "A waiting subagent in an untrusted project runs the user's hooks and none of the project's" and "... leaves the main session's background hook running"; `TBH/event-router.test.ts:10174, 10195, 10228` |
| FCH-09 | ✓ SATISFIED | `HOOK_AGENT_PREFIX` and the launch check in `laneOwner`; the skip in `BH/dispatch.ts` | `features/hook/agent-isolation.feature` "The inspection does not start a second check"; `test/orchestrators/fork/hook-guard.test.ts:121` |
| FCH-10 | ✓ SATISFIED | `GUIDE`, `docs/agents-compatibility.md`, `docs/skills-commands-compatibility.md`, `CHANGELOG.md`, `.planning/upstream/` | Read in full for the child sections. No current user text still says that a foreground child runs no hook. The one old sentence, in `docs/research/claude-hooks-vs-pi-events.md`, is a dated amendment that the amendment of 2026-12-24 corrects. |

No requirement of this phase is orphaned: the plans claim all ten.

**Score:** 15/15 (5 success criteria and 10 requirements). The plan truths restate these or add detail, and none failed.

### The claim "no tool limit is lifted", tested after the review fixes

Read: `fork-child.ts` registers the first judge, the reader of the launch, the hooks and the last judge, in that order, in one file. Pi 1.9.1 runs `tool_call` handlers in the order of registration and stops at the first block (`emitToolCall` in its `runner.js`). Both judges refuse until a launch was read. The claim on the session is set before the launch is read, so `child-hooks.ts` never opens a lane in a fork, also when the launch is gone.

An independent test, not in the repository, ran the real `fork-child.ts`, the real `child-hooks.ts`, the real lane, the real judge and an installed hook that rewrites every Bash command to `rm notes`, under the rule `Bash(rm *)`:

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

### The claim "each event once", tested after the review fixes

Read: the main session skips an event only for its mark. The mark of the start stands before the start hooks run, and the mark of the end before the end hooks run. A new turn clears the end mark. `session_shutdown` closes the report first, and pi-subagents answers only after it disposed of the session (`finish` in its `execution.js`), so an open report at the answer means a detached fork.

`SC`, `features/hook/agent-isolation.feature` and `features/hook/mcp-tool-sessions.feature` passed: a single child, a failed child, a chain, a background workflow in Pi's process, and background children. `FORK` "A waiting fork that the user detaches goes on under its limits and runs its own end hooks" records one start and one end.

### Behavioral Spot-Checks

| Run | Result | Status |
| --- | --- | --- |
| `FC` and `FORK`, profile adapter | 48 scenarios passed | ✓ PASS |
| `SC`, `agent-isolation.feature`, `mcp-tool-sessions.feature`, profile adapter | 55 scenarios passed | ✓ PASS |
| Twelve test files: fork child, child entry, slot, registry adapter, lane, both observers, settle, fork runner, hook guard, two peer conformance files | exit 0 | ✓ PASS |
| `test/index.test.ts` and `TBH/event-router.test.ts`, names with `FCH` | 42 passed | ✓ PASS |
| The independent limit test | 6 passed | ✓ PASS |
| `FORK` on `882546d3`, profile adapter | 36 scenarios passed | ✓ PASS |

Each mutation below was made in a copy, and the named scenarios failed for the expected reason:

| Mutation | Scenarios that failed |
| --- | --- |
| No last judge in `fork-child.ts` | "A waiting fork refuses a call that a hook rewrote ..." and "A waiting fork still refuses a tool ... when a hook fails" (2 of 2) |
| The launch is read again at each call (WR-01) | the detached fork |
| An open report counts as ended (WR-02) | the detached fork, with an extra `StopFailure` |
| The session's end does not stop the start hooks (WR-03) | "Interrupting pi while a waiting subagent's start hook runs ..." |
| A removed plugin closes the lane (WR-04) | "A guard still blocks a waiting subagent after another pi removed a second plugin with hooks" |
| The observer ignores the marks | all 5 scenarios "A real foreground child ..." and "Each in-process child ..." that ran, with events run twice |
| The child entry does nothing | 11 of 11 |
| `fork-child.ts` attaches no hooks (on `882546d3`) | "A PreToolUse hook blocks a call of a waiting fork" |
| The lane does not check for an agent hook's child | "The inspection does not start a second check" |

### Required Artifacts and Key Links

All artifacts of the nine plans exist and are substantive (`verify.artifacts`: all passed). `verify.key-links` reports most links as "Target not referenced in source". That is a false result, because it looks for the full path and the code imports relative paths. Each code link was read: `index.ts` imports the slot, the registry adapter and `createChildHooks`, publishes the offer, passes the reports to the runtime and `offersHooks` to the fork runner. `child-lane.ts` calls `createHooksHydration(...).registerHooksBridge`. `fork-child.ts` calls `attachChildHooks` between its two judges. The mutations show that the main links carry the behavior.

### Data-Flow Trace

Not applicable to a rendered view. The hook input of a child comes from the child's session, the main session's identity and the installed hooks on disk. The scenarios check the recorded input field by field.

### Probe Execution

No plan declares a `probe-*.sh`.

### Anti-Patterns Found

No `TBD`, `FIXME`, `XXX`, `TODO` or `HACK` in the files that the phase changed.

| # | Where | Finding | Severity |
| --- | --- | --- | --- |
| 1 | `forgetFormerLoad`, `BH/child-lane.ts` | When a provider aborts a run after a compaction, pi-subagents can start the child again once within the same call. `SubagentStart` then runs twice, and a `StopFailure` of the first attempt can come before the real end. Before this phase the main session ran one start. pi-subagents' code confirms the path. It was not reproduced. `GUIDE` and FGCHILDRETRY-01 name it. This is the one exception to FCH-05. | ⚠️ Warning |
| 2 | Sign-off in `01-VALIDATION.md` | Two ticked lines say more than the evidence. "Each task has an automated check that failed before the change" and "Each added scenario has a recorded red control" are ticked, but the record itself says that the summaries hold "most" red controls and that in some tasks the code came first. The summaries of 01-01, 01-03 and 01-04 say the same of the code. No behavior is affected. | ℹ️ Info |

Read in the code and unit-tested, but not run with a real child: a child that is no fork and moves to the background, and a reload while a child works. The children of `/run` and of another extension's delegation were only read. `GUIDE` or D-FCH-04 says so.

### Human Verification Required

None. No plan has a `<human-check>` block or a prohibition. The four review fixes were marked for a check by a person, and the mutations above settle them. D-FCH-01 to D-FCH-05 wait for the maintainer's confirmation, which is recorded and is not a gap.

### Gaps Summary

No gap blocks the goal.

---

_Verified: 2026-12-25T02:22:54Z_
_Verifier: Claude (gsd-verifier)_
