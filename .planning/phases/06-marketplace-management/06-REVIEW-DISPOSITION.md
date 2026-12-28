---
phase: 06
review: 06-REVIEW-4.md
titles: json
findings:
  - id: CR-21
    severity: critical
    disposition: fixed
    title: "Messages offers a command that writes User Base after browser Bootstrap skipped it"
  - id: CR-14
    severity: critical
    disposition: fixed
    title: "Hosted errors expose query credentials in Add and Update messages"
  - id: CR-15
    severity: critical
    disposition: fixed
    title: "An extra slash in the source exposes a password even when Add is refused"
  - id: CR-16
    severity: critical
    disposition: fixed
    title: "Retry treats a Git repository and a hosted catalog as the same source"
  - id: CR-17
    severity: critical
    disposition: fixed
    title: "Named autoupdate changes a replacement declaration when the state record is unchanged"
  - id: CR-18
    severity: critical
    disposition: fixed
    title: "Removal can delete a new marketplace's data after releasing the scope lock"
  - id: CR-19
    severity: critical
    disposition: fixed
    title: "A now-unreadable configuration is treated as an empty layer during removal"
  - id: CR-20
    severity: critical
    disposition: fixed
    title: "Valid marketplace names cannot be managed through the browser"
  - id: WR-10
    severity: warning
    disposition: fixed
    title: "Marketplace results discard staging and MCP configuration warnings"
  - id: CR-08
    severity: critical
    disposition: fixed
    title: "Add can show credentials from accepted sources in progress and Messages"
  - id: CR-09
    severity: critical
    disposition: fixed
    title: "A failed hosted Add can expose a token suffix in the HTTP error"
  - id: CR-10
    severity: critical
    disposition: fixed
    title: "Removal deletes declarations added while the uninstall runs"
  - id: CR-11
    severity: critical
    disposition: fixed
    title: "Initial bulk Update drops the marketplace whose dependency step failed from Retry"
  - id: CR-12
    severity: critical
    disposition: fixed
    title: "A queued Update retry can refresh a replacement marketplace"
  - id: CR-13
    severity: critical
    disposition: fixed
    title: "Named autoupdate Retry can enable a different source"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "Add Retry treats equal relative paths from different directories as one source"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "A failed Local write hides a completed Base change for the same marketplace"
  - id: WR-08
    severity: warning
    disposition: fixed
    title: "Resizing a form moves the selection on the marketplace page beneath it"
  - id: WR-09
    severity: warning
    disposition: fixed
    title: "The comparison guide understates the harness inventory by 160 folders"
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Removing the final record can silently delete data saved with --keep-data"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "Confirmation can delete a declaration added after the preview"
  - id: CR-03
    severity: critical
    disposition: fixed
    title: "An accepted hosted source can expose credentials in the progress row and Messages"
  - id: CR-04
    severity: critical
    disposition: fixed
    title: "Named Update retries can act on a replacement marketplace"
  - id: CR-05
    severity: critical
    disposition: fixed
    title: "A refused bulk Update appears successful and says the records disappeared"
  - id: CR-06
    severity: critical
    disposition: fixed
    title: "A successful update row hides a later dependency failure"
  - id: CR-07
    severity: critical
    disposition: fixed
    title: "An empty bulk autoupdate result becomes a retryable failure"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "A partial write in the failing scope is omitted from the result"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Bulk autoupdate can change more Base settings than the button suggests"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "A failed refresh can invent a Local override"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "The removal question attributes undeclared plugins to the other configuration"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "Retry can mistake a failed Add repair for completed work"
open: 0
total: 31
recorded: 2026-12-28T23:28:47.309Z
---

# Phase 06: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-21 | critical | fixed | 06-REVIEW-FIX-4.md |
| CR-14 | critical | fixed | 06-REVIEW-FIX.md (not in the current review) |
| CR-15 | critical | fixed | 06-REVIEW-FIX.md (not in the current review) |
| CR-16 | critical | fixed | 06-REVIEW-FIX.md (not in the current review) |
| CR-17 | critical | fixed | 06-REVIEW-FIX.md (not in the current review) |
| CR-18 | critical | fixed | 06-REVIEW-FIX.md (not in the current review) |
| CR-19 | critical | fixed | 06-REVIEW-FIX.md (not in the current review) |
| CR-20 | critical | fixed | 06-REVIEW-FIX.md (not in the current review) |
| WR-10 | warning | fixed | 06-REVIEW-FIX.md (not in the current review) |
| CR-08 | critical | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| CR-09 | critical | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| CR-10 | critical | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| CR-11 | critical | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| CR-12 | critical | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| CR-13 | critical | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| WR-06 | warning | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| WR-07 | warning | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| WR-08 | warning | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| WR-09 | warning | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| CR-01 | critical | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| CR-02 | critical | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| CR-03 | critical | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| CR-04 | critical | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| CR-05 | critical | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| CR-06 | critical | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| CR-07 | critical | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| WR-01 | warning | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| WR-02 | warning | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| WR-03 | warning | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| WR-04 | warning | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |
| WR-05 | warning | fixed | 06-REVIEW-FIX.iter1.md (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
