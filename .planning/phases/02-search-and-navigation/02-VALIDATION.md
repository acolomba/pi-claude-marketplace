---
phase: "02"
slug: search-and-navigation
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-23"
---

# Phase 2: Validation Strategy

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | `node:test`, cucumber-js, pinned comparison with `@xterm/headless` |
| **Config file** | `cucumber.json`, `package.json` scripts, `scripts/tui-*.mjs` |
| **Quick run command** | `npm run test:coverage:direct -- test/edge/browser/<module>.test.ts` |
| **Full suite command** | `npm run check` |

Set `TMPDIR=/var/tmp/pbt` before a heavy command.

## Sampling Rate

- **For each commit:** direct coverage of the changed pairs, and the area's scenarios on the pin and in Pi. The commit hook runs `npm run check:commit`.
- **For each plan:** the area's comparison cases at 60×20, 80×24 and 100×32, then `npm run check` on the merged tree. The search code (02-02) reruns only older cases; its own cases and ledger rows are recorded in 02-03.
- **Phase gate:** `npm run check`, both Cucumber profiles over `features/plugin/tui`, `node scripts/tui-compare.mjs --all` and `--self-test`, `node scripts/tui-browser-cases.mjs --test-audit` and `--audit-cases`, and `npm run test:tui`, all on one tree. No other gate runs the TUI scripts.

## Coverage by risk

| Requirement | Risk to detect | Test | Status |
| --- | --- | --- | --- |
| PBN-03 | A tab out of reach, or a wrong Escape level | `search.feature`, `pointer.feature` | Passed |
| PBN-04 | Focus lands on another plugin after Back, refresh or resize | `plugin-browser.test.ts`, `view-state.feature` | Passed |
| PBN-05 | Wrong scope order, default or memory | `browser-list.test.ts`, `filters.feature` | Passed |
| PBN-06 | A canceled click acts, or a row cannot be reached | `viewport.test.ts`, `pointer.test.ts`, `pointer.feature` | Passed |
| PBN-07 | A split character, or a paste that submits | `text-editor.test.ts`, `text-editing.feature` | Passed |
| PBN-08 | Clipped controls or hints, or a hidden action | `tui-compare.mjs --all`, `terminal.feature` | Passed |
| PBC-02 | Order differs from `/claude:plugin search` | `browser-list.test.ts`, `search.feature` | Passed |
| PBC-03 | A cleared filter loses marketplace choices or the row | `browser-list.test.ts`, `filters.feature` | Passed |
| PBC-04 | Info disagrees with `/claude:plugin info`, or hides an unknown | `info-rows.test.ts`, `plugin-info.feature` | Passed |
| PBC-07 | Work for a cursor move grows with the catalog | `plugin-browser.test.ts`, records read at two sizes | Passed |

## Wave 0 Requirements

The first plan fills these gaps before any search code:

- [x] `scripts/tui-compare.mjs` and `scripts/tui-scenarios.mjs`: restage the expired rules
- [x] `features/lib/plugin-picker.ts`: keys, pointer, and readers for hints, controls, scrollbar and caret
- [x] `features/step_definitions/plugin/picker-input.steps.ts`: typing, paste, pointer and unchanged input
- [x] `features/lib/path-marketplace.ts`: many numbered plugins, and a plugin with an unset option
- [x] `02-CASES.md`

## Manual-Only Verifications

None planned. Every behavior has an automated check.

## Result

The phase gate passed on `84fd8a10` on 2026-12-24. [02-CASES.md](02-CASES.md) has the numbers under "Repeat after the server facts and long searches".
