---
phase: 06-marketplace-management
plan: "02"
subsystem: ui
tags: [tui, browser, marketplace, text-editor, retry, tui-compare, evidence]
requires:
  - phase: 06-marketplace-management
    provides: "The way of a marketplace command to its handler, market-outcome, leaveOut and 06-CASES.md, from plan 01"
provides:
  - "Add marketplace on Marketplaces: a form with Source, Scope and Configuration"
  - "AddHandler, which takes the source as a value beside its arguments"
  - "SearchEditor with the rules of a search or of a source, over one table of shared keys"
  - "shownSource, which hides a password or token of a source in every shown text"
  - "Retry of a failed Add, by the hash of its source and the configuration that it names"
  - "The fixture field published: folders with a marketplace that no scope has"
affects: [plugin-browser, tui-compare, 06]
actuals:
  tokens: 50311
  tasks: 3
  commits: 3
plan_head_before: 9dba27af2742c6a411aa5794b5be58d72b232a24
plan_head_after: 0a5d98e47045d1b654febfaa7ded3df947951e6b
tech-stack:
  added: []
  patterns:
    - "A form can have a text field as its first item. One getter says which editor has the keyboard"
    - "A text that can hold a credential goes to its handler as a value and to the screen through shownSource"
    - "A question of a form uses say, which leaves no message"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/market-forms.ts
    - features/plugin/tui/add-marketplace.feature
    - test/edge/browser/market-forms.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/footer-hints.ts
    - extensions/pi-claude-marketplace/edge/browser/market-command.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - extensions/pi-claude-marketplace/edge/browser/text-editor.ts
    - extensions/pi-claude-marketplace/edge/handlers/marketplace/add.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-case-audit.mjs
    - scripts/tui-unshipped.mjs
    - scripts/tui-browser-evidence.json
    - docs/interactive-tui-harness.md
key-decisions:
  - "The question for a source is no message"
  - "The source goes to its handler as a value beside the arguments, and never as command text"
  - "Retry of an Add ends when the configuration that it names declares its source, whatever the record is called"
requirements-completed: []
coverage:
  - id: D1
    description: "Add marketplace opens a form, and a typed source reaches the command as one value. The new record shows with the marker, and its plugins show in Browse."
    requirement: PBM-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/add-marketplace.feature (AD1, AD7-scope, AD7-search)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/marketplace/add.test.ts, test/edge/browser/plugin-browser.test.ts (PBM-01: Add marketplace in the browser)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Source is edited like the search fields, shares their cuts, and has its own rules for Delete, Home and End. A paste never submits."
    requirement: PBN-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/add-marketplace.feature (AD2-cut, AD2-long, AD3, AD4-paste, AD4-text)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/text-editor.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "An empty source is asked for. A refused source stays, can be corrected, and has a Retry with its scope and configuration."
    requirement: PBM-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/add-marketplace.feature (AD5, AD6, AD6-retry)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/retry.test.ts, test/edge/browser/market-outcome.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The work row, the result, the message and the shown command hide a password or token of a source."
    requirement: PBM-02
    verification:
      - kind: unit
        ref: "test/edge/browser/shown-command.test.ts, test/edge/browser/plugin-browser.test.ts (the running command names its source without a password)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The hint in the empty field and the question for a source tell a new user what to type."
    requirement: PBM-02
    verification:
      - kind: manual_procedural
        ref: "06-CASES.md, \"The ends of Add\""
        status: unknown
    human_judgment: true
    rationale: "The tests hold the words. Whether a new user understands them is for a person to judge."
duration: 90min
completed: 2026-12-27
status: complete
---

# Phase 6 Plan 2: Add Marketplace and Its Source Summary

**`Add marketplace ^N` on Marketplaces opens a form whose field Source takes a repository, a URL or a folder. A refused source stays there for a correction, and its message has a Retry.**

## Commits

| Commit | Title |
| --- | --- |
| `b4a894978` | feat(browser): add a marketplace from its source |
| `285a1ff34` | feat(browser): give Source its own rules for Delete, Home and End |
| `0a5d98e47` | feat(browser): correct or retry a refused source |

## Accomplishments

- The form opens with the keyboard in Source, User and Base. Enter in Source or on the last row runs the typed command.
- The handler gets the source as a value, so blanks, quotes and leading dashes stay whole.
- Source has the editor of the search fields and shares their ten cuts. Its own rules cover Delete, Home and End.
- An empty source is asked for. A refused one stays with its reason and the caret behind it. Retry keeps source, scope and configuration.
- The new record gets the marker. Only a scope or a search that hides it is cleared.
- The work row, the message and the shown command hide a password or token.
- The entry `add marketplace` of `tui-unshipped.mjs` has ended, and an empty browser names both commands.

## Red before the change

| What | Result |
| --- | --- |
| AD1 | Failed at the controls: `❯ Bootstrap ^B` in the place of `❯ Add marketplace ^N   Bootstrap ^B`. `/var/tmp/pbt/0602/ad1-red.log` |
| AD3 | Failed: `Alt+Delete` took one character and left `./home/marketplaces/tools`. `/var/tmp/pbt/0602/t2-red.log` |
| AD5 | Failed: the second Enter showed nothing (20 s limit of the step). `/var/tmp/pbt/0602/t3-red.log` |
| AD6, AD6-retry | Failed: the refusal had no `See Messages.`, because its message had no Retry. The same log |
| AD2-cut, AD2-long, AD4-paste, AD4-text, AD7-scope, AD7-search | No red run of the product. See "Weak proofs" |
| Faults | 20 scenarios failed at their step with the fault and passed without it: the eleven new cases and nine changed ones. `/var/tmp/pbt/0602/proof-t1`, `proof-t2`, `proof-t3` |

## Checks

All of them ran on the final code. After the two heavy runs only `06-CASES.md` changed.

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of every changed pair | 0 each | 100% |
| All of `features/plugin/tui`, adapter, 6 at once | 0 | 412 scenarios, 9,284 steps |
| `tui-scenarios.mjs` on the pin | 0 | 254 passed |
| The 52 folders of the plan, in four parts | 0 each | 52 asked, 52 matched. `/var/tmp/pbt/pi-tui-compare-mnUMWL`, `-yUADqu`, `-f82qOF`, `-T2Bl3e` |
| All 400 cases at 60x20, in four parts | 0 each | 400 asked, 401 folders matched. The run is deleted, as the plan says |
| `tui-compare.mjs --self-test` | 0 | 39 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 412, builtin 21, ledger 433 rows |
| `test/architecture/plugin-picker.test.ts` | 0 | 200 passed |
| `test/edge/handlers/plugin/browse.test.ts` | 0 | 315 passed |
| `npm run test:tui` | 0 | 2 passed |
| `npm run test:modules` | 0 | passed |
| `git diff 5308406d4` of `text-editing.feature` and `marketplace/add.feature` | 0 | unchanged |
| `tsc`, ESLint, `npm run fallow` | 0 each | clean |

The folder more than asked is the second part of K10-refuse, which always runs with it. The builtin profile, `npm run check` and `npm run check:merge` were not run here.

The step count is lower than the 9,451 of plan 01, and no step is gone. That run loaded `tui-case-proof.mjs`, which adds one hook to each scenario, and the summary line counts hooks as steps. The ledger counts none and went from 7,863 to 8,048 adapter steps.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The audit read AD1 as a case about admission**

- **Found during:** Task 1
- **Issue:** `tui-case-audit.mjs` took each case that starts with `A` for one about admission.
- **Fix:** It asks for a digit after the `A`.
- **Commit:** `b4a894978`

**2. [Rule 3 - Blocking] Two more scenarios had the old text**

- **Found during:** Task 1
- **Issue:** X16-gone and R15-gone end in an empty browser and expected its old sentence. The plan does not name them.
- **Fix:** Both expect the new sentence. Their ledger rows are new.
- **Commit:** `b4a894978`

### Differences from the plan

1. **The self-test has 39 tests and not 40.** One tested the rule that gave the first control of an empty browser the marker. That rule ended with the entry `add marketplace`.
2. **Task 3 wrote its code and unit tests before its scenarios.** For the red run I put back the committed `plugin-browser.ts`, `retry.ts` and `market-forms.ts`, ran the scenarios, and restored the new files.
3. **Retry of an Add was off between the first and the third commit.** `retrySelection` had no rule for it, and the commit says so.
4. **`shownSource` hides more than the plan asks:** also a password in an address that is not a valid URL.
5. **`actions` and `body` are split, with a half of each for forms.** This keeps `plugin-browser.ts` under the complexity limit of fallow.
6. **The shell quoting of a source is private** and is tested through the shown command, because fallow refuses an export that only a test uses.
7. **The table test of the ends has a loop of its own for Add.** The table before it is typed by the ends of a change to a plugin, which Add does not have.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The question for a source is no message | Count it, as the pin does | Small: one call, and one helper of the pin goes |
| The source goes to the handler beside its arguments | Quote it into the arguments | Medium: the handler, its callers and their tests |
| Blanks around a source go for the command and stay in the field | Cut them in both | Small: one call and AD5 |
| A refused source keeps no history across browsers. Its message has it | Fill the next form with the last one | Small: one field of the session |
| A hidden credential stands in the shown command as three stars, so that command cannot be pasted | Leave the command out | Small: one condition |
| Two spellings of one folder are two sources, so Retry stays after an Add by the other spelling. The command then answers | Compare real paths | Medium: the browser has to read the disk |

## Known Stubs

None.

## Weak proofs

- AD2-cut, AD2-long, AD4-paste and AD4-text passed at their first valid run, because the first commit already gave Source the shared editor. AD4-text failed once for a fault of the scenario: the step that types waits for a visible change, and a blank at the end shows none.
- AD7-scope and AD7-search failed only for a wrong expectation of mine, the path of the marketplaces that the setup adds. The code that shows the new record came with the first commit. For these six cases the faults are the proof.
- The last run of all cases at 61x21 is that of plan 01, before Add.
- A credential in a source is proven by unit tests. 06-03 proves it over a whole session.

## Next Phase Readiness

- `published` in a fixture names folders that exist and are not added. `isMistyped` in a failure means that the typed text alone makes the command fail.
- A field fault of `tui-case-proof.mjs` works on Source too. It picks the field by the row that shows.
- `the user presses "…" in the source field` is the step for a key that only moves the caret, and for a blank.
- `Ctrl+N` belongs to Add on Marketplaces.
- A duplicate name has only its reason today. 06-03 names the recorded source.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- The three created files and the three commits exist.
- The named logs, proofs and comparison folders exist.
- `uat.classify-coverage` reads five deliverables: four proven by tests, one for a person.
- The ledger has 433 rows.
