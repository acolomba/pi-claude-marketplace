---
status: testing
phase: 06-marketplace-management
source: [06-VERIFICATION.md]
started: 2026-12-28T23:33:30.799277+00:00
updated: 2026-12-29T01:54:49.118998+00:00
---

## Current Test

number: 1
name: Judge the 21 prohibitions listed individually in the report.
expected: |
  Accept or reject each judgment using the cited code, scenarios and output.
awaiting: user response

## Maintainer review, 2026-12-28

The maintainer approved the seven recommendations in [D-PBT-09 through D-PBT-15](../../PROJECT.md#key-decisions). These amend earlier acceptance where the behavior conflicts. Retest after implementation. The earlier verification score describes the tree before this review.

## Tests

### 1. Judge the 21 prohibitions listed individually in the report.

expected: Accept or reject each judgment using the cited code, scenarios and output.
result: [pending]

See the [21 judgments](06-VERIFICATION.md#unverified-prohibitions--human-review-recommended). They cover scope and source identity, credentials and paste, truthful outcomes, retry targets, saved data warnings and confirmation. All automated checks passed.

### 2. Review the four marked assumptions or supply a held-out check for each.

expected: The behavior meets the intended boundary for special source files, unreadable facts, concurrent flips and confirmation membership.
result: [pending]

The four limits are special paths and file types, unavailable marketplace facts, a concurrent change after counting Autoupdate targets, and a change to only versions or order before removal. See [the evidence limits](06-VERIFICATION.md#open-assumptions-and-choices).

### 3. Review the three choices in the research notes.

expected: Decide whether to accept the actions for an undeclared record, outer whitespace handling in Source, and a reason-only Remove screen when a required read fails.
result: [pending]

Undeclared records omit Autoupdate. Remove explains what can go. Source trims surrounding spaces when submitting and preserves the field. If required facts cannot be read, Remove gives the reason and no confirmation button.

### 4. Review the two open medium security items.

expected: Decide whether to add four-file byte assertions for bulk Autoupdate or keep the holder visible after the removal notice clears.
result: issue

D-PBT-14 requires a persistent explanation on the page. The separate AU5 evidence question remains open.

AU5 compares the untouched file byte for byte and checks the declarations in the three changed files. The dependent keeping a marketplace is named in the result and the removal question. The page says the record is undeclared after the notice clears.

### 5. Review the Project read boundary of browser Bootstrap.

expected: Accept the locked User check and single Project snapshot, or require a coordinated cross-scope guarantee.
result: pass

D-PBT-13 accepts this boundary. The browser checks Project while holding the User lock. Project can still change after that read. Serializing both scopes would require reviewing lock order.

### 6. Use a 60×20 terminal to try the scoped page, long removal preview and skipped Bootstrap Messages.

expected: Confirm that the controls and notice timing are readable and the Bootstrap explanation makes the typed target clear.
result: [pending]

Review the terminal excerpts below. In a live terminal, check notice duration, resize recovery and the Cancel selection. The snapshots cannot show duration.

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

total: 6
passed: 1
issues: 1
pending: 4
skipped: 0
blocked: 0

## Gaps

- The marketplace page loses the reason for retention when its notice clears (D-PBT-14).
- The review also changes destructive retries, prune, consent to omissions, settings, unfinished work, removal checks and editing (D-PBT-09 through D-PBT-15).
