---
phase: 07-submodules-and-marketplace-pins
plan: 06
subsystem: git
tags: [system-git, submodules, plugin-mirror, nfr-5, d-sg-36, d-sg-10, ghb-04]

requires:
  - phase: 07-submodules-and-marketplace-pins (07-03)
    provides: "CloneOptions.recurseSubmodules, updateSubmodules, gitHubSubmoduleInsteadOfPairs"
  - phase: 07-submodules-and-marketplace-pins (07-04)
    provides: "CloneSwapArgs.cloneShape and the placeholder mirrorRefreshPlans shape"
  - phase: 07-submodules-and-marketplace-pins (07-05)
    provides: "the per-commit copy fill (local lane, then network fallback), sourceWantsSubmodules, the -submodules copy key"
provides:
  - "a recursive, shallow plugin mirror for github and url sources, on the cold clone and on the D-SG-10 re-clone (mirrorCloneShape)"
  - "materializeOrRefreshPluginMirror's required submodules argument; mirrorRefreshPlans(transport, submodules)"
  - "fetch and info --fetch refresh a mirror with its submodules (sourceWantsSubmodules, now exported)"
  - "gitHubSubmoduleInsteadOfPairs(url): an invalid base gives a request outside GitHub no pair (GHB-04)"
  - "harness: a later 'holds these skills' statement publishes a new skill revision; a mirror submodules step; an earlier-version mirror writer"
affects: [07-07 submodule commit check, 07-14 NFR-5 amendment]

actuals:
  tokens: 17800
  tasks: 3
  commits: 4

plan_head_before: 304104782bc15d0b5990d92c9d7380ab0b9c9e94
plan_head_after: 3eb8bf86f746f06fda24620668a2f286ad215942
plan_base: 304104782bc15d0b5990d92c9d7380ab0b9c9e94

tech-stack:
  added: []
  patterns:
    - "One clone-shape factory (mirrorCloneShape) serves both the cold mirror clone and every swap re-clone attempt"
    - "A scenario that cannot tell two network paths apart by its request table also reads the mirror's submodules (git submodule status --recursive)"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-cache.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/shared/github-base-url.ts
    - extensions/pi-claude-marketplace/platform/git.ts
    - test/orchestrators/plugin/clone-cache.test.ts
    - test/orchestrators/plugin/fetch.test.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/plugin/install-clone-probe.test.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - test/shared/github-base-url.test.ts
    - test/platform/git.test.ts
    - features/lib/git-clones.ts
    - features/lib/git-submodules.ts
    - features/step_definitions/plugin/git-source.steps.ts
    - features/step_definitions/plugin/publishing.steps.ts
    - features/plugin/submodules.feature

key-decisions:
  - "The mirror's clone flag is the source's sourceWantsSubmodules, so a github or url mirror is recursive whether or not its repository has a .gitmodules; git sends the same requests for a repository without one, so no request table of features/plugin or features/marketplace changed"
  - "GHB-04 over the 07-03 rule: gitHubSubmoduleInsteadOfPairs takes the request URL. A GitHub request still refuses an invalid base before git runs (GHB-03); a request outside GitHub gets no pair for an invalid base. Without this, every url install under an invalid base failed, which the recorded git-source.feature scenario forbids"
  - "The update scenario reads the mirror's submodules: a non-recursive re-clone plus the copy's network fallback sends exactly the same request table as the recursive re-clone, so the table alone cannot fail without the change"

patterns-established:
  - "Earlier-version mirror writer: rm .git/modules, git config --remove-section for each submodule.* section, empty each gitlink directory"

requirements-completed: [SG-SUB-01]

coverage:
  - id: D1
    description: "The plugin mirror of a github or url source is cloned and re-cloned by the swap with recurseSubmodules; a git-subdir mirror keeps the plain clone"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, upstream GHi: a cold mirror that wants submodules clones them, and one that does not keeps the plain clone"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, D-SG-10: the re-clone of a stale mirror that wants submodules clones them before the swap"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, upstream QHi: an unpinned github or url source asks its mirror for submodules, and a git-subdir source does not"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-ledger.test.ts (the url mirror clone call records recurseSubmodules: true)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A recursive clone whose submodule fails keeps its superproject in staging, and the clone step removes it (Pitfall 5, MA-9)"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/clone-cache.test.ts#D-SG-36, MA-9: a cold recursive mirror clone whose submodule fails keeps its superproject in staging, and the clone step removes it"
        status: pass
    human_judgment: false
  - id: D3
    description: "fetch and info --fetch pass submodules: true for github and url sources and false for git-subdir"
    requirement: SG-SUB-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/fetch.test.ts#D-SG-36: a fetch refreshes the mirror of a github or url source with its submodules, and of a git-subdir source without"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts#D-SG-36: info --fetch refreshes the mirror of a github or url source with its submodules, and of a git-subdir source without"
        status: pass
    human_judgment: false
  - id: D4
    description: "After a fetch, installing a plugin with nested submodules sends only the mirror's freshness check, and reload offers the skills of both submodule levels"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#Installing a plugin after fetching it fills its submodules with no request beyond the freshness check"
        status: pass
    human_judgment: false
  - id: D5
    description: "Updating a plugin re-clones its mirror once with all three repositories, the mirror holds both submodule levels, and reload offers the moved skill's new description"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#Updating a plugin whose repository has submodules re-clones its mirror with them once"
        status: pass
    human_judgment: false
  - id: D6
    description: "A mirror an earlier version cloned without submodules is kept (A6), and the next install fills the copy over the network fallback"
    requirement: SG-SUB-01
    verification:
      - kind: e2e
        ref: "features/plugin/submodules.feature#A plugin mirror that an earlier version cloned without submodules gets them on the next install"
        status: pass
    human_judgment: false
  - id: D7
    description: "A url install outside GitHub still ignores an invalid GitHub base; a github.com recursive clone still refuses it before git runs"
    verification:
      - kind: e2e
        ref: "features/plugin/git-source.feature#Installing a plugin from a url source outside github ignores an invalid github base address"
        status: pass
      - kind: unit
        ref: "test/shared/github-base-url.test.ts#GHB-04: gives a request outside GitHub no pair for an invalid base"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#GHB-04: a recursive clone outside GitHub runs with no pair under an invalid base"
        status: pass
      - kind: unit
        ref: "test/platform/git.test.ts#GHB-03: a recursive clone of a github.com URL refuses an invalid base before git runs"
        status: pass
    human_judgment: false

duration: 45min
completed: 2026-11-30
status: complete
---

# Phase 7 Plan 06: Recursive plugin mirrors Summary

**A `github` or `url` plugin mirror is now a recursive, shallow clone, on its cold clone, on the D-SG-10 re-clone and swap, and on `fetch` and `info --fetch`. The per-commit copy that 07-05 fills finds every submodule commit in its copied module stores, so an install from a warm mirror sends only the freshness check. A mirror an earlier version made still works through 07-05's network fallback.**

PLAN_BASE=304104782bc15d0b5990d92c9d7380ab0b9c9e94

## Performance

- **Duration:** about 45 min
- **Started:** 2026-11-29T23:51:46Z
- **Completed:** 2026-11-30T00:37:18Z
- **Tasks:** 3 (plus one fix commit)
- **Files modified:** 17

## Accomplishments

- `orchestrators/plugin/clone-cache.ts`:
  - `mirrorCloneShape(submodules)` is the one mirror clone shape. It makes a depth-1 clone of the ref's branch (or the default branch) and adds `recurseSubmodules` when `submodules` is true. The cold clone (in place of the removed `cloneIntoStaging`) and `mirrorRefreshPlans(transport, submodules)` both use it.
  - `materializeOrRefreshPluginMirror` takes a required `submodules: boolean`. `refreshMirrorBySwap` passes it to the swap. The JSDocs now say that the mirror is a download cache whose module stores let a copy fill offline, and that an earlier-version mirror is kept until its remote moves.
  - `materializeUnpinnedSource` computes `sourceWantsSubmodules(source)` once and passes it to the mirror and to the copy. `sourceWantsSubmodules` is now exported, because `fetch.ts` and `info.ts` use it.
- `fetch.ts` and `info.ts` pass `submodules: sourceWantsSubmodules(gitSource)`. Their JSDocs say that the refresh now fetches submodules, inside the network commands it already ran in (NFR-5). Plain `info` and `list` are unchanged.
- `shared/github-base-url.ts` and `platform/git.ts`: `gitHubSubmoduleInsteadOfPairs(url)` now takes the request URL. For a GitHub request, an invalid base still throws. A request outside GitHub gets no pair for an invalid base (GHB-04). See Deviations 1.
- Harness:
  - A later `the git repository "<name>" holds these skills:` statement publishes a new revision. It replaces the skill files and keeps `.gitmodules` and the gitlinks (`pushSkillRepository`).
  - `the plugin mirror of the git repository "<name>" in the <scope> scope holds these submodules:` reads `git submodule status --recursive` from the mirror (`readCloneSubmodules`).
  - `the plugin mirror of the git repository "<name>" in the <scope> scope has no submodules, as an earlier version cloned it` applies `giveEarlierVersionSubmoduleState`. That writer removes `.git/modules`, removes the `submodule.*` config sections, and empties each gitlink directory.
- `features/plugin/submodules.feature` has 8 scenarios, up from 5. The new ones are the fetch-then-install offline fill, the update re-clone, and the earlier-version mirror.

## Request tables the new scenarios pin

- **Fetch, then install** (`urlp` with `toolkit` at `skills`, and `beta` nested at `skills/beta-skill`): `urlp` GET info/refs, POST upload-pack. This is only the mirror's freshness check. Reload offers `/skill:urlp-alpha-skill` and `/skill:urlp-beta-skill`. Without the change, the table also holds `toolkit` and `beta` GET, POST, POST from the copy's network fallback. I checked this with the recursion turned off.
- **Update after the nested submodule moves**: the `urlp` freshness check (GET, POST), then one recursive re-clone: `urlp` GET, POST, POST, `toolkit` GET, POST, POST, `beta` GET, POST, POST. The result row is `updated` 1.0.0 to 1.0.0, with `from commit` `{urlp commit 2}` and `to commit` `{urlp commit 3}`. The mirror holds `skills` and `skills/beta-skill`, both `checked out`. Reload offers `A moved skill of beta.`
- **Earlier-version mirror**: the `urlp` freshness check (GET, POST). The mirror is kept (A6), and its `skills` submodule reads `not cloned` after the install. Then come the copy's network fallback rows: `toolkit` GET, POST, POST and `beta` GET, POST, POST. Reload offers both skills.
- The five existing `submodules.feature` tables are unchanged. The cold recursive mirror clone sends the same nine rows that the plain clone plus the network fallback sent.

## Task Commits

1. **Task 1: recursive mirror, fetch and info --fetch, the offline fill scenario (tracer)** - `37610ca` (feat)
2. **Task 2: the update re-clone scenario** - `f2713c4` (test)
3. **Fix: an invalid GitHub base outside GitHub (found during Task 3's verify)** - `53b267a` (fix)
4. **Task 3: the earlier-version mirror scenario** - `3eb8bf8` (test)

**Plan metadata:** this SUMMARY commit (docs)

## Test files whose clone expectations changed

- `test/orchestrators/plugin/clone-cache.test.ts`: every direct `materializeOrRefreshPluginMirror` call now passes `submodules: false` (27 sites, `warmMirrorArgs` and three `mirrorArgs` included). It adds five cases: cold clone true/false, swap re-clone, the unpinned source flag per kind, and the real-git failed recursive clone.
- `test/orchestrators/plugin/install-clone-probe.test.ts`: the mirror call record of a url source gains `submodules: true`.
- `test/orchestrators/plugin/install-flow-ledger.test.ts`: the url mirror clone projection now also pins `recurseSubmodules: true`.
- `test/orchestrators/plugin/fetch.test.ts` and `info.test.ts`: one new case each.
- `test/shared/github-base-url.test.ts` and `test/platform/git.test.ts`: the GHB-03 and GHB-04 cases of the fix.

## Decisions Made

- The flag follows the source kind, not the repository content. Pi cannot know whether a repository has a `.gitmodules` before it clones, and upstream `GHi` clones recursively every time. For a repository without one, git sends the same requests, so the whole `features/plugin` and `features/marketplace` suite passed unchanged (1592 scenarios, adapter profile).
- Research A6 is kept as planned. A mirror with no module stores is not treated as stale.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] A recursive url mirror read and refused an invalid GitHub base**
- **Found during:** Task 3's verify (`features/plugin/git-source.feature`)
- **Issue:** 07-03 made `gitHubSubmoduleInsteadOfPairs()` read the base on every request that fetches submodules, and throw for an invalid value. Before this plan, only a copy fill of a repository with a `.gitmodules` made such a request. Now every url mirror clone makes one, so "Installing a plugin from a url source outside github ignores an invalid github base address" failed as `internal-error`. GHB-04 says a source outside GitHub never fails on the base.
- **Fix:** `gitHubSubmoduleInsteadOfPairs(url)` takes the request URL, and `runRemote` passes `remote.url`. A GitHub URL still throws (GHB-03). A URL outside GitHub gets no pair for an invalid value and still gets the three pairs for a valid one, so 07-03's absolute-submodule case still reaches the base.
- **Files modified:** `shared/github-base-url.ts`, `platform/git.ts`, and their tests. These files are outside the plan's list, so the fix is its own commit.
- **Commit:** `53b267a`. The orchestrator or verifier should confirm this reading of GHB-04. A url parent's absolute github.com submodule under an invalid base now goes to github.com as `.gitmodules` writes it, and is not refused.

**2. [Rule 3 - Blocking] Task 2 needed two harness additions**
- The plan lists only the feature file for Task 2. No step could publish a second revision of a skill repository, so "holds these skills" now publishes a new revision on a later statement.
- **Why the mirror step was needed:** with the change turned off, the update scenario passed with the same request table. The plain re-clone (3 rows) plus the copy's network fill of `toolkit` and `beta` (6 rows) is the same table as the recursive re-clone. So the scenario also reads the mirror's submodules with the new `holds these submodules:` step. With the recursion turned off, it fails as `skills` `not cloned`.

**3. [Lint] `sourceWantsSubmodules` is exported**
- 07-05 kept it private because it had no other consumer. `fetch.ts` and `info.ts` now use it, as the plan's key link asks.

**4. [TDD/commit shape] RED runs were local**
- The hook runs typecheck and the architecture tests, so each RED ran locally and was committed with its GREEN.
- Task 1 RED: with `recurseSubmodules` turned off in `mirrorCloneShape`, `node scripts/cucumber.mjs --profile adapter features/plugin/submodules.feature --name 'after fetching'` failed at the request table. The `toolkit.git` and `beta.git` rows were extra.
- Task 2 RED: the same toggle failed the update scenario at `holds these submodules:` (`skills` read `not cloned`, and the nested row was missing).

---

**Total deviations:** 4 (1 bug fix, 1 blocking harness addition, 2 notes). **Impact:** the fix keeps a recorded GHB-04 behavior that this plan's change would have broken. Everything else is in scope.

## Issues Encountered

- `no-await-in-loop` is off for tests, so two reasoned disable comments failed lint as unused directives. I removed them before the first commit landed.

## Verification

- `node --test "test/orchestrators/plugin/**/*.test.ts"` (isolated Pi home, session git config removed): 4238 tests, 0 failures.
- Task 1 cucumber verify (`submodules`, `fetch`, `info`): 34 scenarios passed. Task 2 verify (`submodules`, `git-source-update`, `update`): 50 passed. Task 3 verify (`submodules`, `git-source`): 45 passed.
- `features/plugin` and `features/marketplace` under the adapter profile: 1592 scenarios, 19227 steps, all passed. No request table changed for a repository without submodules.
- `npm run --silent test:coverage:direct -- --base 304104782bc15d0b5990d92c9d7380ab0b9c9e94`: exit 0.
- `npm run --silent check:features`: exit 0.
- `check:static` passed inside the commit hook of every commit (typecheck, lint, fallow, format, pairing, check:features).
- Acceptance greps: `recurseSubmodules` in `clone-cache.ts` is 2 (expected 2 or more). `sourceWantsSubmodules` is 3 in `fetch.ts` and 3 in `info.ts` (expected 1 or more each). The `submodules.feature` scenario count went from 5 to 8 (expected 6 or more; the base had 5, not an error). `earlier version` occurs 2 times (expected 1 or more).

## Threat Flags

| Flag | File | Description |
|------|------|-------------|
| threat_flag: trust-boundary | extensions/pi-claude-marketplace/shared/github-base-url.ts | Under an invalid `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`, a request outside GitHub that fetches submodules now runs with no `insteadOf` pair instead of being refused. An absolute github.com submodule of a non-GitHub parent then goes to github.com as `.gitmodules` writes it. A GitHub request still refuses the invalid base before git runs. |

T-07-14 (`--shallow-submodules`, the D-SG-13 limit per command) and T-07-15 (only `fetch`, `info --fetch`, and the install family refresh a mirror) are mitigated as planned.

## Orchestrator actions

None. The plan asks for no `gsd-tools windows append`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- 07-07's submodule commit check can walk a mirror-filled copy. It no longer depends on the network fallback.
- 07-14's NFR-5 amendment should say that `fetch` and `info --fetch` now fetch a mirror's submodules.
- Not changed: a mirror seeded from a same-repo marketplace checkout (`seedSameRepoPluginMirrors`) copies the marketplace clone, which has no module stores. Its first copy fills over the network fallback, as research A6 accepts for any mirror without stores.

## Self-Check: PASSED

- Commits `37610ca`, `f2713c4`, `53b267a`, and `3eb8bf8` are ancestors of HEAD.
- Every modified file listed above exists.

---
*Phase: 07-submodules-and-marketplace-pins*
*Completed: 2026-11-30*
