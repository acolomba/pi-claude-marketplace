---
phase: 10-shell-environment-and-watch-hooks
reviewed: 2027-01-01T22:01:25Z
depth: standard
files_reviewed: 54
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
  - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/rewake-text.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/ended-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-env.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-payload.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-shell.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/spawn-helpers.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/hook-output.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/partition.ts
  - extensions/pi-claude-marketplace/shared/concerns/hooks.ts
  - features/hook/shells.feature
  - test/architecture/closed-set-enrollment.test.ts
  - test/architecture/hooks-translators.test.ts
  - test/bridges/hooks/async-rewake/registry.test.ts
  - test/bridges/hooks/async-rewake/rewake-text.test.ts
  - test/bridges/hooks/dispatch-exec.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/ended-result.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/hook-env.test.ts
  - test/bridges/hooks/hook-payload.test.ts
  - test/bridges/hooks/hook-shell.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/mcp-tool-exec.test.ts
  - test/bridges/hooks/spawn-helpers.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/bridges/hooks/wire-protocol.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/hook-output.test.ts
  - test/domain/components/hooks/matcher.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/shared/concerns/hooks.test.ts
  - extensions/pi-claude-marketplace/bridges/hooks/file-events.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/file-changed.ts
  - extensions/pi-claude-marketplace/bridges/hooks/payloads/instructions-loaded.ts
  - extensions/pi-claude-marketplace/platform/hook-watcher.ts
  - features/hook/file-events.feature
  - features/step_definitions/hook/file-events.steps.ts
  - test/bridges/hooks/file-events.test.ts
  - test/bridges/hooks/payloads/file-changed.test.ts
  - test/bridges/hooks/payloads/instructions-loaded.test.ts
  - test/platform/hook-watcher.test.ts
findings:
  critical: 10
  warning: 1
  info: 0
  total: 11
  necessity: 0
status: issues_found
---

# Phase 10 Code Review Report

**Reviewed:** 2027-01-01T22:01:25Z
**Depth:** standard
**Files Reviewed:** 54
**Status:** issues_found

## Summary

I inspected the changes in the 54 files supplied by the phase owner against `141a35b3` on Marbles, including the hook dispatcher and lifecycle calls they use. Counts include defects corrected during review. Line references describe the revision in which each issue appeared. I inspected corrections in the working tree. The phase owner runs tests and project checks separately.

The working tree contains corrections for all ten blockers. WR-01 remains open at this snapshot. ConfigChange remains pending. The review keeps the recorded decisions on Setup, native shell tools, instruction timing and MCP approval.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Retired hooks could change another hook’s watch list

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/file-events.ts:91-134`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1701-1707`

**Issue:** When two handlers watch the same file, removing one leaves the target set unchanged. A delayed answer from the removed handler could still emit a notice and replace the remaining handler’s dynamic targets. SessionStart also accepted every answer without rechecking the declaration. The project hooks depended on the trust decision made during hydration.

**Fix:** Recheck project trust and match each answer to a current declaration or active skill start. The working tree now filters both dispatch paths and includes a same-file replacement case.

### CR-02: Invalid dynamic paths erased valid targets

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/file-events.ts:100-105`, `extensions/pi-claude-marketplace/platform/hook-watcher.ts:41-48,171-178`

**Issue:** A reply containing only `/` or `/tmp/name/` replaced the previous dynamic list. The platform watcher then rejected those entries, leaving no dynamic targets.

**Fix:** Apply the platform’s file eligibility check before deciding that a reply has any usable paths. The working tree now shares this predicate and tests both spellings.

### CR-03: Moving an ancestor silently disconnected the watcher

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/platform/hook-watcher.ts:53-76,108-157`

**Issue:** Watching `first/second/target` subscribes to `second`. Moving `first` can leave that handle watching the old directory without any notification for `second`. Edits to a recreated `first/second/target` then go unnoticed.

**Fix:** Recheck the parent’s identity even when no notification arrives. The working tree adds a periodic recheck and a test that moves the ancestor without notifying the watcher.

### CR-04: A JSON block suppressed the file hook’s exit-2 error

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/wire-protocol.ts:181-209`, `extensions/pi-claude-marketplace/bridges/hooks/file-events.ts:39-45`

**Issue:** A FileChanged command that wrote a JSON block with a reason and exited 2 lost its stderr. The generic reader chose the JSON reason. The notice code then discarded it because it lacked the stderr marker. The user never received the error required by `hook.exit.FileChanged`.

**Fix:** Handle this event’s exit 2 before interpreting stdout. The working tree now returns only the stderr notice when present.

### CR-05: InstructionsLoaded could still change the terminal

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/file-events.ts:137-155`, `extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts:220-224`

**Issue:** The instruction dispatcher discarded results only after the common handler had already displayed a permitted terminal sequence. A command could still ring a bell or change the terminal title from a background instruction report.

**Fix:** Skip presentation for InstructionsLoaded before displaying a sequence. The working tree now returns the result directly to preserve internal bookkeeping while suppressing presentation.

### CR-06: Late enrollment could replay the wrong instructions

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:485-489`, `extensions/pi-claude-marketplace/bridges/hooks/file-events.ts:162-182`

**Issue:** The router skipped the first prompt’s snapshot when no instruction handler was registered. A handler added later could receive a synthetic startup event and earlier compactions with the later prompt’s files. This violates D-CPL10-03.

**Fix:** Capture the first structured list even when empty or when no hook currently matches. The working tree now records it independently of enrollment.

### CR-07: The first stale-result fix discarded successful once hooks

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/file-events.ts:133-145`, `extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts:222-224`, `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:571-589`

**Issue:** A successful skill hook spends its once slot before the dispatcher returns its outcomes. Checking only the current bucket dropped the valid notice and watch paths of the spent hook. The initial instruction-output fix also replaced the successful result with a bare noop, letting a once handler run again.

**Fix:** Preserve the success marker and recognize the running skill by its start number. Refresh subscriptions after spending a slot. The working tree now uses the active skill start and preserves the result.

### CR-08: An unrelated subscription change suppresses a valid notice

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/file-events.ts:93-103,119-146`

**Issue:** Two static files can change concurrently. While the first command runs, the second can add a dynamic target. This replaces the whole active set, so the first command’s exit-2 stderr is discarded even though its file and handler stayed active.

**Fix:** Track retirement per file. The working tree now preserves a token while a file stays subscribed and invalidates it on removal or close. A deferred-response test covers a concurrent subscription change.

### CR-09: The child-session test closes a faulty watcher before it can fire

**Severity:** BLOCKER

**File:** `test/bridges/hooks/event-router.test.ts:9443-9458,9543-9552`

**Issue:** The child case skips the wait loop and immediately closes the session. Even if a regression starts a child watcher, shutdown clears its 30 ms timer before the callback. An empty dispatch list therefore passes with a broken child policy.

**Fix:** Assert that a child has no file-event owner after SessionStart. The working tree now asserts ownership in both lanes and retains the main-session dispatch check.

### CR-10: A continuous writer can postpone delivery indefinitely

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/platform/hook-watcher.ts:98-100,115-121,156-158`

**Issue:** Every raw event cancels and restarts the same settlement timer. An ongoing stream of writes less than 30 ms apart also postpones the periodic recheck. A watched log can keep changing for the entire session without ever delivering a change.

**Fix:** Bound the delay from the first notification. The working tree now keeps the first settlement deadline and adds a mocked-clock case that requires callbacks while writes continue.

## Warnings

### WR-01: A stable recorder log does not prove the watch list is ready

**Severity:** WARNING

**File:** `features/step_definitions/hook/file-events.steps.ts:52-68`, `features/hook/file-events.feature:64-70`

**Issue:** Two equal row counts one polling interval apart let the scenario edit the replacement target. The recorder appends before the script exits and before the bridge reads its new watch paths. A slow process can make the scenario edit the new file before the watcher establishes its baseline. A delayed duplicate can also arrive after the last comparison.

**Fix:** Use an observable completion signal for the replacement before writing the next file. Exercise delayed responses in the deterministic watcher fixture and compare the final recorded rows after pending work has finished.

---

_Reviewed: 2027-01-01T22:01:25Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_

## Follow-up on WR-01

The dynamic replacement scenario now waits for a user-visible notice from a second handler matching the old name. The bridge installs the subscriptions before publishing that notice. Both handlers finish before the notice, so a recorder append cannot advance the edit prematurely. The focused adapter run on Node 24.15.0 passed all seven new scenarios and 119 steps at d8e89043, seed 818773. This closes WR-01. The reviewer inspected all ten corrections. The original counts above describe the findings before correction.
