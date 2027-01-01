---
phase: 08-import-reset-and-command-help
reviewed: 2026-12-31T03:06:18Z
depth: standard
iteration: 3
files_reviewed: 22
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - features/plugin/tui/import.feature
  - features/plugin/tui/reset.feature
  - features/step_definitions/plugin/import.steps.ts
  - features/step_definitions/plugin/reset.steps.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/orchestrators/import/execute.test.ts
  - test/orchestrators/plugin/install-flow-ledger.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/read-pass.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep-removals.test.ts
  - test/orchestrators/reset/sweep.test.ts
findings:
  critical: 1
  warning: 0
  info: 0
  total: 1
  necessity: 0
status: issues_found
---

# Phase 8 Code Review, Iteration 3

**Reviewed:** 2026-12-31T03:06:18Z
**Depth:** standard
**Files Reviewed:** 22
**Status:** issues_found

## Summary

All four original reproductions now pass. One regression remains in Import. If someone has already fixed the failed enable declaration, Messages still offers Retry and credits it with a repair even when it writes nothing.

I reviewed `cd1bcf0a4..4c47984ba` at `25e5897d4`. On Node v26.15.1, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=dot` with the nine changed owner modules exited 0. The adapter run of `features/plugin/tui/import.feature:566` and `features/plugin/tui/reset.feature:148` exited 0 with two scenarios and 40 steps. I also ran the probes below against production operations in isolated homes with local catalogs. I did not run the full phase gate.

## Narrative Findings (AI reviewer)

### Verdict on the second review

| Finding | Verdict | Reproduction result |
| --- | --- | --- |
| CR-07 | Resolved | Adding a disabled plugin to Base after the marketplace commit stopped the rebuild before installation. Enabling a reviewed disabled plugin after its commit left it disabled. Both runs kept earlier outcomes and requested review. |
| CR-08 | Resolved for the original failure | A read-only Project folder prevented saving the enable declaration while the installation record was writable. After I restored permissions, Retry selected Project and saved the enablement without a second reload. CR-11 covers external repair. |
| CR-09 | Resolved | After the first unlink I changed the surviving file's bytes while preserving length and modification time. Reset refused removal and left the edited file in place. |
| CR-10 | Resolved | Reset All removed the reviewed Project and User links to the same file. Both scopes completed without a stale-target error. The owner test also covers an intervening edit. |

## Critical Issues

### CR-11: Import offers Retry after external repair and reports a write that never happened

**Severity:** BLOCKER

**File:** `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1644-1648,2177-2206,2934-2956` and `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:217-233`

**Issue:** A saved enable repair makes `pendingImportScopes` return true before checking the declaration or ordinary Import work. During execution, an already enabled entry contributes no patch, yet `retryEnables` returns true. The caller labels the result repaired solely because it entered with a saved repair. The browser then reports a successful change and names a file it never wrote. This contradicts the resolved-work rule in 08-03-PLAN.md and the external-repair behavior in 08-03-SUMMARY.md.

**Reproduction:** I repeated CR-08 with app@mp disabled in Project Base and enabled in Claude settings. The state enable succeeded and the Base write failed. After restoring permissions, I corrected Base to `enabled: true` myself and left Claude settings unchanged. The pending check still returned Project. The retry skipped both the marketplace and plugin, left the corrected bytes unchanged and emitted `declarations: "repaired"` with a Base correction. The case for an already enabled plugin at `test/orchestrators/import/execute.test.ts:7911-7929` explicitly expects both the false repair and unchanged bytes.

**Fix:** During each read-only eligibility check, determine whether the saved correction is still outstanding. When all corrections are resolved, use the normal scope check to retain any other unfinished work. Recheck under lock at execution and return the entries actually written, separately from already satisfied entries. Report only those writes. Update the owner test and add cases for external repair before opening the message and after Retry appears. With no other work, the browser should retire Retry without dispatching or reporting a repair. Keep the documented whole-scope rerun when current settings still have work.

---

_Reviewed: 2026-12-31T03:06:18Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
