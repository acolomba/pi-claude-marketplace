---
phase: "05"
slug: installed-plugin-management
status: draft
nyquist_compliant: false
wave_0_complete: true
created: "2026-12-26"
---

# Phase 5: Validation Strategy

## Test Infrastructure

| Property | Value |
| --- | --- |
| **Framework** | `node:test`, cucumber-js in a real Pi terminal, pinned comparison with `@xterm/headless` |
| **Config file** | `cucumber.json`, `package.json` scripts, `scripts/tui-*.mjs` |
| **Quick run command** | `npm run test:coverage:direct -- test/edge/browser/<module>.test.ts` |
| **Full suite command** | `npm run check` |

Set `TMPDIR=/var/tmp/pbt` before a heavy command.

## Sampling Rate

- **For each commit:** direct coverage of the changed pairs, and the area's scenarios on the pin and in Pi. The commit hook runs `npm run check:commit`.
- **For each plan:** the area's comparison cases at 60×20, 80×24 and 100×32, then `npm run check:merge` on the finished tree.
- **Phase gate:** `npm run check`, both Cucumber profiles over `features/plugin/tui`, `node scripts/tui-scenarios.mjs`, `node scripts/tui-compare.mjs --all` and `--self-test`, `node scripts/tui-browser-cases.mjs --test-audit` and `--audit-cases`, and `npm run test:tui`, all on one tree.

## Coverage by risk

"Pi only" means that the prototype cannot show it: it ends its simulated work at once and has no files, locks or repositories.

| Requirement | Risk to detect | Test | Status |
| --- | --- | --- | --- |
| PBL-06 | Space changes a configuration that does not decide the state | `browse.test.ts`, `installed.feature` | Unit part green. Open: the scenario in Pi, in the full run, which reads both files |
| PBL-06 | The page hides the overriding configuration or who needs the plugin | `info-rows.test.ts`, `installed.feature` | Unit part green. Open: the scenario in Pi, in the full run |
| PBL-07 | An outcome of the typed command reads as another one, or a failure on the marketplace's row is lost | `change-outcome.test.ts`, a table over every outcome | Green |
| PBL-07 | An update omits parts that nobody saw | `update-preflight.test.ts`, `update.feature` with a repository that moves (Pi only) | Unit part green. Open: the scenario in Pi, in the full run |
| PBL-07 | A second Enter on Reinstall deletes data, or the data goes in spite of Keep data | `plugin-browser.test.ts`, `reinstall.feature` with the folder on disk | Unit part green. Open: the scenario in Pi, in the full run, which reads the folder on disk |
| PBL-07 | A bulk run does not account for a plugin, also after an abort | `update-flow.test.ts`, `bulk.feature` | Unit part green. Open: the scenario in Pi, in the full run |
| PBL-08 | The question leaves out a plugin, and more is removed than it named | `removal-text.test.ts`, `uninstall.test.ts`, `uninstall.feature` (Pi only) | Unit part green. Open: the scenario in Pi, in the full run |
| PBL-08 | A failed read looks like "nothing needs it" | `removal-preview.test.ts`, `uninstall.feature` (Pi only) | Unit part green. Open: the scenario in Pi, in the full run |
| PBL-08 | At 60×20 the text pushes Cancel or the names out of reach | `plugin-browser.test.ts`, comparison at five sizes | Green. N31-names in all 16 folders, the other cases at 60×20 |
| PBL-09 | Prune removes an explicit plugin or a dependency of a disabled one | `removal-preview.test.ts`, `prune.feature` on disk (Pi only) | Unit part green. Open: the scenario in Pi, in the full run, on disk |
| PBL-09 | A dry run changes something or asks for a reload | `prune.feature` on disk (Pi only) | Open: the scenario in Pi, in the full run, on disk. `bulk-outcome.test.ts` has the row without a reload, green |
| PBL-06 to PBL-09 | Retry repeats finished work, or removes without a fresh question | `retry.test.ts`, `retry.feature` | Unit part green. Open: the scenario in Pi, in the full run |

"Green" means that the test passed on revision `962af46be`: `npm run test:modules` for the unit tests, and the folders in "Final evidence" of `05-CASES.md` for the comparison. "Open" waits for the full run on the final tree. Each of these scenarios passed in Pi in the plan that added it, and the ledger has its fault. But they did not run again on this revision, so no row says more than that.

## Wave 0 Requirements

The first plan fills these gaps before a control ships, except where a later plan adds the fixture that it needs:

- [x] `change-outcome.test.ts`: the table of outcomes
- [x] A step that publishes a newer version after the install, for a folder and for a local git repository
- [x] `features/lib/plugin-picker.ts`: the work rows of the new verbs
- [x] Fixtures: a data folder, a range that holds an update, an unused dependency, an unreadable catalog, a git host that disappears
- [x] `05-CASES.md`

## Manual-Only Verifications

None planned. A person must still judge the prohibitions in `05-CASES.md`, and answer the 13 questions below them.
