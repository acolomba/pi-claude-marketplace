---
phase: 01-hook-runtime-foundation
plan: 06
subsystem: hooks
status: complete
tags: [hooks, handler-types, install, apply, reconcile, dependencies, cucumber]
requires:
  - "01-04: LedgerDegradationSignals.hookTypeMismatch, hookTypeMismatches on the resolver, and the install-row reason"
provides:
  - "ledgerDegradationSignals carries hookTypeMismatch, so every projection of an install ledger run carries it"
  - "installedRowDegradation copies hookTypeMismatch onto apply's installed rows"
  - "PluginInstalledOutcome and PluginBackfilledOutcome pick hookTypeMismatch; the reconcile installed, enabled, and backfilled rows push {hook type mismatch} after {orphan rewake}"
  - "CascadeMemberOutcome, CascadeInstalledRow, and InstallMissingDependencyOutcome pick hookTypeMismatch; the cascade member row pushes the reason"
  - "two adapter scenarios: the apply install row and the dependency's cascade row"
affects: [01-07, 01-08]
tech-stack:
  added: []
  patterns:
    - "A ledger signal rides every carrier that orphanRewake rides: the Pick lists widen, the spreads already copy it"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply-outcomes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - test/orchestrators/reconcile/notify.test.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - test/orchestrators/plugin/install-cascade.messaging.test.ts
    - test/orchestrators/plugin/install-flow-dependency-ledger.test.ts
    - features/plugin/apply.feature
    - features/plugin/install-dependencies.feature
key-decisions:
  - "The hook type mismatch reason rides every carrier of {orphan rewake} in the install family, at the position right after it, and moves no severity channel (HTYP-01, D-RG1-02)"
  - "Apply's dependency-install arm stamps the ledger signals on the root member's row only, as it does for orphanRewake (HTYP-01)"
requirements-completed: [HTYP-01]
duration: 29 min
completed: 2026-12-14
estimate:
  tokens: 90000
  tasks: 2
actuals:
  tokens: 9000
  tasks: 2
  commits: 2
plan_head_before: a85e3ec98b9845f7ecf120ff023ea253e2292a16
plan_head_after: bfc797b883d46d3e81d29bdef4d0b6b7004a6e32
coverage:
  - deliverable: "ledgerDegradationSignals and installedRowDegradation carry hookTypeMismatch"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-outcome.test.ts#projects the complete empty-plugin summary and preserves a caller pin"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/apply.test.ts#HTYP-01 / D-RG1-02: an install whose prompt hook sits on SessionStart names the hook type mismatch on its installed row"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/install-outcome.test.ts"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/reconcile/apply.test.ts"
        status: pass
  - deliverable: "The reconcile installed, enabled, and backfilled rows push {hook type mismatch} after {orphan rewake} at unchanged severity"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/reconcile/notify.test.ts#HTYP-01 / D-RG1-02: names a hook type mismatch on the <row> row at info severity"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/notify.test.ts#HTYP-01: puts hook type mismatch after orphan rewake and before the malformed tokens on the <row> row"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/reconcile/notify.test.ts"
        status: pass
      - kind: cucumber
        ref: "features/plugin/apply.feature#Applying a config that declares a plugin with a prompt hook on SessionStart names the hook type mismatch"
        status: pass
  - deliverable: "A dependency that an install cascade materializes names the mismatch on its own row"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-cascade.messaging.test.ts#HTYP-01 / D-RG1-02: a hook type mismatch alone stays informational"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-cascade.test.ts#a materialized member's outcome carries what its own ledger summary reported"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-dependency-ledger.test.ts#HTYP-01: carries the root's hook type mismatch on the outcome and on its member"
        status: pass
      - kind: cucumber
        ref: "features/plugin/install-dependencies.feature#Installing a plugin whose dependency has a prompt hook on SessionStart names the mismatch on the dependency's row"
        status: pass
      - kind: command
        ref: "npm run check:static"
        status: pass
---

# Phase 1 Plan 06: Hook type mismatch on apply and cascade rows Summary

The `{hook type mismatch}` reason now reaches every install-family row that `{orphan rewake}` reaches: the install ledger's signals carry it, `apply` prints it on the `(installed)` row of a plugin it installs, the reconcile enabled and backfilled rows render it, and a dependency that an install cascade brings in names it on its own row. No row changes severity because of it.

## Performance

- Start: 2026-12-14T19:24:00Z (estimated from the previous commit)
- End: 2026-12-14T19:52:32Z
- Duration: 29 min
- Tasks: 2
- Files: 15 modified, 0 created

## Accomplishments

- `ledgerDegradationSignals` returns `hookTypeMismatch: true` when the resolved plugin holds at least one entry in `hookTypeMismatches`, and leaves the key out otherwise. `installedPluginOutcome`, the reload dependency-install outcome, and `recordMaterializedMember` spread it, so `installPlugin` now fills the field that the COMPAT-01 key-set pin counts.
- `installedRowDegradation` in `reconcile/apply.ts` copies the signal like `orphanRewake`. It feeds the config install arm, the dependency-install root row, and the growth move.
- `PluginInstalledOutcome` and `PluginBackfilledOutcome` pick `hookTypeMismatch`. `PluginEnabledOutcome` already extends the whole shape.
- `installedRowFromOutcome`, `enabledRowFromOutcome`, and `backfilledRowFromOutcome` push `"hook type mismatch"` right after the orphan-rewake entry. Their doc comments name the token in the emit order.
- `CascadeMemberOutcome`, `CascadeInstalledRow`, and the `installed` arm of `InstallMissingDependencyOutcome` pick `hookTypeMismatch`. `composeCascadeMemberRow` pushes the reason after `orphan rewake` and before the malformed reasons.
- Two adapter scenarios: `apply` installs a declared plugin and names the reason on its row, and an install names it on the dependency's row while the root row has none.

## Task Commits

1. Task 1 (tracer): `a3ba435a` feat(hooks): name a hook type mismatch on apply's install rows
2. Task 2 (tdd): `bfc797b8` feat(hooks): name a dependency's hook type mismatch on its own row

## Verification

Every `<verify>` command of the plan was run and passed:

- Task 1: the four owner test files (579 cases pass), `npm run test:coverage:direct` for `install-outcome.test.ts`, `apply.test.ts`, and `notify.test.ts`, `npm run typecheck`, the four grep counts, and the adapter scenario "Applying a config that declares a plugin with a prompt hook on SessionStart names the hook type mismatch". With the `ledgerDegradationSignals` push disabled, the scenario failed on the `reasons` cell and the apply unit case failed. The tracer gate re-ran the verify before Task 2: Tracer verified end-to-end -- expanding.
- Task 2: the three owner test files (216 cases pass), `npm run test:coverage:direct` for each, the three grep counts, the adapter scenario "Installing a plugin whose dependency has a prompt hook on SessionStart names the mismatch on the dependency's row" (it failed with the member-row push removed), and `npm run check:static`. The first `check:static` run failed `format:check` on `install-cascade.messaging.test.ts`. The prettier fixer rewrote it, and `npm run format:check` then passed. Typecheck, lint, fallow (dupes included), test:corresponding, and check:features passed.
- Plan level: `install-outcome.test.ts`, `notify.test.ts`, `apply.test.ts`, `install-cascade.messaging.test.ts`, and `test/architecture/compat-01-no-expansion.test.ts` together (595 cases pass). The COMPAT-01 pin holds: `installPlugin` now writes the `hookTypeMismatch` key that the pin counts.
- The pre-commit hook (`npm run check:commit`) passed on both commits. The full `npm run check` was not run; the orchestrator runs it after the wave.

## TDD Gate Compliance

Task 2 carried `tdd="true"`.

- RED: the tests ran against the source with the member-row push removed. Two target cases in `install-cascade.messaging.test.ts` failed on their `deepStrictEqual` assertions ("HTYP-01 / D-RG1-02: a hook type mismatch alone stays informational" and "HTYP-01: a hook type mismatch sits after orphan rewake and before the malformed reasons"); 73 other cases passed. The TAP record is `/tmp/claude-1000/s/146450685420/scratchpad/01-06-red.tap` (scratch, not committed). The failures are the planned assertions, with no load or fixture fault. The `install-cascade.test.ts` and `install-flow-dependency-ledger.test.ts` cases pass at run time without the Task 2 source change, because Task 1's spread already carries the value; without the widened picks they fail the type check, which is the contract Task 2 adds.
- GREEN: `bfc797b8` makes all 216 cases pass.
- REFACTOR: none needed.
- The failing cases were committed with the implementation, as in 01-02, 01-04, and 01-05, because the commit hook runs the tests of a staged source-test pair and `--no-verify` is not allowed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The hooks fixture of `apply.test.ts`**
- Found during: Task 1
- Issue: the apply test needs a plugin with a SessionStart `prompt` hook. The fixture's `writeHooksConfig` chose between two hook shapes with nested conditions, and a third shape would have pushed it past the complexity limit.
- Fix: a `hookTypeMismatchHooks` flag on `PluginTree` and a `hooksConfigOf` helper that returns the whole hooks object for each flag. The two earlier shapes are unchanged.
- Files modified: `test/orchestrators/reconcile/apply.test.ts` (named by the plan)
- Commit: `a3ba435a`

**Total deviations:** 1 auto-fixed (a test fixture). **Impact:** no change of scope. No file outside the plan's list was changed.

## Questionable decisions

1. **The step that writes the hooks file.** The plan says to write the plugin's hooks file with the step `the marketplace {string} has the file {string} at its root with this text:`. That step writes at the marketplace root, but a plugin's hooks file lives in the plugin's own folder. I used `the published plugin {string} of the marketplace {string} has the file {string} with this text:`, as the 01-04 scenario does. The other option was the marketplace-root step with a `plugins/demo/hooks/hooks.json` path, which depends on how the fixture lays out the marketplace.
2. **Only the root row of apply's dependency install names the mismatch.** When `apply` installs a missing dependency, it builds one row per cascade member, but it copies the ledger signals onto the root member's row only. A second member's mismatch reaches no row there, exactly as its `{orphan rewake}` does today. I kept that path, as the plan says the reason follows `orphanRewake`. The other option was to read each member's own `hookTypeMismatch` (and `orphanRewake`) in `applyDependencyInstalls`, which changes the orphan-rewake behavior too, so I left it for a later plan or the maintainer.
3. **The backfill row waits for 01-07.** `backfilledRowFromOutcome` renders the reason, and `installedRowDegradation` copies it, but the growth move's `PluginUpdateOutcome` does not carry `hookTypeMismatch` yet. 01-07 carries the signal on the update rows, which makes the backfill row name it in a real run. The unit cases build the outcome by hand.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Ready for 01-08 and 01-11 in this wave, and for 01-07 in the next. 01-07 can rely on the reconcile enabled and backfilled projections: they render `{hook type mismatch}` once the enable, import, and update results carry `hookTypeMismatch`.

## Self-Check: PASSED

- FOUND: all 15 modified files exist on disk.
- FOUND: `a3ba435a` and `bfc797b8` are ancestors of HEAD.
