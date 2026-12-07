---
phase: 06-legacy-fence
plan: 01
subsystem: plugin-update
status: complete
tags: [legacy-fence, versions, update, rendering]
requires: []
provides:
  - "isSameRevision reads record.resolvedVersion alone at a range-selected tag"
  - "unchangedDirectoryPin compares the listed pin with resolvedSha only"
  - "no sha-<12> reading in isSameVersion or the display regex"
affects: [06-19]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/domain/version.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - features/plugin/update-dependencies.feature
    - features/plugin/git-source-update.feature
    - docs/dependency-resolution.md
    - docs/output-catalog.md
decisions:
  - "isSameVersion returns its two current checks as one boolean expression instead of if/return true/return false, because sonarjs/prefer-single-boolean-return rejects the planned form"
metrics:
  duration: "about 75 min"
  completed: 2026-12-07
actuals:
  tokens: 9500
  tasks: 3
  commits: 3
plan_head_before: e676c9481e2120e2a73c763b76f60b5a0cedf4f1
plan_head_after: 06e67511
---

# Phase 6 Plan 01: Legacy version readings removed Summary

An update now reads a dependency's `resolvedVersion` alone at a release tag that a range selects. A plugin directory plugin pinned at the commit its record holds counts as up to date whatever its version string. No code reads or renders a `sha-<12>` version any more. Two scenarios prove the two changes a user can see.

Base: worked on `e676c948` (the worktree HEAD already contained it; no merge was needed). The baselines below match the plan's `bb0b112d` values.

## Starting values

All values measured on `e676c948` before Task 1. Each matches its `[HEAD=…]` value:

| Gate | Value |
| --- | --- |
| `rangeVersionOf(record) === tags.resolvedVersion` in shared.ts | 1 |
| `record.resolvedVersion === tags.resolvedVersion` in shared.ts | 0 |
| `written before GV-01` in shared.ts | 1 |
| `^  Scenario` in update-dependencies.feature | 23 |
| `GV-02` in docs/dependency-resolution.md | 1 |
| `versionNamesCommit` lines in extensions test | 6 |
| `GV-02` in update-preflight.ts | 1 |
| `^  Scenario` in git-source-update.feature | 11 |
| `LEGACY_SHA_VERSION_RE\|SHA_VERSION_RE` in version.ts | 4 |
| `(?:sha-)?` in notification-grammar.ts | 1 |
| `GV-02` lines in extensions test docs | 16 |
| `sha-<12hex>` lines in the eight listed test files | 21 |
| `sha-` in docs/output-catalog.md | 4 |

The scenarios the plan places at 444, 478 and 505 are at 444, 476 and 505 on this tree. Only the line numbers differ.

## Final values

0, 1, 0, 24, 0 (Task 1); 0, 0, 12 (Task 2); 0, 0, 0, 0, 2 (Task 3). The tree-wide gate of 06-19, `(^|[^a-z-])sha-([0-9a-f]{12}|\$\{|<12hex>| )` over `test features extensions`, reads 44, as 06-19 expects at its start.

## Failing without the change

Scenario (a): "Updating a dependency a range holds again records its release tag's commit when its record holds only the tag's version" (`features/plugin/update-dependencies.feature:535`).

- Command: `npm run test:cucumber:profile -- --profile adapter features/plugin/update-dependencies.feature:535`, run after the scenario was added and before the `shared.ts` change.
- First failing step: `Then the result has these fields:`.
- Fields shown: `kind` cascade, `severity` info, `needs reload` **false** (expected true). The update skipped lib.

Scenario (b): "Updating an anthropic-plugin-directory plugin whose catalog now pins the commit it holds leaves it up to date" (`features/plugin/git-source-update.feature:347`).

- Command: `npm run test:cucumber:profile -- --profile adapter features/plugin/git-source-update.feature:347`, run after the scenario was added and before the `update-preflight.ts` change.
- First failing step: `Then the result has these fields:`.
- Fields shown: `kind` cascade, `severity` info, `needs reload` **true** (expected false). The update moved dirp.

After each change, both files pass in full under the adapter profile: 24 of 24 scenarios in `update-dependencies.feature` after Task 1, and 40 of 40 across both files after Task 2. The builtin profile runs 0 scenarios of either file, because neither file has an MCP tag. So each new scenario runs once, under the adapter profile, as the cucumber skill defines for a scenario without an implementation tag. The builtin runs still exit 0.

## Deleted tests

Deleted:

- `test/orchestrators/plugin/shared.test.ts`: "GV-02: a legacy sha- version at the same commit is the same revision"
- `test/orchestrators/plugin/shared.test.ts`: "GV-02: after a tag search, a legacy sha- version at the same commit is the same revision"
- `test/domain/version.test.ts`: the `versionNamesCommit` describe, "GV-01: a declared, a commit or a subdirectory version at the commit names it; a GV-02 declared version does not"
- `test/domain/version.test.ts`: "GV-02: a legacy sha- version is the commit version it names"
- `test/domain/version.test.ts`: "GV-02: a legacy sha- version of another commit, or any other version, differs"
- `test/orchestrators/plugin/list-installed-row.test.ts`: "GV-02: an undeclared git plugin recorded as sha- at its warm mirror's commit lists as installed"
- `test/shared/notification-grammar.test.ts`: "shortens a legacy sha version"

Converted:

- shared.test.ts "GV-02: at a release tag, a record holding the tag's semver as its version is the same revision" is now "GV-01: at a release tag, a record holding only the tag's semver as its version is not the same revision" (expected `false`).
- update-preflight.test.ts "GV-02: a tag-pinned record written before GV-01 is unchanged at the same tag and commit" is now "GV-01: a tag-pinned record holding only the tag's version moves to it with the tag's commit". It asserts a prepared candidate with from `1.2.0`, to `1.2.0-666666666666`, `resolvedSha` the pin, and `resolvedVersion` `1.2.0`. The state-file before/after read was dropped because a prepared candidate writes nothing either way.
- update-preflight.test.ts "GV-02: a pinned plugin directory record from before GV-01 at its listed commit reads no shortcut" is now "GV-01: a plugin directory record at its listed commit is unchanged whatever its version string". It asserts the whole `unchanged` outcome: from and to `1.0.0`, `constraint: undefined`.
- version.test.ts "GV-02: equal versions are the same" is now "GV-01: equal versions are the same".
- notification-grammar.test.ts: "preserves an eleven-/thirteen-digit sha-like version" are now "… commit-like version", with inputs `abcdef01234` (renders `vabcdef01234`) and `abcdef0123456` (renders `vabcdef0123456`). The NREG-01 arrow case uses `aaaaaaaaaaaa` to `bbbbbbbbbbbb`, and its rendered arrow is unchanged.
- Input-only changes, with rendered text unchanged: list.messaging.test.ts (`123456789abc`, two sites), notification-dispatch.test.ts (`2ea95f857031`, `abcdef012345`), and the catalog fixtures `sha-version-list` (`a1b2c3d4e5f6`) and `sha-version-arrow` (`a1b2c3d4e5f6` to `222233334445`), with reworded comments. The catalog state keys and rendered blocks are unchanged, and the catalog-uat suite passes (80/80).

## Orphans

- `versionNamesCommit` (`domain/version.ts`): its only reader was `unchangedDirectoryPin`. Removed, with its import in update-preflight.ts and version.test.ts.
- `LEGACY_SHA_VERSION_RE` and `SHA_VERSION_RE` (`domain/version.ts`): only the legacy arm of `isSameVersion` read them. Removed.
- `rangeVersionOf` import in `orchestrators/plugin/shared.ts`: removed from the import only. The function stays for its other readers.

`npx fallow dead-code` reports no issues after the removals.

## Stragglers

None.

## Deviations from Plan

**1. [Rule 3 - Blocking] `isSameVersion` returns one boolean expression**

- **Found during:** Task 3
- **Issue:** The plan says the body ends `return false;` after the two checks. ESLint's `sonarjs/prefer-single-boolean-return` rejects the `if (…) { return true; } return false;` form.
- **Fix:** The function now returns `recorded === candidate || (recordedCommit !== undefined && recorded === withTagCommit(candidate, recordedCommit))`. The behavior is the same.
- **Commit:** 06e67511

**2. [Note] The builtin profile runs no scenario of the two files**

- Neither feature file has an MCP implementation tag, so the builtin profile selects 0 scenarios (exit 0). Each new scenario runs and passes under the adapter profile only. No tag was added, because the cucumber skill forbids an implementation tag on a scenario that is not an MCP scenario.

## Judgement calls

- Scenario (a)'s failure output shows only the fields step, so the plan's "skipped as up-to-date" row was not seen directly. `needs reload` false at kind cascade and severity info agrees with it.
- Converted update-preflight test (tag-pinned): it asserts the four fields that carry the move rather than the whole prepared object, which holds state, the entry and installable. This follows the existing candidate assertions in the file.
- notification-grammar near-miss titles: "sha-like" became "commit-like", because the inputs no longer carry the prefix.
- `docs/output-catalog.md:374` now says "The list row renders both as …", for the two current forms. The prose at 2254 now reads "the fixture uses `a1b2c3d4e5f6` -> `222233334445`". The old fixture comment named a 13-digit `sha-2222333344455`. The new comment names the fixture's real value, `222233334445`.

## Verification

- Commit hook (`check:commit`): each of the three commits failed first only on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs" (load average about 70). The test passed alone, and the whole file passed alone (44/44). The retried commit passed the hook. Task 2 needed two retries.
- `npm run check` on `06e67511` (all three task commits): exit 0. Static checks, unpaired, integration, cucumber adapter (2573/2573 scenarios), cucumber builtin (249/249), and direct coverage for all pairs all passed.

## Self-Check: PASSED

- The commits 47a2d72f, 26c04d50, and 06e67511 are all on HEAD.
- Every file in `files_modified` was changed and exists. The two scenarios are at `update-dependencies.feature:535` and `git-source-update.feature:347`.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
