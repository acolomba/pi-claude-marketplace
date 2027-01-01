---
phase: 04-compatibility-and-batch-installs
plan: "06"
subsystem: ui
tags: [tui, browser, batch, install, partial, dependencies, messages, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "The form of the checked plugins, one typed install for each, and the list behind it (04-04, 04-05)"
provides:
  - "memberLines: a line in Messages for each plugin of a batch that was not simply installed"
  - "A batch that installed nothing keeps its form while a plugin is left"
  - "checkTarget lets a record of a dependency pass, so a checked dependency becomes explicit"
  - "A result names a dependency with the parts that it lost, and the cause of one that failed"
affects: [plugin-browser, tui-compare, 04-07]
actuals:
  tokens: 19219
  tasks: 3
  commits: 3
plan_head_before: 3e57061aa96af4bb3afde88c197c64bc31083f63
plan_head_after: 88ed326b24cfbf6516b644e00f5820b56086b74e
tech-stack:
  added: []
  patterns:
    - "Each member of a batch ends as a BatchEnd with its kind, its reason and its lines. Headline, message, page and checks all read it"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/install-results.feature
    - features/step_definitions/plugin/installation.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - test/edge/browser/batch.test.ts
    - test/edge/browser/install-outcome.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
key-decisions:
  - "A plugin that the target scope has for any other reason than a dependency counts as already installed, also when another Pi installed it"
  - "The cause of a dependency that failed stands below the headline of the plugin that needs it"
  - "The check before each install of a batch accepts a marketplace that the same batch just declared, also in a scope that had it"
requirements-completed: []
coverage:
  - id: D1
    description: "The result of a batch accounts for every plugin, and Messages says why each one was left out."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature (U4-fail, U7-mixed, U9-none, U10-names, U13-message)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/batch.test.ts, and the batch of five outcomes in test/edge/browser/plugin-browser.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A batch that installed nothing leaves the user on its form with all choices kept."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature (U8-partial)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, a batch that ends for a user on the form, another row and a tab"
        status: pass
    human_judgment: false
  - id: D3
    description: "Consent for one plugin never covers another one whose content nobody knew."
    requirement: PBL-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature (U11-known, U18-one)"
        status: pass
    human_judgment: true
    rationale: "The plan marks both prohibitions for judgment. 04-CASES.md says where to look."
  - id: D4
    description: "A checked dependency stays after a Prune, and a dependency without some parts is named with them."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature (U12-dependency), features/plugin/tui/install-results.feature (U14-omits)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts, a dependency that the user installs"
        status: pass
    human_judgment: false
duration: 70min
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 6: Batch Results Summary

**After an install of several plugins, the headline accounts for every plugin and Messages has a line with the reason for each one that was left out. A dependency that is also checked becomes an explicit installation.**

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1. A mixed batch, from the form to its message | `1c0024ce0` | feat(browser): say what happened to each plugin of an installation |
| 2. Consent for each plugin, and dependencies | `4c67ff59f` | feat(browser): install a checked dependency and name what one loses |
| 3. Cases, faults and records | `88ed326b2` | test(browser): compare the results of an installation of several plugins |

## Red results

Logs are under `/var/tmp/pbt/0406`.

| Check | Result |
| --- | --- |
| `install-many.feature` in Pi before the change | Exit 1, 4 of 12 fail. U8 and U10 fail because the form closed. U7 and U4 failed only for a wrong status word in my expected rows. `red1.txt` |
| The form closes after a batch that installed nothing | U8 fails, `mut-u8-close.txt` |
| The check does not know a marketplace that the batch declared in the same scope | U8 fails, `mut-u8-declared.txt` |
| The headline has no group of unavailable plugins | U7 fails, `mut-u7-group.txt` |
| The run stops after the first failure | U4 fails, `mut-u4-stop.txt` |
| The download runs inside the typed install | U18 fails, `mut-u18-inside.txt` |
| A dependency that is installed is refused | U12 fails, `mut-u12-skip.txt` |
| Every member gets `--partial` | U11 fails, `mut-u11-all.txt` |
| A dependency is named without its omissions | U14 fails, `mut-u14-omits.txt` |
| Every case with its recorded fault | Exit 1: 274 of 274 fail with pi-mcp-adapter and 19 of 19 with the built-in MCP, each at its named step. `/var/tmp/pbt/browser-cases.JfBSpp` |

U7, U9, U13 and U18 passed before this plan, through the rules of 04-04 and 04-05. U4 did too, apart from my row error. U9 and U13 have no changed code against them, only their recorded faults. U11, U12 and U14 did not run before the code was written, so only the changed code shows that they test something.

## Green results

Production code did not change after `4c67ff59f`.

| Check | Result |
| --- | --- |
| Direct coverage of `batch`, `install-outcome`, `install-form`, `plugin-browser`, `browser-session` and `browse` | Exit 0, 100% |
| `install-many` and `messages` features, adapter profile (task 1) | Exit 0, 25 scenarios |
| `install-many`, `install-results` and `install-partial` features, adapter profile (task 2) | Exit 0, 39 scenarios |
| `features/plugin/tui`, adapter and builtin profile | Exit 0, 274 and 19 scenarios |
| The five shared scenarios on the pin | Exit 0, 5 of 5 |
| `tui-scenarios.mjs` | Exit 0, 199 of 199 on the pin |
| `tui-compare.mjs --self-test` | Exit 0, 41 of 41 |
| Comparison of all 262 cases at the first size and at 60x20 | Exit 0 in eight runs, 524 cells and two more of the second run of K10-refuse. `pi-tui-compare-{VwK0Ba,rHKSiN,AD98c2,BI54uh,oHLpWH,XIaPWj,bPxZFs,SxmAAA}` |
| U7, U8, U9, U10, U12 and U13 in 16 folders each | Exit 0 in seven runs, 96 cells. `pi-tui-compare-{2qvO5t,7391FT,DPrSBg,ggnuV2,Ub5Vn0,ukpk5R,YL5nR3}` |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, adapter 274, builtin 19 |
| `npm run test:tui` | Exit 0, 2 of 2 |
| `npm run test:modules` | Exit 0 on `88ed326b2` |

`npm run check:merge` was not run here. The orchestrator runs it.

## Deviations from Plan

1. **[Rule 1 - Bug] A batch into Local installed only one plugin of a marketplace.** U8 found it. The first install declares the marketplace in Local, and the check before the second one then said `The marketplace changed.` Now `OfferCheck.isAdded` is set after every install of the same batch, not only when the marketplace came from the other scope. The check still refuses another source, and a Base install while only Local declares the marketplace.
2. **`browser-session.ts` changed**, which is not in the file list. A message keeps the one plugin that a batch installed, so that `Open plugin` can open it.
3. **`installation.steps.ts` has a new step**, which is not in the file list. It reads the provenance of a record for U12.
4. **`install-form.ts`, its test and `tui-reference.mjs` did not change.** Nothing in them had to.
5. **All ten cases have a route**, because the audit wants one for each scenario. U4, U11, U14 and U18 end before the install. U12 has its whole install on both sides.
6. **Three faults differ from the plan.** `wrong total` changes only the count of the tab, which these steps do not read, so U7 and U10 have the new fault `lost names`. `wrong reason` and `forged action` got a second form for a batch.
7. **The totals differ from the plan**, because the starting point was higher: 262 cases, 274 and 19 scenarios, 293 ledger rows. Fifteen rows are new, five of them for scenarios that name an MCP server and also run under the built-in MCP. No other row changed.
8. **The page above the form has no test of its own.** While a batch runs, the form refuses to open one. The test has the user on another row of the form and on another tab.
9. `Open plugin` of U4 shows because exactly one plugin was installed, as the plan says.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-04-20: `planBatch` gives `--partial` by the status at the press. U11 proves it on disk and in the shown commands. T-04-21: the result names the dependency with its omissions. **The form cannot know them**, because an offer names only the parts of its own plugin. T-04-22: a unit test has a cause with a password, and the message shows `***`. T-04-23: only the provenance `dependency` in the target scope passes, the check of the marketplace still applies, and the typed command decides again under its lock. T-04-SC: no package was installed.

The check of deviation 1 lets one more case through: a declaration in the target scope that changed after the press. It holds only after this batch installed a plugin of that marketplace, and only for the same source.

## Decisions to revisit

| Choice | Alternative | What a later change costs |
| --- | --- | --- |
| The words of the lines in Messages. The prototype has only the headline | Other words | `memberLines` and the expected texts |
| A remote plugin runs without `--partial` even when the box is checked | Install it and name the omissions afterwards | One condition in `planBatch`, and U11 |
| A failure that a dependency causes keeps its general sentence, because the typed row does not say that Partial is missing | A reason of its own in the typed command | The typed command and its texts |
| All omissions of a batch stand in Messages, not in the headline | Add them to the headline | `batchText` |
| After a failure of one checked plugin its list shows, as after a single install | Keep the form, as the prototype does | `keepsBatch` |
| A plugin that another Pi installed in the meantime counts as already installed | Count it as failed | `installOutcome` |
| A dependency that lacks parts and came in during the same batch is named as needing Partial, but loses its check, because it is installed now | Keep it checked | `arrivals` in `selection.ts`, and a box on an installed row |
| A plugin that was skipped shows the text of its command, such as an added declaration | Always say `already installed.` | One line in `memberLines` |
| The headline of a batch does not point to Messages, as on the prototype | Add `See Messages.` when a line stands there | The pointer rule in `notice-rows.ts`, which today follows Retry, and several expected texts |

## Notes for the next plans

- `takenBy` is gone. `installedBy` and `uncheckedBy` in `batch.ts` replace it, and `batchText` also takes the scope.
- Retry can take the members whose `BatchEnd.kind` is `failed`. `Message.installed` is set when exactly one plugin was installed.
- `BrowserResult.outcome` has the new kind `already installed`.

## Self-Check: PASSED

All files of the lists above exist. The three commits are ancestors of `HEAD`, and `git rev-list` counts three before this summary. The report folders of the tables exist.
