---
phase: 07-pending-and-autoapply
plan: "12"
status: complete
subsystem: testing
tags: [browser, pending, autoapply, cucumber, pi-tui]
requires:
  - phase: 07-10
    provides: Six-tab routes and restored terminal comparisons
  - phase: 07-11
    provides: Pending diagnostics, Apply, Retry and activation examples
provides:
  - Real wrong-scope and wrong-layer checks
  - Reviewed production evidence for the new and migrated examples
  - Pending page and boundary key hints on long plans
  - Matching English and Spanish instructions for Pending and Autoapply
affects: [browser, verification]
tech-stack:
  added: []
  patterns: [isolated scenario homes, paired terminal frames, selected profile reports]
key-files:
  created:
    - .planning/phases/07-pending-and-autoapply/07-CASES.md
  modified:
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/01-persistent-browser-and-first-install/01-CASES.md
    - docs/interactive-tui-harness.md
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - features/plugin/tui/pending.feature
    - test/edge/browser/plugin-browser.test.ts
    - README.md
    - README.es.md
key-decisions:
  - Prove isolation against the real sibling file or opposite installation record after the action.
  - Keep Pending and Autoapply visible in both terminals. Only Import, Reset and Help retain staging exceptions.
  - Count Pending items independently of the ordinary list when displaying page keys.
requirements-completed: [PBS-01, PBS-02, PBS-03, PBS-04, PBN-03]
duration: "25 min"
completed: 2026-12-30
actuals:
  tokens: 1007551
  tasks: 3
  commits: 3
  plan_head_before: e85c4fc82eff415e62d6d86b75d8626aed36f150
  plan_head_after: 0895f5d42c1c776d20d4473e5c0028378bef36dc
coverage:
  - id: D1
    description: A wrong-layer write or an opposite-scope disable fails the intended real assertion.
    requirement: PBS-02
    verification:
      - kind: integration
        ref: scripts/tui-case-proof.mjs AA3-pl step 11 and PN3-project step 17
        status: pass
    human_judgment: false
  - id: D2
    description: The selected reports cover each changed example in its applicable profiles.
    requirement: PBN-03
    verification:
      - kind: integration
        ref: scripts/tui-browser-cases.mjs --record-selected and --audit-cases
        status: pass
    human_judgment: false
  - id: D3
    description: Long Pending plans show page keys and boundary hints while scrolling.
    requirement: PBS-01
    verification:
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/tui/pending.feature PN9-scroll
        status: pass
    human_judgment: false
  - id: D4
    description: The guide walkthrough covers default Off, overrides, clearing a layer and applying one scope.
    requirement: PBS-03
    verification:
      - kind: integration
        ref: features/plugin/tui/autoapply.feature AA1 and features/plugin/tui/pending.feature PN3-project
        status: pass
      - kind: integration
        ref: features/plugin/autoapply.feature Inherit leaves the chosen file without an Autoapply key
        status: pass
    human_judgment: false
---

# Phase 7 Plan 12: Pending and Autoapply verification summary

The selected production checks caught all 217 deliberate errors and passed cleanly. A terminal comparison exposed a missing page hint on a long Pending plan.

## Accomplishments

- AA3 checks the untouched sibling file. PN3 checks that the opposite scope still has the enabled plugin. PN18 detects a duplicate result.
- The [changed examples](07-CASES.md#changed-examples) map each ID to its feature, title, outline example, assertion, fault and replay. The [route table](07-CASES.md#routes-and-effects) records the fixtures, expected effects and Pi-only limits. The [command table](07-CASES.md#typed-commands-outside-the-browser-ledger) covers typed commands and their flags.
- Long Pending plans now show the page keys, including when Apply has scrolled away.
- Both READMEs explain scoped review, Apply, activation and the four Autoapply settings. The [walkthrough](07-CASES.md#guide-walkthrough) records the paired instructions and results.

## Task commits

1. `1382f5758` bound the production assertions and comparison sequences.
2. `3f3fb2ecf` fixed the Pending footer, added regression checks and recorded the reviewed evidence.
3. `0895f5d42` documented the routes in both languages and recorded the walkthrough.

## Verification

Run with Node v26.15.1, `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. The [focused evidence](07-CASES.md#focused-evidence) gives the revisions, commands, profiles, raw reports and exit codes. Spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` passed all 112 selected shared examples or prefixes before the production run.

| Route | Observation |
| --- | --- |
| features/plugin/tui/autoapply.feature, Autoapply changes only the clicked cell, example 4 | Enter Settings from Browse with Left. Enter, Right, Left and click Project Local. Cycle through Off and Inherit. Creating Project Base makes step 11 fail. All four tuples passed cleanly. AA3-pl matched 13 transitions. |
| features/plugin/tui/pending.feature, Apply runs only the displayed scopes and refreshes the plan in sequence | Press Right three times, Ctrl+S and Enter for Project. Disabling User too fails step 17. The clean run preserves User until its own review. PN3-project matched 13 transitions. |
| features/plugin/tui/pending.feature, Pending scrolls a complete inert plan across pages | The new assertions failed on the first footer before the fix. The owner test and direct coverage passed at 100% after the fix. Three paired runs matched 19, 24 and 19 transitions. The new selected report still detects the wrong range at step 10. |
| Changed examples including RM1, AA and PN through PN19 | Adapter and builtin runs with faults exited 1 at 210 and seven named assertions. Clean runs exited 0 with 4,983 and 167 steps. The later focused PN9 run refreshed its fingerprint and step count. Only Pi can prove store bytes, locks, command outcomes and activation. |
| Harness and guides | All 40 comparison tests passed with 26 matched control frames. The recorded audit checked 583 adapter and 25 builtin examples. The walkthrough passed nine scenarios and 187 steps. The audit self-test passed six checks. |

No unexplained difference remains in the focused runs. The orchestrator owns the [combined verification](07-CASES.md#combined-verification), fresh unfiltered reports, complete matrix and project progress files. Results outside the selected runs remain unverified here.

## Deviations from Plan

**Rule 1. Missing Pending page keys.** The first difference appeared at 60x20 on the third Right press, frame 4, row 20. The footer checked the ordinary list while Pending used separate rows. The fix and tests are in `3f3fb2ecf`. The raw frames and recovery variant are in [comparison limits](07-CASES.md#comparison-limits).

The comparison sequence lengths shipped with their bindings to keep the registry consistent. The AA3 control runs directly in the test hook and creates only the absent sibling with exclusive access. All four examples reproduced the same candidate after that adjustment.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both new files and all three task commits were present. The coverage check accepted all four entries with no errors. All 210 linked feature titles match their source lines. Both guides use the same new commands and inline code.

## Review follow-up

The [seven review examples](07-CASES.md#review-follow-up) cover the five additions and both changed dependency checks after the fixes merged at `aaac55249`. CR-05 belongs in the TUI ledger because Inherit saves through the browser. The cases check consent after a scope or layer change, closing a removed marketplace, displaying affected dependents, keeping a concurrent Base edit and retiring Retry.

The adapter controls failed at all seven nominated assertions. The clean run passed all 126 steps. The seven paired prefixes matched 21 transitions. Both self-tests and the recorded audit passed. The registry now has 590 production cases, with 588 under adapter and 25 under builtin. The full comparison expects 9,224 folders, including 16 restored siblings. The original task metrics above cover the three plan commits before this follow-up. The orchestrator owns the fresh unfiltered reports and complete matrix.
