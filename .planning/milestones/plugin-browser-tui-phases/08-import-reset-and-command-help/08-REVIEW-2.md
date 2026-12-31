---
phase: 08-import-reset-and-command-help
reviewed: 2026-12-31T02:03:11Z
depth: standard
iteration: 2
files_reviewed: 22
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/browser/command-help.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - features/plugin/tui/help.feature
  - features/plugin/tui/import.feature
  - features/plugin/tui/reset.feature
  - features/step_definitions/mcp-configuration.steps.ts
  - test/edge/browser/command-help.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/orchestrators/import/execute.test.ts
  - test/orchestrators/reconcile/apply.test.ts
  - test/orchestrators/reconcile/read-pass.test.ts
  - test/orchestrators/reset/reset.test.ts
  - test/orchestrators/reset/sweep-removals.test.ts
  - test/orchestrators/reset/sweep.test.ts
findings:
  critical: 4
  warning: 0
  info: 0
  total: 4
  necessity: 0
status: issues_found
---

# Phase 8 Code Review, Iteration 2

**Reviewed:** 2026-12-31T02:03:11Z
**Depth:** standard
**Files Reviewed:** 22
**Status:** issues_found

## Summary

Six of the nine original findings are resolved. Three fixes leave four reproducible blockers. Reset can still activate a plugin outside the reviewed selection or remove edited data. Import can drop an unfinished configuration update from Retry.

I reviewed `f3daff1bd..f05f02339` at `2e7aa9302`. The later commits left the reviewed files unchanged. The probes used isolated Pi homes and local catalogs on Node v26.15.1. No live account or network marketplace was needed.

I ran the nine changed owner modules with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=dot`. Eight passed. The combined command exited 1 when the sandbox blocked an existing mkfifo test. The permitted rerun of `test/orchestrators/reset/sweep.test.ts` with the spec reporter exited 0 and passed all 85 tests. The focused adapter run of `features/plugin/tui/help.feature:129`, `features/plugin/tui/import.feature:465:566` and `features/plugin/tui/reset.feature:323:535` exited 0 with five scenarios and 125 steps after allowing the loopback test server. I did not run the full phase gate.

## Narrative Findings (AI reviewer)

### Verdict on the first review

| Finding | Verdict | Evidence |
| --- | --- | --- |
| CR-01 | Partial | The locked read stops changed records and Base or Local files at resync. Later reads can expand the rebuild. See CR-07. |
| CR-02 | Resolved | The observer redacts accepted identities after lookup. Synthetic provider tokens are masked in the event and reopened message. |
| CR-03 | Resolved | The confirmation checks the rendered dimensions. Enter before the replacement frame dispatches nothing and restores Cancel. |
| CR-04 | Partial | Missing keys are repaired and reported without reload. An existing disabled declaration still loses its failed enable write. See CR-08. |
| CR-05 | Resolved | A pending check now verifies message membership, the session's message list, view and work before dispatch. The tests cover supersession, dismissal and replacement. |
| CR-06 | Partial | The ordinary same-scope links now clear. Edited bytes can be lost and cross-scope links still cause a partial sweep. See CR-09 and CR-10. |
| WR-01 | Resolved | The result includes completed sweep effects and scoped warnings from both sources, including the legacy MCP case without cascade rows. |
| WR-02 | Resolved | Both directions of a missing marketplace use the gap's layer. The Local preview points to claude-plugins.local.json. |
| WR-03 | Resolved | Help distinguishes a named Project-first update from an unnamed update of both scopes. |

## Critical Issues

### CR-07: Later Reset reads can install or enable plugins beyond the preview

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:810-850,978-1005,1424-1436,2521-2534`
**Issue:** The first locked read checks the expected post-sweep store and declarations. The disabled-install pass then reads the current merged config independently. After a successful install, the toggle refresh passes only the ordinary Apply review. Both steps can act on new declarations, and the browser sees a completed rebuild. This violates D-08-02.
**Reproduction:** I used real `createResetScopes`, `sweepScope` and `createRebuildScopePass` in an isolated Project with a local catalog and watched atomic state.json replacements. With only marketplace mp in Base at review, I added disabled app@mp after the marketplace commit. Reset installed app disabled although its preview listed no plugins. In a separate run I approved app@mp disabled and changed the declaration to enabled after the plugin commit. The outcomes were `mp-added`, `plugin-disabled`, `plugin-enabled`. The saved record was enabled and the scope reported `rebuildFinished: true`.
**Fix:** Check the approved Base and Local snapshots again when deriving disabled installs and refreshing toggles. Keep the initial empty-state check specific to the first read, since this run has since committed state. Bind the install's enablement decision to the approved declaration too. On drift, stop further work in that scope, preserve completed rows and request review. Test both transitions with deterministic callbacks at those commits.

### CR-08: Import retires an unsaved change to an existing declaration

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1653-1676,2237-2268,2300-2312,2387-2413` and `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:3607-3611`
**Issue:** After a failed post-pass, Retry simulates every explicit installed plugin as skipped. Repairs only include absent keys. A failed enable write to an existing disabled key is therefore classified as resolved. The next Apply can undo the successful enable.
**Reproduction:** I installed app@mp disabled with `enabled: false` in Project Base. Claude settings enabled it. I made only the Project .pi directory read-only, leaving the extension's state directory writable, and ran Import. The observer showed `enabled`, `declarations: failed` and `settings-write-error`. After restoring permissions, `pendingImportScopes` returned an empty list. Import again skipped app, leaving the record enabled and Base disabled.
**Fix:** Distinguish failed updates of existing declarations from missing keys. Preserve the failed scope's intent privately, recheck the settings and winning layer, and retry only a still-applicable failed write under the existing lock. If a changed value needs manual resolution, identify that layer and the outstanding correction instead of reporting nothing left. Preserve unrelated existing declarations and ordinary typed Import behavior. Test a failed re-enable with the old declaration still present.

### CR-09: Reset removes edited hard-linked data when the edit preserves size and modification time

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts:95-100,167-178`
**Issue:** The link-count map substitutes the pre-sweep identity for any remaining sibling with matching metadata. It ignores every subsequent change to inode change time, including updates after Reset's unlink. The existing edit test changes the file length and misses this case.
**Reproduction:** I linked data/a and data/b containing ABC, set a whole-second modification time, reviewed them and called guarded `clearExtensionRoot`. At the first recorded removal effect, after a was gone, I wrote XYZ to b and restored its modification time. The sweep returned success and deleted b, the only copy of the new data.
**Fix:** Verify content for multiply linked regular files when accepting a change in inode change time, or refuse groups whose identity cannot be checked safely during preview. Test a same-size write with preserved modification time after the first unlink and assert that the surviving bytes remain.

### CR-10: Reset All invalidates its own approval for links spanning scopes

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:508-520` and `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:417-425`
**Issue:** Each scope starts with an independent guard after comparing its whole review. A Project unlink changes the matching User inode before the User guard exists. The User scope then fails with an unrelated unreadable state.json diagnostic.
**Reproduction:** I hard-linked the only file under Project data to User data, then reviewed and confirmed All with Keep data off. Both scope previews counted one target. With no other writer, Project completed, User stopped with `swept: false` and an invalid-block outcome, and the User file remained. Neither scope had state.json.
**Fix:** Account for verified, completed sibling removals across the whole approved run before comparing the next scope. Alternatively, detect unsupported cross-scope groups at preview and refuse the affected set before either scope deletes a member. Test All with one shared inode and with a true intervening edit.

---

_Reviewed: 2026-12-31T02:03:11Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
