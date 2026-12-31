---
phase: "04"
slug: compatibility-and-batch-installs
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-25"
---

# Phase 4: Validation Strategy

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

"Pi only" means that the prototype finishes its simulated work at once, so it has nothing to compare.

| Requirement | Risk to detect | Test | Status |
| --- | --- | --- | --- |
| PBL-01 | The form hides what Partial omits, or its trust warning and action scroll away | `info-rows.test.ts`, `plugin-browser.test.ts`, `install-partial.feature` (H1, H4), comparison at five sizes and three color modes | Green |
| PBL-01 | A second scope shows the installed version, not the offered one | `install-scope.feature` (H6, H7), `browse.test.ts` | Green |
| PBL-01 | An unavailable plugin still offers Install, also after a download | `install.feature` (J3), `install-results.feature` (J9) | Green |
| PBL-03 | An install without consent changes the disk, or consent installs the wrong set | `install-partial.feature` (H1): disk, record, and Pi after a reload | Green |
| PBL-03 | Partial, structural failure and runtime requirement read alike | `install-outcome.test.ts`, a table over every outcome of the typed install. `browse.test.ts` | Green |
| PBL-03 | Consent given before a download, or before the repository moved, hides omissions | `install-partial.feature` (J2, J6, J7, J8) with a local git host. J2 also on the pin | Green |
| PBL-03 | Map model has no effect | `install-partial.feature` (H3): the `model:` line of the installed agent | Green |
| PBL-04 | A selection is lost by search, filter, paging, tab or refresh | `selection.test.ts`, `selection.feature` (Q3, Q5, Q7), `reload-now.feature` (V5) | Green |
| PBL-04 | The count leaves out hidden rows, or the narrow footer cuts it (TUI-S87) | `footer-hints.test.ts`, `plugin-browser.test.ts`, `selection.feature` (Q3, Q4) | Green |
| PBL-04 | An installed plugin stays checked, because its row can still be installed in the other scope | `selection.test.ts`, `selection.feature` (Q8) | Green |
| PBL-04 | `Selected plugins` and back lose the options | `plugin-browser.test.ts`, `install-many.feature` (U5) | Green |
| PBL-05 | A selected plugin is missing from the result | `batch.test.ts` over all mixes, `install-many.feature` (U1, U4, U7, U9, U10) | Green |
| PBL-05 | A member that is also a dependency stays a dependency, and Prune removes it | `install-many.feature` (U12, Pi only) | Green |
| PBL-05 | Cancel or closing stops a running install, or starts the next | `install-many.feature` (U15 to U17) with a held response and the log of the host (Pi only) | Green |
| PBL-05 | Retry installs a finished plugin again, or loses scope or options | `retry.test.ts`, `batch.test.ts`, `retry.feature` (V1 to V4) | Green |

"Green" means that the test passed in the runs of "Final evidence" in `04-CASES.md`, or in `npm run test:modules` on the same code. "Weak proofs" in that file names the rows whose proof holds less.

## Wave 0 Requirements

The first plan fills these gaps before it adds a control, except where a later plan adds the fixture that it needs:

- [x] `scripts/tui-compare.mjs`: the list of unshipped controls, and the failing self-test
- [x] `scripts/tui-scenarios.mjs`: the phase guard
- [x] `features/lib/plugin-picker.ts`: the work row of an install of many
- [x] Fixtures in Pi: a partial plugin with a skill, one with an agent and a model, git plugins that turn out available, partial and unavailable, a repository that moves, a host that holds a response
- [x] `04-CASES.md`

## Manual-Only Verifications

None planned. A person must still judge the prohibitions in `04-CASES.md`. No row above says anything about them.
