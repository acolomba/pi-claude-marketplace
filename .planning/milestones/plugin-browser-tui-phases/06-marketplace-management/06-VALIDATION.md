---
phase: "06"
slug: marketplace-management
status: validated
nyquist_compliant: true
wave_0_complete: true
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
| PBM-01 | The page shows another autoupdate value than the one that the command uses | `browse.test.ts`, MV1-value | Passed |
| PBM-02, PBN-07 | A source is split, read as an option, or submitted by a paste | `plugin-browser.test.ts`, AD4-paste, AD12-blank, AD12-dash | Passed |
| PBM-02 | A credential inside a source shows in a result, Messages or Info | `shown-command.test.ts`, `plugin-picker.test.ts`, AD11 (Pi only) | Passed |
| PBM-02 | A refused source is lost, or the same source under another state reads as a failure | AD6, AD8-same, AD8-local, MJ1 | Passed |
| PBM-04 | An unreachable marketplace stops the others, or has no line in the result | MU4, MU4-closed (Pi only) | Passed |
| PBM-04 | An update moves plugins and does not say what they lost | MU5-moved, MU5-held (Pi only) | Passed |
| PBM-04 | A marketplace that goes during its own update reads as updated or as a failure to retry | MU7 with another terminal, while the host holds the first answer (Pi only) | Passed |
| PBM-04 | A checkout that was kept because its host does not answer reads as up to date | MU4-kept with the keep variable set (Pi only) | Passed |
| PBM-05 | A bulk action counts or changes records that it does not name | `market-autoupdate.test.ts`, AU4-scope, AU4-local, AU5 | Passed |
| PBM-06 | The removal takes more than the question named | `removal-plan.test.ts`, RM6 (Pi only) | Passed |
| PBM-06 | A failed read looks like "nothing needs it", or the question offers a Remove that the command refuses | `removal-plan.test.ts`, RM5-refused, RM7-refused, RM7-goes | Passed |
| PBM-06 | The result leaves out a plugin that needs a removed one since after the question | RM5-warns with another terminal, `removal-plan.test.ts`, `browse-market.test.ts` (Pi only) | Passed |
| PBM-06 | Checks, filters or Retry keep a marketplace that is gone, or lose one that the other scope still has | `plugin-browser.test.ts`, RM8, RM8-twin | Passed |
| PBM-03 | Bootstrap shows although a scope has the official marketplace, or adds it twice | BS3-project, BS4-action, BS4-retry | Passed |
| PBM-02, PBM-03, PBM-04, PBM-06 | A command ends with its browser, or its result and its reload get lost | BS2-closed, AD12-closed, MU4-closed (a Retry of two), MU5-closed, RM10-closed: close, let it end, open again (Pi only) | Passed |
| PBM-02 to PBM-06 | A late result takes the page, the form, the tab, the marker or the search of a user who went on | BS2-left, AD12-left, MU7, AU1-left, RM8-left (Pi only) | Passed |
| PBM-01 to PBM-06 | At 60×20 a long source or question pushes Cancel or the names out of reach | AD2-long, C8-long, RM9, Q1-box, MV4 at the sizes above | Passed |

Five paths share tested code. They cover late retries of Bootstrap, a removal or one marketplace update, a switch after close and an update while another page is open. `06-CASES.md` names each with that case and the reason, under `Paths without a scenario of their own`.

## Wave 0 Requirements

The first scenario for each item used the following support. The marketplace entries in the comparison ended with their respective controls.

- [x] A stand-in for the official marketplace that needs no network
- [x] Local git repositories as marketplace sources, one of which can disappear
- [x] `features/lib/plugin-picker.ts`: the work rows of the new verbs
- [x] `scripts/tui-unshipped.mjs`: one entry for each part of the marketplace actions
- [x] A step that holds a marketplace command at its first read under the lock, for the late results in 06-05 and 06-07
- [x] `06-CASES.md`

## Manual-Only Verifications

None planned. A person must still judge the prohibitions that the plans mark so.

## Evidence before gap closure

On 2026-12-28, Node v26.15.1 at `1f8b4c88ef73e33f1e265f2c4b3bf93d6e2fb30a`, all build inputs clean. Each of the 24 tasks has automated verification. The table above records the tests as run. It does not resolve human judgments or the two medium items in 06-SECURITY.md.

| Plans | Requirements | Evidence in task order |
| --- | --- | --- |
| 06-01 | PBM-01, PBM-03 | BS1 and BS2, BS3 and BS4, MV1 |
| 06-02 | PBM-02, PBN-07 | AD1, AD2 through AD4, AD5 through AD7 |
| 06-03 | PBM-02, PBM-03 | AD8 and AD9, AD11, AD12 and BS4 |
| 06-04 | PBM-01, PBM-04 | MU1 and MU2, MU5, MU3 and MU4 |
| 06-05 | PBM-01, PBM-05 | AU1, AU3 and MV3, AU4 through AU6 |
| 06-06 | PBM-06 | RM1, RM5 and RM6, RM2 and RM9 |
| 06-07 | PBM-06 | RM3 and RM4, RM7 and RM8, RM10 |
| 06-08 | PBM-01 through PBM-06, PBN-07 | MJ1 in both profiles, MV4 and extended routes, document and inventory checks |

Reports are local under `/var/tmp/pbt/p6-1f8b4c88e/`. The streams are under `/var/tmp/pbt/browser-cases.70KCQa`.

- `npm run check` exited 0, including the full merge gate, direct coverage of 535 pairs, 3,999 adapter and 295 builtin scenarios. See check.log.
- The probe (3), shared scenarios (277), comparison self-tests (39), test:tui (2), audit self-tests (6) and typed-feature diff against c58db3405 all exited 0.
- Both clean browser streams exited 0. Both injected streams exited 1 as expected. The replay and stored audits exited 0, with 486 adapter and 23 builtin failures at their intended assertions and clean reruns. No ledger difference.
- The full comparison ran in four parts by selector. All four exited 0. The union check from docs/interactive-tui-harness.md found exactly 474 cases, 7,578 primary and 16 restored folders. All 95,728 planned transitions matched. The matrix.json files are in pi-tui-compare-{YZWHjr,75txVm,bmDO2F,cKPeWA} in /var/tmp/pbt/p6-1f8b4c88e-matrix.tar.zst.
- The first run exposed six stale assertion locations and six wrong scroll expectations. Commit cdedb2c4b corrected both. The next clean browser run reproduced J7-moved. Commit 1f8b4c88e fixed the race and added a deterministic test. All results above come from the subsequent full run.

## Validation Audit 2026-12-28

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |

## Gap closure evidence

At `5de9ca9d3963a6d50c09edf5f42e5d1fd5b759fd` on Node v26.15.1, all build inputs clean. Reports are under `/var/tmp/pbt/p6-5de9ca9d3/` and `/var/tmp/pbt/browser-cases.iUupj9/`.

| Plan | Requirement | Regression checks | Result |
| --- | --- | --- | --- |
| 06-09 | PBM-03 | BS4-local, BS4-project, BS4-retry-project, late Project write under the User lock in browse-market.test.ts, typed Bootstrap controls | Passed |
| 06-10 | PBM-02 | AD12-message and AD12-dash, typed negative control, quoted arguments and credential tests | Passed |
| CR-21 | PBO-04 | BS4-local and BS4-project inspect both Messages views. Successful Bootstrap still shows its command. | Passed |

- `TEST_CONCURRENCY=6 npm run check` exited 0. Direct coverage passed for 535 pairs. The adapter passed 4,003 scenarios and the builtin profile passed 295. An earlier merge check timed out starting Pi in subagent-hook-ownership.test.ts. The isolated test and the merge check passed without extending deadlines.
- All 277 shared scenarios, three probe checks, 39 comparison tests, six audit tests, two TUI smoke tests and the typed-feature diff passed.
- The 490 adapter and 23 builtin cases all failed at the intended assertion under fault injection and passed cleanly. The two red streams exited 1 as expected. The clean runs, replay and stored audit exited 0. The ledger matched exactly.
- Four comparison runs exited 0. The inventory check in docs/interactive-tui-harness.md confirmed 478 cases, 7,642 primary and 16 restored folders exactly once, and 96,360 matched transitions. The matrix.json files are in pi-tui-compare-{Q8iR3g,daouBg,CGudWI,9YMfC4} under /var/tmp/pbt.

## Validation Audit 2026-12-28

| Metric | Count |
|---|---|
| Gaps found | 2 |
| Resolved | 2 |
| Escalated | 0 |


## Maintainer review

The earlier counts apply to the pre-review tree. Each task in the linked plans supplies the focused commands and the failure condition. Run the owner tests with isolated Pi homes and the relevant live scenarios before each combined check. Require direct coverage for every changed pair. Rerun the full gate and browser evidence on the final inputs.

| Plan | Decision | Observable check | Result |
| --- | --- | --- | --- |
| [06-11](06-11-PLAN.md) | D-PBT-09 | Cancel a destructive Retry and add an orphan after preview. Neither deletes unexpected data. | Passed |
| [06-12](06-12-PLAN.md) | D-PBT-11 | Toggle a mapped agent and promote a disabled dependency after changing its source. Check loaded files and recorded version. | Passed |
| [06-13](06-13-PLAN.md) | D-PBT-09 | Inject a saved data cleanup error and check the visible warning after removal. | Passed |
| [06-14](06-14-PLAN.md) | D-PBT-15 | Uncheck the last selected item and move the caret in a populated search. | Passed |
| [06-15](06-15-PLAN.md) | D-PBT-10 | Introduce omissions after inspection and compare manual and automatic outcomes. | Passed |
| [06-16](06-16-PLAN.md) | D-PBT-12 | Fail one scope, change the other and retry. Check which scope was written and what continues after close. | Passed |
| [06-17](06-17-PLAN.md) | D-PBT-11 | Compare the manual install warning with the real Apply result in both configurations. | Passed |
| [06-18](06-18-PLAN.md) | D-PBT-13 | Add a dependent after the preview and check both removal paths refuse before mutation. | Passed |
| [06-19](06-19-PLAN.md) | D-PBT-14 | Dismiss the result and reopen the retained marketplace. Check current ownership. | Passed |
| [06-20](06-20-PLAN.md) | D-PBT-15 | Audit all seven rulings against the live browser, reference, documentation and final gates. | Passed |

Plans 11 and 12 passed on `87c648abb` with Node v26.15.1. `npm run check:merge` and focused scenarios exited 0 (535 direct pairs, 537 adapter and 17 builtin). Logs in `/var/tmp/pbt/review-11-FNc6Z4`. The prune preview also needed the session and browse handler pairs. The new optional mapping key required the exact architecture key list.

Plans 13 and 14 passed on `3ff648f49` with Node v26.15.1. `npm run check:merge` and focused scenarios exited 0 (535 pairs, 322 adapter and 6 builtin). Logs in `/var/tmp/pbt/review-12-yAHAKu`. Cleanup also needed the saved-data fixture, result type and typed notification composer.

Plans 15 and 16 passed on `7d490a4a2` with Node v26.15.1. `npm run check:merge` and focused scenarios exited 0 (591 direct records, 668 adapter and 67 builtin scenarios). Logs in `/var/tmp/pbt/review-14-F5TGPE`. test:tui and test:modules also passed. The original V11 fixture treated unset options as omitted components. V11 now uses unsupported hooks.

Plan 17 passed on `d60dd9673` with Node v26.15.1. `npm run check:merge` and focused scenarios exited 0 (593 direct records, 262 adapter and 19 builtin scenarios). Logs in `/var/tmp/pbt/review-15-BtgRVY`. test:tui passed in both themes.

Plan 18 passed on `e277d1ef9` with Node v26.15.1. `npm run check:merge` and focused scenarios exited 0 (593 direct records, 715 adapter and 34 builtin scenarios). Logs in `/var/tmp/pbt/review-16-SZFEX9`. test:tui and test:modules passed.

Plan 19 passed on `11eea8409` with Node v26.15.1. `npm run check:merge` and focused scenarios exited 0 (593 direct records, 238 adapter and 4 builtin scenarios). Logs in `/var/tmp/pbt/review-17-w1yePp`. test:tui and test:modules also passed.

## Combined verification on 2026-12-29

All final checks used `bfd38c46e` on Node v26.15.1 (Homebrew revision 3), with isolated Pi homes. All paths below are local. Planning Markdown follows this commit.

- `TEST_CONCURRENCY=7 npm run check`, `npm run test:modules` and `npm run test:tui` exited 0. The full gate includes the merge checks, 593 direct coverage records, 4,849 adapter scenarios (71,019 steps) and 378 builtin scenarios (5,606 steps). Both TUI smoke tests passed. Logs in `/var/tmp/pbt/pbt-20-full-ZQuPUa`.
- `node scripts/tui-scenarios.mjs` passed 323 shared scenarios. The reference probe passed 3 tests, the comparison self-test 40 and the audit self-test 6. All exited 0. The focused comparison in `/var/tmp/pbt/pi-tui-compare-o8cAPJ` covers RM4, RM5-warns, AU6, AU8, R31-form, R34-offer and R34-long.
- The four `node scripts/tui-compare.mjs --case` runs in `/var/tmp/pbt/pbt-20-matrix-8Fv4rg` exited 0. The union of the four reports equals the sorted inventory with no duplicates. All 8,266 primary journeys and 16 restored journeys matched all 100,086 planned transitions. The 517 visual cases retain the archived reference at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Another 14 admission cases run outside the visual comparison.
- Both injected Cucumber profiles exited 1 as intended. All 529 adapter and 24 builtin assertions failed at the selected step and passed with faults disabled (exit 0). The regenerated ledger matches `scripts/tui-browser-evidence.json` byte for byte. The stored and replay audits both exited 0. See `/var/tmp/pbt/pbt-20-evidence-Urc2pL` and [the case index](../06-marketplace-management/06-CASES.md).
- The final run supersedes an interrupted replay when Homebrew replaced Node revision 2. The update handler test originally required a fixed order for two concurrent reads. It now checks the first detail read separately and requires exactly one installed read and one offer read on the form. The production calls still run concurrently.

## Validation Audit 2026-12-29

The table above covers D-PBT-09 through D-PBT-15. The replay checks the reviewed actions and outcomes. All ten review plans have automated evidence. No missing automated task remains. Human judgment of the prohibitions and T-06-23 remains in the acceptance checklist.
