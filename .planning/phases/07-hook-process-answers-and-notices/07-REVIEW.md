---
phase: 07-hook-process-answers-and-notices
reviewed: 2026-12-30T19:27:42Z
depth: standard
files_reviewed: 85
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-timer.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-credentials.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-shell.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-compact.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts
  - extensions/pi-claude-marketplace/platform/prompt-shell.ts
  - extensions/pi-claude-marketplace/shared/notification-dispatch.ts
  - extensions/pi-claude-marketplace/shared/notification-grammar.ts
  - extensions/pi-claude-marketplace/shared/notification-json.ts
  - extensions/pi-claude-marketplace/shared/notification-types.ts
  - features/hook/agent-failures.feature
  - features/hook/agent-install.feature
  - features/hook/agent-limits.feature
  - features/hook/agent-outcomes.feature
  - features/hook/agent-tool.feature
  - features/hook/agent-usage.feature
  - features/hook/answers.feature
  - features/hook/async.feature
  - features/hook/compaction.feature
  - features/hook/failures.feature
  - features/hook/http-answers.feature
  - features/hook/http-settings.feature
  - features/hook/mcp-reached-tools.feature
  - features/hook/mcp-tool-failures.feature
  - features/hook/mcp-tool-hooks.feature
  - features/hook/messages.feature
  - features/hook/model-switch.feature
  - features/hook/options.feature
  - features/hook/process.feature
  - features/hook/prompt-and-stop.feature
  - features/hook/prompt-commands.feature
  - features/hook/prompt-expansion.feature
  - features/hook/prompt-failures.feature
  - features/hook/prompt-hooks.feature
  - features/hook/session-end.feature
  - features/hook/session.feature
  - features/hook/shells.feature
  - features/plugin/options.feature
  - features/skill/fork.feature
  - features/skill/hooks.feature
  - features/step_definitions/hook/http-settings.steps.ts
  - features/step_definitions/hook/session.steps.ts
  - parity/hook-handlers.json
  - parity/hook-output.json
  - parity/hook-running.json
  - test/architecture/catalog-uat/catalog-wire.test.ts
  - test/architecture/hooks-async-rewake.test.ts
  - test/bridges/hooks/async-rewake/async-answer.test.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/exec-timer.test.ts
  - test/bridges/hooks/hook-credentials.test.ts
  - test/bridges/hooks/hook-env.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/hook-shell.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/on-failure.test.ts
  - test/bridges/hooks/payloads/post-compact.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/domain/components/hooks/hook-output.test.ts
  - test/shared/notification-grammar.test.ts
  - test/shared/notification-json.test.ts
  - test/shared/notification-resolve.test.ts
  - test/shared/notification-types.test.ts
findings:
  critical: 6
  warning: 2
  info: 0
  total: 8
  necessity: 1
status: issues_found
---

# Phase 7 Code Review Report

**Reviewed:** 2026-12-30T19:27:42Z
**Depth:** standard
**Files Reviewed:** 85
**Status:** issues_found

## Summary

I reviewed the phase 7 changes against `d238824b4` in `extensions`, `features`, `test` and `parity`. The most serious issue lets a Windows tool call go ahead when PowerShell never ran its guard. Background process handling, answer validation and error reporting also need changes. This review covers the submitted snapshot. The coordinator runs the gates separately. Native Windows checks remain with issue #156.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: An implicit PowerShell guard can succeed without starting its program

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/hook-shell.ts:55-62`
**Issue:** Without Git Bash on Windows, a shell-form PreToolUse command consisting of a quoted executable path evaluates to a string in PowerShell. The appended check handles exit code 2 only. PowerShell prints the path and exits successfully. Pi then treats that plain output as a no-op and allows the tool. The [Claude Code guard contract](https://code.claude.com/docs/en/hooks#powershell-started-no-program) and the installed 2.1.358 binary's `$claudeOnlyStrings` and `$claudeNoVerdict` checks distinguish this from explicit PowerShell output.
**Fix:** Detect string-only statements in the original implicit PowerShell command and return a failed verdict when no program ran. Preserve the explicit PowerShell and onFailure choices. Add a Windows scenario for a quoted path alongside the existing explicit exit case.

### CR-02: PowerShell hooks lose the project and plugin paths

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/hook-shell.ts:56-61`
**Issue:** The launcher passes the shell command through unchanged. In a command such as `& "${CLAUDE_PLUGIN_ROOT}/guard.ps1"`, PowerShell looks for a local variable even though Pi exported an environment variable. This can run the wrong file or skip the intended check. The [PowerShell path contract](https://code.claude.com/docs/en/hooks#reference-scripts-by-path-in-powershell-hooks) covers all three path placeholders.
**Fix:** Rewrite the braced project directory, plugin root and plugin data placeholders to PowerShell environment references such as `${env:CLAUDE_PLUGIN_ROOT}` before launching either PowerShell branch. Keep the values in the environment. Assert the command argument in the pwsh stand-in, including already qualified variables.

### CR-03: The async handoff removes the limit on open output pipes

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts:409-412,451-465`, `extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts:573-595`
**Issue:** The handoff clears the foreground drain and removes its exit listener. The registry cancels the ladder on exit and waits for both streams to end or the process to close. If a descendant inherits a pipe and keeps it open, Pi retains the child record and withholds the completed answer indefinitely. An exit that occurred before the handoff can also escape the registry's exit listener.
**Fix:** Give the registry the same ten-second drain after exit. Check the existing exit and signal state at handoff, cancel the timer on normal completion, and close the remaining pipes after finalizing exactly once. Test a completed answer with one pipe held open, including exit before the first line arrives.

### CR-04: A timed-out asyncRewake hook can still start a turn

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts:563-569,686-697`
**Issue:** The registry discards a timed-out result only when the process moved from foreground execution. A declared asyncRewake hook can handle SIGTERM by returning exit code 2. The handler then sends its late output and wakes the model after the deadline, contrary to the phase 7 timeout rule.
**Fix:** Discard the outcome whenever the ladder fired. Plain async hooks already have an inert ladder. Cover a declared asyncRewake process that traps termination and exits 2 after its deadline, and verify that no message or summary is sent.

### CR-05: One invalid field discards a valid async message

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:226-230`, `extensions/pi-claude-marketplace/bridges/hooks/async-rewake/async-answer.ts:49-64`
**Issue:** The async reader uses the synchronous parser. A reply with a valid systemMessage, the correct event and a numeric additionalContext now loses both fields. The [async execution contract](https://code.claude.com/docs/en/hooks#how-async-hooks-execute) drops fields with invalid values individually. The changed fixture in `test/bridges/hooks/async-rewake/async-answer.test.ts:35-42` pairs the invalid context with an empty message, so it cannot detect this loss.
**Fix:** Keep synchronous decisions strict and validate the two async texts independently, including the event name for nested context. Test each valid field beside an invalid sibling.

### CR-06: Validation errors silence later hook failures

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:131,229,238`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1164-1166,1222-1237`
**Issue:** The parser reports broken JSON, schema errors and event mismatches as runner failures. The dispatcher assigns them a once-per-load start failure key. After one malformed answer, users can miss subsequent output failures and even a real launch failure for the same event and command until reload.
**Fix:** Distinguish output errors from startup failures. Reserve the once-per-load key for failures to start. Test a sequence of invalid output followed by a missing executable and confirm both errors appear.

## Warnings

### WR-01: The failure policy checks JSON a second time

**Severity:** WARNING
**Category:** necessity
**File:** `extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts:93-106`
**Issue:** The fallback for broken JSON duplicates the parser's decision. The only production exit-zero command path passes the parsed answer at `extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts:508-522`. The parser at `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:116-135` already marks every broken braced answer as a failure using the same JSON-lines exception. Start, timeout and nonzero failures return earlier. Two copies can give different answers after a future parser change.
**Fix:** Use the answer's failure flag for the exit-zero command path. Keep the separate MCP check that selects its diagnostic. Update the policy tests to pass the actual failure result.

### WR-02: Default timing assertions depend on the developer's environment

**Severity:** WARNING
**File:** `test/bridges/hooks/timeout.test.ts:80-95`, `test/bridges/hooks/settle.test.ts:1477-1510`
**Issue:** The new runtime reads the session timeout and Stop cap from the environment. Direct coverage inherits the runner environment at `scripts/test-coverage-direct.mjs:521-537`. The Pi home setup leaves these variables intact. Setting the documented timeout to 4000 ms or the Stop cap to one therefore breaks assertions for the defaults of 1.5 seconds and eight continuations.
**Fix:** Clear and restore those variables for tests that depend on defaults, or use an isolated test environment that supplies the defaults. Check that the same tests pass with both overrides inherited.

---

_Reviewed: 2026-12-30T19:27:42Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_

## Resolution on 2026-12-31

The counts above describe the review before corrections. All six blockers and both warnings were addressed in 06fe16d24.

- CR-01 and CR-02. The implicit Windows guard checks for a quoted string that starts no program. Native failure preserves exit 2 and otherwise fails the guard. Both PowerShell paths translate the three braced path variables. The launch tests and Unix stand-in passed. Native scenarios await Windows item 156.
- CR-03 and CR-04. The registry checks for an exit before handoff, bounds inherited pipes to ten seconds and discards the result once the deadline fires. The registry tests and the async scenarios passed.
- CR-05 and CR-06. Each async text survives a malformed sibling. Invalid synchronous output has its own failure kind and cannot consume a start failure key. The repeat and malformed sibling scenarios passed.
- WR-01 and WR-02. The command policy reads the parsed failure once. The isolated test home removes inherited hook overrides. Direct checks passed with inherited values of 1 for the Stop cap and 4,000 ms for SessionEnd.

The regression pass also distinguished active and completed children in ab08d642a. A block after a child ends has no effect on its turn. The lifecycle test keeps the existing debug count and the settle test verifies the separate system message.
