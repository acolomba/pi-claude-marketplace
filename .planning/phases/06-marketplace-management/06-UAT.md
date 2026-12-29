---
status: complete
phase: 06-marketplace-management
source: [06-VERIFICATION.md]
started: 2026-12-28T23:33:30.799277+00:00
updated: 2026-12-29T21:32:53.683694+00:00
---

## Current Test

Complete. The maintainer accepted the 60×20 layout from the displayed terminal excerpts and authorized Phase 7. The first bulk Autoupdate submission uses current eligible declarations. The count is a preview. The maintainer accepted AU5 coverage as written. Special paths, unreadable facts and concurrent edits remain evidence limits. The seven reported issues have verified fixes.

## Review after the fixes

All seven reported issues have [automated closure evidence](06-VERIFICATION.md). The tests below preserve the original reports. The maintainer accepted the grouped review on 2026-12-29.

1. **Marketplace safety.** The [21 checks](06-VERIFICATION.md#unverified-prohibitions--human-review-recommended) cover what Add and Bootstrap send, how the browser protects credentials, whether results and retries match the work, and what Remove can delete. The new removal check covers a version change and a reordered list. The remaining limits are special source paths, failures to read individual marketplace facts and a concurrent change between the first Autoupdate count and Enter.
2. **Interaction choices and evidence.** Keep Autoupdate off undeclared records. Trim the submitted Source and preserve the text while editing. When required facts are unavailable, explain why Remove cannot proceed and leave Cancel. AU5 verifies unchanged User Base bytes and the declarations in the other three files. The open choice is whether to require byte checks in all four.
3. **One 60×20 walkthrough.** Inspect a scoped marketplace and a long removal question, resize with an action selected and review retention, Retry scope, Reinstall omissions and the skipped Bootstrap message. Check the [Configure walkthrough](../06.1-plugin-options-in-the-terminal/06.1-UAT.md) in the same session.

## Maintainer review, 2026-12-28

The maintainer approved the seven recommendations in [D-PBT-09 through D-PBT-15](../../PROJECT.md#key-decisions). These amend earlier acceptance where the behavior conflicts. The fixes are ready for retest. See [the combined results](06-20-SUMMARY.md) and [review fixes](06-REVIEW-FIX-6.md). Historical issues below record what triggered the changes. The earlier verification score describes the tree before this review.

## Tests

### 1. Judge the 21 prohibitions listed individually in the report.

expected: Accept or reject each judgment using the cited code, scenarios and output.
result: pass

See the [21 judgments](06-VERIFICATION.md#unverified-prohibitions--human-review-recommended). They cover scope and source identity, credentials and paste, truthful outcomes, retry targets, saved data warnings and confirmation. All automated checks passed.

### 2. Review the four marked assumptions or supply a held-out check for each.

expected: The behavior meets the intended boundary for special source files, unreadable facts, concurrent flips and confirmation membership.
result: pass

The four limits are special paths and file types, unavailable marketplace facts, a concurrent change after counting Autoupdate targets, and a change to only versions or order before removal. See [the evidence limits](06-VERIFICATION.md#open-assumptions-and-choices).

### 3. Review the three choices in the research notes.

expected: Decide whether to accept the actions for an undeclared record, outer whitespace handling in Source, and a reason-only Remove screen when a required read fails.
result: pass

Undeclared records omit Autoupdate. Remove explains what can go. Source trims surrounding spaces when submitting and preserves the field. If required facts cannot be read, Remove gives the reason and no confirmation button.

### 4. Review the two open medium security items.

expected: Decide whether to add four-file byte assertions for bulk Autoupdate or keep the holder visible after the removal notice clears.
result: pass
reported: "6. yes"
severity: major

D-PBT-14 requires a persistent explanation on the page. The separate AU5 evidence question remains open.

AU5 compares the untouched file byte for byte and checks the declarations in the three changed files. The dependent keeping a marketplace is named in the result and the removal question. The page says the record is undeclared after the notice clears.

### 5. Review the Project read boundary of browser Bootstrap.

expected: Accept the locked User check and single Project snapshot, or require a coordinated cross-scope guarantee.
result: pass

D-PBT-13 accepts this boundary. The browser checks Project while holding the User lock. Project can still change after that read. Serializing both scopes would require reviewing lock order.

### 6. Use a 60×20 terminal to try the scoped page, long removal preview and skipped Bootstrap Messages.

expected: Confirm that the controls and notice timing are readable and the Bootstrap explanation makes the typed target clear.
result: pass

Review the terminal excerpts below. In a live terminal, check notice duration, resize recovery and the Cancel selection. The snapshots cannot show duration.

### 7. A destructive retry asks first and Prune respects the preview.

expected: D-PBT-09 in PROJECT.md
result: pass
reported: "1. you're right"
severity: major

### 8. Reinstall checks for new losses and automatic omissions get a warning.

expected: D-PBT-10 in PROJECT.md
result: pass
reported: "2. right"
severity: major

### 9. Re-enabling preserves mapping, promotion matches the materialized version and users know when Apply will undo their work.

expected: D-PBT-11 in PROJECT.md
result: pass
reported: "3. yes, you decide, but stay consistent"
severity: major

### 10. Retry limits work to unfinished targets where possible and users know what continues on close.

expected: D-PBT-12 in PROJECT.md
result: pass
reported: "4. agree"
severity: major

### 11. Newly affected dependents require renewed removal confirmation.

expected: D-PBT-13 in PROJECT.md
result: pass
reported: "5. agree"
severity: major

### 12. Space unchecks a selected plugin and Ctrl+A goes to the start while editing.

expected: D-PBT-15 in PROJECT.md
result: pass
reported: "7. agree"
severity: minor

## Terminal excerpts

These are plain text excerpts from the 60×20 dark runs at 5de9ca9d3. Color and highlighting are omitted. The temporary path is abbreviated. The removal question starts on Cancel.

### Marketplace in both configurations

      ‹ tools [user] (Base, Local)
      Source:      {home}/marketpl…
      Available:   1 plugin
      Installed:   none
      Autoupdate:  on (set in Base)

      ❯ Browse plugins (1)
        Info
        Update marketplace
        Disable autoupdate
        Remove marketplace




      ↑↓ move · Enter select
      Esc back

### Removal question on entry

      ‹ Remove marketplace tools?
        Project / Base · tools                              ↑
        Applies to this repository. User installations are  ┃
        unchanged.                                          ┃
        Remove the final marketplace declaration and its    ┃
        plugin declarations from both Base and Local.       │
        Will uninstall:                                     │
          lib-01@tools                                      │
          lib-02@tools                                      │
          lib-03@tools                                      │
          lib-04@tools                                      ↓

        Cancel    Remove

      1–10 of 21
      ↑↓ scroll · PgUp/Dn page · Home/End
      Tab/←→ choose · Enter select · Esc back

### Removal question after End

      ‹ Remove marketplace tools?
          lib-06@tools                                      ↑
          lib-07@tools                                      │
          lib-08@tools                                      │
          lib-09@tools                                      │
          lib-10@tools                                      │
          lib-11@tools                                      │
          lib-12@tools                                      ┃
        Delete all marketplace data, including plugin data  ┃
        kept with --keep-data. No Keep data option.         ┃
        Reload after removal to update the active session.  ↓

        Cancel    Remove

      12–21 of 21
      ↑↓ scroll · PgUp/Dn page · Home/End
      Tab/←→ choose · Enter select · Esc back


### Skipped Bootstrap

The live BS4-project and BS4-local scenarios verify this wording in Messages. The comparison fixture simulates a successful add, so these rows come from the live assertions.

    Marketplace claude-plugins-official is already added.
    Scope: [user]
    Bootstrap skipped it. Typed Bootstrap targets User Base.

## Summary

total: 12
passed: 12
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

The following entries document the original failures. See [the recheck](06-VERIFICATION.md) for the fixes.

- truth: "A destructive retry asks first and Prune respects the preview."
  gap_id: G-06-1
  status: resolved
  reason: "Maintainer approved D-PBT-09 in group 1."
  severity: major
  test: 7
  root_cause: "Retry can repeat deletion, Prune recalculates its targets and cleanup failures reach only the debug log."
  artifacts: []
  missing: ["A destructive retry asks first and Prune respects the preview."]
- truth: "Reinstall checks for new losses and automatic omissions get a warning."
  gap_id: G-06-2
  status: resolved
  reason: "Maintainer approved D-PBT-10 in group 2."
  severity: major
  test: 8
  root_cause: "Reinstall lacks the single Update loss check. An automatic update can show ordinary success with omissions."
  artifacts: []
  missing: ["Reinstall checks for new losses and automatic omissions get a warning."]
- truth: "Re-enabling preserves mapping, promotion matches the materialized version and users know when Apply will undo their work."
  gap_id: G-06-3
  status: resolved
  reason: "Maintainer approved D-PBT-11 in group 3."
  severity: major
  test: 9
  root_cause: "Enable lacks the original mapping choice. Promotion pins the version label. Verify source pinning and the disabled declaration case."
  artifacts: []
  missing: ["Re-enabling preserves mapping, promotion matches the materialized version and users know when Apply will undo their work."]
- truth: "Retry limits work to unfinished targets where possible and users know what continues on close."
  gap_id: G-06-4
  status: resolved
  reason: "Maintainer approved D-PBT-12 in group 4."
  severity: major
  test: 10
  root_cause: "Bulk Autoupdate retries both scopes. Closing has different effects across operations."
  artifacts: []
  missing: ["Retry limits work to unfinished targets where possible and users know what continues on close."]
- truth: "Newly affected dependents require renewed removal confirmation."
  gap_id: G-06-5
  status: resolved
  reason: "Maintainer approved D-PBT-13 in group 5."
  severity: major
  test: 11
  root_cause: "The removal checks guard deletion targets but allow changes to affected dependents."
  artifacts: []
  missing: ["Newly affected dependents require renewed removal confirmation."]
- truth: "The marketplace page identifies the dependent retaining it after the notice clears."
  gap_id: G-06-6
  status: resolved
  reason: "Maintainer approved D-PBT-14 in group 6."
  severity: major
  test: 4
  root_cause: "Only the result and the removal question identify the holder."
  artifacts: []
  missing: ["The marketplace page identifies the dependent retaining it after the notice clears."]
- truth: "Space unchecks a selected plugin and Ctrl+A goes to the start while editing."
  gap_id: G-06-7
  status: resolved
  reason: "Maintainer approved D-PBT-15 in group 7."
  severity: minor
  test: 12
  root_cause: "The review list is read-only and Actions can intercept a field editing key."
  artifacts: []
  missing: ["Space unchecks a selected plugin and Ctrl+A goes to the start while editing."]
