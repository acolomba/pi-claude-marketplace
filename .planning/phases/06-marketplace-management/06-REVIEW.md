---
phase: 06-marketplace-management
reviewed: 2026-12-28T11:28:16Z
depth: standard
files_reviewed: 96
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
  - extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts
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
  critical: 6
  warning: 4
  info: 0
  total: 10
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-28T11:28:16Z
**Depth:** standard
**Files Reviewed:** 96
**Status:** issues_found

## Summary

I reviewed `4b16783b5..2fbc032a4`, including the fixes for the previous seven blockers and five warnings. The fixes cover the original examples, but further cases expose credentials, delete unconfirmed configuration, omit failed work from Retry or act on a replacement marketplace. I traced the handlers, ran focused in-memory probes and counted the harness journeys. I did not run the full suite.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-08: Add can show credentials from accepted sources in progress and Messages

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/shown-command.ts:82-88,98-101`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:2946,3493`
**Issue:** The command parser accepts `https://example.test:8443/catalog.json?user=a@b&token=DEMO42`. The password matcher takes the port colon and the query's @ as credential delimiters. This removes the question mark before field masking. In a probe, the displayed address was `https://***@b&token=DEMO42`. The accepted SCP-style source `git@example.test:org/repo.git?token=DEMO42` also appeared verbatim because the scanner requires `://`.
**Fix:** Separate the authority from query and fragment fields before matching credentials. Reuse the address handling in `extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts:10-36` for remote sources, including SCP syntax. Retain the malformed-input fallback and local path handling. Test both examples in the progress line and saved Messages, keeping the original input only for execution and Retry.

### CR-09: A failed hosted Add can expose a token suffix in the HTTP error

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:69-74,216-218`, `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:1475-1509,1555-1567`
**Issue:** I passed a hosted HTTP 503 failure for `https://example.test/catalog.json?token=demo?private` through `notifyAddFailure`, presentation capture and `addEnd`. Both the status and explanation retained `?private`. The free-text redactor stops at the second question mark and produces `token=***?private`. The browser then looks for the original source string, which no longer matches. The saved command can be safe while the failure still leaks part of the value.
**Fix:** Mask the whole known address when constructing the failure, before free-text redaction. If masking at the browser boundary, replace both the raw source and its partially redacted representation. Exercise the typed HTTP failure through capture and check every resulting line for the token suffix.

### CR-10: Removal deletes declarations added while the uninstall runs

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts:543-562,600-601,624,751-792`, `extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts:432-455`
**Issue:** Removal compares the preview under the scope lock, then awaits the uninstall cascade. A text editor or checkout can still change the configuration. The final layer read selects every plugin ending in the marketplace name again. In an in-memory removal, the preview listed only Base `app@tools`. Adding `next@tools` in the cascade callback produced a final save with an empty plugins map. The user never confirmed deleting the new entry.
**Fix:** Retain the approved per-layer declaration and plugin keys. Compare them with each latest layer before writing, preserve unrelated edits and stop on changed removal targets. Report any unstage work that already completed and request a fresh preview. Test an edit in the cascade callback between the initial comparison and the save.

### CR-11: Initial bulk Update drops the marketplace whose dependency step failed from Retry

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:533-567,641-666`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts:66-68,115-118,139-148`
**Issue:** When dependency installation throws, `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts:325-366,819-825` can still publish an updated or current catalog row in the final report. Only the retry loop tags thrown errors with a marketplace. On the initial bulk run, the untagged error fails the command but leaves that row complete. With a successful tools row and a dependency exception, the result said “Command failed unexpectedly. Already updated: tools.” and disabled Retry. With a later pending marketplace, Retry selected only that later one.
**Fix:** Capture the identity of the in-flight marketplace where the exception occurs and attach it to the failure before rendering. Keep the successful catalog changes and reload advice while retrying the interrupted source and pending work. Extend `test/edge/browser/market-outcome.test.ts:777-794` to cover one marketplace and a failure partway through several.

### CR-12: A queued Update retry can refresh a replacement marketplace

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/retry.ts:448-466`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts:101-117,132-149`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts:96-108`
**Issue:** Retry validates all source keys once. Each named dispatch then passes only name and scope to the update handler. While the first User target runs, another Pi session can replace the second Project target under the same name. The second dispatch looks up the new record under its own lock in `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts:711-736` and can refresh its catalog and plugins. The browser checks the original identity again only after the operation.
**Fix:** Carry the expected source identity from each browser target to the update handler. Compare it under the target scope lock before refreshing and skip a changed target with an explanation. Pause the first dispatch in a test, replace the second source and assert the replacement receives no update.

### CR-13: Named autoupdate Retry can enable a different source

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-forms.ts:57-63`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts:56-60`, `extensions/pi-claude-marketplace/edge/browser/retry.ts:371-386`
**Issue:** Named Enable and Disable discard the source identity. After a failed Enable for User Base tools, I supplied a fresh record with the same name, scope and layer, a different source key and autoupdate off. `retrySelection` returned the original Enable command. A user retrying after a lock failure can therefore authorize automatic updates for a replacement without selecting it.
**Fix:** Save the source identity with the named command, require it to match on Retry and recheck it under the write lock. Keep bulk selection separate. Test a failed named Enable, replacement of the marketplace, and Retry with the replacement still disabled.

## Warnings

### WR-06: Add Retry treats equal relative paths from different directories as one source

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/retry.ts:323-335`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts:110-113`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:182-202`
**Issue:** A User marketplace added as `./named-marketplace` in directory A can suppress Retry after an Add of that spelling fails in directory B. The browser compares logical path strings. In a probe it returned no retry and said “Marketplace tools is already added in User scope.” The typed Add checks the resolved root or manifest relative to the current working directory in `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:594-605,653-658`. Restoring B's missing source should allow that distinct Add to run.
**Fix:** For path sources, compare the resolved input against the recorded root or manifest using the typed Add matching rule. Test Retry from another directory as in `test/orchestrators/marketplace/add.test.ts:4564-4604`.

### WR-07: A failed Local write hides a completed Base change for the same marketplace

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:312-348`, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts:392-407,598-602`
**Issue:** With Project tools explicitly disabled in both Base and Local, I enabled all and made the Local save fail after Base succeeded. The result reported a Project failure and User work pending. It omitted the change to shared Base because the failure records only names whose writes all completed. Local still overrides the change, so the effective setting also conceals it.
**Fix:** Preserve completed writes by name and layer in the failure result. State that Base changed and the Local override remains. Extend the failing-save case in `features/plugin/tui/marketplace-autoupdate.feature:465-478` with the same name in both layers.

### WR-08: Resizing a form moves the selection on the marketplace page beneath it

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1644-1654,5098-5113`
**Issue:** Resize preserves action identity only on the top page. With a long source in both layers at 60×20, I opened Enable autoupdate, widened the terminal to 100×20 and pressed Escape. The source now fit, so Info disappeared and the saved index selected Remove marketplace. Returning from Info after the same resize selected Update marketplace, which Enter runs immediately.
**Fix:** Before changing width, save the selected action for every marketplace page in the stack. Restore each by identity with a safe fallback when Info disappears. Test resizing in both directions while a form or Info covers the page.

### WR-09: The comparison guide understates the harness inventory by 160 folders

**Severity:** WARNING
**File:** `docs/interactive-tui-harness.md:215`, `scripts/tui-browser-cases.mjs:3651-3684`, `scripts/tui-compare.mjs:3005-3044`
**Issue:** The guide tells reviewers splitting the full run to expect 7,306 folders for 456 cases. Enumerating the current 466 cases yields 7,450 primary journeys plus 16 restored siblings, or 7,466 folders. A manual count against the guide can miss ten cases.
**Fix:** Update the totals or derive the expected inventory from the current journey selector and restored siblings. Compare the union of split runs with that inventory.

---

_Reviewed: 2026-12-28T11:28:16Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
