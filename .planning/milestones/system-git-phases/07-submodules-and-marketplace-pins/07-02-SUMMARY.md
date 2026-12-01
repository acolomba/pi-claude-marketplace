---
phase: 07-submodules-and-marketplace-pins
plan: 02
subsystem: marketplace
tags: [system-git, sha-pin, marketplace-add, d-sg-40, d-sg-33, network-seams]

requires:
  - phase: 07-submodules-and-marketplace-pins
    provides: "07-01: the commit-pin clone option and GitOps.checkoutPinnedCommit with its three answers, and the fake's pinnedCheckoutAnswer"
provides:
  - "domain/commit-pin.ts: isCommitIdRef (upstream KL) and acceptsBlobFilter (upstream uTs over Ae)"
  - "orchestrators/marketplace/clone-shape.ts: cloneMarketplaceCheckout, the one clone shape of a marketplace attempt (NETWORK_SEAMS)"
  - "RepositoryRefusedError (abstract base) and MarketplaceCommitRefusedError (not-contained | not-a-commit)"
  - "a classifyGitFailure rung: not-contained reads source missing, not-a-commit reads unsupported source"
  - "marketplace add at a commit id: whole-history clone, pinned checkout, refusals rendered on the row's cause line"
  - "features/marketplace/commit-pins.feature"
affects: [07-04 SHA-path refresh (re-clone and swap take cloneMarketplaceCheckout), 07-14 decisions record]

actuals:
  tokens: 13277
  tasks: 2
  commits: 2

plan_head_before: 5e7655c0e9c5cad4173fa8ca3eccb87a549a1e11
plan_head_after: 8de9fd8cbec32cbe17a4f46418c130b0b4303b88

tech-stack:
  added: []
  patterns:
    - "An abstract error base (RepositoryRefusedError) that only its subclasses build, so the add and the classifier can name the whole refusal family"
    - "One clone-shape function that the transport attempt calls, so a retried attempt repeats the commit-pinned steps"

key-files:
  created:
    - extensions/pi-claude-marketplace/domain/commit-pin.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/clone-shape.ts
    - test/domain/commit-pin.test.ts
    - test/orchestrators/marketplace/clone-shape.test.ts
    - features/marketplace/commit-pins.feature
  modified:
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
    - eslint.config.js
    - test/shared/errors.test.ts
    - test/shared/git-failure-classifiers.test.ts
    - test/orchestrators/marketplace/add.test.ts
    - features/marketplace/url-source.feature

key-decisions:
  - "acceptsBlobFilter ports upstream's transport reader exactly: a <helper>:: prefix names its helper, a scheme:// prefix is compared as written (HTTPS:// gets no filter), git+ssh and ssh+git read as ssh, and anything else is the scp form unless it has no colon, a slash before the colon, or (on Windows) a drive letter"
  - "A not-contained refusal reads source missing and not-a-commit reads unsupported source on every surface, through the one classifier rung (Claude's call under D-PL7-01, recorded for 07-14)"
  - "The commit-pin clone and checkout get the attempt's auth bundle only on an HTTPS attempt, as the plain clone does"

patterns-established:
  - "A RepositoryRefusedError is returned as it is by unwrapAddError and shows its cause line, so git's error stays its cause and follows the refusal on the row"

requirements-completed: [SG-PIN-01]

coverage:
  - id: D1
    description: "marketplace add of a url or github source at a full lower-case commit id checks out that commit, so the marketplace lists only the plugins of that commit"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Adding a marketplace whose ref is a commit id checks out that commit"
        status: pass
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Adding a github marketplace whose ref is a commit id checks out that commit and names its clone transport"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/add.test.ts#SG-PIN-01: an add of a lower-case commit id ref clones the whole history and checks the commit out"
        status: pass
    human_judgment: false
  - id: D2
    description: "marketplace update of a marketplace pinned to a commit its checkout holds sends no request to the git host"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Updating a marketplace pinned to a commit asks the git host nothing"
        status: pass
    human_judgment: false
  - id: D3
    description: "the clone shape: plain depth-1 clone for no ref or a branch ref; commit-pin clone (blob filter for https, not for http) and pinned checkout for a commit id; not-contained and head-refused become MarketplaceCommitRefusedError"
    requirement: SG-PIN-01
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/clone-shape.test.ts"
        status: pass
      - kind: unit
        ref: "test/domain/commit-pin.test.ts"
        status: pass
      - kind: unit
        ref: "test/shared/errors.test.ts#MarketplaceCommitRefusedError"
        status: pass
    human_judgment: false
  - id: D4
    description: "a commit no branch or tag holds fails the add as {source missing} with the refusal on the cause line, records nothing, and leaves no checkout; an id git refuses fails as {unsupported source} with the refusal and git's typed line; neither standalone add rethrows"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/marketplace/commit-pins.feature#Adding a marketplace whose ref is a commit id that no branch or tag holds is refused"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/add.test.ts#SG-PIN-01: an add of a commit no branch or tag holds renders {source missing} with the refusal on its cause line and records nothing"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/add.test.ts#SG-PIN-01: an add of a commit id git refuses renders {unsupported source} with the refusal and git's typed line"
        status: pass
    human_judgment: false
  - id: D5
    description: "the shared classifier reads both refusals under the add, plugin, and refresh rules, and behind a cleanup leak"
    verification:
      - kind: unit
        ref: "test/shared/git-failure-classifiers.test.ts#D-SG-40"
        status: pass
    human_judgment: false

duration: 25min
completed: 2026-11-29
status: complete
---

# Phase 7 Plan 02: Marketplace add at a commit id Summary

**`marketplace add` of a url or github source whose ref is a full lower-case commit id now takes Claude Code's commit-pinned path inside each transport attempt, and ends at that commit. A commit no branch or tag holds fails as `{source missing}`. An id git refuses fails as `{unsupported source}`. Each refusal shows its reworded sentence on the row's cause line, and the shared classifier gives every surface the same reason.**

PLAN_BASE=5e7655c0e9c5cad4173fa8ca3eccb87a549a1e11

## Performance

- **Duration:** 25 min
- **Started:** 2026-11-29T20:39:37Z
- **Completed:** 2026-11-29T21:03:40Z
- **Tasks:** 2
- **Files modified:** 13

## Accomplishments

- `domain/commit-pin.ts`: `isCommitIdRef` (40 or 64 lower-case hex digits, upstream `KL`) and `acceptsBlobFilter(url, platform = process.platform)`, a port of upstream's transport reader (`uTs` over `Ae`). `add.ts`'s `isCapitalLetterCommitRef` uses `isCommitIdRef`, the private `LOWER_CASE_COMMIT_ID_RE` is gone, and the S5c comment says that a lower-case commit id takes the commit-pinned path.
- `orchestrators/marketplace/clone-shape.ts` (new, in `NETWORK_SEAMS` with the comment `D-SG-40: clones a marketplace attempt in its plain or commit-pinned shape.`): `cloneMarketplaceCheckout({ gitOps, dir, url, ref?, auth? })`. A commit-id ref calls `gitOps.clone` with `commitPin: { blobFilter: acceptsBlobFilter(url) }`, then `gitOps.checkoutPinnedCommit`. `not-contained` throws `MarketplaceCommitRefusedError("not-contained")`, and `head-refused` throws `"not-a-commit"` with git's error as the cause when there is one. Any other ref, or none, makes the same `clone` call as before (`ref` plus `singleBranch: true`).
- `add.ts` `gitStagingSteps`: the transport attempt calls `cloneMarketplaceCheckout` with the attempt URL, `source.ref`, and the auth bundle on an HTTPS attempt only. So the commit-pinned steps run inside the attempt that `cloneOverGitHubTransports` retries, and the ownership marker is still written after them.
- `shared/errors.ts`: `RepositoryRefusedError` (abstract, "a clone git made that this extension refuses to use") and `MarketplaceCommitRefusedError` with readonly `refusal` and `sha`, `{ cause }` passed on, and the two locked messages verbatim.
- `classifyGitFailure` gains a rung before the `GitCommandError` rung: `not-contained` reads `source missing`, and `not-a-commit` reads `unsupported source`. The header comment and the doc ladder list it.
- `add.ts`: `unwrapAddError` returns a `RepositoryRefusedError` as it is, so its git cause never replaces it. `showsAddCause` holds for it, so the row's cause line shows the refusal, and for `not-a-commit` also git's typed line and output. Both JSDocs are updated.
- `features/marketplace/commit-pins.feature` (new): adding at a commit id for the url kind and for the github kind (through the GitHub base override, with its clone note), an update of a pinned marketplace that asks the git host nothing (`skipped` / `up-to-date`), and the moved scenario "Adding a marketplace whose ref is a commit id that no branch or tag holds is refused".

## Task Commits

1. **Task 1: Adding a marketplace at a commit id ends at that commit, end to end** - `be32d27` (feat)
2. **Task 2: A refused commit id fails the add with the reason every surface reads, and the add renders its row** - `8de9fd8` (feat)

**Plan metadata:** this SUMMARY commit (docs)

## Files Created/Modified

- `extensions/pi-claude-marketplace/domain/commit-pin.ts` - `isCommitIdRef`, `acceptsBlobFilter`
- `extensions/pi-claude-marketplace/orchestrators/marketplace/clone-shape.ts` - `cloneMarketplaceCheckout`
- `extensions/pi-claude-marketplace/shared/errors.ts` - `RepositoryRefusedError`, `MarketplaceCommitRefusedError`
- `extensions/pi-claude-marketplace/shared/git-failure-classifiers.ts` - the refusal rung and its docs
- `extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts` - the clone-shape call, `isCommitIdRef`, `unwrapAddError`, `showsAddCause`, and their comments
- `eslint.config.js` - `clone-shape.ts` in `NETWORK_SEAMS`
- `test/domain/commit-pin.test.ts`, `test/orchestrators/marketplace/clone-shape.test.ts` - new pairs, 100% direct coverage
- `test/shared/errors.test.ts`, `test/shared/git-failure-classifiers.test.ts`, `test/orchestrators/marketplace/add.test.ts` - the new cases (the add test's `createGitOps` helper takes `remoteRefs` and `pinnedCheckoutAnswer` and returns the fake's `checkoutPinnedCommit` calls beside `state`)
- `features/marketplace/commit-pins.feature` (created), `features/marketplace/url-source.feature` (the lower-case commit id scenario removed) - every feature file this plan edited

## Decisions Made

- Reasons (D-PL7-01, Claude's call, recorded for 07-14): a commit no branch or tag holds is `source missing`, as `pin-mismatch` is. A HEAD that does not read the id after `update-ref` shares the `not-a-commit` refusal and its `unsupported source` reason with the `update-ref` failure that the CONTEXT follow-up names.
- `acceptsBlobFilter` compares the scheme as written, as upstream does, so `HTTPS://` gets no filter. On Windows a drive path such as `C:\x` is a local path. The platform is a defaulted parameter, so the tests cover both branches without touching a global.
- `clone-shape.ts` builds no message of its own and writes no debug line, so `CREDENTIAL_LEAK_TARGETS` gets no entry. It only calls the injected `gitOps` and throws `MarketplaceCommitRefusedError`, whose text holds only the commit id.
- `PinnedCommitCheckout` still has no re-export from `orchestrators/marketplace/shared.ts`. `clone-shape.ts` reads the answer through the `GitOps` interface and never names the type, so an unused re-export would fail fallow.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] A temporary fallow `ignoreExports` entry in the Task 1 commit**
- **Found during:** Task 1 (first commit attempt)
- **Issue:** The hook's `fallow dead-code` reported `RepositoryRefusedError` as an unused export, because its production consumer (`add.ts`'s `unwrapAddError` and `showsAddCause`) lands in Task 2. With the export dropped, fallow reports a private type leak instead, because the exported `MarketplaceCommitRefusedError` extends it.
- **Fix:** Task 1 added `{ file: shared/errors.ts, exports: ["RepositoryRefusedError"] }` to `.fallowrc.json` `ignoreExports`, the project convention for an export that a later change consumes (as 07-01 did). Task 2 removed it when `add.ts` imported the class, so the plan leaves `.fallowrc.json` unchanged against PLAN_BASE.
- **Files modified:** `.fallowrc.json` (added in be32d27, removed in 8de9fd8)
- **Verification:** `npm run fallow` passes. The hook's `check:commit` passed on both commits.

**2. [Rule 1 - Bug] The add test that pinned the old missing-ref failure replaced in Task 1**
- **Found during:** Task 1
- **Issue:** `test/orchestrators/marketplace/add.test.ts` "SG-TRN-02: an add of a lower-case commit id ref reaches the clone and fails as source missing" asserted the old `--branch=<sha>` clone. The new shape sends no `ref` to `clone`, so the case failed.
- **Fix:** Replaced it with "SG-PIN-01: an add of a lower-case commit id ref clones the whole history and checks the commit out". It asserts the added outcome, the commit-pin clone call (`blobFilter: true`, no `ref`, no `singleBranch`), the pinned checkout of the id, and the recorded marketplace.
- **Committed in:** be32d27

**3. [Scenario shape] Two outlines for the add, not one**
- **Found during:** Task 1 (first cucumber run)
- **Issue:** The plan asks for one Scenario Outline over the url and github kinds. The github row's marketplace record has `clone note` and `clone url` fields that the url row lacks, and `recordTable` drops a stated column that no record has. So one table cannot state both rows. The harness also refuses a scenario that compares none of the add's rows.
- **Fix:** Following `features/marketplace/add.feature`, the url kind has its own `@url` Outline, and the github kind has an `@github` Outline whose title adds "and names its clone transport" and whose table carries `via-https` and `https://github.com/acme/tools.git`. Both outlines have the same steps and the same request table: GET/POST/POST for the clone, GET/POST for the pin-ref fetch, and GET/POST for the read-tree lazy fetch. The scenarios also check the recorded source (`<source>#{tools commit first}`), and the plugin list shows only `demo`.
- **Committed in:** be32d27

**4. [Order] Task 1's commit leaves the old url-source scenario failing until Task 2**
- The plan moves the url-source scenario in Task 2. After Task 1, "Adding a url marketplace whose ref is a lower-case commit id fails as a missing ref" no longer held, because the add now fails on the pinned checkout instead of on `--branch`. The commit hook runs no cucumber, so the Task 1 commit passed. Task 2 moved the scenario, and the full `features/marketplace` run passed on the final tree.

---

**Total deviations:** 4 (1 blocking, 1 bug, 2 scenario shape or order)
**Impact on plan:** No reason token, failure kind, or locked sentence changed. The scenario split follows the existing feature-file convention.

## Issues Encountered

- Tracer gate (Task 1, `end-of-phase`, automated verify only): the four unit files passed (463 tests), and `features/marketplace/commit-pins.feature` passed (3 scenarios at that point). The tracer was verified end to end, so the plan went on to Task 2.
- No locked sentence needed a change. Both `MarketplaceCommitRefusedError` messages are the plan's table text, pinned exactly by `test/shared/errors.test.ts`, by the add row tests, and by the moved scenario's cause chain.
- Discrimination: the new add scenarios cannot pass on PLAN_BASE, because the scenario this plan moved recorded what PLAN_BASE does with a lower-case commit id: it fails as `{source missing}` with `remote-ref-missing` from `clone --depth --branch=<sha>`. I did not run them against PLAN_BASE separately. The update scenario needs a pinned add to succeed first, which PLAN_BASE cannot do.

## Verification

- Task 1: `node --import scripts/isolated-pi-home.mjs --test test/domain/commit-pin.test.ts test/orchestrators/marketplace/clone-shape.test.ts test/shared/errors.test.ts test/orchestrators/marketplace/add.test.ts`: 463 tests passed. `node scripts/cucumber.mjs --profile adapter features/marketplace/commit-pins.feature`: 3 scenarios passed.
- Task 2: `... --test test/shared/git-failure-classifiers.test.ts test/orchestrators/marketplace/add.test.ts`: 366 tests passed. `node scripts/cucumber.mjs --profile adapter features/marketplace`: 619 scenarios (619 passed), 6646 steps. `npm run --silent test:coverage:direct -- --base 5e7655c0e9c5cad4173fa8ca3eccb87a549a1e11` exited 0. `npm run --silent check:features` exited 0.
- Plan-level: `check:static` ran in the commit hook (`npm run check:commit`) of both commits and passed. That covers the new seam in `NETWORK_SEAMS`, fallow with no unused export, and the feature-file check. The last run was on the final tree, `8de9fd8`. All commands ran with the session's injected git config removed.
- Acceptance greps (PLAN_BASE value, then final): `orchestrators/marketplace/clone-shape.ts` in eslint.config.js 0, then 1; `class MarketplaceCommitRefusedError` in errors.ts 0, then 1; `LOWER_CASE_COMMIT_ID_RE` in add.ts 3, then 0; `Feature: Marketplace commit pins` (no file), then 1; `fails as a missing ref` in url-source.feature 1, then 0; `MarketplaceCommitRefusedError` in git-failure-classifiers.ts 0, then 4; `RepositoryRefusedError` in add.ts 0, then 5.

## User Setup Required

None - no external service configuration required.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and the plan leaves no stub, skipped test, or unrun verify.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-07-04 is mitigated: a commit no branch or tag holds is refused as `not-contained` before HEAD moves, and the add records nothing and leaves no checkout (the moved scenario checks the record, the checkout, and the config file). T-07-05 is mitigated: a `head-refused` answer, from `update-ref --no-deref` or a HEAD that reads another value, fails the add as `not-a-commit`. No package changed (T-07-SC).

## Next Phase Readiness

- 07-04 can give the D-SG-10 re-clone and swap the same shape by calling `cloneMarketplaceCheckout` from `clone-swap.ts`'s attempt. `checkFreshness` already treats a pinned checkout at its id as current with no network, as the update scenario shows.
- The refusal rung is in the shared classifier, so the refresh, apply, import, and autoupdate surfaces read the same reasons once they reach the shape.

## Self-Check: PASSED

- Files: the 5 created and 8 modified files exist, and this SUMMARY is written.
- Commits: be32d27 and 8de9fd8 are ancestors of HEAD. `git rev-list --count 5e7655c0..HEAD` was 2 before this SUMMARY commit.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-29*
