---
phase: 06-marketplace-management
plan: "04"
subsystem: ui
tags: [tui, browser, marketplace, update, retry]
requires:
  - phase: 06-marketplace-management
    provides: "Marketplace pages, typed command adapter, result messages and reusable fixtures from 06-01 through 06-03"
provides:
  - "Named and scoped refresh from the browser"
  - "Autoupdate details and reload state"
  - "Serial retry of failed records, including after closing the browser"
affects: [plugin-browser, tui-compare, 06]
tech-stack:
  added: []
  patterns:
    - "Compare records before and after the typed command"
    - "Read plugin outcomes through BulkMember and keep one message for a set"
key-files:
  created:
    - features/plugin/tui/update-marketplace.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/market-command.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - scripts/tui-reference.mjs
    - scripts/tui-browser-evidence.json
    - .planning/phases/06-marketplace-management/06-CASES.md
key-decisions:
  - "Treat a kept checkout and held plugins as errors. Only failed or kept records and failed plugins offer Retry."
  - "Keep the scope and source of each failed target and run its named command in order."
  - "Name removed records in a set without treating the whole operation as failed."
requirements-completed: []
actuals:
  tokens: 83739
  tasks: 3
  commits: 4
plan_head_before: 7a9b836f13ef50ea7ba752c726b83ca02069251d
plan_head_after: 14840ddc78d072f62644c4a9adeee078ca0c42a5
coverage:
  - id: D1
    description: "A marketplace page renews the catalog, counts and checks and keeps its action selected."
    requirement: PBM-04
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/update-marketplace.feature (MU1, MU2)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The Actions control opens scope selection on Marketplaces."
    requirement: PBM-01
    verification:
      - kind: unit
        ref: "test/architecture/plugin-picker.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/update-marketplace.feature (MU3-all, MU3-user)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Partial failures retain their causes. Retry sends only the remaining named commands and survives closing the browser."
    requirement: PBM-04
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/browse-market.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/update-marketplace.feature (MU4, MU4-kept, MU4-closed, MU7)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The result reports plugin changes, holds, failures and omissions, and a no-op leaves reload off."
    requirement: PBM-04
    verification:
      - kind: unit
        ref: "test/edge/browser/bulk-outcome.test.ts"
        status: pass
      - kind: unit
        ref: "test/edge/browser/market-outcome.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/update-marketplace.feature (MU5-moved, MU5-closed, MU5-held, MU6)"
        status: pass
    human_judgment: false
status: complete
duration: 60min
completed: 2026-12-28
---

# Phase 6 Plan 4: Marketplace updates Summary

**Users can refresh one marketplace or a scope, read the outcome of each plugin change and retry the failed records after a connection recovers.**

## Accomplishments

- The page of a marketplace keeps Update marketplace selected across refresh and resize. Browse renews the offers, counts and checked plugins.
- Actions on Marketplaces offers All, Project and User. A refresh groups current, changed, kept, failed and missing marketplaces in one message.
- Autoupdate reports versions, dependencies, omissions and holds. Named retries run in sequence and the session keeps the result and reload state when the browser closes.

The plan took 60 minutes, from 03:55 to 04:55 UTC on 2026-12-28. The token estimate divides the size of the diff, plan, context and selected verification logs by four. It excludes partial source reads and carries no calibration basis.

## Task commits

| Task | Commit | Result |
| --- | --- | --- |
| 1 | `231b3381e` | Two failing marketplace scenarios |
| 1 | `8888a1f4a` | Named update, renewal and fixtures |
| 2 | `5bea4b9ba` | Plugin results from the typed rows |
| 3 | `14840ddc7` | Scoped updates, retry, cases and evidence |

## Verification

Reports are in `/var/tmp/pbt/0604`. Every run used `TMPDIR=/var/tmp/pbt` and the project's isolated test homes.

- The first runs of `npm run test:cucumber:profile -- --profile adapter --parallel 4 features/plugin/tui/update-marketplace.feature` failed as expected. In `red1`, MU1 and MU2 lacked the action. In `red2`, MU5-moved, MU5-held and MU5-closed named only the marketplace. In `red3`, six cases stopped at Ctrl+A. The final run `pi3e` passed all 12 cases and 261 steps. The three unit failures in `.gsd/tdd-evidence/06-04` passed the red-evidence check.
- `npm run test:coverage:direct` exited 0 on all 11 pairs in `direct3a`. The tracer repeated seven pairs in `tracecov`. The plugin checks repeated six in `coverage2c`. `cov3h` repeated plugin-browser and market-outcome after the title change.
- `npm run test:cucumber:profile` with the adapter passed the browser's 428 cases for task 1 in `pi1b`. The tracer repeated MU1 and MU2 in `tracepi`. The task 2 group covered 138 cases, 2,096 steps and a clean diff of the typed marketplace feature against `5308406d4` in `pi2c`.
- `node scripts/tui-scenarios.mjs` passed 262 cases. The two MU3 cases passed on the pin before Pi implemented the control. `node scripts/tui-compare.mjs --self-test` passed 39 tests, and `node scripts/tui-browser-cases.mjs --test-audit` passed six.
- The four named update comparisons matched in `pi-tui-compare-2S0CNG`. The plugin prefixes matched all eight comparisons in `shard-p6-04-mu5-*.log`. The final targeted comparison matched 36 cells. At 60×20 every one of the 426 routes matched, plus the restored size for K10-refuse. The four `shard-p6-04-60-*.log` logs remain. The temporary frames were removed.
- The raw message streams in `proof3` have 438 adapter and 21 builtin assertions failing at their injected steps (expected exit 1). Clean runs passed 10,262 and 461 steps respectively (exit 0). `node scripts/tui-browser-cases.mjs --audit-cases` matched the recorded ledger and the replay, 459 entries.
- `npm run test:modules` exited 0 with the test TLS warning. The architecture check passed 202 tests and the unshipped-control and text guards passed. `npm run test:tui` passed two journeys. Typecheck, ESLint, formatting, feature checks and Fallow passed. The final 11-pair direct coverage run is `direct3final`. The final matrix is in `shard-p6-04-mufinal-*.log`.

## Decisions to revisit

| Choice | Alternative | Cost of changing it later |
| --- | --- | --- |
| Name each marketplace in the result of a set | Name just the scopes as in the pin | Change the formatter, fixture results and assertions |
| Treat a kept checkout as failed and offer Retry | Give retention its own warning | Revisit the mark, Retry and message tests |
| Mark a held plugin as an error, as in Update plugins | Mark it as a success | Change severity and both sets of result tests |
| Retry the marketplace when only a plugin failed | Update the plugin alone | Change the saved command and replay path, including dependency checks |
| Show a successful no-op with its own sentence | Show no result | Change the message policy and no-op tests |
| Name a removed record in a set without marking the set as failed | Treat removal as a failure | Change result grouping and MU7 |
| Feed the pin's counter only the offers of the record being counted for later-catalog fixtures | Change the archived prototype | Rebuild the reference and rerun the comparison matrix |

## Deviations from Plan

- `browse.ts` owns the handoff from typed results to refreshed records. It needed the update branch even though the file list named only the adapter. The existing work-row matcher and page renewal already handle a named refresh.
- The handoff capped adapter concurrency at four workers. Comparisons ran in four shards. A 60×20 page can gain Info, so the shared route selects the update by label. The per-record count fixture keeps the same cell checks at every size.
- A held plugin can lack a version, and a newly installed dependency can lack a reason. Both messages use the facts in the typed rows. A 500 response supplies the HTTP cause.
- The title lookup keeps the page switch within the project's complexity budget. Fallow did not index the reference script's `leaveOut` export, so CodeGraph and a source search confirmed all its callers before removing the last hidden key and guidance rules.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next plan

Reuse `market-actions`, `market-scopes` and the refreshed snapshot. The remaining `marketplace actions` entry hides only Autoupdate and Remove. The parent updates progress and requirements after its merge check.

## Self-Check: PASSED

The feature, case catalog, evidence ledger and summary exist. The four task commits are ancestors of the implementation head. The coverage classifier found all four entries and reported no errors. The stub scan found no unfinished work.
