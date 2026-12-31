---
phase: 06-marketplace-management
plan: "09"
subsystem: ui
tags: [tui, browser, marketplace, bootstrap, retry]
requires:
  - phase: 06-marketplace-management
    provides: "The Bootstrap handler and the saved Add fact from 06-03"
provides:
  - "Browser Bootstrap checks both scopes under the User lock"
  - "Regression coverage for confirmation, Retry, and typed User Base declarations"
affects: [plugin-browser, marketplace-add, tui-compare]
tech-stack:
  added: []
  patterns:
    - "The browser passes its absence condition independently of the outcome callback."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/bootstrap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/bootstrap.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/add.ts
    - features/plugin/tui/bootstrap.feature
    - features/step_definitions/plugin/picker-marketplace.steps.ts
    - test/edge/handlers/plugin/browse-market.test.ts
    - test/orchestrators/marketplace/add.test.ts
    - scripts/tui-browser-evidence.json
key-decisions:
  - "Only browser Bootstrap requests a check by official name before a declaration, repair or clone."
  - "After locking User, read Project only when User lacks the name. Propagate read errors."
requirements-completed: [PBM-03]
actuals:
  tokens: 73603
  tasks: 2
  commits: 4
plan_head_before: 7c2140abf329204b64f338f7b663a3b0be31a1ea
plan_head_after: ee8b45be341e939d3f3901cabdf65e1d4cf93eaf
coverage:
  - id: D1
    description: "Confirmation and Retry leave an existing record alone in either scope."
    requirement: PBM-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bootstrap.feature (BS4-local, BS4-project, BS4-retry-project)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse-market.test.ts#Project arrives under the User lock"
        status: pass
      - kind: unit
        ref: "test/orchestrators/marketplace/add.test.ts#PBM-03"
        status: pass
    human_judgment: false
  - id: D2
    description: "Typed Bootstrap keeps its User Base behavior with Local or Project present."
    requirement: PBM-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/bootstrap.test.ts (LAYER-01 and PBM-03)"
        status: pass
      - kind: e2e
        ref: "features/plugin/bootstrap.feature"
        status: pass
    human_judgment: false
duration: 24min
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 09: Bootstrap after another terminal adds the marketplace

**Browser Bootstrap checks the official name while it holds the User lock. If either scope already has the record, it reports `already added` and leaves both stores alone.**

## Accomplishments

- Confirmation and Retry share the locked check. If User lacks the record, Add reads Project before it can declare, repair or download anything. A missing store stays absent. An unreadable Project record stops the add.
- Typed Bootstrap still writes User Base when Local or Project has the official name. A typed caller can observe the result through `onOutcome` without opting into the browser check.

## Task commits

| Task | Regression | Fix |
| --- | --- | --- |
| 1. User Local | `72c1270b7` | `bcde96c3b` |
| 2. Project and Retry | `edd44526e` | `ee8b45be3` |

All four commits passed the project hooks. The failing Cucumber scenarios landed before production changes. The paired tests landed with their fixes because the hook runs those tests.

## Red and green evidence

Reports are under `/var/tmp/pbt/0609/` unless a path says otherwise. The two TAP records in `.gsd/tdd-evidence/06-09/` passed `gsd_run check tdd-red-evidence`.

- `red1` ran the adapter scenario “Bootstrap leaves a marketplace added in User Local alone”. It failed at the User config comparison, exit 1. Confirming wrote 142 bytes to a previously absent Base file. In `1.json`, the Bootstrap owner reached its result assertion and saw `declared` instead of `unchanged`. An earlier fixture required an existing Base file. It provided no regression evidence.
- `red2` ran the three new adapter scenarios. Confirmation after a Project add opened one connection and made three requests, exit 1. Retry already handled the arrival before refresh. In `2.json`, the handler test obtained an eligible Retry from an empty list and saved Project after real User lock acquisition. The exact order and lock release passed. The saved fact was missing at the assertion. The fix gives one unchanged fact and one skipped row without Git or dependency work.
- `e1/` proved the User Local notice before expansion. `e2/` replayed the stronger list checks, both Project cases and MJ1. With `TUI_CASE_FAULTS=1`, each profile exited 1. The missing notice triggered the intended failures at step 15 for both confirmations and step 18 for Retry. MJ1 lost its removal row under both profiles. With faults off, adapter passed 4 scenarios and 135 steps, builtin passed 1 and 60. Reviewed both `--record-selected` candidates before updating the ledger. The final diff adds three rows.
- The pin cannot run a second writer. Comparisons cover its shared steps. The live Pi scenarios verify the saved bytes, connections, refreshed offers and absence of reload. Retry also verifies that the old message offers only Dismiss.

## Final verification

Node v26.15.1 on `ee8b45be3`. Each command below exited 0.

| Check | Result | Report |
| --- | --- | --- |
| Adapter User Local by exact title | 1 scenario, 22 steps. The earlier tracer and its rerun passed 21 steps each before the added offer check | `finalPi1`, `pi1`, `tracerPi` |
| Adapter TUI Bootstrap and Retry, typed Bootstrap and marketplace Add, parallel 4 | 126 scenarios, 1,875 steps on each run | `finalPi2`, `pi2` |
| Named User lock test | 1 pass | `finalLock` |
| Direct coverage for all four pairs | 100% lines, functions and branches in every pair, also on the tracer rerun | `finalCov`, `cov1`, `tracerCoverage`, `cov2` |
| Browser handler and Retry owner tests | 504 passes | `aux2` |
| `node scripts/tui-compare.mjs --case` for all three cases, default and 60x20 | 6 folders, 54 matching transitions | `finalCmp1`, `finalCmp2`, `/var/tmp/pbt/pi-tui-compare-Vxk1Hc` and `/var/tmp/pbt/pi-tui-compare-slKLf1` |
| `node scripts/tui-scenarios.mjs` | 277 passes | `finalPin` |
| `node scripts/tui-compare.mjs --self-test` | 39 passes, 26 control frames | `finalSelf`, `/var/tmp/pbt/pi-tui-compare-IjXBKu` |
| `node scripts/tui-browser-cases.mjs --test-audit` and `--audit-cases` | 6 tests. Recorded 489 adapter and 23 builtin proofs | `finalAudit` |
| `npm run test:tui` | 2 journeys | `finalTui` |
| `npm run test:modules` | 545 module files selected, concurrency 12 | `finalModules` |

The HTTP hook owner test sets `NODE_TLS_REJECT_UNAUTHORIZED=0` for a negative control and restores it. Node printed the expected warning during the module suite. The work did not change TLS behavior. The token count covers the diff, selected reads and text reports. It excludes the full event streams and is a partial measure.

## Deviations from Plan

- The existing absence step named Project explicitly. Generalized its scope argument in `picker-marketplace.steps.ts` to verify the absence of User state after a competing Project add. Replayed its existing MJ1 consumers on both profiles.
- Both recorded-source strategies can return the same unchanged result. The guard now returns that concrete union directly. This lets the name check return early without a type assertion.
- The self-test selects all routes by prefix. The existing `BS4` entry covers the new routes and their lengths.

## Decisions to revisit

The Project read gives a snapshot at decision time. A Project write that commits after this read can still race a User write. Serializing those later writes would require a lock order across both scopes and a review of every writer. This fix follows D-17 and takes only the existing User lock.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next steps

The orchestrator owns the combined checks and the final PBM-03 status. The existing research questions and review items remain open.

## Self-Check: PASSED

All 15 modified files and this summary exist. The four task commits are ancestors of HEAD. GSD classified both deliverables as covered with no errors. No stub, skipped test or pending verification remains in this plan.
