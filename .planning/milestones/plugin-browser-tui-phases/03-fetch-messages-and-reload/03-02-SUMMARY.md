---
phase: 03-fetch-messages-and-reload
plan: "02"
subsystem: ui
tags: [tui, browser, messages, history, tui-compare]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "The browser session, the tab strip module and the rules for hidden tabs"
provides:
  - "A tab Messages with every result since Pi loaded the extension, newest first, with its scope and typed command"
  - "The page of a message with Open plugin and Dismiss message"
  - "BrowserSession.messages, add and dismiss, and the types Message and Selection"
  - "commandArgs, shownCommand and shownText in shown-command.ts"
  - "sheetView, sheetStep and sheetPage in viewport.ts, for a page of text with actions that scrolls as one"
  - "Cases G1-empty to G8-reopen"
affects: [03-fetch-messages-and-reload, plugin-browser, tui-compare]
actuals:
  tokens: 33367
  tasks: 3
  commits: 6
plan_head_before: e2686b9a7f801db8b3122da46f029addceacf1ce
plan_head_after: c87d64b14c35187c74187aadee32b9fa65bf7cfb
tech-stack:
  added: []
  patterns:
    - "One private report stores the message and the due reload before the browser looks whether it is closed"
    - "Rows of a message are kept for each width in a WeakMap, so a key formats only messages that come into view"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/message-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - test/edge/browser/message-rows.test.ts
    - test/edge/browser/shown-command.test.ts
    - features/plugin/tui/messages.feature
    - features/step_definitions/plugin/messages.steps.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-list.ts
    - extensions/pi-claude-marketplace/edge/browser/tab-strip.ts
    - extensions/pi-claude-marketplace/edge/browser/viewport.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/search.feature
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
key-decisions:
  - "Every submitted operation leaves one message, also without a change and also when the browser closed before the result."
  - "Credentials, absolute paths and control characters are taken out before a message is stored, not when it is drawn."
  - "Open plugin uses the typed selection of the operation. The shown command is text that nothing reads back."
requirements-completed: [PBO-04, PBO-05]
coverage:
  - id: D1
    description: "Messages lists every result with its scope and command, and the strip counts them whatever the scope."
    requirement: PBO-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/messages.feature (G1-empty, G2-list, G3-scope, G7-many)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (the messages of a session)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A message opens its plugin, and dismissing one leaves the others."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/messages.feature (G4-page, G5-gone, G6-dismiss)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The history outlives the browser and ends with a reload. No stored text holds a credential, and nothing runs a shown command."
    requirement: PBO-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/messages.feature (G8-reopen)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/shown-command.test.ts and plugin-browser.test.ts (a refusal with credentials and paths)"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of the two prohibitions of PBO-04. 03-CASES.md says where to look."
  - id: D4
    description: "Every case of the browser matches the pin and has its evidence again."
    verification:
      - kind: other
        ref: "tui-compare.mjs, 364 cells. tui-browser-cases.mjs --audit-cases, 193 and 6"
        status: pass
    human_judgment: false
duration: 75min
completed: 2026-12-24
status: complete
---

# Phase 03 Plan 02: Messages Summary

**A user finds every result since Pi loaded the extension in a new tab Messages, with its scope and command, opens the plugin it was about, and removes one message.**

## What changed

- Messages stands between Marketplaces and Settings. Its label counts every message, with `100+` above 100. Below 80 columns the count stands beside the current tab and takes a click.
- A row has the mark, the result and the scope, and the typed command below it. Ctrl+S narrows the list and not the count.
- The page of a message shows every line, the scope and each command. Text and actions scroll together. `Open plugin` is there only while a list still has the plugin.
- `report` in `plugin-browser.ts` is the only code that makes a message. Each line and command goes through `shownText` first.
- The messages are in the browser session, in memory only. They outlive the browser and end with a reload of Pi.
- The comparison no longer hides Messages, so every frame compares the count. No count differs from the pin.
- The comment about the items of a page is back above `buttons()`.

## Commits

- `9a395bdf` feat(browser): keep every result in a new tab Messages
- `379d0232` feat(browser): open a plugin from its message and dismiss messages
- `8c11be2f` test(browser): prove a long history and a reopened browser
- `809f8660` test(browser): expect Messages between Marketplaces and Settings
- `f8a4831a` test(browser): record the evidence for Messages
- `c87d64b1` test(browser): keep one evidence row on each line

## Red runs before the source change

All with Cucumber, profile adapter. The logs are in `/var/tmp/pbt/`.

| Case | Failing step | Message | Log |
| --- | --- | --- | --- |
| G1-empty | `the tab strip names "Messages"` | `undefined` instead of `Messages` | `0302-red1.log` |
| G2-list | `the tab strip names "Messages (2)"` | `undefined` instead of `Messages (2)` | `0302-red1.log` |
| G3-scope | `the user presses "Right Right Ctrl+S"` | `plugin browser after Ctrl+S timed out after 20000 ms`, on Settings | `0302-red1.log` |
| G4-page, G5-gone | The rows of the message page | No `Open plugin` | `0302-red2.log` |
| G6-dismiss | `the user presses "Down Enter End Enter"` | `plugin browser after End timed out after 20000 ms`, because the page had one action only | `0302-red2.log` |

G7-many and G8-reopen passed on their first run, because the code for them came with the first two commits. Only their fault runs prove that they can fail. All shared steps passed on the pin before the source changed.

## Verify commands

| Command | Exit | Result |
| --- | --- | --- |
| `tui-scenarios.mjs`, G1 to G3 and G4 to G6 | 0, 0 | 3 of 3 each |
| Cucumber, `messages.feature` in Task 1, 2 and 3 | 0, 0, 0 | 3, 6 and 8 scenarios |
| `test:coverage:direct`, eight pairs | 0 each | browser-session, shown-command, message-rows, browser-list, tab-strip, viewport, plugin-browser, browse |
| `tui-compare.mjs --case`, G1 to G3, on the final source | 0 | 48 cells. `/var/tmp/pbt/pi-tui-compare-GEuJXA`, `-5UINHd`, `-KnDsXu`, `-13qNkV` |
| `tui-compare.mjs --case`, G4 to G6 | 0 | 48 cells. `/var/tmp/pbt/pi-tui-compare-D3RFrW`, `-YIJTRY`, `-4zft8C`, `-4dBlIM` |
| `tui-compare.mjs --self-test` | 0 | 40 of 40 |
| `tui-scenarios.mjs` | 0 | 157 of 157 on `809f8660`. The run before it had 156 and found N3, see below |
| `tui-compare.mjs --case`, every case at two sizes | 0 | 364 cells, 4,770 steps. `/var/tmp/pbt/pi-tui-compare-CQutZB`, `-UAP2HA`, `-WnMIt0`, `-6INSnh` |
| Cucumber with faults, adapter and builtin | 1, 1 | 193 of 193 and 6 of 6 fail at their named step. `/var/tmp/pbt/browser-cases.dOVuze` |
| Cucumber without faults, adapter and builtin | 0, 0 | 193 of 193 and 6 of 6, same folder |
| `--test-audit` | 0 | All pass |
| `--audit-cases`, also as a replay of the reports | 0 | adapter 193, builtin 6 |
| `npm run test:modules` | 0 | On `c87d64b1`, no failure |

The long comparisons ran in four parts side by side. I did not run `npm run check` or `tui-compare.mjs --all`.

## Deviations from Plan

**1. [Rule 1 - Bug] One older scenario asserted the old order of the tabs**

- **Found during:** Task 3, in the full run of the shared scenarios. N3 went from Settings to Marketplaces with one Shift+Tab.
- **Fix:** it now reads the empty text of Messages between them. No older check is weaker. Its ledger row is the only older one that changed.
- **Files:** `search.feature`. **Commit:** `809f8660`

**2. The comparison route of G7-many stops at Installed with `Messages (100+)`**

- **Reason:** at 60 and 61 columns the pin has `Clear messages ^L` in a row of its own, so a long list has one row less there. The scenario checks the end of the list on both sides at 120 by 40.

**3. Small changes against the text of the plan**

- `viewport.ts` is not in the plan's file list. The scroll rules of a page with actions are there, because they are pure and need their own tests.
- Enter on `Open plugin` does not search again. Every change of the lists drops the drawn actions, and the next frame looks the plugin up in the new lists.
- G7-many presses Space 100 times and then once, so that it also proves `Messages (100)`.
- The ledger was first committed with each row over several lines. `c87d64b1` puts the old form back.
- The guard script for the project root did not run before my first edits. All of them were inside the pinned root, on `features/tui`. Root and branch were checked before every commit.

## Known Stubs

None. `Clear messages ^L` comes with 03-03, and the comparison takes it out of the frames of the pin until then.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-03-05: `shown-command.test.ts`, and "a refusal with credentials and paths" in `plugin-browser.test.ts`, also in a note. T-03-06: the tests of a message with lines that start with our marks, in `message-rows.test.ts` and on the drawn page at 80 by 24 and 60 by 20. T-03-07: no function takes a shown command. T-03-08: the unit test that compares 100 with 2,000 messages. T-03-SC: no package was installed.

## Open assumption about PBO-04

The plan reads "persistent session Messages" as one Pi process between two reloads, in memory and without an upper limit. That stays an assumption. Nothing here measures how much memory a very long session needs. G7-many proves 101 messages, and a unit test draws a list of 2,000.

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| One message for each submitted operation, also without a change | Only for changes | One condition in `report` and its tests |
| The result and its notes are one paragraph | Separate lines | `report`, and new frames without a reference on the pin |
| List and notice show only the first line of a message | All lines | New row heights in the list |
| No message for an Info or an offer that cannot be read | Store it | One more call in `inspect`, another count in R9 and its seed in `tui-reference.mjs` |
| No message for a refused reload | Store it | A kind of message without plugin and scope |
| No upper limit of the history | A limit of a few hundred | One line in `add`, and a text that says so |
| 101 real toggles prove `100+` | A history given by the launcher | A test seam in the extension |
| `Open plugin` falls back to the row that the user started from | The exact scope only | One line and one unit test |
| A list leaves out an odd row only while each message in view has two rows | Look at every message, as the pin does | Against PBC-07 for a long history. When a longer message comes into view, the scrollbar grows by one row |
| The comparison route of G7-many does not open the long list | Accept different rooms at 60 and 61 columns | None after 03-03, which can extend the route |

## For the next plan

- When `Clear messages ^L` lands, remove its two entries in `tui-compare.mjs` (`controls` and `hiddenRows`), its text in `sharedRows` of `tui-scenarios.mjs` and in `pickerControls` of `plugin-picker.ts`, and extend the route of G7-many with `Right Right End`.
- `session.messages` is a new array after each change. `Clear` needs a function beside `dismiss`.
- `isText()` is true for the page `message`. Its place is `sheet`, and `markedItem()` says which action takes Enter.
- `reconcile` keeps a message page under the page of the plugin.
- A new step that the pin must run too needs a branch in `checkRow` or `repeatedKeys` of `tui-scenarios.mjs`. `replayEntry` is at its complexity limit.
- Do not run Prettier on `tui-browser-evidence.json`. It has one row on each line.

## Self-Check: PASSED

- The files in `key-files` exist, and the six commits are in the history of `features/tui`.
- STATE.md, ROADMAP.md, REQUIREMENTS.md and PROJECT.md are unchanged.
