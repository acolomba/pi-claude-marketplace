---
phase: 01-hooks-in-foreground-children
reviewed: 2026-12-25T00:14:18Z
depth: deep
files_reviewed: 60
files_reviewed_list:
  - .fallowrc.json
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
  - features/plugin/subagent-child.feature
  - features/skill/fork.feature
  - features/step_definitions/hook/foreground-children.steps.ts
  - features/step_definitions/hook/runs.steps.ts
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
findings:
  critical: 0
  warning: 4
  info: 2
  total: 6
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-25T00:14:18Z
**Depth:** deep
**Files Reviewed:** 60
**Status:** issues_found

## Summary

The review covers `git diff d631488e 1b609a1f -- extensions features test .fallowrc.json scripts package.json`. The extension code was traced across modules and into pi-subagents 0.89.2 and the installed Pi.

No path was found that lifts a tool limit of a fork, and none that makes the entry refuse a launch. Four warnings remain. Two are about a waiting fork that the user detaches, one is about a stop during a start hook, and one is about guards that do not run in a child.

How each finding was checked:

- WR-01, WR-02, WR-03 and WR-04 were reproduced with small scripts. They ran the real `runSync` of pi-subagents, the real entries and a scripted model, in a temporary home with `PI_OFFLINE=1`. In WR-02 the script called the main session's fork observer directly, because the path from pi-subagents' answer to that call was read and not run. In WR-04 the script gave the extra plugin key by hand.
- IN-01 and IN-02 were read in the code and not run.

What this review did not do:

- No test suite, type check or lint ran.
- The test and feature files got a lighter pass than the source: the additions of `features/`, the child lane tests and part of the peer conformance test were read. Large parts of the other test diffs were only searched for timing and skipped cases. No reliability problem was found there.
- `/reload` during a detached child, nested children and background workflows were read in the code only.

No necessity finding was made.

## Narrative Findings (AI reviewer)

## Warnings

### WR-01: A waiting fork that the user detaches has every later tool call refused

**Classification:** WARNING (regression)
**File:** `extensions/pi-claude-marketplace/fork-child.ts:102-109`, `extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts:675`
**Issue:** Both judges now read the launch again at each call. `run-fork.ts` deletes the launch in its `finally` as soon as pi-subagents answers. `/subagents-detach` (or the detach shortcut) answers while the child still works, and pi-subagents tells the user that the child continues independently.

Failing path:

1. The model starts a skill with `context: fork`, and the fork waits.
2. The user runs `/subagents-detach` while the fork works.
3. The delegation answers, and `deleteForkLaunch(agent, slot)` runs.
4. `readForkLaunch` answers `missing` for each later call, so the child gets "The tool limits of this fork cannot be read, so every tool call is refused." It keeps paying for model turns and cannot do its work.

Reproduced: the second Bash call of the detached child was refused. With `fork-child.ts` of `d631488e` in the same script, the call ran.

The header comment and the test "FCH-07: a child whose launch is gone refuses every call" state this refusal on purpose for a fork that ended. A detached fork did not end.
**Fix:** Keep the rules that the child read at its first run, as the former code did. The limits then still hold after the launch is gone, in both judges. An unread or unreadable launch still refuses every call.

```ts
let launch: ForkLaunch | undefined;
function registerJudge(decide: ToolLimitJudge["early"]): void {
  pi.on("tool_call", (event, ctx) => {
    const current = launch;
    return current === undefined
      ? Promise.resolve(REFUSE_ALL)
      : judgedToolCall(() => current.rules, judge, decide)(event, ctx);
  });
}
```

Set `launch` in the `before_agent_start` handler. A fork that is detached before its first run needs a decision of its own: its launch is gone by then, so `child-hooks.ts` takes it for an ordinary child and opens a lane after the last judge, under the per-fork agent name. Its calls are refused today, so no limit is lifted. Keep that refusal, or keep the launch until the child's session ends.

### WR-02: A detached fork gets two end events, StopFailure and later SubagentStop

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts:165-175,221`, `extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts:483`
**Issue:** pi-subagents answers a detach with exit code -2, which its delegation adapter turns into the status `failed`. `ended()` then calls `hooks.failed`. The child has no `ended` mark because it still works, so the main session runs `StopFailure`. When the child really ends, it runs its own `SubagentStop`.

Reproduced: the hooks recorded `start`, `main-StopFailure`, `child-stop` for one fork. Before this phase only the main session's `StopFailure` ran, so the second end is new. For an ordinary subagent the main session runs no end event at a detach, as plan 04 requires.
**Fix:** Do not run an end event for a fork whose child still has an open report. pi-subagents answers an attached child only after its `session_shutdown`, which closes the report, so an open report at the answer means a detached child. Give `OfferedReport` a `closed` field, and in `stopped` and `failed` return when the report exists and is not closed. Add a test for a detached fork, because the plan covers a detach only for ordinary and workflow children.

### WR-03: A child that is stopped during a slow SubagentStart hook still sends model requests

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:522`, `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts:258`
**Issue:** `SubagentStart` now runs inside the child's `before_agent_start`, and nothing ends the hook when the child is stopped. pi-subagents aborts, waits 3 seconds, then disposes of the session. Disposal disconnects Pi's handler of `agent_start`, which is the one that applies an abort made before the run. When the hook ends after that, Pi starts the run as if nobody had stopped it.

Failing path: a `SubagentStart` hook takes 7 seconds, and the user stops the subagent after 2.5 seconds, or its time limit passes. pi-subagents reports the child as stopped at 5.5 seconds. At 7.3 seconds the child sends a model request, and then a second one.

Reproduced for a stop and for a time limit, with two requests each time. The tools do no work: `write`, `bash` and `read` each failed with Pi's "This extension ctx is stale" error. So the damage is money and requests after the stop, and a hook process that lives on for up to its own time limit. Before this phase the main session ran this hook, outside the child's run.
**Fix:** End the child's running start hooks at its `session_shutdown`, which pi-subagents emits before it disposes of the session. Give the lane an `AbortController`, abort it in the `session_shutdown` handler at `child-lane.ts:258`, and pass its signal to the command, HTTP, prompt and MCP executors of `SubagentStart`. The handler then returns while Pi can still apply the abort. This fix was not tried. Test it with a real stop, because it depends on the order of `session_shutdown` and the disposal.

### WR-04: One plugin that another Pi removed turns off every guard in the children, with only a debug line

**Classification:** WARNING
**File:** `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts:180-185`
**Issue:** The lane stays closed when the main session holds the hooks of a plugin that the child did not read. The check cannot tell a failed read from a plugin that is no longer installed.

Failing path:

1. Pi session A is open with the plugins `guard` and `notes`, and both have hooks.
2. The user uninstalls or disables `notes` in Pi session B.
3. Session A keeps the hooks of both until `/reload`, and its own calls are still guarded.
4. Each foreground child in A reads the current state, finds no `notes`, and closes its lane. The intact `guard` runs for no call of any child, and the user sees nothing unless the debug log is on.

Reproduced at the lane: with one extra key in `hooked()`, the Bash call that `guard` blocks ran in the child. Plan 04 chose to close the lane for a failed read, and `docs/hooks-compatibility.md` line 66 describes it. Neither names this trigger, where nothing failed.
**Fix:** Close the lane only for a read that failed. The hydrate knows which one it is: a state file that loaded and does not list the plugin as enabled is a removal, and its key can be ignored. For a real failure, show one warning in the main session as well, because a guard that silently stops guarding is what the user needs to know.

## Info

### IN-01: pi-subagents' own retry runs SubagentStart twice for one call

**Classification:** WARNING (lowest tier, read in the code and not reproduced)
**File:** `extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts:213-224`
**Issue:** When a provider abort follows a compaction, `runSync` runs a second attempt on the same session file (`src/runs/foreground/execution.js:1919`). The second attempt loads the entry again, `forgetFormerLoad` drops the first report, and the child runs `SubagentStart` a second time for one `subagent` call. If the first attempt settled with an error, its `StopFailure` ran too. The main session used to run one start for the whole call.
**Fix:** Accept it and add it to the documented limits, or keep the `started` mark when the same session loads again within one tool call.

### IN-02: The cost of prompt hooks in a child stays out of the main session's totals

**Classification:** WARNING (lowest tier, read in the code and not reproduced)
**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts:44`
**Issue:** A prompt hook in a child records its usage through the child's own `pi.appendUsage`, so the entry goes into the child's session. pi-subagents sums the usage of the child's assistant messages, so neither the main session nor the subagent's result shows this cost. The research left this question open (`01-RESEARCH.md:183`).
**Fix:** Record the usage through `runtime.host(...)`, as the notices do, or state in the prompt hooks section that the cost is in the child's session only.

---

_Reviewed: 2026-12-25T00:14:18Z_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: deep_
