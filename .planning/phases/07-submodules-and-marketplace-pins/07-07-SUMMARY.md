---
phase: 07-submodules-and-marketplace-pins
plan: 07
subsystem: git
tags: [system-git, submodules, commit-check, containment, nfr-10, d-sg-36, d-sg-33, network-seams]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-03)
    provides: "GitOps.listIndexEntries, GitOps.readGitlinkCommit, and resolveRef in a submodule directory"
  - phase: 07-submodules-and-marketplace-pins (07-02)
    provides: "RepositoryRefusedError and the MarketplaceCommitRefusedError classifier rung"
  - phase: 07-submodules-and-marketplace-pins (07-05)
    provides: "the per-commit copy fill (fillCopySubmodules) inside the staging cleanup"
  - phase: 07-submodules-and-marketplace-pins (07-06)
    provides: "the recursive mirror clone shape (mirrorCloneShape) for the cold clone and the D-SG-10 re-clone"
provides:
  - "checkSubmoduleCommits(gitOps, cloneRoot): upstream o9e walk plus NFR-10 containment, always on"
  - "SubmoduleCommitMismatchError and SubmoduleCheckError, both RepositoryRefusedError subclasses"
  - "classifyGitFailure rungs: mismatch -> source missing, other refusals -> unreadable; unreadable in the three reason unions"
  - "orchestrators/submodule-check.ts in NETWORK_SEAMS and CREDENTIAL_LEAK_TARGETS, with its own AUTH-09 scan"
affects: [07-10 marketplace submodule step (wires the same check), 07-14 decision records (A4 reasons)]

actuals:
  tokens: 11000
  tasks: 3
  commits: 3

plan_head_before: 37196d1dd050c7d74584b9da5425709f048124fa
plan_head_after: 013ad6d44f34e337b0098aef32ad50ee46a67d46
plan_base: 37196d1dd050c7d74584b9da5425709f048124fa

tech-stack:
  added: []
  patterns:
    - "A check that runs inside a clone shape refuses in staging, so every existing staging cleanup (MA-9) removes the refused clone"
    - "A TOCTOU containment case is planted by a git-port wrapper that swaps a directory for a link between the walk and assertPathInside"

key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/submodule-check.ts
    - test/orchestrators/submodule-check.test.ts
  modified:
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
    - eslint.config.js
    - test/shared/errors.test.ts
    - test/shared/git-failure-classifiers.test.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - test/architecture/gate-targets.ts
    - test/architecture/no-credential-leak.test.ts

key-decisions:
  - "Research A4 as planned: a commit mismatch reads source missing, every other refusal of the check reads unreadable (Claude's discretion within D-PL7-01, for 07-14 to record)"
  - "The mirror check runs inside the recursive clone shape, as the plan says, so it is part of each transport attempt; a refusal on an HTTPS-first owner/repo plan is retried once over SSH, and the both-failed error classifies by its last attempt, which is the same refusal"
  - "A containment refusal (assertPathInside) after the walk is a SubmoduleCheckError of detail blocked, with the containment error as its cause"
  - "RepositoryRefusedError's options widen from { cause?: GitCommandError } to { cause?: unknown }, because a submodule read can fail in the filesystem as well as in git"

patterns-established:
  - "The submodule check reads only the local lane (ls-files, rev-parse), each with its own D-SG-13 limit; it is a NETWORK_SEAMS member because it takes the git port, not because it reaches the network"

requirements-completed: [SG-SUB-01]

coverage:
  - id: D1
    description: "The commit check passes a two-level clone at its recorded commits and checks each level in git's order; a clone with no .git/modules runs no git"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36: a clone whose submodules are at their recorded commits passes, and each level is checked"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36: a clone with no .git/modules runs no git"
        status: pass
    human_judgment: false
  - id: D2
    description: "A submodule, or a nested submodule, checked out at another commit refuses as SubmoduleCommitMismatchError with its path and both commits"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36, upstream o9e: refuses a submodule checked out at another commit as a commit mismatch"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36, upstream o9e: refuses a nested submodule checked out at another commit as a commit mismatch"
        status: pass
    human_judgment: false
  - id: D3
    description: "A submodule under a symlinked directory, a submodule path that is a file, and a submodule directory without its .git entry refuse as blocked or untracked and write the detail line; an empty or missing submodule directory is skipped"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36, upstream o9e: refuses a submodule whose parent directory is a symlink and writes the detail to the debug log"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36, upstream o9e: refuses a nested submodule path that is a file and writes the detail to the debug log"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36, upstream o9e: refuses a submodule whose .git entry is gone while its files stay and writes the detail to the debug log"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36, upstream o9e: skips an empty nested submodule directory"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36, upstream o9e: skips a missing nested submodule directory"
        status: pass
    human_judgment: false
  - id: D4
    description: "A failed or empty listing, commit read, or path read refuses as unreadable with the failure as cause; a submodule path that leaves the clone through a link made after the walk refuses as blocked (NFR-10)"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36: refuses a clone whose submodule list cannot be read as unreadable and writes the detail to the debug log"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#D-SG-36: refuses a submodule whose HEAD git cannot read, with git's failure as the cause"
        status: pass
      - kind: unit
        ref: "test/orchestrators/submodule-check.test.ts#NFR-10: refuses a submodule whose path leaves the clone through a link made after the walk"
        status: pass
    human_judgment: false
  - id: D5
    description: "Both refusal messages read the locked D-SG-33 wording, and a path or commit with a line break or control sequence reaches the message as one plain line"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/shared/errors.test.ts#SubmoduleCommitMismatchError names the submodule, its commit, and the commit its parent records"
        status: pass
      - kind: unit
        ref: "test/shared/errors.test.ts#SubmoduleCommitMismatchError puts a path or commit with line breaks and control sequences on one plain line"
        status: pass
      - kind: unit
        ref: "test/shared/errors.test.ts#SubmoduleCheckError reads the generic refusal that names the debug variable"
        status: pass
    human_judgment: false
  - id: D6
    description: "A refused filled copy, cold recursive mirror clone, and D-SG-10 re-clone leave no staging and nothing promoted or swapped in; a plain mirror clone runs no check"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, MA-9: a filled copy that the submodule commit check refuses leaves no staging and no copy"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, MA-9: a cold recursive mirror clone that the submodule commit check refuses is removed from staging and never promoted"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, D-SG-10: a re-clone that the submodule commit check refuses is never swapped in"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36: a plain mirror clone runs no submodule commit check"
        status: pass
    human_judgment: false
  - id: D7
    description: "classifyGitFailure reads the mismatch as source missing and the other refusals as unreadable, under the add, plugin, and refresh rules, behind a cleanup leak, as a both-failed clone's last attempt, and through both wrappers"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/shared/git-failure-classifiers.test.ts (the D-SG-36 rows)"
        status: pass
    human_judgment: false
  - id: D8
    description: "The module's refusal details and debug line are under the AUTH-09 credential scan, which fails when the module stops resolving"
    verification:
      - kind: unit
        ref: "test/architecture/no-credential-leak.test.ts#AUTH-09 / D-SG-36: orchestrators/submodule-check.ts puts no credential field in a refusal detail or a debug line"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-11-30
status: complete
---

# Phase 7 Plan 07: Submodule commit check Summary

**Claude Code's submodule commit check (`o9e`), always on, now runs on every plugin per-commit copy after its submodule fill and on every recursive plugin mirror clone, cold or D-SG-10 re-clone, before anything is promoted. It also checks that each populated submodule path stays inside the clone (NFR-10). A refused clone is removed with its staging directory and fails as `{source missing}` for a commit mismatch or `{unreadable}` for anything else, with the reworded D-SG-33 messages.**

PLAN_BASE=37196d1dd050c7d74584b9da5425709f048124fa

## Performance

- **Duration:** about 45 min
- **Started:** 2026-11-30T00:50Z
- **Completed:** 2026-11-30T01:40Z
- **Tasks:** 3
- **Files modified:** 11 (2 created)

## Accomplishments

- `orchestrators/submodule-check.ts` (new, in `NETWORK_SEAMS`): `checkSubmoduleCommits(gitOps, cloneRoot)`.
  - It returns with no git run when the clone has no `.git/modules` (ENOENT or ENOTDIR). Any other read failure still runs the check.
  - For each gitlink (`160000`) of `ls-files -s -z`, in git's order, it `lstat`s each path component. A symlink or a file is `blocked`. A missing component or an empty directory is skipped. A directory with a `.git` entry is a repository. Any other non-empty directory is `untracked`.
  - For a repository, the recorded commit (`readGitlinkCommit`, `HEAD:<path>`) must equal its HEAD (`resolveRef` in the submodule). If not, it throws `SubmoduleCommitMismatchError`. Then `assertPathInside(cloneRoot, <submodule dir>, "submodule path")` runs. Then the walk recurses with the path as prefix.
  - A failed listing, a failed or empty commit read, or a failed path read refuses as `unreadable`, with the failure as `cause` when there is one. Every refusal except the mismatch writes `could not check the submodules of a clone: <detail>` through `hookDebugLog` (category `git`) before it throws.
  - Every git read is a local-lane `ls-files` or `rev-parse`, each with its own `gitTimeoutMs()` (D-SG-13).
- `shared/errors.ts`: `SubmoduleCommitMismatchError` (`path`, `actual`, `recorded`) and `SubmoduleCheckError` (`detail`, `path`), both `RepositoryRefusedError` subclasses. They use the locked messages. The mismatch puts its path and commits through `compactOutput`.
- `orchestrators/plugin/clone-cache.ts`: `fillCopySubmodules` runs the check after the local or network fill, inside `materializeSubmoduleCopy`'s staging cleanup. `mirrorCloneShape(true)` runs it after the recursive clone, so the cold mirror clone's `catch` and the swap's `cloneIntoStaging` remove the staging directory (MA-9).
- `shared/git-failure-classifiers.ts`: a `repositoryRefusalReason` helper holds the three refused-repository rungs: the 07-02 commit refusal, the mismatch (`source missing`), and the other refusals (`unreadable`). `unreadable` joins the reason unions of `classifyGitFailure`, `classifyGitHostFailure`, and `classifyGitSourceAccessFailure`.
- `test/architecture/gate-targets.ts` and `no-credential-leak.test.ts`: the module is appended last to `CREDENTIAL_LEAK_TARGETS` and `DECLARED_MODULE_ORDER`. A new AUTH-09 scan checks every template literal of the module, and it fails if the module has no `hookDebugLog` template literal.

## Planted states tested (real git, local repositories only)

The fixture is three local repositories: `deep`, then `sub` holding `deep` at `deep`, then a parent holding `sub` at `libs/sub`. A recursive clone of the parent is made with `-c protocol.file.allow=always` on the test's own git. The check reads it with the production git port on a hermetic system git.

| Planted state | Outcome |
|---|---|
| none (good two-level clone) | passes; commands: root `ls-files`, `HEAD:libs/sub`, sub HEAD, sub `ls-files`, `HEAD:deep`, deep HEAD, deep `ls-files` |
| plain clone (no `.git/modules`) | passes, no git request |
| `libs/sub` checked out at `HEAD~1` | `SubmoduleCommitMismatchError` `libs/sub`, actual = sub's first commit, recorded = sub's tip |
| `libs/sub/deep` checked out at `HEAD~1` | mismatch `libs/sub/deep` (nested level) |
| `libs` renamed and replaced by a relative symlink | `blocked` `libs/sub`, debug line `submodule libs/sub is, or is under, a symlink or a file` |
| `libs/sub/deep` replaced by a file | `blocked` `libs/sub/deep` |
| `libs/sub/.git` removed, files kept | `untracked` `libs/sub`, debug line `submodule libs/sub holds files but has no .git entry` |
| `libs/sub/deep` emptied / removed | passes; the deep level runs no git |
| `libs/sub/.git` rewritten to a missing gitdir | `unreadable` `libs/sub`, cause `GitCommandError` `rev-parse --verify` |
| fake port: root listing fails / sub listing fails | `unreadable` with path `""` / `libs/sub`, the failure as cause |
| fake port: recorded read fails / answers nothing; HEAD answers nothing | `unreadable` `libs/sub` with the matching debug line |
| fake port: a 300-character gitlink name | `unreadable`, cause `ENAMETOOLONG` |
| fake port: `libs` swapped for a link after the HEAD read | `blocked` `libs/sub`, cause `SymlinkRefusedError` (NFR-10) |
| a 300-character clone root | `.git/modules` read fails with `ENAMETOOLONG`, and the listing still runs |
| fake port: only a file and a link entry | no commit read |

## Task Commits

1. **Task 1: the check, the two refusals, the wiring (tracer)** - `eb63cf4` (feat)
2. **Task 2: the classifier rungs** - `4414671` (feat)
3. **Task 3: the credential guard** - `013ad6d` (test)

**Plan metadata:** this SUMMARY commit (docs)

## Files Created/Modified

- `extensions/pi-claude-marketplace/orchestrators/submodule-check.ts` - the `o9e` walk, the containment check, the refusals and the debug line
- `extensions/pi-claude-marketplace/shared/errors.ts` - the two refusal classes, and the widened `RepositoryRefusedError` cause
- `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts` - the check after the copy fill and inside the recursive mirror shape
- `extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts` - `repositoryRefusalReason`, the two rungs, and `unreadable` in the unions
- `eslint.config.js` - the `NETWORK_SEAMS` entry
- `test/orchestrators/submodule-check.test.ts` (new), `test/shared/errors.test.ts`, `test/shared/git-failure-classifiers.test.ts`, `test/orchestrators/plugin/clone-cache.test.ts`, `test/architecture/gate-targets.ts`, `test/architecture/no-credential-leak.test.ts`

## Decisions Made

- The reasons follow research A4 as planned: a mismatch reads `source missing`, as a pin mismatch does, and every other refusal reads `unreadable`. 07-14 records them.
- The mirror check sits inside the recursive clone shape, as the plan's key link says. Each transport attempt therefore runs it. For an HTTPS-first `owner/repo` plan, a refused clone is cloned once more over SSH and refused again. The both-failed error then classifies by its last attempt, which is the same refusal (the OQ-8 rows of Task 2 pin that). Upstream runs the check once, after its clone step. The verifier may want to move the mirror check out of the attempt. For the cold clone, that place is after `runCloneStep`. The swap has no such place without a new `CloneSwapArgs` member.
- A containment refusal after the walk is a `SubmoduleCheckError` of detail `blocked`, with the containment error as cause. Only a race reaches it (the walk refuses every link first), so the unit test plants the race through the git port.
- `RepositoryRefusedError`'s options are `{ cause?: unknown }`. A submodule read can fail in the filesystem (`ENAMETOOLONG`, for example) as well as in git. `MarketplaceCommitRefusedError` keeps its narrower `GitCommandError` parameter.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fallow health: `classifyGitFailure` reached cognitive complexity 16**
- **Found during:** Task 2's first commit attempt (the hook's `fallow health` failed; no commit was made)
- **Fix:** The three refused-repository rungs moved into `repositoryRefusalReason`. `classifyGitFailure` calls it once.
- **Committed in:** `4414671`

**2. [Wording gap] A debug detail for the clone's own submodule list**
- The plan gives three detail forms, and each one names a submodule path. A listing failure at the clone root has no submodule path. Its detail reads `the submodule list of the repository could not be read: <error message>`. A failed listing inside a submodule uses the plan's `submodule <path> could not be read: <error message>`. For an empty commit read, the `<error message>` slot holds `its parent repository records no commit for it` or `it has no checked-out commit`. The two user-facing sentences are used exactly as the plan locks them.

**3. [Rule 2 - Correctness] The debug line's path goes through `compactOutput` too**
- `hookDebugLog` redacts each line but keeps line breaks inside it. So each path shown in a detail is compacted first, and a repository cannot split a debug line.

**4. [TDD/commit shape] RED checks ran locally**
- The plan is `type: execute` with a tracer, not `tdd`. Each task's tests went into the task's commit, because the hook runs typecheck and 100% direct coverage. Discrimination runs (each break was undone, and `cmp` confirmed the restore):
  - With both `checkSubmoduleCommits` calls in `clone-cache.ts` replaced by `void 0`, the three refusal cases failed: copy, cold mirror, and re-clone.
  - With the HEAD comparison disabled, both mismatch cases failed.
  - With `assertPathInside` replaced by `Promise.resolve()`, the NFR-10 race case failed.
  - With `r.accessToken` planted in the module's debug-line literal, the new AUTH-09 scan failed.

---

**Total deviations:** 4 (1 blocking lint fix, 1 wording gap, 1 correctness addition, 1 process note). **Impact:** no locked sentence changed, and no reason token outside D-PL7-01's closed set was added.

## Issues Encountered

- Task 2 step 3: `test/architecture` (998 tests) and `test/orchestrators` (6862 tests) both passed with the widened unions. No caller's type annotation needed a change.
- `no-shell-out.test.ts` and `hermetic-git-environment.test.ts` need no change: the module starts no process, and the harness environment is unchanged. `no-shell-out.test.ts` passed in Task 3's verify.
- Tracer gate (Task 1, `end-of-phase`, automated verify only): the verify passed (348 tests), and so did `submodules.feature` with `git-source.feature` (45 scenarios). The plan then went on to Tasks 2 and 3.

## Verification

- Task 1: `node --import scripts/isolated-pi-home.mjs --test test/orchestrators/submodule-check.test.ts test/shared/errors.test.ts test/orchestrators/plugin/clone-cache.test.ts`: 348 passed. `test:coverage:direct` of `submodule-check.ts`, `errors.ts`, and `clone-cache.ts`: exit 0.
- Task 2: `... --test test/shared/git-failure-classifiers.test.ts`: 130 passed. `npm run --silent typecheck`: exit 0, no `error TS` line.
- Task 3: `... --test test/architecture/no-credential-leak.test.ts test/architecture/no-shell-out.test.ts`: 133 passed. `npm run --silent test:coverage:direct -- --base 37196d1dd050c7d74584b9da5425709f048124fa`: exit 0.
- Plan-level: `check:static` and `test:unpaired` ran in the commit hook (`npm run check:commit`) of all three commits and passed, the last time on `013ad6d`. `node scripts/cucumber.mjs --profile adapter features/plugin` on `013ad6d`: 969 scenarios and 12521 steps, all passed. The good submodule scenarios of 07-05 and 07-06 still install through the check.
- Every command ran with the session's injected git config removed.
- Acceptance greps (base, then final): `orchestrators/submodule-check.ts` in `eslint.config.js` 0, then 1. `class SubmoduleCommitMismatchError` in `errors.ts` 0, then 1. `checkSubmoduleCommits` in `clone-cache.ts` 0, then 5 (import, two calls, two doc mentions). `SubmoduleCheckError` and `SubmoduleCommitMismatchError` in `git-failure-classifiers.ts` 0, then 3 each. `orchestrators/submodule-check.ts` in `gate-targets.ts` 0, then 1, and in `no-credential-leak.test.ts` 0, then 2.
- Prohibitions: no text of the module or the error classes copies upstream's sentences or says `--debug` (grep for `--debug` and `Run with` under `extensions/` finds nothing). The marketplace step's check is not wired here (07-10).

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-07-16 is mitigated. The walk refuses a symlinked or file component as `blocked`, `assertPathInside` refuses any link segment or escaping path (the race case), and every refusal happens in staging before promotion.
- T-07-17 is mitigated. The HEAD comparison refuses a submodule at another commit as a mismatch (`source missing`), always on.
- T-07-18 is mitigated. The path and both commits pass through `compactOutput` before they enter the message (the control-character case). The debug line's paths are compacted too, and `hookDebugLog` redacts the line.
- T-07-SC holds. No package changed.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and it leaves no stub, skipped test, or unrun verify.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-10 can call `checkSubmoduleCommits(gitOps, checkoutDir)` after the marketplace submodule step. A refusal is a `RepositoryRefusedError`, which `marketplace add` already unwraps and shows on its row, and the classifier already reads it.
- 07-14 records the A4 reasons (`source missing` and `unreadable`) and the always-on check.

## Self-Check: PASSED

- Files: `orchestrators/submodule-check.ts` and `test/orchestrators/submodule-check.test.ts` exist, and so does every modified file listed above.
- Commits: `eb63cf4`, `4414671`, and `013ad6d` are ancestors of HEAD. `git rev-list --count 37196d1..HEAD` is 3 before this SUMMARY commit.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-30*
