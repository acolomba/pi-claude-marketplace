---
phase: 07-pending-and-autoapply
fixed_at: 2026-12-30T05:35:15Z
review_path: .planning/phases/07-pending-and-autoapply/07-REVIEW.md
iteration: 3
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 7: Code Review Fix Report

**Fixed at:** 2026-12-30T04:54:00Z
**Source review:** .planning/phases/07-pending-and-autoapply/07-REVIEW.md
**Iteration:** 1

**Summary:**

- Findings in scope: 6
- Fixed: 6
- Skipped: 0

## Fixed Issues

### CR-01: A quick scope change can apply both scopes

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`, `features/plugin/tui/pending.feature`
**Commit:** 5f9a58cc1
**Status:** fixed: requires human verification
**Applied fix:** A scope change keeps the cursor on the matching action and clears the previous frame. Enter waits for the selected scope to appear. The component tests cover Project, User and an empty User plan without an intervening render.

### CR-02: Applying a marketplace removal leaves a live plugin page that can crash

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`, `extensions/pi-claude-marketplace/edge/browser/open-pages.ts`, `test/edge/browser/open-pages.test.ts`, `features/plugin/tui/pending.feature`
**Commit:** 9a309bdd2
**Status:** fixed: requires human verification
**Applied fix:** Apply checks the open pages against the refreshed catalog. It closes missing records and cancels their pending inspections. A surviving plugin in the other scope follows the existing navigation rules.

### CR-03: Pending attributes an inherited disable to Local and misses a layer change

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts`, `test/orchestrators/reconcile/read-pass.test.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts`, `test/orchestrators/reconcile/pending.test.ts`, `features/plugin/tui/pending.feature`
**Commit:** 4252eca5f
**Status:** fixed: requires human verification
**Applied fix:** Both the Pending preview and the locked review read the Local entry from their own configuration snapshots. Only an explicit enabled value in Local controls the layer shown and authorized.

### CR-04: A second Apply can authorize a newly affected dependent without showing it

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts`, `test/orchestrators/reconcile/read-pass.test.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts`, `test/edge/browser/plugin-browser.test.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `test/edge/handlers/plugin/browse.test.ts`, `features/plugin/tui/pending.feature`
**Commit:** 145b7ce54
**Status:** fixed: requires human verification
**Applied fix:** Pending lists each affected installation and the dependency it needs. Disabled installations carry a label. The browser uses plugin names and leaves private installation identities out of the displayed rows.

### CR-05: A Base write can overwrite an edit already observed by the guard

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts`, `test/orchestrators/reconcile/config-setting.test.ts`, `features/plugin/tui/autoapply.feature`
**Commit:** 5590ae3c0
**Status:** fixed: requires human verification
**Applied fix:** The guard returns the validated Base snapshot to the shared write callback. Newly invalid layers refuse the write. Inherit still leaves an absent setting alone. Controlled state reads test the snapshots supplied to Inherit and Configure.

### WR-01: Autoapply keeps offering a resolved Retry

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`, `extensions/pi-claude-marketplace/edge/browser/browser-session.ts`, `test/edge/browser/browser-session.test.ts`, `features/plugin/tui/autoapply.feature`, `test/edge/handlers/plugin/browse.test.ts`
**Commit:** 07da9c711
**Status:** fixed: requires human verification
**Applied fix:** Opening a failed Autoapply message checks the selected file. Retry checks it again before saving. Once the file matches, the history entry remains and offers only Dismiss message.

## Verification

All checks ran in the isolated review worktree on Node v26.15.1 with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. Each final commit passed its hooks, including `npm run check:commit` and direct coverage of the staged pairs. The initial commit attempts timed out during a cold lint run. A longer timeout in the temporary checkout let it finish and report a missing blank line. The corrected test passed on retry.

In a disposable copy inside that worktree, all seven terminal scenarios failed at their new assertions on the original production code. After the fixes, all seven passed with 119 steps. The broader focused Cucumber runs also passed. I compared the copy with `07da9c711` and found identical production, feature and script trees, package files, Cucumber configuration and TypeScript configuration.

- `npx cucumber-js --profile adapter --parallel 5 features/plugin/{tui/{pending,autoapply},reconcile,apply,pending,autoapply,configuration,configure}.feature` passed 287 scenarios and 4,385 steps.
- `npx cucumber-js --profile builtin --parallel 3 features/plugin/{tui/pending,apply}.feature` passed 6 scenarios and 91 steps.

The phase workflow owns the combined checks and the full suite. The six logic changes still need human verification under the review workflow.

---

_Fixed: 2026-12-30T04:54:00Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_

## Iteration 2 follow-up

### CR-02: Applying a marketplace removal leaves a live plugin page that can crash

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`, `features/plugin/tui/pending.feature`
**Commit:** 8e9879bb5
**Status:** fixed: requires human verification
**Applied fix:** When Apply removes the open installation and another scope still has a copy, the browser reads the options and components of that copy. It restores the selected action by identity, uses Info if the action is absent and keeps a new selection made during the read.

**Verification:** All checks ran in the isolated review worktree with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. On the previous code, the new terminal scenario highlighted Uninstall and omitted Configure options and Components. All three new component cases also failed. After the fix, the scenario opened Configure for User and all 28 steps passed. The component cases covered Enter before repaint, a missing action and cursor movement during inspection. Direct coverage of the browser pair, type checking, lint and the commit hooks passed.

- The adapter profile passed all 58 Pending and marketplace removal scenarios with 1,277 steps and all 17 Browse and Configure scenarios with 373 steps.
- The builtin profile passed the selected Pending scenario with 21 steps.

_Fixed: 2026-12-30T05:19:25Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 2_

## Iteration 3 follow-up

### CR-02: Applying a marketplace removal leaves a live plugin page that can crash

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`
**Commit:** 5c1a77d3a
**Status:** fixed: requires human verification
**Applied fix:** Each keyboard or pointer change of focus updates the action to restore. If the user moves away from Info and returns before the inspection finishes, Info stays selected. Leaving the cursor untouched still restores Configure options when available.

**Verification:** The two new component cases reproduced the jump from Info to Configure on `8e9879bb5` with Up then Down and with two clicks. All five delayed reads passed after the fix. In the isolated review worktree, direct coverage of the browser pair, type checking, uncached lint of the pair and the final commit hooks passed. The first hook run had reused stale lint diagnostics. The existing Pending, Browse and Configure features passed under the adapter profile (53 scenarios, 1,071 steps) and builtin profile (one scenario, 21 steps). These checks used `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`.

_Fixed: 2026-12-30T05:35:15Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 3_
