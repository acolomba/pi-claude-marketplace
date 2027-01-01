---
phase: 05-plugin-names-manifest-and-catalog
plan: "25"
subsystem: reconcile
tags: [catalog, removals, pending, apply, config]
requires:
  - phase: 05-24
    provides: catalogFate and cached marketplace documents
provides:
  - Explicit and forced catalog removals with data retention
  - Read-only removal previews at load and in pending
  - Output examples and parity evidence for forceRemoveDeletedPlugins
affects: [05-26, 05-27, reset]
actuals:
  tokens: 1763573
  tasks: 3
  commits: 3
  plan_head_before: d93cf4c2d9e28b800b38f3948c8d4ad76829dcfd
  plan_head_after: bb16a4afc9537c676c22e4c5cecf106e3d47b51e
tech-stack:
  added: []
  patterns: [locked config read before apply, shared preview]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts
    - test/orchestrators/reconcile/catalog-changes.test.ts
    - test/orchestrators/reconcile/catalog-change-step.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts
    - features/plugin/catalog-renames.feature
    - docs/output-catalog.md
    - parity/marketplaces.json
    - .planning/PROJECT.md
key-decisions:
  - D-CPL5-09 preserves D-NBC-06 by checking the config as written before previewing catalog changes.
  - A forced removal requires an installed plugin. An explicit null also removes a config key alone.
patterns-established:
  - The preview and apply share planChangedConfig. Only apply calls settleCatalogChanges.
requirements-completed: []
coverage:
  - id: D1
    description: Apply removes keys and installed plugins for null mappings and keeps their data.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/plugin/catalog-renames.feature#Applying a rename to null uninstalls the plugin and drops its key"
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/catalog-change-step.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Pending and load preview removals without changing either config or installation records.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/plugin/catalog-renames.feature#Loading and pending list a removal and change nothing"
        status: pass
    human_judgment: false
  - id: D3
    description: Forced removal respects incomplete catalogs and has matching output and parity evidence.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/plugin/catalog-renames.feature#A plugin whose catalog entry cannot be read is not removed"
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/catalog-changes.test.ts
        status: pass
      - kind: other
        ref: npm run check:parity
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
    human_judgment: false
duration: 55 min
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 25: Marketplace removals Summary

**Apply removes plugins a marketplace retires and keeps their data. Pending and a normal load show the same changes before any write.**

## Performance

- Started 2026-12-29T07:09:22Z
- Completed 2026-12-29T08:04:22Z
- Duration 55 min
- 3 tasks and 50 files

## Accomplishments

- A chain ending in null removes the key from each layer that holds it. Apply uninstalls an installed copy and keeps its data.
- Pending and load show the uninstall or the config-only skip once. Both leave the files unchanged.
- Forced removal requires an installed plugin and a complete catalog. The parity ledger records the limit and the output catalog shows both views.

## Task Commits

1. `1711d7874` feat: uninstall a plugin that its marketplace removed
2. `31b6e2d92` feat: preview marketplace removals in pending and on load
3. `bb16a4afc` feat: apply forced removals for plugins dropped from a marketplace

## Files Created/Modified

The new catalog modules and their test pairs own selection, preview, the locked write and scope isolation. Read-pass, pending, apply, delisted-plugins, the notification modules and their tests carry the rows. The schema and JSON guide include the 89th reason. The output catalog now has 426 states, 83,433 UTF-8 bytes and 444 presentations across 29 sections and 27 fixture modules. The parity row for forceRemoveDeletedPlugins is shipped-with-limit. The renames row remains open.

## Decisions Made

D-CPL5-09 governs the Pi behavior. An enabled holder keeps the old plugin. An incomplete declaration index protects installed plugins with config keys. Dependencies without keys stay for prune. An ordinary planned uninstall can still carry the catalog reason and keep data. A typo with the flag alone still reports the failed install. A refused entry remains listed and an omitted entry stops forced removal for that catalog.

D-NBC-06 checks the original plan. Apply reads both files again under the lock and edits only affected keys. Each file write is atomic. If the second write fails, the first can already have landed. No uninstall runs in that scope. Retry reads the remaining keys. A sibling scope still runs. Autoapply has the same authority as apply.

## Interfaces for 05-26 and 05-27

- `planCatalogChanges({ merged: MergedConfig, state: ExtensionState, locations: ScopedLocations, plan: ReconcilePlan }): Promise<readonly CatalogChange[]>` takes the plan as written. Each change has marketplace, from, installed and reasons, plus optional key, neededBy and cause.
- `applyCatalogChanges(config: ScopeLoadOutcome, changes: readonly CatalogChange[]): MergedConfig` and `withCatalogChanges(plan: ReconcilePlan, changes: readonly CatalogChange[]): ReconcilePlan` produce the preview and attach uninstall details or keysToChange.
- `writeCatalogChanges(locations: ScopedLocations, changes: readonly CatalogChange[]): Promise<{ readonly basename: string, readonly error: unknown } | undefined>`
- `settleCatalogChanges(cwd: string, scope: Scope, readResult: ScopeReadResult, outcomes: PerEntryOutcome[]): Promise<ScopeReadResult>` clears the plan on failure.
- `planChangedConfig({ config: ScopeLoadOutcome, state: ExtensionState, locations: ScopedLocations, verdict: ScopeSatisfactionVerdict, changesOf?: typeof planCatalogChanges | undefined }): Promise<{ merged: MergedConfig, changes: readonly CatalogChange[], planFrom: (verdict: ScopeSatisfactionVerdict) => ReconcilePlan } | undefined>`
- `readPassForScope(reader: ReconcileStateReader, scope: Scope, cwd: string, mcpImplementation: ActiveMcpImplementation, changesOf?: typeof planCatalogChanges): Promise<ScopeReadResult>`. Only openScopePass supplies the catalog planner. The result can carry catalogChanges.
- `readPassFailureOutcome(scope: Scope, err: unknown, basename = "state.json"): PerEntryOutcome` and `parsePluginKey(key: string): { plugin: string, marketplace: string } | undefined` are exported.
- `reportDelistedPlugins(scope: Scope, readResult: Pick<ScopeReadResult, "state" | "catalogChanges">, outcomes: PerEntryOutcome[], loadManifest?: typeof loadMarketplaceManifestDocument): Promise<void>` keeps the warning for neededBy.

## Verification

Before task 1, applying a null rename returned a warning without reload. The config-only scenario reported an install error. Before task 2, pending returned reconcile-pending-empty for the installed plugin and will install for the config-only case. Before task 3, the force flag produced a warning without removal. The incomplete-entry case passed on the old code. With the omitted-entry check temporarily removed, the scenario caught gone@fixtures as uninstalled with data kept and the force flag cause. Restoring the check kept both records intact. The domain file matches the base.

Node 26.15.1 on bb16a4afc, exit 0 for each final check.

- `npm run check:static`, including typecheck, lint, Fallow and pairing. Separate parity, feature and format checks passed. The feature gate checked 4,079 scenarios and 852 step definitions.
- `npm run test:coverage:direct` on the union of all 16 pairs passed at 100%. Node architecture checks passed for the reason locks, compatibility, marker policy, stamps, schema, JSON guide, planner purity, producer coverage and catalog contract, parser and wire.
- `npm run test:cucumber:profile -- --profile adapter --order defined --parallel 1` in a private TMPDIR passed 350 scenarios and 4,861 steps. Agent lifecycle ran first, followed by catalog-renames, apply, missing-config, pending, reconcile, prune, autoapply, uninstall, install-dependencies, cross-scope-install, project-locality, reset, configuration and failure-messages. The committed tracer also passed all 81 scenarios and direct checks before task 2.
- Acceptance counts passed in order. Task 1 gave 1, 1, 1, 12, 1, 0. Task 2 gave 1, 0, 2. Task 3 gave 2, 1, 1, 1, 8. The existing regression features, planner purity test, lockfile and shared state files stayed unchanged. All three commits passed hooks.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The draft archive contained no 05-25 patch. The implementation follows the plan and current source. The first hook flagged the uninstall projection's complexity. A separate row helper cleared it. Pending removal rows also have a helper. The first parallel reset JSON run timed out. The complete serial selection passed twice with the original deadlines.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-26. Reset still has no cached catalog at the start of its rebuild. The install under a removed name fails with `not in manifest` until 05-27. The full relative plan path returned no ready IDs and blocked PMNF-04. The orchestrator owns the combined gate, STATE and ROADMAP.

## Self-Check: PASSED

All four created files exist. All three task commits are ancestors of HEAD. The coverage classifier passed all three deliverables without errors.
