---
phase: 07-submodules-and-marketplace-pins
plan: 03
subsystem: git
tags: [system-git, submodules, git-process, d-sg-36, d-sg-38, d-sg-39, d-sg-21, d-sg-01]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-01)
    provides: "the git process module's operand rules, runRemote, the read-tree rule, and the GitOps port with checkoutPinnedCommit"
provides:
  - "the submodule operand rule (paths after --), its literal pathspec variables, and the ls-files rule (platform/git-process.ts)"
  - "CloneOptions.recurseSubmodules (--recurse-submodules --shallow-submodules)"
  - "updateSubmodules (local lane, or network lane at depth 1 with no path, all, or a path list), listIndexEntries, readGitlinkCommit, IndexEntry, UpdateSubmodulesOptions (platform/git.ts)"
  - "gitHubSubmoduleInsteadOfPairs (shared/github-base-url.ts), carried by every request that fetches submodules"
  - "GitOps.updateSubmodules, listIndexEntries, readGitlinkCommit, and clone's recurseSubmodules, bound by reference in DEFAULT_GIT_OPS, with fake, contract cases, and systemGitOps bindings"
affects: [07-05 plugin copy fill, 07-07 submodule commit check, 07-10 marketplace submodule selection]

actuals:
  tokens: 17842
  tasks: 3
  commits: 3

plan_head_before: 5e7655c0e9c5cad4173fa8ca3eccb87a549a1e11
plan_head_after: 7b0ce3f
plan_base: 5e7655c0e9c5cad4173fa8ca3eccb87a549a1e11

tech-stack:
  added: []
  patterns:
    - "A subcommand rule may carry its own variables, set over the user's values in every spelling after the lane's and the ssh change's"
    - "A RemoteRequest may carry its own -c pairs and a fetchesSubmodules flag; runRemote orders the D-SG-16 pair, then the D-SG-21 submodule pairs it does not repeat, then the request's pairs"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/platform/git-process.ts
    - extensions/pi-claude-marketplace/platform/git.ts
    - extensions/pi-claude-marketplace/shared/github-base-url.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - test/platform/git-process.test.ts
    - test/platform/git.test.ts
    - test/shared/github-base-url.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/platform/git-ops-fake.ts
    - test/platform/git-ops-fake.test.ts
    - test/platform/git-ops-contract.ts
    - test/platform/system-git-ops.ts
    - test/integration/standalone-prune.test.ts

key-decisions:
  - "updateSubmodules with an empty path list runs no git: a network fill with no path would fill every submodule, the opposite of an empty selection"
  - "A commit-pin clone ignores recurseSubmodules (no submodule pairs, --no-recurse-submodules stays); the SHA path's submodule step runs separately"
  - "gitHubSubmoduleInsteadOfPairs has no URL to match first, so a recursive clone or network fill reads and checks the base variable even for a parent outside GitHub; an invalid base then throws InvalidGitHubBaseUrlError before git runs"
  - "submodule.recurse=false stays on every command, the submodule commands included; it blocks neither --recurse-submodules nor submodule update --recursive"

patterns-established:
  - "Submodule fixtures: .gitmodules written with git config -f, the gitlink added with update-index --cacheinfo 160000, relative ../<name>.git URLs served by HttpsGitHost, and a second commit in each repository so depth 1 is visibly shallow"
  - "A real-git case under the GitHub base override gives git an unreachable loopback https_proxy (no_proxy for the host), so a request the base misses fails on the machine"

requirements-completed: [SG-SUB-01, SG-SUB-02]

coverage:
  - id: D1
    description: "A recursive shallow clone fills a submodule and its nested submodule, each at depth 1; the argv swaps --no-recurse-submodules for --recurse-submodules --shallow-submodules after --depth 1"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-36: a recursive clone fills a submodule and its nested submodule, each at depth 1"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-36: a recursive clone swaps --no-recurse-submodules for the shallow recursive pair after --depth 1"
        status: pass
    human_judgment: false
  - id: D2
    description: "A local fill of a copied recursive clone (every index dropped) checks out every level with no request to the host; a copy whose module stores lack the commits fails locally as protocol-refused and the network fill then fills every level"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-36: a local fill of a copied recursive clone checks out every level with no request to the host"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-36: a local fill of a copy whose module stores lack the commits fails as protocol-refused, and the network fill then fills every level"
        status: pass
    human_judgment: false
  - id: D3
    description: "The selected network fill: a path list fills only the listed submodule and its nested one, all fills every submodule with submodule.active=., a glob character is a literal path, and an empty list runs nothing"
    requirement: SG-SUB-02
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-39: a path list fills the listed submodule and its nested one only"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-39: all fills every submodule"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-38: a path list entry with a glob character names a literal path, so it matches no submodule"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-36, D-SG-39, D-SG-13, D-PL8-24: sends each fill with its lane, the recorded origin, the limit, and the scope's signal"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every submodule command carries the D-SG-05/D-SG-38 pairs (submodule.recurse=false included), GIT_LFS_SKIP_SMUDGE, the ceiling, the four literal pathspec variables over the user's values, and on the network lane the batch-mode ssh command; paths follow --"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-36, D-SG-38: runs a local-lane submodule update with the literal pathspecs over the user's values"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#D-SG-36, D-SG-38, D-SG-39: runs a network-lane submodule update with its paths after --, the user's ssh in batch mode, and the literal pathspecs"
        status: pass
      - kind: unit
        ref: "test/platform/git-process.test.ts#SG-PRC-01, E7: places the operands of submodule after Pi's options"
        status: pass
    human_judgment: false
  - id: D5
    description: "listIndexEntries reads ls-files -s -z (gitlink 160000, link 120000, a newline path as written; a malformed answer fails); readGitlinkCommit reads HEAD:<path> with no peel and answers undefined for a path HEAD lacks"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-36, D-SG-39: lists a gitlink as 160000, a link as 120000, and a path with a newline as written"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#D-SG-36: reads the commit a parent records at a gitlink, which its own object store lacks"
        status: pass
      - kind: unit
        ref: "test/platform/git-ops-contract.ts#lists the index entries of a clone"
        status: pass
      - kind: unit
        ref: "test/platform/git-ops-contract.ts#answers undefined for a path HEAD does not hold"
        status: pass
    human_judgment: false
  - id: D6
    description: "The three GitOps members in production (DEFAULT_GIT_OPS by reference), the fake (call records, per-directory answers, per-lane failures), the contract, and systemGitOps"
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/shared.test.ts#DEFAULT_GIT_OPS exposes each platform git function the orchestrators call by exact reference"
        status: pass
      - kind: unit
        ref: "test/platform/git-ops-contract.ts#fills no submodule in a repository that has none"
        status: pass
      - kind: integration
        ref: "test/integration/standalone-prune.test.ts"
        status: pass
    human_judgment: false
  - id: D7
    description: "Under the GitHub base override, a recursive clone of a parent outside GitHub fills its absolute github.com submodule from the base; submodule requests carry the three spellings' pairs once, and every other request keeps its one pair"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#a recursive clone of a parent outside GitHub fills its absolute github.com submodule from the base"
        status: pass
      - kind: unit
        ref: "test/shared/github-base-url.test.ts#D-SG-21: gives one pair for each spelling GitHub shows while the variable is set"
        status: pass
    human_judgment: false

duration: 32min
completed: 2026-11-29
status: complete
---

# Phase 7 Plan 03: Submodule commands on system git Summary

**Pi's git surface now runs the submodule commands Claude Code runs, on Pi's hardened lanes: a recursive shallow clone, a no-network fill of a copied git directory's module stores with a depth-1 network fallback, the selected fill (`all` or a literal path list), the two index reads the commit check needs, and the GitHub base pairs for submodule URLs.**

PLAN_BASE=5e7655c0e9c5cad4173fa8ca3eccb87a549a1e11

## Performance

- **Duration:** 32 min
- **Started:** 2026-11-29T20:39:28Z
- **Completed:** 2026-11-29T21:11:04Z
- **Tasks:** 3
- **Files modified:** 13

## Accomplishments

- `platform/git-process.ts`: `submodule` joins `GitSubcommand` with a new `SEPARATOR_RULE` that puts operands after `--` (git's `submodule` refuses `--end-of-options`) and `ssh: true`. `SubcommandRule` gains optional `variables`. `gitEnvironment` sets them last, over the user's values in every spelling. `submodule` gets `GIT_LITERAL_PATHSPECS=1` and `GIT_GLOB_PATHSPECS`, `GIT_NOGLOB_PATHSPECS`, and `GIT_ICASE_PATHSPECS` set to `0` (upstream `GRt`). `ls-files` joins with `NO_OPERANDS_RULE`. A failure names `submodule update` or `ls-files -s`. The header now says that the `-c` pairs reach every submodule level and that `submodule.recurse=false` stays.
- `platform/git.ts`: with `CloneOptions.recurseSubmodules`, a clone passes `--depth 1 --recurse-submodules --shallow-submodules`. The clone doc now says that a recursive clone whose submodule fails keeps the superproject. `updateSubmodules` fills on the local lane (`submodule update --init --recursive`) or on the network lane at depth 1 through `runRemote` with the recorded origin. With no `select` it passes no path. `"all"` adds `submodule.active=.`. A path list goes after `--`, and an empty list runs nothing. `listIndexEntries` parses `ls-files -s -z`, and `readGitlinkCommit` reads `HEAD:<path>` with no peel. `RemoteRequest` gains request pairs and `fetchesSubmodules`.
- `shared/github-base-url.ts`: `gitHubSubmoduleInsteadOfPairs()` gives the base's pairs for `https://github.com/`, `git@github.com:`, and `ssh://git@github.com/`. A recursive clone and a network fill carry them after the request's own pair, never twice.
- `GitOps` gains the three members and `clone`'s `recurseSubmodules`, and `DEFAULT_GIT_OPS` binds them by reference. They are also in the fake, in three contract cases that both participants pass, and in `systemGitOps`.

## Task Commits

1. **Task 1: recursive shallow clone and no-network fill, end to end on real git** - `8a71f63` (feat)
2. **Task 2: index reads and the three submodule verbs on the git port** - `e451cc9` (feat)
3. **Task 3: GitHub submodule URLs follow the base override** - `7b0ce3f` (feat)

**Plan metadata:** this SUMMARY commit (docs)

## Files Created/Modified

- `extensions/pi-claude-marketplace/platform/git-process.ts` - the `submodule` and `ls-files` rules, `SEPARATOR_RULE`, `LITERAL_PATHSPECS`, subcommand variables in `gitEnvironment`, and header and operand comments
- `extensions/pi-claude-marketplace/platform/git.ts` - `recurseSubmodules`, `updateSubmodules`, `UpdateSubmodulesOptions`, `listIndexEntries`, `IndexEntry`, `readGitlinkCommit`, the submodule pairs in `runRemote`, and the corrected clone doc
- `extensions/pi-claude-marketplace/shared/github-base-url.ts` - `gitHubSubmoduleInsteadOfPairs` and a header sentence
- `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts` - the three `GitOps` members, `clone`'s option, the `DEFAULT_GIT_OPS` bindings, and the primitive count (ten)
- `test/platform/git-process.test.ts` - operand rows, the refusal row, the operation names, and the local-lane and network-lane env and argv
- `test/platform/git.test.ts` - the submodule fixture on `HttpsGitHost`, the recursive clone, local, fallback, selected, and literal-glob fills, the request shapes, the index reads (real and stubbed), and the base-pair cases
- `test/shared/github-base-url.test.ts` - set, unset or empty, and invalid base
- `test/platform/git-ops-fake.ts`, `test/platform/git-ops-fake.test.ts`, `test/platform/git-ops-contract.ts`, `test/platform/system-git-ops.ts`, `test/orchestrators/marketplace/shared.test.ts`, `test/integration/standalone-prune.test.ts` - the port members in the fake, the contract, the system binding, the exact-reference case, and the integration call record

## Decisions Made

- An empty path list runs no git. A network `submodule update` with no path fills every submodule, so passing the empty list through would invert the selection. Upstream's `H1o` likewise runs nothing for zero selected paths.
- A commit-pin clone ignores `recurseSubmodules`, as it ignores `ref`, `singleBranch`, and `noCheckout`. It carries no submodule pairs either.
- `gitHubSubmoduleInsteadOfPairs` reads the variable on every call. A submodule-fetching request of a non-GitHub parent therefore validates the base, and an invalid base throws `InvalidGitHubBaseUrlError` before git runs. This differs from GHB-04 for other requests, because any submodule URL could be a GitHub one.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A temporary fallow `ignoreExports` entry in the Task 1 commit**
- **Found during:** Task 1
- **Issue:** `updateSubmodules` and `UpdateSubmodulesOptions` had no production consumer until Task 2 binds them in `DEFAULT_GIT_OPS`, so the hook's `fallow dead-code` would fail.
- **Fix:** Task 1 added an `ignoreExports` entry for those two names, and Task 2 removed it (07-01's precedent). `.fallowrc.json` ends identical to the base (`git diff 5e7655c..HEAD -- .fallowrc.json` is empty).
- **Committed in:** 8a71f63 (added), e451cc9 (removed)

**2. [Rule 2 - Correctness] An empty selection fills nothing**
- **Found during:** Task 1
- **Issue:** The plan's path-list form would pass no operand for `[]`, and git then fills every submodule.
- **Fix:** `updateSubmodules` returns before any git run for an empty list. The request-shape case asserts no request.
- **Committed in:** 8a71f63

**3. [Rule 3 - Blocking] The integration prune test's call record**
- **Found during:** Task 2
- **Issue:** `test/integration/standalone-prune.test.ts`, which the plan does not list, deep-equals the fake's whole call record (the wave-1 gate lesson).
- **Fix:** Both records list `updateSubmodules`, `listIndexEntries`, and `readGitlinkCommit`. Ran it directly: passed.
- **Committed in:** e451cc9

**4. [Acceptance grep proxy] `grep -c '"submodule"' git-process.ts` is 1, expected at least 2**
- The `GitSubcommand` member is `| "submodule"` (line 169). The rule is the unquoted key `submodule: { operands: SEPARATOR_RULE, ssh: true, variables: LITERAL_PATHSPECS }` (line 450), as `clone`, `fetch`, and `config` are in the same table. Quoting it only to satisfy the grep would break the table's own style. `grep -cE '"submodule"|^  submodule:'` gives 2. Every other acceptance grep meets its expectation.

**5. [Comment policy] No `E-P7-NN`, `Pitfall N`, or `research A5` tokens in code comments**
- `.agents/skills/typescript-style/rules/comments.md` forbids planning-process IDs in comments and test titles. So the comments state the facts ("`submodule` refuses `--end-of-options`", "a recursive clone whose submodule fails keeps the superproject") and cite D-SG-21, D-SG-36, D-SG-38, D-SG-39, and upstream `GHi`, `GRt`, `H1o`, `nqt`, `o9e`. The same rule applied in 07-01.

**6. [Test safety] An unreachable loopback proxy guards the real base-override case**
- `hermeticGitEnvironment` passes no proxy, so a rewrite that misses would make git try the real github.com. The case gives git `https_proxy=http://127.0.0.1:9` and `no_proxy=127.0.0.1`, so such a request fails on the machine. The discrimination run below shows exactly that.

---

**Total deviations:** 6 (2 blocking, 1 correctness, 3 wording, policy, or test safety)
**Impact on plan:** No reason token, failure kind, or user-visible message changed. No production caller uses the new verbs yet, which is as planned.

## Issues Encountered

- Discrimination checks: with `variables: LITERAL_PATHSPECS` removed from the `submodule` rule, "a path list entry with a glob character names a literal path" failed with `Missing expected rejection`, because `libs/*` filled `libs/sub`. With the submodule pairs turned off in `runRemote`, the real base-override case failed with `kind: 'network'`, and git's stderr showed `https://github.com/acme/sub.git` stopping at `127.0.0.1 port 9`. Both changes were reverted.
- In my first `listIndexEntries` draft, an answer with no NUL at all read as an empty index. I fixed it before the commit (the trailing text is checked before any record), and the "an answer that does not end with NUL" row covers it.
- TDD note: the plan is `type: execute`, with no `tdd="true"` task. Each task's tests went into the same commit as its code, as the hook needs typecheck and 100% direct coverage.
- Tracer gate (Task 1, interactive, `end-of-phase`, automated verify only): the verify passed before the commit, and the hook's coverage run passed too. The plan then went on to the expansion tasks.
- No cucumber run: no production caller or request table changes in this plan. The wave gate runs `npm run check`.

## Verification

- Task 1: `node --import scripts/isolated-pi-home.mjs --test test/platform/git-process.test.ts test/platform/git.test.ts`: 226 and 158 tests passed.
- Task 2: `... --test test/platform/git-process.test.ts test/platform/git.test.ts test/platform/git-ops-fake.test.ts test/orchestrators/marketplace/shared.test.ts test/integration/standalone-prune.test.ts`: 523 passed.
- Task 3: `... --test test/shared/github-base-url.test.ts test/platform/git.test.ts`: 280 passed. `npm run --silent test:coverage:direct -- platform/git.ts platform/git-process.ts shared/github-base-url.ts` exited 0 (100%).
- Plan-level: `check:static` and `test:unpaired` ran in the commit hook (`npm run check:commit`) of each commit and passed, the last on the final tree `7b0ce3f`. Every verify ran with the session's injected git config removed.
- Acceptance greps (base value, then final): `"submodule"` in git-process.ts 0, then 1 (see deviation 4); `GIT_LITERAL_PATHSPECS` 0, then 1; `shallow-submodules` in git.ts 0, then 3; `"ls-files"` 0, then 2; `updateSubmodules` in shared.ts 0, then 4; `listIndexEntries` in system-git-ops.ts 0, then 2; the contract case name 0, then 2; `gitHubSubmoduleInsteadOfPairs` in github-base-url.ts 0, then 1, and in git.ts 0, then 3.

## User Setup Required

None - no external service configuration required.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and it leaves no stub, skipped test, or unrun verify.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-07-06: submodule paths follow `--` with `GIT_LITERAL_PATHSPECS=1` (the literal-glob case proves it on real git). T-07-07: the D-SG-05 pairs ride every submodule command, and the local fill names no transport. T-07-08: submodule requests carry the base pairs for GitHub's three spellings. T-07-SC: no package changed. No `protocol.file.allow` override was added, and Pi reads no `.gitmodules` URL.

## Next Phase Readiness

- 07-05 can fill a plugin copy with `gitOps.updateSubmodules({ lane: "local" })`. It falls back to `{ lane: "network", auth }` on `protocol-refused` and removes its staging directory on any failure of a recursive clone.
- 07-07 can walk gitlinks with `listIndexEntries` (mode `160000`) and compare `readGitlinkCommit` with each submodule's own `resolveRef` of HEAD.
- 07-10 can run the selected marketplace fill with `select: "all"` or a path list. Its own caller decides that zero selected paths run nothing; the verb also runs nothing for `[]`.

## Self-Check: PASSED

- Files: all 13 modified files exist; this SUMMARY is written.
- Commits: 8a71f63, e451cc9, and 7b0ce3f are ancestors of HEAD; `git rev-list --count 5e7655c..HEAD` = 3 before this SUMMARY commit.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-29*
