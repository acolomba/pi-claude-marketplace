---
phase: 08-import-reset-and-command-help
plan: "13"
subsystem: testing
tags: [cucumber, browser, help, configure]
requires:
  - phase: 08-10
    provides: Contextual Help and matching footer hints
provides:
  - Marketplace hints that follow editor focus and available actions
  - Exact batch selection and removal hints
  - Verified Configure, install, promotion and status routes
affects: [08-14, 08-15]
actuals:
  tokens: 375793
  tasks: 3
  commits: 2
  plan_head_before: ef04241463321a16ef9e661ebe30295a94d90d16
  plan_head_after: 5f2ca1b449719969e48fbad83851938cb510dde4
tech-stack:
  added: []
  patterns: [pinned replay, real Pi terminals, persisted effects]
key-files:
  created: []
  modified:
    - features/plugin/tui/add-marketplace.feature
    - features/plugin/tui/bootstrap.feature
    - features/plugin/tui/remove-marketplace.feature
    - features/plugin/tui/update-marketplace.feature
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/uninstall.feature
key-decisions:
  - Keep the existing external command scenarios with their original features.
requirements-completed: [PBN-09, PBV-03]
coverage:
  - id: D1
    description: The Source field accepts a question mark and Scope offers Help.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/add-marketplace.feature#Keys of the browser are text in Source
        status: pass
    human_judgment: false
  - id: D2
    description: Selected plugins and blocked removal show only available keys.
    requirement: PBN-09
    verification:
      - kind: automated_ui
        ref: features/plugin/tui/install-many.feature#Space removes a plugin from Selected plugins
        status: pass
      - kind: automated_ui
        ref: features/plugin/tui/uninstall.feature#A question with one answer names no key that chooses
        status: pass
    human_judgment: false
  - id: D3
    description: Configure, status, promotion and typed install still reach their documented outcomes.
    requirement: PBV-03
    verification:
      - kind: automated_ui
        ref: features/plugin/option-status.feature#Correcting a disabled plugin in the browser clears only its warning in the list
        status: pass
      - kind: automated_ui
        ref: features/plugin/apply-after-promotion.feature#Retry warns when Apply will disable an enabled dependency
        status: pass
      - kind: automated_ui
        ref: features/plugin/install-options.feature#Typed optional install finishes before on-demand Configure
        status: pass
    human_judgment: false
duration: 16min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 13: Help in marketplace and install workflows Summary

The footer advertises Help after focus leaves Source. A question with only Cancel offers Enter, Escape and Help.

## Accomplishments

- `f63049284` checks the complete footer on Bootstrap, Add, removal, filtered lists and single or combined scope updates. A typed question mark stays in Source. Moving to Scope restores the shortcut.
- `5f2ca1b44` checks the shortcut alongside batch counts, hidden selections and the single-answer removal question. The scenarios still check installed versions, staged files, retained dependencies and the untouched scope.
- Task 3 verified existing routes without edits. Missing required values opened Configure. Optional-only, defaulted and saved requirements skipped the automatic form. Manual configuration remained available. The tests checked protected input, unchanged secrets, invalid-value explanations and ordered `invalid options, requires config` warnings on enabled and disabled records. Unreadable records kept `unreadable` alone.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=3`. The pin stayed at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Logs under `/var/tmp/pbt/agent-p8-13/` record the filters, seeds and results. Final commands exited 0. Both ordinary commit hooks passed. No source or paired test changed.

| Command | Scope | Result |
| --- | --- | --- |
| `node scripts/tui-scenarios.mjs` | All shared titles in the four marketplace and two batch/removal files, plus seven Configure paths | 37 + 33 + 7 passed in `pin1.log`, `pin2.log`, `pin3.log` |
| `npm run test:cucumber:profile -- --profile adapter` | Task filters and extra changed or related examples | 12 + 16 + 26 passed in `adapter*.log` |
| `npm run test:cucumber:profile -- --profile builtin` | Update marketplace, install many, install options | 1 + 5 + 3 passed in `builtin*.log` |
| `node scripts/tui-compare.mjs --self-test` | Includes adjacent caret and missing key controls | 36 passed, 26 control frames in `/var/tmp/pbt/pi-tui-compare-iSyQvP/` |
| `npm run check:features` | Full feature check after both migrations | Passed twice |
| Task 1 repeat after `f63049284` | Four shared examples and five Pi scenarios | Passed, 104 Pi steps in `tracer-adapter.log` |

The first pin runs exited 1 on five marketplace and five batch footers. The archived renderer displayed `? help` after Escape while the scenarios still ended at Escape. Bootstrap and Space removal each failed the named footer assertion with the expected action and count intact. GSD accepted both TAP records as `RED_EVIDENCE_OK`. The initial Pi runs failed on three marketplace and two batch/removal footer assertions. These were presentation differences. The final runs confirmed the file effects. The worktree-local RED records live under `.gsd/tdd-evidence/08-13/`.

## Case handoff

AD4-text gained a full Scope footer check after its existing step 6 fault. Keep the fault index and refresh line links in add-marketplace. Other changed cases are BS1, RM4, RM5-refused, RM8, RM8-twin, MU2, MU3-all, MU3-user, U1-two, U2-one, U4-fail, U5-list, U5-uncheck, U7-mixed, U16-cancel, U18-one and N38-one. Titles, tuples, profiles and fault indices stay unchanged. A lost Help suffix must fail the full hint assertion. N38-one must also reject an extra choose key.

The pin checks the common prefix of MU2 before the refreshed boxes. Pi checks the resulting hints and actual catalog. Dependency refusals, the single-answer question, late operations, protected option forms and file effects rely on Pi. The archived footer in terminal.mjs lines 3419–3431 supplies the nonediting Help rule. Keep the existing replay boundaries.

All external examples below are under `features/plugin/`, with tuple `[]` and profile adapter. Keep these independent of the TUI registry. The three additional builtin examples in install-options.feature at lines 232, 322 and 349 also have empty tuples and support both profiles.

| File | Scenario |
| --- | --- |
| `install-options.feature` | Typed install opens Configure for a missing required value |
| `install-options.feature` | Typed optional install finishes before on-demand Configure |
| `install-options.feature` | Typed install checks saved values after config |
| `install-options.feature` | Typed install checks defaulted requirements before opening Configure |
| `install-options.feature` | The last pair of a key wins, and a value begins after the first equals sign (D-PO3-03) |
| `install-options.feature` | An install line with a secret and no option name shows no part of it in pi's json mode (D-PO3-03, D-PO1-09) |
| `model-tools.feature` | The plugin list tool returns the install status and compatibility of every plugin |
| `option-status.feature` | Correcting a disabled plugin in the browser clears only its warning in the list |
| `option-status.feature` | Search and info keep both warnings in order for an enabled and a disabled installation |
| `configure.feature` | Direct Configure edits one value and keeps the others |
| `configure.feature` | Save names the first invalid option until corrected |
| `configure.feature` | Replacing a secret exposes no characters |
| `configure.feature` | Configure refuses a replacement source before opening the form |
| `configure.feature` | Configure keeps its noninteractive contracts |
| `configure.feature` | Choose the disabled plugin under the intended marketplace |
| `configure.feature` | The form shows the state of each option and explains a saved invalid number |
| `configure.feature` | A configure line with a secret and a refused value shows no typed value in pi's json mode (D-PO4-03, D-PO1-09) |
| `install-dependencies.feature` | Promoting a disabled dependency reports the version it loads |
| `install-dependencies.feature` | Promoting a disabled git dependency restores its commit after a cache miss |
| `enable.feature` | Typed Enable asks for every unset option |
| `command-completion.feature` | Tab offers only the installed plugins with options after configure (D-PO3-07) |
| `apply-after-promotion.feature` | Retry warns when Apply will disable an enabled dependency |
| `apply-after-promotion.feature` | A promotion in Base leaves a Local disable in effect |
| `apply-after-promotion.feature` | A promotion in Local enables the dependency without a warning |

The additional builtin scenarios in `features/plugin/install-options.feature` were

- Values given at the install reach a hook, a server, a skill, and an agent after one reload (D-PO3-03)
- A server stays held back for an option that the install did not get (D-PO3-03, D-PO1-05)
- Saving at the install brings the servers of the other scope up to date too (D-PO3-03, D-PO1-05)

## Deviations from Plan

Task 3 was verification only because every existing external expectation passed. No production change or separate task commit was needed. The affected area exceeds ten feature files. The combined check covers the remaining unchanged scenarios, including older generation recovery, the rest of the typed command suites and longer browser workflows. The parent owns the merged gates, STATE and ROADMAP.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Verified all six feature paths, both task commits and the summary. GSD accepted all three coverage entries without errors.
