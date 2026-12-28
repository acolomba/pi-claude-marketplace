---
phase: 06-marketplace-management
reviewed: 2026-12-28T10:16:13Z
depth: standard
files_reviewed: 95
files_reviewed_list:
  - CHANGELOG.md
  - README.es.md
  - README.md
  - docs/interactive-tui-harness.md
  - extensions/pi-claude-marketplace/edge/browser/batch.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/footer-hints.ts
  - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/market-autoupdate.ts
  - extensions/pi-claude-marketplace/edge/browser/market-command.ts
  - extensions/pi-claude-marketplace/edge/browser/market-forms.ts
  - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
  - extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/operation.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
  - extensions/pi-claude-marketplace/edge/browser/text-editor.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/add.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/remove.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/bootstrap.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/marketplace-counts.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/plugin/bootstrap.ts
  - features/lib/browser-install.ts
  - features/lib/pi-registry-probe/extension.ts
  - features/lib/plugin-picker.ts
  - features/plugin/tui/add-marketplace.feature
  - features/plugin/tui/bootstrap.feature
  - features/plugin/tui/browse.feature
  - features/plugin/tui/bulk.feature
  - features/plugin/tui/catalog-text.feature
  - features/plugin/tui/fetch-many.feature
  - features/plugin/tui/fetch.feature
  - features/plugin/tui/filters.feature
  - features/plugin/tui/install-results.feature
  - features/plugin/tui/marketplace-autoupdate.feature
  - features/plugin/tui/marketplace.feature
  - features/plugin/tui/messages.feature
  - features/plugin/tui/navigation.feature
  - features/plugin/tui/pointer.feature
  - features/plugin/tui/remove-marketplace.feature
  - features/plugin/tui/retry.feature
  - features/plugin/tui/search.feature
  - features/plugin/tui/selection.feature
  - features/plugin/tui/terminal.feature
  - features/plugin/tui/update-marketplace.feature
  - features/step_definitions/plugin/operations.steps.ts
  - features/step_definitions/plugin/picker-input.steps.ts
  - features/step_definitions/plugin/picker-marketplace.steps.ts
  - features/support/world.ts
  - scripts/tui-browser-cases.mjs
  - scripts/tui-browser-evidence.json
  - scripts/tui-case-audit.mjs
  - scripts/tui-case-proof.mjs
  - scripts/tui-compare.mjs
  - scripts/tui-reference.mjs
  - scripts/tui-scenarios.mjs
  - scripts/tui-unshipped.mjs
  - scripts/tui-verify.mjs
  - test/architecture/no-credential-leak.test.ts
  - test/architecture/plugin-picker.test.ts
  - test/edge/browser/batch.test.ts
  - test/edge/browser/browser-list.test.ts
  - test/edge/browser/bulk-outcome.test.ts
  - test/edge/browser/install-outcome.test.ts
  - test/edge/browser/market-autoupdate.test.ts
  - test/edge/browser/market-command.test.ts
  - test/edge/browser/market-forms.test.ts
  - test/edge/browser/market-outcome.test.ts
  - test/edge/browser/market-removal-text.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/operation.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/selection.test.ts
  - test/edge/browser/shown-command.test.ts
  - test/edge/browser/text-editor.test.ts
  - test/edge/handlers/marketplace/add.test.ts
  - test/edge/handlers/plugin/bootstrap.test.ts
  - test/edge/handlers/plugin/browse-market.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/marketplace-counts.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/removal-plan.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/plugin/bootstrap.test.ts
findings:
  critical: 7
  warning: 5
  info: 0
  total: 12
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-28T10:16:13Z
**Depth:** standard
**Files Reviewed:** 95
**Status:** issues_found

## Summary

Review of `4b16783b5..65688736c` covered the browser, command adapters, removal planner, documentation and test evidence. The highest risks are deletion of retained plugin data without warning, changes to the removal target during confirmation and disclosure of Add credentials. I traced the command handlers and used in-memory probes for source masking, retry selection and result rendering. I did not run the full test suite.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Removing the final record can silently delete data saved with --keep-data

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts:55-64,88-90,113-115`
**Issue:** Uninstalling `app@tools` with `--keep-data` leaves its data directory and removes its install record. Removing `tools` next shows “No plugin of this marketplace is installed in this scope.” The question skips the deletion warning because `removed` is empty. On full removal, `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts:1028-1036,1097-1099` deletes the entire marketplace data directory, including the previously retained files. Even with another installed plugin, the warning only describes data for plugins being uninstalled.
**Fix:** Warn about deleting the entire marketplace data directory, including data retained by prior uninstalls, whenever full removal leaves no kept records. Keep the narrower warning for individual plugin cleanup. Test the sequence in `features/plugin/uninstall.feature:321-334` followed by marketplace removal, including Cancel.

### CR-02: Confirmation can delete a declaration added after the preview

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1727-1746` and `extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts:377-385`
**Issue:** The user can confirm a question that explicitly says no configuration declares the marketplace. While it is open, another Pi can add the same source to Base. `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:677-684` writes the declaration without changing the installed keys. Both plans are still full removals with the same plugin set, so the locked check passes. `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts:552-561,599-600,735-752` then deletes the new declaration. Newly configured, unapplied plugin keys can also be swept up. This violates D-26.
**Fix:** Include the affected configuration layers, declared keys and source identity in the preview expectation. Under the lock, compare the actual deletion set with the accepted set before any writes. Reject a wider deletion or replacement and reopen the question. Test adding a declaration and adding a plugin key between preview and confirmation.

### CR-03: An accepted hosted source can expose credentials in the progress row and Messages

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/shown-command.ts:81-83,93-96` and `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:2932-2944,3485`
**Issue:** In a local probe `https://example.test/path'o/catalog.json?token=DEMO42` parsed as a hosted catalog. Both `shownSource` and `shownCommands` returned the plaintext token. The text scanner at `extensions/pi-claude-marketplace/shared/redact-credentials.ts:6-9` stops at the apostrophe and treats a second question mark as a delimiter, so `?token=demo?private` also exposes its suffix. The marketplace page already masks the first example.
**Fix:** Mask the entire known address before the free-text scanner, sharing the address and field masking in `extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts:8-39`. Preserve local path spelling and the fallback for malformed credentials. Test the work row and saved command with both inputs and verify Retry still receives the original source.

### CR-04: Named Update retries can act on a replacement marketplace

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/retry.ts:445-463` and `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1655-1663,3485-3489`
**Issue:** A failed named update retains only name and scope. After removing and adding a different source with the same name in that scope, `updateAgain` returns a command for the replacement. I reproduced this with `retrySelection`. The same gap occurs after a bulk retry narrows to one target and fails again, because the named branch ignores the remaining source key. With autoupdate enabled the retry can change the replacement's plugins.
**Fix:** Save the original `sourceKey` alongside every failed target, including a single named operation. Require it to match the refreshed record on every retry. Test replacement after a named failure and after a bulk retry narrows to one.

### CR-05: A refused bulk Update appears successful and says the records disappeared

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:473-480,568-589`
**Issue:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts:38-51` runs the scope and state generation gates again at dispatch. Their refusals can produce a message without a marketplace row. `refreshOf` treats a missing row as removal, and `setEnd` checks only for an untagged `internal-error`. With identical before and after records and a gate refusal, the result was “Nothing updated. No longer added: tools.” with `isError: false`. An interrupted batch also labels still-present, unstarted records as gone.
**Fix:** Preserve the refusal and its recovery instructions as an error. Check the refreshed identity before marking a target gone. Distinguish unstarted targets from removed records when dispatch stops. Cover both gate refusals and a partially completed batch.

### CR-06: A successful update row hides a later dependency failure

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:391-417,473-499`
**Issue:** `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts:820-825` reports progress in `finally` even when installation of missing dependencies throws. The existing test at `test/orchestrators/marketplace/update.test.ts:7226-7277` exercises the throw. When I supplied the resulting updated row followed by an internal error, the named result said “Updated marketplace tools.” with no error, cause or retry. The up-to-date branch and a tagged retry can discard the same error.
**Fix:** Check for subsequent errors belonging to the target before returning success. Preserve the completed work, plugin results and reload state, append the failure and its causes, and retain the failed target for retry. Test an error after both updated and up-to-date rows.

### CR-07: An empty bulk autoupdate result becomes a retryable failure

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:259-277`
**Issue:** If the last applicable declaration disappears while the form is open, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts:719-726` sends a successful empty cascade. Passing that event to `flipEnd` returned `isError: true` and `mayRetry: true`. The command had nothing to do, a success under D-03.
**Fix:** Handle an explicitly empty bulk cascade as a successful no-op without Retry. Keep errors for gate refusals and missing notifications. Test removal of the last Local declaration before submitting Local only.

## Warnings

### WR-01: A partial write in the failing scope is omitted from the result

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:302-322`
**Issue:** If Base succeeds for one marketplace and Local fails for another, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts:392-408,598-602,672-694` preserves the first change and emits its row alongside the failure. The browser only reports previous success in a separate Project scope. The assertion at `test/edge/browser/market-outcome.test.ts:975-1000` accepts a generic failure even with a completed change in the same scope.
**Fix:** Show the names of completed changes in the failing scope and keep the cause and any untouched scope. Verify this with two declarations and a failing second write.

### WR-02: Bulk autoupdate can change more Base settings than the button suggests

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/market-autoupdate.ts:44-52` and `extensions/pi-claude-marketplace/edge/browser/market-forms.ts:80-103`
**Issue:** With A off and B off in Base but on in Local, the form offers Enable for one marketplace and says it will set that one on. The unnamed command writes both Base entries because `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts:352-383,497-515` plans writes per declaration. This can change the shared project setting for B even though the current user's effective setting for B stays on.
**Fix:** Keep the effective count and disclose additional Base changes when All includes overridden settings. Test the mixed example and make sure Local only never suggests a Base write.

### WR-03: A failed refresh can invent a Local override

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:1308-1313` and `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:341-349`
**Issue:** A failed refresh passes the previous records to the result renderer. With Base off and Local inheriting, a successful Enable in Base produced “Local keeps it off.” in a probe. The renderer infers an override from the stale effective value even though there is no Local value.
**Fix:** Only report an override when a fresh read shows an explicit opposite Local value. Test a successful Base change followed by a failed refresh with Local inheriting.

### WR-04: The removal question attributes undeclared plugins to the other configuration

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts:76-84`
**Issue:** A retained plugin with no dependents is always described as declared in the other layer. `extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts:138-145,249-264` also leaves explicit plugins declared in neither layer and dependencies outside the removed graph. The fixture at `test/orchestrators/marketplace/removal-plan.test.ts:112-143` contains both `neither` and `orphan` without Local declarations. The question gives the wrong reason for retaining them under D-25.
**Fix:** Carry the actual retention reason from the planner. Assert that the rendered preview only attributes a declaration to Local when it exists there.

### WR-05: Retry can mistake a failed Add repair for completed work

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/retry.ts:323-344,361-367`
**Issue:** A remote marketplace can still be declared while its download is missing. `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:668-678,731-738` treats that case as a repair. If the download fails temporarily, the retry check sees the matching declaration and reports “already added” while the cache is still missing.
**Fix:** Distinguish an outstanding repair from a completed Add on the fresh read. Retry a missing download with the original source, and suppress the attempt if another process restored it. Test both states.

---

_Reviewed: 2026-12-28T10:16:13Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
