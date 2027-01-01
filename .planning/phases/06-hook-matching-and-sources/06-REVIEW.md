---
phase: 06-hook-matching-and-sources
reviewed: 2026-12-30T14:48:33Z
depth: standard
files_reviewed: 46
files_reviewed_list:
  - CHANGELOG.md
  - docs/hooks-compatibility.md
  - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
  - extensions/pi-claude-marketplace/bridges/hooks/equivalent-tool.ts
  - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
  - extensions/pi-claude-marketplace/bridges/hooks/if-field/glob.ts
  - extensions/pi-claude-marketplace/bridges/hooks/if-field/index.ts
  - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-view.ts
  - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
  - extensions/pi-claude-marketplace/bridges/hooks/unchecked-calls.ts
  - extensions/pi-claude-marketplace/domain/components/hook-events.ts
  - extensions/pi-claude-marketplace/domain/components/hook-if-targets.ts
  - extensions/pi-claude-marketplace/domain/components/hook-tool-names.ts
  - extensions/pi-claude-marketplace/domain/components/hooks.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/builtin-mcp-tool-names.ts
  - extensions/pi-claude-marketplace/domain/components/hooks/matcher.ts
  - extensions/pi-claude-marketplace/index.ts
  - extensions/pi-claude-marketplace/persistence/config-io.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - features/hook/agent-tool.feature
  - features/hook/configuration.feature
  - features/hook/disable-all-hooks.feature
  - features/hook/equivalent-tools.feature
  - features/hook/handler-types.feature
  - features/hook/matchers.feature
  - features/hook/mcp-tool-names.feature
  - features/hook/session.feature
  - features/hook/sources.feature
  - parity/hook-matchers.json
  - parity/hook-running.json
  - parity/hook-tool-names.json
  - parity/settings-and-variables.json
  - test/bridges/hooks/dispatch.test.ts
  - test/bridges/hooks/equivalent-tool.test.ts
  - test/bridges/hooks/event-router.test.ts
  - test/bridges/hooks/if-field/glob.test.ts
  - test/bridges/hooks/if-field/index.test.ts
  - test/bridges/hooks/runtime.test.ts
  - test/bridges/hooks/unchecked-calls.test.ts
  - test/domain/components/hook-events.test.ts
  - test/domain/components/hooks/matcher.test.ts
  - test/domain/components/hooks/partition.test.ts
  - test/domain/plugin-resolver.test.ts
  - test/index.test.ts
  - test/persistence/config-io.test.ts
  - test/persistence/config-merge.test.ts
findings:
  critical: 2
  warning: 1
  info: 0
  total: 3
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-30T14:48:33Z
**Depth:** standard
**Files Reviewed:** 46
**Status:** issues_found

## Summary

Reviewed the staged implementation against `ec2ecd409` for PHRN-01 through PHRN-04 and PHRN-10. The review excluded planning artifacts and generated parity pages. A Node 26.15.1 probe used the real `compositeHandlerFor` with an in-memory executor and a stubbed companion inventory. It reproduced both dispatch defects without starting any tool. The phase owner is running the project gates separately.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A hook rewrite can change the operation after its guards were selected

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:1579-1594,2495-2501`
**Issue:** A `CronList` hook returned a replacement input for `CronDelete`. The dispatcher allowed the call with the changed operation, and the installed `CronDelete` guard never ran. The renamed event shares Pi’s input. The decoder accepts custom-tool inputs at `bridges/hooks/tool-input.ts:333`, and `bridges/hooks/event-adapters.ts:362-402` checks only for an unseen Agent before mutating that shared object. This also affects calls that acquire a new identity, such as an ordinary read redirected to a staged skill.
**Fix:** Keep the native tool identity through adaptation. Before applying the decoded input, check whether its operation differs from the one the hooks saw. Ignore such a rewrite and show the existing invalid-value notice. Test changes between schedule operations, a plain read becoming a skill read, and a permitted rewrite within one operation.

### CR-02: A regex exclusion is retried against a hidden Pi name

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:199-210`
**Issue:** A verified `subagent_stop` call ran the hook matching `^(?!TaskStop$).*` and gave it `TaskStop` as the tool name. When the pattern rejects the verified name, the fallback tests `subagent_stop` and accepts it. This contradicts the hook-visible name rule in `docs/hooks-compatibility.md:746`. A hook can block an operation that its author expressly excluded.
**Fix:** Return the pattern result directly for operations renamed to their Claude name. Handle staged reads and edit aliases separately so their documented selectors still work. Cover positive and negative patterns before and after a call.

## Warnings

### WR-01: The compiled predicate documentation still describes the former fallback

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/domain/components/hooks.ts:209-217`
**Issue:** The map contract says malformed and non-tool conditions become `MATCH_ALL_IF`. The compiler now suppresses these hooks. The same stale contract appears in `extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts:77-83`. Following it when rebuilding routes would enable hooks that must stay inactive.
**Fix:** Explain that only an absent condition gets the default. Present conditions compile to predicates, including ones that always return false.

---

_Reviewed: 2026-12-30T14:48:33Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
