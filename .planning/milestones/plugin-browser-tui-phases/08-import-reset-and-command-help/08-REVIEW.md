---
phase: 08-import-reset-and-command-help
reviewed: 2026-12-31T00:50:20Z
depth: standard
files_reviewed: 23
files_reviewed_list:
  - extensions/pi-claude-marketplace/bridges/mcp/unstage.ts
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/command-help.ts
  - extensions/pi-claude-marketplace/edge/browser/footer-hints.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/operation.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/completions/provider.ts
  - extensions/pi-claude-marketplace/edge/flag-catalog.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/import.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
  - extensions/pi-claude-marketplace/orchestrators/import/index.ts
  - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
  - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
  - extensions/pi-claude-marketplace/persistence/config-merge.ts
  - extensions/pi-claude-marketplace/persistence/state-io.ts
findings:
  critical: 6
  warning: 3
  info: 0
  total: 9
  necessity: 0
status: issues_found
---

# Phase 8 Code Review Report

**Reviewed:** 2026-12-31T00:50:20Z
**Depth:** standard
**Files Reviewed:** 23
**Status:** issues_found

## Summary

Reviewed the production changes from `2751ddecf` through `c23e9adab` for Import, Reset, Help and their command paths. The most serious finding is a reproducible loss of saved data with Keep data selected. A concurrent installation entered the rebuild after the reviewed sweep had finished.

I ran focused probes on Node v26.15.1 using `scripts/isolated-pi-home.mjs`, the production Reset and Import operations, and the browser component with controlled inputs. I used the recorded wave 8 gate at `c19eab777` for the unchanged build inputs. Only planning files changed between that commit and the reviewed head. I did not rerun the full suite or use a live account.

The Reset component showed all six tabs at 80×24 and a single tab with its position at 60×20. Both views kept the answer row visible below the review without nested borders. At 59×20 it requested a resize. CR-03 concerns input before the replacement frame appears.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: Reset can delete an unreviewed installation and its saved data during rebuild

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:293-307,402-426,440-448`
**Issue:** The sweep releases its scope lock before the built-in MCP resync and the rebuild. The browser's approval ends at the sweep. The rebuild calls Apply without an expected state or configuration. Its new locked read can therefore plan a removal of a record written in the meantime. Reset then adds `dataKept: true` to every plugin row when Keep data was selected, even if Apply removed that data. See `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:2507-2548,2702-2721` and `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:466-496`.
**Reproduction:** With an empty Project Base file containing `{}`, create `data/catalog/app/note`. Review Project with Keep data checked. The review lists zero installed plugins and zero marketplaces. In the first `resyncBuiltin` callback, use `seedState` and `stateFor` from `test/orchestrators/scope-state-seeds.ts` to simulate another writer committing app@catalog before its configuration write. With real `sweepScope` and `createRebuildScopePass`, confirmation returned `stale: false`, `plugin-uninstalled` with `dataKept: true`, and `mp-removed`. The plugin data directory was gone.
**Fix:** Bind the browser rebuild to the expected state after the sweep, including the approved Base and Local declarations and any reconstructed Base. Compare them inside the rebuild's locked read before running any plan. Stop that scope on drift, preserve its completed sweep result and require renewed review of outstanding work. Test concurrent records and changed configuration at the resync boundary. Assert that the new records and saved bytes survive.

### CR-02: Import retains provider credentials in Messages

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:2605-2607,2723-2727,2747-2757,2796-2804` and `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:182-213`
**Issue:** `safeIdentity` checks characters only. Provider tokens fit that alphabet. The observer passes them through as marketplace, plugin or dependency names. Import puts the names into result lines, and `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:3771-3781` saves the lines directly. The message renderer wraps them without redaction.
**Reproduction:** Use a synthetic marketplace name made of `ghp_` and 20 uppercase Z characters in an enabled `app@<name>` entry with no source. Both planned and finished events contained the complete token, even though the existing `redactCredentials` returned `***`. No network or install is needed. The credential scenario at `features/plugin/tui/import.feature:465-506` exercises malformed names and URLs, which do not catch this case.
**Fix:** Apply the shared credential redactor to accepted display names before they reach the observer. Keep original names strictly for internal lookups. Check the events, terminal frames and reopened Messages with a synthetic provider token.

### CR-03: Enter can confirm Reset using a pre-resize selection

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:5103-5143,5172-5176,6779-6790`
**Issue:** Resize restores Cancel only during render. Keyboard input checks the minimum dimensions but accepts Enter against the old buttons while the terminal already has a different size. The mouse path checks for this stale frame.
**Reproduction:** Render a Reset review at 100×32 and select Reset with Right. Set `terminal.rows = 24`, then call `browser.handleInput("\r")` before rendering again. The component invoked `confirmReset` once. Rendering first, as in the current resize test, selects Cancel.
**Fix:** Ignore Reset confirmation against a frame whose terminal dimensions have changed. Drop its actions, request a new frame and restore Cancel. Add a test that sends Enter without an intervening render and verifies zero dispatches.

### CR-04: Import drops failed declaration writes from Retry and reports repairs as no changes

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:1620-1646,2080-2133,2730-2764` and `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:216-274`
**Issue:** Import commits installation records before saving declarations. A failed Base write only adds a diagnostic. With no failed item rows, the browser removes that scope from unfinished work. Retry also checks only records and enablement. It misses the importer's existing repair pass for missing declarations. A later manual repair still reports “No changes to import.” Undeclared installations remain eligible for removal by Apply.
**Reproduction:** Seed an explicit Project app@catalog record matching Claude settings, with invalid Base JSON. Import produced two skips and a settings read diagnostic. After correcting Base to `{}`, `pendingImportScopes` returned `[]`. Running Import again wrote both the marketplace and plugin declarations while the observer again reported only skips and no change. The test at `test/orchestrators/import/execute.test.ts:7755-7789` treats a missing declaration file as resolved.
**Fix:** Carry the configuration write or failure as a separate scoped fact. Preserve failed writes for Retry, check the same missing-declaration rules as the existing repair pass, and report successful repairs without requesting a runtime reload. Test a failed write in one scope, successful work in its sibling and a retry that repairs only the first scope.

### CR-05: A delayed Import retry can run after its message has been superseded

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:3569-3599` and `extensions/pi-claude-marketplace/edge/browser/browser-session.ts:163-182`
**Issue:** The asynchronous eligibility check verifies only the browser's epoch. A newer browser sharing the session can finish another Import and retire the earlier retry without changing that epoch. The earlier callback still calls `runScoped` with the obsolete scope list. This can repeat a completed scope and import settings that changed since the check started.
**Reproduction:** Open a failed Project Import message and hold the second `reviewImport` promise after choosing Retry. Add a successful Project Import through the same session. The first message now has `mayRetry: false`. Resolve the held review with Project. The component still called `importSettings("project")` once.
**Fix:** Capture the session, active view and current message before awaiting the check. Before displaying or dispatching Retry, verify that the same retry is still live with the same remaining scopes and that no other work took over. Cover a newer result, a cleared message and a replacement browser during the read.

### CR-06: Removing one hard link invalidates the next reviewed file

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts:68-83,140-161,238-253`
**Issue:** File identity includes inode change time. Removing one of two hard links changes that time on the surviving link. Reset interprets its own successful removal as an external change and stops halfway through otherwise unchanged data or generated files.
**Reproduction:** Create `data/a` and hard-link it to `data/b`. Call `reviewRemovals(locations, false)` and immediately pass the targets to guarded `clearExtensionRoot`. The probe removed a, returned “Reset targets changed” and left b. There was no concurrent writer.
**Fix:** Account for link-count changes caused by the sweep while preserving checks against external replacements and edits. If that cannot be verified, refuse the affected set during preview before deleting any member. Test both unchanged hard links and a genuine replacement during removal.

## Warnings

### WR-01: Reset omits completed removals and warnings when no cascade row exists

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:291-349,372-407` and `extensions/pi-claude-marketplace/orchestrators/reset/reset.ts:651-657`
**Issue:** The report displays Base and data effects but omits agent, workflow, server and generated-file removals. It reads notices only from presentations and ignores `outcome.notices`. I reset a Project with one marked server and a comment in legacy `mcp.json` and no installed records. The real outcome contained a server effect, a comments-dropped notice and zero rows. `reportApplyPasses` at `extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts:2615-2617` returned early. The only presentation was the empty result, so Messages lost the warning. A later failure can similarly hide earlier removals.
**Fix:** Preserve the safe completed effects and scoped notice kinds from the outcome, deduplicate already presented notices and derive the warning state from both sources. Extend the marked-server scenario at `features/plugin/tui/reset.feature:520-564` to check Messages and add a partial sweep case.

### WR-02: Reset directs users to the wrong file for a missing Local marketplace

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts:135-142,408-414`
**Issue:** A Local entry can pass schema validation yet lack the marketplace declared only in Base. The gap detector identifies the Local layer, but `InvalidResetConfig` discards that information and names Base whenever Local parsed successfully. A Project probe with catalog in Base and app@catalog only in Local returned `refusedFile: "claude-plugins.json"`.
**Fix:** Preserve the layer returned by `findLayerMarketplaceGaps` and identify the corresponding file in the refusal. Test both gap directions with valid JSON and check that the advice names the layer needing the declaration.

### WR-03: Help gives conflicting defaults for marketplace update

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/command-help.ts:89-94,177-181,239-245`
**Issue:** The route correctly says an unnamed update refreshes both scopes, then its scope description unconditionally says to use Project if present, otherwise User. That rule applies only to a named marketplace. The real paths differ at `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts:288-301,330-348`.
**Fix:** Qualify the Project-first rule with “When a name is given” and describe the no-name default beside it. Assert both branches in the command-help test.

---

_Reviewed: 2026-12-31T00:50:20Z_
_Reviewer: gsd-code-reviewer_
_Depth: standard_
