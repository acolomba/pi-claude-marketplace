---
phase: 06-marketplace-management
reviewed: 2026-12-29T12:22:57Z
depth: standard
files_reviewed: 96
files_reviewed_list:
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/interactive-tui-harness.md
  - docs/plugin-enablement.md
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/install-form.ts
  - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts
  - extensions/pi-claude-marketplace/edge/browser/notice-rows.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/operation.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/prune.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/reinstall.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/prune.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
  - extensions/pi-claude-marketplace/orchestrators/types.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
  - features/lib/plugin-picker.ts
  - features/lib/subagent-hook-session.ts
  - features/plugin/enable.feature
  - features/plugin/install-dependencies.feature
  - features/plugin/model-tools.feature
  - features/plugin/tui/bulk.feature
  - features/plugin/tui/fetch.feature
  - features/plugin/tui/install-configuration.feature
  - features/plugin/tui/install-many.feature
  - features/plugin/tui/marketplace-autoupdate.feature
  - features/plugin/tui/marketplace.feature
  - features/plugin/tui/messages.feature
  - features/plugin/tui/operations.feature
  - features/plugin/tui/pointer.feature
  - features/plugin/tui/prune.feature
  - features/plugin/tui/reinstall.feature
  - features/plugin/tui/remove-marketplace.feature
  - features/plugin/tui/retry.feature
  - features/plugin/tui/selection.feature
  - features/plugin/tui/text-editing.feature
  - features/plugin/tui/uninstall.feature
  - features/plugin/tui/update-marketplace.feature
  - features/plugin/tui/update.feature
  - features/step_definitions/plugin/picker-marketplace.steps.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - test/architecture/compat-01-no-expansion.test.ts
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/batch.test.ts
  - test/edge/browser/browser-session.test.ts
  - test/edge/browser/bulk-outcome.test.ts
  - test/edge/browser/change-outcome.test.ts
  - test/edge/browser/info-rows.test.ts
  - test/edge/browser/install-form.test.ts
  - test/edge/browser/market-command.test.ts
  - test/edge/browser/market-outcome.test.ts
  - test/edge/browser/market-removal-text.test.ts
  - test/edge/browser/notice-rows.test.ts
  - test/edge/browser/operation.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/handlers/plugin/prune.test.ts
  - test/edge/handlers/plugin/reinstall.test.ts
  - test/integration/subagent-hook-ownership.test.ts
  - test/orchestrators/marketplace/removal-plan.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/plugin/enable-disable.test.ts
  - test/orchestrators/plugin/install-flow-results.test.ts
  - test/orchestrators/plugin/install-outcome.test.ts
  - test/orchestrators/plugin/prune.test.ts
  - test/orchestrators/plugin/reinstall-flow.test.ts
  - test/orchestrators/plugin/reinstall.messaging.test.ts
  - test/orchestrators/plugin/removal-preview.test.ts
  - test/orchestrators/plugin/uninstall.test.ts
  - test/orchestrators/plugin/update-swap.test.ts
  - test/orchestrators/types.test.ts
  - test/persistence/state-io.test.ts
findings:
  critical: 2
  warning: 1
  info: 0
  total: 3
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-29T12:22:57Z

**Depth:** standard

**Files Reviewed:** 96

**Status:** issues_found

## Summary

I reviewed the changes for plans 06-11 through 06-20 and D-PBT-09 through D-PBT-15 in `3c1d5149b..2b6d1a1a7`. I used the plan summaries and the 06-20 plan and commits for scope. The merge of PR #399 and the 06.1 Configure implementation have separate reviews. The independent AU5 evidence question remains open.

I reproduced two blockers and a retry notice problem using the component and installation fixtures on Node v26.15.1 with isolated Pi homes. The cases below use the production renderer, promotion writer and reconciliation planner. I did not repeat the full suite or the terminal comparison matrix.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Apply can disable a promoted dependency without the browser warning

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:1041-1051,1112-1115`

**Issue:** Both the preview and the final check exclude every installed record. A dependency can become an explicit install while a disabling setting survives. For example, leave an enabled dependency installed after its parent goes, set its Base entry to `enabled: false`, and retry its pending install by name. The promotion writes an empty patch for an enabled record at `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts:574-576`. The merge at `extensions/pi-claude-marketplace/persistence/config-write-back.ts:253-256` preserves the false value. In an isolated probe, `promoteDependencyRecord` left `app@mp` explicit and enabled, saved `enabled: false`, and `planReconcile` returned that plugin in `pluginsToDisable`. Even a disabled dependency promoted into Base with `enabled: true` can have a winning Local false. The stub at `test/edge/handlers/plugin/browse.test.ts:5136-5141` assumes every promotion resolves that conflict.

**Fix:** Predict the effective setting after the actual promotion patch in the chosen layer. Share that calculation between preview and dispatch, and send the direct promotion retry at `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:2855-2862` through the same warning. Cover an enabled dependency with a pending false, a disabled dependency promoted into Base under Local false, and a Local promotion that resolves the conflict. Verify the saved declaration and the next Apply. Update the blanket exemption in `docs/plugin-enablement.md`.

### CR-02: A long list of omissions pushes Reinstall beyond the terminal

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:4820-4825,4862-4872`

**Issue:** The form puts every wrapped omission into the fixed controls. It gives the remaining height to the scrollable version row, which can receive a negative height. With a partially available offer containing one skill and 14 unsupported WebSocket MCP servers, pressing Right, Enter, Down, Down, Enter, End produced 29 rows at both 60×20 and 80×24. The focused Reinstall action was on row 25. The range read `Info 1–-9 of 1` at 60×20 and `Info 1–-5 of 1` at 80×24. The user cannot review the entire list and see the selected action in the available space before committing a reinstall that can delete saved data.

**Fix:** Reserve space for the scope, configuration, Keep data choice, deletion warning and submit action. Put the version and omission details together in the scrollable area. Test both terminal sizes with enough omitted names to require scrolling. Assert that the frame fits, the focused action stays visible, and paging exposes every omission.

## Warnings

### WR-01: The Autoupdate retry notice can name a scope that the retry command skips

**Severity:** WARNING

**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:5022-5026`

**Issue:** The message computes the current retry selection and then passes the historical selection to `retryExtent`. I opened a failed two-scope Local disable with Project already off and User still on. The page said “Retry checks all declarations in both scopes (Local).” Pressing Retry without further changes dispatched only `marketplace noautoupdate --scope user --local`. The narrowing in `extensions/pi-claude-marketplace/edge/browser/retry.ts:400-416` already had that information at render time.

**Fix:** Use the computed selection for the retry notice, keeping the original scope and command on the history lines. Add a component case that opens the message after one scope settles and checks both the displayed scope and the dispatched command.

---

_Reviewed: 2026-12-29T12:22:57Z_

_Reviewer: the agent (gsd-code-reviewer)_

_Depth: standard_
