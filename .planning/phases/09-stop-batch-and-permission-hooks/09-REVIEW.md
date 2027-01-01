---
phase: 09-stop-batch-and-permission-hooks
reviewed: 2027-01-01T19:18:07Z
depth: standard
files_reviewed: 114
files_reviewed_list:
  - CHANGELOG.md
  - docs/hooks-compatibility.md
  - docs/parity/README.md
  - docs/parity/hook-events.md
  - docs/parity/hook-handlers.md
  - docs/parity/hook-input-other-events.md
  - docs/parity/hook-matchers.md
  - docs/parity/hook-output.md
  - docs/parity/hook-running.md
  - docs/parity/hook-tool-names.md
  - docs/research/claude-prompt-hooks.md
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
  - extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-session.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/interrupt.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/permission-request.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-batch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/post-tool-batch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/tool-batch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/child-hooks.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - features/hook/agent-install.feature
  - features/hook/agent-outcomes.feature
  - features/hook/configuration.feature
  - features/hook/defer.feature
  - features/hook/handler-types.feature
  - features/hook/http-info.feature
  - features/hook/idle-notification.feature
  - features/hook/interrupt.feature
  - features/hook/mcp-entry-tools.feature
  - features/hook/mcp-tool-install.feature
  - features/hook/permission-requests.feature
  - features/hook/post-tool-batch.feature
  - features/hook/post-tool-stop.feature
  - features/hook/prompt-outcomes.feature
  - features/lib/real-subagent-child.ts
  - features/lib/scripted-model/extension.ts
  - features/lib/scripted-model/rpc-turn.ts
  - features/lib/scripted-model/script.ts
  - features/plugin/reinstall-earlier-installation.feature
  - features/plugin/subagent-child.feature
  - features/plugin/tui/install-partial.feature
  - features/step_definitions/hook/post-tool-batch.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - features/step_definitions/session.steps.ts
  - features/support/world.ts
  - parity/hook-events.json
  - parity/hook-handlers.json
  - parity/hook-input-other-events.json
  - parity/hook-matchers.json
  - parity/hook-output.json
  - parity/hook-running.json
  - parity/hook-tool-names.json
  - test/architecture/closed-set-enrollment.test.ts
  - test/architecture/hooks-translators.test.ts
  - test/bridges/hooks/async-rewake/rewake-text.test.ts
  - test/bridges/hooks/child-lane.test.ts
  - test/bridges/hooks/dispatch-agent.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch-prompt.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-adapters.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/hook-session.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/payloads/interrupt.test.ts
  - test/bridges/hooks/payloads/permission-request.test.ts
  - test/bridges/hooks/payloads/post-tool-batch.test.ts
  - test/bridges/hooks/post-tool-batch.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/child-hooks.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/hook-output.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/hooks-composition.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/domain/skill-hooks.test.ts
  - test/fixtures/hooks-permission-denied-only.json
  - test/fixtures/hooks-posttooluse-and-permission-denied.json
  - test/index.test.ts
  - test/orchestrators/fork/hook-guard.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/plugin/shared.test.ts
  - test/orchestrators/plugin/update-preflight.test.ts
  - test/orchestrators/reconcile/convergence.test.ts
  - test/shared/concerns/hooks.test.ts
  - test/shared/notification-dispatch.test.ts
findings:
  critical: 8
  warning: 1
  info: 0
  total: 9
  necessity: 0
status: issues_found
---

# Phase 9 Code Review Report

**Reviewed:** 2027-01-01T19:18:07Z
**Depth:** standard
**Files Reviewed:** 114
**Status:** issues_found

## Summary

The review covers the working tree against `9deb887c0`, including staged and unstaged changes on `features/gaps14` at `ed0c95cfd`. Counts include findings corrected during review. Line numbers refer to the source when each issue was found. I used source inspection and isolated Node probes. The phase owner runs Cucumber and the full checks separately. The separate MCP approval policy remains outside this review.

At the last check, CR-07 still had a cancellation case and WR-01 remained open. The other corrections are described under their findings.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: File-specific permission denials miss native edits

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1531-1543,2084-2088`

**Issue:** Permission matching receives a Claude edit pair with `file_path`. The file predicate reads Pi's `path` and falls back to the working directory. An isolated edit of `document.txt` skipped a matching denial and ran the generic allow hook alone.

**Fix:** Match against the effective native path after accepted rewrites and send the Claude pair to the hook. The corrected probe reached the denial and blocked the edit.

### CR-02: An earlier denial can lose a later request to end the turn

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:2033-2055`

**Issue:** Returning the first blocked edit pair discards `terminate` from later pairs. I reproduced this with an ordinary denial followed by an interrupting denial and with a denial followed by headless defer. Pi sees only one native result.

**Fix:** Preserve the first reason and combine termination from all pairs. Skip redundant dialogs once a refusal is known. Both probes returned `terminate: true` after correction.

### CR-03: Deferred edits still apply another hook's replacement

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:2149-2155`

**Issue:** The native edit path replays raw mutation outcomes even when defer wins the fold. With a sibling hook proposing a rewrite, both original edits changed despite the terminal defer.

**Fix:** Exclude proposals from deferred pairs before building the native edit. The corrected probe preserved both original edits.

### CR-04: One malformed path drops the entire tool batch

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/payloads/post-tool-batch.ts:47-50`

**Issue:** Translating a Read with `file:///bad%` throws from URL conversion. This suppresses the valid Bash sibling in the same batch.

**Fix:** Fall back to the raw input for the affected call only. The corrected probe returned both entries.

### CR-05: PermissionRequest exit 2 incorrectly answers the question

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:107-109,178-203`

**Issue:** The generic exit-2 handling blocked an ask outright. [Claude Code's exit-code table](https://code.claude.com/docs/en/hooks#exit-code-2-behavior-per-event) leaves the question open for PermissionRequest.

**Fix:** Return no decision for that event on exit 2 and retain the ordinary ask fallback. The revised protocol now handles this event separately.

### CR-06: PostToolBatch loses prompt and agent handlers

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts:35`

**Issue:** The handler table excluded both model handlers despite [Claude Code's supported events](https://code.claude.com/docs/en/hooks#prompt-based-hooks). Installed batch guards of these types never ran.

**Fix:** Admit both types through the existing model paths and cover their blocking responses. The revised table admits all five types.

### CR-07: Canceled tool calls can still start permission hooks

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1553-1574`, `extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts:336-354`, `extensions/pi-claude-marketplace/bridges/hooks/post-tool-batch.ts:69-78,106`

**Issue:** Cancel while a command PreToolUse hook is pending and let it return ask. A probe recorded a new PermissionRequest after cancellation. With no permission handlers the probe recorded a new confirmation dialog instead. A second race let late batch and permission answers mask a user interrupt. The latter probes now report a single user interrupt, but the early cancellation still starts work.

**Fix:** Check cancellation before resolving the ask, after building the request and before opening a dialog. Pass the signal through Pi's existing confirmation options. Keep the checks after hook completion.

### CR-08: Mixed and nested calls can resume after a hook stops the turn

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:2507-2514`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1785-1812`

**Issue:** Pi's agent loop honors termination only when every top-level call requests it. A wrapper receives a nested termination privately. The previous count check missed a single wrapper and the runtime also missed ordinary PreToolUse stops in mixed batches.

**Fix:** Record terminal decisions on leaving the handler, track nested decisions and abort at turn end when Pi would continue. The revised code handles both paths.

## Warnings

### WR-01: Child hook documentation understates permission and model activity

**Severity:** WARNING

**File:** `docs/hooks-compatibility.md:86-111`

**Issue:** The child event table omits PermissionRequest and Interrupt. The prompt paragraph says that only three tool events and SubagentStop can request a verdict. The routing and handler tables also admit PermissionRequest and PostToolBatch prompt checks in a child.

**Fix:** Document the child's permission checks and batch verdicts and the main-session-only Interrupt policy.

---

_Reviewed 2027-01-01T19:18:07Z by gsd-code-reviewer at standard depth._


## Follow-up

CR-01 through CR-03 have regressions for native Edit paths, first-denial precedence, later termination, unanswered siblings and ignored deferred rewrites. CR-04 retains raw arguments only for the entry whose path cannot translate. CR-05 leaves exit 2 unanswered. CR-06 admits all five batch handlers. Both model types stopped a real scripted turn. CR-07 checks cancellation before permission dispatch and after a late decision and passes the live signal to the confirmation. CR-08 carries a nested termination through the wrapper and ends mixed turns after siblings finish. WR-01 now lists child permission and batch checks and main-session interrupts.
