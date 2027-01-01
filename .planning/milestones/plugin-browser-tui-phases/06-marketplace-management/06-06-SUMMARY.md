---
phase: 06-marketplace-management
plan: "06"
subsystem: ui
tags: [tui, browser, marketplace, removal, dependencies]
requires:
  - phase: 06-marketplace-management
    provides: "Marketplace pages, actions, configuration controls and results from 06-01 through 06-05"
provides:
  - "A shared offline plan for a marketplace removal and its confirmation"
  - "Locked checks against expanded deletion and a fresh dependency report"
  - "Base or Local selection, narrow questions and navigation from the saved result"
affects: [plugin-browser, marketplace-remove, tui-compare, 06-07]
tech-stack:
  added: []
  patterns:
    - "Compare the requested layer and deletion set inside the command lock"
    - "Use the saved result for navigation and reread remaining dependents"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts
    - features/plugin/tui/remove-marketplace.feature
    - test/edge/browser/market-removal-text.test.ts
    - test/orchestrators/marketplace/removal-plan.test.ts
  modified:
    - .planning/phases/06-marketplace-management/06-CASES.md
    - docs/interactive-tui-harness.md
    - extensions/pi-claude-marketplace/edge/browser/market-command.ts
    - extensions/pi-claude-marketplace/edge/browser/market-forms.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/marketplace/remove.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/add-marketplace.feature
    - features/plugin/tui/browse.feature
    - features/plugin/tui/bulk.feature
    - features/plugin/tui/catalog-text.feature
    - features/plugin/tui/fetch-many.feature
    - features/plugin/tui/install-results.feature
    - features/plugin/tui/marketplace-autoupdate.feature
    - features/plugin/tui/marketplace.feature
    - features/plugin/tui/messages.feature
    - features/plugin/tui/navigation.feature
    - features/plugin/tui/retry.feature
    - features/plugin/tui/update-marketplace.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - test/edge/browser/market-command.test.ts
    - test/edge/browser/market-forms.test.ts
    - test/edge/browser/market-outcome.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/handlers/plugin/browse-market.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/marketplace/remove.test.ts
key-decisions:
  - "A larger deletion or the loss of the last declaration requires another question. A change in dependents alone does not."
  - "Explain retention, data deletion and the effect of apply before confirming. Name remaining dependents from a fresh read."
  - "Close a deleted marketplace page even if another process recreates the name before the browser refreshes."
requirements-completed: []
actuals:
  tokens: 456374
  tasks: 3
  commits: 6
plan_head_before: 11bf28a1d6bc79e8f5cdffe4d30c580507d35f80
plan_head_after: f881a4dcc82727a5363bf82747d556c8cc061c52
coverage:
  - id: D1
    description: "The browser previews the same cascade as the typed command and starts on Cancel."
    requirement: PBM-06
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/remove.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature (RM1)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A wider deletion stops before any change. The question and result name affected dependents."
    requirement: PBM-06
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/removal-plan.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature (RM5-warns, RM5-refused, RM6)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The chosen declaration controls the result. The question keeps both buttons visible while scrolling and resizing."
    requirement: PBM-06
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature (RM2, RM9)"
        status: pass
    human_judgment: false
duration: 84 min
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 6: Marketplace removal Summary

**Remove marketplace shows the exact plugin cascade, starts on Cancel and asks again if another writer increases what would be deleted.**

## Accomplishments

- Shared the command's offline removal decisions with the browser. The question explains which plugins go, why others stay and which saved data goes. A failed dependency read leaves only Cancel.
- Checked the confirmed plugin keys and configuration under the state lock before the first change. A fresh read after saving reports dependents added while the question was open. A reload still loads them. Apply disables them while the dependency is missing.
- Kept the marketplace page after a single declaration goes and returned to the list after a full removal. Verified the packed page and scrollable question at 60×20. All marketplace actions now participate in the comparison.

## Performance

- Started 2026-12-28 06:55 UTC. Finished 08:19 UTC. Duration 84 min.
- Three tasks, 46 changed files. Token estimate uses the measured diff, selected source reads and report text divided by four. It omits some reads across executor sessions.
- PBM-06 continues in 06-07.

## Task commits

| Task | Commit | Change |
| --- | --- | --- |
| 1 | 4225c277f | Share the decisions behind marketplace removal |
| 1 | db7596d56 | Expect a confirmation before removing a marketplace |
| 1 | a7bf96814 | Preview and confirm marketplace removal |
| 2 | 2c1b7a2fa | Cover changes during marketplace removal |
| 2 | 0959de777 | Guard marketplace removals and name dependents |
| 3 | f881a4dcc | Follow the saved removal and verify narrow questions |

## Verification

Reports are in `/var/tmp/pbt/0606/`. The three failing unit commands and their TAP output are in `.gsd/tdd-evidence/06-06/{1,2,3}.json`.

| Task | Red result (exit 1) | Green result (exit 0) |
| --- | --- | --- |
| 1 | `red1` ran the adapter on `remove-marketplace.feature`. RM1 showed Enable autoupdate where Remove marketplace should be. The command predicate returned false. | `e1d` detected 37 injected faults and passed 37 clean reruns with 1,093 steps. `direct1f` and `tracerDirect` passed ten pairs and ESLint. `pi1d` and `tracerPi` each passed 511 scenarios and 10,864 steps. Both RM1 comparisons matched 15 and 21 transitions in `pi-tui-compare-DFMhDq` and `pi-tui-compare-yIT60n` under `/var/tmp/pbt/`. |
| 2 | `red2` ran the same feature. The warning lacked one@spare, the Local choice was absent and the race changed project bytes. Disabling either guard in memory made `mutName` or `mutLayer` fail with a missing RemovalChangedError. | `e2` detected three faults and passed three reruns with 73 steps. `pi2e` passed 154 scenarios and 2,544 steps. `cmp2` matched all three prefixes in `pi-tui-compare-mtZ0iC`. |
| 3 | `node --import ./scripts/isolated-pi-home.mjs --test --test-reporter=tap --test-name-pattern "only the saved full removal ends the marketplace page" test/edge/browser/market-outcome.test.ts` returned undefined for the saved removal flag where true was required. | `ut3b` passed 22 tests. `e3` detected the missing retention reason and reload warning and passed both clean reruns with 68 steps. |

### Final tree

All of these checks exited 0.

| Command or check | Result | Report |
| --- | --- | --- |
| `git diff --exit-code 5308406d4 -- features/marketplace/remove.feature`, marketplace action allowance and pending control checks | Typed scenarios unchanged. Remove participates. Pending still excluded. | `typed3`, `direct3f` |
| `npm run test:coverage:direct` on the three task lists and ESLint | 10, 7 and 6 pairs, all complete | `finalDirect1`, `finalDirect2`, `direct3f`, `lint3` |
| Picker architecture tests and `npm run test:tui` | 202 picker tests and both themes | `direct3f` |
| `node scripts/tui-scenarios.mjs` | 272 pin tests | `pin3` |
| `npm run test:cucumber:profile -- --profile adapter` | 456 TUI scenarios with 10,242 steps and 60 typed removal scenarios with 758 steps. Removal, uninstall, typed removal and apply passed 156 scenarios and 2,610 steps together. | `pi3`, `typed3`, `piFinal2` |
| `node scripts/tui-compare.mjs --case` with both RM1 sizes and the 22-cell matrix | 36 RM1 transitions. All 322 matrix transitions matched. | `rm1f`, `cmp3f`, `pi-tui-compare-y5KkBV`, `pi-tui-compare-5zD687` |
| `node scripts/tui-compare.mjs --self-test` | 39 passed | `self3f` |
| `node scripts/tui-browser-cases.mjs` with `--test-audit` and `--audit-cases` | Six tests, 456 adapter rows and 21 builtin rows. The ledger records 8,874 and 377 passing steps. | `audit3` |
| `bash /var/tmp/pbt/handoff/shard.sh 4 p6-06-60` with every 60×20 cell | Four exits of 0. All 444 cases matched, with 445 folders and 7,709 transitions including the restored size for K10-refuse. | `sweep3`, `/var/tmp/pbt/shard-p6-06-60-*.log`. Captures removed after verification. |
| `npm run test:modules` | Passed across 545 module test files. The existing HTTP hook test temporarily disables TLS verification and triggers a Node warning. | `modules3` |

## Deviations from Plan

- The Local refusal needed the configuration chooser during task 2. RM2 and RM9 therefore passed on first use of that chooser and the existing scrollable question. Task 3 used the missing saved result as its failing unit test and committed it with its fix because the hook requires passing unit tests. The fault tests independently proved both scenarios.
- The new final action changed where End lands. MV1-none and MV3 now use End then Up. The registered command and displayed command already accepted the new action through their existing paths.
- The user-scope fixture now checks the actual plugin key in each declared file. The larger RM9 screens initially reported stale frames. The pin confirmed that the keys were at the scroll limit. The replay now requires unchanged cells there on both sides. No comparison allowance was added.
- Followed the handoff's worker limit and split the final TUI and typed runs. The earlier tracer ran the combined command twice. The orchestrator owns the merge check and progress files.

## Decisions to revisit

| Choice | Alternative | Cost of changing later |
| --- | --- | --- |
| Let a change in dependents alone proceed | Ask again | Add the dependent set to the lock comparison and change RM5-warns |
| Wait for the preview before showing the question | Open an empty question immediately | Add loading, cancellation and late-read states |
| Explain each retained name | Show only names as in the pin | Remove the seeded reasons and change narrow rows and RM2 |
| Name apply as the point when plugins are disabled | Use the pin's next-load claim | Pi would need different load behavior for that claim to be true |
| Give each blocked plugin its own row | Combine all refusals | Rework wrapping and the multi-plugin tests |
| Read dependents again after saving | Reuse the preview | Save one scope read but lose additions and removals during confirmation |
| Follow the saved deletion when the name reappears | Keep the page for the new record | Change navigation tests and decide how to distinguish the replacement |

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next plan

06-07 covers retry, partial results, dependency retention, unreadable catalogs and late results. The command supplies `RemoveFact` only after saving. The browser carries `removedRecord` separately from its text.

## Self-Check: PASSED

All 46 changed files exist. All six task commits are ancestors of HEAD. The coverage classifier found three automated passes and no errors.
