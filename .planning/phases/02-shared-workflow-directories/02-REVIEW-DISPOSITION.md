---
phase: 02
review: 02-REVIEW.md
titles: json
findings:
  - id: WR-09
    severity: warning
    disposition: fixed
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
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "From any folder but home, a user command replaces or deletes a workflow the home project claims"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "An update whose new workflow name is taken changes the plugin, and its advised repair fails every time"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "A removal while the other scope's record is unreadable leaves a live workflow that no command can remove"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "With distinct folders, uninstall and reset no longer remove a disabled record's workflow files"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "A hard link refused with EACCES or EXDEV now fails every workflow install"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "A missing folder is compared by path text, so one folder can read as two until it exists"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "A user `reset` outside the home folder deletes a plugin with workflows and cannot install it again"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "An update refused for a taken workflow name still moves its dependencies, and its row then gives no reason"
  - id: WR-08
    severity: warning
    disposition: fixed
    title: "The new refusal tells the user to run a reset that deletes the data of every plugin in that scope"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "The refusal's advice does not work for a project plugin that is already installed"
  - id: IN-02
    severity: info
    disposition: fixed
    title: "A target that is already gone counts as a failed rollback"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "The retry in `resolveMissing` has no limit"
  - id: IN-07
    severity: info
    disposition: fixed
    title: "At home, an unscoped reset drops an earlier release's project plugin"
open: 6
total: 20
recorded: 2026-12-19T20:05:56.160Z
---

# Phase 02: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-09 | warning | fixed | 02-REVIEW-FIX.md, iteration 3 (e1d35bb4) |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| IN-06 | info | open | - |
| IN-08 | info | open | - |
| IN-09 | info | open | - |
| IN-10 | info | open | documentation narrowed (08234144); the code part stays open, older than this milestone |
| CR-01 | critical | fixed | 02-REVIEW-FIX.md (51969c33) (not in the current review) |
| WR-01 | warning | fixed | 02-REVIEW-FIX.md (d5b75fdb) (not in the current review) |
| WR-02 | warning | fixed | 02-REVIEW-FIX.md (90e62ac2) (not in the current review) |
| WR-03 | warning | fixed | 02-REVIEW-FIX.md (1a5ad416) (not in the current review) |
| WR-04 | warning | fixed | 02-REVIEW-FIX.md (8752994d, and c319d647 (three more tests)) (not in the current review) |
| WR-05 | warning | fixed | 02-REVIEW-FIX.md (9e74882c) (not in the current review) |
| WR-06 | warning | fixed | 02-REVIEW-FIX.md (d87eaf77) (not in the current review) |
| WR-07 | warning | fixed | 02-REVIEW-FIX.md (6594d9f4) (not in the current review) |
| WR-08 | warning | fixed | 02-REVIEW-FIX.md (bf0aa161) (not in the current review) |
| IN-01 | info | fixed | 02-REVIEW-FIX.md (248d0c36) (not in the current review) |
| IN-02 | info | fixed | 02-REVIEW-FIX.md (98f4f075) (not in the current review) |
| IN-03 | info | fixed | 02-REVIEW-FIX.md (3001c619) (not in the current review) |
| IN-07 | info | fixed | 02-REVIEW-FIX.md (a44a17e3) (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
