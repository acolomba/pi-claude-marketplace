---
phase: 06-legacy-fence
plan: 19
subsystem: testing
tags: [RMV-08, GV-01, commit-version, fixtures]
status: complete
requires:
  - "06-01: no reader of a prefixed sha- version remains (RMV-06)"
  - "06-09 to 06-18: the wave 2 and wave 3 edits to the same eight test files"
provides:
  - "test fixtures that hold the 12-hex commit version a current record holds (GV-01)"
  - "a whole-tree gate for the prefixed version form at zero"
affects: []
tech-stack:
  added: []
  patterns:
    - "a template literal `sha-${X.slice(0, 12)}` becomes the plain `X.slice(0, 12)`"
key-files:
  created: []
  modified:
    - test/orchestrators/plugin/update-row.test.ts
    - test/orchestrators/plugin/update-preflight.test.ts
    - test/orchestrators/plugin/update-flow.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/domain/dependency-range.test.ts
    - test/persistence/state-io.test.ts
decisions:
  - "The D-03-04 form row is labelled `commit` (title: `D-03-04 a commit recorded version runs the unguarded coercion ladder`) and the RESV-05 row reads `a commit recorded version that normalizes to nothing`, as the plan states"
  - "The `RESOLVED_SHA` doc in install-outcome.test.ts now reads `so the 12-hex commit version (GV-01) has real bytes to cut`"
metrics:
  duration: "~25 min"
  completed: 2026-12-07
actuals:
  tokens: 2000
  tasks: 2
  commits: 2
plan_head_before: a9f4d3f261c38fc3e882e1fa73ba4c267b3d2118
plan_head_after: ac89d89dbdb9ea19d340543bc97663dfe3b1cf37
---

# Phase 6 Plan 19: Commit versions in the test fixtures Summary

The eight test files that held the prefixed `sha-<12>` version now hold the
12-hex commit version a current record holds (RMV-08, GV-01). Titles and
labels that named the prefixed form name a commit version. Every case keeps
its subject and outcome, no production file changed, and the whole-tree gate
reads 0.

## Starting values

Worked on base `a9f4d3f2` (`git merge-base HEAD a9f4d3f2` printed the base;
no merge needed). Gate counts on that base against the plan's `bb0b112d`
values:

| Gate | Plan (`bb0b112d`) | Expected at start | This base |
|------|------|------|------|
| Prefixed form, Task 1 files | 36 | 36 | 36 |
| Prefixed form, Task 2 files | 8 | 8 | 8 |
| `git-sha` word under `test` | 2 | 2 | 2 |
| Prefixed form, `test features extensions` | 76 | 44 | 44 |
| Commit-version titles in update-row.test.ts | 0 | 0 | 0 |

Line numbers moved from the plan's estimates (for example update-flow.test.ts
10598 and 11868/11887, update-preflight.test.ts 1415 to 3156), but every site
the interfaces list was present.

## End values

| Gate | Value |
|------|------|
| Prefixed form, Task 1 files | 0 |
| Prefixed form, Task 2 files | 0 |
| `git-sha` word under `test` | 0 |
| Prefixed form, `test features extensions` | 0 |
| Commit-version titles in update-row.test.ts | 2 |

A broader search, `(^|[^a-z-])sha-` over `test features extensions` minus the
protected names (`sha-pinned`, `stale-sha-from-a-prior-tag-pin`,
`refuse-sha-want`, `sha-change`, `sha-derived`, `sha-like`,
`sha-version-list`, `sha-version-arrow`), also prints nothing.

## Tasks

| Task | Commit | Files |
|------|--------|-------|
| 1: update and reinstall fixtures | `071287eb` | update-row, update-preflight, update-flow, reinstall-flow tests |
| 2: install, range, and state fixtures | `ac89d89d` | install-cascade, install-outcome, dependency-range, state-io tests |

## Verification

- Task 1: the four files pass (620 tests); direct coverage of `update-row.ts`,
  `update-preflight.ts`, `update-flow.ts`, `reinstall-flow.ts` exits 0;
  `npm run typecheck` and ESLint on the four files pass; `fallow dupes` exits 0.
- Task 2: the four files pass (381 tests); direct coverage of
  `install-cascade.ts`, `install-outcome.ts`, `dependency-range.ts`,
  `state-io.ts` exits 0; `fallow dupes` exits 0.
- `npm run check` on the tree with both commits exits 0: every static check
  passes, the unit, integration, and direct coverage stages pass, and the
  cucumber suite passes under both profiles (2576 and 249 scenarios).
- The first commit attempt of Task 1 failed in the hook on the known flake
  `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid,
  while a held probe still runs"; the file passed alone (44/44) and the retry
  committed.

## Renames

None. Every renamed value follows the plain rule and every case kept its
outcome:

- update-row: the two `revisionCommits` rows hold `aaaaaaaaaaaa` and
  `bbbbbbbbbbbb`, the commit versions of `COMMIT_A` and `COMMIT_B`.
- update-preflight: 21 `installedRecord` calls and two `fromVersion`
  assertions hold `000000000000`; the two records that spread
  `resolvedSha: "0".repeat(40)` now hold the version GV-01 derives from it.
- update-flow: the record builder takes `opts.recordedSha.slice(0, 12)`; the
  racing write holds `cccccccccccc`, which still differs from the recorded
  version, so the `{concurrently updated}` case is unchanged.
- reinstall-flow: the record builder takes `opts.resolvedSha.slice(0, 12)`;
  the assertions read `b2c3d4e5f607` (the first 12 digits of
  `MIRROR_HEAD_SHA`) and `GIT_SOURCE_SHA.slice(0, 12)`.
- install-cascade RESV-05 and dependency-range WR-1: `0123456789ab` is still
  no semver version; dependency-range D-03-04: `abc123def456` still coerces
  through the digit run "123".
- state-io: four records hold `a1b2c3d4e5f6`, the first 12 digits of their
  `resolvedSha`.

## Deviations from Plan

None - plan executed exactly as written.

The commit message files went to the session scratchpad instead of
`$(git rev-parse --git-dir)`, as the shared executor rules direct; the
worktree isolation also refuses writes to the shared git directory.

## Stragglers

None. The whole-tree gate read 44 at the start, exactly the plan's expected
value, and every line was in this plan's eight files.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- `071287eb` and `ac89d89d` are ancestors of HEAD.
- The eight modified test files exist and the gates above read their end values.
