---
phase: 07-submodules-and-marketplace-pins
plan: 01
subsystem: git
tags: [system-git, sha-pin, git-process, lazy-fetch, d-sg-40, d-sg-01]

requires:
  - phase: 06 (system-git)
    provides: "the git process module's lanes, operand rules, runRemote, and the GitOps port"
provides:
  - "the read-tree operand rule and the network-only lazyFetch request flag (platform/git-process.ts)"
  - "the commit-pin clone option (CloneOptions.commitPin, CommitPinClone)"
  - "checkoutPinnedCommit and PinnedCommitCheckout (platform/git.ts)"
  - "GitOps.checkoutPinnedCommit, bound by reference in DEFAULT_GIT_OPS, with fake, contract cases, and systemGitOps binding"
  - "an https git host that honors --filter=blob:none (uploadpack.allowFilter=true)"
affects: [07-02 marketplace add on the SHA path, 07-04 SHA-path refresh, D-SG-09 tag copy of a promisor clone]

actuals:
  tokens: 15379
  tasks: 3
  commits: 3

plan_head_before: 48d776ff07bd889b92b8991d49dea6d6d965c0e6
plan_head_after: bf5b106fff9f30d77c39b166c58c406af28597a4

tech-stack:
  added: []
  patterns:
    - "A request-only flag on GitRequest (lazyFetch, like sshTail) that only named lane and subcommand pairs accept, refused as refused-input before any process starts"
    - "A composite platform verb with a discriminated answer (checked-out | not-contained | head-refused) instead of several GitOps members"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/platform/git-process.ts
    - extensions/pi-claude-marketplace/platform/git.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - features/lib/https-git-host/cgi.ts
    - test/platform/git-process.test.ts
    - test/platform/git.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/platform/git-ops-fake.ts
    - test/platform/git-ops-fake.test.ts
    - test/platform/git-ops-contract.ts
    - test/platform/system-git-ops.ts
    - test/architecture/https-git-host-cgi.test.ts

key-decisions:
  - "checkoutPinnedCommit answers head-refused only for an update-ref that git ran and that exited with a code; a timeout, an abort, or a missing git propagates, because it says nothing about the id"
  - "GitOps.checkoutPinnedCommit is one composite member with a three-way answer; 07-02 maps the answers to refusals"
  - "PinnedCommitCheckout is not re-exported from orchestrators/marketplace/shared.ts yet: no orchestrator names it, and an unused re-export fails fallow. 07-02 adds the re-export with its first consumer"

patterns-established:
  - "lazyFetch: only a network-lane read-tree or checkout may ask; it drops the module's GIT_NO_LAZY_FETCH default, keeps a user's own value, and gets the batch-mode ssh command"
  - "for-each-ref --contains exit 129 is the not-contained answer (allowExit [129]), never git-too-old"

requirements-completed: [SG-PIN-01]

coverage:
  - id: D1
    description: "A commit-pin clone (whole history, no checkout, optional --filter=blob:none) and checkoutPinnedCommit leave HEAD detached at a commit main has moved past, with that commit's files"
    requirement: SG-PIN-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-40: checks out a commit that main has moved past, with HEAD detached at it and its files in the work tree"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-40: a commit-pin clone with the blob filter asks for the whole history with no checkout, branch, or depth"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-40, D-SG-13, D-PL8-24: sends the pin-ref fetch and the lazy tree write to the recorded origin, with the limit and the scope's signal"
        status: pass
    human_judgment: false
  - id: D2
    description: "Against a filtering git host, the read-tree step lazy-fetches the files a blob-filtered clone lacks; without lazyFetch the same case fails with git's promisor error"
    requirement: SG-PIN-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-40: a blob-filtered clone from a filtering host fetches the pinned commit's files during the tree write"
        status: pass
    human_judgment: false
  - id: D3
    description: "not-contained for an id git cannot read (exit 129, 40- and 64-digit), head-refused with git's error for an annotated tag object id, refused-input for a malformed id before any git runs; neither refusal runs read-tree"
    requirement: SG-PIN-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-40: answers not-contained for a 64-digit id in a SHA-1 repository, which for-each-ref refuses with exit 129"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-40: answers head-refused with git's error for the id of an annotated tag object, and writes no tree"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-40: refuses a short id as refused-input before any git runs"
        status: pass
    human_judgment: false
  - id: D4
    description: "Only a network-lane read-tree or checkout may ask for lazy fetch; it gets no GIT_NO_LAZY_FETCH default, keeps the user's value, and gets the batch-mode ssh command; any other request is refused before anything starts"
    verification:
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-40: runs a network-lane read-tree that asks for lazy fetch with no GIT_NO_LAZY_FETCH and the user's ssh in batch mode"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-40: refuses lazy fetch on a local-lane read-tree before any lookup or spawn"
        status: pass
    human_judgment: false
  - id: D5
    description: "GitOps.checkoutPinnedCommit in production (DEFAULT_GIT_OPS by reference), the fake, and the shared contract, which both participants pass"
    verification:
      - kind: unit
        ref: "test/platform/git-ops-contract.ts#checks out a pinned commit a branch holds"
        status: pass
      - kind: unit
        ref: "test/platform/git-ops-contract.ts#answers not-contained for a commit no branch or tag holds"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/shared.test.ts#DEFAULT_GIT_OPS exposes each platform git function the orchestrators call by exact reference"
        status: pass
    human_judgment: false
  - id: D6
    description: "The cucumber git host serves filtered clones under both SHA-want policies, and no existing scenario's request table changed"
    verification:
      - kind: unit
        ref: "test/architecture/https-git-host-cgi.test.ts#httpBackendArguments"
        status: pass
      - kind: other
        ref: "node scripts/cucumber.mjs --profile adapter features/marketplace features/plugin (1577 scenarios passed)"
        status: pass
    human_judgment: false

duration: 32min
completed: 2026-11-29
status: complete
---

# Phase 7 Plan 01: Commit-pinned checkout on system git Summary

**System git can now clone a marketplace's whole history with no checkout and check out a commit-id `ref` the way Claude Code's SHA path does: pin refs, a branch-or-tag containment check, a detached HEAD, and a `read-tree` that lazy-fetches on the network lane only. A filter-honoring test git host exercises that lazy fetch as GitHub does.**

PLAN_BASE=48d776ff07bd889b92b8991d49dea6d6d965c0e6

## Performance

- **Duration:** 32 min
- **Started:** 2026-11-29T19:36:12Z
- **Completed:** 2026-11-29T20:08:09Z
- **Tasks:** 3
- **Files modified:** 12

## Accomplishments

- `platform/git-process.ts`: `read-tree` joins `GitSubcommand` with `MARKER_RULE` and `ssh: false`, so its failure is named `read-tree -u`. A new `lazyFetch?: true` request flag works like `sshTail`: only a network-lane `read-tree` or `checkout` accepts it, and any other request with it is refused as `refused-input` before anything starts. With the flag, the request gets no `GIT_NO_LAZY_FETCH` default, a user's own value stays, and `sshChange` gives it the batch-mode ssh command. `submodule.recurse=false` and every other pair are unchanged.
- `platform/git.ts`: `CloneOptions.commitPin: { blobFilter }` builds `clone --no-checkout --no-recurse-submodules --origin origin [--filter=blob:none]`, with no depth, branch, or single-branch word. Without it the argv is the same as before. `checkoutPinnedCommit` runs these steps: the hex check, the recorded origin, the pin-ref fetch with `--upload-pack=git-upload-pack --no-tags --no-recurse-submodules`, `for-each-ref --count=1 --contains=<sha>` with `allowExit [129]`, `update-ref --no-deref HEAD <sha>`, the raw `rev-parse --verify --quiet HEAD`, and then `read-tree -u --reset HEAD` through `runRemote` with `lazyFetch: true`.
- `GitOps.checkoutPinnedCommit` is in the port, in `DEFAULT_GIT_OPS` (by reference), in the fake (call log, contained/not-contained by the fake remote's commits, and a `pinnedCheckoutAnswer` override), in two contract cases that real git and the fake both pass, and in `systemGitOps`.
- `features/lib/https-git-host/cgi.ts`: `http-backend` runs with `-c uploadpack.allowFilter=true` under both SHA-want policies.

## Task Commits

1. **Task 1: commit-pinned checkout end to end on real git** - `f5fa800` (feat)
2. **Task 2: the git port carries the pinned checkout** - `0388acd` (feat)
3. **Task 3: the git host honors blob filters; real-host refusals** - `bf5b106` (test)

**Plan metadata:** this SUMMARY commit (docs)

## Files Created/Modified

- `extensions/pi-claude-marketplace/platform/git-process.ts` - the `read-tree` operand rule, the `lazyFetch` flag, its acceptance rule, the environment, and the ssh change
- `extensions/pi-claude-marketplace/platform/git.ts` - `CommitPinClone`, `CloneOptions.commitPin`, `checkoutPinnedCommit`, `PinnedCommitCheckout`, `CheckoutPinnedCommitOptions`, and `RemoteRequest` with `read-tree`/`checkout` and `lazyFetch`
- `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts` - `GitOps.checkoutPinnedCommit`, `clone`'s `commitPin` option, the `DEFAULT_GIT_OPS` binding, and the header's primitive count
- `features/lib/https-git-host/cgi.ts` - `uploadpack.allowFilter=true` and the header note
- `test/platform/git-process.test.ts` - the operand row, lazy-fetch environment and ssh, the user's value kept, no lazy fetch without the flag, and the three refusals
- `test/platform/git.test.ts` - the commit-pin argv; the real-git checkout on `file://`; the stub-driven request sequence and every branch; and the filtering-host cases (lazy fetch, exit 129 twice, annotated tag object)
- `test/platform/git-ops-fake.ts`, `test/platform/git-ops-fake.test.ts`, `test/platform/git-ops-contract.ts`, `test/platform/system-git-ops.ts`, `test/orchestrators/marketplace/shared.test.ts` - the port member in the fake, the contract, the system binding, and the exact-reference case
- `test/architecture/https-git-host-cgi.test.ts` - the expected `http-backend` arguments

## Decisions Made

- A `head-refused` answer needs an `update-ref` that git ran and that exited with a code. A timeout, an abort, or a missing git propagates as git reported it, because none of them says anything about the id.
- `PinnedCommitCheckout` has no re-export from `orchestrators/marketplace/shared.ts` for now (the plan says "if an orchestrator needs the type"). No orchestrator names it yet, and an unused re-export fails fallow. 07-02 adds it with its first consumer.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A temporary fallow `ignoreExports` entry in the Task 1 commit**
- **Found during:** Task 1 (first commit attempt)
- **Issue:** The hook's `fallow dead-code` failed: `checkoutPinnedCommit`, `CheckoutPinnedCommitOptions`, and `PinnedCommitCheckout` had no production consumer until Task 2 binds them in `DEFAULT_GIT_OPS`. ESLint also reported `no-use-before-define` for `REF_ABSENT`.
- **Fix:** Task 1 added an `ignoreExports` entry for those three names to `.fallowrc.json`, and Task 2 removed it once `shared.ts` consumed them, so the plan leaves `.fallowrc.json` unchanged (the project convention for an export that only a later change consumes). The pinned-checkout block moved below `resolveRef`, next to `REF_ABSENT`.
- **Files modified:** `.fallowrc.json` (added in f5fa800, removed in 0388acd), `extensions/pi-claude-marketplace/platform/git.ts`
- **Verification:** `npm run fallow` and ESLint pass; the hook's `check:commit` passed on all three commits.
- **Committed in:** f5fa800, 0388acd

**2. [Rule 1 - Bug] `update-ref` failures that are not git's answer about the id propagate**
- **Found during:** Task 1
- **Issue:** The plan maps any `GitCommandError` from `update-ref` to `head-refused`. That answer would also cover a timeout, an abort, or a git that vanished, which then reads as "git would not point HEAD at this id".
- **Fix:** `head-refused` only when the error carries an exit code. Any other failure propagates.
- **Files modified:** `extensions/pi-claude-marketplace/platform/git.ts`, `test/platform/git.test.ts` ("a timed-out HEAD update propagates as git reported it")
- **Committed in:** f5fa800

**3. [Rule 3 - Blocking] Stub-driven branch cases and the `refused-input` cases moved into Task 1**
- **Found during:** Task 1
- **Issue:** The hook requires 100% direct coverage of `platform/git.ts` in the commit that changes it. The plan put the refusal cases in Task 3.
- **Fix:** Task 1 carries a scripted `GitProcess` case for every branch (the full request sequence, not-contained by empty output and by exit 129, head-refused with and without a cause, and the propagated timeout). It also carries the upper-case, short, and 41-digit `refused-input` rows, checked with `recordingGitProcess` over hermetic git, where no command runs. Task 3 adds the real-git refusals against the filtering host as planned.
- **Committed in:** f5fa800 (stubs and refused-input), bf5b106 (real-host cases)

**4. [Comment policy] No `E-P7-NN` or `Pitfall N` tokens in code comments**
- The plan asks for the evidence rows (E-P7-17, E-P7-15) and research pitfalls to be cited. Those IDs name a planning-phase research document, which `.agents/skills/typescript-style/rules/comments.md` forbids in comments and test titles. The comments state the facts instead ("`read-tree` accepts `--end-of-options`", "exit 129 ... never `git-too-old`") and cite D-SG-40, D-SG-13, and upstream `Bxn`/`bqo`.

**5. [Accuracy] The first real-host not-contained row is "a 40-digit id that names no commit here"**
- The plan's wording is "a commit no ref holds". A fresh whole-history clone holds only objects that refs reach, so a real commit that no ref holds cannot be in it. The row uses `MISSING_OID`, which git refuses with exit 129, the path the plan cites (E-P7-15). The empty-output not-contained branch is covered by the stub case.

---

**Total deviations:** 5 (2 blocking, 1 bug, 2 wording or policy)
**Impact on plan:** None changes a reason token, a failure kind, or a user-visible message. No caller outside the platform verbs and the port uses the new verb.

## Issues Encountered

- Discrimination check of the lazy-fetch case: with `lazyFetch: true` removed from the tree write, "a blob-filtered clone from a filtering host fetches the pinned commit's files during the tree write" fails with `warning: lazy fetching disabled; some objects may not be available` / `fatal: could not fetch 5804c29a... from promisor remote`. The file was restored.
- Tracer gate (Task 1, interactive, `end-of-phase`, automated verify only): the verify passed before the commit, and the hook's coverage run passed too. Tracer verified end to end, so the plan went on to the expansion tasks.

## Verification

- Task 1: `node --import scripts/isolated-pi-home.mjs --test test/platform/git-process.test.ts test/platform/git.test.ts`: 365 tests passed.
- Task 2: `... --test test/platform/git-ops-fake.test.ts test/platform/git.test.ts test/orchestrators/marketplace/shared.test.ts`: 266 tests passed.
- Task 3: `... --test test/architecture/https-git-host-cgi.test.ts test/platform/git.test.ts`: 171 tests passed. `npm run test:coverage:direct -- platform/git.ts platform/git-process.ts` exited 0 (100%).
- Cucumber: `node scripts/cucumber.mjs --profile adapter features/marketplace features/plugin`: 1577 scenarios (1577 passed), 18988 steps passed. Every request table those scenarios assert (for example, `features/marketplace/git-source.feature`, `url-source.feature`, `credentials.feature`, `plugin/github-transport.feature`, and `plugin/git-source.feature`) held unchanged. No clone before this plan asks for a filter, so allowing filters on the host changed no request.
- Plan-level: `check:static` and `test:unpaired` ran in the commit hook (`npm run check:commit`) of each commit and passed, the last one on the final tree `bf5b106`.
- Acceptance greps (base value, then final): `"read-tree"` in git-process.ts 0, then 3; `lazyFetch` in git-process.ts 0, then 6; `refs/marketplace-pin/` in git.ts 0, then 5; `checkoutPinnedCommit` in shared.ts 0, then 4; in system-git-ops.ts 0, then 2; the contract case name 0, then 2; `uploadpack.allowFilter=true` in cgi.ts 0, then 2; `allowFilter` in the architecture test 0, then 2.

## User Setup Required

None - no external service configuration required.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and the plan leaves no stub, skipped test, or unrun verify.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-07-01 (hex check before any git runs), T-07-02 (lazy fetch on the network lane only, local lane refuses the flag), and T-07-03 (`--upload-pack=git-upload-pack` on the pin-ref fetch) are mitigated as planned; no package changed (T-07-SC).

## Next Phase Readiness

- 07-02 can wire `marketplace add` to `clone({ commitPin })` and `gitOps.checkoutPinnedCommit`, mapping `not-contained` and `head-refused` to its refusals. It can add the `PinnedCommitCheckout` re-export with that first consumer.
- The D-SG-09 tag copy of a promisor clone (research Pitfall 8) can use the same `lazyFetch` flag on a network-lane `checkout`.

## Self-Check: PASSED

- Files: all 12 modified files exist; `.planning/phases/07-submodules-and-marketplace-pins/07-01-SUMMARY.md` written.
- Commits: f5fa800, 0388acd, and bf5b106 are ancestors of HEAD; `git rev-list --count 48d776ff..HEAD` = 3 before this SUMMARY commit.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-29*
