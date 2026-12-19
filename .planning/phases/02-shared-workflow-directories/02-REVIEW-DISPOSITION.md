---
phase: 02
review: 02-REVIEW.md
titles: json
findings:
  - id: WR-09
    severity: warning
    disposition: open
    title: "A taken workflow name of a plugin that must be installed is found only after the dependencies moved"
  - id: IN-04
    severity: info
    disposition: open
    title: "The install undo removes by name, without the check that the bridge's own reversal has"
  - id: IN-05
    severity: info
    disposition: open
    title: "`finishCommit` repeats the abort cleanup"
  - id: IN-06
    severity: info
    disposition: open
    title: "A project removal can delete the user's new file when the project's own file was already gone"
  - id: IN-08
    severity: info
    disposition: open
    title: "The records of a project that Pi does not trust can still decide a user command there"
  - id: IN-09
    severity: info
    disposition: open
    title: "Reset counts workflow names of a record from before 0.22.0, whose files were in another folder"
  - id: IN-10
    severity: info
    disposition: open
    title: "A project `reset` loses its plugins while the user scope's record is of an earlier release or cannot be read"
open: 7
total: 7
recorded: 2026-12-19T20:05:56.160Z
---

# Phase 02: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-09 | warning | open | - |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| IN-06 | info | open | - |
| IN-08 | info | open | - |
| IN-09 | info | open | - |
| IN-10 | info | open | - |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
