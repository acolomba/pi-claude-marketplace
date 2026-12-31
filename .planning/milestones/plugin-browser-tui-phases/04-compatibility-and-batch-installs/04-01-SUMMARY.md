---
phase: 04-compatibility-and-batch-installs
plan: "01"
subsystem: ui
tags: [tui, browser, tui-compare, install, evidence]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "Fetch, Messages, Retry and the comparison with the pin"
provides:
  - "scripts/tui-unshipped.mjs, the one list of controls that the pin has and Pi does not have yet"
  - "installOutcome, which tells the ends of a typed install apart by status and reasons"
  - "Info with the reason in the place of the form after an install that finds the plugin unavailable"
  - "04-CASES.md with the rules, the cases and the owners of all 53 inventory rows"
affects: [plugin-browser, tui-compare, 04, 05, 06, 07, 08]
actuals:
  tokens: 29441
  tasks: 3
  commits: 3
plan_head_before: 306ba4b0a449092831b7e2969d84a41a947624e0
plan_head_after: 4f7d52baedfbc168d7c0a73f28fc3eacf5d67877
tech-stack:
  added: []
  patterns:
    - "A rule of the comparison asks for a control by name and ends when its entry is deleted"
    - "Only installResult judges the row of an install"
key-files:
  created:
    - scripts/tui-unshipped.mjs
    - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
    - test/edge/browser/install-outcome.test.ts
    - features/step_definitions/plugin/compatibility.steps.ts
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
  modified:
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/tui/install-results.feature
    - features/lib/plugin-picker.ts
    - test/architecture/plugin-picker.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - docs/interactive-tui-harness.md
    - .fallowrc.json
key-decisions:
  - "A list of named controls replaces the phase numbers of the comparison"
  - "The rows of a missing control stand in the list, not in the tools"
  - "Info takes the place of the form after an install that finds the plugin unavailable"
requirements-completed: []
coverage:
  - id: D1
    description: "The comparison and the scenarios on the pin are green again, and no rule reads a phase number."
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs, all 223 cases at two sizes"
        status: pass
      - kind: other
        ref: "scripts/tui-compare.mjs --self-test; scripts/tui-scenarios.mjs"
        status: pass
    human_judgment: false
  - id: D2
    description: "An install that finds its plugin unavailable installs nothing, shows Info with the reason and offers no Retry."
    requirement: PBL-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature (J9-broken)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/install-outcome.test.ts, test/edge/browser/plugin-browser.test.ts, test/edge/handlers/plugin/browse.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The browser never reports a plugin as installed when its typed row says something else."
    requirement: PBL-01
    verification:
      - kind: unit
        ref: "test/edge/browser/install-outcome.test.ts"
        status: pass
    human_judgment: true
    rationale: "It is a prohibition. 04-CASES.md says where to look."
duration: 65min
completed: 2026-12-25
status: complete
---

# Phase 4 Plan 1: Named Controls and the Ends of an Install Summary

**The comparison follows a list of named controls instead of the phase number. An install that finds its plugin unavailable now shows Info with the reason and offers no Retry.**

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1. The list of missing controls | `d29528dc9` | test(browser): name the controls that the comparison leaves out |
| 2. The scenarios on the pin and the case record | `a67890c20` | test(browser): replay every scenario on the pin again |
| 3. The ends of a typed install | `4f7d52bae` | feat(browser): show why a plugin turned out unavailable |

## Red results

| Check | Result |
| --- | --- |
| Comparison of I1, X1-fetch and D6 at 60x20 | All fail in the first step, row 6, column 5: the pin has `[`, Pi has the mark of the plugin. `/var/tmp/pbt/pi-tui-compare-9tjcDo` |
| `tui-compare.mjs --self-test` | 43 of 44. "a wrong reason of a failure changes the comparison" fails |
| J9-broken before the change in production | Fails at step 11, the rows after the install. The page of the plugin stands there with `⊘ A plugin operation has failed.  ● gits [project]   ⊘ app (unavailable) {malformed mcp}`. `/var/tmp/pbt/0401-j9-red.log` |
| J9-broken with the fault `wrong reason` | Fails at step 11 under both MCP implementations: `⊘ source missing` in the place of `⊘ malformed mcp`. `/var/tmp/pbt/browser-selected.3GWMqd` |
| An entry without a rule, and rules without their entry | The two-way self-test fails for each. The list was put back |

## Green results

All runs of this table are on the tree of `4f7d52bae`.

| Check | Result |
| --- | --- |
| Comparison of all 223 cases at the first size and at 60x20 | Exit 0 in four runs, 448 cells. `/var/tmp/pbt/pi-tui-compare-{dguMTX,Fgm0Xt,t5Nbof,MnNIvx}`. They hold I1, X1-fetch, D6 and M3 at both sizes |
| `tui-compare.mjs --self-test` | Exit 0, 46 of 46 |
| Search for `context.phase`, `currentPhase` and `due` in the tools | No hit |
| `tui-scenarios.mjs` | Exit 0, 173 of 173 on the pin |
| `test/architecture/plugin-picker.test.ts` | Exit 0, 132 of 132 |
| Direct coverage of `install-outcome`, `plugin-browser` and `browse` | Exit 0 for each, 100% |
| `install-results.feature`, `install.feature` and `retry.feature`, adapter profile | Exit 0, 29 scenarios, 797 steps |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, adapter 235, builtin 7 |
| `npm run test:modules` | Exit 0. Its reporter prints no count |
| Hook of each commit, with `check:commit` | Passed |

`npm run check:merge` was not run here. The orchestrator runs it.

## Deviations from Plan

1. **[Rule 3 - Blocking] `.fallowrc.json` names the new script.** fallow reported `scripts/tui-unshipped.mjs` as an unused file, so `supportEntry` has it, like the other scripts of the harness. In `d29528dc9`.
2. **[Rule 3 - Blocking] J9-broken has the tag `@mcp` and runs under both MCP implementations.** `check:features` asks for a tag on a scenario that names MCP servers. A tagged case has a row in both profiles, so the ledger has 242 rows and not 241, and the audit says `builtin: 7` and not `builtin: 6`. The verify text of the next seven plans still names 6. In `4f7d52bae`.
3. **Settings descriptions are matched exactly.** The comparison took any second row of a hidden setting before. It now takes only the rows in the list, which is stricter. In `d29528dc9`.
4. **The fault `wrong reason` has a second text.** It knew only `lock held`. It now also changes `malformed mcp` in Info, and it still fails where it finds neither. X12-lock was run again with it, red and green. In `4f7d52bae`.
5. **The harness document names 3,578 folders for the full comparison.** The new case adds 16. In `4f7d52bae`.

The full comparison ran twice: once after the conversion of the tools (446 cells) and once on the final tree. No terminal was slow, and no case had to run again.

## Known Stubs

None. The row `partially-available` still ends in the text of its command, as the plan says. The next plan adds Partial and its sentence.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-04-01: the two-way self-test, the mutation runs with an empty list, and the empty list outside the milestone are in place. T-04-02: `installOutcome` gets only the status and the reasons of the row.

## Decisions to revisit

| Choice | Alternative | What a later change costs |
| --- | --- | --- |
| A list of named controls decides what the comparison leaves out | Number each rule by its plan | Each rule needs a number, and a new phase can turn all of them off at once again |
| The rows of a control stand in the list | Two copies, one in each tool | Move them back into two files, and add a check that the copies agree |
| Info takes the place of the form after an unavailable install | The page of the plugin, as after other failures | One branch in `showResult`, one scenario and three unit tests |
| J9-broken counts under both MCP implementations | Record it for pi-mcp-adapter alone, although it runs under both | One name in `profilesOf` and one row in the ledger |
| Other lines of the command follow the sentence, such as a warning or a failed dependency | Only the sentence | One line in `installResult` and one unit test |
| The type `partial` keeps its omissions in a fixed order | The order of the row | One line in `installOutcome` |

## Self-Check: PASSED

All files of the lists above exist. The three commits are ancestors of `HEAD`, and `git rev-list` counts three. The report folders of the table exist.
