---
phase: 03-model-switch-hooks
plan: 06
subsystem: hooks
tags: [hooks, PostModelSwitch, install, apply, enable, import, update, notify]

requires:
  - phase: 03-model-switch-hooks
    provides: "`hookMatcherMismatches` on the resolver arms, `logHookMatcherMismatches`, and the reason on the install row (03-05); the `hook matcher mismatch` reason (03-04)"
provides:
  - "`hookMatcherMismatch` on `LedgerDegradationSignals`, set by `ledgerDegradationSignals` and copied by `degradationFromEnable`"
  - "`ledgerHookReasons` returns `orphan rewake`, `hook type mismatch`, `hook matcher mismatch`, in that order"
  - "`{hook matcher mismatch}` on the install cascade's dependency rows, on apply's install, enable, missing-dependency, and backfill rows, and on the enable, import enable, and update rows"
  - "The update writes one debug line per never-matching PostModelSwitch hook through `logHookMatcherMismatches`"
affects: [03-09]

actuals:
  tokens: 18900
  tasks: 3
  commits: 3
plan_head_before: 6eafe09da5c58303e6af7b61f17eb769397a543f
plan_head_after: bd4c832599be552f6e0c11c40a4b01230f468353

tech-stack:
  added: []
  patterns: []

key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/types.ts
    - docs/output-catalog.md
    - features/plugin/install-dependencies.feature
    - features/plugin/apply.feature
    - features/hook/model-switch.feature
    - features/plugin/enable.feature
    - features/plugin/import.feature
    - features/plugin/update.feature

key-decisions:
  - "The cascade member row, apply's install row, and apply's backfill row read their hook reasons through `ledgerHookReasons`, as both enable rows already did, so the order of the three hook reasons is written once"
  - "The enable outcome change moved from Task 3 to Task 2, because apply's enable row reads the enable outcome; the standalone enable scenario was seen red and committed with it"
  - "Apply's backfill row carries the signal too, because it reads the update outcome as it reads the type signal"

patterns-established: []

requirements-completed: [HEVT-02]

coverage:
  - id: D1
    description: "The install cascade names `{hook matcher mismatch}` on the row of the dependency that has the matcher, after `{hook type mismatch}`, once, at severity info"
    requirement: "HEVT-02"
    verification:
      - kind: automated_ui
        ref: "features/plugin/install-dependencies.feature#Installing a plugin whose dependency has a PostModelSwitch matcher that matches no Claude Code model name names the mismatch on the dependency row"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-cascade.messaging.test.ts#HEVT-02"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/shared.test.ts#ledgerHookReasons"
        status: pass
    human_judgment: false
  - id: D2
    description: "Apply names the reason on its install, enable, and missing-dependency rows"
    requirement: "HEVT-02"
    verification:
      - kind: automated_ui
        ref: "features/plugin/apply.feature#Applying a config that declares a plugin with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/apply.feature#Applying a config that enables a disabled plugin with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch"
        status: pass
      - kind: automated_ui
        ref: "features/hook/model-switch.feature#Apply that installs a missing dependency names the hook matcher mismatch on the row of the closure member that has the hook"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/notify.test.ts#HEVT-02"
        status: pass
    human_judgment: false
  - id: D3
    description: "Enable, import, and update name the reason on their rows; update logs each hook"
    requirement: "HEVT-02"
    verification:
      - kind: automated_ui
        ref: "features/plugin/enable.feature#Enabling a disabled plugin with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/import.feature#Importing settings that enable a disabled plugin with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch"
        status: pass
      - kind: automated_ui
        ref: "features/plugin/update.feature#Updating to a version with a PostModelSwitch matcher that matches no Claude Code model name names the hook matcher mismatch"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#HEVT-02"
        status: pass
    human_judgment: false

duration: 50min
completed: 2026-12-15
status: complete
---

# Phase 3 Plan 6: The hook matcher mismatch on every verb that materializes a plugin Summary

**`{hook matcher mismatch}` now reaches every row that `{hook type mismatch}` reaches: the install cascade's dependency rows, apply's install, enable, missing-dependency, and backfill rows, and the enable, import, and update rows. It comes once per plugin, right after the hook type mismatch, and moves no severity.**

## Performance

- **Duration:** about 50 min
- **Started:** 2026-12-15T18:05Z
- **Completed:** 2026-12-15T18:55Z
- **Tasks:** 3
- **Files modified:** 31 (0 created, 31 modified)

## Accomplishments

- `shared.ts`: `LedgerDegradationSignals.hookMatcherMismatch` (D-RG3-02), copied by `degradationFromEnable`. `ledgerHookReasons` returns the new reason after `hook type mismatch`.
- `install-outcome.ts`: `ledgerDegradationSignals` sets the signal when the resolver recorded a never-matching matcher. Every projection of a ledger summary spreads it, so the cascade members and the missing-dependency install get it with no further edit.
- `install-cascade.messaging.ts`: `composeCascadeMemberRow` reads its hook reasons through `ledgerHookReasons`.
- `enable-disable.ts`: the enable root sets the signal from the resolved plugin, and the orchestrated outcome copies it. The standalone row already read `ledgerHookReasons`.
- `reconcile/apply.ts`, `apply-outcomes.ts`, `notify.ts`: the signal rides the install, member, and backfill outcomes. `installedRowFromOutcome` and `backfilledRowFromOutcome` now read `ledgerHookReasons`, as `enabledRowFromOutcome` did.
- `import/execute.ts`: `enableDegradation` copies the signal.
- `update-swap.ts`: the update logs each never-matching hook through `logHookMatcherMismatches` and sets the signal. `update-row.ts` names the reason after the hook type mismatch. The comment on `PluginUpdateUpdatedOutcome` now counts four live signals of eight.
- `docs/output-catalog.md`: the apply dependency-install paragraph names the new reason. No catalog state or example changed.
- Seven twin scenarios, each a copy of its hook type mismatch scenario with a `command` hook on PostModelSwitch under matcher `opus`.

## Task Commits

1. **Task 1: The install cascade names the hook matcher mismatch on the dependency row** - `30e08c5f` (feat)
2. **Task 2: Apply names the hook matcher mismatch on its install, enable, and missing-dependency rows** - `886f97f2` (feat)
3. **Task 3: Enable, import, and update name the hook matcher mismatch** - `bd4c8325` (feat)

## Verification

- Task 1 `<verify>` chain, as written: exit 0, run once before the commit (the tracer gate re-ran nothing new). It ran the 4 test modules, direct coverage of the 4 pairs, the grep checks, `check:features`, the anchored scenario (1 passed), and 103 scenarios of `install-dependencies`, `model-switch`, and `handler-types` under the adapter profile.
- Task 2 `<verify>` chain: exit 0 with one check replaced (see deviation 3). The first two runs stopped at that check; the second run of the combined direct coverage had looked like a coverage failure, but the quiet output hid that the grep after it was the failing step. Direct coverage of `apply.ts`, `apply-outcomes.ts`, and `notify.ts` passes alone and together. The chain ran the 3 anchored scenarios (1 passed each) and 89 scenarios of `apply` and `model-switch`.
- Task 3 `<verify>` chain, as written: exit 0. It ran 5 test modules, direct coverage of 4 pairs, the grep checks, `check:features`, the 3 anchored scenarios, and 86 scenarios of `enable`, `import`, and `update`.
- Also run, because the change reaches them: `enable-disable.test.ts` with direct coverage, and the whole `enable.feature` (19 scenarios), in Task 2; `install-flow-dependency-ledger`, `install-flow-ledger`, `install-flow`, `compat-01-no-expansion`, and the tests of every module that imports `install-cascade.messaging.ts`, `ledgerDegradationSignals`, `reconcile/notify.ts`, `reconcile/apply.ts`, `update-row.ts`, `update-swap.ts`, `import/execute.ts`, or `orchestrators/types.ts` (2,941 tests, all pass); the four catalog-uat modules (80 pass); `npm run typecheck`. `npm run check:commit` passed in the hook on all three commits.
- Red runs, kept in the scratch directory:
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-06-red-task1.txt`: 1 scenario, 1 failed at `Then the result lists these plugins:`. The `lib@tools` row's `reasons` cell was `''`, and the scenario expects `hook matcher mismatch`.
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-06-red-task2.txt`: 3 scenarios, 3 failed at the same step. The two apply rows read `''`, and the member row read `dependency installed` where the scenario expects `dependency installed, hook matcher mismatch`. Task 1's change did not make any of them pass: the missing-dependency row needs `installedRowDegradation` in `apply.ts`, and the apply enable row needs the enable outcome.
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-06-red-task2-enable.txt`: the standalone enable scenario, 1 failed at the same step with `''`. It ran before the `enable-disable.ts` change.
  - `/tmp/claude-1000/s/146450685420/scratchpad/03-06-red-task3.txt`: the import and update scenarios failed at the same step with `''`. The enable scenario passed there, because Task 2 had already made its change.

## Each read of the hook type mismatch signal (from the 03-05 list)

Each place now reads the matcher signal beside the type signal:

- `shared.ts`: `LedgerDegradationSignals`, `degradationFromEnable`, `ledgerHookReasons` (Task 1).
- `install-outcome.ts`: the signal projection `ledgerDegradationSignals` (Task 1).
- `install-cascade.ts`: the `CascadeMemberOutcome` `Pick` (Task 1).
- `install-cascade.messaging.ts`: the `CascadeInstalledRow` `Pick`, and the row now calls `ledgerHookReasons` (Task 1).
- `enable-disable.ts`: the enable root (line 525), the orchestrated outcome (line 2984), and the standalone row comment; the row (line 3274) already called `ledgerHookReasons` (Task 2).
- `reconcile/apply.ts`: `installedRowDegradation`, which feeds the install, member, and backfill outcomes (Task 2).
- `apply-outcomes.ts`: both `Pick`s, on `PluginInstalledOutcome` and `PluginBackfilledOutcome` (Task 2).
- `reconcile/notify.ts`: `installedRowFromOutcome` and `backfilledRowFromOutcome` call `ledgerHookReasons`; `enabledRowFromOutcome` already did (Task 2).
- `import/execute.ts`: `enableDegradation` (Task 3).
- `update-swap.ts`: the debug lines and the outcome (Task 3).
- `update-row.ts`: `updatedRowFromOutcome` (Task 3).
- `orchestrators/types.ts`: the comment that counts the live signals (Task 3).
- `docs/output-catalog.md` near line 4456 (Task 2).
- `test/orchestrators/plugin/install-flow-dependency-ledger.test.ts`: its HTYP-01 case now also checks the matcher signal on the member (Task 1).

The grep of `extensions/` for `hookTypeMismatch`, `logHookTypeMismatches`, and `MismatchedHook` finds no read of the type signal without the matching read of the matcher signal.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `test/architecture/compat-01-no-expansion.test.ts` lists the install outcome's signals**
- **Found during:** Task 1
- **Issue:** `Record<InstallSignalKey, true>` failed to compile once the shared shape gained `hookMatcherMismatch`. The test exists to force this choice. The file is in no plan's list.
- **Fix:** Added `hookMatcherMismatch: true`; the count went from four to five. `installPlugin` does write it, through `ledgerDegradationSignals`.
- **Commit:** `30e08c5f`

**2. [Rule 3 - Blocking] The enable outcome change moved from Task 3 to Task 2**
- **Found during:** Task 2
- **Issue:** The apply enable scenario stayed red after the apply changes, because apply's enable row reads the enable outcome of `enable-disable.ts`, which Task 3 was to change.
- **Fix:** Task 2 changed `enable-disable.ts` and its test, and wrote the standalone enable scenario first and saw it red. Task 3 kept the enable scenario's verify checks, which passed.
- **Commit:** `886f97f2`

**3. [Plan conflict] One grep check of Task 2's `<verify>` cannot pass as written**
- **Found during:** Task 2
- **Issue:** The check wants the text `hookMatcherMismatch` in a code line of `reconcile/notify.ts`. The action says to route both copies through `ledgerHookReasons` where they would repeat each other. I did that, so `notify.ts` no longer names either signal.
- **Fix:** Kept the routing. I replaced that one check with `grep -cF 'ledgerHookReasons(outcome)' notify.ts` at 3 or more and ran the rest of the chain unchanged (exit 0). The unit cases in `notify.test.ts` prove each row carries the reason.
- **Commit:** `886f97f2`

**4. [Rule 2 - Missing] Apply's backfill row and test files outside the list**
- **Found during:** Tasks 2 and 3
- **Issue:** The backfill outcome reads the type signal through `installedRowDegradation`, and its row through `notify.ts` line 1128, which the plan names. Its unit case is in `apply.test.ts`, which Task 3 does not list, and its outcome comes from the update runner, which only Task 3 changes.
- **Fix:** Task 2 carried the signal on the backfill row; Task 3 extended the growth move case in `apply.test.ts`. `install-flow-dependency-ledger.test.ts` and `docs/output-catalog.md` were changed as the orchestrator asked.
- **Commits:** `886f97f2`, `bd4c8325`

**Total deviations:** 4. **Impact:** no behavior beyond the plan's, except the backfill row (see Questionable decisions 1).

## Questionable decisions

1. **The backfill row has no scenario.** Apply's growth move names the reason on its `{components now supported}` row. No scenario shows it, because none shows the hook type mismatch there either, and the setup (a plugin whose supported set grew) is heavy. Unit cases cover it in `notify.test.ts` and in the growth move case of `apply.test.ts`. The plan forbids adding the signal to a verb without a scenario on that verb's row. I read the backfill row as a row of `apply`, which now has three scenarios. The other option was to leave the backfill row without the reason, which would make it differ from the type signal.
2. **The `notify.ts` grep check.** See deviation 3. The other option was to write the reason inline in `notify.ts` a second time, which the plan's action asked me not to do.
3. **Existing unit cases extended, not copied.** In `shared.test.ts`, `install-cascade.test.ts`, `install-outcome.test.ts`, `install-flow-dependency-ledger.test.ts`, `notify.test.ts`, `apply.test.ts`, `enable-disable.test.ts`, `import/execute.test.ts`, and `update-row.test.ts`, the HTYP-01 cases now carry both signals and check both reasons in order, and their titles name HEVT-02. In `update-swap.test.ts` the HTYP-01 loop became a table with a third row for the matcher. The other option was a sibling case for each, which would add near-copies that `fallow dupes` reports.
4. **`install-cascade.messaging.ts` imports `ledgerHookReasons` from `shared.ts`.** It took only a type from there before. Both are in `orchestrators/plugin/`, so no boundary rule applies, and the import closes no cycle (the hook passed fallow). The other option was a second inline copy of the order.
5. **`update-row.ts` keeps its inline reasons.** The plan's check wants the literal there, so it does not call `ledgerHookReasons`. Its order is still orphan rewake, hook type mismatch, hook matcher mismatch.
6. **Not changed: import's fresh-install row.** Import names neither hook mismatch on a plugin it installs fresh; only its enable row reads the signals. That was so before this plan, and the plan scopes import to its enable row. I did not change it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All 31 modified files exist, and `git diff --name-only 6eafe09d..bd4c8325` lists them.
- Commits `30e08c5f`, `886f97f2`, and `bd4c8325` are ancestors of HEAD.
