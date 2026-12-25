---
phase: 03
review: 03-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Install on the page of a plugin whose marketplace is gone throws out of `handleInput`"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "A result leaves the plugin page when the user reached it through a message"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "A late result moves the marker of a user who moved it on the same page"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "The guard against a second operation belongs to one browser, not to the session"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "A failed change of a plugin that no configuration declares offers no Retry"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "An open message does not show the line that a failed refresh adds"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "A fetch of several plugins that fails before it names its sources offers no Retry"
open: 0
total: 7
recorded: 2026-12-25T13:59:18.000Z
---

# Phase 03: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | 03-REVIEW-FIX.md (9ced47a4) |
| WR-01 | warning | fixed | 03-REVIEW-FIX.md (d66d08a5) |
| WR-02 | warning | fixed | 03-REVIEW-FIX.md (cc94db3e) |
| WR-03 | warning | fixed | 03-REVIEW-FIX.md (d7c228dc) |
| IN-01 | info | fixed | 03-REVIEW-FIX.md (73b96ac5) |
| IN-02 | info | fixed | 03-REVIEW-FIX.md (161daeb8) |
| IN-03 | info | fixed | 03-REVIEW-FIX.md (d3878802) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
