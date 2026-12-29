---
phase: 05
review: 05-REVIEW.md
titles: json
findings:
  - id: CR-01
    severity: critical
    disposition: fixed
    title: "An interrupted rename through a marketplace alias can delete plugin data"
  - id: CR-02
    severity: critical
    disposition: fixed
    title: "A failed disabled replacement cannot be recovered with apply"
  - id: CR-03
    severity: critical
    disposition: fixed
    title: "A many-to-one rename can reverse a local disable choice"
  - id: CR-04
    severity: critical
    disposition: fixed
    title: "Replacement previews miss conflicts between incoming components"
  - id: CR-05
    severity: critical
    disposition: fixed
    title: "MCP ownership conflicts surface only after the old plugin is removed"
  - id: CR-06
    severity: critical
    disposition: fixed
    title: "A failed post-add read or config write does not stop the scope"
  - id: CR-07
    severity: critical
    disposition: fixed
    title: "A cold optional Git plugin can install without its required dependencies"
  - id: CR-08
    severity: critical
    disposition: fixed
    title: "An optional branch can reinstall a declined required member"
  - id: CR-09
    severity: critical
    disposition: fixed
    title: "Optional dependency checks miss disabled choices under marketplace aliases"
  - id: CR-10
    severity: critical
    disposition: fixed
    title: "Import forgets declined optional plugins beyond the first round"
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "Optional staging diagnostics can be attributed to the wrong marketplace"
---

# Phase 5 review findings

| ID | Severity | Disposition | Finding |
| --- | --- | --- | --- |
| CR-01 | critical | fixed | An interrupted rename through a marketplace alias can delete plugin data (`66e42c1ec`) |
| CR-02 | critical | fixed | A failed disabled replacement cannot be recovered with apply (`53f8a4079`) |
| CR-03 | critical | fixed | A many-to-one rename can reverse a local disable choice (`987fc6316`) |
| CR-04 | critical | fixed | Replacement previews miss conflicts between incoming components (`98ac9c65f`) |
| CR-05 | critical | fixed | MCP ownership conflicts surface only after the old plugin is removed (`49e8d72df`) |
| CR-06 | critical | fixed | A failed post-add read or config write does not stop the scope (`6126e146f`) |
| CR-07 | critical | fixed | A cold optional Git plugin can install without its required dependencies (`55a09e371`) |
| CR-08 | critical | fixed | An optional branch can reinstall a declined required member (`a42b77f01`) |
| CR-09 | critical | fixed | Optional dependency checks miss disabled choices under marketplace aliases (`51b56efca`) |
| CR-10 | critical | fixed | Import forgets declined optional plugins beyond the first round (`dadfb7178`) |
| WR-01 | warning | fixed | Optional staging diagnostics can be attributed to the wrong marketplace (`44111b30a`) |
