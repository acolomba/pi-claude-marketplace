---
phase: 02-search-and-navigation
plan: "04"
subsystem: ui
tags: [tui, browser, search, editing, paste, unicode]
requires:
  - phase: 02-search-and-navigation
    provides: "The search editor of 02-02 and the comparison and fault tools of 02-03"
provides:
  - "Caret, word, delete and cut keys in every search field"
  - "CutRing: ten cuts that all fields of one open browser share"
  - "A paste that never submits, and that is ignored whole when it holds another control character"
  - "Nine shared scenarios, comparison cases and ledger rows"
  - "Faults that redraw the field, also with wide characters"
affects: [02-search-and-navigation, plugin-browser, text-editor, tui-case-proof]
actuals:
  tokens: 16470
  tasks: 3
  commits: 3
plan_head_before: 2a68d36e28909132f98f3507729d910a6e7755e9
plan_head_after: c495643451980a5bbfa65e4b19518e1a033f70bb
tech-stack:
  added: []
  patterns:
    - "A key table maps each key name to the place that it reaches. Moves, deletions and cuts differ only in what they do with that place"
    - "Each fault of the field states the text on both sides of the caret, and one function draws it"
key-files:
  created:
    - features/plugin/tui/text-editing.feature
    - .planning/phases/02-search-and-navigation/02-04-SUMMARY.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/text-editor.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/text-editor.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/picker-input.steps.ts
    - scripts/tui-scenarios.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/02-search-and-navigation/02-CASES.md
key-decisions:
  - "Ctrl+A, Ctrl+B and Ctrl+F are compared in a catalog only, because later controls own them on the root tabs of the prototype."
  - "Shift is removed from every key name, so Ctrl+Shift+W cuts like Ctrl+W."
patterns-established:
  - "The browser owns the CutRing and gives it to its editor, so a field of a later page can share it"
requirements-completed: [PBN-07]
coverage:
  - id: D1
    description: "Every editing key of the approved design works in a search field and keeps whole characters."
    requirement: PBN-07
    verification:
      - kind: unit
        ref: "test/edge/browser/text-editor.test.ts (the table of key forms)"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/text-editing.feature (T2, T16, T17)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Cuts join, step back through ten texts and move between fields, and end with the browser."
    requirement: PBN-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/text-editing.feature (T6, T10, T11, T12)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/text-editor.test.ts (CutRing)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A paste never submits, and one with another control character changes nothing."
    requirement: PBN-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/text-editing.feature (T14, T15)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/text-editor.test.ts (typedText)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Pi and the prototype draw every compared editing frame alike."
    requirement: PBN-07
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case C1,E1,... (45 folders, 565 steps)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A cut or a search text never reaches the system clipboard, a file or a later browser."
    verification: []
    human_judgment: true
    rationale: "The plan marks this prohibition for judgment. T12 proves the part about a later browser."
duration: 75min
completed: 2026-12-23
status: complete
---

# Phase 02 Plan 04: Editing keys, cuts and paste Summary

**Every search field now has the caret, word, cut and restore keys of Pi's prompt, with whole Unicode characters, a ring of ten cuts for each open browser and a paste that cannot confirm anything.**

## Scope of the requirement

PBN-07 is complete for the keyboard. Inventory row T13, a click that keeps a chain of cuts, needs the pointer and belongs to 02-06.

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1, scenarios | `33b44912` | test(browser): describe editing and pasting in the search fields |
| 1 and 2, code | `ca2ecb85` | feat(browser): edit, cut, restore and paste in every search field |
| 3 | `c4956434` | test(browser): prove text editing against the prototype |

## Red results

Folders and logs are in `/var/tmp/pbt`. Both runs in Pi came before the production code that they test.

| Check | Result |
| --- | --- |
| The nine scenarios on the prototype | Exit 0, 9 of 9. Log `0204-pin.log`. |
| The nine scenarios in Pi before any change | Exit 1, 8 failed and 1 passed. Log `0204-red-pi.log`. |
| `text-editor.test.ts` with only Ctrl+U, Ctrl+K and Ctrl+Y | Exit 1, 88 of 154 failed. Log `0204-red-unit.log`. |
| The nine scenarios with their faults | Exit 1, 9 of 9 failed with an AssertionError. Folder `browser-selected.I4KWSE`. |
| All 150 adapter scenarios of the browser with their faults | Exit 1, 150 of 150 failed with an AssertionError. Log `0204-red-all.log`. |

The failing step of each scenario in Pi before the change:

| ID | Failing step | What Pi showed |
| --- | --- | --- |
| T10 | The field after Ctrl+U | `lint\|` |
| T6 | The field after two Ctrl+W | `one two three\|` |
| T11 | The field after the cuts | `lintapp\|` |
| T2 | The field after Home | `code review app\|` |
| T16 | The field after Delete | `東\|é` |
| T17 | The field after Home | The caret still at the end |
| T14 | The paste of `app` | No change in 20 seconds |
| T12 | The hints after Ctrl+U | No Ctrl+Y |
| T15 | None | It passed, because Pi ignored every paste. Its fault run is its red proof. |

## Green results

All of these ran on the final code.

| Check | Result |
| --- | --- |
| Tracer: T10 in Pi with only Ctrl+U, Ctrl+K and Ctrl+Y | Exit 0, 1 scenario, 21 steps |
| `tui-scenarios.mjs` | Exit 0, 113 of 113 |
| Cucumber, text-editing and search | Exit 0, 23 scenarios, 512 steps |
| Comparison of the 45 cells of Task 3 | Exit 0, 45 folders, 565 of 565 steps, `pi-tui-compare-DhQSVl` |
| `tui-compare.mjs --self-test` | Exit 0, 21 of 21 |
| `tui-browser-cases.mjs --test-audit` | Exit 0, 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | Exit 0, 150 adapter rows |
| Direct coverage of text-editor and plugin-browser | Exit 0 for each, 100% |
| `npm run check:static` | Exit 0, all seven checks |
| `npm run test:modules` | Exit 0. The quiet reporter prints no count when all pass. |

The full comparison (`--all`), the builtin profile and `npm run check` were not run here.

## Deviations from Plan

**1. [Process] The code of Tasks 1 and 2 shares one commit**

- **Issue:** I built and verified the tracer slice first: T10 passed in Pi before any other key was written. Its commit was refused, because fallow reports `CutRing.older` as unused until Alt+Y exists.
- **Fix:** the slice went into the commit of Task 2. The scenarios have their own commit.

**2. [Rule 2 - Missing] A third new fault, `unwanted text`**

- **Issue:** `lost cut` and `submitted paste` cannot show that T12 and T15 notice text that should not be there.
- **Fix:** the fault adds `lint` before the caret. T12 and T15 use it.
- **Commit:** `c4956434`

**3. [Rule 2 - Missing] One more step text**

- **Issue:** T14 and T15 paste text that must change nothing.
- **Fix:** `the user pastes … in the plugin browser, which changes nothing`, beside the same form for keys and typed text.
- **Commit:** `33b44912`

**4. [Rule 2 - Missing] An open field sees input without a key name**

- **Issue:** the browser dropped input that Pi's key parser does not know. That includes `CSI 1~` and `4~`, which tmux sends for Home and End.
- **Fix:** while a field has the keyboard, the editor gets that input. On a list it is still dropped.
- **Commit:** `ca2ecb85`

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| Ctrl+A, Ctrl+B and Ctrl+F are compared in a catalog only, because later controls own them on the root tabs of the prototype | Compare them on the root tabs with an explained mismatch | When Filters, Actions and Bootstrap ship, each control takes its key from the field of its tab and needs its own case |
| Shift is removed from every key name, as the plan says, so Ctrl+Shift+W cuts. The prototype removes it only from arrows, Home, End and the delete keys | Remove it only there | One condition in `fieldKey` and a few rows of the key table |
| Ctrl+W counts whole characters, so a space with a combining mark is part of the path. The prototype can split that pair | Use the prototype's pattern | None known |
| A refused paste in a field ends a chain of cuts, as in the prototype | Let it change nothing at all | One condition in `handleInput` |
| Older ledger rows keep an assertion line that has moved | Record all rows again | The full replay before handoff changes these rows |

## Notes for the next plan

- The key tables `moves`, `deletions` and `cuts` in `text-editor.ts` hold every editing key. A control that owns Ctrl+F, such as Filters, must take the key in `plugin-browser.ts` before the field gets it. No shared scenario checks Ctrl+F on Browse.
- `PluginBrowser` owns `ring`. A second editor, such as Source, takes the same ring.
- In Source, Alt+Delete cuts to the end and Ctrl with Home or End does nothing, so that field needs its own table (TUI-S93, TUI-S97).
- For T13, a click that changes neither the text nor the caret must not call `open()`, because `open()` ends the chain and the restored text.
- New faults of the field go into `fieldFaults` in `scripts/tui-case-proof.mjs`.
- In a comparison route, `pasted(text)` and `ignoredPaste(text)` send one paste.
- Pi's loader accepts a constructor with parameter properties, and Node does not. Only the unit tests show the mistake.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-02-06 is covered by T14, T15 and the table of `typedText`, which also refuses C1 controls and an inner line ending. Bidirectional and line-separator characters stay in the search text, and the browser draws them as spaces. T-02-07 is covered by T12, and no code writes a cut anywhere but to the ring and the field.

## Self-Check: PASSED

Every listed file, commit and report folder exists.
