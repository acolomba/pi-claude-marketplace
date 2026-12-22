---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Left on Cancel selects the destructive action"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "A stale retention promise can authorize deletion"
  - id: CR-03
    severity: critical
    disposition: fixed
    title: "Marketplace URLs reveal credentials"
  - id: CR-04
    severity: critical
    disposition: fixed
    title: "A catalog description can render a second focused action"
  - id: CR-05
    severity: critical
    disposition: fixed
    title: "Space and the toggle form target Base despite a Local override"
  - id: CR-06
    severity: critical
    disposition: fixed
    title: "Successful actions discard the target’s warnings"
  - id: CR-07
    severity: critical
    disposition: fixed
    title: "Long outcomes lose diagnostics permanently"
  - id: CR-08
    severity: critical
    disposition: fixed
    title: "A completed disabled installation looks like an error"
  - id: CR-09
    severity: critical
    disposition: fixed
    title: "Removing a declaration is reported as no change"
  - id: CR-10
    severity: critical
    disposition: fixed
    title: "A blocked offer still says available"
  - id: CR-11
    severity: critical
    disposition: fixed
    title: "A marketplace action loses its parent catalog"
  - id: CR-12
    severity: critical
    disposition: fixed
    title: "The stale-read scenario can finish before the old read"
  - id: CR-13
    severity: critical
    disposition: fixed
    title: "The declaration comparison hides unrelated edits"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "Long detail text silently displaces the component summary"
open: 0
total: 14
recorded: 2026-12-21T19:20:09.253Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | cba9f5290 |
| CR-02 | critical | fixed | 817ece6d5, 7d4fe347c |
| CR-03 | critical | fixed | fb64764a8 |
| CR-04 | critical | fixed | 76be8feb6 |
| CR-05 | critical | fixed | 2d9fe9aa9 |
| CR-06 | critical | fixed | d7e51abd6 |
| CR-07 | critical | fixed | 1405f12a2 |
| CR-08 | critical | fixed | d7e51abd6 |
| CR-09 | critical | fixed | 2d9fe9aa9 |
| CR-10 | critical | fixed | 45ae709b8 |
| CR-11 | critical | fixed | 757b0de22, d5c353972 |
| CR-12 | critical | fixed | 45db3a6b3 |
| CR-13 | critical | fixed | 5da1d21c3, 2943249a8 |
| WR-01 | warning | fixed | 76be8feb6 |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
