---
phase: 06-marketplace-management
fixed_at: 2026-12-28T11:19:07Z
review_path: .planning/phases/06-marketplace-management/06-REVIEW.md
iteration: 1
findings_in_scope: 12
fixed: 12
skipped: 0
status: all_fixed
---

# Phase 6 code review fixes

The first pass addressed seven blockers and five warnings. Each implementation commit ran the repository hooks. The review report is separate.

## Fixed Issues

### CR-01: Removing the final record can silently delete data saved with --keep-data

**Commit:** d0a0b2aa3

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts`, `features/plugin/tui/remove-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-case-proof.mjs`, `scripts/tui-compare.mjs`, `scripts/tui-reference.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-removal-text.test.ts`

Full removals that drop the last record warn about the entire data directory, including data saved with `--keep-data`. A layer removal warns only about the affected plugins. RM1-data exercises Cancel followed by confirmation.

### CR-02: Confirmation can delete a declaration added after the preview

**Commit:** 94ae33b36

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts`, `extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts`, `features/plugin/tui/remove-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-removal-text.test.ts`, `test/edge/browser/plugin-browser.test.ts`, `test/edge/browser/retry.test.ts`, `test/edge/handlers/plugin/browse-market.test.ts`, `test/orchestrators/marketplace/removal-plan.test.ts`, `test/orchestrators/marketplace/remove.test.ts`

The planner records source identities and physical declarations for each affected file. The command checks those identities and the deletion set under the lock. D-26 still permits a narrower removal. RM6-config changes a declaration and then an unapplied plugin key while the question is open.

### CR-03: An accepted hosted source can expose credentials in the progress row and Messages

**Commit:** eea53c8cf

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts`, `extensions/pi-claude-marketplace/edge/browser/shown-command.ts`, `features/plugin/tui/add-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `test/edge/browser/plugin-browser.test.ts`, `test/edge/browser/shown-command.test.ts`

Add masks whole address fields before scanning display text. Progress, Messages and AD11 cover quotes and nested question marks. The saved selection keeps the original address for Retry.

### CR-04: Named Update retries can act on a replacement marketplace

**Commit:** e7d68bfbf

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `extensions/pi-claude-marketplace/edge/browser/retry.ts`, `features/plugin/tui/update-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/plugin-browser.test.ts`, `test/edge/browser/retry.test.ts`

Named updates carry the original source key. Retry checks it after every refresh, including a bulk retry narrowed to one target. MU5-replaced changes the source before Retry. The visual route uses the Update control at both widths because narrow terminals insert Info.

### CR-05: A refused bulk Update appears successful and says the records disappeared

**Commit:** 92a8889cb

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `features/plugin/tui/update-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-outcome.test.ts`

Bulk Update now reports gate errors with recovery instructions. It checks the refreshed identity to distinguish removed records from work the command did not start. MU5-refused and unit cases cover generation, overlapping roots and a partial batch.

### CR-06: A successful update row hides a later dependency failure

**Commit:** dbfca1aa3

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `test/edge/browser/market-outcome.test.ts`

Named and tagged updates preserve completed plugin results and the later dependency error, causes and retry target. The existing reload calculation reads all notifications. The typed fault probe and browser tests inject the dependency exception because the terminal setup has no installer injection point.

### CR-07: An empty bulk autoupdate result becomes a retryable failure

**Commit:** c2de2283c

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-outcome.test.ts`

An explicit empty bulk cascade has a successful no-op result. Missing notifications and gate errors remain failures. AU5-empty removes the last Local declaration before submission.

### WR-01: A partial write in the failing scope is omitted from the result

**Commit:** 106771703

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `features/step_definitions/plugin/picker-marketplace.steps.ts`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-outcome.test.ts`

The error names writes completed in the failing scope alongside its cause and any untouched scope. AU6-partial uses a linked Local file so Base commits before the second write fails.

### WR-02: Bulk autoupdate can change more Base settings than the button suggests

**Commit:** fb75f252f

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-autoupdate.ts`, `extensions/pi-claude-marketplace/edge/browser/market-forms.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-reference.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-autoupdate.test.ts`, `test/edge/browser/market-forms.test.ts`

The D-23 count still describes changes to effective settings. All also shows how many additional Base entries will change under Local overrides. AU4-base verifies both configurations, the Local only note and the actual Base file.

### WR-03: A failed refresh can invent a Local override

**Commit:** c0085dd03

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `features/plugin/tui/marketplace-autoupdate.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-outcome.test.ts`, `test/edge/handlers/plugin/browse.test.ts`

Only an explicit opposite Local value from a fresh read can produce an override notice. AU3-refresh verifies that a successful Base change survives a failed refresh.

### WR-04: The removal question attributes undeclared plugins to the other configuration

**Commit:** 771a2a817

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts`, `features/plugin/tui/remove-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/market-removal-text.test.ts`, `test/orchestrators/marketplace/removal-plan.test.ts`, `test/orchestrators/marketplace/remove.test.ts`

The plan carries the other file’s actual plugin declarations and the provenance of retained dependencies. The preview distinguishes undeclared plugins and unrelated dependencies from genuine declarations. RM4-neither checks the prompt.

### WR-05: Retry can mistake a failed Add repair for completed work

**Commit:** 2fbc032a4

**Status:** fixed: requires human verification

**Files modified:** `.planning/phases/06-marketplace-management/06-CASES.md`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `extensions/pi-claude-marketplace/edge/browser/retry.ts`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts`, `features/plugin/tui/add-marketplace.feature`, `features/plugin/tui/remove-marketplace.feature`, `scripts/tui-browser-cases.mjs`, `scripts/tui-browser-evidence.json`, `scripts/tui-compare.mjs`, `scripts/tui-scenarios.mjs`, `test/edge/browser/retry.test.ts`

The browser checks the same remote-download condition as Add. A matching declaration suppresses Retry only after the checkout is present. AD8-repair retries after the host recovers, and unit cases cover restoration by another process.

## Verification

All checks here ran in the isolated review worktree using Node 26.15.1 and `TMPDIR=/var/tmp/pbt`. Each commit ran the project hooks including static checks, unpaired tests and the staged source pairs’ direct coverage. The two typed probes for a throwing dependency installer and a failed second configuration write passed.

- The final adapter run passed 27 focused scenarios and 621 steps. It covered the removal feature and the added or changed scenarios in Add, Update and Autoupdate. An earlier run exposed a missing expected Base declaration in RM10-part. Its retry question now asserts that declaration and the remaining installation.
- The 20 changed scenarios had injected assertion failures and clean reruns. The evidence audit accepted 478 recorded adapter rows and 22 builtin rows, with no stale cases. All six audit tests passed.
- The reference replay passed 276 tests and the comparison self-test passed 39. The ten new visual routes and AD11 matched at 120×40 and 60×20. The selector inventory contains 7,450 primary cells.
- Focused logs are under `/var/tmp/pbt/rf0626`. The summary files are `focused-finalb`, `audit-last`, `testaudit-final`, `pin-last` and `self-final`.

The full comparison matrix, all fault and clean runs and `npm run check` remain with the phase orchestrator.

_Fixed: 2026-12-28T11:19:07Z_
_Fixer: gsd-code-fixer_
_Iteration: 1_
