---
phase: 05-installed-plugin-management
plan: "06"
subsystem: ui
tags: [tui, browser, update, bulk, partial, tui-compare]
requires:
  - phase: 05-installed-plugin-management
    provides: "`updateOutcome`, `failureOf`, the form of an update and the comparison without a rule for the page of an installed plugin (plans 05-03 to 05-05)"
provides:
  - "`Update plugins` on Installed (`Actions ^A`) and on the page of a marketplace, as one typed command"
  - "`bulkReport` and `bulkText`, which put each target of a command in one place"
  - "`UpdateProgress`, the events of a running update for a caller that asks for them"
affects: [plugin-browser, update, tui-compare, 05]
actuals:
  tokens: 48646
  tasks: 3
  commits: 3
plan_head_before: bf6c4db188e45da9922524d3cffc3680c3ecbee7
plan_head_after: c72f13db20f5592e11b207f3fe8e8e4eee37e38d
tech-stack:
  added: []
  patterns:
    - "A command on several plugins reports its targets before the first one, so a caller can name what it never reached"
    - "Rows and events that do not fit together give the text of the command as an error"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
    - test/edge/browser/bulk-outcome.test.ts
    - features/plugin/tui/bulk.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "The result groups the plugins that stayed by their cause, and the message has a line for each plugin"
  - "A failed sync goes on ending the command, and the plugins that it never reached stand under `Not started`"
  - "Partial is general consent for an update of several plugins, so the command gets no offer to compare"
requirements-completed: []
coverage:
  - id: D1
    description: "`Update plugins` on Installed and on the page of a marketplace runs one command for the chosen scopes and `All` or `Local only`, and changes nothing else."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (B1-actions, B2-installed, B3-market, B4-local)"
        status: pass
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs, B2-installed in all 16 folders and the others at the default size and 60x20"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts (an update of … gets its exact words and no shown offer)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The result names or counts every plugin that did not move, by its cause, and the message has the reason for each."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (B2-installed, B5-causes)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/bulk-outcome.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A command that stops early names the plugins that it never reached, and their files stay as they were."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (B6-stopped)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts (the events of each end)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The work row says how far the command is."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (B2-count)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The typed update behaves as before."
    requirement: PBL-07
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts (each run with and without a follower) and test/edge/handlers/plugin/update.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/update.feature and features/plugin/update-dependencies.feature, both unchanged"
        status: pass
    human_judgment: false
  - id: D6
    description: "An update with nothing to do says so and asks for no reload."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (B7-none)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The names of the groups tell a user what happened and what to do."
    requirement: PBL-07
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Prohibitions that a person must judge\""
        status: unknown
    human_judgment: true
    rationale: "A result with several groups can take two rows and names three plugins of each group. A person has to judge whether it reads well."
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 6: Update of Several Plugins Summary

**`Update plugins` updates the plugins of the chosen scopes or of one marketplace with one command. Its result names every plugin that stayed as it was by the cause, also when the command stopped early.**

## Commits

| Commit | Title |
| --- | --- |
| `de58a134e` | feat(browser): add Update plugins |
| `8e2871fa0` | feat(browser): name what a bulk update left behind |
| `c72f13db2` | test(browser): compare the update of several plugins |

## Red before the change

| What | Result |
| --- | --- |
| B1-actions, B2-installed | Exit 1, 2 of 2 failed, because Installed had no `Actions ^A`. `/var/tmp/pbt/0506/red1.log` |
| B2-count, B5-causes, B6-stopped | Exit 1, 3 of 3 failed: at `Updating ghp@gits: 1 of 2 done`, at the groups, and at `Not started`. `/var/tmp/pbt/0506/red2.log` |
| B3-market, B4-local, B7-none | **No red run.** They were written after the code of the forms and passed at once in Pi. Their proof is the fault run |
| Faults | `0506/rec2`: 21 of 21 faults failed at their step, for the 8 new cases and for 13 cases whose rows changed. `0506/moved2`: 14 more, for the other cases with the page of a marketplace or `Plugin actions` and for four cases with the fault `lost names`. Every clean run passed |

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the changed source and test pairs | 0 each | 100% |
| `bulk.feature`, adapter | 0 | 8 scenarios passed. `0506/g10.log` |
| `bulk.feature`, the update form, and both features of the typed update | 0 | 80 scenarios passed. `0506/g7.log` |
| Both features of the typed update against `e7e6c9c74` | 0 | No difference |
| `tui-scenarios.mjs` on the pin | 0 | 221 passed |
| The 25 folders that the plan names | 0 | 23 matched at first. B3-market and B7-none at 60x20 matched after a change of their routes, see deviation 5. `shard-t25-*.log`, `shard-t25d-*.log` |
| All cases at the default size and at 60x20 | 0 in four parts | 680 names asked, 682 of 682 folders matched. `/var/tmp/pbt/shard-full-{0..3}.log` |
| `tui-compare.mjs --self-test` | 0 | 38 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 352, builtin 20, ledger 372 rows |
| ESLint, `npm run fallow`, `tsc`, `check:features`, Prettier | 0 each | clean, also in the commit hook |
| `npm run test:modules` | 0 | passed |

`npm run check` and `npm run check:merge` were not run here.

## Deviations from Plan

1. **The ledger has 372 rows and the builtin profile has 20, not 371 and 19.** U38-moved runs in both profiles since plan 05-04. The self-test has 38 tests and not 39, because the test of `offersFetch` went with that rule.
2. **The types of the events stand in `update-preflight.ts`**, beside the options of the command. `failureOf` moved from `browse.ts` to `change-outcome.ts`, because two modules need it now. `browser-session.ts` and `open-pages.ts` changed too. `shown-command.ts` needed no change.
3. **The groups follow the order of the group table of the plan**, with `No longer offered` before `Held`. The text of B5 in the plan has them the other way round.
4. **[Rule 1] A bulk error on two rows lost `See Messages.`** The rule for long results leaves the pointer out. The sentence now stands in the text of the notice.
5. **B3-market and B7-none click on `Update plugins`.** The long source of the fixture gives the page of a marketplace the row `Info` at 60x20, so `Down` lands elsewhere there. X6-market does the same.
6. **B7-none does not open the message.** In Pi it has `Open marketplace`, and on the pin it has not. `05-CASES.md` has this as a reviewed difference.
7. **The feature is called `Plugin TUI bulk`**, because the check of the features wants the title of the path.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The form of a marketplace opens on `Configurations`, as on the prototype | On `Update` | Small: one mark, the scenario and the words of the pin |
| A plugin that is not offered any more is named and is no error in a bulk update | An error, as for one plugin | Small: one list in `bulkText` |
| A failed sync shows its marketplace under `Failed` and its plugins under `Not started` | All of them under `Failed` | Small: `bulkReport` and B6-stopped |
| The result has names without marketplace and scope, also twice for two scopes, and the message has them complete | Complete everywhere | Small, but the result gets longer |
| The command goes on stopping at a failed sync | Go on with the next marketplace | Large: it changes the typed command |
| The lines of the message follow the rows of the command | The order of the groups | Small |
| Notices of the command stand only in the message | Also in the result | Small |
| A skipped row with a reason that the browser does not know stands under `Failed` | A group of its own | Small |
| A result where a held plugin is the only problem is an error | No error, as for a plugin that is not offered any more | Small: the same list |
| A command without a readable report goes back to the row that opened the form | The form stays open | Small: `keepsForm` |

## Known Stubs

None.

## Weak proofs

- B3-market, B4-local and B7-none have no red run.
- An error that the command throws in the middle, and a failure while files are replaced, have unit tests alone.
- `R14-long` failed in 2 of 3 fault runs at the page of `app` with `{unparseable}`, and passed in every clean run. Its scenario holds the catalog of `tools` with a pipe, `readDependents` reads the same catalog for the eleven other plugins, and a pipe serves one reader. This is a fault of the test, and plan 05-03 saw it too. It is not repaired here.

## What a person must judge

- Whether the names of the groups are clear, above all `Content left out` beside `Needs Partial`, and `Disabled, not installed` (D7).
- Whether three names and `and N more` are enough in the result.

## Next plan

- 05-07 adds `Reinstall plugins` and `Prune unused dependencies` below `Update plugins`. `BulkChange`, `leadText` and `idleText` know only the update. The reinstall command has no events yet.
- 05-08 can offer Retry for `Failed` and `Not started`. A selection without a plugin offers nothing now, and the message does not keep the report.
- 05-09: README and the manual do not name `Update plugins` yet.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the three commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D7 waits for a person.
