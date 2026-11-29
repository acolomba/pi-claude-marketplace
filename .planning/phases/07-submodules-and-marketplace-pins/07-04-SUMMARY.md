---
phase: 07-submodules-and-marketplace-pins
plan: 04
subsystem: marketplace
tags: [system-git, sha-pin, marketplace-update, clone-swap, reserved-name, d-sg-40, d-sg-10]

requires:
  - phase: 07-submodules-and-marketplace-pins
    provides: "07-01: the commit-pin clone option and GitOps.checkoutPinnedCommit; 07-02: cloneMarketplaceCheckout, isCommitIdRef, and the pinned add"
provides:
  - "CloneSwapArgs.cloneShape (required): the re-clone makes each staging attempt through the caller's clone shape"
  - "RefreshPlans picks freshness, reclone, and cloneShape; marketplaceRefreshPlans gives cloneMarketplaceCheckout"
  - "mirrorRefreshPlans gives the plugin mirror's depth-1 clone shape"
  - "reservedShaRefRefusal and marketplaceSourceRef in domain/name.ts, chained into the add and refresh name refusals"
  - "four scenarios in features/marketplace/commit-pins.feature: the update re-clone, the PUP-2 sync, the apply ref move, the reserved name at a commit"
affects: [07-05 recursive plugin clone shape (replaces the mirror shape), 07-14 decisions record]

actuals:
  tokens: 7073
  tasks: 3
  commits: 3

plan_head_before: 67992e0ff6cf9d3a089fa19a0f75efab2251635f
plan_head_after: 75aec96aec12c7cb36c6d6e94680977a1124f6cc

tech-stack:
  added: []
  patterns:
    - "A swap that takes its clone shape from its caller, so each refresh path clones in the shape its add used"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
    - extensions/pi-claude-marketplace/domain/name.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts
    - test/orchestrators/marketplace/clone-swap.test.ts
    - test/orchestrators/marketplace/update.test.ts
    - test/domain/name.test.ts
    - features/marketplace/commit-pins.feature

key-decisions:
  - "The re-clone passes the bundle to the shape on an HTTPS attempt only, as the inline clone did, and the shape runs inside the attempt the transport loop retries"
  - "reservedShaRefRefusal reads the ref of a github or url source only (marketplaceSourceRef), as the plan says; a git-subdir source is not a marketplace source"
  - "A pinned re-clone that ends at the same commit reports skipped {up-to-date}, because the row status follows the manifest content (UXG-05), not the clone"

patterns-established:
  - "A refresh's clone shape lives in its plans (marketplaceRefreshPlans, mirrorRefreshPlans), so the PUP-2 sync gets it through the existing spread with no edit to update-flow.ts"

requirements-completed: [SG-PIN-01]

coverage:
  - id: D1
    description: "marketplace update of a commit-pinned marketplace whose checkout git cannot read re-clones it through the commit-pinned path and ends at the pinned commit"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Updating a marketplace pinned to a commit re-clones it at that commit when git cannot read its checkout"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/clone-swap.test.ts#D-SG-40: a stale checkout pinned to a commit is cloned again at that commit and asks the remote nothing"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/clone-swap.test.ts#D-SG-40, D-SG-10: a pinned re-clone whose commit no branch holds leaves the live checkout and removes its staging"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/update.test.ts#D-SG-10: a github source pinned to a commit other than HEAD is cloned again at that commit with no ls-remote"
        status: pass
    human_judgment: false
  - id: D2
    description: "plugin update of a plugin whose commit-pinned marketplace checkout git cannot read syncs the marketplace back to the pinned commit (PUP-2) and reads the pinned catalog"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Updating a plugin re-clones its marketplace at the pinned commit when git cannot read the marketplace checkout"
        status: pass
    human_judgment: false
  - id: D3
    description: "apply after the config's marketplace ref changes to another commit moves the checkout to that commit"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Applying a config whose marketplace ref names another commit moves the checkout to that commit"
        status: pass
    human_judgment: false
  - id: D4
    description: "a reserved marketplace name at a commit id is refused with Claude Code's sentence on add and on refresh, with no anthropics exception"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Adding a reserved marketplace name at a commit id is refused even from the anthropics organization"
        status: pass
      - kind: unit
        ref: "test/domain/name.test.ts#describe reservedShaRefRefusal, marketplaceSourceRef, addedMarketplaceNameRefusal D-SG-40 cases"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/update.test.ts#MKT-01 / D-SG-40: a refresh at a commit id from the anthropics organization refuses a reserved name and leaves the record unstamped"
        status: pass
    human_judgment: false

duration: 33min
completed: 2026-11-29
status: complete
---

# Phase 7 Plan 04: Commit-pinned refresh and reserved-name pin refusal Summary

**The D-SG-10 re-clone and swap now makes its staging clone through a caller-given clone shape, so `marketplace update`, the autoupdate pass, and `plugin update`'s PUP-2 sync re-clone a commit-pinned marketplace at its commit; a reserved official name pinned to a commit is refused with Claude Code's own sentence on add and on refresh.**

PLAN_BASE: `67992e0ff6cf9d3a089fa19a0f75efab2251635f`

## Performance

- **Duration:** 33 min
- **Started:** 2026-11-29T21:40:30Z
- **Completed:** 2026-11-29T22:13:29Z
- **Tasks:** 3
- **Files modified:** 8

## Accomplishments

- `CloneSwapArgs.cloneShape` (required, typed as `cloneMarketplaceCheckout`'s input). `cloneIntoStaging` calls it once per transport attempt with the staging directory, the attempt URL, the args' `ref`, and the bundle on an HTTPS attempt only. The retry, the ownership marker, the staging cleanup, and `refreshFailure` are unchanged. The full-SHA freshness rule is unchanged: a HEAD equal to the ref is current and asks the remote nothing.
- `RefreshPlans` is now `Pick<CloneSwapArgs, "freshness" | "reclone" | "cloneShape">`. `marketplaceRefreshPlans` gives `cloneShape: cloneMarketplaceCheckout`, so `update.ts` and `update-flow.ts` get it through their existing spread. `update-flow.ts` is not edited.
- `mirrorRefreshPlans` gives a shape that makes the same mirror clone as before (`ref` plus `singleBranch`, the bundle as given). 07-05 replaces it with the recursive plugin shape.
- `reservedShaRefRefusal(name, ref)` returns the locked sentence when the lower-cased name is reserved and the lower-cased ref is a commit id (`isCommitIdRef`). It makes no anthropics exception (upstream `Hpt`/`Gmt`, run as `PMs ?? Hpt` in `iir`/`Z_r`). `addedMarketplaceNameRefusal` and `update.ts`'s `refuseReservedRefreshName` chain it right after `reservedMarketplaceNameRefusal`, reading the ref through the new `marketplaceSourceRef` (github or url only).
- The apply scenario goes through 07-02's add path. A changed `ref` is a changed source (`samePlannedSource`), so apply re-adds the marketplace through `addMarketplaceToState` and `cloneMarketplaceCheckout`'s commit-pinned path. It does not go through the swap.

## Task Commits

1. **Task 1: re-clone a commit-pinned checkout at its commit (tracer)** - `9d61c7d` (feat)
2. **Task 2: the PUP-2 sync and the apply ref move scenarios** - `7c2bed4` (test)
3. **Task 3: refuse a reserved name pinned to a commit** - `75aec96` (feat)

## Files Created/Modified

- `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-swap.ts` - `cloneShape` on `CloneSwapArgs`, `RefreshPlans` with it, the shape in `marketplaceRefreshPlans` and `cloneIntoStaging`, and the updated JSDoc
- `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts` - the mirror clone shape in `mirrorRefreshPlans`
- `extensions/pi-claude-marketplace/domain/name.ts` - `reservedShaRefRefusal`, `marketplaceSourceRef`, and the add chain
- `extensions/pi-claude-marketplace/orchestrators/marketplace/update.ts` - the refresh chain
- `test/orchestrators/marketplace/clone-swap.test.ts` - `plainCloneShape` in `oneAttemptPlans` and `sshFirstPlans`, `remoteUrlRefreshPlans`, and three D-SG-40 cases (stale pinned checkout, current pinned checkout, failed pinned re-clone)
- `test/orchestrators/marketplace/update.test.ts` - the pinned refresh case asserts the pinned checkout, and a new refresh refusal case
- `test/domain/name.test.ts` - `describe("reservedShaRefRefusal")`, `describe("marketplaceSourceRef")`, and five `addedMarketplaceNameRefusal` cases
- `features/marketplace/commit-pins.feature` - the description and four new scenarios. This is the only feature file the plan edited.

## Decisions Made

- The shape gets `gitOps` from the swap's args, so a caller that wraps `gitOps` (the tests' recording ports, the transport loop) still records every call of the commit-pinned steps.
- I took the refresh case in `update.test.ts` as proof of the refresh refusal. A scenario would need an earlier release's record of a reserved name at a commit, because the add now refuses one.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The update test of a github source pinned to another commit asserted the branch-named re-clone**
- **Found during:** Task 1 (its verify runs `test/orchestrators/marketplace/update.test.ts`)
- **Issue:** "D-SG-10: a github source pinned to a commit other than HEAD is cloned again with no ls-remote" expected `(skipped) {up-to-date}`. With the pinned shape, the inner fake's `checkoutPinnedCommit` answered `not-contained`, because `createGitOps` never gave that fake the remote's commit.
- **Fix:** `createGitOps` passes its `remoteHead` to the inner fake. The case is now titled "...cloned again at that commit with no ls-remote", and it also asserts which commits went to `checkoutPinnedCommit` (`[]` and `[REMOTE_COMMIT]`).
- **Files modified:** test/orchestrators/marketplace/update.test.ts
- **Committed in:** 9d61c7d

**2. [Scenario shape] The update re-clone reads `skipped {up-to-date}`, not `updated`**
- **Found during:** Task 1 (first run)
- **Issue:** The plan says "the result reports the update". A row's status follows whether the manifest content changed (UXG-05). The re-clone ends at the same pinned commit, so the manifest is the same.
- **Fix:** Both refresh scenarios expect `skipped` / `up-to-date`. The re-clone is shown by the request table, which is the commit-pin clone (3 requests), the pin-ref fetch (2), and the read-tree lazy fetch (2), and by the plugin list, which shows only the pinned commit's plugins. On the base `clone-swap.ts`, both scenarios fail with `severity error`.

**3. [Addition] `marketplaceSourceRef` is exported from `domain/name.ts`**
- The add chain and the refresh chain both need "the ref of a github or url source". One small exported helper keeps the two chains the same. It has its own `describe` block, which covers all five source kinds it can see.

**4. [Comment policy] No "CONTEXT follow-up" token in code**
- `.agents/skills/typescript-style/rules/comments.md` forbids planning-artifact references, and 07-03 deviation 5 applied the same rule. The JSDoc cites MKT-01, D-SG-40, upstream `Z_r` (`z4s ?? Gmt`), and says that this sentence is the one refusal that D-SG-33's rewording leaves as upstream wrote it.

**5. [Acceptance baseline] The scenario-count grep's `HEAD=error:2` baseline**
- 07-02 had already created `features/marketplace/commit-pins.feature` with 4 scenarios, so PLAN_BASE gave 4, not an error. The final count is 8, which meets `EXPECT>=6`.

---

**Total deviations:** 5 (1 bug, 1 scenario shape, 1 addition, 2 policy or baseline notes)
**Impact on plan:** No locked sentence, reason token, or failure kind changed. The reserved-name sentence is upstream's, word for word. I checked it against the Claude Code strings dump.

## Issues Encountered

- Tracer gate (Task 1, automated verify only): the four unit files passed (662 tests), and the four feature files passed (111 scenarios). The verify passed before the commit, so the plan went on to the expansion tasks.
- TDD note: the plan is `type: execute` and has no `tdd="true"` task. Each task's tests went into the same commit as its code. I still ran each RED check locally:
  - Task 1: with the base `clone-swap.ts` written back temporarily (`git show <base>:<path>`), the update re-clone scenario failed at `Then the result has these fields` (`severity error`, `Some operations have failed.`). I then restored my version and checked it with `cmp`.
  - Task 2: on the same base file, the PUP-2 scenario failed. The apply scenario passed there, because it goes through 07-02's add path (the plan's flagged assumption). It fails without 07-02's commit-pinned add.
  - Task 3: with the add chain link deleted, the reserved-name scenario failed at `Then the result has these fields`. With the refresh chain link replaced by `undefined`, the refresh refusal unit case failed. I restored both files and checked them with `cmp`.
- Expected tables are the ones each scenario's first green run printed, checked against its title.

## Verification

- Task 1: `node --import scripts/isolated-pi-home.mjs --test test/orchestrators/marketplace/clone-swap.test.ts test/orchestrators/plugin/clone-cache.test.ts test/orchestrators/marketplace/update.test.ts test/orchestrators/plugin/update-flow.test.ts`: 662 tests, 0 failed. `node scripts/cucumber.mjs --profile adapter features/marketplace/commit-pins.feature features/marketplace/update.feature features/marketplace/url-source-update.feature features/marketplace/github-refresh.feature`: 111 scenarios passed.
- Task 2: `... --profile adapter features/marketplace/commit-pins.feature features/plugin/update.feature features/plugin/apply.feature`: 96 scenarios passed. `npm run --silent check:features` exited 0.
- Task 3: `... --test test/domain/name.test.ts test/orchestrators/marketplace/update.test.ts test/orchestrators/marketplace/add.test.ts`: 711 tests, 0 failed. `... --profile adapter features/marketplace/commit-pins.feature features/marketplace/reserved-name.feature`: 32 scenarios passed. `npm run --silent test:coverage:direct -- --base 67992e0ff6cf9d3a089fa19a0f75efab2251635f` exited 0.
- Plan-level: `check:static` ran in the commit hook (`npm run check:commit`) of all three commits and passed. The last run was on the final tree, `75aec96`. `node scripts/cucumber.mjs --profile adapter features/marketplace features/plugin`: 1584 scenarios passed (19088 steps), with no baseline failures in these directories. Every command ran with the session's injected git config removed.
- Acceptance greps (PLAN_BASE value, then final):
  - `cloneShape` in clone-swap.ts: 0, then 4.
  - `cloneShape` in clone-cache.ts: 0, then 2.
  - `cloneShape` in update-flow.ts: 0, then 0 (guard held).
  - Scenarios in commit-pins.feature: 4, then 8.
  - `which follow a branch or tag` in name.ts: 0, then 1.
  - `reservedShaRefRefusal` in update.ts: 0, then 2.
  - `which follow a branch or tag` in commit-pins.feature: 0, then 1.

## User Setup Required

None - no external service configuration required.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`. The plan leaves no stub, skipped test, or unrun verify.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-07-09 is mitigated: `reservedShaRefRefusal` refuses a reserved name at a commit id on add and on refresh, with no anthropics exception. The scenario checks that the scope records nothing, holds no checkout, and has no config file.
- T-07-10 is mitigated: the shape runs in staging. A failed pinned re-clone removes staging and leaves the live checkout ("D-SG-40, D-SG-10: a pinned re-clone whose commit no branch holds leaves the live checkout and removes its staging").
- T-07-SC holds: no package changed.

## Next Phase Readiness

- 07-05 can replace `mirrorRefreshPlans`' shape with the recursive plugin shape. Every swap caller already gives a shape.
- Every refresh path of a commit-pinned marketplace now ends at the pinned commit: `marketplace update`, autoupdate, the PUP-2 sync, and apply's re-add.

## Self-Check: PASSED

- Files: the 8 modified files exist, and this SUMMARY is written.
- Commits: 9d61c7d, 7c2bed4, and 75aec96 are ancestors of HEAD. `git rev-list --count 67992e0..HEAD` was 3 before this SUMMARY commit.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-29*
