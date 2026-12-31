---
phase: 06-marketplace-management
review_path: .planning/phases/06-marketplace-management/06-REVIEW-6.md
iteration: 6
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Marketplace review fixes

| Finding | Commit | Evidence |
| --- | --- | --- |
| CR-01 | `9d37abd8e` | The browser predicts the setting after promotion in the selected layer. All three Apply scenarios passed. |
| CR-02 | `6a21e768a` | R34-long checks fourteen omitted servers at 80×24 and 60×20. The data warning and action remain visible. Ten adapter cases and one builtin case passed. |
| WR-01 | `b0ef5c4e1` | AU8 checks the current Retry scope after Project changes externally. The original command stays in history. All 40 Retry scenarios passed. |

Merged at `39d219644`. Commit `c50378f13` adds the shared replay through the Reinstall action and both production assertions. On `f7b62cfef`, the two injected profiles detected 529 adapter and 24 builtin faults. The clean reruns passed. Both audits accepted the ledger at `c07e8849c`. See `/var/tmp/pbt/pbt-20-evidence-FOx7sW`. T-06-23 remains a separate open evidence question.
