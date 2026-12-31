---
phase: 07-pending-and-autoapply
reviewed: 2026-12-30T04:04:44Z
depth: standard
files_reviewed: 21
files_reviewed_list:
  - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
  - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
  - extensions/pi-claude-marketplace/edge/browser/operation.ts
  - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
  - extensions/pi-claude-marketplace/edge/browser/retry.ts
  - extensions/pi-claude-marketplace/edge/browser/tab-strip.ts
  - extensions/pi-claude-marketplace/edge/completions/provider.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/apply.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/autoapply.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
  - extensions/pi-claude-marketplace/edge/handlers/plugin/pending.ts
  - extensions/pi-claude-marketplace/edge/register.ts
  - extensions/pi-claude-marketplace/edge/router.ts
  - extensions/pi-claude-marketplace/edge/scope-roots-gate.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
  - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
  - extensions/pi-claude-marketplace/persistence/config-write-back.ts
findings:
  critical: 5
  warning: 1
  info: 0
  total: 6
  necessity: 0
status: issues_found
---

# Phase 7 Code Review Report

**Reviewed:** 2026-12-30T04:04:44Z
**Depth:** standard
**Files Reviewed:** 21
**Status:** issues_found

## Summary

Reviewed the production diff from `10e92255e` to `e85c4fc82` against PBS-01 through PBS-04, PBN-03 and the session safety requirements. Five issues block release. The most urgent lets a quick scope change apply work in both scopes. Another can leave a live action on a removed plugin.

I used the recorded wave 6 checks at `6996c5fe6` for unchanged build inputs. I ran focused in-memory probes on Node v26.15.1 with the component helpers from `test/edge/browser/plugin-browser.test.ts:42-225` and the production merge and review functions. CR-04 and CR-05 come from tracing the source and existing scenarios. I did not rerun the full suite.

At 80×24 all six tabs appear above a single list. At 60×20 the strip shows the current tab and its position with navigation arrows. Below that floor the browser requests a resize. Pending uses no nested borders or checkboxes. Its repeated scope suffix distinguishes identical names across scopes.

## Narrative Findings (AI reviewer)

## Critical Issues

### CR-01: A quick scope change can apply both scopes

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1827-1834,3259-3280,4959-4968`
**Issue:** `chooseScope` updates the filter and cursor but leaves the previous frame's `items` in place. The Apply callback closes over that frame's map of reviews. The next Enter can therefore execute the unscoped command even after the user selected Project. Both reviews pass preflight, including destructive work in User.
**Reproduction:** Return `[pending("project"), pending("user")]` from the setup helper's `readPending`. Record the arguments of `applyPending`. Run `await view.press(right, right, right)`, then call `view.browser.handleInput(scopeKey)` and `view.browser.handleInput(enter)` without a render between them. The probe recorded `args === ""` and keys `["project", "user"]`. The following frame selected Project and reported that both scopes were applied. Two scope keys followed by Enter produced the same dispatch with User selected.
**Fix:** Invalidate Pending actions on each scope change until the new frame displays the new targets. Keep the cursor restoration and clear stale scroll and pointer state. Add both key sequences to the component tests and cover a change to an empty scope.

### CR-02: Applying a marketplace removal leaves a live plugin page that can crash

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:3335-3345,4402-4453` and `extensions/pi-claude-marketplace/edge/browser/open-pages.ts:154-155,177-180`
**Issue:** Apply calls `renew(markets)` without identifying removals. The cleanup at lines 4446–4451 only runs for a standalone marketplace removal. A missing plugin falls back to the previous object. An open detail page therefore keeps actions for a marketplace that no longer exists. Selecting Enable reaches `optionOrigin` at line 4107 and rejects at `offerCheck` line 2354, where `assert.ok(source)` fails.
**Reproduction:** Start with `market([installed({status: "disabled"})])`, a Project plan removing tools and fmt, a delayed `applyPending`, and `refresh` returning an empty array. Press Right three times, Enter, Left twice, Enter. This opens fmt under Installed while Apply runs. Resolve Apply successfully with reload due and wait one turn. Enable plugin remains focused. Enter followed by `await view.browser.settle()` reproduced the assertion failure.
**Fix:** Reconcile the open page stack against the refreshed catalog after Apply. Drop pages whose scoped record vanished, or follow a valid surviving twin using existing navigation rules. Invalidate outstanding reads of removed records. Test the delayed removal while viewing the plugin and its marketplace.

### CR-03: Pending attributes an inherited disable to Local and misses a layer change

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:149-157,233-235` and `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:147-156`
**Issue:** `merged.plugins[key].source` identifies the file containing the entry. The merge at `extensions/pi-claude-marketplace/persistence/config-merge.ts:119-127` preserves Base's enabled value when Local supplies an empty entry. With Base `{"enabled":false}` and Local `{}`, Pending incorrectly labels the disable Local. Moving the effective disable to Local then leaves the authorization unchanged.
**Reproduction:** Pass those two plugin entries for fmt@tools through `mergeScopeConfigs` and call `reviewScope` with an enabled fmt record and a planned disable. Repeat with Local `{"enabled":false}`. Both probes returned `layers.get("fmt@tools") === "local"` and identical disable targets.
**Fix:** Pass the physical layer information from the same loaded snapshot into both Pending and the locked review. Use Local only when it specifies enabled. Keep the displayed layer and the authorization identity derived from the same value. Test both inheritance and a change of the controlling layer.

### CR-04: A second Apply can authorize a newly affected dependent without showing it

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts:120-122,181-204` and `extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts:166-193,1534-1538`
**Issue:** A new holder changes the private review set and stops the first Apply. The refreshed preview only consumes the layer map when rendering plugin rows. No row identifies the new surviving dependent. The next Apply accepts the new set even though the person cannot see which other installation is affected. This defeats the renewed review under D-PBT-13.
**Reproduction:** Follow `features/plugin/tui/pending.feature:775-815` through installation of two@spare, which needs lib@tools. The scenario checks the refusal and the next Apply button. The refreshed projection still has only the removal and uninstall for tools. The declaration of two@spare matches its installed state, so it has no ordinary change row. The same omission affects the individual uninstall scenario at lines 817–850.
**Fix:** Carry display-safe affected plugin names and their relationship to the removal separately from the private identities. Include these in Pending before accepting another Apply. Extend both scenarios to require two@spare on the refreshed review. Keep credentials, source identities and saved values private.

### CR-05: A Base write can overwrite an edit already observed by the guard

**Severity:** BLOCKER
**File:** `extensions/pi-claude-marketplace/orchestrators/reconcile/config-setting.ts:75-89,109-128`
**Issue:** The callback now receives the Base object cached before `baseWriteRefusal`. That guard awaits state loading and reads Base again, but discards the newer object. A file editor does not participate in the extension's scope lock. An edit made before the second read can be observed by the guard and then lost when Inherit writes the earlier snapshot. The same change affects boolean writes and `savePluginOptions` at `extensions/pi-claude-marketplace/orchestrators/plugin/option-save.ts:709-713`.
**Reproduction:** Let the first read see `{"autoapply":true}`. Add a valid plugin declaration or unknown key to Base before the guard reads it at line 83. The guard permits the write because Base exists. The callback receives only the original object, so `writeAutoapplyConfig` at `extensions/pi-claude-marketplace/persistence/config-write-back.ts:172-176` deletes the key and saves an empty object, losing the added member.
**Fix:** Use the latest validated Base snapshot for the guard and callback, or refuse when the two observations differ. Recheck invalid or missing files before writing. Keep absent-key Inherit free of file creation. Add a controlled two-read test for Inherit and the shared Configure path.

## Warnings

### WR-01: Autoapply keeps offering a resolved Retry

**Severity:** WARNING
**File:** `extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts:1840-1849,2745-2749,3391-3400`
**Issue:** Opening a failed Autoapply message refreshes the catalog and uses the old `mayRetry` flag. Selecting Retry checks the current file and can correctly report “Nothing left to retry.” The message remains eligible on every subsequent visit, contrary to PBO-05.
**Reproduction:** Fail a User Base On request with a held lock. Have the settings reader then return User Base On. Open the message, choose Retry, and open the same message again. The probe showed Retry selected again after the no-work notice.
**Fix:** Recheck the selected file when opening the message and retire the retry once the desired value is observed. Preserve the history entry and the check at activation. Extend the already-set test in `test/edge/browser/plugin-browser.test.ts:1024-1050` to reopen the message and assert that only Dismiss remains.

---

_Reviewed: 2026-12-30T04:04:44Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
