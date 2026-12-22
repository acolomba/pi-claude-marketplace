---
phase: 12-prompt-hooks
reviewed: 2026-12-22T05:46:55Z
depth: standard
files_reviewed: 60
files_reviewed_list:
  - docs/hooks-compatibility.md
  - docs/research/claude-prompt-hooks.md
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
  - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
  - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
  - extensions/pi-claude-marketplace/bridges/hooks/hook-model.ts
  - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
  - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
  - extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts
  - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/subagent-lifecycle.ts
  - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts
  - extensions/pi-claude-marketplace/platform/pi-api.ts
  - features/hook/handler-types.feature
  - features/hook/prompt-failures.feature
  - features/hook/prompt-hooks.feature
  - features/hook/prompt-offline.feature
  - features/hook/prompt-outcomes.feature
  - features/hook/prompt-stops.feature
  - features/lib/hook-files.ts
  - features/lib/real-subagent-child.ts
  - features/lib/scripted-model/extension.ts
  - features/lib/scripted-model/script.ts
  - features/plugin/subagent-child.feature
  - features/step_definitions/hook/prompt-failures.steps.ts
  - features/step_definitions/hook/prompt-hooks.steps.ts
  - features/step_definitions/hook/prompt-install.steps.ts
  - features/step_definitions/hook/prompt-offline.steps.ts
  - features/step_definitions/hook/prompt-outcomes.steps.ts
  - features/step_definitions/hook/prompt-stops.steps.ts
  - features/step_definitions/plugin/subagent-hooks.steps.ts
  - rule-packs/architecture.json
  - test/architecture/pi-ai-chokepoint.test.ts
  - test/bridges/hooks/dispatch-prompt.test.ts
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/event-adapters.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/exec-result.test.ts
  - test/bridges/hooks/handler-router.test.ts
  - test/bridges/hooks/hook-labels.test.ts
  - test/bridges/hooks/hook-model.test.ts
  - test/bridges/hooks/http-exec.test.ts
  - test/bridges/hooks/observed-subagent.test.ts
  - test/bridges/hooks/prompt-registry.ts
  - test/bridges/hooks/prompt-request.test.ts
  - test/bridges/hooks/settle.test.ts
  - test/bridges/hooks/subagent-lifecycle.test.ts
  - test/bridges/hooks/timeout.test.ts
  - test/domain/components/hooks/handler-types.test.ts
  - test/domain/components/hooks/hook-verdict.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/hooks-resolution.test.ts
  - test/domain/skill-hooks-resolution.test.ts
  - test/orchestrators/plugin/info.test.ts
  - test/platform/pi-api.test.ts
findings:
  critical: 6
  warning: 1
  info: 0
  total: 7
  necessity: 0
status: issues_found
---

# Phase 12: Code Review Report

**Reviewed:** 2026-12-22T05:46:55Z

**Depth:** standard

**Files Reviewed:** 60

**Status:** issues_found

## Summary

Hold shipment. A queued hook can send data after removal, a project hook can run against Pi's current trust decision, and timed-out evaluations can leave more than 12 provider requests outstanding. I also found two verdict errors, a reload failure and a test that misses extra requests.

I reviewed the supplied paths from `c7984bcd` through `b7597798` against D-RG12-01 through D-RG12-05. I used a local registry double and isolated Pi homes on Node v26.15.1. No external model was called. The coordinator's `npm run check` passed at `a2a7e36d`. The comparison outside planning Markdown was empty. I did not repeat the full suite.

## Structural Findings (fallow)

The supplied audit used `261a45c0` through `b7597798`, a broader range than Phase 12. Filtering to the 60 paths leaves 32 complexity estimates (17 introduced, 7 worsened and 8 inherited) and 136 large functions. Fallow reported no dead code or duplicate groups. New prompt code includes `decide` at `extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts:61` and `transcript` at `extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts:61`, with cyclomatic complexity 11 and 10 respectively.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A queued hook can send its first request after uninstall

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:289-308`

**Issue:** The queue checks generation, cancellation and cached trust. Removing a plugin and rebuilding its routes leaves the generation unchanged (`extensions/pi-claude-marketplace/bridges/hooks/event-router.ts:699-710`). Pi permits extension commands while streaming (`node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:1737-1745`). I held 12 calls from a bucket of 13, removed the plugin using `removePluginConfigFromCache`, rebuilt routes and verified the bucket was empty. Releasing the first calls still started the thirteenth request. This sends captured event data and incurs a new charge after removal.

**Fix:** Before starting a waiter, verify that the same plugin or skill registration is still active. Invalidate pending work for the removed or replaced registration without canceling unrelated plugins. Test removal and replacement while all 12 slots are busy, including a still-active control.

### CR-02: A cached trust grant overrides a current refusal from Pi

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts:179-195,228-245`

**Issue:** Both the queue and executor consult only `runtime.isProjectTrusted`. That method compares the working directory with a cached path (`extensions/pi-claude-marketplace/bridges/hooks/runtime.ts:534-540`). Pi's context reads the mutable settings manager (`node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:2969`, `node_modules/@earendil-works/pi-coding-agent/dist/core/settings-manager.js:351-362`). With cached trust true and `ctx.isProjectTrusted()` false, a project hook still made one registry call and denied the tool. Revoking just the live grant during the call still applied the denial. The test at `test/bridges/hooks/dispatch-prompt.test.ts:311-326` updates the cache directly.

**Fix:** Require both a trusted routing scope and current Pi trust before a project hook reads the registry, sends a request or applies a decision. Treat an unavailable context as stale. Test a live refusal with the cached grant unchanged, including queued and in-flight cases. Keep user hooks independent.

### CR-03: Timeout releases capacity while the provider is still running

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:308-317`

**Issue:** The slot belongs to the executor's deadline race. A timeout resolves that race while `streamSimple(...).result()` can remain pending (`extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts:233-254`). The installed stream wrapper forwards the underlying result even when the adapter ignores abort (`node_modules/@earendil-works/pi-ai/dist/api/lazy.js:25-38,45-66`). With 16 one-second hooks and an adapter that held all results, I counted 12 initial requests and 16 outstanding calls after the first deadlines, before any provider result. All 16 later reported usage. D-RG12-01 and `docs/hooks-compatibility.md:927-929` promise a limit of 12 per event.

**Fix:** Track outstanding provider results separately from the wait for a verdict. Release provider capacity on settlement. If all capacity is held by expired calls, finish queued checks with safe no-verdict notices so an uncooperative provider cannot stall dispatch. Add a deferred-provider test covering peak outstanding calls, bounded completion and late accounting.

### CR-04: A stale Pi context can reject the entire hook batch

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts:167,180-195,243-257`

**Issue:** Real reload invalidates the old runner (`node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:3157-3160`). Its context getters then throw (`node_modules/@earendil-works/pi-coding-agent/dist/core/extensions/runner.js:489-499,649-652,677-680`). The old hooks runtime can still have its original generation. In a deferred call whose session-manager getter began throwing before reply, `ownsSession()` threw and the catch block called it again through `stale()`. The executor rejected, which rejects the batch's `Promise.all` at `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:340-353`. The reload test at `test/bridges/hooks/dispatch-prompt.test.ts:953-967` advances one runtime's generation, bypassing the throwing getter.

**Fix:** Make the initial context reads and the subsequent ownership checks safe when Pi invalidates its context. Return a silent no-op and skip late feedback and accounting. Cover both a queued start and a pending reply with Pi-style throwing getters and an unchanged generation.

### CR-05: The parser mistakes a closing fence for an opening fence

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts:32-43`

**Issue:** The multiline regex skips an unsupported opening fence but can treat its closing line as a bare opener. I supplied a JavaScript block, an unfenced `{"ok":false}` line and a separate bare block containing unrelated text. The reader returned the intervening line as a verdict. It can therefore stop a tool on prose. A JavaScript block followed directly by a valid JSON block instead returned `invalid-json`. The first eligible block should determine the result.

**Fix:** Parse a whole JSON value first. Otherwise scan paired fences in order, skipping unsupported blocks as units, and parse only the first bare or JSON block. Test both combinations and preserve the existing rejection of a malformed first eligible answer.

### CR-06: Blank rules install as supported but silently skip every check

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts:166-177`

**Issue:** The schema accepts a string of spaces (`extensions/pi-claude-marketplace/domain/components/hooks/schema.ts:27-38,63`). I verified that the validator accepted a blank PreToolUse rule and the partition reported it as supported with no mismatch or drop. The executor returned a plain no-op with zero model calls and no failure. The user receives no indication that the installed rule never checks the action. D-RG12-04 requires a safe warning when a matched hook cannot supply a verdict.

**Fix:** Keep blank rules offline. After checking event eligibility, trust and cancellation, report an `unavailable-input` failure for a blank rule. Change the blank case at `test/bridges/hooks/dispatch-prompt.test.ts:236-266` to verify no registry access, one diagnostic and one user notice. Cover a real installed declaration.

## Warnings

### WR-01: The provider failure test can miss a second registry call

**Severity:** WARNING

**File:** `test/bridges/hooks/prompt-registry.ts:44-47`

**Issue:** The fake asserts before recording a second request. The executor catches the assertion as a provider error, which is exactly what `test/bridges/hooks/dispatch-prompt.test.ts:208-234` expects. A local double that attempted the registry twice recorded one call and returned the expected provider error. The synchronous throw case replaces the recorder entirely. Neither failure case asserts the actual number of attempts.

**Fix:** Record each attempted call before returning or throwing. Assert exactly one attempt outside the executor after both failure cases. Use the same check in the virtual-route failure case so an unintended second, potentially billable call fails the test.

---

_Reviewed: 2026-12-22T05:46:55Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
