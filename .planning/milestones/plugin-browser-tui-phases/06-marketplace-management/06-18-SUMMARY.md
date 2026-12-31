---
phase: 06-marketplace-management
plan: "18"
subsystem: ui
tags: [browser, uninstall, marketplace, dependencies]
requires:
  - phase: 06-marketplace-management
    provides: "Cancel-first removal questions, scope locks, Retry and the marketplace removal plan."
provides:
  - "Plugin and marketplace removal check dependent identities before unstaging."
  - "Unreadable surviving declarations leave Cancel as the only choice."
affects: [plugin-browser, tui-compare, 06-20]
tech-stack:
  added: []
  patterns: ["Compare the qualified names and enabled states of surviving dependents under the existing scope lock."]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - features/plugin/tui/remove-marketplace.feature
    - features/plugin/tui/uninstall.feature
    - test/edge/browser/market-removal-text.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/orchestrators/marketplace/removal-plan.test.ts
    - test/orchestrators/marketplace/remove.test.ts
    - test/orchestrators/plugin/removal-preview.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
key-decisions:
  - "D-PBT-13 requires fresh confirmation for a new dependent or a disabled dependent that is enabled again."
  - "A browser removal checks surviving declarers even if it removes the last marketplace declaration. Typed removal keeps its existing checks."
requirements-completed: [PBL-08, PBM-06, PBO-05]
actuals:
  tokens: 822962
  basis: touched
  tasks: 3
  commits: 3
plan_head_before: d60dd9673414ce91864fdae1c4580f4a39955645
plan_head_after: ff8f9de120450feaec37dc68b6fb44f2b0794637
coverage:
  - id: DC1
    description: "Uninstall requires renewed consent for a new dependent and preserves both scopes on Cancel."
    requirement: PBL-08
    verification:
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature#Uninstall asks again for a new dependent"
        status: pass
    human_judgment: false
  - id: RM5-warns
    description: "Marketplace removal names each affected plugin before confirmation and reports the consequences after Reload and Apply."
    requirement: PBM-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature#Removing a marketplace asks again for a new dependent"
        status: pass
    human_judgment: false
  - id: DC3
    description: "Removal accepts reordered, disabled or fewer holders. An unreadable holder blocks confirmation."
    requirement: PBM-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature#Removal keeps its confirmation when only dependent order changes"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature#A marketplace whose catalog is broken can still go"
        status: pass
    human_judgment: false
  - id: RM10
    description: "Retry asks again and repeated presses cannot confirm a stale question."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature#Retry of a failed removal asks again"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#two presses on Retry read one fresh removal question and never confirm it"
        status: pass
    human_judgment: false
duration: 30min
completed: 2026-12-29
status: complete
---

# Phase 06 Plan 18: Renew removal confirmation when dependents change

The browser checks who will still need a removed plugin under the scope lock. A new or re-enabled dependent brings back the question with Cancel selected.

## Accomplishments

- `84c38e1db` compares the surviving dependents of an uninstall with those in the question. It excludes records that Prune takes and keeps the selected layer and options.
- `125699f3c` checks marketplace dependents before the first unstage or write. For a full removal of explicit plugins, only surviving records need a readable catalog.
- `ff8f9de12` uses the same plan to preview and commit removal. A failed read names the declarer and leaves only Cancel. Reordering, changing a version or losing a holder preserves consent.

## TDD Gate Compliance

Evidence lives in `.gsd/tdd-evidence/06-18/` in the agent worktree. The local reference replay preceded the Pi regressions. All three TAP records passed `gsd_run check tdd-red-evidence`. The orchestrator requested one commit per task with the tests and implementation together after RED.

- `red1.json` showed that uninstall removed x and named top@mp only afterward. `green1c.log` and `tracer1.log` prove the renewed question, cancellation, retained data and explicit confirmation.
- `red2.json` showed that replacing one dependent with a namesake in a different marketplace raised no error. `green2.log` proves renewed consent, real deletion, Reload and typed Apply.
- `red3.json` showed that a surviving declarer with a broken catalog left Remove available. `green3.log` proves the refusal, recovery after repair and the smaller-set control. `liveRed.log` records the first three live failures and the passing smaller-set control.

## Comparison handoff

The local `combined.mjs` preserves qualified dependencies such as `lib@tools` in the fixture. `pin.mjs` replayed spike 029 at `a0b0e3cbf`. See `pin.log`, `finalPin.log` and `<width>-DC<number>.json` for the fixtures, inputs and frames at 60×20, 80×24, 100×32 and 120×40. Plan 06-20 owns the shared route and ledger edits.

| Proposed case | Title | First Pi-only step for `firstOnlyInPi` | Evidence |
| --- | --- | --- | --- |
| DC1 | Uninstall asks again for a new dependent | `the user has run "/claude:plugin install two@spare --scope project"` | DC1 matches through the first Cancel. Only Pi has competing writes. |
| RM5-warns | Removing a marketplace asks again for a new dependent | `the plugin browser shows these rows:` | DC2 replaces “The question names a plugin of another marketplace that still needs one”. |
| DC3 | Removal keeps its confirmation when only dependent order changes | `the plugin browser shows these rows:` | DC3 has both holders at the first question. |
| RM7-goes | A marketplace whose catalog is broken can still go | `the plugin browser shows these rows:` | DC4 requires repair of the surviving catalog. The pin cannot read a damaged manifest. |

DC1 uses `Right Enter End Up Enter End Enter` from Browse. The marketplace cases use `Right Right Down Enter End Enter`. With Base-only declarations, the pin retains lib@tools as “declared in Local” in DC2 and DC3. Pi follows D-PBT-13 and the full-removal rule, names the surviving holders and warns about Apply.

## Verification

Node v26.15.1 ran with isolated Pi homes and local sources. Each implementation commit passed the repository hooks with `TEST_CONCURRENCY=5`.

- `npm run test:cucumber:profile -- --profile adapter --parallel 5 features/marketplace/remove.feature features/plugin/uninstall.feature features/plugin/tui/{uninstall,remove-marketplace,bootstrap,browse,retry}.feature` passed 199 scenarios and 3,815 steps in `focused.log`. This includes RM5-refused, RM10 and the BS4 controls. No selected file carries a builtin or MCP tag.
- `green3.log` records all four changed default-size cases and all 124 steps. `sizes.feature` and `sizes.log` record 12 further live checks at 60×20, 80×24 and 100×32, with 270 steps.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <paired tests>` passed 1,986, 1,905 and 152 cases in `units1.log`, `units2.log` and `units3.log`. The runs overlap. `npm run test:coverage:direct -- <paired-test>` passed each of the six pairs at 100% lines, branches and functions in `cov1.log`, `cov2.log` and `cov3.log`.
- `npm run check:features` and both themes of `npm run test:tui` passed. See `checkFeatures.log` and `finalTui.log`. `TEST_CONCURRENCY=5 npm run test:modules` passed in `modules.log`. Node printed its TLS warning during the existing HTTP hook test.

## Deviations from Plan

The shared comparison helper landed with uninstall. The marketplace expectation also needed the browser to send the names on the question. The unreadable control amends RM7-goes and preserves typed behavior. The first live uninstall test needed one redundant End removed and its own scenario boundary restored. The orchestrator owns shared planning files, comparison registration and combined gates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-50 compares raw identities before mutations and sanitizes rendered names. T-06-SC uses the installed toolchain.

## Decisions to revisit

D-PBT-13 preserves independent scope locks and separate Base and Local writes. Bootstrap still holds User and reads Project once. A subsequent Project write can race that snapshot. A failed second file write can leave the first one committed.


## Self-Check: PASSED

All 14 changed files and this summary exist. All three implementation commits are ancestors of HEAD. The coverage classifier accepted all four entries without errors.
