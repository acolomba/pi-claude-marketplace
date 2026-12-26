---
phase: 04-compatibility-and-batch-installs
fixed_at: 2026-12-26T16:30:00Z
review_path: .planning/phases/04-compatibility-and-batch-installs/04-REVIEW-5.md
iteration: 5
findings_in_scope: 2
fixed: 1
skipped: 1
status: partial
---

# Phase 4: Fifth Code Review Fix Report

**Source review:** [04-REVIEW-5.md](04-REVIEW-5.md)

## Fixed

### WR-11: The form of a dependency that is gone has Partial on while another plugin waits for a consent

**Commit:** ce95269a8

`installRest` takes Partial from the last plugin while another one waits for its consent. Now it also turns off the choice that the kept offer has, so `ownInstall` cannot bring Partial back.

The test `PBL-03: a dependency that is gone has no Partial while another plugin waits for it` runs in both scopes. Without the fix it shows `[x] Partial`. With it, all 1,123 tests of `plugin-browser.test.ts` pass. No behavioral scenario has these steps, because they need another Pi that removes a plugin between two attempts, and a failure of the install in between.

The security audit of the same revision found this defect on its own.

## Deferred

### IN-08: `info --fetch` of a plugin that is not here yet leaves out its dependencies

The gap is older than this phase, and the browser reads Info again after a download. `docs/output-catalog.md` now says that the first `--fetch` shows only the dependencies of the marketplace entry. The code can read them again from the fetched files in `buildGitNotInstalledRow`.
