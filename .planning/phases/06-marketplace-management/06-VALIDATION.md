---
phase: "06"
slug: marketplace-management
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-27"
---

# Phase 6: Validation Strategy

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
- **For each plan:** the area's comparison cases. A case of both sides runs at the default size (120×40), 60×20, 80×24 and 100×32, a case only for Pi at the default size and at 60×20. The last task also runs `node scripts/tui-scenarios.mjs` without a filter.
- **For each plan that changes a row which older cases show** (06-01, 06-02, 06-04, 06-05, 06-06): the same run right after that change, and in its last task every case at 60×20. 06-01 adds every case at 61×21, because it also replaces the rules for the controls.
- **After each plan:** the orchestrator runs `npm run check:merge` on the finished tree.
- **Phase gate:** `npm run check`, both Cucumber profiles over `features/plugin/tui`, once clean and once with every recorded fault, `node scripts/tui-scenarios.mjs`, `node scripts/tui-compare.mjs --all`, which is every case at every size, and `--self-test`, `node scripts/tui-browser-cases.mjs --test-audit` and `--audit-cases`, and `npm run test:tui`, all on one tree.

## Coverage by risk

"Pi only" means that the prototype cannot show it: it ends its simulated work at once and has no files, locks or repositories.

| Requirement | Risk to detect | Test | Status |
| --- | --- | --- | --- |
| PBM-01 | The page shows another autoupdate value than the one that the command uses | `browse.test.ts` with each pair of values, scenario with both files | Pending |
| PBM-02, PBN-07 | A source is split, read as an option, or submitted by a paste | `plugin-browser.test.ts`, scenario with a source that starts with `--` | Pending |
| PBM-02 | A credential inside a source shows in a result, Messages or Info | Unit tests of each place, scenario with a credential (Pi only) | Pending |
| PBM-02 | A refused source is lost, or the same source under another state reads as a failure | Scenarios for a correction, a repeated source and the other configuration | Pending |
| PBM-04 | An unreachable marketplace stops the others, or has no line in the result | Scenario with local repositories, one of them gone (Pi only) | Pending |
| PBM-04 | An update moves plugins and does not say what they lost | Scenario with autoupdate and a new version that loses a part (Pi only) | Pending |
| PBM-04 | A marketplace that goes during its own update reads as updated or as a failure to retry | MU7 with another terminal, while the host holds the first answer (Pi only) | Pending |
| PBM-04 | A checkout that was kept because its host does not answer reads as up to date | MU4-kept with the keep variable set (Pi only) | Pending |
| PBM-05 | A bulk action counts or changes records that it does not name | Unit tests over scopes and configurations, scenario that reads both files | Pending |
| PBM-06 | The removal takes more than the question named | Check under the lock in unit tests, scenario with a second session (Pi only) | Pending |
| PBM-06 | A failed read looks like "nothing needs it", or the question offers a Remove that the command refuses | Unit tests of the preview, scenario with a dependent | Pending |
| PBM-06 | The result leaves out a plugin that needs a removed one since after the question | RM5-warns with another terminal, `removal-plan.test.ts`, `browse-market.test.ts` (Pi only) | Pending |
| PBM-06 | Checks, filters or Retry keep a marketplace that is gone, or lose one that the other scope still has | `plugin-browser.test.ts`, scenario with one name in both scopes | Pending |
| PBM-03 | Bootstrap shows although a scope has the official marketplace, or adds it twice | Scenario with a record that arrives before Retry (Pi only) | Pending |
| PBM-02, PBM-03, PBM-04, PBM-06 | A command ends with its browser, or its result and its reload get lost | BS2-closed, AD12-closed, MU4-closed (a Retry of two), MU5-closed, RM10-closed: close, let it end, open again (Pi only) | Pending |
| PBM-02 to PBM-06 | A late result takes the page, the form, the tab, the marker or the search of a user who went on | BS2-left, AD12-left, MU7, AU1-left, RM8-left (Pi only) | Pending |
| PBM-01 to PBM-06 | At 60×20 a long source or question pushes Cancel or the names out of reach | Comparison at every size at the phase gate, and as above in each plan | Pending |

Three paths run code that another case proves: a Retry of Bootstrap, a Retry of a removal, and a browser that closes during an autoupdate change. `06-CASES.md` names each with that case and the reason, under `Paths without a scenario of their own`.

## Wave 0 Requirements

The plan that first needs one of these makes it before the scenario that uses it:

- [ ] A stand-in for the official marketplace that needs no network
- [ ] Local git repositories as marketplace sources, one of which can disappear
- [ ] `features/lib/plugin-picker.ts`: the work rows of the new verbs
- [ ] `scripts/tui-unshipped.mjs`: one entry for each part of the marketplace actions
- [ ] A step that holds a marketplace command at its first read under the lock, for the late results in 06-05 and 06-07
- [ ] `06-CASES.md`

## Manual-Only Verifications

None planned. A person must still judge the prohibitions that the plans mark so.
