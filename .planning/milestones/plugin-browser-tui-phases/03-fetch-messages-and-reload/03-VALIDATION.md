---
phase: "03"
slug: fetch-messages-and-reload
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-24"
---

# Phase 3: Validation Strategy

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | `node:test`, cucumber-js in a real Pi terminal, pinned comparison with `@xterm/headless` |
| **Config file** | `cucumber.json`, `package.json` scripts, `scripts/tui-*.mjs` |
| **Quick run command** | `npm run test:coverage:direct -- test/edge/browser/<module>.test.ts` |
| **Full suite command** | `npm run check` |

Set `TMPDIR=/var/tmp/pbt` before a heavy command. Run one comparison at a time.

## Sampling Rate

- **For each commit:** direct coverage of the changed pairs, and the area's scenarios on the pin and in Pi. The commit hook runs `npm run check:commit`.
- **For each plan:** the area's comparison cases at 60×20, 80×24 and 100×32, then `npm run check` on the finished tree.
- **Phase gate:** `npm run check`, both Cucumber profiles over `features/plugin/tui`, `node scripts/tui-scenarios.mjs`, `node scripts/tui-compare.mjs --all` and `--self-test`, `node scripts/tui-browser-cases.mjs --test-audit` and `--audit-cases`, and `npm run test:tui`, all on one tree. No other gate runs the TUI scripts.

## Coverage by risk

"Pi only" means that the prototype finishes its simulated work at once, so it has nothing to compare.

| Requirement | Risk to detect | Test | Status |
| --- | --- | --- | --- |
| PBC-05 | Fetch shows for a source that needs none, or is missing where the typed command would fetch | `browse.test.ts`, `fetch.feature` (X1, X2), `fetch-many.feature` (X6 to X8) | Green |
| PBC-05 | A fetch loses the search, a filter, a marketplace choice or the focused row | `fetch.feature` (X4) | Green |
| PBC-05 | A failed fetch removes usable data | `fetch.feature` (X5) with a host that answers 404 | Green |
| PBO-02 | Input is dead during slow work, or a second action starts | `plugin-browser.test.ts` for each action, `operations.feature` (W1, W2, Pi only) | Green |
| PBO-02 | A late result moves the page or draws on a closed browser | `plugin-browser.test.ts`, `operations.feature` (W3, W4, W6, Pi only) | Green |
| PBO-03 | A cancel is claimed that did not happen, or a finished target counts as canceled | `fetch.test.ts`, the request log of the git host in `fetch-many.feature` (X9, Pi only) | Green |
| PBO-03 | A cancel leaves a staging folder or a lock, or damages the old mirror | `fetch-many.feature` (X10, Pi only): a second fetch succeeds | Green |
| PBO-03 | Install, Enable, Disable or Uninstall offers Cancel | `plugin-browser.test.ts` | Green |
| PBO-04 | A success stays, or an error vanishes too early | `plugin-browser.test.ts` with a mocked timer, `messages.feature` (G11, G12) | Green |
| PBO-04 | A long result hides its warnings | `install-results.feature`, cases `R13-overflow` and `R14-long` | Green |
| PBO-04 | Wrong counts, or Clear without a question | `messages.feature` (G2, G3, G7, G9, G10) and its comparison cases | Green |
| PBO-04 | Work for a cursor move grows with the history | `plugin-browser.test.ts` with 100 and 2000 messages | Green |
| PBO-04 | A credential or a control character reaches a message or its command | `shown-command.test.ts`, `retry.feature` (Y7) | Green |
| PBO-05 | Retry shows for finished work, loses its scope or options, or uninstalls without asking | `retry.test.ts`, `retry.feature` (Y1 to Y6) | Green |
| PBO-05 | Open plugin opens old data, or stays when the plugin is gone | `messages.feature` (G4, G5) | Green |
| PBO-06 | The reload notice shows after a fetch, or vanishes after a refused reload | `reload-now.feature` (Z1, Z4), `fetch.feature` (X1) | Green |
| PBO-06 | A plugin does not work after Reload now | `reload-now.feature` (Z1, Z5) in a real Pi (Pi only) | Green |

"Green" means that the test passed in the runs of "Final evidence" in `03-CASES.md`, or in `npm run test:modules` on the same code.

## Wave 0 Requirements

The first plan fills these gaps before it adds a control:

- [x] `scripts/tui-compare.mjs`: rules for a strip without Pending, with a self-test
- [x] `scripts/tui-scenarios.mjs`: the phase guard, the reload notice, five and six tabs
- [x] `features/lib/plugin-picker.ts`: the new keys, and readers for the notice and the progress row
- [x] `03-CASES.md`

The plan that adds fetch controls also adds the steps for a request that is in flight. The plan that adds each case adds its fault to `scripts/tui-case-proof.mjs`.

## Manual-Only Verifications

None planned. Pi's own message `Reload failed` cannot be forced without a change to Pi. `03-CASES.md` records that, and unit tests cover what the browser does before and after the call.

A person must still judge the prohibitions in `03-CASES.md`. The one about the reports is open, because they hold paths of the checkout in the real home folder. No row above says anything about it.
