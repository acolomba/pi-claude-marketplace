---
phase: 07-submodules-and-marketplace-pins
plan: 08
subsystem: git
tags: [system-git, submodules, marketplace-selection, git-process, d-sg-39, d-sg-01]

requires:
  - phase: 07-submodules-and-marketplace-pins
    provides: "07-03: the submodule git commands, listIndexEntries, SubcommandRule variables, and the GitOps members, fake, contract, and system-git bindings they extend"
provides:
  - "the `grep` operand rule (each pattern behind its own -e, paths after --, every pathspec variable 0) and the grep-only `patterns` request field"
  - "readSubmodulePaths: every submodule.<name>.path value of the .gitmodules HEAD holds, via config --blob=HEAD:.gitmodules --no-includes -z --get-regexp"
  - "grepCached: a literal, case-insensitive index search that answers true, false, or undefined"
  - "GitOps.readSubmodulePaths and GitOps.grepCached, bound by reference in DEFAULT_GIT_OPS, with fake options, contract cases, and system-git bindings"
affects: [07-10, 07-11, marketplace submodule selection]

actuals:
  tokens: 10550
  tasks: 2
  commits: 2
plan_head_before: 67992e0ff6cf9d3a089fa19a0f75efab2251635f
plan_head_after: 1f19684cf8534390dda5bc66c15b4dfb201bcaba

tech-stack:
  added: []
  patterns:
    - "A request field that only one subcommand accepts (`patterns`, like `sshTail` and `lazyFetch`), refused as refused-input everywhere else before any process starts"
    - "An operand rule may read the request's patterns; every other rule ignores the third argument"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/platform/git-process.ts
    - extensions/pi-claude-marketplace/platform/git.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - test/platform/git-process.test.ts
    - test/platform/git.test.ts
    - test/platform/git-ops-fake.ts
    - test/platform/git-ops-fake.test.ts
    - test/platform/git-ops-contract.ts
    - test/platform/system-git-ops.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/integration/standalone-prune.test.ts

key-decisions:
  - "readSubmodulePaths fails on an exit 1 that printed to stderr: git 2.43 exits 1 both for no matching key and for a .gitmodules blob it cannot resolve, and only the second prints (`error: unable to resolve config blob 'HEAD:.gitmodules'`), so the verb rejects for a HEAD with no .gitmodules as 07-10 expects"
  - "A submodule path record with no value (no newline) fails the read, as upstream `oe` answers `unreadable` for it; the step reads the rejection as every submodule"
  - "The contract's empty-.gitmodules case reads a repository the participant returns from a new `emptyGitmodules()` member, so the real participant's worktree and remote stay unchanged for every other case"

patterns-established:
  - "Answer-on-failure git verbs (listRemotes, grepCached) catch only GitCommandError and rethrow anything else"

requirements-completed: [SG-SUB-02]

coverage:
  - id: D1
    description: "The grep operand rule: patterns behind their own -e (a leading dash stays a pattern), paths after --, every pathspec variable 0 over the user's values, operation named `grep --cached`, and `patterns` refused on any other subcommand"
    requirement: SG-SUB-02
    verification:
      - kind: unit
        ref: "test/platform/git-process.test.ts#places the operands of grep, whose patterns follow their own -e even when one starts with a dash after Pi's options"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-39: runs a local-lane grep with every pathspec variable off over the user's values"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-39, D-SG-01: refuses patterns on a local-lane config before any lookup or spawn"
        status: pass
    human_judgment: false
  - id: D2
    description: "readSubmodulePaths on real git: two submodules, a dotted name, two records with one value, an empty value, no path record ([]), includes and the work-tree file ignored, and a HEAD with no .gitmodules rejecting with git's error"
    requirement: SG-SUB-02
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#readSubmodulePaths"
        status: pass
    human_judgment: false
  - id: D3
    description: "grepCached on real git: true for a hit in any case (file name in another case, a leading-dash pattern, the second pattern), false for a miss and for a glob-looking file name, undefined when git fails; limit min(D-SG-13 limit, 10 s)"
    requirement: SG-SUB-02
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#grepCached"
        status: pass
    human_judgment: false
  - id: D4
    description: "GitOps members bound by reference, fake recording and per-directory answers, and the two shared contract cases passing for the fake and for system git"
    requirement: SG-SUB-02
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/shared.test.ts#DEFAULT_GIT_OPS exposes each platform git function the orchestrators call by exact reference"
        status: pass
      - kind: unit
        ref: "test/platform/git-ops-fake.test.ts#D-SG-39: answers each directory's submodule paths and grep answer and records each read"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#GitOps contract (reads no submodule path from a .gitmodules that records none; finds no match for a pattern the index lacks)"
        status: pass
    human_judgment: false

duration: 31min
completed: 2026-11-29
status: complete
---

# Phase 07 Plan 08: Submodule Selection Git Reads Summary

**`readSubmodulePaths` (`config --blob=HEAD:.gitmodules --no-includes -z --get-regexp`) and `grepCached` (`grep --cached -q -a -i -F -e <p>... -- :(literal,icase)<file>...` with every pathspec variable 0 and a 10-second cap) on system git, with a grep-only `patterns` field, carried on the orchestrators' `GitOps` port, its fake, and the shared contract.**

PLAN_BASE=67992e0ff6cf9d3a089fa19a0f75efab2251635f

## Performance

- **Duration:** about 31 min
- **Started:** 2026-11-29T21:35:00Z
- **Completed:** 2026-11-29T22:06:40Z
- **Tasks:** 2
- **Files modified:** 11 (and `.fallowrc.json`, changed in Task 1 and restored in Task 2)

## Accomplishments

- The git process module runs `grep`: each pattern follows its own `-e`, so a pattern that starts with `-` stays a pattern, the paths follow `--`, and the four pathspec variables are set to `0` over the user's values. Only `grep` accepts the new `patterns` field. Any other request that carries it is refused as `refused-input` before any lookup or spawn (D-SG-01, E-P7-17, T-07-20).
- `readSubmodulePaths` reads the committed `.gitmodules` with `--no-includes`, never a work-tree path and never through stdin (D-SG-27, T-07-19). It keeps every record, repeated and empty values included, and answers `[]` when no record names a path.
- `grepCached` searches the index literally and case-insensitively, under `min(gitTimeoutMs(), 10_000)`. It answers true or false, and undefined for any `GitCommandError`, because upstream `Mvi` reads every failure as "fetch every submodule".
- `GitOps` gains both members, bound by reference in `DEFAULT_GIT_OPS`. The fake records each call and answers per directory (`submodulePaths` defaults to `[]`, `grepAnswer` to `false`). `systemGitOps` binds both verbs. The shared contract gains "reads no submodule path from a .gitmodules that records none" and "finds no match for a pattern the index lacks".

## Task Commits

1. **Task 1: A marketplace clone's recorded submodule paths and an index search for them run end to end on real git** - `78e6d1c` (feat)
2. **Task 2: The two reads on the orchestrators' git port, in the fake and in the shared contract** - `1f19684` (feat)

## TDD Note

The commit hook runs typecheck and every architecture test, so a commit with only failing tests cannot pass it. RED was run locally and RED+GREEN were committed together. Task 1 RED: with the base `git-process.ts` and `git.ts` restored and the new tests in place, `t1.sh` (the plan's verify command: `node --import scripts/isolated-pi-home.mjs --test test/platform/git-process.test.ts test/platform/git.test.ts`, with the injected git config removed) gave `tests 238, pass 229, fail 9`. The 8 new `git-process.test.ts` cases failed (the grep operand rows, the pathspec variables, the operation name, and the three `patterns` refusals), and `git.test.ts` failed to load with `SyntaxError: The requested module '../../extensions/pi-claude-marketplace/platform/git.ts' does not provide an export named 'grepCached'`. GREEN: `tests 425, pass 425, fail 0`.

## Verification

- Task 1 verify (`git-process.test.ts`, `git.test.ts`): 425/425 pass. The tracer gate re-ran it after the commit: 425/425 pass.
- Task 2 verify (`git-ops-fake.test.ts`, `git.test.ts`, `shared.test.ts`, plus `standalone-prune.test.ts`): 320/320 pass. `tsc --noEmit` passes.
- `npm run test:coverage:direct -- platform/git.ts platform/git-process.ts orchestrators/marketplace/shared.ts`: exit 0, with no source below 100%.
- `npm run check:commit` (`check:static`, `test:unpaired`, and direct coverage of every pair, because Task 2 stages test support) passed in the hook of both commits. `npm run test:unpaired` with the injected git config removed: exit 0.
- Acceptance greps: `"grep"` in `git-process.ts` 2 (base 0); `no-includes` in `git.ts` 3 (base 0); `grepCached` in `shared.ts` 4 (base 0); `readSubmodulePaths` in `system-git-ops.ts` 2 (base 0); the contract case name in `git-ops-contract.ts` 2 (base 0).
- `git diff 67992e0..HEAD -- .fallowrc.json` is empty.

## Files Created/Modified

- `extensions/pi-claude-marketplace/platform/git-process.ts` - the `grep` subcommand, `PATTERNS_RULE`, `MAGIC_PATHSPECS`, the `patterns` field, and `acceptsPatterns`
- `extensions/pi-claude-marketplace/platform/git.ts` - `readSubmodulePaths` and `grepCached`, and a header sentence
- `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts` - two `GitOps` members with JSDoc, their `DEFAULT_GIT_OPS` bindings, and "Twelve primitives" in both headers
- `test/platform/git-process.test.ts` - grep operand rows, the pathspec-variable case, the operation name, and the `patterns` refusals
- `test/platform/git.test.ts` - `readSubmodulePaths` and `grepCached` cases on real git and on a sequenced process, and the real participant's `emptyGitmodules`
- `test/platform/git-ops-fake.ts`, `test/platform/git-ops-fake.test.ts` - the fake's options, call arrays, members, and their case, and the fake participant's `emptyGitmodules`
- `test/platform/git-ops-contract.ts` - the participant member and the two contract cases
- `test/platform/system-git-ops.ts` - both bindings
- `test/orchestrators/marketplace/shared.test.ts` - the exact-reference case lists both members
- `test/integration/standalone-prune.test.ts` - the exact key set of the fake's call record

## Decisions Made

- An exit 1 that printed to stderr fails `readSubmodulePaths` (see Deviations, item 1).
- A record with no value fails the read (`kind: failed`, `SyntaxError` cause), as upstream's `oe` answers `unreadable` for it.
- The contract reads the empty `.gitmodules` from a repository that a new participant member returns, so no other contract case sees a changed fixture.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] git 2.43 exits 1 for a missing `.gitmodules` blob, the same code as "no match"**
- **Found during:** Task 1
- **Issue:** With `allowExit: [1]` as the plan gives it, a HEAD with no `.gitmodules` answered `[]` instead of rejecting. Measured: `git config --blob=HEAD:.gitmodules ... --get-regexp` prints `error: unable to resolve config blob 'HEAD:.gitmodules'` and exits 1. 07-10 relies on the rejection ("rejects when HEAD holds no `.gitmodules` blob").
- **Fix:** An exit 1 with non-empty stderr throws a `GitCommandError` (`failed`, exit code 1, git's stderr through `redactShownText`, operation `config --blob=HEAD:.gitmodules`). A clean exit 1 still answers `[]`. The request keeps `allowExit: [1]`, so a "no match" exit adds no `[git]` debug line.
- **Files modified:** `extensions/pi-claude-marketplace/platform/git.ts`, `test/platform/git.test.ts`
- **Verification:** the real-git case "rejects with git's error for a HEAD that holds no .gitmodules" asserts the exact kind, operation, exit code, and stderr. The contract case covers the clean exit 1 on an empty `.gitmodules`.
- **Committed in:** `78e6d1c`

**2. [Rule 3 - Blocking] A temporary fallow `ignoreExports` entry in the Task 1 commit**
- **Found during:** Task 1
- **Issue:** `readSubmodulePaths` and `grepCached` had no production consumer until Task 2 binds them in `DEFAULT_GIT_OPS`, so the hook's `fallow dead-code` failed.
- **Fix:** Task 1 added an `ignoreExports` entry for the two names, and Task 2 removed it, as 07-01 and 07-03 did. `.fallowrc.json` ends identical to the base.
- **Files modified:** `.fallowrc.json`
- **Committed in:** `78e6d1c` (added), `1f19684` (removed)

**3. [Rule 3 - Blocking] `standalone-prune.test.ts` and the contract participant interface**
- **Found during:** Task 2
- **Issue:** `test/integration/standalone-prune.test.ts` asserts the exact key set of the fake's call record, and the empty-`.gitmodules` contract case needs a repository that the real participant's existing directories cannot provide without changing every other case's fixture.
- **Fix:** Both new keys were added to the two key sets. `GitOpsContractParticipant` gained `emptyGitmodules()`: the real participant commits an empty `.gitmodules` in a new repository, and the fake returns its worktree directory, where it answers its default `[]`.
- **Files modified:** `test/integration/standalone-prune.test.ts`, `test/platform/git-ops-contract.ts`, `test/platform/git.test.ts`, `test/platform/git-ops-fake.test.ts`
- **Committed in:** `1f19684`

---

**Total deviations:** 3 auto-fixed (1 bug, 2 blocking)
**Impact on plan:** All three were needed for the behavior the later plans rely on, or to pass the gates. Nothing outside the plan's scope was added.

## Issues Encountered

- The first Task 1 commit attempt failed in the hook: `@typescript-eslint/no-use-before-define` for a constant placed after its user, and the fallow unused exports above. Both were fixed before the commit landed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and there is no stub, skipped test, or unrun verify to record.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-10 can read a clone's `.gitmodules` paths (rejecting for a HEAD with no `.gitmodules`) and search its index through `GitOps`. The selection stays a pure domain function.
- Assumption A3 holds as planned: each command gets its own `gitTimeoutMs()`, and the grep is capped at 10 seconds.

## Self-Check: PASSED

- Every modified file in `key-files` exists, and none was created.
- `78e6d1c` and `1f19684` are ancestors of HEAD. `git rev-list --count 67992e0..HEAD` is 2 before this SUMMARY commit.
- The acceptance criteria of both tasks and the plan's `test:unpaired` verification were run again after the last code commit, and all pass. The hook ran `check:static` on both commits.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-29*
