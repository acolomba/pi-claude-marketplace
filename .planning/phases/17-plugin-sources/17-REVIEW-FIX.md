---
phase: 17-plugin-sources
fixed_at: 2026-12-30T17:13:19Z
review_path: .planning/phases/17-plugin-sources/17-REVIEW.md
iteration: 1
findings_in_scope: 7
fixed: 7
skipped: 0
status: all_fixed
---

# Plugin source review corrections

The fixes ship together in `79dc78464704d985598c0307af35023a7612fb98`.

| Finding | Correction | Evidence |
|---|---|---|
| CR-01 | Use the installed snapshot for declarations missing from the catalog. | dependency-index tests and install-dependencies.feature |
| CR-02 | Reserve the candidate before promotion and check the lease in other sweeps. | clone-gc, source-snapshot and with-state-guard tests |
| CR-03 | Check the directory before returning unchanged. A direct update can restore a missing copy. | recorded-snapshot and update-preflight tests |
| CR-04 | Compare raw bytes, executable permissions, file kinds and link text. | source-snapshot tests |
| CR-05 | Filter connection strings, passfiles and token variables before starting a helper. | source-command tests |
| CR-06 | Give owned test copies a key ending in the saved revision. Verify that an update retains its replacement. | info and update-swap tests |
| WR-01 | Bound the pack file inventory separately from diagnostic text. | npm-source and package-manager tests |
