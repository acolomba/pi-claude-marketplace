---
phase: 04
review: 04-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "A dependency from another marketplace makes later members of the batch fail, also one that is installed"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "Keys that arrive before the next frame install a batch into the scope that the user just left"
  - id: CR-03
    severity: critical
    disposition: fixed
    title: "After Cancel, a member that came in as a dependency is reported as not started"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "The form of several plugins offers and starts in a scope whose marketplace does not have a member"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "\"Selected plugins\" can show another offer than the one that the batch installs"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "Retry keeps the consent to Partial when the omissions changed"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "The first attempt sends `--partial` for a plugin that its source does not show"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "An explicit install by another Pi can be reported as \"needs Partial\""
  - id: IN-02
    severity: info
    disposition: fixed
    title: "A change that only the hidden part of a source shows does not count as a new source"
open: 0
total: 9
recorded: 2026-12-26T11:37:42Z
---

# Phase 04: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | 04-REVIEW-FIX.md (f01c6b4ff) |
| CR-02 | critical | fixed | 04-REVIEW-FIX.md (7299b0395) |
| CR-03 | critical | fixed | 04-REVIEW-FIX.md (aff641f4e) |
| WR-01 | warning | fixed | 04-REVIEW-FIX.md (57578330d) |
| WR-02 | warning | fixed | 04-REVIEW-FIX.md (6b305105f) |
| WR-03 | warning | fixed | 04-REVIEW-FIX.md (b1b38b145, 3cd89cc57) |
| WR-04 | warning | fixed | 04-REVIEW-FIX.md (92b028745) |
| IN-01 | info | fixed | 04-REVIEW-FIX.md (68f6096b5) |
| IN-02 | info | fixed | 04-REVIEW-FIX.md (acc4259e2) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
