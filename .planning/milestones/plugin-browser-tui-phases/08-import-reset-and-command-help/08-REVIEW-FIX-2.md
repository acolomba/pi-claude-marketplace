---
phase: 08-import-reset-and-command-help
fixed_at: 2026-12-31T03:02:47Z
review_path: .planning/phases/08-import-reset-and-command-help/08-REVIEW-2.md
iteration: 2
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 8: Code Review Fix Report

**Fixed at:** 2026-12-31T03:02:47Z
**Source review:** `.planning/phases/08-import-reset-and-command-help/08-REVIEW-2.md`
**Iteration:** 2

## Summary

Each of the four findings has its own commit and regression tests. None were skipped.

## Fixed Issues

### CR-07: Later Reset reads can install or enable plugins beyond the preview

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts`, `test/orchestrators/plugin/install-flow-ledger.test.ts`, `test/orchestrators/reconcile/apply.test.ts`, `test/orchestrators/reconcile/read-pass.test.ts`
**Commit:** `b12eae4fc`
**Status:** fixed: requires human verification
**Applied fix:** The initial locked read still expects an empty store. Later reads check Base and Local against the same approval while allowing records the rebuild just wrote. Marketplace adds, installs, disabled entries and refreshed toggles stop when those declarations change. Install uses the reviewed enablement. Deterministic callbacks after the marketplace and plugin commits reproduce both races and check that earlier rows survive.

### CR-08: Import retires an unsaved change to an existing declaration

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts`, `features/plugin/tui/import.feature`, `features/step_definitions/plugin/import.steps.ts`, `test/edge/browser/plugin-browser.test.ts`, `test/edge/handlers/plugin/browse.test.ts`, `test/orchestrators/import/execute.test.ts`
**Commit:** `4c47984ba`
**Status:** fixed: requires human verification
**Applied fix:** The browser retains a failed enable write by scope and checks the Claude plan, installed record, marketplace source and winning declaration again under the scope lock. Retry saves only matching entries in their original layer. If the checks fail, Messages names the correction and file. The browser keeps source fingerprints private and redacts displayed identifiers. Tests cover Base and Local, changed plans and layers, disabled records, invalid files, a held lock, preservation of unrelated keys and ordinary typed Import.

### CR-09: Reset removes edited hard-linked data when the edit preserves size and modification time

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts`, `test/orchestrators/reset/sweep-removals.test.ts`
**Commit:** `07d15a2ba`
**Status:** fixed: requires human verification
**Applied fix:** Reset streams the contents of multiply linked regular files through SHA-256 and verifies the opened file identity. When a prior unlink explains a change in inode metadata, the surviving link still has to match the reviewed contents. A test replaces bytes after the first removal, restores the modification time and checks that the new bytes survive.

### CR-10: Reset All invalidates its own approval for links spanning scopes

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts`, `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts`, `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts`, `features/plugin/tui/reset.feature`, `features/step_definitions/plugin/reset.steps.ts`, `test/orchestrators/reset/reset.test.ts`, `test/orchestrators/reset/sweep.test.ts`
**Commit:** `ff60405d5`
**Status:** fixed: requires human verification
**Applied fix:** One approved Reset run tracks completed removals across both scopes. The next scope uses the tracked link count during its full review and its individual checks. Tests cover an unchanged shared file, an intervening edit and a replacement.

## Verification

All checks ran in the isolated review worktree on Node v26.15.1 with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=4`. The hooks used `NODE_OPTIONS=--max-old-space-size=12288` for the large TypeScript project. Each commit passed the normal hooks, including project typecheck, static checks, unpaired tests and 100% direct coverage for the staged source and test pairs.

Focused Cucumber runs used `node_modules/.bin/cucumber-js --parallel 3` with each profile. Reset covered `features/plugin/tui/reset.feature`, `features/plugin/reset*.feature` and `features/workflow/shared-folder-reset.feature`. Import covered `features/plugin/tui/import.feature` and `features/plugin/import.feature`.

| Suite | Adapter scenarios | Adapter steps | Builtin scenarios | Builtin steps |
| --- | ---: | ---: | ---: | ---: |
| Reset | 104 | 1980 | 17 | 305 |
| Import | 61 | 1031 | 5 | 78 |

All 187 scenarios passed. The new scenarios are "Reset All removes reviewed hard links across scopes" and "Import retries a failed enable declaration". Neither has example rows. Focused unit checks include 15 recovery cases and all eight disabled-state architecture checks.

The combined phase gate and manual review remain with the phase owner.

---

_Fixed: 2026-12-31T03:02:47Z_
_Fixer: gsd-code-fixer_
_Iteration: 2_
