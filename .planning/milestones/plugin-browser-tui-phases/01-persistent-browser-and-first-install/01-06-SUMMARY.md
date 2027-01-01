---
phase: 01-persistent-browser-and-first-install
plan: "06"
subsystem: ui
tags: [pi, plugin-browser, uninstall, cucumber, pty]
requires:
  - phase: "01-05"
    provides: Scoped removal preview, paired terminal replay and per-example fault checks
provides:
  - Directional selection and keyboard cancellation in the uninstall prompt
  - Per-key focus and file checks for four cancellation paths
  - A way to refresh named case proofs while validating the entire ledger
affects: [plugin-browser, removal, verification]
actuals:
  tokens: 12728
  tasks: 3
  commits: 3
plan_head_before: 1d684490290a213fce767573638285ceda95309c
plan_head_after: 7710715ef2487501b2d6d8b1c86243f80cc42762
tech-stack:
  added: []
  patterns:
    - Read inverse video from terminal cells after each choice.
    - Check both the unchanged frame and the following action after a repeated arrow.
key-files:
  created: []
  modified:
    - features/plugin/tui/uninstall.feature
    - scripts/tui-scenarios.mjs
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/picker.steps.ts
    - test/architecture/plugin-picker.test.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - test/edge/browser/plugin-browser.test.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-case-audit.mjs
    - scripts/tui-browser-evidence.json
key-decisions:
  - Left always selects Cancel and Right always selects Uninstall on the removal page. Both Tab directions alternate.
  - Keep marketplace, plugin and scope as the installation identity. Base and Local remain layers of that installation.
  - Require fresh reports for all selected profiles and check every retained fingerprint before printing a candidate.
patterns-established:
  - Bind an unchanged selection to an actual input event and a subsequent visible change.
  - Refresh proofs by case ID and profile in inventory order.
requirements-completed: [PBO-01, PBV-01, PBV-02]
coverage:
  - id: D1
    description: Cancel preserves both installations, staged files and Project notes. Confirming Uninstall removes only the chosen installation.
    requirement: PBO-01
    verification:
      - kind: unit
        ref: npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts
        status: pass
      - kind: integration
        ref: "npm run test:cucumber:profile -- --profile adapter features/plugin/tui --name '^(Left keeps Cancel|Repeated arrows|Tab alternates|Shift Tab alternates|Removing one installed)'"
        status: pass
    human_judgment: false
  - id: D2
    description: Repeated arrows retain the selected cells. Both Tab directions change focus once per input.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --case M3-left-60x20-dark-color,M3-arrows,M3-tab,M3-reverse,M3-confirm,M3-orphan
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --case M3-left-60x20-light-color,M3-left-60x20-dark-no-color,M3-arrows-60x20-light-color,M3-arrows-60x20-dark-no-color,M3-tab-60x20-light-color,M3-tab-60x20-dark-no-color,M3-reverse-60x20-light-color,M3-reverse-60x20-dark-no-color
        status: pass
      - kind: automated_ui
        ref: node scripts/tui-compare.mjs --self-test
        status: pass
    human_judgment: false
  - id: D3
    description: Each cancellation detects a write to disk. A partial report cannot stand in for a complete run.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: node scripts/tui-browser-cases.mjs --record-selected .gsd/tdd-evidence/01-06/proofs M3-left,M3-arrows,M3-tab,M3-reverse
        status: pass
      - kind: unit
        ref: node scripts/tui-browser-cases.mjs --test-audit
        status: pass
      - kind: integration
        ref: node scripts/tui-browser-cases.mjs --audit-cases
        status: pass
    human_judgment: false
duration: 25 min
completed: 2026-12-21
status: complete
---

# Phase 01 Plan 06: Uninstall confirmation Summary

**Left followed by Enter now cancels removal, even when Cancel already has focus. A second Right keeps Uninstall selected.**

## Performance

- Duration of 25 minutes, from 2026-12-21T21:00:05Z to 2026-12-21T21:25:35Z.
- Completed three tasks in three commits across 11 files.
- Measured 50,909 diff characters through the last task commit.

## Accomplishments

- Verified that cancellation preserves User/Base and Project/Base installations of `app@tools`, their staged skills and Project `notes.txt` containing `Keep me`. The positive control removed the Project copy and retained the User copy.
- Matched 235 of 235 transitions in 14 paired runs. Checked the input, complete unchanged cells, inverse selection and subsequent visible change for every fixed arrow on both sides.
- Recorded four new adapter proofs. The combined audit verified 83 adapter proofs with 1,455 passing steps and two builtin proofs with 31 passing steps. All 81 prior entries stayed byte-identical.

## Task Commits

1. **Reproduce the choices in both runners** - `48b0e3d75` (test)
2. **Correct directional selection and reverse Tab** - `cba9f5290` (fix)
3. **Verify the replay and focused evidence** - `7710715ef` (test)

## Files Created/Modified

- `plugin-browser.ts` and its owner test limit the key change to the removal page and check the dispatch count.
- `uninstall.feature`, the picker driver, steps, architecture test and `tui-scenarios.mjs` use the same keys and read the selected button from the screen.
- `tui-browser-cases.mjs` and `tui-compare.mjs` check exact event order, bytes and transition counts. `tui-case-audit.mjs` checks reports and prints the candidate for `tui-browser-evidence.json`.

## Findings and evidence

The reference was spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. All four examples passed there before the product edit. The full shared selection passed 44 examples. The original Pi browser failed three of the four focused examples.

| Finding | Case | Before the fix or injected control | After the fix |
| --- | --- | --- | --- |
| CR-01, T-01-17, T-01-20 | M3-left | Left highlighted Uninstall. A separate Left Enter run removed the Project declaration, installation record and staged skill. | Left kept Cancel selected. Enter returned to the form. |
| CR-01, PBV-01 | M3-arrows | The second Right returned to Cancel. | Right Right Left Left selected Uninstall, Uninstall, Cancel, Cancel. |
| PBV-01 | M3-tab | Forward Tab already worked. An extra Left failed the first Uninstall assertion. | Tab twice selected Uninstall then Cancel. |
| PBV-01 | M3-reverse | The first Shift+Tab stayed on Cancel. An extra Left after the fix also failed the intended assertion. | Shift+Tab twice selected Uninstall then Cancel. |
| PBO-01 | M3-confirm, M3-orphan | Restoring arrow toggling broke three owner tests, including confirmation after two Rights. | Two Rights and Enter dispatched once. Prune stayed off and the unused dependency remained. |
| PBV-02, T-01-21 | All four new IDs | Each injected write failed at its own two-scope assertion in `plugin/picker.steps.ts:373` (steps 21, 27, 23 and 23 respectively). | All four clean runs passed through saved-data checks. Both sets of setup and cleanup hooks passed. |

### Reproduction records

Paths below are relative to `.gsd/tdd-evidence/01-06/` in this worktree. The ignored reports are temporary. The checked-in cases and ledger retain the executable assertions and fingerprints. The `.command` files record the invocation, Node v26.15.1, revision and exit status. Corresponding `.patch` files identify uncommitted inputs.

- `pin-tracer.log`, `pi-tracer.log`, `pi-term.ndjson` and `red-*.frame.json` show the initial screens and first differences. `control.ndjson`, `control.log` and `control-Left-*.frame.json` isolate the destructive effect.
- `pin-fixed.log` and `pi-fixed.log` passed all four unchanged examples. `both-wrong.log`, `tab-control.ndjson` and `mutant.log` show the reversible controls. `clean.ndjson` and `clean-*.frame.json` cover the five clean scenarios including confirmation.
- `proofs/red-adapter.ndjson` exited 1 with four intended assertion failures. `proofs/green-adapter.ndjson` exited 0 with 114 passing steps including support. Only adapter applies to these four cases. `candidate.json` matched the checked-in ledger. `reject-partial.log` and `altered-assertions.log` show that incomplete reports, reversed results, a wrong fault and failed cleanup were rejected.
- `matrix-final.log` points to `$TMPDIR/pi-tui-compare-P4sV3w` (81 transitions). `matrix-extra-final.log` points to `$TMPDIR/pi-tui-compare-FdbSU6` (154 transitions at 60×20 in light and monochrome). Each directory holds `matrix.json`, per-run inputs and original frames. See `matrix-final-verified.log` and `comparator-final.log` for repeated keys and six passing comparator tests.

## TDD Gate Compliance

GSD classified all three TAP records as `RED_EVIDENCE_OK`. The driver rejected Tab before sending it. The owner test saw Uninstall on the second frame after Left. The audit test got the old usage error instead of validating the selected IDs. A separate control accepted an outcome before its action. See `driver-red.json`, `owner-red.json` and `audit-red.json` for the reports and semantic assessments.

The driver passed 15 tests. All 53 owner tests passed with 100% direct coverage of 1,236 lines, 491 branches and 129 functions. All five audit tests, `npm run check:features`, Fallow and all three task hooks passed. The test commit preceded the product fix. The repository requires passing unit tests in every commit, so the failing unit runs are recorded locally and their tests shipped with the changes that made them pass.

## Decisions Made

Kept installation identity and disk operations unchanged. The reference alone uses Down, Space, Down on the exact scoped form to disable Prune before the preview. This exception still expires in Phase 5. Subsequent inputs match. No unresolved visual differences remain in the focused runs.

## Deviations from Plan

1. **[Rule 3 - Blocker] Reference phase and terminal setup.** Task 1 found that the phase guard rejected the recorded value `01`, and isolated Pi omitted inverse video without terminal capabilities. In `48b0e3d75`, `tui-scenarios.mjs` accepts only `1` or `01` for this phase and `picker.steps.ts` supplies `TERM=xterm-256color` for new test terminals. Both runners then reached the intended assertions.
2. **[Rule 2 - Project requirements] Commit grouping and subjects.** All three tasks followed the committing skill. The project prohibits plan numbers in commit messages and requires passing hooks. GSD's subject lookup returned no matches. The worktree ledger, commit count and direct ancestry checks identify `48b0e3d75`, `cba9f5290` and `7710715ef`.

Two adjustments affected test setup and commit tracking. Neither broadened the product change.

## Issues Encountered

The old browser ignored Shift+Tab as well as toggling both arrows. Lint and complexity checks prompted small test and route refactors. All affected checks passed on rerun.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None. The runs used existing dependencies and disposable local homes.

## Next Phase Readiness

Ready for 01-07. The orchestrator owns shared phase records, the combined-tree `npm run check` and the fresh full replay of both profiles.

## Self-Check: PASSED

All 11 planned files exist. The three task commits are ancestors of the worktree HEAD and match the recorded range. No shared planning file changed.
