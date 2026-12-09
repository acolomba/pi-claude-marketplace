---
phase: 05-complete-records
plan: 01
subsystem: persistence
tags: [state, records, gen-05, writers]
status: complete

requires: []
provides:
  - every plugin record writer fills hookEntries, mcpServerConfigs, mcpBundle, dependencyDisabled, userConfig, and compatibilityBasis with explicit values
  - complete shared test seeds, with the earlierRecordOmits opt-out for the reader-fallback cases
affects: [05-11, 05-12]

actuals:
  tokens: 17200
  tasks: 2
  commits: 2
plan_head_before: e52478ffe1944efb59a1c97896c1751d755c7ed8
plan_head_after: 73907c98

tech-stack:
  added: []
  patterns:
    - "Assign, never delete: a writer writes [], false, or null instead of removing a field"
    - "Writer tests compare the record loadState reads back, not the in-memory one"

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/convergence.ts
    - test/edge/handlers/marketplace-seed.ts
    - test/orchestrators/scope-state-seeds.ts
    - test/orchestrators/plugin/seed-unconstrained-target.ts

key-decisions:
  - "InstallLedgerContext.hookEntries is required and starts as [] in the context literal; the hooks phase overwrites it when the plugin declares hooks"
  - "The update swap gates the hooks slug and hookEntries on the hooks commit's own verdict (hookEntries !== undefined), which fails exactly when failedPhases has hooks"
  - "userConfigFieldsOf and replaceUserConfig use Required<Pick<PluginInstallRecord, \"userConfig\">>, so no caller can pass an empty field bag"

requirements-completed: [GEN-05]

duration: 95min
completed: 2026-12-06
---

# Phase 5 Plan 01: Complete record writers Summary

Every plugin record writer (install state phase, update swap, disabled-update refresh, convergence placeholder) now writes the six GEN-05 fields with explicit empty values (`[]`, `[]`, `false`, `false`, `null`, `"neutral"`), and the shared test seeds build the same complete records, while the schema still accepts their absence.

## Performance

- Tasks: 2 of 2
- Commits: 2 (`89bb0daf`, `73907c98`)

## Task Commits

1. Task 1: every record writer fills the six fields; round-trip tests: `89bb0daf` (`feat(state): write every plugin record field with an explicit value`)
2. Task 2: complete shared seeds, with the reader-fallback opt-out: `73907c98` (`test(state): seed complete plugin records`)

## What changed

- `persistence/state-io.ts`: `mcpBundle` schema is `Type.Optional(Type.Boolean())`; `userConfigFieldsOf(undefined)` returns `{ userConfig: null }`; `unreadableUserConfigOf` and `recordedOptionsOf` read `null` as no options, like an absent field; `replaceUserConfig` assigns. Docs of the `userConfig` and `mcpBundle` members and of these functions now say a writer writes `null` and `false`.
- `install-outcome.ts`: the state phase writes `hookEntries: [...installCtx.hookEntries]`, `mcpBundle: installCtx.resolved.mcpBundle === true`, and `dependencyDisabled: false`. The LOAD-02 comment now says the literal `false` is the clear and the field is never carried from `existing`.
- `update-swap.ts`: `commitUpdateHooks` returns `[]` when version B declares no hooks; `applyPerBridgeResources` assigns a copy of the entries and never deletes; `applyAllSuccessRecordFields` assigns `mcpBundle` as a boolean.
- `update-preflight.ts`: `nextDisabledPin` passes `mcpBundle` (the boolean) to the projection; `refreshDisabledRecord` assigns `record.mcpBundle`. `disabledPinProjection` is unchanged.
- `convergence.ts`: `PLANNED_INSTALL_RECORD` carries the six fields.
- Docs only: `buildEnableCascadeMemberPhase` (`enable-disable.ts`), `buildDependencyDisabledLift` (`reconcile/plan.ts`), and the `dependencyDisabled` note in `reconcile/README.md` now say the state phase writes `false`.
- Seeds: `pluginRecord` (`scope-state-seeds.ts`), `installedRecord` (`seed-unconstrained-target.ts`), and `buildInstalledPluginRecord` (`marketplace-seed.ts`) write the six fields. `SeededRecordInput.earlierRecordOmits` leaves out `hookEntries` or `mcpServerConfigs`.

## New tests

- `state-io.test.ts`: "GEN-05: saves and loads back null options and a false bundle flag"; "D-PG10-14: reads a record with null options as a plugin that declares none"; "D-PG10-25: reads a record with null options as readable"; table row "validates D-PG10-14 null options" (accepted).
- `install-outcome.test.ts`: "GEN-05: an install of a plugin that declares nothing saves a record that loads back complete".
- `update-swap.test.ts`: "GEN-05: an all-success swap to a version that declares nothing saves a record that loads back complete". The previous record carries a hook entry, a server, the bundle flag, and options, so each field must change.
- `update-preflight.test.ts`: "GEN-05: a disabled update to a version that declares nothing saves a record that loads back complete".
- `info.test.ts`: "plugin info manifest absent: D-100-03: a legacy record with no hookEntries key and no hooks slug renders no `hooks:` line and no reason". See Deviations.

## Converted tests

Each test keeps its subject. Only what it expects of the written record changed.

- `state-io.test.ts`: "validates MREC-01 a false bundle flag" now expects accepted. "D-PG10-14: gives no field ..." is renamed "D-PG10-14 / GEN-05: gives null options for a plugin that declares no options" and expects `{ userConfig: null }`. "D-PG10-15: removes a record's recorded options when the fields given hold none" is renamed "D-PG10-15 / GEN-05: records null options when the fields given hold null" and expects `{ userConfig: null }`.
- `install-outcome.test.ts`: "preserves installedAt while replacing an existing disabled record" expects `hookEntries: []`, `mcpBundle: false`, `dependencyDisabled: false`, `userConfig: null`. "LOAD-02: re-materializing a held-down record drops the dependency marker" expects `dependencyDisabled === false`, not a missing key. "MREC-01 / D-MB-04: records every declared server ..." expects `mcpBundle: false`. "D-PG10-14: records no userConfig field ..." is renamed "D-PG10-14: records null options for a plugin that declares no options" and expects `null`.
- `update-swap.test.ts`: the three AGENT-01 cases (through `assertAgentsMigrated`), "D-18-15: an overwrite policy commits over a previous agent file a user edited", and both D-PG3-03 cases (through `ordinaryAgentRecord`) expect `hookEntries: []`, `mcpBundle: false`, `userConfig: null`. In the D-PG3-03 / NFR-3 case, the intent-mark record after the failed workflows commit also expects `hookEntries: []`, because the hooks commit succeeded. "MREC-01: a swap to a version without a bundle drops the recorded bundle flag" is renamed "... records no bundle" and expects `mcpBundle: false`. "D-PG10-15: a swap ... removes the recorded options" is renamed "... records null options" and expects `userConfig: null`.
- `update-preflight.test.ts`: "D-P3-02: a disabled update rewrites a legacy pin whose only change is the neutral basis" and "MREC-01: a disabled legacy record without recorded MCP servers gains them on its next update" expect `mcpBundle: false`, `userConfig: null`. "D-PG10-15: a disabled update removes the recorded options ..." is renamed "... records null options when the plugin declares none" and expects `null`. "MREC-01: a disabled update records a bundle flag and drops it when the bundle goes" is renamed "... and records no bundle when the bundle goes" and expects `unbundledFlag: false`.
- `update-flow.test.ts`: "PROV-02/PROV-03: update never promotes a dependency record's provenance" expects `hookEntries: []`, `mcpBundle: false`, `userConfig: null`. It runs twice because `update-swap.test.ts` imports this module.
- `install-flow-ledger.test.ts`: "install forwards explicit map-model and version-pin entrypoint options" expects all four new values.
- `materialize-latest.test.ts`: "swaps the offered version in and records it in cascade mode" and "REI-01: a policy that does not skip the recorded revision restores its deleted skill" expect `hookEntries: []`, `mcpBundle: false`, `userConfig: null`.
- `operations.test.ts`: "WR-03: installPlugin of a hooks-declaring plugin ...", "setPluginEnabled(false) unstages ...", and "reinstallPlugin replaces ..." expect `mcpBundle: false`, `userConfig: null`, `dependencyDisabled: false`.
- `dependency-move.test.ts`: "moves a dependency into range and reports its update row by its full key" expects `hookEntries: []`, `mcpBundle: false`, `userConfig: null`.
- `enable-disable.test.ts`: "EDEP-01 / LOAD-02: enabling a consequence-disabled member clears its dependencyDisabled marker" expects `false`, not `undefined`.
- `reconcile/apply.test.ts` (15 cases): each re-materialized record now reads `dependencyDisabled: false`. A record the run did not rebuild through the install ledger keeps the seeded absence (`undefined`). The local seed of this file still omits the field. The key-presence checks (`Object.hasOwn(..., "dependencyDisabled")`) in the failing cases became value checks. Exact changes:
  - "LOAD-03 / MISS-01 ...": keeper `false`.
  - "LOAD-02: a satisfied dependency lifts the hold ...": `false` (comment rewritten).
  - "LOAD-02: restoring the dependency lifts the whole chain ...": alfa and bravo `false`.
  - "D-09-07: a marker-held dependent ...": `false`.
  - "D-09-08 ...": app and lib `false`.
  - "D-PL2-01 / GHB-03 ...": `[true, false], [true, undefined], [false, true]`.
  - "D-PL2-14 ...": `[true, undefined], [true, false], [true, false]`.
  - "D-26 / D-PL2-18 ...": `false, undefined, false`.
  - "WR-08 ...": `false, undefined, undefined, false`.
  - "D-26: a held-down plugin ...": all `false`.
  - "D-MB-07 / APPLY1-01 ...": `false`.
  - "D-P3-13 / APPLY1-01: with no MCP implementation ...": `false, undefined`.
  - "D-09-07 / D-P3-13: with no MCP implementation ...": `false, undefined, false`.
  - The two "D-09-07 / D-P3-13: under pi-mcp-adapter / under Pi's built-in MCP ..." cases: third record `false`.
- `test/integration/mcp-server-records.test.ts`: "MREC-01 / D-MB-04: an install records every declared server in merge order, unexpanded, the blocked one included" expects `mcpBundle: false`, not a missing key.
- `info.test.ts`: the 13 named cases gained `earlierRecordOmits` and nothing else.

## Deleted tests

None.

## Orphans

None. `npx fallow dead-code` reports no issue.

## Stragglers

None. Every touched file is in `files_modified`.

## For the flip

- The opted-out info cases (all in `test/orchestrators/plugin/info.test.ts`):
  - The 12 hooks cases, `earlierRecordOmits: ["hookEntries"]`: INFO-11 recorded hooks slug; INFO-11 declaration order; D-100-03 / ENBL-12 legacy record with no hookEntries key; D-96-03 no materialized file; D-96-03 malformed config; NFR-10 traversal slug refused; NFR-10 traversal slug named in the debug log; D-96-03 permission denied; OPIC-F27 required reader; INFO-10 / D-96-03 partial record with three reasons; ENBL-16 / D-96-03 disabled record container; D-96-04 hooks-degraded `--fetch` skip note.
  - MREC-02 / BLT-05 "under builtin info stamps a server of an earlier record that the legacy reader re-resolves", with `["mcpServerConfigs"]`.
  - A 14th case, added here: "plugin info manifest absent: D-100-03: a legacy record with no hookEntries key and no hooks slug renders no `hooks:` line and no reason", with `["hookEntries"]`.
  - All 14 go with `readStateOnlyHookEntries`, `readLegacyServers`, and `SeededRecordInput.earlierRecordOmits`. The local `installed` type in `info.test.ts` also has an `earlierRecordOmits` member, which goes with them.
- `InstallLedgerContext.hookEntries` is `readonly HookSummaryEntry[]` (required). The context literal in `runInstallLedgerBody` sets it to `[]`, and the hooks phase overwrites it when the plugin declares hooks. The state phase copies it with no fallback.
- In the update swap, `commitUpdateHooks` returns `Promise<readonly HookSummaryEntry[]>` (`[]` for no hooks). `commitUpdatePhase3a` keeps `hookEntries: readonly HookSummaryEntry[] | undefined`, where `undefined` means the hooks commit threw. `applyPerBridgeResources` gates the hooks slug and `hookEntries` on `hookEntries !== undefined`, not on `!failedPhases.has("hooks")`. The two are equivalent: the hooks failure is pushed only in that commit's catch. This way the record never takes a `[]` default that the type does not justify.
- `userConfigFieldsOf` returns `Required<Pick<PluginInstallRecord, "userConfig">>`, and `replaceUserConfig` takes the same type. The flip can narrow the reader checks to `=== null` and drop the `=== undefined` arm.
- `refreshDisabledRecord` carries `hookEntries` and `dependencyDisabled` from the existing record, because it rebuilds no record. Once the flip lands, every record holds them, so the carried values are complete. A disabled record's `hookEntries` still describe the version it held before a disabled update. That is unchanged behavior, outside this plan.
- `test/orchestrators/plugin/update-flow.test.ts`'s `makePluginRecord`, `update-preflight.test.ts`'s `pluginRecord`, and the local seed in `reconcile/apply.test.ts` still build records without the six fields. They are not shared seeds, so this plan left them. The flip will find them.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] One info case outside the 13 named ones uses the opt-out**
- **Found during:** Task 2, at `npm run check`.
- **Issue:** Once the seeds wrote `hookEntries: []`, no seeded case reached the `slugs.length === 0` arm (`{ kind: "none" }`) of `readStateOnlyHookEntries` in `info.ts`. That function runs only for a state-only record without `hookEntries`, and all 12 named hooks cases carry a hooks slug. Direct coverage of `info.ts` fell to 550 of 551 branches, and the gate failed. The plan's probe found the 13 failing cases, but it did not run direct coverage.
- **Fix:** Added one case that pins that arm, a legacy record with no `hookEntries` key and no hooks slug, which renders no `hooks:` line and no reason. It uses `earlierRecordOmits: ["hookEntries"]`. That breaks the plan's "only the 13 named cases opt out" rule. The case belongs to the same reader-fallback class, and the flip deletes it with the others. No existing case changed its subject. One other option was tried and reverted: adding `hookEntries` to the MREC-02 case's opt-out. That case takes the manifest-present path and never reaches the state-only reader.
- **Files modified:** `test/orchestrators/plugin/info.test.ts`
- **Commit:** `73907c98`

**2. [Rule 3 - Blocking] A clone group between the convergence placeholder and a seed**
- **Found during:** Task 2, at `npm run fallow`.
- **Issue:** `pluginRecord` in `scope-state-seeds.ts` and `PLANNED_INSTALL_RECORD` in `convergence.ts` formed a 9-line clone group (`dup:eed9477b`).
- **Fix:** Moved the six fields to the end of the seed literal. No fallow marker was added.
- **Files modified:** `test/orchestrators/scope-state-seeds.ts`
- **Commit:** `73907c98`

### Judgement calls (no plan deviation)

- The hooks gate in `applyPerBridgeResources` changed from `!failedPhases.has("hooks")` to `hookEntries !== undefined`. This follows the plan's request to keep the type honest about the "hooks commit threw" case without an unreachable branch. Its docs and the `finalizeUpdateRecord` and `commitUpdateHooks` docs now name the new gate.
- The disabled-update GEN-05 test pins `partition: "skipped"` (reason "already disabled"), which `refreshDisabledPluginUpdate` returns for a disabled record whose revision changed. This is the code's intended behavior. The plan states no partition for this new test.
- In the GEN-05 install test, `saveState` runs directly after `runInstallLedger`, because the ledger leaves the save to its caller's guard. The test then loads the scope back and compares the loaded record.
- The `reconcile/apply.test.ts` expectations pin `undefined` for records the run did not re-materialize, because this file's local seed still omits the field. The flip will turn those into `false`.

## Baselines

The plan's baselines were taken at `2c2ef40c`, and this tree is at `e52478ff`. Every acceptance grep's HEAD value matched: each edit replaced a fragment that occurred exactly once, and the delete-line count of the update modules measured 3 against `e52478ff`. All after-values match the EXPECT values. The six optional schema lines still number 6. Only the `mcpBundle` `Type.Optional` line is removed in the schema diff.

## Verification

- Task 1 verify command: exit 0. It ran typecheck, the 12 named unit files (1911 tests), direct coverage of the five sources, lint, fallow, and `npm run test:integration`.
- Task 2: the 31 importers of the seeds (2210 tests) passed. `npm run check` then exited 0 on the final tree, with direct coverage complete, the cucumber profiles at 2568 and 249 scenarios passed, and fallow clean.
- No cucumber scenario was added or changed. The plan changes no user-visible behavior: the records only gain explicit empty values that every reader already treats like absence.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- Commits `89bb0daf` and `73907c98` are on the branch.
- The modified files listed above exist.
