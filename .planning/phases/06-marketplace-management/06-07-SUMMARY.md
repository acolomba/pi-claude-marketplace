---
phase: 06-marketplace-management
plan: "07"
subsystem: ui
tags: [tui, marketplace, removal, dependencies, retry]
requires:
  - phase: 06-marketplace-management
    provides: "Shared removal preview, locked cascade check and confirmation from 06-06"
provides:
  - "Dependency retention and broken catalog explanations"
  - "Scoped page and filter cleanup, including late results"
  - "Fresh confirmation on Retry and details after partial removal"
affects: [plugin-browser, marketplace-remove, tui-compare, 06-08]
tech-stack:
  added: []
  patterns:
    - "Read a new removal expectation after refreshing the message target"
    - "Keep a surviving scope's plugin page without transferring confirmation"
key-files:
  created: []
  modified:
    - .planning/phases/06-marketplace-management/06-CASES.md
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/market-command.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/market-removal-text.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/removal-plan.ts
    - features/plugin/tui/remove-marketplace.feature
    - features/step_definitions/plugin/picker-marketplace.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/browser-list.test.ts
    - test/edge/browser/market-outcome.test.ts
    - test/edge/browser/market-removal-text.test.ts
    - test/edge/browser/open-pages.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/orchestrators/marketplace/removal-plan.test.ts
    - test/orchestrators/marketplace/remove.test.ts
key-decisions:
  - "An optional holder lookup can warn without blocking the removal."
  - "Retry checks the current declaration and asks a new question with Cancel selected."
  - "A surviving offer keeps a plugin page, while a scoped form closes."
requirements-completed: []
actuals:
  tokens: 537579
  tasks: 3
  commits: 4
plan_head_before: 2e129ac2f52fbb8f7a0c8fd119260bf9a8ed9818
plan_head_after: d5d979c765c3e6668769a79076ae06a6a8030984
coverage:
  - id: D1
    description: "The question and saved result distinguish unused dependencies, needed dependencies and unreadable catalogs."
    requirement: PBM-06
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/remove.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature (RM3, RM4, RM7-refused, RM7-goes)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Removal clears obsolete pages, checks and filters while respecting the surviving scope and the current tab."
    requirement: PBM-06
    verification:
      - kind: unit
        ref: "test/edge/browser/open-pages.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature (RM8, RM8-twin, RM8-left)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Retry asks again on current records. Partial and late results report what happened and preserve reload."
    requirement: PBM-06
    verification:
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature (RM10, RM10-part, RM10-closed)"
        status: pass
    human_judgment: false
duration: 58 min
completed: 2026-12-28
status: complete
---

# Phase 6 Plan 7: Marketplace retention and Retry Summary

**The browser explains which plugins keep a marketplace, asks again on Retry and names both successful and failed uninstalls.**

## Accomplishments

- The removal question explains why a dependency stays and why a record with no declaration can remain. It blocks an unreadable dependency check only when the command needs it. Six command fixtures check agreement with the preview.
- The last record of a marketplace takes its filter and checks with it. A late removal leaves the current tab selected and closes obsolete pages. A plugin offered by the other scope gets a fresh inspection without carrying over an earlier confirmation.
- Retry reads the current record and opens the question with Cancel selected. A partial failure names each group, preserves causes and requests reload after successful uninstalls. Closing the browser leaves the command running and its result available to the next browser.

## Performance

Started at 08:25 UTC on 2026-12-28. The three tasks took 58 minutes and changed 25 files. The token estimate uses the diff, selected file reads and verification reports. PBM-06 also belongs to 06-08 and remains open for that plan.

## Task commits

| Task | Commit | Title |
| --- | --- | --- |
| 1 | `832f13db8` | test(browser): cover retained and unused marketplace dependencies |
| 1 | `53e4fa3e8` | feat(browser): explain why a dependency keeps its marketplace |
| 2 | `ec4ca4149` | feat(browser): match removal checks and retire pages of gone records |
| 3 | `d5d979c76` | feat(browser): ask again on removal retry and report partial failures |

## Verification

Reports are under `/var/tmp/pbt/0607/`. The failing TAP commands, results and semantic checks are in `.gsd/tdd-evidence/06-07/{1,2,3}.json`. Each targeted test exited 1 and its gate returned `RED_EVIDENCE_OK`.

| Task | Red result | Green result |
| --- | --- | --- |
| 1 | `red1` showed a removed marketplace despite a retained record in RM4. The saved-result test expected the declaration and holder. | `pi1d` passed 68 scenarios and 978 steps. `pitracer` repeated the run. The fault test independently caught a missing unused dependency in RM3. |
| 2 | `red2b` showed a blocked optional read, an obsolete filter after re-adding the name and a missing page refresh. The preview test expected a warning about one@spare. | `pi2f` passed 51 scenarios and 1,131 steps. `cmp2` matched 48 transitions in two cases. `cmd2h` passed 83 command tests. |
| 3 | `red3pin` passed RM10. The adapter on the same scenario lacked the Retry pointer and the partial result lacked both groups in `red3b`. A changed preview had `mayRetry: false`. `twinRed` showed the lost page of a plugin still offered elsewhere. | `pi3c` passed three scenarios and 90 steps. `twinGreen` passed 27 page tests. `e3/red.log` caught all 11 injected faults at the intended assertions, including RM6. `e3/green.log` passed 11 cases and 292 steps. |

All checks in the following table exited 0.

| Check | Result | Report |
| --- | --- | --- |
| `npm run test:coverage:direct` for the task lists | Four, six and five complete source-test pairs. Rechecked the open-pages pair after flattening its conditional. | `cov1end`, `cov2end`, `cov3end`, `cov2e` |
| `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/marketplace/remove.test.ts` | 83 passed. The command source is unchanged. | `cmd1final`, `ready3` |
| `npm run test:cucumber:profile -- --profile adapter` on browser and typed removal, then browser removal, marketplaces, filters and add | 76 scenarios and 1,185 steps, then 54 scenarios and 1,221 steps | `pi1end`, `pi2end` |
| `node scripts/tui-scenarios.mjs` with the two RM8 titles and then all titles | Two and 275 passed | `pin2end`, `pin3f` |
| `npm run test:cucumber:profile -- --profile adapter --parallel 4 features/plugin/tui` | 466 scenarios and 10,501 steps | `adapter3`, `adapter3final` |
| `npm run test:tui` and `node scripts/tui-compare.mjs --self-test` | Both themes and 39 self-tests passed. The deliberately altered comparison failed as expected. | `tui3f`, `self3f` |
| `node scripts/tui-compare.mjs --case` split over four shards | All 30 folders matched, 552 transitions | `cmp3f` and `/var/tmp/pbt/shard-p6-07-final-*.log` |
| All visual cases at 60×20 | 454 cases, 455 folders including a resize, 7,908 matching transitions | `all60final` and `/var/tmp/pbt/shard-p6-07-final60-*.log` |
| `node scripts/tui-browser-cases.mjs` with `--test-audit` and `--audit-cases` | Six tests passed. The 487 rows cover 466 adapter scenarios with 9,103 recorded steps and 21 builtin scenarios with 377 steps. | `auditEnd`, `ready3` |
| `npm run test:modules` | 545 module files. The existing HTTP hook test emitted its Node TLS warning. | `modules3` |
| TypeScript, ESLint, feature checks, Fallow, pre-commit checks | Passed | `type3e`, `lint3e`, `features3`, `fall3e`, `green3` |

## Deviations from Plan

- RM3 already showed the unused dependency once the fixture had saved data. Its fault proof verifies the missing line. RM7-refused, RM8-twin and RM10-closed also worked before their respective changes. The failing unit tests went into the same commits as their fixes to satisfy the hooks.
- Added the six parity fixtures to the command's test file. The command and handler already supplied the facts and reload flag the browser needed. A new step at the end of `picker-marketplace.steps.ts` checks that a whole marketplace's data folder is gone while another marketplace still has data. The existing uninstall step requires that folder to exist.
- Review after task 2 found that a surviving offer in another scope lost its page. Task 3 adds the regression test and fix. It also isolates the removal target check in `removeAgain` to keep `retrySelection` within the complexity limit.
- The handoff caps Cucumber at four workers. The two focused commands used two workers each. The orchestrator owns the shared progress files and the merge gate.

## Decisions to revisit

| Choice | Alternative | Cost to change |
| --- | --- | --- |
| Say "Removed the declaration of tools" when a dependency keeps the record. | Use the typed command's "removed" for the record too. | Change one result and its RM4 assertions. |
| Offer Retry after a refusal because it only asks. | Hide it until the holder goes. | Add a live dependency check to message actions and cover the race. |
| Leave an unused dependency of another marketplace unnamed, as the command leaves it installed. | Offer Prune. | Add an action and a separate confirmation with its own tests. |
| Keep a page's text after an outside removal. | Close the page immediately on refresh. | Change refresh and navigation tests for all affected pages. |
| Explain that apply will reinstall what went if the configuration still declares the marketplace. | Omit this consequence. | Change the failure details and RM10-part. |
| For an undeclared record, offer Remove when something can go and otherwise explain what keeps it. | Always hide Remove for undeclared records. | Change one preview rule, two texts and RM4. |
| Hold the first locked configuration read before any change. | Pause between writes. | Supply a filesystem test double with a new synchronization point. |
| Renew a plugin page from a surviving scope, discarding stale offers and any scoped confirmation. | Close the plugin page as well. | Change the page filter and its twin tests. |
| Compare the common part of RM10-closed through close. Pi verifies completion and reopening. | Teach the pin to preserve a command across browsers. | Add session state to the comparison fixture and its replay tests. |

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next plan

The controls need no additional comparison allowance. Keep the 487 evidence rows and the 454 visual routes in view when adding the final navigation cases. The modified RM6 question now carries the Retry pointer.

## Self-Check: PASSED

All four task commits are ancestors of HEAD. All 25 changed files and this summary exist. The coverage classifier accepted all three deliverables. The ledger has no stale entries, the typed removal command is unchanged and both comparison matrices match every planned transition.
