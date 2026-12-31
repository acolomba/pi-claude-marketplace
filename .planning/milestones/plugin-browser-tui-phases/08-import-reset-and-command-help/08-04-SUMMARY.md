---
phase: 08-import-reset-and-command-help
plan: "04"
subsystem: browser
tags: [settings, import, reload, cucumber]
requires:
  - phase: 08-02
    provides: Import in Settings and in the pinned comparisons
provides:
  - Exact Settings rows across tab, pointer and resize journeys
  - Reload focus and real activation after navigating past Import
affects: [08-09, 08-12, 08-13, 08-14]
actuals:
  tokens: 273805
  basis: touched
  tasks: 2
  commits: 2
  plan_head_before: cc7c48bcc841ed7f2534de779fd9fb78b84c1df9
  plan_head_after: 0bdd886a042a77e9e7f4690f4b337738e99c90cc
tech-stack:
  added: []
  patterns: [pinned replay, scoped file snapshots, terminal comparisons]
key-files:
  created: []
  modified:
    - features/plugin/tui/navigation.feature
    - features/plugin/tui/autoapply.feature
    - features/plugin/tui/terminal.feature
    - features/plugin/tui/pointer.feature
    - features/plugin/tui/operations.feature
    - features/plugin/tui/reload-now.feature
    - features/plugin/tui/search.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
key-decisions:
  - Check Import on the way to Reload and retain the real activation assertions.
requirements-completed: [PBS-05, PBV-03]
coverage:
  - id: D1
    description: Settings shows Import and keeps focus on Autoapply after Back, tab navigation and resize.
    requirement: PBS-05
    verification:
      - kind: automated_ui
        ref: PN5, PN6, PN7-wide, PN7-compact, PN8-autoapply and AA1
        status: pass
    human_judgment: false
  - id: D2
    description: Users can reach Reload while idle or busy and move through Settings without changing either scope.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: Z3-settings, W2-busy, W9-reopen, AA7, V5-journey and N3
        status: pass
    human_judgment: false
duration: 13min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 04: Settings navigation and Reload summary

**The Settings journeys verify Import between Autoapply and Reload now. Idle Reload activates the installed skill and a busy installation still rejects a second action.**

## Accomplishments

- `73b55970b` updated 15 exact Settings assertions across keyboard navigation, pointer presses, Autoapply changes and shrink recovery.
- `0bdd886a0` checked the extra Down in idle and busy Reload paths, including the first reload after saving Autoapply. The search and idle journeys compare both scopes' declarations, records and staged files before and after traversal.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=4`, spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Logs and Cucumber reports are in `/var/tmp/pbt/p8-04-LTCnUr`. The final test inputs are in `0bdd886a0`.

- On `cc7c48bcc`, the first five pin and Pi examples failed on the omitted Import row and note. Six more pinned examples had the same discrepancy. All 11 then passed on the pin. The five named Pi examples passed twice, 131 steps each time.
- The wider run showed AA7 opening Import on Enter after one Down. Z3-settings failed on its stale rows. In W2-busy and W9-reopen the first Down selected Import, leaving the tests waiting for Reload. Search and the two-plugin activation already worked. These were stale assertions and key sequences. The fixtures and prototype stayed unchanged.
- `node scripts/tui-scenarios.mjs` passed the two named Reload and search examples. `npm run test:cucumber:profile -- --profile adapter` passed the five named examples and 182 steps. Across the seven changed feature files, all 64 shared examples passed on the pin and all 87 scenarios and 2,195 steps passed in Pi. None matched the builtin profile. A temporary read-only probe found both scopes' plugin completion caches empty throughout the idle and search traversals.
- `node scripts/tui-compare.mjs --case AA1,PN8-autoapply,Z3-settings` matched 31 transitions in `/var/tmp/pbt/pi-tui-compare-ONE6uo`. Fourteen additional runs matched 206 transitions in `/var/tmp/pbt/pi-tui-compare-aE9hRg`, including separate Ctrl+R and click routes and 60×20 checks of AA7, W2-busy and Z3-settings. See `paired.log` for IDs.
- `npm run check:features`, `node scripts/tui-compare.mjs --self-test` (39 tests), `node scripts/tui-browser-cases.mjs --test-audit` (six tests) and both commit hooks exited 0. No TypeScript source or paired test changed. The parent runs the combined gates.

## Proof handoff

All changed cases use the adapter profile. No title, tuple, fault or pin boundary changed. AA7, Z3-settings and W2-busy now require 10, 9 and 19 paired events. The three changed fault positions each produced the intended assertion failure with `TUI_CASE_FAULTS=1` and passed with `TUI_CASE_FAULTS=0`.

| ID | Tuple | Step | Fault |
| --- | --- | --- | --- |
| N3 | [] | 10 | lost focus |
| Z3-settings | [] | 11 | lost row |
| W9-reopen | [] | 21 | lost result |

## Deviations from Plan

- [Rule 1 - Bug] The complete Autoapply run exposed the extra AA7 shortcut. The second commit fixes that Reload route alongside the other busy and idle cases.
- [Rule 3 - Blocking] The matrix checks each route's event count independently. The parent approved adding the three new lengths in `scripts/tui-compare.mjs`. All other comparisons and omissions remain unchanged.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both task commits are ancestors of HEAD. All nine changed files exist. The coverage classifier accepted both deliverables without errors.
