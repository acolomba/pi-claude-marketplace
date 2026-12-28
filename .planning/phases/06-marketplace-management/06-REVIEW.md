---
phase: 06-marketplace-management
reviewed: 2026-12-28T12:25:02Z
depth: standard
files_reviewed: 104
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
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/autoupdate.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/remove.ts
  - extensions/pi-claude-marketplace/edge/handlers/marketplace/update.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/bootstrap.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/marketplace-counts.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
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
  - test/edge/browser/marketplace-source.test.ts
  - test/edge/browser/open-pages.test.ts
  - test/edge/browser/operation.test.ts
  - test/edge/browser/plugin-browser.test.ts
  - test/edge/browser/retry.test.ts
  - test/edge/browser/selection.test.ts
  - test/edge/browser/shown-command.test.ts
  - test/edge/browser/text-editor.test.ts
  - test/edge/handlers/marketplace/add.test.ts
  - test/edge/handlers/marketplace/update.test.ts
  - test/edge/handlers/plugin/bootstrap.test.ts
  - test/edge/handlers/plugin/browse-market.test.ts
  - test/edge/handlers/plugin/browse.test.ts
  - test/edge/marketplace-counts.test.ts
  - test/orchestrators/marketplace/add.test.ts
  - test/orchestrators/marketplace/autoupdate.test.ts
  - test/orchestrators/marketplace/removal-plan.test.ts
  - test/orchestrators/marketplace/remove.test.ts
  - test/orchestrators/marketplace/update.test.ts
  - test/orchestrators/plugin/bootstrap.test.ts
findings:
  critical: 7
  warning: 1
  info: 0
  total: 8
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-28T12:25:02Z
**Depth:** standard
**Files Reviewed:** 104
**Status:** issues_found

## Summary

The review covers `4b16783b5..68a80fe29` and both rounds of fixes. I traced the previous findings through the command handlers and browser, scanned the full file set and ran focused probes in an isolated Pi home. The remaining blockers affect credential masking, authorization of replacement sources, removal and commands on valid marketplace names.

The unit modules for market commands, marketplace sources, shown commands, marketplace outcomes, Retry and removal planning passed on Node 26.15.1. The probes used local folders, captured notifications and simulated HTTP failures. I did not run the full test suite or terminal matrix.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-14: Hosted errors expose query credentials in Add and Update messages

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:218-223,499-505,525-529,602-605`, `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts:1564-1580`, `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts:633-635,646-652`
**Issue:** I passed a simulated HTTP 503 through the typed handler's notification capture for `https://example.test/path'o/catalog.json?token=DEMO42#section`. The hosted parser drops the fragment before the request. Add replaces only the full submitted text and its redacted form, both of which still include the fragment. The status and HTTP explanation therefore both showed `token=DEMO42`. Named and bulk Update showed the same token even without the fragment. Their cause formatter uses only the free-text scanner, which stops at the apostrophe. With `?token=demo?private`, both Update paths also showed `?private`. The final pass through `shownText` in `plugin-browser.ts:3488-3489` leaves those values visible.
**Fix:** Mask the actual request address as a complete URL before composing the status frame and the underlying error. Cover both Add and Update, including the fragment-free address. Extend the captured 503 test at `test/edge/browser/market-outcome.test.ts:379-409` and the hosted refresh fixture at `test/orchestrators/marketplace/update.test.ts:6464-6532`. Assert that neither the summary nor any cause contains either secret.

### CR-15: An extra slash in the source exposes a password even when Add is refused

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/marketplace-source.ts:29-33,41-58`, `extensions/pi-claude-marketplace/edge/browser/shown-command.ts:82-84,93-96`, `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:2948,3495`
**Issue:** I submitted `https:///alice:SECRET@example.test/catalog.json`. Add refused the malformed address, but `shownCommands` returned the password verbatim. The progress row uses the same formatter. An empty authority makes `publicAddress` return undefined. The password expression cannot match the extra slash, so the fallback returns the unmasked address. The existing display test at `test/edge/browser/marketplace-source.test.ts:53` covers the stored label only.
**Fix:** For malformed remote addresses with possible user information, fall back to the existing redacted-source label when the parser cannot safely isolate the authority. Keep local paths intact. Test the progress row and saved command for three and four slashes after the scheme.

### CR-16: Retry treats a Git repository and a hosted catalog as the same source

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/market-command.ts:110-115`, `extensions/pi-claude-marketplace/edge/browser/retry.ts:331-339,387-393,455-473`, `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts:112-130`
**Issue:** The accepted Git address `https://example.test/catalog.json.git` loses its Git suffix in `sourceLogical`. Its key then equals the key of the hosted address `https://example.test/catalog.json`. The typed comparison at `extensions/pi-claude-marketplace/domain/source.ts:967-1002` returns `different`. In a probe, Add treated the Git repository as already present and an Enable retry for the Git repository switched on the hosted replacement. The check under the lock uses the same ambiguous key. In the opposite direction, the typed comparison accepts `git@github.com:org/repo.git` and `org/repo` as the same source, whereas Add Retry still offered the operation.
**Fix:** Build a tagged source identity that distinguishes hosted and Git addresses before hashing. Share the existing GitHub repository and ref normalization with the typed comparison for Add. Preserve the recorded root check for path sources. Test both pairs through Retry and the check under the lock.

### CR-17: Named autoupdate changes a replacement declaration when the state record is unchanged

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:194-201`, `extensions/pi-claude-marketplace/edge/browser/market-forms.ts:57-68`, `extensions/pi-claude-marketplace/orchestrators/marketplace/autoupdate.ts:469-495`
**Issue:** A checkout or editor can replace the source in Base before the user applies the change. I kept the Project state record at `first.json`, changed only Base to `second.json` and retried Enable for the original record. The real browser dispatcher and autoupdate handler returned “Enabled autoupdate for tools.” and wrote `autoupdate: true` beside `second.json`. The new check examines the state record. The subsequent layer check establishes only that the name is present in the file that will be written.
**Fix:** Keep an identity for each displayed physical declaration in addition to the state identity. Compare the selected declaration again on Retry and against the loaded target under the scope lock. Refuse a changed source before writing and ask the user to select it again. Test a configuration-only change in both Base and Local.

### CR-18: Removal can delete a new marketplace's data after releasing the scope lock

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts:756-762,833-838,1121-1139,1269-1313`
**Issue:** The confirmation protects the state transaction. Destructive cleanup runs later using only the name. I added a local folder `./first` declaring `tools`, previewed its removal and used the completion-cache callback to run a real Add of `./second` with the same name before cleanup resumed. I created a file in the new marketplace's data directory. Both commands succeeded. State pointed to `./second`, but the first command deleted the new file. The branch where another process already removed the record also returns `recordDeleted: true`, allowing cleanup without any removal by this transaction.
**Fix:** After a successful state save, detach the approved data and checkout directories under the same lock, for example by renaming them into unique private cleanup locations. Delete only those locations after release. Skip destructive cleanup if this transaction found no record. Keep the separate clone collection lock outside this transaction. Add a regression test that pauses at cache invalidation and re-adds the name.

### CR-19: A now-unreadable configuration is treated as an empty layer during removal

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts:550-559,603-614,650-655,824-835`
**Issue:** The final check added for CR-10 returns immediately on any non-valid configuration. I repeated the cascade test at `test/orchestrators/marketplace/remove.test.ts:3435-3479`, writing an incomplete JSON document to Base during the uninstall. The browser reported “Removed marketplace tools and uninstalled app.”, deleted the record and proceeded to data cleanup. It could no longer verify or remove the declaration. A second probe added a new Local declaration during the cascade. Base was already erased when the change in Local caused the command to stop, and the repeated Base preview was blocked.
**Fix:** For a confirmed full removal, validate both affected configurations after the cascade and before the first configuration deletion. Distinguish an absent file from an invalid or unreadable one. Use the existing changed-preview path for an unverified sweep, retain the state record and report completed uninstalls. Continue checking the latest target before each save. Test invalid Base and newly declared Local separately.

### CR-20: Valid marketplace names cannot be managed through the browser

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts:87-101`, `extensions/pi-claude-marketplace/edge/browser/market-command.ts:96-108`, `extensions/pi-claude-marketplace/edge/browser/shown-command.ts:12-27,61-75`
**Issue:** I added local catalogs named `team tools`, `my'tools` and `tools@repo`. Each Add succeeded. The browser rejected each named Enable as “Invalid marketplace name.” while the typed handler accepted each quoted name and performed the change. Update and Remove pass through the same rejection. The browser applies the syntax of a plugin reference to a standalone marketplace argument.
**Fix:** Pass the marketplace name as a single value, or quote it using the existing single-argument helper and verify the parser round trip. Keep the defense against flag injection and controls. Update `test/edge/handlers/plugin/browse-market.test.ts:206-223` to verify that two words reach the handler as one name and that a flag cannot change the scope. Cover the command displayed in Messages as well.

## Warnings

### WR-10: Marketplace results discard staging and MCP configuration warnings

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:814-840`, `extensions/pi-claude-marketplace/edge/browser/market-outcome.ts:125-141,444-462,673-703,716-749`
**Issue:** I captured a marketplace result followed by a real `notifyMcpConfigNotices` event for dropped comments in Project `mcp-adapter.json`. Capture held both presentations. The results for Add, Update and Remove each had an empty cause list and lost the file warning. The same filtering drops the staging diagnostics that `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts:1201-1213` emits. Users lose the explanation of changes to their files and omitted components. The ordinary plugin path preserves this information at `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:431-445`.
**Fix:** Retain captured diagnostic and MCP notice lines in Messages in emission order. Redact them with the same protection as the command's causes and preserve the operation's success and retry flags. Exercise a real cascade with a staging warning and a comments-dropped notice, as in `test/orchestrators/marketplace/update.test.ts:4030-4061`.

---

_Reviewed: 2026-12-28T12:25:02Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
