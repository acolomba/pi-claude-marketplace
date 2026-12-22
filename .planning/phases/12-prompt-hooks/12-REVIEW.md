---
phase: 12-prompt-hooks
reviewed: 2026-12-22T06:16:25Z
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
  critical: 2
  warning: 0
  info: 0
  total: 2
  necessity: 0
status: issues_found
---

# Phase 12: Code Review Report

**Reviewed:** 2026-12-22T06:16:25Z

**Depth:** standard

**Files Reviewed:** 60

**Status:** issues_found

## Summary

Two blockers remain. An event arriving during an update can still send data to a removed hook. Indented fences can still turn prose into a denial.

This second review covers the original 60 paths from `c7984bcd` through `be2426ef`, including all 16 files changed since `19dd400c`. All 67 focused tests passed on Node v26.15.1. I used isolated Pi homes and local doubles. The coordinator owns the full check. Neither additional reproduction needed a model request.

## Structural Findings (fallow)

The supplied audit spans `261a45c0` through `b7597798` and predates these fixes. Filtering it to the 60 paths gives 32 complexity estimates (17 introduced, 7 worsened and 8 inherited) and 136 large functions. Fallow reported no dead code or duplicate groups.

## Narrative Findings (AI reviewer)

CR-02, CR-03, CR-04, CR-06 and WR-01 are resolved. The tests cover live project trust, outstanding calls and late usage, invalidated contexts, blank rules and the actual number of registry attempts. The original removal and fence examples now pass. The following variations still fail.

## Critical Issues

### CR-01: An event during an update starts hooks whose owner was already removed

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:292-306,392-401`

**Issue:** The updater removes the plugin from the cache before it awaits the staged path and replacement hooks. It rebuilds the routing table afterward (`extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts:1029-1042`). During that interval the old bucket remains visible. Immediate calls skip registration checks and a waiter accepts `owner === undefined`. Using the real router, I removed a plugin with 13 prompt rules before calling `collectBucketOutcomes`. With zero parsed configs, 12 executors started immediately and the thirteenth started when the first calls settled. The test at `test/bridges/hooks/dispatch.test.ts:6492-6566` removes the plugin after dispatch begins.

**Fix:** Require a live registration for immediate and queued prompt starts. Check the declaration against its current plugin config or skill start. Remove stale entries from routing before the updater awaits new data. Add a test that starts dispatch after eviction and before rebuild, with an unrelated plugin that still runs.

### CR-05: Indented opening fences still expose prose as a verdict

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/domain/components/hooks/hook-verdict.ts:52-61`

**Issue:** The scanner sees only delimiters at column one. In this reply it misses the indented JavaScript opener, pairs its closing line with the next bare opener and returns a parsed denial from the intervening prose.

~~~~text
Example:
  ```js
  foo()
```
{"ok":false}
```
text
```
~~~~

A valid JSON block after a prose line with both delimiters indented two spaces returned `invalid-json`.

**Fix:** Allow up to three leading spaces consistently when recognizing opening and closing fences. Pair unsupported blocks before selecting the first bare or JSON block. Test mixed indentation using the example above and a valid indented denial after prose.

---

_Reviewed: 2026-12-22T06:16:25Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
