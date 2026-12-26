---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: open
    title: "Two adjacent options bypass the credential deny-list (AVAR-05)"
  - id: WR-01
    severity: warning
    disposition: open
    title: "The home-path check misses an option that follows an empty one"
  - id: WR-02
    severity: warning
    disposition: open
    title: "A value that `configure` accepts can stop every child process of Pi"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "The notice of a held-back server names a remedy that `configure` refuses"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "The step after each command removes the variable of an undeclared saved key"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "A plugin's own server field can read another plugin's option value"
  - id: WR-06
    severity: warning
    disposition: open
    title: "`configure` changes the text of a string option when another scope declares the key as a number or a boolean"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "Wrong article in a comment"
open: 4
total: 8
unparsed: 12
recorded: 2026-12-26T19:08:05.105Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | open | - |
| WR-01 | warning | open | - |
| WR-02 | warning | open | - |
| WR-03 | warning | fixed | 01-REVIEW-FIX.md |
| WR-04 | warning | fixed | 01-REVIEW-FIX.md |
| WR-05 | warning | fixed | 01-REVIEW-FIX.md |
| WR-06 | warning | open | - |
| IN-01 | info | fixed | 01-REVIEW-FIX.md |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
