---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: IN-01
    severity: info
    disposition: open
    title: "Residual TOCTOU between the gate and the write is documented only in the planning record"
  - id: IN-02
    severity: info
    disposition: open
    title: "`directoryIdentity` gives misleading `uncertain` reasons, and its header misdescribes a file at the leaf"
  - id: IN-03
    severity: info
    disposition: open
    title: "`formatRawSurface` picks the scope-roots kinds with a structural `\"relation\" in surface` test"
  - id: IN-04
    severity: info
    disposition: open
    title: "The gate and the list tools each have their own copy of the \"probe threw, so read uncertain\" catch"
  - id: IN-05
    severity: info
    disposition: open
    title: "Already-defended-elsewhere: four layers of catch around a probe whose base never throws"
  - id: IN-06
    severity: info
    disposition: open
    title: "Generality without instantiation: `ScopeReadView` has one possible value"
  - id: IN-07
    severity: info
    disposition: open
    title: "A relative agent folder with a leading `..` now passes the scope-roots gate, then fails inside install, and no backlog entry tracks it"
  - id: IN-08
    severity: info
    disposition: open
    title: "The reset sweep loop keeps sweeping after a sweep has refused with `roots-changed`"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "A relative `PI_CODING_AGENT_DIR` makes every root relation `uncertain`"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Reset still rebuilds the project scope after the user sweep's recheck finds the roots shared"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "The factory-time hooks hydrate processes the home project scope with no relation check"
open: 8
total: 11
recorded: 2026-12-18T22:11:44.760Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | open | - |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| IN-06 | info | open | - |
| IN-07 | info | open | - |
| IN-08 | info | open | - |
| WR-01 | warning | fixed | 01-REVIEW-FIX.md (not in the current review) |
| WR-02 | warning | fixed | 01-REVIEW-FIX.md (not in the current review) |
| WR-03 | warning | fixed | 01-REVIEW-FIX.md (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
