---
phase: quick-270101-cqk
plan: "01"
completed: 2027-01-01
---

# Copyright review

Commit 4618cbb1e extends Alessandro Colomba's notices through 2027 in LICENSE, COPYING and both READMEs. The MIT terms and package version stay the same.

At 3ccee9817, the tracked Git blobs contained 28,029 matches for the original year in 6,114 files. Four notices changed. The remaining 28,025 matches break down as follows.

- 26,844 in planning records
- 485 in documentation, 46 in the changelog and 41 in agent instructions and reference material
- 527 in tests and 64 in behavior scenarios
- 12 in scripts, including terminal controls, fixtures and reference dates
- Three in source examples and a Unicode escape
- One each in the parity ledger, a dependency version and the Git LFS size for demos/browse.gif

The checkout contained 28,028 matches because the GIF replaces the pointer. All 382 matching paths describe dated records.

## Verification

On Node v26.15.1, npm pack produced a tarball with the expected LICENSE, README.md and CHANGELOG.md. A byte comparison confirmed that only the year range changed in each notice file. The diff check and commit hooks passed. No build input changed.

## Threat Flags

None. The changes affect documentation only.
