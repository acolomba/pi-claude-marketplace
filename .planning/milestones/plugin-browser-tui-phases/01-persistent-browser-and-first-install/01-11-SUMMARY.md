---
phase: 01-persistent-browser-and-first-install
plan: "11"
subsystem: ui
tags: [pi, browser, inspection, cucumber, terminal, promises]
requires:
  - phase: "01-10"
    provides: Read-only result documents, scoped outcomes and paired replay
provides:
  - A blocked offer shows the fresh inspection and returns to the original detail
  - The delayed inspection scenario observes completion before opening the newer Info page
  - Two full terminal routes with independent assertion failures and passing runs
affects: [plugin-browser, inspection, browser-replay]
actuals:
  tokens: 11596
  tasks: 3
  commits: 6
plan_head_before: a767a5a671bb8d0db1387e7193adb43b3cf999eb
plan_head_after: 910a2edaf9785f0c6130fe7c0f72f51cf122eddc
tech-stack:
  added: []
  patterns:
    - Mark browser-owned inspection lines separately from untrusted prose.
    - Observe only the inspection finalizer's outer promise in the disposable Pi child.
key-files:
  created:
    - features/lib/picker-inspection.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/install-results.feature
    - features/plugin/tui/navigation.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/architecture/plugin-picker.test.ts
    - test/edge/browser/plugin-browser.test.ts
key-decisions:
  - Keep the production epoch checks. Both late success and late failure preserve the newer detail.
  - Use independent filesystem and promise evidence in Pi and keep the archived renderer responsible for reference documents.
patterns-established:
  - Require the two inspection starts and reversed completion order before fresh terminal input.
requirements-completed: [PBO-01, PBO-07, PBV-01, PBV-02]
coverage:
  - id: D1
    description: A fresh blocked inspection replaces Install with read-only Info and preserves both scopes.
    requirement: PBO-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature#An unavailable inspection replaces installation choices with Info"
        status: pass
      - kind: unit
        ref: "npm run test:coverage:direct -- test/edge/browser/plugin-browser.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: Late completion leaves the second selection intact and the editor usable.
    requirement: PBO-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/navigation.feature#Returning before inspection finishes cannot replace a newer selection"
        status: pass
      - kind: unit
        ref: "test/architecture/plugin-picker.test.ts#waitForInspectionCompletion"
        status: pass
    human_judgment: false
  - id: D3
    description: Both terminal journeys match the pin through Info, Back and exit.
    requirement: PBV-01
    verification:
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case K9,R9"
        status: pass
    human_judgment: false
  - id: D4
    description: Each scenario rejects its own incorrect screen observation and passes with fresh homes.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --record-selected .gsd/tdd-evidence/01-11/final-reports R9,K9"
        status: pass
    human_judgment: false
duration: 23 min
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 11: Fresh blocked offers and late inspection results Summary

**A missing source now shows its current status and reason. The browser test opens lib Info only after the delayed app inspection has finished.**

## Performance

- Duration was 23 min, from 2026-12-22T01:11:54Z to 2026-12-22T01:35:48Z.
- Three tasks changed 13 files. The six task commits precede this summary.

## Accomplishments

- CR-10 maps to R9. After the app directory disappears, Info shows `⊘ app@tools [project]`, version 1.0.0, unavailable and source missing. Enter leaves every row intact. Escape restores detail, list and editor in order. Both scopes retain their files.
- CR-12 maps to K9. The first inspection starts on app. The second starts and settles on lib. Only then does the driver release app, observe its settlement, focus Info and open a fresh frame. The editor accepts the next list command.
- The paired replay checks all seven R9 and ten K9 transitions at the default size. It also checks ignored Enter and the Back destinations.
- Independent faults remove the fresh status and lib identity at R9 step 10 and K9 step 12. The evidence update changes only the two adapter rows.

## Task Commits

1. **Task 1 RED: Require the fresh refusal after source loss** - `04d1f2ae7` (test)
2. **Task 1 GREEN: Show the inspected offer when installation is blocked** - `45ae709b8` (fix)
3. **Task 2 RED: Open Info after a delayed lookup** - `9c33f8ff7` (test)
4. **Task 2 GREEN: Wait for the superseded inspection** - `45db3a6b3` (test)
5. **Task 3 RED: Require both complete replay routes** - `74e27ce4f` (test)
6. **Task 3 GREEN: Verify fresh Info and reject late results** - `910a2edaf` (test)

Each commit passed normal hooks, including the staged build checks. No separate refactor was needed.

## Files Created or Modified

The browser and its owner tests cover status, scope, changed and absent versions, ordered reasons, quoted notes, failed and remote reads, and out-of-order success and rejection. The two features, picker steps, observer, driver and architecture tests cover real input, setup failures and cleanup. The scripts define the fixtures, replay the Gherkin, compare terminals and bind each assertion to its evidence.

## Decisions Made

- Preserve the resolved identity and read the blocked fields from the current scoped Info result. Keep catalog prose quoted even when it begins with a refusal mark.
- Keep the existing production epoch check. K9 alone loads the observer via NODE_OPTIONS. A changed method name or Node stack format that breaks finalizer identification fails setup. The marker holds ordinals and event kinds only. Scenario cleanup removes it after the terminal exits.
- The archived browser can display a supplied blocked record and a normal app-to-lib journey. Only the Pi runs establish file loss and asynchronous ordering. The prototype commit was unchanged. Additional notes are in `tmp/plugin-browser-tui-decisions.md`.

## Verification

Evidence paths below are relative to the ignored worktree directory `.gsd/tdd-evidence/01-11/`. Keep the reports before removing this worktree. Command files record the invoked command, time, Node version, revision and exit code. All three failing targets returned `RED_EVIDENCE_OK`.

| Evidence | Observed behavior |
| --- | --- |
| `r9-red.json` and `offer-owner-red.log` | The real available prefix passed. After removal, the intended status assertion saw the cached available glyph and no reason. The owner reproduced cached version 1 in place of 2 or unknown. |
| `k9-legacy.log`, `overwrite.diff`, `k9-route.json` | The original 16 steps passed with a deliberately accepted late result. The extended scenario failed at the lib assertion on app. The scheduling risk required a completion signal. |
| `k9-stale-final.ndjson` and `k9-restored.ndjson` | Both traces contain start 1, start 2, settle 2, settle 1, then End and Enter. The mutant reached a complete app Info document and failed the lib assertion with exit 1. Restoring only the guard produced lib Info and exit 0. Both runs passed cleanup. |
| `k9-missing.log` | Disabling observation failed the held-read setup check. No previous screen could supply the missing start. |
| `route-red.json` | The replay test found only Browse and Enter for R9. The other eight tests passed. The passing version also rejects swapped actions in each route. |

All final checks below ran on Node v26.15.1 at `910a2edaf` and exited 0.

- `final0`–`final5` cover both pinned examples, their individual real Pi adapter runs (23 and 24 steps), browser direct coverage (100% lines, functions and branches) and `npm run check:features`. The earlier R9 tracer rerun also passed all three commands.
- `final6` passed all 22 driver tests. They reject a missing, unrelated, early or ambiguous event, an already painted ready frame, a writer close and an incomplete document.
- `final7` matched 17 of 17 transitions against `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Raw frames, events and matrix are in `$TMPDIR/pi-tui-compare-KDhFS3`. An additional ten runs during Task 3 matched 97 of 97 at 60×20, 61×21, 79×24, 80×24 and 100×32 in `$TMPDIR/pi-tui-compare-J0C2ut` (`matrix-edge.cmd`). No new presentation exception was required.
- `final8` passed six adapter scenarios and 142 steps, including both declaration races, repeated confirmation and closing during installation.
- `final9`–`final12` passed the ledger audit (104 adapter and two builtin entries), five audit controls, all 67 pinned examples and nine comparator tests.
- `final-reports/red-adapter.ndjson` returned the required exit 1 at both designated assertions, with all eight hooks passing. `final-reports/green-adapter.ndjson` passed all 49 steps. Both cases are adapter-only in the registry. Selected recording reproduced the full ledger byte for byte.

## Deviations from Plan

1. **[Rule 2 - Repository commit policy]** All three tasks used descriptive browser scopes per AGENTS.md. The numeric subject search returns no matches. The task list, Git ancestry and persisted plan ledger identify the six commits. The public regressions preceded the fixes and the paired unit tests shipped with passing changes.
2. **[Rule 3 - Reference fixture]** Task 3 needed `scripts/tui-reference.mjs` to supply the missing-source record to the pinned browser after its available detail. Without it the paired host could only open the available form. Commit `910a2edaf` preserves the pin's own document and Back stack. All seven default R9 transitions matched.

Two adjustments affected commit naming and the disposable reference host. Neither changed typed command defaults, network policy or stored formats.

## Issues Encountered

The worktree lacked the optional peer cache. The three versions matched the declared suite versions and were copied from the existing cache without installation. The sandbox blocked loopback in the first setup attempt. The isolated runs with loopback access reached the intended assertions. Hook findings about complexity, step case, typing and spacing were corrected before commit.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-31 is covered by the fresh read-only document and unchanged scopes. T-01-32 is covered by the measured callback order and stale overwrite control. T-01-33 is covered by the isolated ordinal-only marker. T-01-SC required no package changes.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-12. The gap-closure query returned no ready requirement IDs. The orchestrator owns the shared planning records and the combined-tree `npm run check` gate after merge.

## Self-Check: PASSED

All 13 task files and this summary exist. Git ancestry, the worktree ledger and the GSD phase evaluation confirmed all six task commits. The coverage classifier accepted all four deliverables. All 114 paired transitions matched. No shared planning record changed.
