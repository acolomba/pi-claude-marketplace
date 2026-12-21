---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: open
    title: "Left on Cancel selects the destructive action"
  - id: CR-02
    severity: critical
    disposition: open
    title: "A stale retention promise can authorize deletion"
  - id: CR-03
    severity: critical
    disposition: open
    title: "Marketplace URLs reveal credentials"
  - id: CR-04
    severity: critical
    disposition: open
    title: "A catalog description can render a second focused action"
  - id: CR-05
    severity: critical
    disposition: open
    title: "Space and the toggle form target Base despite a Local override"
  - id: CR-06
    severity: critical
    disposition: open
    title: "Successful actions discard the target’s warnings"
  - id: CR-07
    severity: critical
    disposition: open
    title: "Long outcomes lose diagnostics permanently"
  - id: CR-08
    severity: critical
    disposition: open
    title: "A completed disabled installation looks like an error"
  - id: CR-09
    severity: critical
    disposition: open
    title: "Removing a declaration is reported as no change"
  - id: CR-10
    severity: critical
    disposition: open
    title: "A blocked offer still says available"
  - id: CR-11
    severity: critical
    disposition: open
    title: "A marketplace action loses its parent catalog"
  - id: CR-12
    severity: critical
    disposition: open
    title: "The stale-read scenario can finish before the old read"
  - id: CR-13
    severity: critical
    disposition: open
    title: "The declaration comparison hides unrelated edits"
  - id: WR-01
    severity: warning
    disposition: open
    title: "Long detail text silently displaces the component summary"
open: 14
total: 14
recorded: 2026-12-21T19:20:09.253Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | open | - |
| CR-02 | critical | open | - |
| CR-03 | critical | open | - |
| CR-04 | critical | open | - |
| CR-05 | critical | open | - |
| CR-06 | critical | open | - |
| CR-07 | critical | open | - |
| CR-08 | critical | open | - |
| CR-09 | critical | open | - |
| CR-10 | critical | open | - |
| CR-11 | critical | open | - |
| CR-12 | critical | open | - |
| CR-13 | critical | open | - |
| WR-01 | warning | open | - |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
