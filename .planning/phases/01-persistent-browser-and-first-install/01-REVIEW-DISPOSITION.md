---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: CR-18
    severity: critical
    disposition: fixed
    title: "Opening the browser can print credentials from a rejected source"
  - id: CR-19
    severity: critical
    disposition: fixed
    title: "Reopening a marketplace changes the order of installed plugins"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "The paired apostrophe case exercises a different source kind"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "The removal oracle treats plugin names containing Cancel as buttons"
  - id: CR-14
    severity: critical
    disposition: fixed
    title: "Marketplace source redaction can disclose query credentials"
  - id: CR-15
    severity: critical
    disposition: fixed
    title: "An invisible prefix lets catalog prose imitate the focused action"
  - id: CR-16
    severity: critical
    disposition: fixed
    title: "Navigation during the post-install read discards unseen results"
  - id: CR-17
    severity: critical
    disposition: fixed
    title: "Uninstall can become selected without any visible change"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Restored refusal folders cannot be replayed by name"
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
total: 23
recorded: 2026-12-22T18:56:34.479Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-18 | critical | fixed | 7bc4d5823 |
| CR-19 | critical | fixed | 3e580eccc (D-PBT-07 supersedes the order in e3f6d3146) |
| WR-03 | warning | fixed | d6181022f |
| WR-04 | warning | fixed | b97b43e5e |
| CR-14 | critical | fixed | ea4e36781 (not in the current review) |
| CR-15 | critical | fixed | 5f4acf721 (not in the current review) |
| CR-16 | critical | fixed | 92b44a6b6 (not in the current review) |
| CR-17 | critical | fixed | 208f90725 (not in the current review) |
| WR-02 | warning | fixed | 1c2f0dce8 (not in the current review) |
| CR-01 | critical | fixed | cba9f5290 (not in the current review) |
| CR-02 | critical | fixed | 817ece6d5, 7d4fe347c (not in the current review) |
| CR-03 | critical | fixed | fb64764a8 (not in the current review) |
| CR-04 | critical | fixed | 76be8feb6 (not in the current review) |
| CR-05 | critical | fixed | 2d9fe9aa9 (not in the current review) |
| CR-06 | critical | fixed | d7e51abd6 (not in the current review) |
| CR-07 | critical | fixed | 1405f12a2 (not in the current review) |
| CR-08 | critical | fixed | d7e51abd6 (not in the current review) |
| CR-09 | critical | fixed | 2d9fe9aa9 (not in the current review) |
| CR-10 | critical | fixed | 45ae709b8 (not in the current review) |
| CR-11 | critical | fixed | 757b0de22, d5c353972 (not in the current review) |
| CR-12 | critical | fixed | 45db3a6b3 (not in the current review) |
| CR-13 | critical | fixed | 5da1d21c3, 2943249a8 (not in the current review) |
| WR-01 | warning | fixed | 76be8feb6 (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
