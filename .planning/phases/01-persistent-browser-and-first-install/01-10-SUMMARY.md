---
phase: 01-persistent-browser-and-first-install
plan: "10"
subsystem: ui
tags: [pi, browser, install, uninstall, cucumber, terminal]
requires:
  - phase: "01-09"
    provides: Scoped installation records, retained removal notices and paired terminal replay
provides:
  - Ordered target warnings and truthful disabled installation results
  - A read-only document for long outcomes with the refreshed selection underneath
  - Four paired journeys and four independent real command proofs
affects: [plugin-browser, messages, confirmation, browser-replay]
actuals:
  tokens: 17430
  tasks: 3
  commits: 6
plan_head_before: a8d3e7ea42ccc48aed038962e952f6ae14eb0b52
plan_head_after: e79aab1abc668da8aafc12ab383de819173e73dc
tech-stack:
  added: []
  patterns:
    - Keep the selected row in capture order and derive its notes from the resolved result.
    - Open a document above the reconciled position when the notice exceeds two rows.
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/browser-install.ts
    - features/plugin/tui/install-results.feature
    - features/plugin/tui/uninstall.feature
    - features/step_definitions/plugin/picker.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - A fresh disabled commit requires an install that changed the matching row to disabled with the reason "installs disabled".
  - D-PBT-05 permits the automatic document until Phase 3 restores Messages.
patterns-established:
  - Preserve both the two-row pin frame and the pinned document used to check the live terminal.
requirements-completed: [PBO-01, PBL-02, PBV-01, PBV-02]
coverage:
  - id: D1
    description: The selected target keeps its companion requirement or dependent name in the ordered result.
    requirement: PBO-01
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#keeps companion requirements and diagnostics in capture order"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature#A successful install reports its missing agent companion"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature#Removing a required plugin names its dependents"
        status: pass
    human_judgment: false
  - id: D2
    description: A disabled install focuses Info and stays disabled after Enter and reload.
    requirement: PBL-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature#A plugin that installs disabled stays disabled on another Enter"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#keeps the reload request and member order when the target installs disabled"
        status: pass
    human_judgment: false
  - id: D3
    description: The final diagnostic is readable at 60 by 20 and Escape restores the refreshed selection.
    requirement: PBV-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature#A long installation result keeps its last warning reachable"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#pages the entire result and returns to Info on the refreshed disabled plugin"
        status: pass
      - kind: automated_ui
        ref: "node scripts/tui-compare.mjs --case R11-agent,R11-dependent,R12-disabled,R13-overflow-60x20-dark-color,R13-overflow-60x20-dark-no-color,R2,R3"
        status: pass
    human_judgment: false
  - id: D4
    description: Independent faults expose missing results, false activation and lost focus in the live terminal.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: "node scripts/tui-browser-cases.mjs --audit-cases"
        status: pass
      - kind: e2e
        ref: ".gsd/tdd-evidence/01-10/proofs-final/green-adapter.ndjson"
        status: pass
    human_judgment: false
duration: 31 min
completed: 2026-12-22
status: complete
---

# Phase 01 Plan 10: Installation warnings and readable results Summary

**The browser keeps target warnings, distinguishes a disabled install from a refusal and opens long results above the refreshed plugin.**

## Performance

- Duration of 31 min
- Started at 2026-12-22T00:22:24Z
- Completed at 2026-12-22T00:53:30Z
- 3 tasks, 13 modified files and 6 task commits

## Accomplishments

| Finding | Journey | Verified behavior |
| --- | --- | --- |
| CR-06 | R11-agent | Pi stages the helper, reports the missing pi-subagents companion and remedy, and retains the reload request. |
| CR-06 | R11-dependent | Removing app leaves lib installed and names lib@tools as the dependent. |
| CR-08 | R12-disabled | Project/Base records enabled false. The result offers Enable, focuses Info and requests no new reload. The next Enter opens Info with one confirmation lock. Reload leaves the skill inactive. |
| CR-07 | R13-overflow | At 60×20 the result contains all eleven skips and the last helper diagnostic once in order. Escape restores Info on app. |

## Task Commits

1. **Task 1 RED: Expose lost warnings and disabled install focus** - `9164efc33` (test)
2. **Task 1 GREEN: Preserve target facts and disabled outcomes** - `d7e51abd6` (fix)
3. **Task 2 RED: Require the last warning at minimum size** - `6de887766` (test)
4. **Task 2 GREEN: Page the complete outcome** - `1405f12a2` (fix)
5. **Task 3 RED: Require the new replay routes** - `2a6d3e1fa` (test)
6. **Task 3 GREEN: Verify paired terminals and production faults** - `e79aab1ab` (test)

All six commits ran normal hooks.

## Files Created or Modified

The browse handler and its direct tests cover matched rows, scope, member order, reload and redaction. The browser and its tests cover inline feedback, document paging, resize, refusal, refresh failure and dismissal. The two features, picker steps and typed install helper check files and registry state across disposable homes. The scenario loader, reference host, cases and comparator drive the terminal checks. Only four adapter rows were added to the evidence ledger. The proof injector is unchanged.

## Decisions Made

- The selected row supplies reasons and the enable hint. Only the first public dependent cause is shown, after redaction. A disabled commit preserves the actual reload flag and any earlier request.
- D-PBT-05 keeps two rows inline and opens longer results read-only until Phase 3. The pin receives explicit simulated command results, including the leading “See Messages.” prompt. Pi supplies the real command effects. A reference-only input opens the pin's document after recording the short prompt. The comparison checks the decision, expiry, target, keys, complete document, restored focus and subsequent Info cells.
- At 60×20 Enter opens app, Enter opens Project/Base and Enter confirms. The pin keeps the prompt on rows 16 and 17. Pi opens Result at row 4. End changes the range from 1–12 to 6–17 of 17. The last diagnostic starts at row 16, column 5. Escape restores Info at row 14, column 3. Enter opens Info and three Escapes close the browser. The worktree note `tmp/plugin-browser-tui-decisions.md` records the transition and expiry.

## Verification

The retained worktree reports are under `.gsd/tdd-evidence/01-10/`. Each run's `.meta` file gives its command, scope, revision, Node version and exit code. The clean verification used Node v26.15.1 and Pi 1.9.1 at `e79aab1ab`. The reference pin was `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`.

### Failing assertions

GSD accepted all six RED records. The named assertions ran and failed on the intended differences.

- `pin1-red.json` showed only Skills in the helper fixture. `production-red.json` captured the missing companion and dependent, plus the disabled record displayed as a refusal with Enable selected. `owner-red.json` showed the missing reason and reordered diagnostic.
- `overflow-red.json` ended in the lib-02 text at 60×20. `view-red.json` showed the same loss on a taller 100×32 detail.
- `matrix-red.json` failed at the missing R11 route. The other six replay tests passed.

### Passing checks

- `final0` through `final5` passed the six task commands. The pin checked four prefixes, both direct coverage pairs reached 100%, and Pi passed 3 scenarios with 78 steps and 5 with 128 steps. `regression0.log` adds 11 passing scenarios with 272 steps, including adjacent confirmations and both retained removals.
- `final6` through `final9` passed the feature check, complete ledger audit, five audit controls and all 65 pinned scenarios. The ledger covers 104 adapter and 2 builtin examples.
- `matrix0.log`, `matrix1.log` and `matrix2.log` identify the raw terminal directories under the system temporary directory. The required seven runs matched 70 of 70 transitions. Seven additional runs matched 90 of 90 across the light theme and the wrap boundary. The eight R5, R6, R8, R10, M3 and M6 controls matched 54 of 54. Every selected matrix entry passed with its planned count. `matrix3.log` passed all eight comparator tests.
- The respective directories are `pi-tui-compare-m5qeu1`, `pi-tui-compare-SzuQjP` and `pi-tui-compare-GGTINY`. The first contains `R13-overflow-60x20-dark-color/9-expected.json`, `9-document.json` and `9-actual.json` for the prompt, pinned document and live result.
- `proofs-final/red-adapter.ndjson` failed at R11-agent step 14, R11-dependent step 14, R12 step 16 and R13 step 31. All setup and cleanup hooks passed. `proofs-final/green-adapter.ndjson` passed all 136 steps in fresh homes. The selected candidate matched the committed ledger byte for byte. Separate `disabledControl0.log` and `disabledControl1.log` runs failed at step 17 when focus moved to Enable or the message falsely claimed activation.

## Deviations from Plan

1. **Rule 2 - Commit policy.** All tasks used the repository's browser scope. Shared failing examples preceded the fixes. Direct tests shipped with their fixes to keep the paired hooks green. The worktree ledger and Git ancestry identify the six task commits because the numeric subject lookup cannot match the required scopes.
2. **Rule 3 - Disabled comparison.** During Task 1 the typed twin assumed that every install staged an active skill. `features/lib/browser-install.ts` and the picker steps now check disabled files and reload separately. The lock window ends before the registry probe reloads. `9164efc33` added the assertions. R12 and the normal install controls passed after `d7e51abd6`.
3. **Rule 1 - Page keys.** During Task 2 the owner test exposed lowercase key names that missed Pi's pageDown and pageUp. The browser and direct test in `1405f12a2` verify both keys and the read-only return path.

These three adjustments preserve typed defaults, notification transports and storage formats.

## Issues Encountered

The worktree reused matching cached optional peers without installing packages. Early comparisons exposed a simulated reload on a disabled install and different spacing from the extra Agents row and hidden controls. The fixture now supplies the disabled state and reload flag and the existing spacing rules account for that row. End scrolls at 79×24 and leaves the complete page unchanged at 80×24. No mismatch remains.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-01-28 and T-01-29 are covered by ordered public reasons and the nested-error redaction test. T-01-30 is covered by the disabled record, one lock, stable files, document navigation and registry checks. No dependency changed.

## User Setup Required

None.

## Next Phase Readiness

Ready for 01-11. The gap-closure query returned no requirements to mark here. The orchestrator owns the shared phase records and the combined-tree `npm run check` after merge.

## Self-Check: PASSED

All 13 task files and the summary exist. The branch ledger, Git ancestry and GSD phase evaluation confirmed all six task commits. The coverage classifier accepted all four deliverables. All 214 paired transitions matched across the 22 requested and control runs. No shared phase record changed.
