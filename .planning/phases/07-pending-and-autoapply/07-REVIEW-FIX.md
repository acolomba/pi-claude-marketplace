---
phase: 07-pending-and-autoapply
fixed_at: 2026-12-30T04:54:00Z
review_path: .planning/phases/07-pending-and-autoapply/07-REVIEW.md
iteration: 1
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
