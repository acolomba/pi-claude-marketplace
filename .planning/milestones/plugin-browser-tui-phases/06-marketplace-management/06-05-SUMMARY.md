---
phase: 06-marketplace-management
plan: "05"
subsystem: ui
tags: [tui, browser, marketplace, autoupdate, retry]
requires:
  - phase: 06-marketplace-management
    provides: "Marketplace pages, scope choices, typed command handlers and session messages from 06-01 through 06-04"
provides:
  - "Marketplace facts and unavailable catalog reasons in the browser"
  - "Named autoupdate changes with a choice between Base and Local"
  - "Bulk autoupdate counts, scoped results and retry"
affects: [plugin-browser, tui-compare, 06]
tech-stack:
  added: []
  patterns:
    - "Derive the merged value, origin and action from the same configuration fields"
    - "Read every failed scope from its typed row"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/market-autoupdate.ts
    - test/edge/browser/market-autoupdate.test.ts
    - features/plugin/tui/marketplace-autoupdate.feature
  modified:
    - extensions/pi-claude-marketplace/edge/marketplace-counts.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/market-command.ts
    - extensions/pi-claude-marketplace/edge/browser/market-forms.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/step_definitions/plugin/picker-marketplace.steps.ts
    - features/plugin/tui/marketplace.feature
    - features/plugin/tui/update-marketplace.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - .planning/phases/06-marketplace-management/06-CASES.md
key-decisions:
  - "Count the effective setting once per declared record. Retry checks the declarations the typed command can write."
  - "Show the file deciding the value when both files declare the marketplace. Explain a Local override after a Base change or skip."
  - "Preserve installed names and actions when a catalog cannot be read."
requirements-completed: []
actuals:
  tokens: 263602
  tasks: 3
  commits: 6
plan_head_before: adf9330f2d9b27bcd94927888a6d9558a7126902
plan_head_after: 16873bbb2dd41e45c788ca03b97ec3f4f57eea42
coverage:
  - id: D1
    description: "Marketplace pages show the effective value and its origin. Broken and undeclared records explain the missing facts."
    requirement: PBM-01
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/marketplace.feature (MV1, MV1-value, MV1-none, MV3)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The named switch changes the chosen configuration and explains overrides. A late result leaves another page alone."
    requirement: PBM-05
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/marketplace-autoupdate.feature (AU1, AU1-left, AU2, AU3-now, AU3-already)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The bulk form counts effective values, submits the requested scope and retries a failed scope."
    requirement: PBM-05
    verification:
      - kind: unit
        ref: "test/edge/browser/market-outcome.test.ts"
        status: pass
      - kind: unit
        ref: "test/edge/browser/retry.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/marketplace-autoupdate.feature (AU4-scope, AU4-local, AU5, AU6)"
        status: pass
    human_judgment: false
status: complete
duration: 109min
completed: 2026-12-28
---

# Phase 6 Plan 5: Marketplace autoupdate Summary

**The browser shows which setting applies, switches one declaration or a set of marketplaces and explains which scope needs another attempt.**

## Accomplishments

- The page and Info show the same autoupdate value. A broken catalog still shows installed names and plugin actions and gives a reason from the five allowed by the typed info command.
- With one declaration, Enable or Disable runs directly. With two, the user chooses the configuration. The result explains a Local override even if Base already had the requested value. A late result renews the lists and stays in Messages.
- The bulk form counts the declared records whose effective value would change. It offers All, Project and User, with a Local-only option. A failure says which scope failed and which one completed or never started.

Work started at 05:00 UTC on 2026-12-28. The token estimate uses characters divided by four for the diff, plan, context and selected verification logs. It omits partial source reads and carries no calibration basis.

## Task commits

| Task | Failing cases | Implementation |
| --- | --- | --- |
| 1. Named change and marketplace facts | `d4d27e953` | `a2780a438` |
| 2. Choosing a configuration and explaining bad data | `e186b4332` | `b04f089ee` |
| 3. Scope choices, counts, partial failures and late results | `1b14ebdae` | `16873bbb2` |

## Verification

All report names below are relative to `/var/tmp/pbt/0605` unless a directory is specified. Runs used isolated homes and `TMPDIR=/var/tmp/pbt`.

- Before implementation, `npm run test:cucumber:profile -- --profile adapter` failed in `red1` for the missing switch, in `red2` for the absent form and warnings, and in `red3b` for the missing bulk action. The held read in AU1-left already passed. The injected loss of focus then failed its assertion. The three unit tests failed before implementation and passed after it. GSD validated the TAP records in `.gsd/tdd-evidence/06-05/`.
- Task 1 and its tracer rerun each passed eight direct coverage pairs, 264 pin scenarios, 440 adapter scenarios with 9,857 steps, and six comparisons. See `cov1c`, `pin1c`, `pi1c`, `cmp1c` and `trace*`. The frame directories are `pi-tui-compare-yXpSS8` and `pi-tui-compare-YG29BL` under `/var/tmp/pbt`.
- Task 2 passed six direct coverage pairs, three pin scenarios, 60 adapter scenarios with 763 steps and all 12 comparisons. See `cov2c`, `cov2d`, `pin2c`, `pi2c`, `cmp2` and `/var/tmp/pbt/pi-tui-compare-ur4OU7`.
- The final `npm run test:coverage:direct` runs passed all 13 pairs in `directFinal2`. `npm run test:modules` passed with the isolated TLS warning. Typecheck, ESLint, Fallow, the feature check and all 202 picker architecture tests passed. The remaining hidden action is Remove marketplace.
- `npm run test:tui` passed both appearances. `node scripts/tui-scenarios.mjs` passed 269 scenarios. The comparison self-test passed 39 tests and the audit self-test passed six. See `tuiFinal`, `pinFinal`, `self3d` and `aud3d`.
- Four comparison workers matched all 42 requested folders, then all 438 cases at 60×20 plus K10-refuse at the restored size. Two workers repeated both checks after the catalog fix alongside the full adapter run. See `matrixFinal`, `60final` and `/var/tmp/pbt/shard-p6-05-{matrixfinal,60final}-*.log`. The 60×20 sweep frames were removed after the folder check and count. The targeted frames remain in `/var/tmp/pbt/pi-tui-compare-{CPFF32,BFSk9i}`.
- The selected faults in `proof1b`, `proof2b` and `proof3a` hit 30, five and eight intended assertions. The audit in `evidence` pairs the original fault runs from `proof3` (450 adapter and 21 builtin assertion failures, expected exit 1) with the clean builtin run (21 passed, 461 steps) and the final clean adapter run (450 passed, 10,523 steps). Both clean runs exited 0. Both the raw and the recorded audits passed with 8,723 adapter and 377 builtin steps. Only seven earlier Add step line numbers moved in the final ledger refresh.

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| Info shows autoupdate | Keep only name and source as on the prototype | Change the pin helper, Info text and credential wrapping tests |
| Show who decides only when both configurations declare the record | Name the deciding configuration every time | Revise both page templates and row assertions |
| Put Enable before Disable | Put the larger count first | Rework marker retention and pin routing |
| Retry the original command for both scopes | Target only the failed scope | Track remaining scopes and revise retry and message text |
| Show the name default on an undeclared record | Omit the field | Change page, Info and missing-declaration tests |
| Cover a closed browser with unit tests and shared session scenarios | Add a separate switch scenario with the held read | Maintain one more lock scenario, route and fault |
| Count effective changes as the pin does | Count differing declarations, including a hidden Base | Revisit D-23 and update counts, labels and fixtures. The existing typed command for All also writes a differing Base when Local already holds the requested value |
| Read installed names from scope records only for an unreadable catalog | Add unavailable plugin rows to the list | Would require separate checks in Open plugin, filters and Retry to avoid treating a recorded name as a readable plugin |

## Deviations from Plan

- The handoff limits workers and requires parallel checks. The focused runs used up to four Cucumber workers. Comparisons ran in four shards initially and two during the reruns. Each proof stream used two workers and the replacement clean adapter run used four.
- [Rule 1] MV3 showed that an unreadable catalog loses the installed rows of its scope. The first fallback supplied unavailable plugin rows and caused W7-unread to offer Open plugin when only Retry should appear. The first clean adapter run caught that regression (449/450). The page now uses a separate set of installed names in `browser-list.ts`. The focused unit test in `red3c` failed before the fix. All three catalog cases passed in `pi3corrected` and their faults and clean reruns matched the ledger in `recheck`. The expanded task 2 check in `pi2Final` passed 65 scenarios and 891 steps. Recreating the original catalog restores the count and reports that it is current.
- [Rule 1] The first bulk comparison showed the pin counted both scoped offers on each marketplace. Fixtures with explicitly scoped offers now use the pin's existing counter for each scope. AU1 selects the switch by label because a long source adds Info at 60 columns. The comparison rules still check every visible cell.
- Existing command formatting and work-row recognition already supported the new words. Their existing code needed no change. The orchestrator owns shared planning updates and the merge check.
- A subsequent clean adapter run in `proofFinal` failed only J7-moved, outside the marketplace change. It showed the old Components row on return from the Partial form. The case passed 21 steps alone in `j7alone`. The full clean run was repeated. See [deferred-items.md](deferred-items.md).

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next plan

`MarketForm` holds the selected marketplace, verb and configuration. The reusable step in `picker-marketplace.steps.ts` waits on the first Base read and verifies that Project holds the state lock. Only `Remove marketplace` remains in the marketplace allowance.

## Self-Check: PASSED

All changed files exist. All six task commits are ancestors of HEAD. `uat.classify-coverage` found three deliverables and classified all three as covered by passing tests. `git diff --check` passed.
