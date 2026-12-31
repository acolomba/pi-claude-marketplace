---
phase: 05-plugin-names-manifest-and-catalog
plan: "13"
subsystem: hook routing
tags: [hooks, plugin-names, notifications, parity]
requires:
  - phase: 05-07
    provides: Saved manifest names and componentPrefix
  - phase: 05-10
    provides: Component name changes on update rows
  - phase: 05-12
    provides: Version checks before plugin updates
provides:
  - One plugin per name for plugin hooks
  - Holder and remedy in info
  - Command warnings for waiting and displaced hooks
affects: [05-14, 05-15, hooks, reconcile, notifications]
actuals:
  tokens: 3130072
  basis: touched
  tasks: 3
  commits: 3
  plan_head_before: 2d1e4bad63d33a5860b91ce8a92553ab751a8c21
  plan_head_after: e22ec58f49e07db4aa3223241a6499f1adb12482
tech-stack:
  added: []
  patterns: [Scope and installation order, per-run row notes]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/name-holder.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/hook-names.ts
    - test/domain/components/hooks/name-holder.test.ts
    - test/orchestrators/plugin/hook-names.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/shared/notify-context.ts
    - features/hook/lifecycle.feature
    - docs/output-catalog.md
    - parity/hook-running.json
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-04 gives user scope priority, then the earlier install time and first key. Maintainer review pending."
patterns-established:
  - "Keep waiting plugins cached and choose holders when rebuilding routes."
  - "Compare claims at each cascade and append notes only to successful changes."
requirements-completed: [PHRN-06]
coverage:
  - id: D1
    description: One plugin runs plugin hooks per name while both skills keep their hooks
    requirement: PHRN-06
    verification:
      - kind: integration
        ref: "features/hook/lifecycle.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/domain/components/hooks/name-holder.test.ts"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: Info names the holder and gives a remedy
    requirement: PHRN-06
    verification:
      - kind: integration
        ref: "features/plugin/info.feature and features/hook/agent-install.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: Command rows identify waiting or displaced hooks in text and JSON
    requirement: PHRN-06
    verification:
      - kind: integration
        ref: "features/plugin/{install,enable,update,apply,autoapply}.feature (adapter)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/hook-names.test.ts"
        status: pass
      - kind: other
        ref: "test/architecture/catalog-uat/{catalog-contract,catalog-parser,catalog-wire}.test.ts"
        status: pass
    human_judgment: false
duration: 47 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 13: Plugin names and hook routing Summary

**One enabled plugin per name runs its plugin hooks. Disabling it lets the next copy run at the next event. Commands and info identify the other copy.**

## Performance

- Duration was 47 minutes, from 2026-12-28T12:57:55Z to 2026-12-28T13:44:50Z.
- Three tasks changed 68 files. The token estimate counts characters in the task diffs, touched file contents per task and verification logs divided by four.

## Accomplishments

- The router keeps every plugin cached, orders claims by user scope, textual install time and key, and routes skill hooks independently. The parity row `hook.behavior.two-plugins-with-one-manifest-name` now ships.
- Local info identifies the holder, escapes control characters and suggests disabling or uninstalling the unwanted copy. Untrusted projects, disabled plugins and copies without hooks claim nothing.
- Successful rows warn when a plugin waits or displaces a copy that still claims the name. Four catalog examples cover install, enable, update and info.

## Task Commits

1. `cdc5fad39` - feat: run the hooks of one plugin per name
2. `3456360a8` - feat: name the plugin whose hooks run in info
3. `e22ec58f4` - feat: warn when the hooks of a plugin stop

## Files Created/Modified

The four new modules and tests are listed above. The diff covers 17 extension files, 30 tests and fixtures, ten features, six documentation files, one parity ledger, CHANGELOG.md and three planning documents.

## Callers and data flow

- The public rebuild, skill start and skill end methods of `createHooksRouting` call `rebuildRoutingTablesWith`. So do registration and session start in `registerHooksBridgeWith`. Disk hydration gets the name and time from the record in `hydrateTargets`. The rebuild filters only plugin files.
- `hydrateInstalledHooks` calls `readAndCachePluginHooks` for each staged member. The install ledger calls it after promotion and ordinary install. The dependency ledger calls it after an install and in `saveInstallDependencyPlanClosure`. Other cache readers are `refreshHooksCacheAfterUpdate` from update finalization, `addCachedHooks` through `addCachedHooksAfterSave`, and `hydrateReEnabledMemberHooks` in enable cascades.
- `getPluginInfoWithReader` passes claims through `buildScopeBlock`, `buildBlock` and `readInstalledRecord`. A failed state read adds no claims. Info stays outside NETWORK_SEAMS.
- `resolveRows` calls `resolveRow`. Installed rows now keep both causes and dependency markers. `notifyWithContext`, `notifyUpdateWithContext` and `notifyReconcileAppliedWithContext` apply the run's notes. Search and unchanged updates bypass them.
- Command registration wraps `openNotificationRun` in the port that `runCommand` calls. `prepareResources` adds the watcher after project hydration. Other run callers for usage, forks, aliases, agent diagnostics, session materialization, background updates and hook dispatch keep their existing behavior. The watcher advances its snapshot between marketplace results.

## Verification

Node 26.15.1. Each task's automated command passed with 100% direct coverage on the selected pairs. The routing command passed again after commit, including the hook architecture tests, parity and all 12 lifecycle scenarios. Info and agent installation passed 51 scenarios. The eight final adapter files passed 269 scenarios and 3,886 steps. The built-in profile passed six more scenarios in update and apply. Catalog, wire schema, JSON documentation, severity, producer and compatibility tests passed. The catalog has 395 states, 413 presentations and 76,397 expected UTF-8 bytes.

### Before the changes

- First install and immediate disable both recorded the extra `watch` on the first prompt. The cross-scope case used project data. The skill case also ran `probe-guard`. The hookless control passed before the change. Temporarily giving that user copy a hook made it fail with `watch` instead of `guard`. The fixture was restored.
- Both info scenarios lacked plugin notes. After correcting the generated skill expectation to `demo-audit-skill`, both failed solely on the missing note.
- Install, enable, update, apply and autoapply returned info without the warning summary. The reconcile results counted success instead of a warning. The existing prompt and agent scenarios each received info on their second install.

### Unit repairs and hook output

Session fixtures now use separate keys and five matching labels. Independent router and prompt dedupe fixtures use distinct prefixes. Cache seeds include the original timestamp. The three direct install hydration calls supply saved records. Install, enable and swap tests check manifest names and times. No test or assertion was dropped.

The four catalog fixtures selected every source-test pair through `affectsEveryPair`. The normal commit hook for `e22ec58f4` reported:

```text
npm run check:commit.....................................................Passed
npm run check:parity.....................................................Passed
gitlint..................................................................Passed
```

Post-commit `npm run --silent check:static` passed typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, check:features and check:parity. All acceptance searches passed. The messaging builders, test/index.test.ts, lockfile and shared state, roadmap and requirements files are unchanged.

## Decisions Made

D-CPL5-04 awaits maintainer review. Background updates and the first load after upgrade have no result row. Info reports recorded claims, so a staged hook file that becomes unreadable can leave info and live routing out of sync. The docs describe the scope order and how to switch copies.

## Deviations from Plan

- **[Rule 3 - Missing draft]** The supplied archive contained no trial patch for this plan. All three tasks used the plan, research and current tree. The checks above cover the three task commits.
- **[Rule 2 - Generated documentation]** Task 1 also committed the regenerated parity index in docs/parity/README.md. The parity gate passed on `cdc5fad39`.

Two adjustments. Neither changed the specified behavior. The host supported IPv6 and cached peers, so all commits ran normally.

## Issues Encountered

The first commit attempt found a private return type in hook-names.ts. Using the specified Pick type cleared Fallow. The subject-only GSD scope query found no plan IDs under the repository's conventional commit policy. The persisted ledger and ancestry checks establish the three commits on this branch.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-14. The fresh full-path requirements.ready-ids query returned PHRN-06 ready with no blocked IDs, superseding the plan's anticipated empty list. The orchestrator owns shared updates and the merge gate.

## Self-Check: PASSED

All four created files exist and the three task commits are ancestors of HEAD. GSD classified all three deliverables as automatically covered with no errors.
