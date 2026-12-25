---
phase: "04"
slug: compatibility-and-batch-installs
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| PBL-01 | The form hides what Partial omits, or its trust warning and action scroll away | `info-rows.test.ts`, `plugin-browser.test.ts`, `install.feature`, comparison at three sizes | Pending |
| PBL-01 | A second scope shows the installed version, not the offered one | `install-scope.feature` | Pending |
| PBL-01 | An unavailable plugin still offers Install, also after a download | `install-partial.feature` | Pending |
| PBL-03 | An install without consent changes the disk, or consent installs the wrong set | `install-partial.feature`: disk, record, and Pi after Reload | Pending |
| PBL-03 | Partial, structural failure and runtime requirement read alike | `browse.test.ts`, a table over every outcome of the typed install | Pending |
| PBL-03 | Consent given before a download, or before the repository moved, hides omissions | `install-partial.feature` with a local git host (Pi only) | Pending |
| PBL-03 | Map model has no effect | `install-partial.feature`: the `model:` line of the installed agent | Pending |
| PBL-04 | A selection is lost by search, filter, paging, tab or refresh | `selection.test.ts`, `selection.feature` | Pending |
| PBL-04 | The count leaves out hidden rows, or the narrow footer cuts it (TUI-S87) | `plugin-browser.test.ts`, `selection.feature` | Pending |
| PBL-04 | An installed plugin stays checked, because its row can still be installed in the other scope | `selection.test.ts`, `selection.feature` | Pending |
| PBL-04 | `Selected plugins` and back lose the options | `install-form.test.ts`, `install-many.feature` | Pending |
| PBL-05 | A selected plugin is missing from the result | `batch.test.ts` over all mixes, `install-many.feature` | Pending |
| PBL-05 | A member that is also a dependency stays a dependency, and Prune removes it | `install-many.feature` (Pi only) | Pending |
| PBL-05 | Cancel or closing stops a running install, or starts the next | `install-many.feature` with a held response and the log of the host (Pi only) | Pending |
| PBL-05 | Retry installs a finished plugin again, or loses scope or options | `retry.test.ts`, `retry.feature` | Pending |

## Wave 0 Requirements

The first plan fills these gaps before it adds a control, except where a later plan adds the fixture that it needs:

- [ ] `scripts/tui-compare.mjs`: the list of unshipped controls, and the failing self-test
- [ ] `scripts/tui-scenarios.mjs`: the phase guard
- [ ] `features/lib/plugin-picker.ts`: the work row of an install of many
- [ ] Fixtures in Pi: a partial plugin with a skill, one with an agent and a model, git plugins that turn out available, partial and unavailable, a repository that moves, a host that holds a response
- [ ] `04-CASES.md`

## Manual-Only Verifications

None planned.
