---
phase: 08-hook-input-and-session-output
reviewed: 2026-12-31T19:49:10Z
depth: standard
files_reviewed: 101
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/agent-metrics.ts
  - extensions/pi-claude-marketplace/bridges/hooks/background-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/bash-changes.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-compaction.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-transcript.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-pricing.ts
  - extensions/pi-claude-marketplace/bridges/hooks/session-output.ts
  - extensions/pi-claude-marketplace/bridges/hooks/stop-tasks.ts
  - features/lib/hook-session-tokens.ts
  - features/step_definitions/hook/bash-changes.steps.ts
  - features/step_definitions/hook/session-display.steps.ts
  - features/step_definitions/hook/session-input.steps.ts
  - features/step_definitions/hook/session-output.steps.ts
  - test/bridges/hooks/agent-metrics.test.ts
  - test/bridges/hooks/background-agent.test.ts
  - test/bridges/hooks/bash-changes.test.ts
  - test/bridges/hooks/hook-compaction.test.ts
  - test/bridges/hooks/hook-session.test.ts
  - test/bridges/hooks/hook-transcript.test.ts
  - test/bridges/hooks/model-pricing.test.ts
  - test/bridges/hooks/session-output.test.ts
  - test/bridges/hooks/stop-tasks.test.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/context-cap.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-output-files.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-model-switch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/stop-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/stop.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/subagent-stop.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/tool-event-facts.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/user-prompt-submit.ts
  - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-result-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-result-search-shell.ts
  - extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/platform/git.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - features/lib/hook-files.ts
  - features/lib/hook-run-tokens.ts
  - features/lib/pi-tui.ts
  - features/lib/scripted-model/rpc-turn.ts
  - features/step_definitions/hook/agent-hooks.steps.ts
  - features/step_definitions/hook/agent-isolation.steps.ts
  - features/step_definitions/hook/agent-outcomes.steps.ts
  - features/step_definitions/hook/async.steps.ts
  - features/step_definitions/hook/http-sessions.steps.ts
  - features/step_definitions/hook/http.steps.ts
  - features/step_definitions/hook/prompt-hooks.steps.ts
  - features/step_definitions/hook/prompt-stops.steps.ts
  - features/step_definitions/hook/runs.steps.ts
  - features/step_definitions/hook/tool-use.steps.ts
  - features/step_definitions/model.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/step_definitions/session.steps.ts
  - test/architecture/hooks-lifecycle.test.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/hooks/context-cap.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-output-files.test.ts
  - test/bridges/hooks/hook-payload.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/model-switch.test.ts
  - test/bridges/hooks/payloads/post-model-switch.test.ts
  - test/bridges/hooks/payloads/session-start.test.ts
  - test/bridges/hooks/payloads/stop-failure.test.ts
  - test/bridges/hooks/payloads/stop.test.ts
  - test/bridges/hooks/payloads/subagent-stop.test.ts
  - test/bridges/hooks/payloads/user-prompt-submit.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/subagent-lifecycle.test.ts
  - test/bridges/hooks/tool-result-agent.test.ts
  - test/bridges/hooks/tool-result-search-shell.test.ts
  - test/bridges/hooks/translation-context.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/index.test.ts
  - test/platform/git.test.ts
  - test/platform/pi-api.test.ts
findings:
  critical: 11
  warning: 1
  info: 0
  total: 12
  necessity: 0
status: issues_found
---

# Phase 8: Code Review Report

**Reviewed:** 2026-12-31T19:49:10Z
**Depth:** standard
**Files Reviewed:** 101
**Status:** issues_found

## Summary

The review covered the 101 submitted source and test files against e06478352. The most consequential risks are disclosure across project boundaries, reactivation of disabled resources and loss of headless user input. This was a static review with local dependency tracing. The phase owner runs the checks. Decisions on terminal sequences beyond the title and non-plugin MCP provenance remain with the maintainer.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A launch identifier can disable external agents

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts:1110-1118`, `extensions/pi-claude-marketplace/bridges/hooks/background-agent.ts:29-52`
**Issue:** A single subagent call with async omitted or true gets an extensionBindings option when any PostToolUse hook exists. Even a Bash-only listener can trigger this. The tool check identifies the companion tool but cannot establish which runner handles the agent. pi-subagents 0.91.0 rejects bindings for external-cli and external-job runners in src/runs/foreground/subagent-executor.js lines 2522–2523 and 7610–7612. A previously successful call now fails.
**Fix:** Add the binding only for matching listeners and a resolved runner known to support it. Preserve the original options when the runner is unknown. Cover external calls with both omitted and explicit async and an unrelated hook.

### CR-02: Reloading skills can re-enable disabled resources

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/session-output.ts:46-55`, `extensions/pi-claude-marketplace/index.ts:744-755`
**Issue:** Returning whole native skill and prompt directories as extension resources bypasses Pi’s resource selection. Pi 1.11 applies per-resource exclusions in dist/core/package-manager.js lines 2175–2245 and suppresses defaults under --no-skills and --no-prompt-templates in dist/core/resource-loader.js lines 447–464. Its extension path handling at lines 346–365 and 651–684 explicitly loads the supplied paths. A hook can thus restore unrelated skills or prompts the operator disabled.
**Fix:** Use Pi’s enabled resource selection when refreshing. If those filters are unavailable, restrict the refresh to resources known to be enabled and document the limitation. Test an excluded resource alongside a new file and cover the two disable flags.

### CR-03: Slow startup can discard the original headless prompt

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/session-output.ts:69-86`, `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:2456-2462`
**Issue:** The ten-second timer releases the original prompt if the injected prompt has yet to emit turn_start. Pi sets its busy state before compaction and before_agent_start in dist/core/agent-session.js lines 1565–1572 and 1620–1629. When either takes longer than ten seconds, the original CLI prompt resumes without streamingBehavior during an active run. Pi rejects that prompt as already processing at lines 1795–1818 and 1856–1868.
**Fix:** Serialize both submissions until the injected run ends or the host confirms that the injected input was handled or failed without starting a run. Exercise a preflight longer than the timer as well as a handled nested input.

### CR-04: Queued or blocked prompts replace the active prompt ID

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:2358-2364`, `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:97`, `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:151-153`
**Issue:** The shared prompt ID changes on input before acceptance. Pi raises input before queueing a follow-up or steering message in dist/core/agent-session.js lines 1795–1829. If a second input arrives during a Bash request, its UUID can appear on the first request’s PostToolUse and Stop, even when a hook consumes the second input.
**Fix:** Keep pending IDs separate from the active one. Promote the appropriate ID when the user message enters the conversation and discard handled submissions. Test queued and blocked submissions during a running tool.

### CR-05: Bash previews can disclose files from another project

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/bash-changes.ts:66-89`, `extensions/pi-claude-marketplace/bridges/hooks/bash-changes.ts:190`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1642-1644`
**Issue:** With CLAUDE_CODE_BASH_EDIT_DIFF=1 and a PostToolUse listener, the snapshot treats ctx.isProjectTrusted() as permission for ctx.cwd. A foreground child can change projects while inheriting parent trust, as noted in event-router.ts lines 2210–2214 and passed through pi-subagents src/runs/foreground/subagent-executor.js line 4115 and src/runs/shared/child-session.js line 447. Files from that other working tree can be read and up to five previews sent to hooks, including HTTP handlers, without that project’s trust under D-CPL8-03.
**Fix:** Bind snapshot eligibility to the trusted project root using runtime.projectFolder(ctx.cwd). Skip a different project unless its trust is independently established. Cover a trusted parent and an untrusted child working directory.

### CR-06: A malformed historical path breaks subsequent snapshots

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/hook-transcript.ts:55-61`, `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:117-140`
**Issue:** Replaying a historical Read or Write calls the path conversion in tool-input.ts lines 45–50 and 117–122. fileURLToPath throws for a malformed value such as file:///bad%ZZ. A failed tool call can remain on the branch, so each later preparation hits the broad fallback and loses the transcript, scratchpad and provider effort.
**Fix:** Isolate conversion failures per tool block. Preserve a safe raw input or omit that block and continue writing the rest of the transcript. Test a malformed historical path followed by a valid prompt.

### CR-07: Effort from a previous turn overrides current settings

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:58-65`, `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:130-136`, `extensions/pi-claude-marketplace/bridges/hooks/translation-context.ts:110-112`
**Issue:** The backward scan uses the most recent assistant effort until a user row intervenes. Pi emits input before appending that row in dist/core/agent-session.js lines 1829 and 1642–1653. Selecting low after a high-effort answer can therefore send high on the next UserPromptSubmit and in CLAUDE_EFFORT via hook-env.ts lines 154–158.
**Fix:** Use reported provider effort for events associated with that response. Use the currently selected level for a new prompt and after a model or level change. Test changing high to low between turns.

### CR-08: Parent and child transcripts resolve paths against the same directory

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:74-80`, `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:113-127`, `extensions/pi-claude-marketplace/bridges/hooks/hook-transcript.ts:60`, `extensions/pi-claude-marketplace/bridges/hooks/hook-transcript.ts:133`
**Issue:** Both branches use the acting context’s cwd. A foreground child in /child can project a parent Read of README under /parent as /child/README. Parent-side observation can make the inverse error for child paths. The recorded cwd is also incorrect.
**Fix:** Carry each branch’s own working directory with its entries. Use the corresponding session manager or persisted session header. Exercise relative paths in two different directories.

### CR-09: Observed fork failures omit error_details

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts:236-243`
**Issue:** The unmarked child failure path has a nonempty error but supplies only the last assistant text. The equivalent failure paths in settle.ts lines 721–726 and subagent-lifecycle.ts lines 793–799 supply error details. payloads/stop-failure.ts lines 58–63 cannot forward a missing field.
**Fix:** Pass the error as error_details alongside last_assistant_message for observed failures. Cover both nonempty and empty errors.

### CR-10: A delayed task lookup can dispatch stale hooks

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts:85-102`
**Issue:** The newly awaited stopTasks lookup can outlive a reload. Collection then dispatches command or HTTP handlers before the next isCurrent check. The generation captured in dispatch.ts lines 561–580 is already the new one, so that guard misses the stale observation.
**Fix:** Check isCurrent immediately after the lookup, as in settle.ts lines 640–645. Delay the lookup across a reload in a regression test and assert that no handler runs.

### CR-11: Shutdown can leave a session transcript on disk

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:107-118`, `extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts:155-168`
**Issue:** An in-flight asynchronous preparation can write after close removes the directory. Model switch and idle notifications launch work without awaiting it in model-switch.ts lines 233–251 and idle-notification.ts lines 163–183. The atomic writer recreates a missing parent in shared/atomic-json.ts lines 56–59, so private conversation data may remain after shutdown despite D-CPL8-01.
**Fix:** Invalidate pending work when closing and await in-flight writes before removing the session directory. Test a paused preparation overlapping close and confirm the directory stays absent.

## Warnings

### WR-01: The child transcript scenario cannot detect swapped conversations

**Severity:** WARNING
**File:** `features/step_definitions/plugin/subagent-hooks.steps.ts:979-990`
**Issue:** The step constructs the expected session-file label from session_id or agent_id. features/lib/hook-session-tokens.ts lines 43–62 validates path layout only. Empty snapshots and swapped conversations can both satisfy the assertions.
**Fix:** Read both JSONL files in the hook recorder before cleanup. Assert independent parent and child fixture messages and session identities from the contents as well as the path layout. Verify that swapping the snapshots fails the scenario.

---

_Reviewed: 2026-12-31T19:49:10Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_

## Remediation

The findings above describe the first staged tree. The subsequent edits cover these cases.

- CR-01 restricts binding requests to matching Agent hooks. The final preflight checks the winning runner after rewrites. Unknown and external runners keep their options.
- CR-02 uses local Pi resource selection without package sources and honors the CLI switches for disabled skills and prompts. Ambiguous settings skip refresh.
- CR-03 checks for a busy session again before releasing input. Authentication and another extension's input filters can run while Pi still reports idle. The ten-second limit remains for an input that never starts a turn.
- CR-04 gives each submission its own identity. The active ID changes when Pi starts the user message. Rewritten prompts without an exact text match use queue order.
- CR-05 restricts Bash snapshots to the trusted launching folder.
- CR-06 through CR-08 isolate malformed path translations, use native effort only for request events and resolve paths against the folder of each conversation.
- CR-09 and CR-10 forward failure details and check the generation again after a status lookup.
- CR-11 drains pending writes at shutdown. A closed session refuses late callbacks.
- WR-01 records JSONL at the time of the child hook and checks both session IDs and the distinct prompt markers.

The phase verification record will report the results of the combined checks.
