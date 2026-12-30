---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Two adjacent options bypass the credential deny-list (AVAR-05)"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "The home-path check misses an option that follows an empty one"
  - id: WR-02
    severity: warning
    disposition: fixed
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
    disposition: fixed
    title: "`configure` changes the text of a string option when another scope declares the key as a number or a boolean"
  - id: IN-01
    severity: info
    disposition: fixed
    title: "Wrong article in a comment"
  - id: R2-CR-01
    severity: critical
    disposition: fixed
    title: "A withheld variable between two references switches the guard off"
  - id: R2-WR-01
    severity: warning
    disposition: fixed
    title: "The home-path check misses an option behind an empty default"
  - id: R2-WR-02
    severity: warning
    disposition: fixed
    title: "Two options side by side in a header turn OAuth off"
  - id: R2-WR-03
    severity: warning
    disposition: fixed
    title: "A notice gives a false remedy for an undeclared key"
  - id: R2-WR-04
    severity: warning
    disposition: fixed
    title: "`configure` reports success for a value that every part refuses"
  - id: R3-CR-01
    severity: critical
    disposition: fixed
    title: "The changelog names `update` as a way to the security fixes"
  - id: R3-WR-01
    severity: warning
    disposition: fixed
    title: "An undeclared value over the limit switches off a declared option"
  - id: R3-WR-02
    severity: warning
    disposition: fixed
    title: "OAuth does not come back after the option gets an ordinary value"
  - id: R3-IN-01
    severity: info
    disposition: fixed
    title: "A server that is fine is held back when the record does not tell its servers"
  - id: R3-IN-02
    severity: info
    disposition: fixed
    title: "A notice says to write a value for a key that has one"
  - id: R3-IN-03
    severity: info
    disposition: fixed
    title: "An empty option before the plugin's own `~` gives a home path"
  - id: R3-IN-04
    severity: info
    disposition: deferred
    title: "A `~` option before other text is held back without need"
open: 0
total: 20
unparsed: 0
recorded: 2026-12-26T19:08:05.105Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| CR-01 | critical | fixed | 01-REVIEW-FIX.md, `99710c3` (completed by R2-CR-01) |
| WR-01 | warning | fixed | 01-REVIEW-FIX.md, `6e0e0b9` (completed by R2-WR-01) |
| WR-02 | warning | fixed | 01-REVIEW-FIX.md, `473adb9` |
| WR-03 | warning | fixed | 01-REVIEW-FIX.md |
| WR-04 | warning | fixed | 01-REVIEW-FIX.md |
| WR-05 | warning | fixed | 01-REVIEW-FIX.md |
| WR-06 | warning | fixed | 01-REVIEW-FIX.md, `24f56ff` |
| IN-01 | info | fixed | 01-REVIEW-FIX.md |
| R2-CR-01 | critical | fixed | 01-REVIEW-FIX.md, `2d08547` |
| R2-WR-01 | warning | fixed | 01-REVIEW-FIX.md, `a21e905` |
| R2-WR-02 | warning | fixed | 01-REVIEW-FIX.md, `2c14d5e`, then `2406c44` |
| R2-WR-03 | warning | fixed | 01-REVIEW-FIX.md, `43f938f` |
| R2-WR-04 | warning | fixed | 01-REVIEW-FIX.md, `6520953` |
| R3-CR-01 | critical | fixed | 01-REVIEW-FIX.md, `ccbab62` |
| R3-WR-01 | warning | fixed | 01-REVIEW-FIX.md, `e4648ee` |
| R3-WR-02 | warning | fixed | 01-REVIEW-FIX.md, `2406c44` |
| R3-IN-01 | info | fixed | 01-REVIEW-FIX.md, `e4648ee` |
| R3-IN-02 | info | fixed | 01-REVIEW-FIX.md, `f27a9ce` |
| R3-IN-03 | info | fixed | 01-REVIEW-FIX.md, `f27a9ce` (documented) |
| R3-IN-04 | info | deferred | older than this phase, and it errs on the safe side |

`R2` and `R3` stand for the second and the third review in 01-REVIEW.md. These rows were added by hand.

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
