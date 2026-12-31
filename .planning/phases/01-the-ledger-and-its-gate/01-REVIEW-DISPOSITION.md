---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "The gate accepts a decision whose own words say that it does not stand"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "A decision row that the reader cannot read is skipped, so a reversal goes unseen"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "`npm run check:parity --closed` passes without the closed check"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "The name check proves almost nothing for the next id families"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "The id rules refuse rows that the design plans"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "Only the hook events are compared with the code"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "The ledger itself has no floor"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "A requirement that is checked off can still carry an open row"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "A cited scenario can be one that never runs"
  - id: WR-08
    severity: warning
    disposition: fixed
    title: "The pages lose or break text that a row holds"
  - id: WR-09
    severity: warning
    disposition: fixed
    title: "A key that stands twice in an object is dropped in silence"
  - id: IN-01
    severity: info
    disposition: deferred
    title: "A large area cannot be committed"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "A gap version that does not exist never gets stale"
  - id: IN-03
    severity: info
    disposition: deferred
    title: "A shipped row can rest on one MCP implementation only"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "An area named `readme` collides with the index on some disks"
open: 3
total: 15
recorded: 2026-12-26T08:10:33.250Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | 01-REVIEW-FIX.md |
| CR-02 | critical | fixed | 01-REVIEW-FIX.md, commit 507c76c |
| WR-01 | warning | fixed | 01-REVIEW-FIX.md |
| WR-02 | warning | fixed | 01-REVIEW-FIX.md |
| WR-03 | warning | fixed | 01-REVIEW-FIX.md |
| WR-04 | warning | fixed | 01-REVIEW-FIX.md |
| WR-05 | warning | fixed | 01-REVIEW-FIX.md |
| WR-06 | warning | fixed | 01-REVIEW-FIX.md |
| WR-07 | warning | fixed | 01-REVIEW-FIX.md |
| WR-08 | warning | fixed | 01-REVIEW-FIX.md |
| WR-09 | warning | fixed | 01-REVIEW-FIX.md |
| IN-01 | info | deferred | Phase 2 splits large areas, when it adds their rows |
| IN-02 | info | fixed | 01-REVIEW-FIX.md |
| IN-03 | info | deferred | Phase 2 names the MCP implementation that a scenario proves |
| IN-04 | info | fixed | 01-REVIEW-FIX.md |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
