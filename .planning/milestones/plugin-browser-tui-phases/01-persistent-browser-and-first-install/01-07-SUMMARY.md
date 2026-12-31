---
phase: 01-persistent-browser-and-first-install
plan: "07"
subsystem: ui
tags: [pi, uninstall, concurrency, cucumber]
requires:
  - phase: "01-06"
    provides: Cancel-first confirmation, directional keys and selected proof refresh
provides:
  - The locked Uninstall transaction verifies the effect shown in the browser.
  - Both changes of declaration ownership have public two-session tests.
affects: [plugin-browser, uninstall]
plan_head_before: f24c4341b21fb04baf661b87a45f50eaf59599d5
plan_head_after: 7d4fe347cae06ea24029ce30c16159a7e58ea178
tech-stack:
  added: []
  patterns:
    - Carry an optional confirmation snapshot on a single internal handler call.
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/uninstall.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - features/plugin/tui/uninstall.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/handlers/plugin/uninstall.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
key-decisions:
  - Model neither, Base, Local and both explicitly. A Base label alone cannot distinguish a dependency with no declaration.
  - Reject a changed preview inside the state transaction before either removal branch.
requirements-completed: [PBO-01, PBV-01, PBV-02]
coverage:
  - id: D1
    description: Stale confirmation leaves declarations, staged resources, saved data and the other scope untouched.
    requirement: PBO-01
    verification:
      - kind: unit
        ref: npm run test:coverage:direct -- test/orchestrators/plugin/uninstall.test.ts test/edge/handlers/plugin/uninstall.test.ts
        status: pass
      - kind: integration
        ref: npm run test:cucumber:profile -- --profile adapter features/plugin/tui/uninstall.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Compare both previews and cancellation with the independent pin. Prove the second session on Pi.
    requirement: PBV-01
    verification:
      - kind: integration
        ref: node scripts/tui-compare.mjs --case M4-cancel,M4-retain,M4-delete
        status: pass
    human_judgment: false
  - id: D3
    description: Fail the selected scenario on an unexpected write, then check the complete recorded inventory.
    requirement: PBV-02
    verification:
      - kind: integration
        ref: node scripts/tui-browser-cases.mjs --audit-cases
        status: pass
    human_judgment: false
duration: 30 min
completed: 2026-12-21
status: complete
---

# Uninstall after a concurrent configuration change

## Accomplishments

The browser carries the identity, scope, selected declaration, remaining declaration and data choices from the preview to the write transaction. If a declaration changes the promised outcome, Pi asks the user to review the operation again. No previous confirmation remains active. The typed command and reconcile omit the new internal argument.

## Task Commits

1. `8bb623eaf` reproduced both directions after checking the three shared examples on the pin.
2. `817ece6d5` checked the removal inside the existing transaction before either branch can delete a declaration.
3. `7d4fe347c` supplied the preview from the browser, verified a single dispatch during repeated Enter and recorded all three profile proofs.

## Verification

CR-02 and T-01-18 map to these examples in `features/plugin/tui/uninstall.feature`.

| Case | Original Pi | Corrected Pi |
| --- | --- | --- |
| M4-cancel | Both declarations and saved data survived. | Cancel leaves the installation unchanged. |
| M4-retain | Removing Local after the preview allowed deletion of Base, the skill and notes.txt. | Refusal keeps the remaining Base installation and data. A fresh preview shows full removal. |
| M4-delete | Adding Local after the preview silently removed Base. | Refusal preserves both declarations. A fresh preview describes retention. |

On Node v26.15.1 the pin passed the three new examples. The shared prefixes and Cancel path matched 74 transitions at 60×20 and 80×24 in `pi-tui-compare-watUV2`. The five-case replay including M3-confirm and M3-orphan matched another 50 at 120×40 in `pi-tui-compare-FsMEg1`. Only production can exercise the competing session.

All 10 Uninstall scenarios passed (293 steps). Disabling only the comparison in a disposable copy reproduced both failures. Restoring it passed all three scenarios. Each separately injected write failed at the selected assertion and the clean reruns passed. The recorded audit covers 86 adapter and 2 builtin results. All four direct pairs reached 100% coverage. The reconcile suite passed 286 tests.

The orchestrator retains the logs under `tmp/tui-evidence/01-07/`. See `pin-1.log`, `pi-red.log`, `locked-red.log`, `locked-green.log`, `edge-red.log`, `declaration-control.log`, `matrix-final.log`, `final.log` and `proofs/` in the evidence archive. The combined check follows integration.

## Deviations from Plan

The isolated executor stopped after Task 1 and the initial transaction tests. The orchestrator completed Tasks 2 and 3 in the same worktree. A focused scope resolver keeps the transaction within the complexity limit.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All three commits are present and the 14 changed files match the plan.
