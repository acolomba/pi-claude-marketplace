---
phase: 01-hook-runtime-foundation
plan: 07
subsystem: hooks
status: complete
tags: [hooks, handler-types, enable, import, update, apply, cucumber]
requires:
  - "01-04: LedgerDegradationSignals.hookTypeMismatch, degradationFromEnable's copy, and logHookTypeMismatches"
  - "01-06: the reconcile enabled and backfilled rows render {hook type mismatch}, and installedRowDegradation copies the signal"
provides:
  - "hookTypeMismatch on the fresh enable outcome and on the orchestrated enabled result; {hook type mismatch} on the standalone enable row"
  - "enableDegradation copies hookTypeMismatch, so import's enable row names it"
  - "hookTypeMismatch on the updated outcome; updatedRowFromOutcome names it on both row forms"
  - "commitUpdateHooks writes the update-parse debug line before its early return"
  - "ledgerHookReasons in orchestrators/plugin/shared.ts: the {orphan rewake} and {hook type mismatch} reasons of the two enable rows"
  - "four adapter scenarios: enable, apply's enable arm, import's enable arm, and update"
affects: [01-08, 01-09]
tech-stack:
  added: []
  patterns:
    - "A ledger signal rides every carrier that orphanRewake rides, right after it in the brace, and moves no severity"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/notify.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
    - extensions/pi-claude-marketplace/orchestrators/types.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/shared.test.ts
    - test/orchestrators/import/execute.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/plugin/update-row.test.ts
    - test/orchestrators/reconcile/apply.test.ts
    - features/plugin/enable.feature
    - features/plugin/apply.feature
    - features/plugin/import.feature
    - features/plugin/update.feature
key-decisions:
  - "The enable and update families name {hook type mismatch} right after {orphan rewake} and move no severity channel (HTYP-01, D-RG1-02)"
  - "The update parse writes the debug line before its early return, so a version whose only hooks are of the third result still logs them; reinstall shares that parse (HTYP-01)"
  - "The reinstall row names neither {orphan rewake} nor {hook type mismatch}; info names the hook (HTYP-01)"
requirements-completed: [HTYP-01]
duration: 25 min
completed: 2026-12-14
estimate:
  tokens: 100000
  tasks: 3
actuals:
  tokens: 9200
  tasks: 3
  commits: 3
plan_head_before: 0dc9184a482ddac2aae9ae2b6a2333a49513bf4a
plan_head_after: 4121f820fb64ca6719d52cd251c4ec68a327b781
coverage:
  - deliverable: "An enable of a disabled plugin names the mismatch, standalone and through apply"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts#HTYP-01: orchestrated enable of a plugin with a prompt hook on SessionStart carries the hook type mismatch"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts#HTYP-01 / D-RG1-02: standalone enable names the hook type mismatch at info severity"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts#HTYP-01: standalone enable puts hook type mismatch after orphan rewake and before the malformed tokens"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/enable-disable.test.ts"
        status: pass
      - kind: cucumber
        ref: "features/plugin/enable.feature#Enabling a disabled plugin with a prompt hook on SessionStart names the hook type mismatch"
        status: pass
      - kind: cucumber
        ref: "features/plugin/apply.feature#Applying a config that enables a disabled plugin with a prompt hook on SessionStart names the hook type mismatch"
        status: pass
  - deliverable: "Import's enable arm names the mismatch"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/import/execute.test.ts#HTYP-01 / D-RG1-02: re-enabling a record with a hook type mismatch names it at info severity"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/import/execute.test.ts"
        status: pass
      - kind: cucumber
        ref: "features/plugin/import.feature#Importing settings that enable a disabled plugin with a prompt hook on SessionStart names the hook type mismatch"
        status: pass
  - deliverable: "The update family names the mismatch on every row updatedRowFromOutcome builds, and the update parse logs it"
    human_judgment: false
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#HTYP-01: a swap to a version with a prompt hook on SessionStart <label> carries the mismatch and logs it once"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-row.test.ts#HTYP-01 / D-RG1-02: names a hook type mismatch on both row forms without moving the base severity"
        status: pass
      - kind: unit
        ref: "test/orchestrators/reconcile/apply.test.ts#HTYP-01 / D-RG1-02: a growth move names the hook type mismatch its re-materialize found at info severity"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/update-swap.test.ts"
        status: pass
      - kind: command
        ref: "npm run test:coverage:direct -- test/orchestrators/plugin/update-row.test.ts"
        status: pass
      - kind: cucumber
        ref: "features/plugin/update.feature#Updating to a version with a prompt hook on SessionStart names the hook type mismatch"
        status: pass
      - kind: command
        ref: "npm run check:static"
        status: pass
---

# Phase 1 Plan 07: Hook type mismatch on the enable and update rows Summary

An enable, an import that enables, and an update now name `{hook type mismatch}` on the row of a plugin whose hooks include one that Claude Code does not run on its event. The reason comes right after `{orphan rewake}` and never changes the row's severity. The update parse writes one debug line for each such hook. Apply's growth move (the backfill row) names the reason too, now that the update outcome carries it.

## Performance

- Start: 2026-12-14T20:51:52Z
- End: 2026-12-14T21:16:40Z
- Duration: 25 min
- Tasks: 3
- Files: 17 modified, 0 created

## Accomplishments

- `enable-disable.ts`: the fresh enable outcome sets `hookTypeMismatch: true` when the resolved plugin holds at least one entry in `hookTypeMismatches`. The orchestrated `enabled` result copies it. `freshEnableRow` names the reason after `orphan rewake` and before the malformed tokens. Its doc comment gives the new emit order.
- `ledgerHookReasons` in `orchestrators/plugin/shared.ts` returns `["orphan rewake"?, "hook type mismatch"?]`. `freshEnableRow` and `enabledRowFromOutcome` (reconcile) both use it (see Deviations).
- `import/execute.ts`: `enableDegradation` copies `hookTypeMismatch`. Import's enable row now passes it to `enabledRowFromOutcome`.
- `update-swap.ts`: the updated outcome sets `hookTypeMismatch: true` beside the orphan-rewake spread. `commitUpdateHooks` calls `logHookTypeMismatches` as its first statement, before the early return for a version with no hooks file.
- `update-row.ts`: `updatedRowFromOutcome` names the reason after `orphan rewake` on both row forms. The axis list, the emit-order comments, and the severity note name it.
- `types.ts`: the WR-01 sentence on `PluginUpdateUpdatedOutcome` now says that three of the seven inherited signals are live.
- Four adapter scenarios. Each fails with the source change undone: enable, apply's enable arm, import's enable arm, and update.
- A unit case in `apply.test.ts` proves that a real growth move (backfill row) now prints `{components now supported, hook type mismatch}` at info. The case fails with the update-swap spread disabled.

## Task Commits

1. Task 1 (tracer): `0624dc7d` feat(hooks): name a hook type mismatch when a plugin is enabled again
2. Task 2 (tdd): `1a4d1d9c` feat(hooks): name a hook type mismatch on import's enable row
3. Task 3 (tdd): `4121f820` feat(hooks): name a hook type mismatch on the updated row

## Verification

I ran every `<verify>` command of the plan, and each passed:

- Task 1: `enable-disable.test.ts` (209 cases), its direct coverage, the four grep counts, and both adapter scenarios. With the fresh-outcome spread disabled, both new scenarios failed and 01-06's apply install scenario still passed. Tracer gate (end-of-phase mode, automated verify only): I re-ran the verify after the final Task 1 change and it passed. Tracer verified end-to-end -- expanding.
- Task 2: `execute.test.ts` (124 cases), its direct coverage, the two grep counts, and the adapter scenario. The scenario failed with the copy disabled.
- Task 3: `update-swap.test.ts`, `update-row.test.ts`, and `test/orchestrators/types.test.ts` together (422 cases). Then the direct coverage of `update-swap.test.ts` and of `update-row.test.ts`, the four grep counts (the `Two of the` count is 0), the adapter scenario (it failed with the spread disabled), and `npm run check:static` (typecheck, lint, lint:workflows, fallow, format:check, test:corresponding, and check:features all passed).
- Extra direct coverage runs, for the files the deviation touched: `shared.test.ts`, `notify.test.ts`. Both pass at 100 percent.
- Plan level: the four owner test files together (754 cases pass). The four new scenarios plus 01-06's apply scenario under the adapter profile: 5 pass.
- Checks run before the last code commit, as the orchestrator asked:
  - `npm run fallow`: exit 0.
  - `npm run test:unpaired`: exit 0. A TAP run of the same globs counted 1,079 tests, 1,079 pass, 0 fail.
  - `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature`: 5 scenarios and 51 steps pass.
- The pre-commit hook (`npm run check:commit`) passed on all three commits. I did not run the full `npm run check`; the orchestrator runs it after the wave.

Phase parity gate (`for f in $(grep -rl orphanRewake extensions/pi-claude-marketplace); do grep -q hookTypeMismatch "$f" || echo "missing: $f"; done`): it printed nothing. 17 extension files name `orphanRewake`, and each of them also names `hookTypeMismatch`.

## TDD Gate Compliance

Tasks 2 and 3 carried `tdd="true"`. Task 1 is a tracer, and I wrote its cases first as well.

- Task 1 RED: the three new cases ran against the old source. All 3 failed on their assertions (TAP record `/tmp/claude-1000/s/146450685420/scratchpad/01-07-red-task1.tap`, `# pass 0`, `# fail 3`).
- Task 2 RED: the new case failed on its `deepStrictEqual` (the actual value was `enableSignals: {}`). TAP record: `01-07-red-task2.tap` in the same scratch folder.
- Task 3 RED: the tests ran against the HEAD copies of `update-swap.ts` and `update-row.ts`. 4 target cases failed with `ERR_ASSERTION` / `testCodeFailure`. The clean-candidate case passed, as it should (TAP record `01-07-red-task3.tap`). No case failed because of a load, syntax, or fixture fault.
- GREEN: each task's commit makes all of its cases pass. REFACTOR: none.
- The commit hook runs the tests of a staged source-test pair, and `--no-verify` is not allowed. So I committed the failing cases together with their implementation, as the earlier plans did. The scratch TAP files are not committed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fallow clone group between the two enable rows**
- Found during: Task 1 (the first commit attempt failed in the hook's `fallow dupes`)
- Issue: once `freshEnableRow` named the new token, its reasons block matched the one in `enabledRowFromOutcome` (`reconcile/notify.ts`) over 11 lines. `fallow dupes` fails on any clone group.
- Fix: I added `ledgerHookReasons(signals)` to `orchestrators/plugin/shared.ts`, which builds the two hook reasons in order, and made both enable rows use it. `shared.test.ts` has five data rows for it.
- Files modified: `orchestrators/plugin/shared.ts`, `test/orchestrators/plugin/shared.test.ts`, `orchestrators/reconcile/notify.ts` (none named by the plan)
- Commit: `0624dc7d`

**2. [Rule 2 - Missing test] A real backfill row**
- Found during: Task 3, as the orchestrator's notes asked
- Issue: 01-06 left the backfill row's reason proven only by hand-built outcomes.
- Fix: a growth-move case in `test/orchestrators/reconcile/apply.test.ts`. It uses 01-06's `hookTypeMismatchHooks` tree flag and prints `{components now supported, hook type mismatch}` at info. It fails with the update-swap spread disabled.
- Files modified: `test/orchestrators/reconcile/apply.test.ts` (not named by the plan)
- Commit: `4121f820`

**3. [Rule 1 - Bug] A blank line inside the `updatedRowFromOutcome` JSDoc**
- Found during: Task 3, in the emit-order sentence that the plan asked me to change
- Issue: the comment had an empty line with no ` *` in the middle of the sentence.
- Fix: I joined the sentence while I added the new token.
- Commit: `4121f820`

**Total deviations:** 3 auto-fixed (1 blocking clone group, 1 missing test, 1 comment fix). **Impact:** no change of scope. Extra files: `orchestrators/plugin/shared.ts`, `test/orchestrators/plugin/shared.test.ts`, `orchestrators/reconcile/notify.ts`, `test/orchestrators/reconcile/apply.test.ts`.

## Questionable decisions

1. **A helper instead of a clone marker.** fallow reported the two enable rows as one clone group. I moved the two hook reasons into `ledgerHookReasons` in `plugin/shared.ts` and used it in those two rows only. The other option was a `fallow-ignore-next-line code-duplication` marker in each file. The project accepts such markers for reviewed groups, but a helper removes the copy. I did not use the helper in `update-row.ts`: its header says it is a leaf module that imports only the outcome types and the shared notify vocabulary, and the inline spread there makes no clone group. The install row, the cascade member row, and the reconcile installed and backfilled rows keep their inline spreads, as 01-04 and 01-06 wrote them.
2. **The count in the `types.ts` sentence.** The plan asked for "three of the six signals are live ... the other three stay pinned `never`". `LedgerDegradationSignals` has seven members, and `PluginUpdateUpdatedOutcome` pins four of them to `never` (`unsupported`, `stagedAgents`, `stagedMcpServers`, `stagedWorkflows`). I wrote "Three of the seven are live ... the other four are pinned `never`". The grep gate (`Two of the` = 0) passes. The comment on the pinned members still says "the three inherited signals" while it lists four. That count was already wrong before this plan, and I left it unchanged.
3. **The update scenario's first version has no hooks.** The plan says that version 1 has only a command hook. The feature's Background installs `demo` 1.0.0 before any scenario step runs, so version 1 has no hooks file. Version 1.1.0 gets both the command hook and the SessionStart `prompt` hook. The scenario still fails without the change. The other option was a new scenario outside the Background, which would repeat its setup.
4. **The parity check found no unlisted carrier.** The loop printed nothing. There are two known omissions, and the loop cannot see either of them, because neither file reads `orphanRewake`:
   - The reinstall row: `reinstalledRowFromOutcome` in `extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts:199` reads neither signal. The reinstall parse goes through `commitUpdateHooks`, so it now writes the debug line.
   - Import's install arm: the non-enable branch of `installedRow` in `extensions/pi-claude-marketplace/orchestrators/import/execute.ts:765` carries no ledger signal.

   Both stay as they are, as the plan and 01-CONTEXT say.
5. **Apply's dependency install still names the mismatch on the root row only.** This is as 01-06 recorded. I did not change it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Every command that materializes a plugin with a hook of the third result now names it on its row, except reinstall, which names neither signal. The orchestrator's full `npm run check` after this wave is the next gate. 01-09 (the decision rows and the docs, wave 5) is the last plan of the phase. HTYP-01 stays open in REQUIREMENTS.md until 01-09 has its summary (`requirements.ready-ids` reports it blocked).

## Self-Check: PASSED

- FOUND: all 17 modified files exist on disk.
- FOUND: `0624dc7d`, `1a4d1d9c`, and `4121f820` are ancestors of HEAD.
