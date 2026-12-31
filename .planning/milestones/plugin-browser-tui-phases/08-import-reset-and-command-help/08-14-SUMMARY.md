---
phase: 08-import-reset-and-command-help
plan: "14"
subsystem: testing
tags: [tui, cucumber, help, import, reset, configure]
requires:
  - phase: 08-11
    provides: Current Help command inventory and historical replay
  - phase: 08-12
    provides: Settings navigation and restored footer controls
  - phase: 08-13
    provides: Focus-sensitive hints and Configure checks
provides:
  - Complete route registry and paired comparisons
  - Selected profile evidence and updated ledger
  - Reproducible inventory and three focused replays
affects: [08-15]
actuals:
  tokens: 397723
  tasks: 3
  commits: 4
  plan_head_before: c23e9adabf31f52b9a7643ef031197fb1c8188de
  plan_head_after: 69d3a956d5247f59c15840c01492e8565dccedf4
tech-stack:
  added: []
  patterns: [raw pinned replay, paired terminals, Cucumber assertion faults]
key-files:
  created: []
  modified:
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-audit.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - docs/interactive-tui-harness.md
    - .planning/phases/08-import-reset-and-command-help/08-CASES.md
key-decisions:
  - Preserve the 26 historical commands in raw replay. Supply the three later labels only to paired terminals.
  - Check direct Configure in Pi and keep the 14 entry cases outside the paired matrix.
requirements-completed: [PBS-05, PBS-06, PBN-09, PBV-03]
coverage:
  - id: D1
    description: Both terminals exercise the shared Settings and Help paths including returns, resizes and the literal question mark.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --case IM1,IM2,RS1,HP1,HP2,Z3-settings
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --self-test
        status: pass
    human_judgment: false
  - id: D2
    description: Selected assertions fail with one observed fault and pass in clean isolated homes for every applicable profile.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: scripts/tui-browser-evidence.json
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-browser-cases.mjs --audit-cases
        status: pass
    human_judgment: false
  - id: D3
    description: The guide reproduces scoped Import, canceled Reset and contextual Help with independent effects in Pi.
    requirement: PBS-05
    verification:
      - kind: automated_ui
        ref: docs/interactive-tui-harness.md#check-import-reset-and-help
        status: pass
    human_judgment: false
duration: 38 min
completed: 2026-12-31
status: complete
---

# Phase 8 Plan 14: Import, Reset and Help evidence summary

The [case index](08-CASES.md) maps 690 production examples to their profiles, steps, effects and boundaries with the archived browser.

## Accomplishments

- D1 mapped 675 paired journeys, including N18 after a literal question mark, all 29 command selections, and Settings under pointer, resize and keyboard input.
- D2 recorded 169 selected profile results and preserved 549 unchanged records. Each new result includes a failure location and passing step count.
- D3 documented and replayed IM2, RS1 and HP2. The guide separates expected inventory from measured results.

## Verification

- The original N18 route ended before opening Help after leaving search. The new assertion failed before the change and passed afterward. The ledger assertion likewise rejected 614 records when it required 718. Both TAP captures passed the GSD red evidence check in `.gsd/tdd-evidence/08-14`.
- The raw renderer passed 146 shared selected examples. The probe passed three checks and the comparator passed 38 self-tests. The six tracer journeys matched 43 transitions after commit in `/var/tmp/pbt/pi-tui-compare-iKIu8f`.
- The [first differences and focused runs](08-CASES.md#evidence-and-replay) cover the wide Help scrollbar, shortcuts at minimum width, recovery from below minimum, and both themes and monochrome. The archive at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` remains unchanged.
- All three negative commands returned 1 as intended. Under `/var/tmp/pbt`, `pi-tui-compare-RabjWE` lost focus at row 7, column 3. `pi-tui-compare-CEzIPo` replaced E at row 39, column 33. `pi-tui-compare-tQlc44` contained 11 of 12 transitions. The self-test preserved a separate missing Help frame in `/var/tmp/pbt/pi-tui-compare-2oV48l/help/lost-help.json`.
- The selected run at `/var/tmp/pbt/browser-selected.j4qqkt` used Node 26.15.1. Its `revision` identifies ce0a36286 and `working.patch` records the changed registry, audit and fault inputs. The paired route changes made during the run leave the example signatures and steps intact. See `ids` and `names` for the exact selection. Each of the two negative runs returned 1 with passing hooks and a failure at the named assertion. Each clean run returned 0. Cucumber reported 3,995 adapter and 218 builtin steps, including four hook steps per scenario. The ledger counts only the 3,355 adapter and 182 builtin Gherkin steps.
- All six audit tests passed. Regenerating the selected ledger from the four reports matched the installed ledger byte for byte. The standalone audit passed. The retained entries may have older source line numbers until full replay. Reviewed the new locations and checked for private paths or credentials.
- All three written replays passed on the raw pin, in 19 paired transitions and in 94 clean adapter steps. No production TypeScript pair changed. The hooks ran the build-input checks.

## Commits

- ce0a36286 and 39c18cb1f cover the N18 assertion, journeys and registry.
- 64df978d9 records selected failure and clean evidence.
- 69d3a956d documents replay and the final expected inventory.

## Deviations from Plan

- The raw scenario runner already exercised the historical syntax and shared boundaries. It needed no edits. The audit exception for A8-configure landed with the registry so both inventories stay consistent.
- The paired fixture needs three later command labels to compare the current scrollbar. On compact screens both terminals page past the shortcuts before selecting a command. Raw historical replay remains separate.
- The first hook found two complex functions. After separating viewport event preparation from enumeration and transition checks from inventory checks, the generated journeys and production cases retained the same digest. Lint, Fallow and the hook passed.

## Handoff

Use fresh directories on the combined tree for full pin replay, the 10,808 expected paired folders, four unfiltered reports, `--record-cases`, both ledger audits and the phase gates. The parent owns these results, including `npm run check:merge`, `test:modules`, `test:tui` and `npm run check`. This selected run covers the changes only.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All eight changed files and the four task commits are present. The coverage classifier passed D1, D2 and D3.

## Review follow-up

The [nine review fixes](08-REVIEW-FIX.md) landed on the parent branch before integration. The first shared replay failed on three cases. IM13 lacked its installed Project fixture, RS19 had no inventory document, and HP5 expected a scope check absent from the archive. The initial ledger audit also rejected HP5's old target step.

- IM13-repair checks the All import dispatch and return to Import. Pi verifies the Project-only retry, saved declarations, stable User records and absence of a reload request.
- RS19-local checks Cancel on the common question and Local as the source of the missing marketplace in Pi. RS16-marked retains the owner assertion after the new MCP warning. All four RS2 variants now fail if the generated-file removal disappears.
- IM8 fails when the masked marketplace becomes visible. HP5-rewrap checks the archived wording for an unnamed update. The paired document and Pi check both the unnamed and named defaults. The 29 command tuples are unchanged.

All 455 shared examples and 38 comparator self-tests passed. The [case index](08-CASES.md#evidence-and-replay) points to 18 paired replays covering 229 transitions. The four selected reports at `/var/tmp/pbt/browser-selected.IMTOJP` used revision `2e7aa9302` and the saved `working.patch`. Nine adapter and one builtin assertions failed as planned. The clean reruns passed 214 and 18 Gherkin steps. The candidate reproduced byte for byte, retained 710 unselected records and passed all six audit tests and the standalone audit.

The updated inventory expects 692 production examples, 690 adapter and 30 builtin with 28 in both. The 677 paired journeys expand to 10,824 primary folders and 16 restored siblings. The parent owns the full combined playback, unfiltered reports and project gates.

## Threat Flags for the follow-up

None. The changes use the existing isolated fixtures and test-only fault hooks. No private paths or credential values entered the ledger.

## Second review follow-up

The [second review fixes](08-REVIEW-FIX-2.md) added two plain adapter examples. The first raw replay lacked the disabled installation in Import and expected a file inventory in Reset. The ledger rejected the unmapped Import title. Both titles now have a paired route and an independent check of the effect in Pi.

- IM14-enable imports Project with app disabled. The pin checks dispatch and the return to Import. After a failed declaration write in Pi, Retry changes the declaration even though the installation record is already enabled. Reverting just the saved value failed step 23.
- RS20-links previews All, starts on Cancel and confirms both scopes. The pin checks the unscoped command. Pi counts one data entry per scope and removes the two links. Reintroducing the User entry failed step 11.

All 457 shared examples, 38 comparator self-tests, 52 transitions in eight paired replays and six audit tests passed. The [case index](08-CASES.md#evidence-and-replay) records both report locations. The selected adapter reports used revision `25e5897d4` with the recorded patch. Both target assertions failed with passing hooks, then all 34 Gherkin steps passed cleanly. The second recording matched byte for byte and the standalone audit passed. All 720 earlier ledger records remain unchanged.

Expected coverage is 694 production examples, 692 adapter and 30 builtin with 28 shared. The 679 paired journeys produce 10,856 primary folders plus 16 restored siblings. Full unfiltered proofs, the combined matrix and phase gates remain with the parent.

## Threat Flags for the second follow-up

None. Both faults change only disposable test data. No private paths or credential values entered the ledger.

## Third review follow-up

The [manual repair review](08-REVIEW-3.md) added two adapter scenarios. Initially the registry rejected the first title and both raw replays lacked the disabled Project fixture. IM15-before and IM16-visible now share IM14's initial conditions and dispatch check. Pi alone performs the read-only import, manual edit and retry checks.

- IM15-before repairs the declaration before opening Messages. The failure stays visible with Dismiss selected. Replacing Dismiss with Retry failed step 18.
- IM16-visible repairs the declaration after Retry appears. Enter reports nothing left to retry and selects Dismiss. The same fault failed step 20.

Both clean scenarios preserved the Project configuration and installation record bytes. All 40 Gherkin steps passed. The selected reports at `/var/tmp/pbt/browser-selected.DlDVez` record revision `bddb6812f` and the working patch. The second recording matched byte for byte and the 722 previous records stayed intact. The standalone audit, six audit tests, 459 shared examples and 38 comparator self-tests passed. Nine [paired replays](08-CASES.md#evidence-and-replay) matched all 57 transitions.

The inventory now has 696 production examples, 694 adapter and 30 builtin with 28 shared. The 681 paired journeys produce 10,888 primary folders and 16 restored siblings. The parent owns the unfiltered reports, complete matrix and phase gates.

## Threat Flags for the third follow-up

None. Both checks reuse the existing terminal fault in disposable homes. The ledger contains no private paths or credential values.
