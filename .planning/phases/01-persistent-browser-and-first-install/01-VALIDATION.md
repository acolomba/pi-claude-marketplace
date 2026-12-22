---
phase: "01"
slug: persistent-browser-and-first-install
status: partial
nyquist_compliant: false
wave_0_complete: true
created: "2026-12-20"
---

# Phase 1 — Validation Strategy

## Test Infrastructure

Use Node's isolated test runner, the real Pi PTY, Cucumber with cucumber.json and the independently pinned spike 029. Run a focused pair with `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts`. Use `npm run test:tui` for terminal journeys. A combined-tree gate runs `npm run check` with a 2,400-second limit.

## Sampling Rate

Run an owner test or a focused scenario as behavior changes. Run the commit hooks for each commit. Run the full gate after each merged wave and before verification. Reuse a passing gate only for identical build inputs under the local verification policy.

## Coverage by risk

| Behavior | Requirement | Risk to detect | Automated command | Status |
| --- | --- | --- | --- | --- |
| Entry, refusal and exit | PBN-01, PBN-02, PBO-07 | No writes, late handlers or terminal output on refusal or dismissal | `npm run test:cucumber:profile -- --profile adapter features/plugin/tui` | Passed |
| Catalog and identity | PBC-01, PBC-06 | No escape sequences, spoofed actions or conflated scoped rows | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | Passed |
| Install and refresh | PBO-01, PBL-02 | No duplicate dispatch, wrong scope, lost overrides or writes on cancel | `npm run test:cucumber:profile -- --profile adapter features/plugin/tui` and repeat for `builtin` | Passed |
| Visual comparison | PBV-01 | Detect changes in real Pi against the pinned reference, retain failures | `npm run test:tui` and `node scripts/tui-compare.mjs --all` | Passed |
| Behavioral coverage | PBV-02 | Assert real effects for each case, including negative outcomes | `npm run check` | Passed |

## Per-Task Verification Map

The linked plans list every command and the observable result that makes it fail. The first command in each task gives focused feedback.

| Task | Wave | Behavior | First check | Status |
| --- | --- | --- | --- | --- |
| [01-01-01](01-01-PLAN.md) | 1 | Install one local skill without dismissing Pi’s browser | `npm run test:tui` | Passed |
| [01-01-02](01-01-PLAN.md) | 1 | Prove repeated input, mode refusals and editor recovery through Pi | `npm run test:cucumber:profile -- --profile adapter features/plugin/tui` | Passed |
| [01-02-01](01-02-PLAN.md) | 1 | Launch the pinned fixture and the production extension in isolated Pi terminals | `node scripts/tui-reference.mjs --probe` | Passed |
| [01-02-02](01-02-PLAN.md) | 1 | Detect a one-cell change and retain both frames | `node scripts/tui-compare.mjs --self-test` | Passed |
| [01-03-01](01-03-PLAN.md) | 2 | Open scoped Browse and Installed lists and install from the live detail page | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts test/edge/handlers/plugin/browse.test.ts test/edge/register.test.ts` | Passed |
| [01-03-02](01-03-PLAN.md) | 2 | Move all picker scenarios and the production replay to browser keys | `npm run check:features` | Passed |
| [01-03-03](01-03-PLAN.md) | 2 | Keep hostile labels inert and prevent activation of hidden or stale actions | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | Passed |
| [01-04-01](01-04-PLAN.md) | 3 | Inspect the selected offer and admit only valid scope and layer choices | `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/plugin-browser.test.ts` | Passed |
| [01-04-02](01-04-PLAN.md) | 3 | Compare real installations, companion files and activation with typed commands | `npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name 'The browser installs&#124;A second install&#124;A pending declaration&#124;An installed server'` | Passed |
| [01-04-03](01-04-PLAN.md) | 3 | Report partial outcomes and safely dismiss a busy browser | `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/plugin-browser.test.ts` | Passed |
| [01-05-01](01-05-PLAN.md) | 4 | Replay every implemented transition against the immutable reference | `node scripts/tui-compare.mjs --self-test` | Passed |
| [01-05-02](01-05-PLAN.md) | 4 | Prove the production branch inventory can detect wrong effects and publish the supported routes | `npm run check:features` | Passed |

## Wave 0 Requirements

Existing unit, PTY and scenario runners are available. Extend the PTY driver to compare the pinned prototype and retain inputs and both frames for failures. The comparison must fail on an intentional mismatch.

## Manual-Only Verifications

None planned. Record any behavior that cannot be automated as a verification gap.

## Validation Sign-Off

- [ ] All tasks have executable checks and direct coverage.
- [x] The scenario inventory matches both Cucumber profiles.
- [ ] The independent comparison covers all required sizes and themes.
- [x] The merged tree passed the full check.

## Combined verification

- Wave 1 at `2a5cf59ef`, Node v26.15.1 on macOS. `npm run check` with the canonical temporary directory exited 0. Cucumber passed 2,661 adapter and 249 built-in scenarios. The seven Linux-only hook cases skipped on macOS. The direct coverage report contains 408 records. Both old-picker opening frames still differ from the prototype as documented in 01-02-SUMMARY.md. Recheck after the replacement in 01-03.
- Wave 2 at 6470251fe, Node v26.15.1 on macOS. The combined npm run check exited 0. Cucumber passed 2,682 adapter and 249 built-in scenarios with seven Linux-only skips. All 408 direct coverage records passed. See 01-03-SUMMARY.md for the 35 paired transitions.
- Wave 3 at d59bed053, Node v26.15.1 on macOS. The combined npm run check exited 0. Cucumber passed 2,714 adapter and 251 built-in scenarios with seven Linux-only skips. Direct coverage passed for all 408 records. The five initial journeys matched 620 frames across 80 runs, with 448 frames using the approved temporary differences.
- Wave 4 at 0cb99ab10, Node v26.15.1 on macOS. The combined npm run check exited 0. Cucumber passed 2,716 adapter and 251 builtin scenarios. Seven Linux-only scenarios skipped. All 408 direct coverage records passed. The paired replay passed 1,067 runs with 9,030 transitions. The negative and positive Cucumber audits each accounted for all 81 profile results.

## Evidence by requirement

The examples live in `features/plugin/tui/`. Use that directory for earlier plan commands that name the former `features/plugin/browse.feature`. The [case ledger](01-CASES.md) records the individual examples, profile runs and failing controls.

| Requirements | Automated evidence |
| --- | --- |
| PBN-01, PBN-02 | `entry.feature` and `browse.feature` check both entry forms, empty listings and command refusal. |
| PBC-01, PBC-06 | `browse.feature`, `catalog-text.feature` and `installed.feature` check scope, identity, terminal controls and raw targets. |
| PBO-01, PBO-07 | `install-results.feature`, `terminal.feature`, `navigation.feature` and `uninstall.feature` check refresh, errors, duplicate input, dismissal, recovery and actual removal. |
| PBL-02 | `install.feature`, `install-configuration.feature` and `install-scope.feature` compare scoped writes, activation and retained declarations with typed installs. |
| PBV-01 | `node scripts/tui-scenarios.mjs` exercises 40 shared Gherkin examples on the pin. The separate paired sweep covers 67 visual cases. Of 9,030 pairs, 1,896 matched directly and 7,134 had recorded temporary differences. The case ledger names the controls and their expiry phases. |
| PBV-02 | `node scripts/tui-browser-cases.mjs --audit-cases` checks 79 adapter examples including 12 command-only cases, plus the two builtin reruns. Each injected fault failed the intended assertion. The clean profiles passed. |

## Validation Audit 2026-12-21

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |

## Coverage gaps from independent review

The passing results above describe the original cases. The [review](01-REVIEW.md) identified untested inputs and outcomes in CR-01 through CR-11 and WR-01. CR-12 requires a deterministic signal for completion of the old read. CR-13 needs a full comparison of the changed declaration file, including sibling settings. Count closure only after proving each behavior on the appropriate fixture and rerunning the audit.

## Gap closure checks

- [01-06](01-06-SUMMARY.md) at `4fc52c27b`. All four shared focus scenarios passed first on the pin. Pi failed three before the fix. Left then Enter reproduced a real removal in isolation. The fix passed all four scenarios, confirmed removal and 235 paired transitions. The merged `npm run check` passed. Cucumber adapter ran 2727 (2720 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-07](01-07-SUMMARY.md) at `6d0bb18c0`. Both races reproduced on unchanged Pi and in an isolated copy with the locked check disabled. Restoring the guard passed all three affected scenarios. The comparison passed 124 focused transitions across three sizes. The merged `npm run check` passed. Cucumber adapter ran 2730 (2723 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-08](01-08-SUMMARY.md) at `a71283c3e`. All six new examples passed against the pin with independently specified safe text. Production checks caught private source changes, misleading markers and a missing component row. The size and theme sweep passed 908 transitions in 96 runs. The merged `npm run check` passed. Cucumber adapter ran 2736 (2729 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-09](01-09-SUMMARY.md) at `39ae39f84`. Eight new shared examples passed on the pin and reproduced the defects in Pi before the fix. Both toggle paths and both retained removals now pass, with 1,216 matching transitions and eight failing negative controls. The merged `npm run check` passed. Cucumber adapter ran 2744 (2737 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-10](01-10-SUMMARY.md) at `0191960d3`. Four new examples cover companion and dependent warnings, disabled installation and the final warning at 60×20. All 214 paired transitions passed with the D-PBT-05 exception until phase 3. All four injected faults failed at the assigned assertions. The merged `npm run check` passed. Cucumber adapter ran 2748 (2741 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-11](01-11-SUMMARY.md) at `ebf55615e`. Pi displays the reason from the new inspection. With measured completion order 2 then 1, the extended scenario rejected a stale overwrite that the old scenario accepted. All 114 paired transitions passed. The merged `npm run check` passed. Cucumber adapter ran 2748 (2741 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-12](01-12-SUMMARY.md) at `814796f45`. Three focus faults failed at the intended assertions. The clean replay passed 138 steps. Both comparison runs matched all 822 transitions. Pi exercised a concurrent install while the reference used separate before and after fixtures. The merged `npm run check` passed. Cucumber adapter ran 2751 (2744 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.
