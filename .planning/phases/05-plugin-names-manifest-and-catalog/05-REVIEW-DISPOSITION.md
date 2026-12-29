---
phase: 05
review: 05-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: open
    title: "An interrupted rename through a marketplace alias can delete plugin data"
  - id: CR-02
    severity: critical
    disposition: open
    title: "A failed disabled replacement cannot be recovered with apply"
  - id: CR-03
    severity: critical
    disposition: open
    title: "A many-to-one rename can reverse a local disable choice"
  - id: CR-04
    severity: critical
    disposition: open
    title: "Replacement previews miss conflicts between incoming components"
  - id: CR-05
    severity: critical
    disposition: open
    title: "MCP ownership conflicts surface only after the old plugin is removed"
  - id: CR-06
    severity: critical
    disposition: open
    title: "A failed post-add read or config write does not stop the scope"
  - id: CR-07
    severity: critical
    disposition: open
    title: "A cold optional Git plugin can install without its required dependencies"
  - id: CR-08
    severity: critical
    disposition: open
    title: "An optional branch can reinstall a declined required member"
  - id: CR-09
    severity: critical
    disposition: open
    title: "Optional dependency checks miss disabled choices under marketplace aliases"
  - id: CR-10
    severity: critical
    disposition: open
    title: "Import forgets declined optional plugins beyond the first round"
  - id: WR-01
    severity: warning
    disposition: open
    title: "Optional staging diagnostics can be attributed to the wrong marketplace"
---

# Phase 5 review findings

| ID | Severity | Disposition | Finding |
| --- | --- | --- | --- |
| CR-01 | critical | open | An interrupted rename through a marketplace alias can delete plugin data |
| CR-02 | critical | open | A failed disabled replacement cannot be recovered with apply |
| CR-03 | critical | open | A many-to-one rename can reverse a local disable choice |
| CR-04 | critical | open | Replacement previews miss conflicts between incoming components |
| CR-05 | critical | open | MCP ownership conflicts surface only after the old plugin is removed |
| CR-06 | critical | open | A failed post-add read or config write does not stop the scope |
| CR-07 | critical | open | A cold optional Git plugin can install without its required dependencies |
| CR-08 | critical | open | An optional branch can reinstall a declined required member |
| CR-09 | critical | open | Optional dependency checks miss disabled choices under marketplace aliases |
| CR-10 | critical | open | Import forgets declined optional plugins beyond the first round |
| WR-01 | warning | open | Optional staging diagnostics can be attributed to the wrong marketplace |
