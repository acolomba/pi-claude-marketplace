---
phase: 06-marketplace-management
reviewed: 2026-12-28T20:57:23Z
depth: standard
files_reviewed: 19
files_reviewed_list:
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/bootstrap.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/bootstrap.ts
  - features/plugin/tui/add-marketplace.feature
  - features/plugin/tui/bootstrap.feature
  - features/step_definitions/plugin/picker-marketplace.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-scenarios.mjs
  - test/edge/browser/shown-command.test.ts
  - test/edge/handlers/plugin/bootstrap.test.ts
  - test/edge/handlers/plugin/browse-market.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/plugin/bootstrap.test.ts
findings:
  critical: 1
  warning: 0
  info: 0
  total: 1
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-28T20:57:23Z
**Depth:** standard
**Files Reviewed:** 19
**Status:** issues_found

## Summary

This pass covers plans 06-09 and 06-10 in `7c2140abf..d2ac9b93e`. The browser checks for the official marketplace under the User lock before adding it. Messages now directs people to the form for Add sources beginning with `--`. One related replay defect remains when Bootstrap skips a record that arrived after the form opened.

The Project check is a snapshot inside the User transaction. A Project writer can still commit after that read. The plan explicitly leaves that race outside the guarantees of the User lock.

On Node v26.15.1, seven focused tests passed for the formatter, lock ordering and typed versus browser Bootstrap. The case audit matched 490 adapter and 23 builtin proofs. I checked the comparison inventory of 478 cases, 7,642 primary folders and 16 restored folders. I inspected the focused scenario logs and used the browser component with a simulated skipped result to examine Messages. I did not rerun the full phase suite or terminal matrix.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-21: Messages offers a command that writes User Base after browser Bootstrap skipped it

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts:141-143`, `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:1239-1242,1300-1312`, `extensions/pi-claude-marketplace/edge/browser/shown-command.ts:71-84`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:3296-3300,3501-3508`
**Issue:** Open Bootstrap with neither scope populated. Add the official marketplace in Project or User Local from a second terminal, confirm the open page, then view its message. The browser passes `onlyIfAbsent` and reports an unchanged result. The message still presents `/claude:plugin bootstrap` as the equivalent typed command. In the same state, typing it adds a User Base declaration. With a Project-only record it also downloads another copy. This violates the equivalent-command requirement in `03-CONTEXT.md` D-13 (PBO-04). The browser's own Retry keeps the guard.

**Evidence:** I fed the skipped row and unchanged fact through `bootstrapEnd` and rendered the message with `PluginBrowser` for both refreshed inventories. Both showed “Marketplace claude-plugins-official is already added.” followed by `Scope: [user]` and the slash command. The typed controls in `test/orchestrators/plugin/bootstrap.test.ts:538-578,580-616` confirmed the Base writes and the Project case's clone. The stale confirmations in `features/plugin/tui/bootstrap.feature:364-427` check the notice and refreshed list, then close before opening Messages.

**Fix:** Carry the unchanged Bootstrap result from `bootstrapEnd` into the message formatter. For this result, explain that Bootstrap skipped the existing marketplace and typing Bootstrap targets User Base. Omit the slash command for this result. Keep the typed handler and stored Retry selection unchanged. Extend both stale confirmation scenarios to check the Messages list and detail, and keep the existing typed controls.

---

_Reviewed: 2026-12-28T20:57:23Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
