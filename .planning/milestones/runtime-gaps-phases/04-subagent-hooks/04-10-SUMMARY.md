---
phase: 04-subagent-hooks
plan: 10
subsystem: hooks
status: complete
tags: [hooks, pi-subagents, companion-marker, enable, update, reinstall, cucumber]
requires:
  - phase: 04-09
    provides: needsPiSubagents, and hookEntries on InstallLedgerSummary
provides:
  - the predicate at both staged-agent signals of enable-disable.ts (the enable root and an enabled dependency)
  - the predicate at the update and reinstall result (declaresAgents of swapPluginUpdate)
  - the predicate at the record-based promotion and already-installed results
  - needsPiSubagents takes undefined entries as no hook
  - the marker rule in docs/output-catalog.md
affects: [04-11]
tech-stack:
  added: []
  patterns:
    - "Every site that decides the agents dependency calls needsPiSubagents; only the stagedAny sum of install-outcome.ts keeps the agent count alone"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/domain/components/hooks/pi-subagents-need.test.ts
    - features/plugin/enable.feature
    - features/plugin/reinstall.feature
    - docs/output-catalog.md
key-decisions:
  - "An update decides the marker from the hook entries it committed, never from the old record, so a version whose hooks stop needing pi-subagents loses the marker (HMAT-01)"
  - "needsPiSubagents reads undefined entries as no hook, because a swap's committed entries are undefined when its hooks commit did not run"
requirements-completed: [HMAT-01, HMAT-02]
duration: 23min
completed: 2026-12-16
actuals:
  tokens: 8200
  tasks: 2
  commits: 2
plan_head_before: 99de49f578cb91c9c26820f7b3b8bfc878609956
plan_head_after: 310630f5226a62b8e401eb14c28251999659c73a
coverage:
  - id: D1
    description: "The enable row says requires pi-subagents for a plugin whose only hook guards the Agent tool, when pi-subagents is missing"
    requirement: HMAT-01
    verification:
      - kind: other
        ref: "features/plugin/enable.feature#Enabling a disabled plugin whose only hook guards the Agent tool without pi-subagents names the missing companion"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts#HMAT-01 / HMAT-02: a re-enable whose only staged hook matcher ${label} when pi-subagents is unloaded"
        status: pass
    human_judgment: false
  - id: D2
    description: "An enabled dependency's row names pi-subagents for a dependency whose only hook listens to SubagentStop"
    requirement: HMAT-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts#HMAT-01: enabling a plugin turns on a dependency whose only hook listens to SubagentStop and names pi-subagents on its row"
        status: pass
    human_judgment: false
  - id: D3
    description: "The update and reinstall result declares agents from the hook entries the update committed, in both directions"
    requirement: HMAT-01
    verification:
      - kind: other
        ref: "features/plugin/reinstall.feature#Reinstalling a plugin whose only hook listens to SubagentStart without pi-subagents names the missing companion"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts#HMAT-01 / HMAT-02: a swap ${label}"
        status: pass
    human_judgment: false
  - id: D4
    description: "The record-based promotion and already-installed results read the record's stored hook entries"
    requirement: HMAT-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-results.test.ts#HMAT-01 / HMAT-02: a declaration-only install whose stored tool hook matcher ${label}"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-results.test.ts#HMAT-01 / HMAT-02: an enabled dependency promoted without materializing ${label}"
        status: pass
    human_judgment: false
  - id: D5
    description: "The output catalog says the marker comes from staged agents or from a hook that only pi-subagents can run"
    requirement: HMAT-01
    verification:
      - kind: other
        ref: "grep -cF 'a hook that only pi-subagents can run' docs/output-catalog.md (4)"
        status: pass
    human_judgment: false
---

# Phase 04 Plan 10: The pi-subagents marker for hooks on enable, update, and reinstall Summary

Enable, update, and reinstall now show `{requires pi-subagents}` for a plugin whose staged hooks can run only with pi-subagents, as install, list, and info already do. Every orchestrator site that decides the `agents` dependency calls `needsPiSubagents`. Only the `stagedAny` sum of `install-outcome.ts` keeps the agent count alone, because it counts staged artifacts.

## Performance

- **Duration:** about 23 min (2026-12-16T15:25Z to 2026-12-16T15:48Z)
- **Tasks:** 2 of 2
- **Files:** 11 modified, none created

## What was built

- **Enable (`enable-disable.ts`).** The enable root's `stagedAgents` signal and the enabled dependency's row both call `needsPiSubagents` with the staged agent count and the summary's `hookEntries`. Nothing else in the enable or disable flow changed.
- **Update and reinstall (`update-swap.ts`).** `declaresAgents` of the updated outcome calls `needsPiSubagents` with the staged agent count and the hook entries this update committed. Reinstall runs the same swap through `materialize-latest.ts`, and `reinstall-record.ts` passes `run.declaresAgents` on, so it follows. The update reads what it committed, not the old record: a version whose hooks no longer need pi-subagents loses the marker, and a version that gains such a hook gets it.
- **Record-based results (`install-flow-results.ts`).** The promotion of an enabled dependency that is not re-materialized, and the already-installed result, call `needsPiSubagents(record.resources.agents.length, record.hookEntries)`.
- **The predicate (`pi-subagents-need.ts`).** `needsPiSubagents` now accepts `undefined` entries and reads them as no hook. See "Deviations".
- **Catalog (`docs/output-catalog.md`).** The marker paragraph states the rule: a plugin has the `agents` dependency when it stages an agent or a hook that only pi-subagents can run. The reconcile-enable, enable, and partial re-enable passages say the same. No example block changed.
- **Scenarios.**
  - New in `features/plugin/enable.feature`: "Enabling a disabled plugin whose only hook guards the Agent tool without pi-subagents names the missing companion". The install uses the `, which warned` form. The disable uses the plain form, because the disable row is `info`: the scenario passed that step in the red run.
  - New in `features/plugin/reinstall.feature`: "Reinstalling a plugin whose only hook listens to SubagentStart without pi-subagents names the missing companion".

## The apply and import rows

These files pass the value on. Each now gets it from a site that calls the predicate:

- **`shared.ts`** (`enableRowDependencies`, the `dependencies.push("agents")`): reads `stagedAgents` of the enable outcome, which `enable-disable.ts` sets through the predicate.
- **`reconcile/notify.ts`**: the `plugin-enabled` arm goes through `enabledRowFromOutcome`, and a converged move with an enable through `enableRowDependencies(enable)`. Both read the enable outcome. The `plugin-installed` arm reads `InstallPluginOutcome.declaresAgents`, which comes from the install sites of 04-09 and the record-based results of this plan.
- **Apply.** Install rows come from the install outcome. Enable rows come from the enable outcome. Convergence moves run through the update runner, so they read the swap's `declaresAgents`.
- **`import/execute.ts`**: the installed rows read `outcome.declaresAgents` of the install outcome, and the enabled rows read `outcome.stagedAgents` of the enable outcome.
- **`update-row.ts`, `update-cascade.ts`, `reinstall-record.ts`**: pass the swap's `declaresAgents` on.
- The `declaresAgents: false` literals in `update-preflight.ts`, `update-flow.ts`, `materialize-latest.ts`, `background-pass.ts`, `marketplace/update.ts`, and `reconcile/apply.ts` belong to skipped and failed outcomes, which show no marker.

A comment in `reconcile/notify.ts` above the `plugin-enabled` arm still says that no dependencies come from the enable outcome. The code under it calls `enabledRowFromOutcome`, which does read them. The comment was out of date before this plan, and I left it unchanged.

## Commits

| Task | Commit | Title |
| ---- | ------ | ----- |
| 1 (tracer) | 43a78c9d | feat(hooks): name pi-subagents for hooks that need it on enable |
| 2 | 310630f5 | feat(hooks): name pi-subagents for hooks on update and reinstall |

## Red evidence

- **Task 1.** `/tmp/claude-1000/s/146450685420/scratchpad/04-10-red-task1.txt`: the enable scenario failed at `Then the result has these fields:`. The severity was `info` where `warning` was expected, and the `summary` row `A plugin operation needs attention.` was missing. Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-10-green-task1.txt`. Tracer gate on the committed tree: `/tmp/claude-1000/s/146450685420/scratchpad/04-10-tracer-gate.txt` (`1 scenario (1 passed)`).
- **Task 2.** `/tmp/claude-1000/s/146450685420/scratchpad/04-10-red-task2.txt`: the reinstall scenario failed at `Then the result has these fields:`, with severity `info` where `warning` was expected. Green: `/tmp/claude-1000/s/146450685420/scratchpad/04-10-green-task2.txt`.
- **Unit cases.** With the base sources put back, the new "needs" cases failed: the Agent-only re-enable, the SubagentStop dependency, the swap to a SubagentStart version, the Agent-only declaration-only install, and the SubagentStart promotion. The "does not need" cases pass on both trees. They guard against a wrong implementation, such as one that reads the old record instead of the committed entries.

## Verification

- Task 1 `<verify>`: the unit file (217 tests), direct coverage of the pair (exit 0), both greps, `npm run check:features`, the title grep, the anchored run (`1 scenario (1 passed)`), the peer install, and the adapter run of `features/plugin/enable.feature` (20 scenarios passed). All passed.
- Task 2 `<verify>`: the two unit files with the predicate's test (452 tests), direct coverage of `update-swap`, `install-flow-results`, and `pi-subagents-need` (each exit 0), the four greps (the whole-tree gate leaves only `install-outcome.ts:1818` outside comments), `npm run check:features`, the title grep, the anchored run (`1 scenario (1 passed)`), the peer install, and the adapter run of `enable.feature`, `reinstall.feature`, and `update.feature` (78 scenarios passed). All passed.
- Plan `<verification>`: the three unit files and the three feature files passed in the runs above.
- Rule 13: the tests of the modules that import `enable-disable.ts` (register, import/execute, operations, apply-outcomes, apply): 778 passed. The tests of the modules that import `update-swap.ts`, `install-flow-results.ts`, or `pi-subagents-need.ts`, with reinstall-flow, apply, and import/execute: 2,720 passed. No `pi.on` registration changed.
- ESLint on the changed files and `npm run fallow` exited 0 before the Task 2 commit. Both commit hooks passed.
- I checked the exit codes of the coverage and feature runs without a pipe, because a pipe hides them.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The swap's success path cannot reach an undefined `hookEntries`**
- **Found during:** Task 2
- **Issue:** the plan asks the swap to count the entries as none when its hooks commit did not run. A `hookEntries ?? []` at the success site is never reached as undefined: a failed hooks commit pushes a phase-3 failure, and the swap returns the failure outcome first. Direct coverage of `update-swap.ts` then stopped at 172 of 173 branches.
- **Fix:** `needsPiSubagents` accepts `undefined` entries and reads them as no hook. Its own test covers that case. The swap passes `hookEntries` as it is typed.
- **Files modified:** extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts, test/domain/components/hooks/pi-subagents-need.test.ts (both outside the plan's file list)
- **Verification:** direct coverage of `update-swap.ts` and `pi-subagents-need.ts`, each exit 0
- **Commit:** 310630f5

**2. [Rule 1 - Bug] Lint findings in the first Task 2 draft**
- **Found during:** Task 2, before the commit
- **Issue:** the new import in `update-swap.ts` was out of order, and the new swap cases used `NO_RESOURCES` before its declaration.
- **Fix:** moved the import, and moved the cases after `NO_RESOURCES`.
- **Files modified:** extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts, test/orchestrators/plugin/update-swap.test.ts
- **Commit:** 310630f5

**Total deviations:** 2 auto-fixed (1 blocking, 1 bug). **Impact:** two files outside the plan's list. The predicate's other callers pass arrays, as before.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- **The predicate accepts undefined entries.** The swap's committed entries are typed as possibly undefined, but they are never undefined where the outcome is built. I made `needsPiSubagents` read undefined as no hook. Other options: rebuild the entries from `installable.hooksValue` at the success site, which repeats the hooks commit's projection, or change the phase-3a result type so that a success carries defined entries.
- **The catalog changed in more places than the plan named.** Besides the two passages the plan named, I added the rule to the marker paragraph near the top, and I updated the partial re-enable passage, which also said the marker comes from staged agents. The other option was to change only the two named passages.
- **The disable step uses the plain form.** The disable row is `info`, so the scenario uses `Given the user has run "..."` for it and keeps `, which warned` for the install.
- **The update cases also cover a version that drops its hooks.** Besides the two directions the prompt asked for, one case updates from a SubagentStop version to a version with no hooks. That path removes the staged hooks file and returns no entries.
- **A stale comment stays.** The comment above the `plugin-enabled` arm of `reconcile/notify.ts` says that arm gets no dependencies, but its code reads them. It is not part of this plan, so I left it unchanged.

## Self-Check: PASSED

- Files exist: every path in key-files.
- Commits exist on the branch: 43a78c9d, 310630f5.
- `commits: 2` is `git rev-list --count 99de49f5..310630f5`.
