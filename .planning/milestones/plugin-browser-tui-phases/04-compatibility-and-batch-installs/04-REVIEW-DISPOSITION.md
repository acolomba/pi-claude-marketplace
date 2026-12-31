---
phase: 04
review: 04-REVIEW-4.md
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
  - id: CR-04
    severity: critical
    disposition: fixed
    title: "Retry of a dependency that came in before a stop goes to the other scope"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "Retry drops the consent to Partial for two or more dependencies and leaves no next step"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "Retry says \"Needs Partial\" for a plugin that it just installed"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "Retry does not notice that Partial now leaves more options without a value"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "`memberEntries` has two doc comments"
  - id: CR-05
    severity: critical
    disposition: fixed
    title: "The form of a changed dependency shows an offer that Install does not install"
  - id: WR-08
    severity: warning
    disposition: fixed
    title: "Retry of several dependencies repeats a failure without end when one of them became complete"
  - id: WR-09
    severity: warning
    disposition: fixed
    title: "Retry brings in a plugin without the consent that its message has just asked for"
  - id: IN-04
    severity: info
    disposition: fixed
    title: "A read that never ends before the first command blocks every operation"
  - id: IN-05
    severity: info
    disposition: fixed
    title: "\"The offer changed\" can stand over an offer that did not change"
  - id: WR-10
    severity: warning
    disposition: fixed
    title: "A plugin that needs Partial itself still brings in another one without a consent"
  - id: IN-06
    severity: info
    disposition: fixed
    title: "Cancel during the reads loses the consent to Partial"
  - id: IN-07
    severity: info
    disposition: skipped
    title: "A stopped batch still blocks every operation when the lists do not answer either"
open: 0
total: 22
recorded: 2026-12-26T15:39:31Z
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
| CR-04 | critical | fixed | 04-REVIEW-FIX-2.md (c7ff4add9) |
| WR-05 | warning | fixed | 04-REVIEW-FIX-2.md (c7ff4add9) |
| WR-06 | warning | fixed | 04-REVIEW-FIX-2.md (c7ff4add9) |
| WR-07 | warning | fixed | 04-REVIEW-FIX-2.md (c7ff4add9) |
| IN-03 | info | fixed | 04-REVIEW-FIX-2.md (0c5de8074) |
| CR-05 | critical | fixed | 04-REVIEW-FIX-3.md (a48252829) |
| WR-08 | warning | fixed | 04-REVIEW-FIX-3.md (a48252829) |
| WR-09 | warning | fixed | 04-REVIEW-FIX-3.md (a48252829) |
| IN-04 | info | fixed | 04-REVIEW-FIX-3.md (fa5134bc3) |
| IN-05 | info | fixed | 04-REVIEW-FIX-3.md (a48252829). Fixed for an enabled dependency. Accepted for any other plugin |
| WR-10 | warning | fixed | 04-REVIEW-FIX-4.md (a5512cff4, 334c87904) |
| IN-06 | info | fixed | 04-REVIEW-FIX-4.md (c3e44e5d5) |
| IN-07 | info | skipped | 04-REVIEW-FIX-4.md. Accepted: it needs a marketplace folder that never answers. The fix of IN-04 covers only the reads of Info |
| WR-11 | warning | fixed | 04-REVIEW-FIX-5.md (ce95269a8) |
| IN-08 | info | deferred | 04-REVIEW-FIX-5.md. The gap is older than this phase, and the browser does not have it. The output catalog now describes it (ce95269a8) |

Points of the security audit, fixed or accepted in the third and the fourth round:

| Point | Severity | Disposition | Source |
|-------|----------|-------------|--------|
| T-04-26 | high | fixed | 04-REVIEW-FIX-3.md (a48252829) |
| N1 | low | fixed | 04-REVIEW-FIX-3.md (053b1c608) |
| N2 | low | fixed | 04-REVIEW-FIX-3.md (a48252829) |
| N3 | low | accepted | Nothing compares the offer of a plugin of a batch again after the press. `Retry` compares once, before its first command. A later change is not noticed before the install. The result names what was left out |
| Gap A | not rated | fixed | 04-REVIEW-FIX-4.md (a5512cff4, 334c87904), with WR-10 |
| Gap B | not rated | fixed | 04-REVIEW-FIX-4.md (a5512cff4), with WR-10 |
| Gap C | not rated | fixed | 04-REVIEW-FIX-4.md (7eaf75eb9) |
| N4 | low | fixed | 04-REVIEW-FIX-4.md (7eaf75eb9) |
| N5 | low | fixed | 04-REVIEW-FIX-4.md (7eaf75eb9) |
| N6 | low | accepted | Another Pi can remove a dependency between the last check and the lock. Other commands have the same short gap |
| T-04-21 | medium | accepted | An install can bring in or update a plugin without parts that no form named. `04-CASES.md` has the full text |
| T-04-25 | high | exception | An enabled dependency also becomes explicit when its marketplace has another source, because only its record and declaration change |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
