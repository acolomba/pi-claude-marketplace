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

## Per-Task Verification Map

| Behavior | Requirement | Risk to detect | Automated command | Status |
| --- | --- | --- | --- | --- |
| Entry, refusal and exit | PBN-01, PBN-02, PBO-07 | No writes, late handlers or terminal output on refusal or dismissal | `npm run test:cucumber:profile -- --profile adapter features/plugin/browse.feature` | Pending |
| Catalog and identity | PBC-01, PBC-06 | No escape sequences, spoofed actions or conflated scoped rows | `npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts` | Pending |
| Install and refresh | PBO-01, PBL-02 | No duplicate dispatch, wrong scope, lost overrides or writes on cancel | `npm run test:cucumber:profile -- --profile builtin features/plugin/browse.feature` | Pending |
| Visual comparison | PBV-01 | Detect changes in real Pi against the pinned reference, retain failures | `npm run test:tui` and independent replay from the plan | Pending |
| Behavioral coverage | PBV-02 | Assert real effects for each case, including negative outcomes | `npm run check` | Pending |

## Wave 0 Requirements

Existing unit, PTY and scenario runners are available. Extend the PTY driver to compare the pinned prototype and retain inputs and both frames for failures. The comparison must fail on an intentional mismatch.

## Manual-Only Verifications

None planned. Record any behavior that cannot be automated as a verification gap.

## Validation Sign-Off

- [ ] All tasks have executable checks and direct coverage.
- [ ] The scenario inventory matches both Cucumber profiles.
- [ ] The independent comparison covers all required sizes and themes.
- [ ] The merged tree passed the full check.
