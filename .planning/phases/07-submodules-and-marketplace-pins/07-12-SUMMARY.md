---
phase: 07-submodules-and-marketplace-pins
plan: 12
subsystem: plugin-install
tags: [system-git, submodules, sha-pin, release-tags, lazy-fetch, d-sg-09, d-sg-39, d-sg-40]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-01)
    provides: "GitRequest.lazyFetch (network-lane checkout or read-tree only) and RemoteRequest's checkout subcommand"
  - phase: 07-submodules-and-marketplace-pins (07-02)
    provides: "isCommitIdRef and the commit-pinned marketplace add (whole-history clone, blob filter, refs/marketplace-pin/*)"
  - phase: 07-submodules-and-marketplace-pins (07-10, 07-11)
    provides: "runMarketplaceSubmoduleStep, the D-SG-39 marketplace submodule step"
provides:
  - "CheckoutOptions.lazyFetch and CheckoutOptions.auth (platform/git.ts), and the same fields on GitOps.checkout and the fake's checkout record"
  - "materializeMarketplaceTagClone: a commit-pinned github or url marketplace's tag copy fetches nothing and checks the tag out with lazy fetch and the host's bundle"
  - "materializeMarketplaceTagClone: a git marketplace's tag copy runs the marketplace submodule step in staging, before promotion"
  - "two TAGS-01 scenarios in features/plugin/install-dependencies.feature (D-SG-40, D-SG-39)"
affects: [07-13 add and install state catalog, 07-14 decision records (D-SG-09, D-SG-39, D-SG-40 rows)]

actuals:
  tokens: 11604
  tasks: 2
  commits: 2

plan_base: ddbe7874b72f73a5f71e702ea714dcd30875e3fc
plan_head_before: ddbe7874b72f73a5f71e702ea714dcd30875e3fc
plan_head_after: f29761a30967b7f0f2de5bf9a1f446e917662682

tech-stack:
  added: []
  patterns:
    - "A checkout option that moves one checkout to the network lane (lazyFetch), set only by the one caller whose clone may lack files"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/platform/git.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
    - test/platform/git.test.ts
    - test/platform/git-ops-fake.ts
    - test/platform/git-ops-fake.test.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - features/plugin/install-dependencies.feature

key-decisions:
  - "A lazy checkout reads the recorded origin after the D-SG-11 key drops, then runs `checkout -f --quiet <ref> --` through runRemote, so the D-SG-16 pair, GAUTH-04, the limit, and the abort signal apply as on every remote request"
  - "The commit-pinned tag copy reads the ref of the marketplace's stored source (isCommitIdRef), not the clone, so a pinned marketplace whose transport took no blob filter also checks out on the network lane; lazy fetch then fetches nothing"
  - "The submodule step runs after both git branches of the tag copy (the D-SG-09 fetch and the D-SG-40 lazy checkout), with the same bundle the copy built; a directory marketplace's copy runs none"
  - "The scenarios use a github marketplace: the clone key of a url marketplace includes the git host's random port, so its staged skill path is not stable"

requirements-completed: [SG-SUB-02, SG-PIN-01]

coverage:
  - id: D1
    description: "checkout with lazyFetch runs on the network lane and downloads the files a blob-filtered copy lacks; without it, the same checkout fails as git reports"
    requirement: SG-PIN-01
    verification:
      - kind: unit
        ref: "test/platform/git.test.ts#checkout with lazy fetch"
        status: pass
    human_judgment: false
  - id: D2
    description: "A constrained path-source dependency installs from a release tag of a marketplace pinned to a later commit"
    requirement: SG-PIN-01
    verification:
      - kind: e2e
        ref: "features/plugin/install-dependencies.feature#Installing a plugin installs its path-source dependency from a release tag of a marketplace pinned to a commit (TAGS-01, D-SG-40)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-40: real git checks an older tag of a blob-filtered marketplace clone pinned to a commit out of the copy, downloading its files"
        status: pass
    human_judgment: false
  - id: D3
    description: "A dependency that lives in a marketplace submodule installs from its release tag with that submodule's files and offers its skill after reload"
    requirement: SG-SUB-02
    verification:
      - kind: e2e
        ref: "features/plugin/install-dependencies.feature#Installing a plugin installs its path-source dependency from a release tag with the marketplace submodule it lives in (TAGS-01, D-SG-39)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-39, MA-9: a failed submodule fill of a tag copy sends the host's bundle, cleans staging, and rethrows"
        status: pass
    human_judgment: false

duration: 55min
completed: 2026-11-30
status: complete
---

# Phase 7 Plan 12: The release-tag copy of a pinned or submodule marketplace Summary

**The D-SG-09 tag copy of a marketplace now checks a commit-pinned marketplace's tag out with lazy fetch and the host's bundle, and runs the D-SG-39 marketplace submodule step, so a constrained dependency installs from a release tag of either kind of marketplace**

## Performance

- **Duration:** about 55 min
- **Started:** 2026-11-30T05:15:00Z (approximate)
- **Completed:** 2026-11-30T06:10:00Z
- **Tasks:** 2
- **Files modified:** 8
- **PLAN_BASE:** `ddbe7874b72f73a5f71e702ea714dcd30875e3fc`

## Accomplishments

- `checkout` has a lazy-fetch form. With `lazyFetch: true`, it drops the D-SG-11 keys as before, reads the recorded origin, and runs `checkout -f --quiet <ref> --` through `runRemote` with lazy fetch allowed, the D-SG-16 pair, the given bundle, the D-SG-13 limit, and the abort signal. Without it, the checkout is the same local-lane run as before. `GitOps.checkout` and the fake record the new fields.
- `materializeMarketplaceTagClone` has a commit-pinned branch. When the marketplace is a `github` or `url` source whose ref is a commit id, the copy runs no `fetchCommit` and checks the tag out with lazy fetch and the bundle that `resolveAuth` builds. Every other marketplace keeps its flow.
- After the checkout, the tag copy of a git marketplace runs `runMarketplaceSubmoduleStep` on the staging copy with the same bundle, inside the staging cleanup and before promotion. A directory marketplace's copy runs none.

## Task Commits

1. **Task 1: A constrained dependency installs from a release tag of a commit-pinned marketplace, end to end** - `f1df450` (fix)
2. **Task 2: A dependency that lives in a marketplace submodule installs from its release tag with that submodule** - `f29761a` (fix)

## Files Created/Modified

- `extensions/pi-claude-marketplace/platform/git.ts` - `CheckoutOptions.lazyFetch` and `auth`; the network-lane branch of `checkout`; the shared `CHECKOUT_OPTIONS`
- `extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts` - `GitOps.checkout` takes `lazyFetch` and `auth`
- `extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts` - `checkOutMarketplaceTagCopy` (directory, commit-pinned, and depth-1 branches, then the submodule step); JSDoc for D-SG-09, D-SG-39, D-SG-40
- `test/platform/git.test.ts` - `checkout with lazy fetch`: real git against the filtering `HttpsGitHost` (E-P7-14), the request argv, and the GAUTH-04 bundle mapping
- `test/platform/git-ops-fake.ts`, `test/platform/git-ops-fake.test.ts` - the checkout record keeps `lazyFetch` and the bundle by reference
- `test/orchestrators/plugin/clone-cache.test.ts` - the commit-pinned branches over a recording GitOps, a failed lazy checkout, a real-git tag copy of a blob-filtered pinned clone, and the submodule step for github, url, pinned, and directory marketplaces, with a failed fill
- `features/plugin/install-dependencies.feature` - two scenarios

## The new scenarios' request tables

These are the tables of the first green runs. They count requests from the `When` step.

**Installing a plugin installs its path-source dependency from a release tag of a marketplace pinned to a commit (TAGS-01, D-SG-40).** The first pair is the tag listing. The second pair is the lazy fetch of the tag's files during the checkout. No `fetch --depth 1` runs.

| method | path | status |
|--------|------|--------|
| GET | /acme/tools.git/info/refs?service=git-upload-pack | 200 |
| POST | /acme/tools.git/git-upload-pack | 200 |
| GET | /acme/tools.git/info/refs?service=git-upload-pack | 200 |
| POST | /acme/tools.git/git-upload-pack | 200 |

**Installing a plugin installs its path-source dependency from a release tag with the marketplace submodule it lives in (TAGS-01, D-SG-39).** The tag listing and the D-SG-09 one-commit fetch go to `tools`. Then the submodule step's depth-1 fill of `plugins/formatter` goes to `formatter`. git sends two fetches there, because the tag's gitlink is not the tip of `formatter`'s branch.

| method | path | status |
|--------|------|--------|
| GET | /acme/tools.git/info/refs?service=git-upload-pack | 200 |
| POST | /acme/tools.git/git-upload-pack | 200 |
| GET | /acme/tools.git/info/refs?service=git-upload-pack | 200 |
| POST | /acme/tools.git/git-upload-pack | 200 |
| POST | /acme/tools.git/git-upload-pack | 200 |
| GET | /acme/formatter.git/info/refs?service=git-upload-pack | 200 |
| POST | /acme/formatter.git/git-upload-pack | 200 |
| POST | /acme/formatter.git/git-upload-pack | 200 |
| GET | /acme/formatter.git/info/refs?service=git-upload-pack | 200 |
| POST | /acme/formatter.git/git-upload-pack | 200 |
| POST | /acme/formatter.git/git-upload-pack | 200 |

The reload in the second scenario prints the load-time `Reconcile pending` report. It shows `formatter@tools` skipped with `dependents constrain`, because `main` offers formatter 2.0.0 and `app` asks for `^1.0.0`. This is the existing convergence preview (APL-02), and the scenario compares it.

Every existing TAGS-01 scenario kept its request table: `features/plugin/install-dependencies.feature` (69 scenarios), `features/plugin/update-dependencies.feature`, and `features/marketplace/submodules.feature` pass unchanged under the adapter profile.

## RED evidence

Each RED was run locally. The hook runs typecheck and every architecture test, so RED and GREEN were committed together.

- **Task 1:** with the commit-pinned branch disabled (`remote.kind === "none" && ...`), the D-SG-40 scenario fails at its first result step. The install reports `severity: error`, `needs reload: false`, and `Some plugin operations have failed.`, because the local checkout of the copy cannot fetch the tag's files. Command: `node scripts/cucumber.mjs --profile adapter features/plugin/install-dependencies.feature --name 'pinned to a commit'`. The unit case `D-SG-40, E-P7-14: without lazy fetch, the same checkout fails as git reports it` records the git failure: `{ kind: "failed" }`, operation `checkout -f`, exit code 128.
- **Task 2:** before the submodule step was added, the D-SG-39 scenario fails at `the result lists these plugins`. `formatter@tools` installs with version `{tools revision formatter--v1.0.0}-a2d24516`, a hash version, because the tag copy's `plugins/formatter` directory is empty and holds no `plugin.json`. Command: `node scripts/cucumber.mjs --profile adapter features/plugin/install-dependencies.feature --name 'marketplace submodule it lives in'`.

## Verification

- `node --import scripts/isolated-pi-home.mjs --test test/platform/git.test.ts test/platform/git-ops-fake.test.ts test/orchestrators/plugin/clone-cache.test.ts` (with the session's git config removed): 382 tests pass after Task 1. `clone-cache.test.ts` alone: 158 tests pass after Task 2.
- `node scripts/cucumber.mjs --profile adapter features/plugin/install-dependencies.feature features/plugin/update-dependencies.feature features/marketplace/submodules.feature`: 100 scenarios pass.
- `node scripts/cucumber.mjs --profile adapter features/plugin features/marketplace`: 1611 scenarios pass. That covers the plan's `features/plugin` check.
- `npm run --silent test:coverage:direct -- --base ddbe7874b72f73a5f71e702ea714dcd30875e3fc`: exit 0.
- The commit hook ran `npm run check:commit` (check:static, test:unpaired, and direct coverage of the staged pairs) and passed on both commits. Task 1's commit stages test support (`test/platform/git-ops-fake.ts`), so its hook ran every pair.
- Acceptance greps: `lazyFetch` 1+ and `isCommitIdRef` 1+ in `clone-cache.ts`; `runMarketplaceSubmoduleStep` 1+ in `clone-cache.ts`; `D-SG-39` 1+ in `install-dependencies.feature`. All four counts were 0 at the base.
- Tracer gate (Task 1): the verify has only automated checks, and the mode is end-of-phase, so both verify commands ran again and passed before Task 2 started.

## Decisions Made

See `key-decisions` in the frontmatter. In short: the lazy checkout reuses `runRemote`, and the commit-pinned branch reads the stored source's ref. The submodule step follows both git branches of the copy. The scenarios use a github marketplace so that the clone key in the staged skill path stays stable.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The tag-copy recording helper takes an options object**
- **Found during:** Task 2
- **Issue:** The test helper `recordingTagCopyGitOps` took positional overrides (`fetchCommit`, then `checkout`). The submodule cases also need to replace `readSubmodulePaths`, `listIndexEntries`, and `updateSubmodules`.
- **Fix:** The helper now takes one `TagCopyGitOverrides` object and records the three submodule members too. By default, the index listing and the fill reject, so no case can reach a submodule remote by accident. The existing callers were updated.
- **Files modified:** test/orchestrators/plugin/clone-cache.test.ts
- **Committed in:** f29761a

**2. [Rule 1 - Bug] The default checkout of the recording helper stays on the local lane**
- **Found during:** Task 1
- **Issue:** The helper passed every checkout to `DEFAULT_GIT_OPS.checkout`. A lazy checkout from a commit-pinned case would then run on the network lane against the fixture's `github.com` origin.
- **Fix:** The default `localCheckout` passes only `dir`, `ref`, and `fromCopiedGitDir`. The fixture clones hold every object, so the cases stay offline. The real lazy download is covered by its own real-git case against `HttpsGitHost`.
- **Files modified:** test/orchestrators/plugin/clone-cache.test.ts
- **Committed in:** f1df450

**3. [Rule 2 - Missing check] The D-SG-39 scenario compares the reload's pending report**
- **Found during:** Task 2
- **Issue:** The plan's scenario ends with the reload and the skill check. The reload also prints the `Reconcile pending` report, and the After hook refuses a scenario that leaves result rows uncompared.
- **Fix:** The scenario states the report's fields and its one `dependents constrain` row.
- **Files modified:** features/plugin/install-dependencies.feature
- **Committed in:** f29761a

---

**Total deviations:** 3 auto-fixed (1 blocking, 1 bug, 1 missing check)
**Impact on plan:** Test-side only. Production code follows the plan as written.

## Issues Encountered

- The first Task 2 commit failed the hook's ESLint run. `@typescript-eslint/unbound-method` flagged a default parameter that held `DEFAULT_GIT_OPS.readSubmodulePaths` by reference. I wrapped it in an arrow function, and the second commit passed.
- The harness drops variables that a scenario does not name, so an environment-variable toggle could not disable the branch for the RED check. The RED check edited the condition in place for one run and then restored it.

## User Setup Required

None - no external service configuration required.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. Lazy fetch (T-07-29) is asked for only by the commit-pinned branch of the tag copy, on the network lane. Every other checkout stays on the local lane with `GIT_NO_LAZY_FETCH=1`. The copy works on a copy of `.git` in staging, and a failed checkout or submodule step removes staging before promotion (T-07-30). No package was added, removed, or upgraded (T-07-SC).

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`, and no stub, skipped test, or unrun verify was left.

## Next Phase Readiness

Ready for 07-13, which catalogs the add and install states. 07-14 can record two facts in the D-SG-09 and D-SG-40 rows. First, the tag copy of a commit-pinned marketplace checks out with lazy fetch and runs no fetch. Second, every git marketplace's tag copy runs the D-SG-39 submodule step.

## Self-Check: PASSED

- Every modified file in `key-files` exists, and the plan created none.
- The commits `f1df450` and `f29761a` are ancestors of HEAD.
- No file was deleted between the base and HEAD.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-30*
