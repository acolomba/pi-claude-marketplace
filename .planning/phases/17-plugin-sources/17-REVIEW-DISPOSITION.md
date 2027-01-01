---
phase: 17
review: 17-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "Prune can remove a required dependency of an installed snapshot"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "Concurrent cleanup can delete a pending update"
  - id: CR-03
    severity: critical
    disposition: fixed
    title: "An unchanged update discards the replacement for a missing copy"
  - id: CR-04
    severity: critical
    disposition: fixed
    title: "A change to executable permissions can be skipped"
  - id: CR-05
    severity: critical
    disposition: fixed
    title: "The helper inherits credentials under common environment names"
  - id: CR-06
    severity: critical
    disposition: fixed
    title: "The matching info fixture cannot pass the owner check"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "Ordinary large npm packages exceed the diagnostic output limit"
---

# Plugin source review decisions

All seven findings were addressed in the combined implementation. See [the fix report](17-REVIEW-FIX.md).
