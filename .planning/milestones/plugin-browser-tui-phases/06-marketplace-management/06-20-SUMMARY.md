---
phase: 06-marketplace-management
plan: "20"
subsystem: ui
tags: [browser, terminal, replay, marketplace]
requires:
  - phase: 06-marketplace-management
    provides: "Scoped actions, reviewed consent rules and retention details through plan 19"
provides:
  - "Reproducible reference routes and fault evidence for the seven reviewed decisions"
  - "Matching English and Spanish instructions for browser controls and recovery"
affects: [plugin-browser, plugin-options, pending]
tech-stack:
  added: []
  patterns: ["Compare shared controls on the pin, then verify real effects in Pi."]
key-files:
  created: []
  modified:
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-evidence.json
    - docs/interactive-tui-harness.md
    - docs/plugin-enablement.md
    - README.md
    - README.es.md
    - CHANGELOG.md
key-decisions:
  - "D-PBT-09 through D-PBT-15 govern the seven reviewed groups."
  - "D-PBT-16 through D-PBT-18 govern Configure and automatic prompts."
requirements-completed: [PBN-07, PBM-01, PBM-02, PBM-03, PBM-04, PBM-05, PBM-06, PBV-01, PBV-02, PBV-03]
completed: 2026-12-29
---

# Phase 06 Plan 20 — Browser comparisons and guides

The browser now has a replay and a production assertion for each reviewed change. The [case index](06-CASES.md) links case IDs to their scenarios and fault steps.

## Accomplishments

1. `133761ba2` and `8bc5b9098` extended comparisons, shared steps and fault checks. RM5-warns originally disagreed at step 6, row 9, column 10 on whether removal keeps a plugin. D-PBT-13 defines the scoped outcome. BS4, AD12-message, Q1-box and MJ1 still run. Model selection is automatic under D-CPL-08 and D-CPL4-01.
2. `9b2af1419`, `c50378f13`, `c07e8849c` and `9bd65c6c5` record the proof runs and later regressions. R34-long keeps Reinstall visible while the user pages through fourteen omissions. AU8 checks the remaining User scope after an external Project edit. OC1 and OC11 exercise required fields after cancellation and on a disabled plugin. B11-option distinguishes missing configuration from omitted content.
3. `0351db815` updated both guides, the changelog and the replay instructions. `9971cd5a5` clarified Apply after dependency promotion. `9bd65c6c5` documented the inventory labels in both languages.

## Deviations from Plan

The maintainer added Configure, installation forms and the new reasons from PR #407 during this phase. See [the options phase](../06.1-plugin-options-in-the-terminal/06.1-04-SUMMARY.md) and [the final review fixes](06-REVIEW-FIX-6.md). A completion scenario now checks Enter with and without values. The test for an unavailable update offer now allows concurrent reads to finish in either order.

## Combined verification on 2026-12-29

All final checks used `bfd38c46e` on Node v26.15.1 (Homebrew revision 3), with isolated Pi homes. All paths below are local. Planning Markdown follows this commit.

- `TEST_CONCURRENCY=7 npm run check`, `npm run test:modules` and `npm run test:tui` exited 0. The full gate includes the merge checks, 593 direct coverage records, 4,849 adapter scenarios (71,019 steps) and 378 builtin scenarios (5,606 steps). Both TUI smoke tests passed. Logs in `/var/tmp/pbt/pbt-20-full-ZQuPUa`.
- `node scripts/tui-scenarios.mjs` passed 323 shared scenarios. The reference probe passed 3 tests, the comparison self-test 40 and the audit self-test 6. All exited 0. The focused comparison in `/var/tmp/pbt/pi-tui-compare-o8cAPJ` covers RM4, RM5-warns, AU6, AU8, R31-form, R34-offer and R34-long.
- The four `node scripts/tui-compare.mjs --case` runs in `/var/tmp/pbt/pbt-20-matrix-8Fv4rg` exited 0. The union of the four reports equals the sorted inventory with no duplicates. All 8,266 primary journeys and 16 restored journeys matched all 100,086 planned transitions. The 517 visual cases retain the archived reference at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Another 14 admission cases run outside the visual comparison.
- Both injected Cucumber profiles exited 1 as intended. All 529 adapter and 24 builtin assertions failed at the selected step and passed with faults disabled (exit 0). The regenerated ledger matches `scripts/tui-browser-evidence.json` byte for byte. The stored and replay audits both exited 0. See `/var/tmp/pbt/pbt-20-evidence-Urc2pL` and [the case index](../06-marketplace-management/06-CASES.md).
- The final run supersedes an interrupted replay when Homebrew replaced Node revision 2. The update handler test originally required a fixed order for two concurrent reads. It now checks the first detail read separately and requires exactly one installed read and one offer read on the form. The production calls still run concurrently.

## Threat Flags

T-06-23 remains open below the high threshold. AU5 checks bytes in the untouched file and parsed declarations in three changed files. T-06-36 is closed by RT1 and RT2. The companion phase records the source and shared-storage checks separately.

## Decisions to revisit

The [acceptance checklist](06-UAT.md) retains the manual judgments. The test results above do not imply human acceptance.

## Self-Check: PASSED

The linked cases, proof ledger, source commits and both guides are present. All planned automated checks passed on the combined code.
