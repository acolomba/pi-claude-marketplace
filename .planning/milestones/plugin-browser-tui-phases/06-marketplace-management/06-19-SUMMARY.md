---
phase: 06-marketplace-management
plan: "19"
subsystem: ui
tags: [browser, marketplace, dependencies]
requires:
  - phase: 06-marketplace-management
    provides: "Scoped offline removal preview with qualified holders and a source digest."
provides:
  - "Undeclared marketplace pages explain which plugin needs each retained dependency."
  - "The page updates its explanation on refresh and reentry, including when a read fails."
affects: [plugin-browser, tui-compare, 06-20]
tech-stack:
  added: []
  patterns: ["Read the existing removal preview on demand and match it to the open page and recorded source."]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts
    - features/plugin/tui/marketplace.feature
    - features/plugin/tui/remove-marketplace.feature
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/marketplace/removal-plan.test.ts
key-decisions:
  - "D-PBT-14 uses current records, including disabled holders. The page stores no history on disk."
  - "Info shows the full list when the names or rows do not fit beside the actions."
requirements-completed: [PBM-01, PBM-06, PBC-06, PBN-08]
actuals:
  tokens: 1009852
  basis: touched
  tasks: 2
  commits: 2
plan_head_before: e277d1ef94e0350597665ff93a5190b94b99fdc8
plan_head_after: fb8e2c3b689d684d9222f7d5492f20e4f70eebb9
coverage:
  - id: RT1
    description: "The scoped page names the plugin and its dependency after the result expires, Messages are cleared and the browser reopens."
    requirement: PBM-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/marketplace.feature#An undeclared marketplace names the plugin that keeps it"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts#A disabled plugin still keeps an undeclared marketplace in its own scope"
        status: pass
    human_judgment: false
  - id: RT2
    description: "A refresh shows the exact remaining holders, distinguishes an unreadable catalog and preserves the other scope."
    requirement: PBM-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature#A retained marketplace refreshes its holders after another change"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#A late dependency read cannot replace a refreshed marketplace"
        status: pass
    human_judgment: false
  - id: RT2-info
    description: "Long names wrap in Info and control characters cannot create an action row. Remove remains reachable after resize."
    requirement: PBC-06
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#Info shows every dependency without letting a name draw a control"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts#A long dependency name opens in Info and keeps the selected action on resize"
        status: pass
    human_judgment: false
duration: 32min
completed: 2026-12-29
status: complete
---

# Phase 06 Plan 19: Explain retained marketplaces

The marketplace page tells users which installed plugin still needs a dependency, even after they clear Messages or reopen the browser.

## Accomplishments

- `43ed12a43` reads the removal preview only when the user opens an undeclared marketplace with dependency records. The page shows the scope and both qualified names. Disabled plugins still count.
- `fb8e2c3b6` renews those names on Update and reentry. It reports unreadable records, discards late answers and removes the explanation when the last holder goes.
- The same commit keeps all names readable in scrollable Info at 60×20. It preserves the selected action when Info appears or disappears.

## TDD Gate Compliance

The worktree holds the evidence in `.gsd/tdd-evidence/06-19/`. Both TAP records passed `gsd_run check tdd-red-evidence`. As requested by the orchestrator, each task groups its tests and implementation in one commit after the failing run.

- RT1, “An undeclared marketplace names the plugin that keeps it”, failed in `liveRed1.log` after the result expired. The page listed lib without a reason. The unit assertion in `red1.json` found the same missing relationship. `green1.log` and `tracer1.log` passed all 28 steps.
- RT2, “A retained marketplace refreshes its holders after another change”, failed in `liveRed2.log` because Update lost both holders. The draft in `rt2draft.log` and the unit assertion in `red2.json` also showed that a failed read looked like an empty set. `green2.log` passed all 37 steps.

## Comparison handoff

`pin.mjs` and `combined.mjs` use the spike at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. Both proposed cases use `Right Right Down Enter End Enter` from Browse and highlight Cancel. Both start their Pi-only continuation at `the user presses "Right Enter" in the plugin browser`. The pin calls lib@tools declared in Local even though only Base declares tools. Pi knows the actual holder in spare. Use the same shared Cancel assertion as the other removal questions.

- RT1 uses the RM4 fixture with top@spare. See `pin1.log` and `<width>-RT1.json`.
- RT2 adds tools in User. Project installs one@spare and offers two@spare. See `pin2.log` and `<width>-RT2.json`.
- The JSON files contain the fixture, input and frames at 60×20, 80×24, 100×32 and 120×40. `pinGreen2.log` confirms both shared prefixes. Plan 06-20 owns the shared registration, comparisons and fault ledger.

## Verification

Node v26.15.1 ran the following checks with isolated Pi homes. The recorded final commands exited 0.

- `npm run test:cucumber:profile -- --profile adapter --parallel 5 features/marketplace/remove.feature features/plugin/tui/{marketplace,remove-marketplace,browse,messages}.feature` passed 114 scenarios and 2,045 steps, including RM4, RM4-neither and MV1-none. The builtin profile selected one scenario in `features/plugin/tui/marketplace.feature` and passed 59 steps. The additional `sizes.feature` run passed six scenarios and 168 steps at 60×20, 80×24 and 100×32. See `finalFocused.log`.
- The paired Node tests passed 2,134 cases in `tracer1.log` and 1,842 in `finalPair.log`. These runs overlap. `npm run test:coverage:direct -- <paired-test>` passed all lines, branches and functions for browse, removal-plan and plugin-browser in `cov1.log`, `finalUnits.log` and `finalPair.log`.
- `npm run test:tui` passed both themes and `npm run check:features` passed in `finalTui.log`. `TEST_CONCURRENCY=5 npm run test:modules` passed with the existing TLS warning in `modules.log`. The module run overlapped the final refresh refactor. The paired tests and hook ran again afterward.
- Fallow found no new issues in `finalAudit.json`. Both commits passed all hooks with `TEST_CONCURRENCY=5` in `commit1b.log` and `commit2c.log`.

## Deviations from Plan

The first task exposed the existing removal source digest for the page so it could reject a replaced record immediately. The second task needed no further change to the removal plan. The first lint cache contained an unresolved type from a run that overlapped the edit. A fresh lint and a stronger checkout test cleared it. The second task corrected a wrapped-name assertion, moved the refresh to the method that returns from a form and narrowed a test fixture flag to its required literal type. The orchestrator owns the shared planning files and combined gates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The page uses the existing offline preview, sanitizes names and ignores a reply for an old page or source. It adds no dependencies, storage or network calls.

## Decisions to revisit

D-PBT-14 uses a fresh read on entry and refresh. An external change while the page sits idle appears on the next read. Long lists use Info to keep the actions visible. The existing Autoupdate status stays on the page and an undeclared record has no toggle.

## Self-Check: PASSED

All eight changed files and this summary exist. Both implementation commits are ancestors of HEAD. The coverage classifier accepted all three entries.
