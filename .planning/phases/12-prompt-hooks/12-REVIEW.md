---
phase: 12-prompt-hooks
reviewed: 2026-12-22T06:52:04Z
depth: standard
files_reviewed: 62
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
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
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
  - test/orchestrators/plugin/update-swap.test.ts
  - test/platform/pi-api.test.ts
findings:
  critical: 1
  warning: 0
  info: 0
  total: 1
  necessity: 0
status: issues_found
---

# Phase 12: Code Review Report

**Reviewed:** 2026-12-22T06:52:04Z

**Depth:** standard

**Files Reviewed:** 62

**Status:** issues_found

## Summary

The two previous blockers are resolved. One new regression blocks shipment. Installing the same local plugin in both scopes can silently disable its prompt check.

This third review covers the 62 supplied paths through `8b90b890`, including all ten files changed since `5a86dd65`. All 95 focused tests passed. I used isolated Pi homes and local doubles. The coordinator runs the full check. No external provider was called.

## Structural Findings (fallow)

The supplied audit spans `261a45c0` through `b7597798` and predates these fixes. Filtering it to the 62 paths gives 34 complexity estimates (18 introduced, 7 worsened and 9 inherited) and 154 large functions. Fallow reported no dead code or duplicate groups.

## Narrative Findings (AI reviewer)

CR-01 is resolved for removed registrations. The updater drops obsolete routes before reading replacements. Immediate and queued starts reject stale registrations. CR-05 is resolved for the supported triple-backtick fences. The parser accepts indented JSON and rejects the denial between the JavaScript and bare blocks. The earlier trust, timeout, usage, stale context, blank rule and retry tests still pass.

## Critical Issues

### CR-07: Deduplication combines different owners and skips a live prompt

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:247-250,296-310`

**Issue:** A directory marketplace can provide the same plugin root to both scopes (`features/plugin/info.feature:7-16`). The prompt key merges those copies (`extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts:68-78`). The merged entry keeps the first scope and the last declaration. The new registration check requires that declaration object to belong to the first scope. Each scope parsed its own copy, so the check silently fails. I used `createHooksRouting` to load identical PreToolUse prompts in a trusted project and the user scope at `/plugins/target`. Each scope alone started one executor and blocked. Passing both together to `collectBucketOutcomes` started zero executors and returned one `noop`. D-CF5-10 requires one run.

**Fix:** Keep the winning prompt declaration and its owner together. Use the last matching routing entry for the prompt while preserving the first Map position and accumulated `onceCopies`. Keep registration and trust checks on the winning owner. Test two independently parsed copies at one root, including a queued check where the winner is replaced before admission.

---

_Reviewed: 2026-12-22T06:52:04Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_

## Final disposition

The review findings above describe the tree before the last fix. Independent
verification at `2c70fb3c` confirmed that CR-07 is resolved. The original
reproduction now runs one evaluation and applies its denial. Trust and
replacement controls passed. See [the fix report](12-REVIEW-FIX.md).
