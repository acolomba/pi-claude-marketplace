---
phase: 06-marketplace-management
fixed_at: 2026-12-28T12:16:35Z
review_path: .planning/phases/06-marketplace-management/06-REVIEW.md
iteration: 2
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 6 code review fixes

The second pass addressed all six blockers and four warnings in [the review](06-REVIEW.md). Each implementation commit ran the repository hooks. The behavior changes still need human verification.

## Fixed Issues

### CR-08: Add can show credentials from accepted sources in progress and Messages

**Commit:** ef15727cf

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts`, `extensions/pi-claude-marketplace/edge/browser/shown-command.ts`, `features/plugin/tui/add-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `test/edge/browser/marketplace-source.test.ts`, `test/edge/browser/plugin-browser.test.ts`, `test/edge/browser/shown-command.test.ts`

Add now separates address credentials from query and fragment fields, including SCP-style sources. Progress and Messages use the masked address. Execution and Retry retain the original input.

### CR-09: A failed hosted Add can expose a token suffix in the HTTP error

**Commit:** 2ded6bee4

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `test/edge/browser/market-outcome.test.ts`

Add errors replace the original source and the partially redacted form produced by typed notifications. A captured HTTP 503 test checks the status and both lines of the explanation for a leaked suffix.

### CR-10: Removal deletes declarations added while the uninstall runs

**Commit:** 8cc45d114

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts`, `test/edge/browser/market-outcome.test.ts`, `test/orchestrators/marketplace/remove.test.ts`

Removal checks the approved declaration and plugin keys again after the uninstall, before saving each configuration. A changed target keeps the record and requests a new preview. The result still reports completed uninstalls and reload advice. A narrower deletion and unrelated edits remain valid under D-26.

### CR-11: Initial bulk Update drops the marketplace whose dependency step failed from Retry

**Commit:** 7e4cebc97

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `extensions/pi-claude-marketplace/edge/handlers/marketplace/update.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts`, `test/edge/browser/market-outcome.test.ts`, `test/edge/handlers/marketplace/update.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`, `test/orchestrators/marketplace/update.test.ts`

The bulk update handler records each active marketplace and scope. The browser associates a dependency exception with that record even after a successful catalog report. Retry keeps that target and pending work.

### CR-12: A queued Update retry can refresh a replacement marketplace

**Commit:** c970cf8f3

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `extensions/pi-claude-marketplace/edge/handlers/marketplace/update.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts`, `test/edge/browser/market-outcome.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`, `test/orchestrators/marketplace/update.test.ts`

Each named update checks the selected source under the target lock. The paused dispatch test replaces the second target, and a transaction test verifies that the replacement receives no refresh. Messages explains a refused replacement.

### CR-13: Named autoupdate Retry can enable a different source

**Commit:** 15806d99e

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts`, `extensions/pi-claude-marketplace/edge/browser/market-forms.ts`, `extensions/pi-claude-marketplace/edge/browser/retry.ts`, `extensions/pi-claude-marketplace/edge/handlers/marketplace/autoupdate.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-forms.test.ts`, `test/edge/browser/plugin-browser.test.ts`, `test/edge/browser/retry.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`, `test/orchestrators/marketplace/autoupdate.test.ts`

Named switches retain the selected source. Retry and the write transaction both check its identity. AU6-replaced confirms that a failed Enable leaves a replacement disabled.

### WR-06: Add Retry treats equal relative paths from different directories as one source

**Commit:** 9d608b5de

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `extensions/pi-claude-marketplace/edge/browser/retry.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts`, `features/plugin/tui/add-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-command.test.ts`, `test/edge/browser/retry.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`

The browser applies the typed Add rule to match a relative path to the recorded root or manifest. AD8-folder checks that an equal spelling for another directory still offers Retry. Named Update and autoupdate also compare the recorded root for path sources.

### WR-07: A failed Local write hides a completed Base change for the same marketplace

**Commit:** f7320a758

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `extensions/pi-claude-marketplace/edge/handlers/marketplace/autoupdate.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `test/edge/browser/market-outcome.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`, `test/orchestrators/marketplace/autoupdate.test.ts`

The browser keeps partial writes by layer and name. AU6-partial checks a completed Base change and the Local override that remains after a failed save. The typed notification stays unchanged.

### WR-08: Resizing a form moves the selection on the marketplace page beneath it

**Commit:** c2b2a7cb3

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `features/plugin/tui/marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `test/edge/browser/plugin-browser.test.ts`

The browser records the marked action for each marketplace page before resizing. A form can cover the page in either direction. When Info disappears, Escape selects Browse. MV4-hidden verifies all three transitions.

### WR-09: The comparison guide understates the harness inventory by 160 folders

**Commit:** 68a80fe29

**Status:** fixed

**Files modified:** `docs/interactive-tui-harness.md`

The comparison guide derives folder names from the current cases and journeys, including restored siblings. The example checks the entire union for missing, duplicated, extra, failed or incomplete results.

## Verification

All checks listed here ran in the isolated worktree. Each implementation commit passed the repository hooks, including `npm run check:commit` for build inputs. The hook covers type checking, lint, Fallow, formatting, feature checks, unpaired tests and direct coverage of changed pairs.

- Reproduced each behavioral issue before the corresponding fix with focused unit or terminal tests.
- Regenerated and audited the evidence for AD11, AU6-replaced, AD8-folder, AU6-partial and MV4-hidden. Each injected fault failed its intended assertion. Each clean run passed. The default comparisons and nine additional size comparisons matched.
- Passed 277 pinned scenarios, 39 comparison self-tests, six audit self-tests, the case ledger audit and both `npm run test:tui` smoke tests. The existing pin covered the resize behavior without changes.
- Enumerated 469 cases and 7,514 folders. The guide's example accepted a complete synthetic split and rejected a missing folder, duplicate, failed result and incomplete transition count.

The phase workflow still owns the full comparison matrix, the complete production fault and clean runs and `npm run check` in the combined checkout.

---

_Fixed: 2026-12-28T12:16:35Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 2_
