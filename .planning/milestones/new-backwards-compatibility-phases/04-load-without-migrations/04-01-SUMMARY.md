---
phase: 04-load-without-migrations
plan: 01
subsystem: reconcile
status: complete
tags: [reconcile, config, migration-removal, fail-safe]
requires: []
provides:
  - "plan.ts::plansRemovalWithoutBaseConfig, the D-NBC-06 predicate"
  - "reconcile.messaging.ts::composeMissingBaseConfigCause"
  - "a read pass, pending, and autoapply setter that write no config"
affects:
  - "load, autoapply load, apply, pending, autoapply on|off"
tech-stack:
  added: []
  patterns:
    - "one pure predicate beside planReconcile, called at every read site"
key-files:
  created:
    - features/plugin/missing-config.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/plan.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/read-pass.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/pending.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/autoapply-setting.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/reconcile.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/types.ts
    - extensions/pi-claude-marketplace/persistence/config-merge.ts
    - features/plugin/configuration.feature
    - test/index.test.ts
    - .planning/PROJECT.md
  deleted:
    - extensions/pi-claude-marketplace/persistence/migrate-config.ts
    - test/persistence/migrate-config.test.ts
    - features/plugin/config-migration.feature
decisions:
  - "D-NBC-06: with no claude-plugins.json, a plan that would uninstall a plugin or remove a marketplace stops the scope on one claude-plugins.json (failed) {not found} row whose cause names reset --keep-data; a plan with no removal runs as before"
  - "The guard decides on the first plan (no LOAD-01 verdict), because neither the uninstall nor the removal bucket reads the verdict"
  - "pending plans against the merged view; the state projection (buildConfigFromState, mergedViewForPlanning) is gone"
metrics:
  duration: "about 3 h"
  completed: 2026-12-06
estimate_ref:
  tokens: 230000
  tasks: 2
actuals:
  tokens: 44000
  tasks: 2
  commits: 3
plan_head_before: 0ed9ca54
plan_head_after: af76d98e0a531bcb7564a36fb21a916b4c39b60c
---

# Phase 04 Plan 01: Load without the config migration Summary

The load no longer writes `claude-plugins.json` from `state.json`. With no base config, a load, an autoapply load, `apply`, `pending`, and `autoapply on|off` stop any scope whose plan would uninstall a plugin or remove a marketplace, on one `claude-plugins.json (failed) {not found}` row that names the `reset --keep-data` remedy. A plan with no removal runs as before.

## Commits

| Commit | Message |
| --- | --- |
| 601808b3 | feat(reconcile): stop a scope with no base config before it removes |
| ffbd270f | test(index): seed the base config beside the enabled plugin record |
| af76d98e | docs(reconcile): describe the load without the config migration |

## What changed

- `plan.ts::plansRemovalWithoutBaseConfig(base, plan)`: true when the base config is `absent` and the plan has an uninstall or a marketplace removal.
- `reconcile.messaging.ts::composeMissingBaseConfigCause(scope)`: the row's cause, naming `/claude:plugin reset --scope <scope> --keep-data`.
- `read-pass.ts`: the first-run write, its try/catch, and the `MigrateConfigSaveError` arm are gone. After the first plan, the guard returns `plan: undefined` with one `invalid-block` outcome (`reason: "not found"`). `readPassFailureOutcome` now always names `state.json`, and `runScopeIsolated` reuses it.
- `pending.ts`: plans against `outcome.merged`. `buildConfigFromState`, `mergeScopeConfigs` use, `MergedConfig`, and `mergedViewForPlanning` are gone. The guard pushes the not-found block and skips the scope. `buildInvalidConfigBlock` and `notifyInvalidConfigs` take a reason.
- `autoapply-setting.ts`: a new `base-config-missing` write outcome; the setter reports the not-found block and writes nothing.
- `apply-outcomes.ts`: `MigrateConfigSaveError` deleted.
- Rendered block, as pinned in `pending.test.ts` and the scenarios: `⊘ claude-plugins.json [<scope>] (failed) {not found}` with a child row and cause, severity error, tally `2 failures` (the block and its child row, as the CFG-03 block already counts).

## Failing without the change

`features/plugin/missing-config.feature`, run under the adapter profile on the tree before Task 1 (sources restored to `0ed9ca54`, `migrate-config.ts` included):

1. "A load with no config stops the scope on the missing base config and changes nothing" -- failed: the session reported no results (the migration wrote the config, so the load was silent).
2. "An autoapply load with no base config stops the scope on the missing base config and changes nothing" -- failed: no results.
3. "Pending with no base config lists the missing base config instead of the plan" -- failed: pending printed the LAYER-06 "A plugin operation has failed." block, 1 failure.
4. "Applying with no base config stops on the missing base config and keeps the plugin installed" -- failed: apply printed the LAYER-06 summary, 1 failure.
5. "Autoapply on with no base config refuses on the missing base config and writes nothing" -- failed: `autoapply-status` info, and the config was written.

Scenarios 6 to 8 ("A load writes no base config when the local config declares every record", "Applying with no base config changes nothing when the local config declares every record", "Autoapply on writes the base config when the local config declares every record") pass on both trees: they pin the pass-through.

## Deleted tests and scenarios

- `test/persistence/migrate-config.test.ts` (whole file, every case): its subject, `persistence/migrate-config.ts`, is deleted (RMV-02).
- `read-pass.test.ts`: "MIG-01: a recorded scope with no config gains a base config built from its state before it plans" -- replaced by the two D-NBC-06 cases (stop on removal; pass-through when the local config declares every record). "S3: a refused first-run config write rejects with the base config's attribution" and "S3: a refused first-run config write stops the scope with a row naming the base config and runs no MCP move" -- the write they refuse no longer exists.
- `pending.test.ts`: "MIG-01: an absent base config plans against the state projection instead of an empty desired state", "MIG-01 / NFR-5: the pre-migration projection is read-only and never writes the base config", "MIG-01 / D-20: a local-only marketplace merges over the state projection as a will-add header and adds no uninstalls", "LAYER-06 / MIG-01: before the first-run migration, a local layer missing the marketplace the migration declares reports the layer error", "FIX-02: the pending view leaves out what the local config declares, as the load's migration does" -- the state projection is gone; each became the D-NBC-06 case on the same seed (removal, NFR-5 writes nothing, uninstall-only, LAYER-06 now listing the not-found block, local declares every record).
- `autoapply-setting.test.ts`: "AAP-04 / MIG-01: set into an absent base config first captures the scope's recorded plugins" -- became the D-NBC-06 refusal case, plus a new pass-through case. "AAP-04 / MIG-01: set into an absent base config beside an invalid local config writes nothing, so the migration can still run" -- retitled to D-03 (same assertions, no migration reason).
- `apply-outcomes.test.ts`: `describe("MigrateConfigSaveError")` / "preserves the failing config path and errno cause while naming only the basename" -- the class is deleted.
- `test/integration/load-reconcile-race.test.ts`: "Concurrent first-load race: two first applies against state with legacy autoupdate and no claude-plugins.json leave one config whose single marketplace carries the legacy autoupdate" -- it raced the first-run write; with no write it has no subject. Its helpers `seedStateRaw` and `readConfigRaw` went with it.
- `features/plugin/config-migration.feature` (13 scenarios):
  - Moved to `configuration.feature` unchanged except for the Background's offers step: "A load reports a config that is not valid and keeps it byte for byte", "A load reports an unreadable local config and writes no project config" (CFG-03).
  - Became guard scenarios in `missing-config.feature`: "Pending before the first-run migration reports the local config's missing marketplace and writes no project config (MIG-01, LAYER-06)" (now scenario 3) and "Applying before the first-run migration stops on the local config's missing marketplace and keeps the plugin installed (MIG-01, LAYER-06)" (now scenario 4).
  - Became a pass-through scenario: "The first load writes no project config when the local config declares every record" (now scenario 6).
  - Deleted, because each asserts the config the first-run write produced: "The first load after the user deleted the config writes it with a disabled plugin's enabled state", "Pending shows nothing to apply after the first load rebuilt the user config", "The first load after the user deleted the config leaves out a plugin installed only as a dependency", "The first load after the user deleted the config declares a dependency the user disabled as disabled", "A later load keeps the user's edit to the config the first load wrote", "A reload in the terminal keeps the user's edit to the config the first load wrote", "Pending shows nothing to apply after the first load rebuilt the project config", "The first load leaves the local config's marketplace out of the project config it writes".

## Stragglers

- `test/index.test.ts` (outside `files_modified`), 9 cases: "rechecks live mode before load mutation stage 4", "NFR-2 / D-MB-10: a live mode that fails before the built-in MCP resync skips only the resync, and the plugin PATH work still runs", "appends the recorded plugin's binaries to the process PATH and records them in the ledger (PENV-01)", "contains one aggregate discovery failure and recovers through the same callback", "still answers when the hooks' MCP server refresh fails (NFR-2)", "still answers when the plugin PATH recompute fails (NFR-2)", "D-PG10-23: a load in a trusted project sets the project plugin's option variables", "D-PG10-23: a load in an untrusted project removes the project's option variables, reading trust no more often", "still answers when the plugin option apply fails (NFR-2)". Their shared seed `seedEnabledPlugin` wrote `state.json` with no config and relied on the migration. Fixed by giving the seed the base config that declares its marketplace and plugin (the same config the migration wrote, and that `seedEnabledPluginWithMissingDependency` already writes); no assertion changed. Commit ffbd270f. The commit hook missed it because `index.test.ts` pairs with `index.ts`, which Task 1 did not stage; the full `npm run check` caught it.
- `test/orchestrators/reconcile/load.test.ts` and `apply.test.ts` (in `files_modified`) needed no change.

## Orphans

- `persistence/config-merge.ts::mergeScopeConfigs`: fallow reported it as an unused export once `pending.ts` stopped importing it. `loadMergedScopeConfig` in the same module still calls it, and 7 test files import it (two of them, `install-flow-ledger.test.ts` and `enable-disable.test.ts`, are the parallel plan's), so it keeps the export with a `fallow-ignore-next-line unused-export` marker naming those consumers.
- Test helpers left unused by the deletions and removed: `withoutTempSuffix` (`read-pass.test.ts`), `seedStateRaw` and `readConfigRaw` (`load-reconcile-race.test.ts`), and the `STATE_SCHEMA_VERSION` import there.

## Left for DOC-03

- `docs/output-catalog.md` about line 3995 (the CFG-03 "Invalid config abort" section has no `{not found}` variant for the missing base config) and line 4011 (names the MIG-01 migration in the LAYER-06 entry).
- `.planning/codebase/ARCHITECTURE.md` lines 137, 170, and 173 and `.planning/codebase/STRUCTURE.md` line 80 (name `migrate-config.ts` and the MIG-01 config migration in the load). AGENTS.md pulls ARCHITECTURE.md in.
- `.planning/PROJECT.md` D-NBC-05 row: its rationale says `readPassForScope` runs `migrateFirstRunConfig`. Kept as that decision's record.
- `.agents/skills/cucumber/rules/layout.md` line 156 (the Phase 8 row) stays as the milestone record, with the RMV-02 sentence added to line 166.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `mergeScopeConfigs` kept exported with a fallow marker**
- **Found during:** Task 1
- **Issue:** fallow dead-code reported the export unused after pending stopped importing it; removing the export would break 7 test files, two owned by the parallel plan.
- **Fix:** `fallow-ignore-next-line unused-export` marker with the consumers named.
- **Files modified:** `extensions/pi-claude-marketplace/persistence/config-merge.ts` (outside `files_modified`)
- **Commit:** 601808b3

**2. [Rule 3 - Blocking] `composePendingReport` cognitive complexity**
- **Found during:** Task 1
- **Issue:** the guard raised fallow's cognitive score to 17 (limit 15).
- **Fix:** extracted `recordedMarketplaceLocations(scope, state)` (returns tuples; the map is built just before `locateCandidate`), and moved the FSTAT-06 and PRN-02 pushes after the guard, so a stopped scope pushes neither.
- **Files modified:** `pending.ts`
- **Commit:** 601808b3

**3. [Rule 3 - Blocking] Inline reason union**
- **Found during:** Task 1
- **Issue:** a named `ConfigBlockReason` type tripped fallow's private-type-leak on the exported `notifyInvalidConfigs`.
- **Fix:** the literal union `"invalid manifest" | "not found"` is written inline.
- **Commit:** 601808b3

**4. [Rule 1 - Bug] `test/index.test.ts` seed relied on the migration**
- See Stragglers. Commit ffbd270f.

### Judgement calls

- The two CFG-03 scenarios moved to `configuration.feature` drop their own "offers these plugins demo 1.0.0" step, because that file's Background already has it.
- `apply.ts` header contract lists the read pass in code order: merged config load, CFG-03, LAYER-06, the LOAD-01 verdict, the plan, then the D-NBC-06 guard.
- `readPassFailureOutcome` lost its sentinel arm and is reused by `runScopeIsolated`'s catch.
- The guard runs on the first plan, before the LOAD-01 verdict and the dependency re-plan, because neither removal bucket reads the verdict (pinned by a `plan.test.ts` case that compares the buckets with and without a verdict).
- The tally and row order match the plan: block plus child row, `2 failures`, severity error.

## Verification

- `npm run check` on the combined tree: static, unpaired, integration, and the cucumber suite (adapter 2585 scenarios, builtin 268, all passed) passed; direct coverage stopped on `test/index.test.ts`. After the straggler fix, `test/index.test.ts` passes alone (57/57) and `npm run test:coverage:direct:all` passes (405 records); the fix commit's hook ran `check:static` and `test:unpaired` green.
- The Task 1 hook failed once on the known flake `test/architecture/ssh-git-host.test.ts` "fails a reset, naming the pid, while a held probe still runs"; the file passed alone (44/44) and the retry passed.
- `grep -c "RMV-02 later removed" .agents/skills/cucumber/rules/layout.md` is 1; no `MIG-01` mention remains under `extensions`, `test`, `features`, `scripts`, `eslint.config.js`, `rule-packs`, or `.agents` outside the layout milestone record.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: features/plugin/missing-config.feature
- MISSING (deleted on purpose): persistence/migrate-config.ts, test/persistence/migrate-config.test.ts, features/plugin/config-migration.feature
- FOUND: 601808b3, ffbd270f, af76d98e
