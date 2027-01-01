---
phase: 08-import-reset-and-command-help
plan: "09"
subsystem: testing
tags: [browser, settings, cucumber, reload, import]
requires:
  - phase: 08-07
    provides: Reset in Settings
provides:
  - Settings navigation through Reset and Reload now
  - Protected file checks while Reload is blocked
  - Import comparison routes and production proof targets
affects: [08-12, 08-14, 08-15]
actuals:
  tokens: 344205
  tasks: 2
  commits: 2
  plan_head_before: b468271cbf587fc77f3871074bda28eeb4dd27bd
  plan_head_after: 0abc4245339d974cb9dc4dfd742802e3ae75f9d1
tech-stack:
  added: []
  patterns: [pinned replay, paired terminal comparison, isolated Cucumber faults]
key-files:
  created: []
  modified:
    - features/plugin/tui/autoapply.feature
    - features/plugin/tui/import.feature
    - features/plugin/tui/navigation.feature
    - features/plugin/tui/operations.feature
    - features/plugin/tui/pointer.feature
    - features/plugin/tui/reload-now.feature
    - features/plugin/tui/search.feature
    - features/plugin/tui/terminal.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
key-decisions:
  - Check both scopes before and after each blocked Reload while installation is paused.
requirements-completed: [PBS-06, PBV-03]
coverage:
  - id: D1
    description: Back, tab switching, pointer cancellation and resize keep Reset and the selected Settings entry.
    requirement: PBS-06
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/navigation.feature PN5 and PN6, pointer.feature PN7, terminal.feature PN8-autoapply
        status: pass
    human_judgment: false
  - id: D2
    description: Reload crosses Reset, activates installed skills when idle and preserves files while busy.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/operations.feature W2-busy and W9-reopen, reload-now.feature Z3-settings, autoapply.feature AA7
        status: pass
    human_judgment: false
  - id: D3
    description: Import examples map to independent comparisons and real Pi outcome checks.
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/import.feature IM5 through IM12
        status: pass
    human_judgment: false
duration: 16min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 09 Settings routes

Settings tests check the Reset row and preview note between Import and Reload now. The busy and idle cases prove which operation runs.

## Accomplishments

- `694473740` checks all four Settings entries after Back, tab changes, a canceled pointer press and resize recovery. It updates Import on return and while busy, and registers IM5 through IM12.
- `0abc42453` checks focus on Reset before the next Down selects Reload now. While an installation is paused, both the original and reopened browsers refuse Reload and leave the declarations, records and staged files of both scopes unchanged. The idle and Autoapply cases check actual skill activation.

## Verification

Node v26.15.1 with `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=4`, isolated homes, local services and spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Reports are in `/var/tmp/pbt/settings09.KXDjEF/`. Commands exited 0 except the deliberate failures below.

- `node scripts/tui-scenarios.mjs` passed 55 shared cases in the first five files and 23 in the other three (`pin1.log`, `pin2.log`). Only Help remains hidden. The first five named scenarios passed in Pi twice, including the replay after the tracer commit, with 127 steps each. The second set passed 5 scenarios and 190 steps (`task1.log`, `tracer.log`, `task2.log`).
- `npm run test:cucumber:profile` passed all eight files under adapter, 101 scenarios and 2,592 steps with seed 990227. Builtin selected IM12 and passed 26 steps with seed 190055 (`adapter.log`, `builtin.log`).
- `node scripts/tui-compare.mjs --case` matched 310 transitions in 27 runs. Under `/var/tmp/pbt/`, `pi-tui-compare-g2W6uS` covers Import and navigation, `pi-tui-compare-fFYvSx` covers AA1, Z3-settings and PN8-autoapply, and `pi-tui-compare-dvSWTY` covers the extra routes including compact Reload and restored widths 61, 79, 80 and 100. No visual or fixture differences remained.
- `npm run check:features`, `node scripts/tui-compare.mjs --self-test` (39 tests), `node scripts/tui-browser-cases.mjs --test-audit` (6 tests) and both commit hooks passed. No paired TypeScript source changed. The parent owns the combined gates and final ledger.

## TDD Gate Compliance

The initial five pin failures identified the missing Reset row and note (`stale-pin.log`). Temporarily exchanging Reset and Reload now failed the Tab case on both the pin and Pi at the exact Settings row assertion (`shifted-pi.log`). The idle scenario also failed on the pin before updating its menu. Both focused TAP records passed `gsd_run check tdd-red-evidence` in `.gsd/tdd-evidence/08-09/`. These failures were stale test expectations. The production browser already offered Reset.

The two batches of isolated faults exited 1 with 14 adapter and one builtin assertion failures. The corresponding clean runs passed (`proof1-*` and `proof2-*`). Each check observed a real operation before injecting the fault.

## Proof handoff

AA7 now has 11 events, W2-busy 20 and Z3-settings 10. W9-reopen still stops at close in the paired run. Real Pi checks reopening. The affected existing examples include AA1, AA2, AA3 variants, AA7, AA9, PN5, PN6, PN7 variants, PN8-autoapply, IM1 through IM4 including IM3 variants, N3, W2-busy, W9-reopen and Z3-settings. Existing titles and tuples stay unchanged.

The eight additional Import routes follow the existing scenarios in feature order, all with empty tuples. IM5 ends on Project after five events. IM6 through IM12 end on All after four. Actual settings, failures, locks, delay, Retry and activation belong to Pi. All rows below use adapter and IM12 also uses builtin.

| Case | Outcome step | Fault |
| --- | --- | --- |
| PN6 | 16 | lost focus |
| PN8-autoapply | 12 | lost focus |
| IM5 | 19 | lost retry |
| IM6 | 14 | write on cancel |
| IM7 | 15 | lost row |
| IM8 | 19 | lost row |
| IM9 | 19 | lost retry |
| IM10 | 23 | stale retry |
| IM11 | 30 | duplicate result |
| IM12 | 19 | lost notice |
| W9-reopen | 24 | lost result |
| Z3-settings | 22 | lost focus |

## Deviations from Plan

The parent included the affected Import assertions, missing Import inventory and independent transition counts in this work. Both tasks change tests and their harness only. Each ships in one green commit.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Verified the ten changed files and both task commits. GSD accepted all three coverage entries without errors.
