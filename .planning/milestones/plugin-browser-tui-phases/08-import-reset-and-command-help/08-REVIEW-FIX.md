---
phase: 08-import-reset-and-command-help
fixed_at: 2026-12-31T01:57:10Z
review_path: .planning/phases/08-import-reset-and-command-help/08-REVIEW.md
iteration: 1
findings_in_scope: 9
fixed: 9
skipped: 0
status: all_fixed
---

# Phase 8: Code Review Fix Report

**Fixed at:** 2026-12-31T01:57:10Z
**Source review:** `.planning/phases/08-import-reset-and-command-help/08-REVIEW.md`
**Iteration:** 1

## Summary

All nine findings have a separate fix commit and regression coverage. None were skipped.

## Fixed Issues

### CR-01: Reset can delete an unreviewed installation and its saved data during rebuild

**Files modified:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts`, `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts`, `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts`, `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts`, `test/edge/handlers/plugin/browse.test.ts`, `test/orchestrators/reconcile/apply.test.ts`, `test/orchestrators/reconcile/read-pass.test.ts`, `test/orchestrators/reset/reset.test.ts`
**Commit:** `960dd3cba`
**Status:** fixed: requires human verification
**Applied fix:** The locked rebuild read now checks for an empty installation store and the approved Base and Local declarations, including the Base that Reset reconstructs. On drift the scope keeps its sweep result and asks for another review before any plan runs. Regression tests change records or declarations during the built-in MCP resync and check that saved data and concurrent writes survive.

### CR-02: Import retains provider credentials in Messages

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/import/execute.ts`, `features/plugin/tui/import.feature`, `test/orchestrators/import/execute.test.ts`
**Commit:** `c9dd7f6b3`
**Status:** fixed: requires human verification
**Applied fix:** The Import observer now redacts provider tokens in otherwise valid names with the shared credential redactor. Lookups retain the original keys. Tests cover events and the terminal, including a reopened message, with a synthetic provider token.

### CR-03: Enter can confirm Reset using a pre-resize selection

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`
**Commit:** `d78c6884c`
**Status:** fixed: requires human verification
**Applied fix:** Entering Reset after a resize discards the stale action and requests a fresh frame with Cancel selected. A test sends Enter before the next render and checks for zero dispatches.

### CR-04: Import drops failed declaration writes from Retry and reports repairs as no changes

**Files modified:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `extensions/pi-claude-marketplace/orchestrators/import/execute.ts`, `features/plugin/tui/import.feature`, `test/edge/handlers/plugin/browse.test.ts`, `test/orchestrators/import/execute.test.ts`
**Commit:** `fe5fd19ca`
**Status:** fixed: requires human verification
**Applied fix:** Import now reports declaration failures and repairs per scope. Retry checks for missing declarations with the same patch rules used during Import. A two-scope scenario verifies that a retry repairs only the failed scope and a declaration-only repair does not request a reload.

### CR-05: A delayed Import retry can run after its message has been superseded

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts`, `test/edge/browser/plugin-browser.test.ts`
**Commit:** `2f7c12a14`
**Status:** fixed: requires human verification
**Applied fix:** Import checks session ownership, message identity, active work and remaining scopes after the asynchronous eligibility read. Tests cover a newer result, dismissal, another browser taking over and completion of one scope before Retry.

### CR-06: Removing one hard link invalidates the next reviewed file

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts`, `test/orchestrators/reset/sweep-removals.test.ts`
**Commit:** `66f9468de`
**Status:** fixed: requires human verification
**Applied fix:** The sweep records the next expected link count after a successful unlink. It accepts the resulting inode change time only for matching file metadata and the expected remaining count. Tests cover hard links spanning generated files and data, a replacement and a concurrent edit.

### WR-01: Reset omits completed removals and warnings when no cascade row exists

**Files modified:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts`, `features/plugin/tui/reset.feature`, `features/step_definitions/mcp-configuration.steps.ts`, `test/edge/handlers/plugin/browse.test.ts`
**Commit:** `52bbe0a1a`
**Status:** fixed: requires human verification
**Applied fix:** Messages now lists completed agent, workflow, generated file and MCP server removals by scope. Reset combines outcome and presentation warnings using the shared MCP notice rules and shows each scope and kind once. Tests include a partial sweep and a commented legacy MCP file with no installation record.

### WR-02: Reset directs users to the wrong file for a missing Local marketplace

**Files modified:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts`, `features/plugin/tui/reset.feature`, `test/orchestrators/reset/sweep.test.ts`
**Commit:** `715f9a891`
**Status:** fixed: requires human verification
**Applied fix:** The Reset refusal uses the layer reported by the marketplace gap check. Tests cover valid JSON in both directions and a terminal preview that points to Local.

### WR-03: Help gives conflicting defaults for marketplace update

**Files modified:** `extensions/pi-claude-marketplace/edge/browser/command-help.ts`, `features/plugin/tui/help.feature`, `test/edge/browser/command-help.test.ts`
**Commit:** `f05f02339`
**Status:** fixed
**Applied fix:** The marketplace update reference now describes both no-scope defaults together. An unnamed update refreshes both scopes. A named update uses Project when present and falls back to User. A direct test and a terminal rewrap scenario cover both branches.

## Verification

All checks ran in the isolated review worktree on Node v26.15.1 with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=4`. All nine commits passed the normal hooks, including `npm run check:commit`, type checking, feature checks and 100% direct coverage for the staged source and test pairs.

The focused Cucumber runs passed 214 adapter and 22 builtin scenarios. Each command below used `node_modules/.bin/cucumber-js` and exited 0. The commit identifies the change under test. These runs cover the fixes incrementally.

| Commit | Profile | Feature paths under `features/` | Scenarios | Steps |
| --- | --- | --- | ---: | ---: |
| `2f7c12a14` | `--profile adapter` | `plugin/tui/import.feature` | 15 | 414 |
| `52bbe0a1a` | `--profile builtin` | `plugin/tui/reset.feature` | 4 | 90 |
| `715f9a891` | `--profile adapter` | `plugin/tui/reset.feature` | 40 | 989 |
| `715f9a891` | `--profile builtin` | `plugin/tui/import.feature plugin/reset*.feature plugin/import.feature` | 18 | 293 |
| `715f9a891` | `--profile adapter` | `plugin/reset*.feature plugin/import.feature workflow/shared-folder-reset.feature plugin/tui/browse.feature` | 114 | 1,702 |
| `f05f02339` | `--profile adapter` | `plugin/tui/help.feature` | 45 | 929 |

The parent workflow owns the combined phase gate and the remaining behavioral suite, including general reconciliation, pending changes, autoapply and configuration. No live credentials or external accounts were used. Manual verification remains open for the logic changes.

---

_Fixed: 2026-12-31T01:57:10Z_
_Fixer: gsd-code-fixer_
_Iteration: 1_
