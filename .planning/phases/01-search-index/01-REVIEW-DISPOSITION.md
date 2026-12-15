---
phase: 01
review: 01-REVIEW.md
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | Review pass 1. Commit ee84ffd8: the index file holds a SHA-256 digest of its payload, and a file whose digest does not match is rebuilt. Review pass 2 confirmed the closure with probes. |
| WR-02 | warning | fixed | Review pass 1. Commit ee84ffd8, the same digest. Review pass 2 confirmed the closure with probes. |
| WR-03 | warning | fixed | Review pass 2. Commit bab43aa3: the stale-entries case writes a current file under its own digest and shows that a fresh store accepts it before the refresh. |
| IN-01 | info | skipped | Review pass 1. MiniSearch keeps a caret range like every other runtime dependency (D-PS-01). MiniSearch rejects a saved index of an unknown serialization version itself. |
| IN-02 | info | skipped | Review pass 1. The reset test's rebuild is a double that writes no index file, so the ordering assertion needs a new port. A drop that ran after the rebuild would cost one rebuild on the next search and no wrong answer. |
| IN-03 | info | skipped | Review pass 1. An orphan index file of a removed marketplace is never opened, and `reset` removes it. |
| IN-04 | info | skipped | Review pass 1. Reset's drop also clears the copy in memory, which the sweep cannot reach, and SIDX-05 names `reset`. |
| IN-05 | info | fixed | Review pass 2. Commit bab43aa3: the case holds a payload that is not JSON under its own digest. |

No third review pass ran. The two fixes of pass 2 change one test file only.
