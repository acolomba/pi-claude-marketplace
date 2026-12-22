---
phase: 13-agent-hooks
reviewed: 2026-12-22T16:27:58Z
depth: standard
files_reviewed: 91
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts
  - extensions/pi-claude-marketplace/bridges/hooks/agent-usage.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
  - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
  - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
  - extensions/pi-claude-marketplace/domain/resolver-types.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/edge/fork-wait-ui.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - extensions/pi-claude-marketplace/platform/subagent-bus.ts
  - features/hook/agent-failures.feature
  - features/hook/agent-hooks.feature
  - features/hook/agent-install.feature
  - features/hook/agent-isolation.feature
  - features/hook/agent-limits.feature
  - features/hook/agent-offline.feature
  - features/hook/agent-outcomes.feature
  - features/hook/agent-usage.feature
  - features/lib/hook-files.ts
  - features/lib/pi-process.ts
  - features/lib/scripted-model/extension.ts
  - features/lib/scripted-model/script.ts
  - features/skill/fork.feature
  - features/step_definitions/hook/agent-hooks.steps.ts
  - features/step_definitions/hook/agent-install.steps.ts
  - features/step_definitions/hook/agent-isolation.steps.ts
  - features/step_definitions/hook/agent-limits.steps.ts
  - features/step_definitions/hook/agent-outcomes.steps.ts
  - features/step_definitions/skill/fork.steps.ts
  - test/architecture/agent-hook-script.test.ts
  - test/architecture/compat-01-no-expansion.test.ts
  - test/bridges/hooks/agent-delegation.test.ts
  - test/bridges/hooks/agent-usage.test.ts
  - test/bridges/hooks/dispatch-agent.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/hook-model.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/observed-subagent.test.ts
  - test/bridges/hooks/prompt-request.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/components/hooks/pi-subagents-need.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/resolver-types.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/edge/fork-wait-ui.test.ts
  - test/fork-child.test.ts
  - test/index.test.ts
  - test/integration/agent-hook-budget-conformance.test.ts
  - test/integration/agent-hook-guard-conformance.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-cascade.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/list-installed-row.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/persistence/state-io.test.ts
  - test/platform/subagent-bus.test.ts
findings:
  critical: 1
  warning: 2
  info: 1
  total: 4
  necessity: 0
status: issues_found
---

# Phase 13: Code Review Report

**Reviewed:** 2026-12-22T16:27:58Z
**Depth:** standard
**Files Reviewed:** 91
**Status:** issues_found

## Summary

This review covers the changes of Phase 13 between `2a56d04b^` and `f9dcd86e`. Most of the effort went to the 33 files under `extensions/`. The feature files, step definitions and unit tests were skimmed for reliability problems only.

One defect can drop a refusal. When a skill's agent hook has `once: true`, the first check that approves cancels the other checks of the same hook that are still running, and their refusals are lost with no notice. A throwaway script reproduced this against the real dispatcher with a stand-in executor.

An agent hook on `SubagentStop` installs as supported but no session runs it (WR-01). An update can also lose the `{requires pi-subagents}` marker of a skill (WR-02).

No defect was found in these areas:

- A check cannot start twice. One admitted entry sends one delegation with fresh ids.
- An answer from another child is refused. All three ids must match, and the guard must have loaded in the child.
- A late answer is refused. The deadline, generation, session, trust and lifetime signal are read again before the answer counts.
- The runtime agent, the guard, the bus listeners and the timer are released on every exit path.
- Usage is recorded at most once, and only in the session that asked.
- Errors stay inside `dispatchAgentHook` and do not reach Pi.
- Install, enable, list and info read the same two flags for the marker.

The parent records no charge for a check that the extension itself cancels at the deadline or the call limit. The research file and the summaries of plans 13-09 and 13-15 accept this, so it is not a finding. The guide of plan 13-17 must state it.

No test suite, build, network request or model call was run for this review.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A skill's `once` agent hook drops a refusal from a check that is still running

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:300-309` (also `417-421`, `427`, `452`, `493`), `extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts:75`, `extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts:89` and `214`

**Issue:** `modelRegistered` treats an agent hook as registered only while the live routing bucket holds its declaration. `runHooks` removes a `once` hook from that bucket as soon as one of its runs succeeds (line 493). Every other running check of the same hook then reads as unregistered. The next progress update cancels its child, or its finished answer is replaced by a plain `noop` at line 452. The user sees no notice.

Failure scenario: a skill declares a `PreToolUse` hook with matcher `Edit`, type `agent` and `once: true`. The model sends one Edit call with two replacements. `runEditPreflight` (line 1460) starts one check for each. The first check approves and the hook is spent. The second check answers `ok: false`, the answer is thrown away, and the whole edit goes ahead.

The reproduction gave these results. In each case the first check approves and the later ones refuse.

| Hook | Event | Result |
| --- | --- | --- |
| agent, `once: true`, two replacements | PreToolUse | allowed, refusal lost |
| agent, no `once`, two replacements | PreToolUse | blocked |
| prompt, `once: true`, two replacements | PreToolUse | blocked |
| agent, `once: true`, 14 replacements | PreToolUse | allowed, and only 13 checks started |
| agent, `once: true`, two tool results at once | PostToolUse | refusal feedback lost |
| agent, no `once`, two tool results at once | PostToolUse | refusal feedback delivered |

The trigger is narrow, but the hook fails open after it has given a refusal.

**Fix:** Do not count a spend by `once` as a removal for a check that is already part of a dispatch. The skill's share already records the spent slot, so `modelRegistered` can accept an entry whose slot is in `share.spent` of the same start. A plugin removal, a new start of the skill, a reload and a trust change must still end the check, as they do now. Add a unit test in `dispatch.test.ts` with two edit replacements where the first check succeeds and the second refuses.

## Warnings

### WR-01: An agent hook on `SubagentStop` installs as supported but never runs

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts:42` and `79`, `extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts:60-62`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:459-466`

**Issue:** `classifyHandler("SubagentStop", "agent")` returns `runs`. No session then runs the hook. The main session leaves it out because the child has already ended. A background child skips it because it may not start another child. A foreground child loads no hooks.

Failure scenario: a plugin declares one agent hook on `SubagentStop`. The install reports success with `{requires pi-subagents}`. The user installs pi-subagents and reloads. The hook still never runs, and the only trace is a debug line in a background child.

Judgement against D-RG13-04: this does not break the text of the decision. "Skill events that never run" covers hooks declared by a skill, and `NEVER_RUN_FROM_A_SKILL` already excludes `SubagentStop` there. The two skips are the ones the decision asks for, and plan 13-12 asks for `SubagentStop` to classify as `runs`. The result is still a defect. HTYP-06 asks for a gap to be reported as unsupported. The rule in the header of `handler-types.ts` (D-RG1-02) says that a type which Claude Code runs and this extension does not is dropped and needs `--partial`. The marker also names a remedy that does not work.

**Fix:** The smallest correct change is to return `not-yet` for the pair `SubagentStop` and `agent` in `classifyHandler`. The existing partition then drops the hook, info lists it as unsupported, and the plugin needs `--partial`. No runtime code changes. Removing only the marker is not enough: `SUBAGENT_EVENTS` in `pi-subagents-need.ts` adds it for any staged `SubagentStop` hook, and the install would still claim support.

Update the tests that expect seven events, the `watch` row in `features/hook/agent-isolation.feature`, and the text of the research file and the guide. This changes the seven events that plan 13-12 settled, so the maintainer must agree to it first.

### WR-02: An update can lose the `{requires pi-subagents}` marker of a skill's agent hook

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts:910-913`

**Issue:** `skillAgentHook` changes only when the skills phase did not fail. A staging cleanup leak is recorded as a failed skills phase (lines 1342-1353) after every skill file has moved into place. The comment at lines 918-927 explains this for `forkCount`, which therefore counts conservatively. The new flag does not.

Failure scenario: version 2 of a plugin adds an agent hook to a skill. The update moves the new skill files and then cannot remove its staging directory. The live skill holds the hook, but the record has no `skillAgentHook`. `list` and `info` show no `{requires pi-subagents}` until a later update or reinstall succeeds.

**Fix:** When the skills phase failed, set `skillAgentHook` if the new version has the flag and staged at least one skill, and never delete it there. A marker too many is harmless, as the `forkCount` comment already says.

```ts
if (!failedPhases.has("skills")) {
  // unchanged
} else if (installable.skillAgentHook === true && handles.skills.result.recorded.length > 0) {
  sRecord.skillAgentHook = true;
}
```

## Info

### IN-01: The slot of a cancelled agent check is never given back, although the comment says it is

**Severity:** INFO

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:326-328`, `extensions/pi-claude-marketplace/platform/subagent-bus.ts:613-621`

**Issue:** The comment says that a slot is held "until the request settles". For an agent check, `cancel()` closes the response listener before it sends the cancellation, so the tracked promise never settles. The slot stays taken for the rest of the event, even after the child has ended. Plans 13-07 and 13-09 accept the held slot, and the test "the scheduler still tracks a silent peer after local cancellation" fixes it.

It matters only when one event has more than 12 checks, for example one Edit call with 13 or more replacements. Each check that times out lowers the limit by one, and after 12 the remaining checks report `capacity` and do not run. The event does not hang.

**Fix:** Correct the comment to say that a cancelled agent check keeps its slot until the event ends. No code change is needed.

---

_Reviewed: 2026-12-22T16:27:58Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
