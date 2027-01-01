---
phase: 05-plugin-names-manifest-and-catalog
plan: "21"
subsystem: plugin-resolution
tags: [engines, semver, dependencies, update, reinstall]
requires:
  - phase: 05-20
    provides: Bounded release search, dependency previews and background marker
provides:
  - Compatible updates above the installed release and reinstall at equality
  - Version-checked dependency moves and background search limits
  - Catalog examples and parity evidence for release selection
affects: [05-22, 05-23, 05-24]
actuals:
  tokens: 1580607
  tasks: 2
  commits: 2
  plan_head_before: d4ffe7847aa08c1ec7216138290761ffc027545b
  plan_head_after: fc7d3034a8d56d4d636321b31b657bd357d48b26
tech-stack:
  added: []
  patterns: [releaseBounds, updateMaterialization, findEarlierRelease]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/dependency-range.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/constraint-fold.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-constraint-gate.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-planning.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-move.ts
    - features/plugin/engine-range.feature
    - features/marketplace/background-update.feature
    - parity/plugin-components.json
    - .planning/PROJECT.md
key-decisions:
  - Keep search bounds separate from declared ranges and holders.
  - Preserve completed dependency changes on later parent swap failure under UPD-DEP-D1.
patterns-established:
  - Choose update policy from the run origin at both entry points.
requirements-completed: []
coverage:
  - id: D1
    description: Updates choose a newer compatible tag and background runs avoid engine fallback.
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/engine-range.feature:848 and features/marketplace/background-update.feature:470"
        status: pass
    human_judgment: false
  - id: D2
    description: Reinstall permits equality and required dependencies use the selected release.
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/engine-range.feature:897,928,955,995"
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/dependency-move.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Update and reinstall results explain the choice in text and JSON.
    requirement: PMNF-03
    verification:
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
      - kind: other
        ref: npm run check:parity
        status: pass
    human_judgment: false
duration: 31 min
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 21: Compatible updates and reinstalls Summary

**When the latest release fails the Claude Code check, an update can take a compatible tag above the installed version. Reinstall can restore the same release.**

## Performance

- Started 2026-12-29T01:15:41Z
- Completed 2026-12-29T01:47:32Z
- Duration 31 min
- Two tasks across 30 files

## Accomplishments

- Manual updates can select an earlier compatible release. Background and catalog operations retain their existing network limits.
- Reinstall accepts equality, and updates resolve both moved and new required dependencies against the chosen release.
- The catalog and parity ledger document how text and JSON explain the selected tag.

## Task Commits

1. `1d6eb7b65` feat: update plugins to newer releases that fit Claude Code
2. `fc7d3034a` feat: keep compatible releases on reinstall and dependency moves

## Files Created/Modified

The domain range helper, constraint fold, update gate and preflight enforce the search bounds. Update flow, install planning and dependency moves propagate policy and check the final offer. Paired tests and two features cover these paths. Catalog fixtures and contract, parser and wire tests cover both outputs. The changelog, dependency resolution, JSON and catalog guides, parity ledger and generated pages document D-CPL5-06.

## Decisions Made

- `fromRelease(version: string, included: boolean): string | undefined` uses the normalized installed version from `rangeVersionOf`. Update requires `>` and reinstall requires `>=`. An unknown floor ends fallback. Ordinary accepted releases retain prefix and version rules.
- `foldDeclaredConstraint(declarations, state, plugin, marketplace, requesters = [], excludedVersions = [], releaseBounds: readonly string[] = []): UpdateConstraintVerdict` receives bounds via `releaseBounds?: readonly string[]` on both gates. These limits add no holders. The cause describes only real constraints.
- `updateMaterialization(run: Pick<NotificationRun, "origin">): MaterializationPolicy` selects `newestOnly?: true` for marked background loads. Ordinary dependency range lookups still work. Catalog moves cannot start engine fallback.
- `preparePluginUpdate(input: PreparePluginUpdateOptions): Promise<PreparedPluginUpdate | UpdatePreflightOutcome>` checks ranges, held commits and engines before comparing the final version including its commit suffix with `expectVersion`. A fresh clone probe checks each candidate's declaration. A missing pin stops search. Failed downloads count toward five attempts. Exhaustion keeps the original refusal.
- The tests measured one tag listing per operation across both pins on success and refusal. Two separate runs through one binding made two listings. No new stored field, reason, wire key or network permission was needed.

## Verification

The TAP classifier returned `RED_EVIDENCE_OK` twice. The standalone fold test returned unconstrained instead of admits when it ignored the floor. The catalog contract saw 409 states where the new fixtures required 411. Both target assertions passed after implementation. Each task kept its tests and implementation together for the commit hooks.

| Scenario | Red evidence | Green result |
| --- | --- | --- |
| Update to an earlier fit | Original code warned and requested no reload | 1.1.0 at the tag commit loaded its skill and cleared pending work. A repeat explained why 2.0.0 was skipped. |
| Background update | Bypassing the run policy updated app and tool, so the app-only assertion timed out | Only app updated. Both previous background guards also passed. |
| No downgrade | Removing the floor produced a successful downgrade | The warning left 1.5.0 installed. |
| Reinstall equality | An exclusive floor produced a warning | Reinstall wrote the recorded compatible release again. |
| Move a dependency | Checking the first offer against the plan failed the move | The final compatible offer matched. A changed commit fails before writes. |
| Add a dependency | Removing one preview still passed. Disabling both previews failed the update. | The chosen release supplied the new dependency and its requirements. |

All temporary mutations were restored. The tracer and repeat each passed 229 adapter and 2 built-in scenarios. Final focused runs passed 233 adapter and 2 built-in for task 1, and 323 adapter and 12 built-in for task 2. The engine feature alone passed all 31 scenarios and 466 steps. These sets overlap.

Typecheck, Fallow, both commit hooks and feature validation passed. The feature gate counted 4,041 scenarios and 852 step definitions. Direct coverage reached 100% for branches, functions and lines in all eight planned pairs plus materialize-latest. All 88 catalog checks passed. The two new states are `update-with-earlier-release` and `reinstall-with-earlier-release`. Totals rose from 409 states, 427 presentations and 79,643 UTF-8 bytes to 411, 429 and 80,144 respectively. The update cause puts the range before the release note. Parity validation and the exact eight-title check passed for `plugin.behavior.release-whose-engines-do-not-fit`. Plugin components now has 14 Open and 11 Works.

## Deviations from Plan

**[Rule 2] Preserve the documented transaction boundary.** Task 2 requested rollback of a new dependency after a later parent failure. UPD-DEP-D1 explicitly preserves completed dependency changes. The dependency resolution guide, `swapAfterSettle` and its forced save-failure test agree. The parent retains its previous version and the failed row reports completed changes. Kept this behavior in `fc7d3034a` and verified the materialize-latest pair. No transaction changes were made.

## Issues Encountered

No unresolved test failures. The orchestrator owns combined-tree and phase gates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

For 05-22 and 05-23, both `materializeLatestVersion` and `judgeDependencyMove(request, context): Promise<DependencyMoveJudgement>` call `preparePluginUpdate`. The gate path is `evaluateUpdateConstraint` through `evaluateCatalogConstraint` to the fold, also used in convergence. Held commits, unchanged directory pins and prefix checks remain in place.

`createPluginUpdateOperations` chooses the settling policy for direct and bulk updates. `settleUpdateDependencies` uses `dependencyMoveContext` in install-flow-planning for the same run. Follow `PreparedPluginUpdate.installable` and `resolvedVersion` into `materializeLatestVersion` and `args.settleDependencies`. In install-flow-dependency-ledger, `dependencyPlanCandidate` reads the selected root via `readCandidateDeclaration`. Both `sharedCascadeOptions` and `prepareInstallDependencyPlan` gate `previewRelease` with `searchesReleases`. `memberLedgerPin` carries the pin and passed-over release.

For 05-24, `updatedRowFromOutcome` and `reinstalledRowFromOutcome` use `updateCause`. `skippedCause(reasons, notes)` still takes two arguments. The full plan path returned no ready IDs. PMNF-03 remains open for optional dependencies.

## Self-Check: PASSED

Both task commits are ancestors of HEAD. GSD classified all three deliverables as covered with no errors.
