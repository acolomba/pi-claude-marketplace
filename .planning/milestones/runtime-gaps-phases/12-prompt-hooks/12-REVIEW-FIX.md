---
phase: 12-prompt-hooks
fixed_at: 2026-12-22T07:48:31Z
review_path: .planning/phases/12-prompt-hooks/12-REVIEW.md
iteration: 3
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Prompt hook review fixes

The initial review at `19dd400c` found six blockers and one warning. A second
pass at `5a86dd65` identified two incomplete fixes. The third review at
`044b1b3e` found a duplicate owner mismatch. Independent replay at `2c70fb3c`
confirmed that the final fix runs one prompt and applies its denial.

| Finding | Commits | Verification |
|---|---|---|
| CR-01 | 4196fc3e, 929cd1b1 | No stale sends during an update. The unrelated registration runs. |
| CR-02 | e5b833e8 | A live trust refusal stops project calls despite a prior grant. |
| CR-03 | 57818d86 | Twelve timed-out requests retain capacity until the provider settles. |
| CR-04 | 29130b58 | Invalid Pi contexts no longer reject the batch. |
| CR-05 | be4b292e, 67cfa7e1 | Unsupported fences and intervening prose cannot supply a denial. The indentation matrix covers 50 cases. |
| CR-06 | 14ae9678 | A blank prompt gives a notice without contacting a provider. |
| CR-07 | aac0b34e | A duplicated declaration uses the final owner and keeps the first position. Both scopes together run one evaluation. |
| WR-01 | d997f0f2 | Three failure tests detect a duplicate registry call. |

The first combined check after review exposed two Stop fixtures without
live session identities. Both passed with in-memory sessions and registered
hooks. All 4,161 hook bridge tests passed after CR-07. The final combined
check passed at `2c70fb3c` on Node v26.15.1 with 3,353 scenarios.
