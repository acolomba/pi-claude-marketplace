---
phase: 08-import-reset-and-command-help
plan: "12"
subsystem: ui
tags: [browser, cucumber, settings, help, reload]
requires:
  - phase: 08-10
    provides: Contextual Help, five Settings entries and the unfiltered footer
provides:
  - Contextual Help and search assertions through Back
  - Wide and compact Settings checks through canceled pointer input
  - Reload, Pending and history checks with Help last
affects: [08-14, 08-15]
tech-stack:
  added: []
  patterns: [pinned Gherkin replay, real Pi terminal]
key-files:
  created: []
  modified:
    - features/plugin/tui/browse.feature
    - features/plugin/tui/filters.feature
    - features/plugin/tui/search.feature
    - features/plugin/tui/selection.feature
    - features/plugin/tui/autoapply.feature
    - features/plugin/tui/navigation.feature
    - features/plugin/tui/pointer.feature
    - features/plugin/tui/terminal.feature
    - features/plugin/tui/messages.feature
    - features/plugin/tui/operations.feature
    - features/plugin/tui/pending.feature
    - features/plugin/tui/reload-now.feature
    - features/plugin/tui/retry.feature
key-decisions:
  - Retain the three Down presses to select Reload now. An End press would select Help.
  - Target the previous tab arrow by the complete compact Settings header.
requirements-completed: [PBN-09, PBV-03]
coverage:
  - id: D1
    description: Question marks type in search and open Help from the list. Back restores the marked plugin.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/search.feature#A question mark on a list starts no search
        status: pass
    human_judgment: false
  - id: D2
    description: Resize cancels pending presses on Help and Reload now. Autoapply remains selected.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/pointer.feature#Pointer reaches each tab and cancels a stale press on the wide strip
        status: pass
    human_judgment: false
  - id: D3
    description: Reload now activates the installed skill when the browser has no pending changes.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/reload-now.feature#Settings offers Reload now when nothing has changed
        status: pass
    human_judgment: false
actuals:
  tokens: 280231
  tasks: 3
  commits: 3
  plan_head_before: ef04241463321a16ef9e661ebe30295a94d90d16
  plan_head_after: 7af4ef97e59361c5fe2881f49fdd8ec6d54d005f
duration: 19min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 12: Settings and navigation summary

The Pi scenarios verify all five Settings actions, literal question marks in fields and a return from Help to the original plugin.

## Accomplishments

- `597b17b25` checks Help from the list, literal text and the complete contextual hints.
- `817818743` checks both Settings layouts, including presses canceled during resize.
- `7af4ef97e` keeps the registry, busy guard, Pending and Messages checks with Help last.

## Verification

Node v26.15.1 ran with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=3`. All final commands exited 0. Logs and the changed case records are in `/var/tmp/pbt/08-12-ef0424/`. The archive at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` stayed unchanged.

For each group, `node scripts/tui-scenarios.mjs` selected the exact titles from the listed features before Pi ran. The Pi commands used `npm run test:cucumber:profile -- --profile adapter` and the applicable builtin selections. The table gives full file runs. The named checks from the plan also passed in `verify-1.log`, `verify-2.log` and `verify-3.log`. The first group repeated after commit with four pinned and six Pi examples.

| Files under features/plugin/tui | Pin | Adapter | Builtin |
| --- | ---: | ---: | ---: |
| search, text-editing, filters, browse, selection | 48 | 51 | 1 |
| navigation, pointer, terminal, autoapply | 41 | 53 | 0 selected |
| operations, reload-now, pending, messages, retry | 53 | 110 | 1 |

The pin runs are in `updated{1,2,3}.log`. The adapter logs are `g{1,2,3}-adapter.log` with seeds 173208, 106003 and 8621. Builtin seeds 919074 and 421698 are in `g1-builtin.log` and `builtin-early.log`. The second builtin case exercised Pending activation. `npm run check:features` and the normal commit hooks passed. No source or paired test changed. Combined checks, evidence generation and the full suite remain with the orchestrator.

## First differences

The pin rejected 16 search, 12 navigation and seven operation examples before migration. N18 treated a list question mark as inert. Other differences were visible Help rows and footer hints. No fixture repair was required. A deliberate omission of `? help` on Filters failed the Pi footer comparison in `fault1.log` with exit 1. The complete footer then passed. Field hints, including paste after a cut, matched without edits. Pi independently verified the saved Autoapply layer, busy guard, unchanged scopes, registry activation, Pending actions, retry and history.

## Evidence handoff

Titles, example tuples and profiles stay as registered. The four AA3 tuples remain unchanged. The other changed examples use `[]`. All changed cases use adapter, with builtin too for Q6-ends. The files `changed{1,2,3}.json` list the original fault names, step numbers and examples. Only the PN7-wide assertion index moves.

- Search and selection cover S9, S20, N3, N18, F21, F8, F15, F19, F20, E1, U5-empty, Q1-box, Q3-keep, Q4-none, Q5-market, Q6-ends, Q7-removed and Q8-scope. In N18, replace the ending `Back Back Exit` with `Back Back`, `typed("?")`, `Back Exit`. Drop the obsolete Pi-only reason. Keep the caret fault at step 6. Help marks bootstrap, then Back restores app and the empty field.
- Settings and navigation cover PN5, PN6, PN7-wide, PN7-compact, P15, PN8-autoapply, AA1, AA2, AA3-ub, AA3-ul, AA3-pb, AA3-pl and AA9. After the Settings click in PN7-wide, press Help, resize to 60×20, release Help, press Reload now, restore 100×32 and release Reload now. All four pointer reports keep the frame unchanged. Keep the lost row fault from step 22 at step 30. The two additional focus checks are steps 10 and 14. PN7-compact releases on the same previous arrow at the start of `‹ Settings 6/6 ›`, with step 19 unchanged.
- Results cover W2-busy, W9-reopen, Z3-settings, V5-journey, PN9-scroll, G1-empty, G2-list, G4-page and V1-again. Existing routes already select Reload now with three Down presses. No command target changed. The pin closes on reload and finishes operations immediately. Pi verifies activation and mid-operation behavior.

## Deviations from Plan

No behavior changes were needed. The first navigation commit stopped because edits to the next feature group were visible during its hook. I saved those edits separately, repeated the hook in isolation, then reapplied and compared the exact patch.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 13 changed features exist. The three task commits are ancestors of the recorded head. The coverage classifier found all three entries with no errors.
