---
phase: 05-plugin-names-manifest-and-catalog
plan: "23"
subsystem: plugin lifecycle
tags: [optionalDependencies, update, enable, uninstall, import, apply]
requires:
  - phase: 05-22
    provides: Optional installer, holder index and prune behavior
provides:
  - Optional installs on update, apply moves and typed enable
  - Persistent optional refusals on uninstall and import
  - Config write-back on named and required installs
affects: [PMNF-03, PLDG-09, DFEN-05, CR-06]
actuals:
  tokens: 2405557
  basis: touched
  tasks: 3
  commits: 3
  plan_head_before: e1018040c01821f38ece00713d505c07459fd224
  plan_head_after: 2dbfac6e37eacde69a4c4104b9dcdd94f966a6a9
tech-stack:
  added: []
  patterns: [Post-install optional processing, atomic scoped config writes]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - features/plugin/optional-dependencies.feature
    - docs/output-catalog.md
    - parity/manifest.json
key-decisions:
  - D-CPL5-07 amends DFEN-05 for explicit installs. A local install overrides the named plugin only in the local layer.
  - An enabled required dependent prevents uninstall from recording an optional refusal.
patterns-established:
  - Only the typed enable handler supplies the completion cache that binds the installer.
requirements-completed: [PMNF-03]
coverage:
  - id: D1
    description: Updates, apply moves and fresh typed enables install missing optional plugins.
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/optional-dependencies.feature#Updating a plugin installs an optional dependency that its new version lists"
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/apply.test.ts
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/enable-disable.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Uninstall and import remember declined optional plugins in the appropriate scope.
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/optional-dependencies.feature#Uninstalling an optional dependency writes it as off, and the next update of its plugin leaves it out"
        status: pass
      - kind: unit
        ref: test/orchestrators/import/execute.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Explicit and required installs replace stale refusals and the catalog and parity row describe the behavior.
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/optional-dependencies.feature#Installing a removed optional dependency by name brings it back enabled"
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
      - kind: other
        ref: CI=1 npm run --silent check:parity
        status: pass
    human_judgment: false
duration: 40 min
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 23: Optional dependency lifecycle Summary

**Updates and fresh enables install missing optional plugins. Uninstall remembers a refusal until an explicit or required install turns the plugin back on.**

## Performance

- **Duration:** 40 min
- **Started:** 2026-12-29T04:13:52Z
- **Completed:** 2026-12-29T04:53:38Z
- **Tasks:** 3
- **Files modified:** 50

## Accomplishments

- Plugin, marketplace and background updates, version moves during apply, and fresh typed enables check the installed manifest for missing optional dependencies.
- Uninstall records an eligible removal in the chosen config file. Import preserves off choices for listed optional dependencies.
- Named installs, promotions and required installs clear the relevant stale refusals. The catalog and parity ledger describe the resulting behavior and limits.

## Task Commits

1. `8eaa1ce29` feat: install optional dependencies on update and enable
2. `15f1518bc` feat: remember uninstalled optional dependencies
3. `2dbfac6e3` feat: keep plugins enabled after an install by name

## Files Created/Modified

The 17 production files cover command registration, plugin operations and messaging, import, reconcile and outcome types. Their paired tests, architecture checks, two catalog fixtures and the optional dependency feature cover the changes. The remaining edits update the parity ledger and rendered pages, dependency and enablement guides, output catalog, changelog, D-CPL5-07 and the architecture map.

## Scenario evidence

The feature grew from 15 to 19, 25 and then 28 scenarios. Eleven new cases failed on the preceding code. Two negative cases already passed and failed under the temporary changes below. Both changes were reverted before committing.

| Scenario | Failure observed |
| --- | --- |
| Update adds a listing | Missing installed row for helper@tools |
| Apply moves to a new version | Reported one change instead of two |
| Fresh enable | Missing helper install row |
| Apply enables a plugin | Binding and running the installer during orchestrated enable added an unexpected enabled helper record |
| Uninstall then update | Base config lacked the disabled helper key |
| Disabled optional holder | Enabling the holder brought the helper back |
| Local uninstall | Local file lacked the marketplace declaration |
| Marketplace cannot be declared | Uninstall omitted the explanation that the helper could return |
| Enabled required holder | Removing the required-holder exclusion left an unwanted disabled helper key next to web@tools |
| Import with a disabled optional plugin | The next update brought the helper back |
| New required dependency | The helper entry stayed false |
| Reinstall by name after removal | The named helper entry stayed false |
| Install by name with both files off | The base entry still read false at the first config assertion |

## Callers and test repairs

- `index.ts` calls `createUpdateOperations`, which calls `createPluginUpdateOperations`. The settling path serves `updatePlugins` and `beginPluginUpdateRun` for plugin and marketplace updates. `createConvergeOperation` uses the separate converge entry. Apply's `runSteps` calls `bringOptionalOfMove` for landed moves. Reinstall stays outside this path. `updatedRowFromOutcome` feeds update-cascade, dependency-move, marketplace/update.messaging and reconcile/notify. The wrapper keeps the existing materialization search policy and appends omissions after engine notes.
- `registerClaudePluginCommand` binds `makeEnableDisableHandler`, which calls `createEnableOperation` and then `createSetPluginEnabled`. Import and apply omit the cache. The typed path runs through `runSetEnabledOutcome`, `reportTypedOutcome`, `dispatchOutcome` and `composeEnableCascadeRows`. Repaired registration, enable context and marker-policy fixtures for the new binding and disabled row. Tests cover warnings, notices, failures, dependency enables and no-op calls.
- `runUninstallOutcome` settles the declaration after removal under the existing lock, before save. It uses scoped locations and `writeAdoptingConfigEntries` without constructing paths or writing JSON directly. It passes the result of `forgottenNote` to `composeUninstalledRow`. The install ledger and promotion result use `optionalDependenciesMember`. Import's `installOnePlannedPlugin` keeps the omitted keys through `importOptionalNote`, and `buildRepairPatchForScope` filters them through `turnedOffOptional`. Updated outcome tests for the key list and repair tests for scope and marketplace eligibility.
- `installPluginWithTransaction` and `promoteDependencyRecord` call `turnedOnPatch`, which uses `resolveInstallDeclaredEnabled`. Promotion goes through `declarePromotedPlugin`. The install transaction and `saveInstallDependencyPlanClosure` call `writeTurnedOnConfigEntries`, which uses the existing `overwriteDisabledMemberEntries` writer shared with enable. Replaced the DFEN-05 expectation that apply disables the newly installed plugin. Updated CR-06 tests for new and re-enabled members, both layers, local overrides and default-disabled roots. Corrected the lifecycle policy comment and pinned the catalog counts.

## Decisions Made

D-CPL5-07 awaits maintainer review. A disabled optional holder counts in its own scope. An enabled required holder prevents a refusal. A named `--local` install preserves the base file. Required members follow CR-06 across existing false entries in either layer. Import records only listed, eligible off choices. Apply, reset and import do not clear refusals.

Under WR-04, `installAutoupdateDependencies` records each scoped dependency row before selecting required installs. An optional attempt already reported in this command gets no second attempt. If it was left out and another plugin requires it, the next update or apply can install it.

The parity row is `shipped-with-limit`. A removal before any optional listing, or where the file cannot declare the marketplace, leaves no memory. The latter case explains the risk in the uninstall row. Reset reinstalls a declined plugin turned off.

## Verification

- PASS for the task acceptance commands in plan order. Task 1 returned 2, 2, 5, 19. Task 2 returned 2, 1, 1, 25. Task 3 returned 1, 3, 1, 3, 1, 0, 28. The combined tree retained all source counts and 28 scenarios.
- PASS for each typecheck and direct coverage selection, the marker and lifecycle architecture tests, catalog tests, feature gate, parity and formatting. The tracer selection passed twice before expansion. The catalog now has 418 states, 81,584 UTF-8 bytes and 436 presentations.
- PASS on the combined implementation for the three adapter selections. Task 1 passed 170 scenarios and 2,618 steps. Task 2 passed 147 and 2,072. Task 3 passed 294 and 4,045 including the lifecycle warm-up. The existing uninstall, enable, import and reset feature files are unchanged.
- The two shared catalog fixtures selected every source-test pair in Task 3. The hook ran static checks, unpaired tests and direct coverage. Its output for the build checks was:

```text
npm run check:commit.....................................................Passed
npm run check:parity.....................................................Passed
```

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The import helper and its test exceeded the complexity limit on the first commit attempt. Extracting the note helper and using table cases resolved it. The JSON reset process timed out once at 25 seconds. The complete selection passed with a private TMPDIR, lifecycle first, defined ordering and one worker. All deadlines stayed unchanged.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-24. The full relative plan path returned PMNF-03 as ready. The orchestrator owns shared state and the post-merge gate.

## Self-Check: PASSED

The worktree ledger measured three task commits. The subject lookup found no plan IDs under the required conventional subject format. Each recorded hash is an ancestor of HEAD. The file checks and coverage classification passed.
