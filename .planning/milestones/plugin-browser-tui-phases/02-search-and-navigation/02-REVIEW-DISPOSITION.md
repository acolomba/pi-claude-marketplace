---
phase: 02
review: 02-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "The first page key, wheel step or click on a new Result page does nothing"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "PgUp and PgDn skip entries when rows have different heights"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "The first click after a notice of two rows is lost"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "A page key directly after a key that changes the list can jump to the last entry"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "A control key in the search field does not end a chain of cuts"
open: 0
total: 5
recorded: 2026-12-24T08:31:59.000Z
---

# Phase 02: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | 02-REVIEW-FIX.md (7562024e) |
| WR-02 | warning | fixed | 02-REVIEW-FIX.md (ab6929ca) |
| WR-03 | warning | fixed | 02-REVIEW-FIX.md (fad3d8a7) |
| IN-01 | info | fixed | 02-REVIEW-FIX.md (c6f72c10) |
| IN-02 | info | fixed | 02-REVIEW-FIX.md (1ea1ea97) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
