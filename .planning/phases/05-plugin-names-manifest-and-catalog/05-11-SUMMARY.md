---
phase: 05-plugin-names-manifest-and-catalog
plan: "11"
subsystem: reconcile
tags: [plugin-manifest, component-names, pending, apply, import, git]
requires:
  - phase: 05-10
    provides: Prefix comparison, update preflight and component name reporting
provides:
  - Offline previews of component name changes
  - Name changes through apply and automatic updates
  - Old and new prefixes on apply and import rows
affects: [05-12, reconcile, import, output-catalog]
actuals:
  tokens: 848694
  basis: touched
  tasks: 3
  commits: 3
  plan_head_before: 7279130303e0256bff0413ebecc4f1737471e8b9
  plan_head_after: 9b0cad9d72bb131f25f165522ec1b77ec1d15ac8
tech-stack:
  added: []
  patterns: [Offline candidate comparison, outcome-based reporting]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - extensions/pi-claude-marketplace/shared/notification-types.ts
    - docs/output-catalog.md
    - docs/json-output.md
key-decisions:
  - A name change alone uses normal update preflight, so a concurrent move produces no duplicate row.
  - A waiting plugin reports the prefixes from its successful enable.
patterns-established: []
requirements-completed: [PMNF-02]
coverage:
  - id: D1
    description: Pending and apply handle a local change at the same version.
    requirement: PMNF-02
    verification:
      - kind: e2e
        ref: "features/plugin/pending.feature and features/plugin/apply.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/apply.test.ts#apply omits a name change another run already made after planning"
        status: pass
    human_judgment: false
  - id: D2
    description: Loads retain the old names and Git previews use only cached trees.
    requirement: PMNF-02
    verification:
      - kind: e2e
        ref: "features/plugin/reconcile.feature and features/plugin/git-source-update.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/convergence.test.ts#a cold git source gives no evidence of a change from the installed prefix"
        status: pass
    human_judgment: false
  - id: D3
    description: Automatic updates move names and apply and import report both prefixes.
    requirement: PMNF-02
    verification:
      - kind: e2e
        ref: "features/plugin/autoapply.feature and features/marketplace/background-update.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/import/execute.test.ts#import reports the names changed by a dependency promotion"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/notify.test.ts and test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
    human_judgment: false
duration: 30 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 11: Plugin Names, Manifest, and Catalog Summary

**Pending and a read-only load show both component prefixes at the same revision. Apply moves the files and clears the pending change.**

## Performance

- Started at 2026-12-28T11:07:58Z
- Completed at 2026-12-28T11:38:12Z
- Duration of 30 minutes
- 3 tasks and 30 files changed

## Accomplishments

- A local prefix change appears once in pending. Apply moves the plugin without claiming support for new components, and the new skill appears after reload.
- A read-only load keeps the original skill and preserves config and record bytes. Git previews compare cached names even at a held directory pin and leave uncached names unknown.
- Autoapply and the TUI background update move names. Apply and import report the actual prefixes on installs, enables, promotions and backfills.

## Task Commits

1. `a7280a6d4` - feat: list and apply moves to new component names
2. `514631dc7` - test: verify read-only loads and offline git name changes
3. `9b0cad9d7` - feat: report component name changes in apply and import

## Files Created/Modified

The 30 files match the plan. Six source modules, their owner tests and related notification and load tests, six features, two fixtures, three catalog tests, both output guides, the changelog and the existing D-CPL5-03 row changed. No lockfile or shared progress file changed.

## Decisions Made

- `planConvergenceCascade` calls `recordMoveIsolated`, which calls `recordMove`. Both `pathOffer` and the cached arm of `gitOffer` use `componentNamesMove`. The cold arm retains its revision rules. The existing range and consent checks still run.
- `runCascade` and `runAfterInstallSteps` call `runSteps`, which calls `runStep`. Only growth at the same revision forces materialization. Name changes pass through preflight again.
- `pushConvergenceMoves` and `pushStepsAfterInstalls` call `willUpdateRow`. `pluginRowFromOutcome` calls `installedRowFromOutcome`, `enabledRowFromOutcome` and `backfilledRowFromOutcome`. `dependencyInstallRows` also calls the installed builder. Import's `buildImportNotificationMarketplaces` calls `installedRow`, which delegates enables to `enabledRowFromOutcome`.
- `landedStepRows` uses `enabledMoveOutcome` for a combined revision and enable. A waiting plugin has separate move and enable rows under D-PL2-18. Only the enable reports the names it wrote.

## Failures before implementation

The six scenarios ran together on the original code with seed 378641. Five failed and one passed.

- Pending returned `reconcile-pending-empty` instead of listing demo to tools.
- Apply returned `reconcile-pending-empty` instead of updating demo.
- The read-only reload emitted no pending notification.
- The cached Git plugin returned `reconcile-pending-empty` at the first pending check.
- Autoapply emitted no applied cascade.
- The background update already passed because it calls the update runner from 05-10.

## Verification

All three task commands passed again after the last task commit on Node 26.15.1. Direct coverage reached 100% of lines, branches and functions for every selected pair.

- Task 1 passed seven pairs and 86 adapter scenarios, including the unchanged empty cases. The tracer rerun passed. Existing growth expectations stayed intact.
- Task 2 passed two pairs and 29 adapter scenarios. The Git host received no requests from pending or apply. The planner purity test stayed unchanged.
- Task 3 passed four pairs, the catalog, JSON and compatibility tests, parity and 56 adapter scenarios. The catalog now has 391 states, 409 presentations and 75,237 bytes of examples. The changelog addition has 26 words.
- All ten acceptance searches passed. The final static check passed typecheck, lint, workflow lint, Fallow, formatting, test pairing, features and parity. The orchestrator owns the combined gate.
- The shared fixtures selected every pair in the third commit. All commits ran normal hooks. Relevant third commit output follows.

```text
prettier.................................................................Passed
npm run check:commit.....................................................Passed
npm run check:parity.....................................................Passed
gitlint..................................................................Passed
[agent-p11-1798456026 9b0cad9d7] feat: report component name changes in apply and import
 18 files changed, 338 insertions(+), 32 deletions(-)
```

## Deviations from Plan

1. **[Rule 3 - Coverage]** Task 1 needed a cached Git move for the new branch in `convergence.ts`. Moved that case in `convergence.test.ts` forward from task 2. Direct coverage passed in `a7280a6d4`. All six scenarios ran before any production edit, so no temporary rollback was needed.
2. **[Rule 2 - Preserve disabled records]** Task 3 found that D-09-04 sets `treatDisabledAsWall` in the missing-dependency ledger. A trial proved the install left the disabled member alone. In `apply.ts` the shared `installedRowFacts` forwards any component names alongside degradation facts. The `apply.test.ts` waiting case verifies the separate enable that actually changes names. The row tests and direct coverage passed in `9b0cad9d7`.

Two adjustments preserved the existing dependency policy and the coverage gate. The draft archive contained no 05-11 patch.

## Issues Encountered

The first hook caught missing empty reasons in the grammar fixture and a lint spacing error. Both were fixed before the successful commit. GSD's subject lookup found no plan IDs because project commit subjects exclude them. The persisted ledger and ancestry checks verify all three commits.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-12. The fresh `requirements.ready-ids` query with the full relative PLAN path returned PMNF-02 ready and no blocked IDs. This supersedes the plan's expectation of an empty list. The orchestrator owns shared requirements, state and roadmap updates.

## Self-Check: PASSED

All three commits are ancestors of HEAD. GSD classified all three deliverables as automatically covered with no errors.
