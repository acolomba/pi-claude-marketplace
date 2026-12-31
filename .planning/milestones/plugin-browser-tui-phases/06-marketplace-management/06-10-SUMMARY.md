---
phase: 06-marketplace-management
plan: "10"
subsystem: ui
tags: [browser, marketplace, messages, cucumber]
requires:
  - phase: 06-marketplace-management
    provides: "Add accepts Source as a value, and the 06-09 ledger includes the Bootstrap races."
provides:
  - "Messages directs people to the Add form for a source that begins with two dashes."
  - "Pi compares the form refusal with the typed usage error in one terminal."
affects: [plugin-browser, marketplace-add, tui-compare]
tech-stack:
  added: []
  patterns:
    - "Keep displayed advice separate from the operation that Retry stores."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - test/edge/browser/shown-command.test.ts
    - features/plugin/tui/add-marketplace.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/06-marketplace-management/06-CASES.md
key-decisions:
  - "Check the submitted source in shownCommand. The typed parser strips quotes before checking flags."
requirements-completed: [PBM-02]
actuals:
  tokens: 257795
  basis: touched
  tasks: 2
  commits: 3
plan_head_before: 9d71ce911a106a0440090270436a06ab00b050b7
plan_head_after: a8b05be01d53d657c1f74dd1dbd643226d98d4e6
coverage:
  - id: D1
    description: "An option-like source stays editable and both Messages views direct the user to the form."
    requirement: PBM-02
    verification:
      - kind: unit
        ref: "test/edge/browser/shown-command.test.ts#PBM-02"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/add-marketplace.feature (AD12-dash and AD12-message)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The typed command reports a missing argument, ordinary sources replay, and credentials stay masked."
    requirement: PBM-02
    verification:
      - kind: automated_ui
        ref: "features/plugin/tui/add-marketplace.feature (AD12-message, AD12-blank, AD12-quote, AD12-home, AD11 and AD11-slash)"
        status: pass
      - kind: other
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
    human_judgment: false
duration: 15min
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 10: Add sources that look like flags

Messages shows `Source starts with --. Use the Add marketplace form.` when the typed command cannot represent a submitted source.

## Accomplishments

- The list and detail omit the raw source and the misleading command. The form keeps its text, caret, scope and configuration. The handler, parser and Retry selection are unchanged.
- The same Pi terminal runs the literal command and reports a missing argument. Ordinary paths with blanks, quotes or a tilde still replay. Credential cases pass.

## Commits

| Commit | Change |
| --- | --- |
| `919326f18` | Reproduce the mismatch in Pi |
| `442409d04` | Direct users to the form for Add sources beginning with two dashes |
| `a8b05be01` | Record the regression proof and the comparison route length |

All three commits passed the hooks. Node v26.15.1 ran the checks in isolated homes. The reports below are under `/var/tmp/pbt/0610/`.

## RED and clean evidence

The unchanged prototype passed three shared form scenarios (`redPin`). Only Pi parses a typed Add, so both comparison routes end after editing the source. The live AD12-message scenario failed at step 10 (`redPi`, exit 1). It showed `/claude:plugin marketplace add --local --scope user` in the list where the guidance belonged.

The owner test in `.gsd/tdd-evidence/06-10/1.json` failed on the whole line. It showed two `--local` tokens because Local was also selected. The classifier returned `RED_EVIDENCE_OK`. The owner suite covers known and unknown options, a single dash and embedded flag text.

The first run after the fix reached the editor with the literal command still present. Pi took Enter for completion. Pasting that line and pressing Enter sent it through the parser in the same terminal. Pi reported `Missing required argument.` with the Add usage line. Both files stayed unchanged. The scenario passed in `pi1b`, `tracePi` and `finalPi`.

The `option as source` fault restored the old command. The adapter failed at step 10 in `plugin/picker.steps.ts:352` (exit 1) and passed all 19 scenario steps with the fault off (exit 0). See `proof/red-adapter.ndjson` and `proof/green-adapter.ndjson`. The reviewed `--record-selected` candidate added only AD12-message. AD12-dash and every BS4 proof stayed intact.

## Verification

All checks in this table exited 0.

| Check | Result | Log |
| --- | --- | --- |
| Adapter AD12-message | 1 scenario, 22 steps including hooks | `finalPi` |
| Direct coverage of shown-command and the credential and browse tests | 100% of lines, branches and functions, 445 additional tests | `finalPair` |
| Adapter Add form, Browse and typed Add | 91 scenarios, 1,253 steps | `allPi` |
| AD12-dash and AD12-message at 120x40 and 60x20, then `npm run check:features` | 4 folders, 40 matched frames. No feature findings | `finalMatrix`, `/var/tmp/pbt/pi-tui-compare-pWL2lV` |
| Comparison and audit self-tests, then case audit | 39 and 6 passed. The ledger covers 490 adapter cases (9,588 steps) and 23 builtin cases (447 steps) | `audit`, `/var/tmp/pbt/pi-tui-compare-SH0eLD` |
| `node scripts/tui-scenarios.mjs` | 277 passed | `finalPin` |
| `npm run test:tui` | Dark and light passed | `tui` |
| `TEST_CONCURRENCY=9 npm run test:modules` | 545 test files | `modules` |

The module suite printed the expected TLS warning from `test/platform/http-hook-request.test.ts`. That case turns off TLS checks in the environment and requires the hook to reject a self-signed certificate anyway.

## Deviations from Plan

None. The existing AD12 prefix in the comparison self-test includes the new route. The orchestrator owns the combined checks and shared planning records.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Decisions to revisit

The message directs users to the form for every source beginning with `--`. A future parser that can express literal options could allow a command here. That change needs a typed syntax decision and new replay evidence. The three earlier choices about undeclared records, outer blanks in Source and removal of unreadable catalogs still await maintainer acceptance at phase end.

## Self-Check: PASSED

All nine changed files and the summary exist. The three task commits are ancestors of HEAD. The coverage classifier accepted both deliverables without errors.
