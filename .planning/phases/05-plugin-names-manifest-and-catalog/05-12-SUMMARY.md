---
phase: 05-plugin-names-manifest-and-catalog
plan: "12"
subsystem: plugin updates
tags: [git, versions, reconcile, parity]
requires:
  - phase: 05-10
    provides: Component prefix checks in update preflight
  - phase: 05-11
    provides: Offline component name comparison and deferred enables
provides:
  - Version comparison for git updates
  - Offline memory of a judged pin
  - Background update and catalog evidence
affects: [05-19, pending, apply, background-update]
actuals:
  tokens: 1075174
  basis: touched
  tasks: 3
  commits: 3
  plan_head_before: 1786d7cafc2ee83c18438fddc07ff7d9ec8f26ec
  plan_head_after: 534d1850edf7aeae543a3bb3cb53052b4a778feb
tech-stack:
  added: []
  patterns: [Locked record comparison, offline pin comparison]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - features/plugin/git-source-update.feature
    - features/plugin/submodules.feature
    - features/marketplace/background-update.feature
    - docs/output-catalog.md
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-12 keeps the installed commit while the effective version stays equal. Maintainer review pending."
patterns-established:
  - "Remember an equal-version pin under the scope lock after checking the installed version and commit again."
requirements-completed: [PMNF-07]
coverage:
  - id: D1
    description: Git updates compare effective versions and collect unused copies.
    requirement: PMNF-07
    verification:
      - kind: e2e
        ref: features/plugin/git-source-update.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/update-flow.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Apply remembers a judged pin and pending omits it offline.
    requirement: PMNF-07
    verification:
      - kind: e2e
        ref: features/plugin/git-source-update.feature#Apply that found the same version at a new pin lists it no more
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/update-preflight.test.ts
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/apply.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: The background pass and catalog distinguish held commits from component renames.
    requirement: PMNF-07
    verification:
      - kind: e2e
        ref: features/marketplace/background-update.feature
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
    human_judgment: false
duration: 40 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 12: Git plugin versions Summary

**Git plugins keep their installed commit until the version changes. An offline preview stops listing a pin once a run finds the installed version there.**

## Performance

- Started 2026-12-28T11:57:18Z
- Completed 2026-12-28T12:37:28Z
- Duration 40 min
- Three tasks, three task commits and 29 changed files before metadata

## Accomplishments

- Enabled and disabled plugins compare the version from `plugin.json`, then the entry, then the commit. A different string moves the plugin even when it names a lower version. The comparison copy is collected.
- A pinned offer that a run declined for the same version is remembered in `heldSha`. Apply reports the enable alone when a deferred move leaves the commit in place.
- The TUI background pass updates only the plugin whose version changed. Catalog examples show the component names behind a same-version move. Both parity rows retain only PLDG-07.

## Task Commits

1. `4cff0ef35` - feat: hold a git plugin at its commit until its version changes
2. `e9df52958` - feat: remember a pinned commit that holds the installed version
3. `534d1850e` - docs: describe how a version holds a git plugin

## Files Created/Modified

Seven source modules, twelve test and fixture files, three features, two parity rows and their two rendered pages, the output catalog, PROJECT.md and CHANGELOG.md. The phase's deferred-items.md records an unrelated baseline failure.

## Decisions Made

- D-CPL5-12 amends D-16-09 and awaits maintainer review. Reinstall, changed component names for an enabled plugin, and newly supported kinds listed as unsupported can take a different commit at the same version. A security fix published without a version change needs reinstall. Tag selection still checks both tag version and commit. Switching between a path and git still moves.
- A dependency judgement writes nothing and runs no collection. A failed lock or write allows the next offline preview to list the pin again. Only the installed version and commit are compared under lock. No timestamp or schema version changes. A swap or disabled refresh clears the field. An enable at the recorded commit preserves it.
- A judged pin without a cached tree remains silent if only the entry version changes. An explicit or background update reads the tree again. The offline planner cannot know whether the plugin manifest overrides the entry.

## Caller trace

- `preparePluginUpdate` calls `canSkipCandidate`. Its `heldCommitOf` checks `isSameRevision` and accounts for enabled prefixes. The ordinary enabled check and `pathOffer` call `isRecordedCandidate`, which calls `isSameRevision` and compares roots at equal commits or on paths. The other direct callers of `isSameRevision` are `refreshDisabledPluginUpdate` and cached `gitOffer`.
- `recordMove` calls `gitOffer`, the sole caller of `coldGitOffer`. The planner checks growth against recorded unsupported kinds at another commit of the same revision.
- `runCascade` and `runAfterInstallSteps` reach `runStep` through `runSteps`. The deferred branch uses `deferredStepRows` to preserve both the old rename rows and the actual result of an enable after a held pin.

## Failures before implementation

1. On the original tree an unchanged manifest version still required reload.
2. With only an entry version the old code reported updated from revision 2 to 4.
3. The versionless case passed initially. Temporarily treating all untagged versions as equal made it skip revision 4.
4. The downgrade also passed initially. The same mutation skipped the move from 2.0.0 to 1.0.0.
5. The disabled plugin reported already disabled instead of up-to-date.
6. After task 1 the last pending command still returned a cascade after apply had compared and collected the new pin.
7. The background scenario already passed with the task 1 rule. Temporarily restoring the old commit check produced “Plugins updated: app and ghp” instead of the notice for app alone. Both mutations were removed.

## Update flow cases

The fourteen existing cases in `update-flow.test.ts` now start at 8.0.0 and offer 9.9.9. No assertions were removed.

1. Pinned swap and collection
2. Post-commit collection failure
3. Disabled git pin and version refresh
4. Disabled refresh with collection failure
5. Unpinned mirror refresh and commit copy
6. Old clone shared by another plugin
7. Concurrent version advance
8. Concurrent uninstall
9. Concurrent marketplace removal
10. Marketplace removal during a disabled update
11. Plugin removal during a disabled update
12. GitHub transport note
13. Transport notes in two scopes
14. Autoupdate with one warm mirror

A new pinned case checks that the old clone remains and the comparison clone disappears.

## Verification

Node 26.15.1. All three plan commands exited 0 on the final task tree. The tracer also passed again after the first commit.

- Four pairs in task 1 and six in task 2 reached 100% direct line, function and branch coverage. Type checking, the compatibility test, all 88 catalog tests, parity and the feature gate passed. The gate checked 3,980 scenarios and 850 step definitions.
- Adapter runs passed 43 git update and submodule scenarios, 91 git update and apply scenarios, and 21 background scenarios. The first two sets overlap. Six selected built-in scenarios passed. The existing reinstall, unread pin preview and new pin install scenarios stayed unchanged.
- All fourteen acceptance searches passed. The post-commit static check passed all eight checks. No dependency, lockfile or schema version changed. The orchestrator owns the combined gate.
- The additional adapter run of pending, enable, update, update-dependencies and reinstall passed 141 of 142. The additional built-in run passed its one scenario. See Issues Encountered. Wider install, state and reconciliation checks remain with the phase gate.
- Both catalog fixtures select all source-test pairs. All commits used normal hooks. Relevant third commit output follows.

```text
prettier.................................................................Passed
npm run check:commit.....................................................Passed
npm run check:parity.....................................................Passed
gitlint..................................................................Passed
[agent-p12-1798458978 534d1850e] docs: describe how a version holds a git plugin
 7 files changed, 44 insertions(+), 7 deletions(-)
```

## Deviations from Plan

1. **[Rule 3 - Fixture expectations]** Task 1 changed the expected arrows in two concurrency and two transport cases along with the seeded version. The old same-version arrows failed on the new fixture. Direct coverage passed in `4cff0ef35`.
2. **[Rule 1 - Preserve rename rows]** Task 2 limited the enable-only report to an unchanged result with different commits. Applying it to every unchanged result removed the existing waiting rename row. The apply owner suite passed in `e9df52958`.
3. **[Rule 3 - Catalog bytes]** Task 3 raised the pinned UTF-8 total by the measured 82 bytes for the two prefix lines. No state count changed. Catalog contract, parser and wire passed in `534d1850e`.

Three adjustments preserved test coverage and the existing path-source behavior. The draft archive had no patch for this plan.

## Issues Encountered

The hooks identified lint and complexity findings. Moving the held check into the skip branch and extracting deferred row selection resolved them. A test lock needed release before fixture teardown. All task hooks passed on retry.

The extra path-source name conflict scenario at `features/plugin/update.feature:67` left cascade marketplaces unchecked after reload. The same failure reproduced in isolation with all production sources at the original base. See deferred-items.md. The working tree was restored to the verified task commits.

The GSD subject lookup found no plan IDs because the project requires conventional subjects without IDs. The worktree ledger and ancestry checks establish the commit set.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-13. The full relative plan path returned PMNF-07 ready with no blocked IDs, superseding the anticipated empty list. The orchestrator owns the shared requirement, state and roadmap writes. Review D-CPL5-12 and the baseline scenario before phase closure.

## Self-Check: PASSED

The ledger counts three task commits. All are ancestors of HEAD. GSD classified all three deliverables as automatically covered with no errors. The summary and deferred issue exist.
