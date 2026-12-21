---
phase: "01"
slug: persistent-browser-and-first-install
status: draft
nyquist_compliant: false
wave_0_complete: false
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
| Entry, refusal and exit | PBN-01, PBN-02, PBO-07 | No writes, late handlers or terminal output on refusal or dismissal | `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | Pending |
| Catalog and identity | PBC-01, PBC-06 | No escape sequences, spoofed actions or conflated scoped rows | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | Pending |
| Install and refresh | PBO-01, PBL-02 | No duplicate dispatch, wrong scope, lost overrides or writes on cancel | `npm run test:cucumber:profile -- --profile builtin features/plugin/browse.feature` | Pending |
| Visual comparison | PBV-01 | Detect changes in real Pi against the pinned reference, retain failures | `npm run test:tui` and independent replay from the plan | Pending |
| Behavioral coverage | PBV-02 | Assert real effects for each case, including negative outcomes | `npm run check` | Pending |

## Per-Task Verification Map

The linked plans list every command and the observable result that makes it fail. The first command in each task gives focused feedback.

| Task | Wave | Behavior | First check | Status |
| --- | --- | --- | --- | --- |
| [01-01-01](01-01-PLAN.md) | 1 | Install one local skill without dismissing Pi’s browser | `npm run test:tui` | Passed |
| [01-01-02](01-01-PLAN.md) | 1 | Prove repeated input, mode refusals and editor recovery through Pi | `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | Passed |
| [01-02-01](01-02-PLAN.md) | 1 | Launch the pinned fixture and the production extension in isolated Pi terminals | `node scripts/tui-reference.mjs --probe` | Passed |
| [01-02-02](01-02-PLAN.md) | 1 | Detect a one-cell change and retain both frames | `node scripts/tui-compare.mjs --self-test` | Passed |
| [01-03-01](01-03-PLAN.md) | 2 | Open scoped Browse and Installed lists and install from the live detail page | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts test/edge/handlers/plugin/browse.test.ts test/edge/register.test.ts` | Passed |
| [01-03-02](01-03-PLAN.md) | 2 | Move all picker scenarios and the production replay to browser keys | `npm run check:features` | Passed |
| [01-03-03](01-03-PLAN.md) | 2 | Keep hostile labels inert and prevent activation of hidden or stale actions | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | Passed |
| [01-04-01](01-04-PLAN.md) | 3 | Inspect the selected offer and admit only valid scope and layer choices | `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/plugin-browser.test.ts` | Passed |
| [01-04-02](01-04-PLAN.md) | 3 | Compare real installations, companion files and activation with typed commands | `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature --name 'The browser installs&#124;A second install&#124;A pending declaration&#124;An installed server'` | Passed |
| [01-04-03](01-04-PLAN.md) | 3 | Report partial outcomes and safely dismiss a busy browser | `npm run test:coverage:direct -- test/edge/handlers/plugin/browse.test.ts test/edge/browser/plugin-browser.test.ts` | Passed |
| [01-05-01](01-05-PLAN.md) | 4 | Replay every implemented transition against the immutable reference | `node scripts/tui-compare.mjs --self-test` | Pending |
| [01-05-02](01-05-PLAN.md) | 4 | Prove the production branch inventory can detect wrong effects and publish the supported routes | `npm run check:features` | Pending |

## Wave 0 Requirements

Existing unit, PTY and scenario runners are available. Extend the PTY driver to compare the pinned prototype and retain inputs and both frames for failures. The comparison must fail on an intentional mismatch.

## Manual-Only Verifications

None planned. Record any behavior that cannot be automated as a verification gap.

## Validation Sign-Off

- [ ] All tasks have executable checks and direct coverage.
- [ ] The scenario inventory matches both Cucumber profiles.
- [ ] The independent comparison covers all required sizes and themes.
- [ ] The merged tree passed the full check.

## Combined verification

- Wave 1 at `2a5cf59ef`, Node v26.15.1 on macOS. `npm run check` with the canonical temporary directory exited 0. Cucumber passed 2,661 adapter and 249 built-in scenarios. The seven Linux-only hook cases skipped on macOS. The direct coverage report contains 408 records. Both old-picker opening frames still differ from the prototype as documented in 01-02-SUMMARY.md. Recheck after the replacement in 01-03.
- Wave 2 at 6470251fe, Node v26.15.1 on macOS. The combined npm run check exited 0. Cucumber passed 2,682 adapter and 249 built-in scenarios with seven Linux-only skips. All 408 direct coverage records passed. See 01-03-SUMMARY.md for the 35 paired transitions.
- Wave 3 at d59bed053, Node v26.15.1 on macOS. The combined npm run check exited 0. Cucumber passed 2,714 adapter and 251 built-in scenarios with seven Linux-only skips. Direct coverage passed for all 408 records. The five initial journeys matched 620 frames across 80 runs, with 448 frames using the approved temporary differences.
