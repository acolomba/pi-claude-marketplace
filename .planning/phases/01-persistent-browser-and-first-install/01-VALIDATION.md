---
phase: "01"
slug: persistent-browser-and-first-install
status: validated
nyquist_compliant: true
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
| [01-06-01](01-06-PLAN.md) | 5 | Reproduce all four choices in the pin and the untouched Pi browser | `node scripts/tui-scenarios.mjs '^(Left keeps Cancel\|Repeated arrows\|Tab alternates\|Shift Tab alternates)'` | [Passed](01-06-SUMMARY.md) |
| [01-06-02](01-06-PLAN.md) | 5 | Correct the directional choices and verify all four existing paths | `node scripts/tui-scenarios.mjs '^(Left keeps Cancel\|Repeated arrows\|Tab alternates\|Shift Tab alternates)'` | [Passed](01-06-SUMMARY.md) |
| [01-06-03](01-06-PLAN.md) | 5 | Prove each confirmation case independently and reject partial evidence | `npm run check:features` | [Passed](01-06-SUMMARY.md) |
| [01-07-01](01-07-PLAN.md) | 6 | Exercise a real layered preview and force both stale dispositions | `node scripts/tui-scenarios.mjs '^(Cancelling a layered\|Uninstall stops when)'` | [Passed](01-07-SUMMARY.md) |
| [01-07-02](01-07-PLAN.md) | 6 | Reject changed removal authority inside the transaction before any mutation | `npm run test:coverage:direct -- test/orchestrators/plugin/uninstall.test.ts test/edge/handlers/plugin/uninstall.test.ts` | [Passed](01-07-SUMMARY.md) |
| [01-07-03](01-07-PLAN.md) | 6 | Carry the displayed disposition through real confirmation and verify the race | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts test/edge/handlers/plugin/browse.test.ts` | [Passed](01-07-SUMMARY.md) |
| [01-08-01](01-08-PLAN.md) | 7 | Redact a stored source through the list, detail and complete Source document | `node scripts/tui-scenarios.mjs '^(Marketplace source credentials\|Source Info keeps)'` | [Passed](01-08-SUMMARY.md) |
| [01-08-02](01-08-PLAN.md) | 7 | Separate forged rows and reserve component space before wrapping | `node scripts/tui-scenarios.mjs '^(Catalog descriptions stay\|Long descriptions leave)'` | [Passed](01-08-SUMMARY.md) |
| [01-08-03](01-08-PLAN.md) | 7 | Make a disclosure, forged focus and missing summary fail the audit | `npm run check:features` | [Passed](01-08-SUMMARY.md) |
| [01-09-01](01-09-PLAN.md) | 8 | Prove which config controls an existing installation and what survives a removal | `node scripts/tui-scenarios.mjs '^(Space changes the configuration\|The toggle form starts\|Removing Base keeps\|Removing Local keeps)'` | [Passed](01-09-SUMMARY.md) |
| [01-09-02](01-09-PLAN.md) | 8 | Choose the effective layer and account for a retained installation | `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/plugin-browser.test.ts` | [Passed](01-09-SUMMARY.md) |
| [01-09-03](01-09-PLAN.md) | 8 | Check all eight layered operations against individual negative controls | `node scripts/tui-compare.mjs --case M5-space-true,M5-space-false,M5-space-absent,M5-form-true,M5-form-false,M5-form-absent,M6-base,M6-local` | [Passed](01-09-SUMMARY.md) |
| [01-10-01](01-10-PLAN.md) | 9 | Preserve real target warnings and recognize a committed disabled install | `node scripts/tui-scenarios.mjs '^(A successful install reports\|Removing a required plugin\|A plugin that installs disabled)'` | [Passed](01-10-SUMMARY.md) |
| [01-10-02](01-10-PLAN.md) | 9 | Make the entire settled result readable at the terminal floor | `node scripts/tui-scenarios.mjs '^A long installation result'` | [Passed](01-10-SUMMARY.md) |
| [01-10-03](01-10-PLAN.md) | 9 | Detect lost target facts, accidental enablement and tail truncation | `node scripts/tui-compare.mjs --case R11-agent,R11-dependent,R12-disabled,R13-overflow-60x20-dark-color,R13-overflow-60x20-dark-no-color,R2,R3` | [Passed](01-10-SUMMARY.md) |
| [01-11-01](01-11-PLAN.md) | 10 | Display the fresh blocked offer and prove the refusal in R9 | `node scripts/tui-scenarios.mjs '^An unavailable inspection'` | [Passed](01-11-SUMMARY.md) |
| [01-11-02](01-11-PLAN.md) | 10 | Prove old-after-new completion and interact with the surviving detail | `node scripts/tui-scenarios.mjs '^Returning before inspection'` | [Passed](01-11-SUMMARY.md) |
| [01-11-03](01-11-PLAN.md) | 10 | Check deterministic settlement order, fault locations and paired Info states | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | [Passed](01-11-SUMMARY.md) |
| [01-12-01](01-12-PLAN.md) | 11 | Keep the originating marketplace after a Project install | `node scripts/tui-scenarios.mjs '^Installing from a marketplace'` | [Passed](01-12-SUMMARY.md) |
| [01-12-02](01-12-PLAN.md) | 11 | Restore the nearest valid position after removal and refusal | `node scripts/tui-scenarios.mjs '^(Removing from a marketplace\|A refused marketplace)'` | [Passed](01-12-SUMMARY.md) |
| [01-12-03](01-12-PLAN.md) | 11 | Make every missing ancestor fail the route and evidence checks | `npm run check:features` | [Passed](01-12-SUMMARY.md) |
| [01-13-01](01-13-PLAN.md) | 12 | Prove the entire changed target for both declaration directions | `node scripts/tui-scenarios.mjs '^A declaration-only install'` | [Passed](01-13-SUMMARY.md) |
| [01-13-02](01-13-PLAN.md) | 12 | Demonstrate that preserved plugin keys cannot conceal a mutation | `node scripts/tui-compare.mjs --case R5-local,R5-base` | [Passed](01-13-SUMMARY.md) |
| [01-13-03](01-13-PLAN.md) | 12 | Replay the final matrix and audit every production outcome on the same revision | `node scripts/tui-reference.mjs --probe` | [Passed](01-13-SUMMARY.md) |
| [01-14-01](01-14-PLAN.md) | 13 | Protect each source display and refuse a stale offer | `node scripts/tui-scenarios.mjs '^(Marketplace source credentials\|Source Info keeps\|A hidden source change)'` | [Passed](01-14-SUMMARY.md) |
| [01-14-02](01-14-PLAN.md) | 13 | Reserve the visible action and result columns on every wrap | `node scripts/tui-scenarios.mjs '^Catalog descriptions stay'` | [Passed](01-14-SUMMARY.md) |
| [01-14-03](01-14-PLAN.md) | 13 | Prove that each catalog assertion detects a leak, stale acceptance or forged cell | `node scripts/tui-scenarios.mjs '^(Marketplace source credentials\|Source Info keeps\|A hidden source change\|Catalog descriptions stay)'` | [Passed](01-14-SUMMARY.md) |
| [01-15-01](01-15-PLAN.md) | 14 | Drive a held post-install inspection from the scoped marketplace | `node scripts/tui-scenarios.mjs '^A delayed marketplace refresh shows the installation result'` | [Passed](01-15-SUMMARY.md) |
| [01-15-02](01-15-PLAN.md) | 14 | Keep inline and paged feedback until Pi actually presents it | `node scripts/tui-scenarios.mjs '^(A delayed marketplace refresh\|Down during a marketplace refresh)'` | [Passed](01-15-SUMMARY.md) |
| [01-15-03](01-15-PLAN.md) | 14 | Prove the held read, one installation and the final diagnostic | `node scripts/tui-scenarios.mjs '^(A delayed marketplace refresh\|Down during a marketplace refresh)'` | [Passed](01-15-SUMMARY.md) |
| [01-16-01](01-16-PLAN.md) | 15 | Make an unstyled Project removal visibly selectable | `node scripts/tui-scenarios.mjs '^Without inverse styling'` | [Passed](01-16-SUMMARY.md) |
| [01-16-02](01-16-PLAN.md) | 15 | Read the actual terminal choice while keeping styled checks strict | `node scripts/tui-scenarios.mjs '^Without inverse styling'` | [Passed](01-16-SUMMARY.md) |
| [01-16-03](01-16-PLAN.md) | 15 | Bind each visible choice to its actual file effect | `node scripts/tui-scenarios.mjs '^(Without inverse styling\|Left keeps Cancel\|Repeated arrows\|Tab alternates\|Shift Tab alternates\|Removing one installed\|Removing a plugin leaves)'` | [Passed](01-16-SUMMARY.md) |
| [01-17-01](01-17-PLAN.md) | 16 | Replay a restored refusal by exact archived folder name | `node scripts/tui-scenarios.mjs '^A refused marketplace action keeps the scoped Back path'` | [Passed](01-17-SUMMARY.md) |
| [01-17-02](01-17-PLAN.md) | 16 | Pair the proven scenarios and verify the selected production evidence | `node scripts/tui-compare.mjs --self-test` | [Passed](01-17-SUMMARY.md) |
| [01-17-03](01-17-PLAN.md) | 16 | Freeze the comparison and refresh the complete production proof ledger | `node scripts/tui-reference.mjs --probe` | [Passed](01-17-SUMMARY.md) |

## Wave 0 Requirements

Existing unit, PTY and scenario runners are available. Extend the PTY driver to compare the pinned prototype and retain inputs and both frames for failures. The comparison must fail on an intentional mismatch.

## Manual-Only Verifications

None planned. Record any behavior that cannot be automated as a verification gap.

## Validation Sign-Off

- [x] All tasks have executable checks and direct coverage.
- [x] The scenario inventory matches both Cucumber profiles.
- [x] The independent comparison covers all required sizes and themes.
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
| PBV-01 | The pin passed 88 shared examples. All 1,787 runs covered the expected 17,038 transitions. Of those, 3,096 matched directly and 13,942 used only [recorded adjustments](01-CASES.md#current-comparison-after-gap-closure). |
| PBV-02 | `node scripts/tui-browser-cases.mjs --audit-cases` checks 125 adapter examples including 14 command-only cases, plus two builtin reruns. All 127 injected faults failed at their assigned assertions. Clean runs passed 2,750 scenario steps. |

## Validation Audit 2026-12-21

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |

## Coverage gaps from independent review

The [first review](01-REVIEW-BASELINE.md) identified 14 gaps. The [finding map](01-13-SUMMARY.md#finding-and-threat-map) links every finding to its regression cases. K9 now observes the older read settling last before opening Info. Both R5 cases check the complete target and all other saved files. The checks below include fresh reports from both production profiles.

## Gap closure checks

- [01-06](01-06-SUMMARY.md) at `4fc52c27b`. All four shared focus scenarios passed first on the pin. Pi failed three before the fix. Left then Enter reproduced a real removal in isolation. The fix passed all four scenarios, confirmed removal and 235 paired transitions. The merged `npm run check` passed. Cucumber adapter ran 2727 (2720 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-07](01-07-SUMMARY.md) at `6d0bb18c0`. Both races reproduced on unchanged Pi and in an isolated copy with the locked check disabled. Restoring the guard passed all three affected scenarios. The comparison passed 124 focused transitions across three sizes. The merged `npm run check` passed. Cucumber adapter ran 2730 (2723 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-08](01-08-SUMMARY.md) at `a71283c3e`. All six new examples passed against the pin with independently specified safe text. Production checks caught private source changes, misleading markers and a missing component row. The size and theme sweep passed 908 transitions in 96 runs. The merged `npm run check` passed. Cucumber adapter ran 2736 (2729 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-09](01-09-SUMMARY.md) at `39ae39f84`. Eight new shared examples passed on the pin and reproduced the defects in Pi before the fix. Both toggle paths and both retained removals now pass, with 1,216 matching transitions and eight failing negative controls. The merged `npm run check` passed. Cucumber adapter ran 2744 (2737 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-10](01-10-SUMMARY.md) at `0191960d3`. Four new examples cover companion and dependent warnings, disabled installation and the final warning at 60×20. All 214 paired transitions passed with the D-PBT-05 exception until phase 3. All four injected faults failed at the assigned assertions. The merged `npm run check` passed. Cucumber adapter ran 2748 (2741 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-11](01-11-SUMMARY.md) at `ebf55615e`. Pi displays the reason from the new inspection. With measured completion order 2 then 1, the extended scenario rejected a stale overwrite that the old scenario accepted. All 114 paired transitions passed. The merged `npm run check` passed. Cucumber adapter ran 2748 (2741 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-12](01-12-SUMMARY.md) at `814796f45`. Three focus faults failed at the intended assertions. The clean replay passed 138 steps. Both comparison runs matched all 822 transitions. Pi exercised a concurrent install while the reference used separate before and after fixtures. The merged `npm run check` passed. Cucumber adapter ran 2751 (2744 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

- [01-13](01-13-SUMMARY.md) at `9cfc617d6`. The reference passed 72 shared examples. All 14,174 transitions matched under the approved rules. The two profiles rejected 109 injected faults at the assigned assertions and passed all 2,219 clean steps. The full configuration comparison rejected both retained-key corruptions. The merged `npm run check` passed. Cucumber adapter ran 2751 (2744 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 408 records.

## Validation Audit 2026-12-22

| Metric | Count |
|---|---|
| Gaps found | 14 |
| Resolved | 14 |
| Escalated | 0 |

## Coverage added after the second review

The [second review](01-REVIEW-FOLLOWUP.md) found four additional product cases and one replay defect. The [new case map](01-17-SUMMARY.md#reproduction-and-finding-map) ties each to its tests.

- CR-14 covers both punctuation cases across source views. Changing a private token still invalidates the action.
- CR-15 compares visible columns for leading and wrapped U+034F prefixes and verifies adjacent cells.
- CR-16 checks the order of commit, lock release, Down and read completion. Both the inline and paged results survive until displayed.
- CR-17 checks visible focus with styling disabled on real terminals and verifies both file outcomes. D-PBT-06 allows a single marker cell when the pin loses its cue.
- WR-02 now replays an exact restored folder once. Requesting it alongside its parent still produces one restored run.

## Validation Audit 2026-12-22

| Metric | Count |
|---|---|
| Gaps found | 5 |
| Resolved | 0 |
| Escalated | 5 |

## Second gap closure checks

- [01-14](01-14-SUMMARY.md) at `c9f8d51fb`. Four credential assertions failed on the original Pi. Marker checks measure visible terminal columns. All 14 injected faults failed at their assigned steps. The clean run passed 344 steps and all 81 pin examples passed. The merged `npm run check` passed. Cucumber adapter ran 2760 (2753 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 409 records.

- [01-15](01-15-SUMMARY.md) at `fe40e9de6`. The three held-read cases passed 181 steps, with one write and the last warning intact. Reverting the guard lost both outcomes. The first two gate runs failed in SessionEnd hooks and PTY resize respectively. The unchanged tree passed with TEST_CONCURRENCY=1 and the original timeouts. The merged `npm run check` passed. Cucumber adapter ran 2763 (2756 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 409 records.

- [01-16](01-16-SUMMARY.md) at `c9308ea7c`. The unstyled marker follows the cursor in one existing cell. Cancel preserved both scopes. Explicit removal matched typed Project removal. All 165 control frames matched. Two gate attempts timed out on different examples. All 23 passed in serial groups, then the complete unchanged tree passed after load dropped. The merged `npm run check` passed. Cucumber adapter ran 2765 (2758 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 409 records.

- [01-17](01-17-SUMMARY.md) at `7e7da0419`. Exact restored replay matched 11/11. All 1,755 folders ran once. The 16,586 transitions include 3,040 direct matches and 13,546 with approved adjustments. All 123 fault controls failed at the assigned assertions. The clean reruns passed 2,659 steps. The merged `npm run check` passed. Cucumber adapter ran 2765 (2758 passed, 7 skipped), builtin ran 251 (251 passed). Direct coverage passed for 409 records.

## Validation Audit 2026-12-22

| Metric | Count |
|---|---|
| Gaps found | 5 |
| Resolved | 5 |
| Escalated | 0 |

## Verification after the review fixes

On 2026-12-22, Node v26.15.1 ran the four [review corrections](01-REVIEW-FIX.md#combined-verification-on-2026-12-22) together. The pin probe, 14 comparison tests, six audit tests and both themed journeys passed. An independent count of the archived matrix checked 34,360 frames and 3,542 separate homes. The two profiles passed all 126 clean examples after each injected fault failed at the expected assertion.

The full `npm run check` passed at `a01fe7156` with TEST_CONCURRENCY=1. Cucumber passed 2,761 adapter scenarios with seven skips on macOS and all 251 builtin scenarios. Direct coverage passed for all 409 records.

## Validation Audit 2026-12-22

| Metric | Count |
|---|---|
| Gaps found | 4 |
| Resolved | 4 |
| Escalated | 0 |

## Alphabetical order and scope isolation

The maintainer specified alphabetical order throughout the browser (D-PBT-07). The prototype's summary reflects insertion order. CR-20 therefore identified a missing regression test and an incorrect expectation for a fresh browser. CR-19's earlier fix introduced the wrong order on refresh. The [case record](01-CASES.md#alphabetical-order-after-the-main-merge) distinguishes the approved reference difference from the Pi defects.

After merging main at `1f97216f1`, five current Pi scenarios failed on order or focus before the correction. The fresh browser already passed. With the correction all seven selected scenarios passed. Deliberately reverting the order of the displayed names failed K10-fresh at step 15 and K10-reopen at step 36. Both tests exercise real Project installations. The fresh browser leaves saved files in both scopes unchanged.

Node v26.15.1 ran the complete checks at `3e580eccc`. Three probe tests, 15 comparison tests, six audit tests and both themed journeys passed. The matrix covered 3,574 separate homes. Its independent audit inspected 68,149,878 terminal cells. All four production reports matched the committed ledger. On 2026-12-23 the full `npm run check` passed with 2,889 adapter scenarios, seven platform skips, 251 builtin scenarios and 416 direct coverage records. An earlier invocation inherited umask 077 from the report collector, which gave the rollback fixture the mode it intended to change to. The direct rollback pair and full check passed with the normal umask 022 on unchanged inputs.
