---
phase: 13-model-message-and-worktree-hooks
reviewed: 2027-01-02T04:13:49Z
depth: standard
files_reviewed: 80
files_reviewed_list:
  - docs/hooks-compatibility.md
  - docs/parity/README.md
  - docs/parity/hook-events.md
  - docs/parity/hook-input-other-events.md
  - docs/parity/hook-matchers.md
  - docs/parity/hook-output.md
  - docs/parity/hook-running.md
  - docs/parity/skills.md
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch-decision.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/pre-model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/worktree-create.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
  - extensions/pi-claude-marketplace/edge/run-settings.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/agent-models/agent-start.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - features/hook/configuration.feature
  - features/hook/file-events.feature
  - features/hook/interrupt.feature
  - features/hook/model-switch.feature
  - features/hook/permission-requests.feature
  - features/hook/post-tool-batch.feature
  - features/hook/worktree-create.feature
  - features/lib/upstream/subagents.ts
  - features/plugin/tui/install-partial.feature
  - features/skill/hooks.feature
  - features/step_definitions/hook/file-events.steps.ts
  - features/step_definitions/hook/runs.steps.ts
  - features/step_definitions/hook/worktree-create.steps.ts
  - features/step_definitions/model.steps.ts
  - parity/hook-events.json
  - parity/hook-input-other-events.json
  - parity/hook-matchers.json
  - parity/hook-output.json
  - parity/hook-running.json
  - parity/skills.json
  - test/architecture/closed-set-enrollment.test.ts
  - test/architecture/hooks-translators.test.ts
  - test/bridges/hooks/async-rewake/rewake-text.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/ended-result.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/hook-payload.test.ts
  - test/bridges/hooks/if-field/index.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/model-switch-decision.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/hooks/payloads/pre-model-switch.test.ts
  - test/bridges/hooks/payloads/worktree-create.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/bridges/hooks/worktree-create.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/hook-output.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/edge/run-settings.test.ts
  - test/index.test.ts
  - test/orchestrators/agent-models/agent-start.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/shared/concerns/hooks.test.ts
findings:
  critical: 3
  warning: 0
  info: 0
  total: 3
  necessity: 0
status: issues_found
---

# Phase 13 integration review

**Reviewed:** 2027-01-02T04:13:49Z
**Depth:** standard
**Files Reviewed:** 80
**Status:** issues_found

## Summary

I reviewed the Phase 13 diff against `origin/main` on `features/gaps17` after the merge of `ac13e4816`, including the ongoing skill changes. I traced the event registrations, model reversal, direct worktree placement and one-time hook handling, and checked the scenarios for all eight skill events against the approved decisions. I found three direct-launch defects. The review covered the submitted diff and relevant callers. I did not run Cucumber or the build gates. The choice about consumption of successful synchronous siblings on a failed launch was pending during this review.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A command that requests background execution can veto a valid directory

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:596-611`, `extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts:127-140`
**Issue:** A command can print `{"async":true}` on its first line under D-CPL7-06. The executor moves it to the background and returns a no-op at `extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts:434-446,258-261`. The new predicate checks only the declaration. It treats this no-op as a synchronous answer without a path. That blocks even a valid synchronous sibling, and the skill's one-time registration remains armed after a successful background start.
**Fix:** Carry the actual transition to background execution in the executor result. Exclude the background result from path validation and spend its one-time registration on successful start. Test both an observer alone and an observer paired with a synchronous creator.

### CR-02: Replacing a managed worktree silently discards its explicit base revision

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/worktree-create.ts:44-60,111-126,154`
**Issue:** A valid direct call can specify `worktree: true` and `options.baseRef: "refs/heads/release"`. The hook receives a generated name and common session fields, so it has no way to honor that revision. The bridge clears `worktree`, bypassing the companion's revision selection at pi-subagents 0.91.0 `src/runs/foreground/subagent-executor.js:3927`. Its `docs/tool-reference.md:52,69` promises that this option controls the starting commit. The child can consequently act on a different revision.
**Fix:** Leave explicit base-ref requests with the companion when the hook cannot honor them, or refuse with a clear explanation. Add a regression test that verifies the original revision and isolation request survive unchanged.

### CR-03: The source agent can acquire a machine pin while the hook runs

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:2711-2725`
**Issue:** Source placement is checked before awaiting the hook. The late check reads only the chosen directory. With a user-scope plugin agent and a directory outside the project, a new project machine pin at the source can go undetected. When the bridge supplies a working directory, pi-subagents checks the source again at `src/runs/foreground/subagent-executor.js:6780-6797`. It can interpret the selected folder as a remote path. Clearing `worktree` also removes the companion's native refusal for a pinned machine. This breaks D-CPL13-05.
**Fix:** Recheck the source and destination against the original installed file after obtaining the hook answers, before changing arguments or consuming the registration. Test an initially local source whose second lookup reports a pin while the destination still resolves the original file. Require a refusal with unchanged arguments.

---

_Reviewed: 2027-01-02T04:13:49Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_

## Follow-up on a236bf97

The reviewer found CR-01 through CR-03 addressed on the second pass. The executor records an actual move to the background. Explicit revision requests keep native isolation. Both source and destination must still resolve to the same local agent after the hook runs. The worktree and router pairs passed direct coverage. The maintainer review of the retry and revision choices is separate.

## Final review

The maintainer approved independent retirement and native handling of explicit base revisions. The review of 8713ed68 found no runtime blocker. The worktree scenario now compares the recorded calls by generated request name. The first request must include both creators and the second only the one whose directory was invalid. This also catches a missing initial registration.
