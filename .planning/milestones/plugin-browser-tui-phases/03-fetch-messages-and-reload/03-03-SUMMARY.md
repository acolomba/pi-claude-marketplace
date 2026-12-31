---
phase: 03-fetch-messages-and-reload
plan: "03"
subsystem: ui
tags: [tui, browser, feedback, messages, timer, tui-compare]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "The tab Messages, the page of a message and the browser session"
provides:
  - "A result in at most two rows above the hints, which points to Messages when it does not fit"
  - "A success that ends on any input or after ten seconds, and an error that stays until its page changes"
  - "Old lists that stay in place when the refresh after an operation fails"
  - "Clear messages with a question that starts on Cancel"
  - "noticeRows in notice-rows.ts, BrowserSession.clear, clearQuestion in message-rows.ts"
  - "Cases G9-cancel to G12-fade"
affects: [03-fetch-messages-and-reload, plugin-browser, tui-compare]
actuals:
  tokens: 22612
  tasks: 3
  commits: 4
plan_head_before: 31152b13bac297eb58adc82568410947e11afa03
plan_head_after: 050feb88205b346b859006e1cdde827de7b362ab
tech-stack:
  added: []
  patterns:
    - "One private timer: drawing the first frame of a success starts it, and one function ends it together with the result"
    - "Every question is one page kind check, isQuestion, with one drawing, one set of keys and two buttons that take a click"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/notice-rows.ts
    - test/edge/browser/notice-rows.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/message-rows.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/message-rows.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/plugin/tui/messages.feature
    - features/plugin/tui/install-results.feature
    - features/step_definitions/plugin/messages.steps.ts
    - features/step_definitions/plugin/picker.steps.ts
    - features/lib/plugin-picker.ts
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
    - docs/interactive-tui-harness.md
key-decisions:
  - "A failed refresh keeps the old lists, the marker, the search and the filters. Each operation still reads its offer again before it acts."
  - "The ten seconds of a success start with the first frame that shows it."
  - "The warning of a failed refresh is part of the one message of the operation, and the mark stays that of the operation."
requirements-completed: [PBO-04]
coverage:
  - id: D1
    description: "A result takes at most two rows and never changes the page. Its whole text is in Messages."
    requirement: PBO-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature (R13-overflow, R14-long)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/notice-rows.test.ts"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its prohibition. 03-CASES.md says where to look."
  - id: D2
    description: "A success ends on input or after ten seconds. An error stays until its page changes or a new result comes."
    requirement: PBO-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/messages.feature (G11-error, G12-fade)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (how long a result stays)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A failed refresh loses nothing on the screen, and an old row cannot act on a changed offer."
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-results.feature (R8)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts (refuses an old offer after a refresh that failed)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Clear asks first, starts on Cancel, and empties only the history."
    requirement: PBO-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/messages.feature (G9-cancel, G10-clear)"
        status: pass
    human_judgment: false
duration: 83min
completed: 2026-12-24
status: complete
---

# Phase 03 Plan 03: Feedback and Clear messages Summary

**A result now stands in at most two rows on the page where the user was, a success goes after ten seconds, and `Clear messages ^L` empties the history after a question.**

## What changed

- A result that does not fit starts with `See Messages.` and ends with `…`. Its mark comes first, so no cut takes it. The page `Result` and every rule and test of D-PBT-05 are gone.
- Any key, paste, click or turn of the wheel ends a success and still has its own effect. Without input it goes ten seconds after its first frame. Closing the browser ends the timer.
- An error stays while the user moves, types or changes the scope. Another page, Back, another tab or a new result ends it. It has no timer.
- When the lists cannot be read after an operation, the old lists stay. The result ends with `Could not refresh the browser. Close it and try again.`, in the same message.
- `Clear messages ^L` stands after the scope while there is a message. It asks with Cancel selected. Uninstall and Clear share one question: drawing, keys, clicks and the marker without inverse styling.

## Commits

- `5e1993b1` feat(browser): empty Messages after a question
- `4cd75370` feat(browser): point a long result to Messages
- `0861d36c` feat(browser): end a success after ten seconds
- `050feb88` test(browser): record the evidence for results and Clear

`commits` and `plan_head_after` in the header do not count the commit of this file.

## Red runs before the source change

All with Cucumber, profile adapter. The logs are in `/var/tmp/pbt/`.

| Case | Failing step | Message | Log |
| --- | --- | --- | --- |
| G9-cancel, G10-clear | The step that presses Ctrl+L | `plugin browser after Ctrl+L timed out after 20000 ms` | `0303-redA.log` |
| R8, R13-overflow, R14-long | `the plugin browser shows these rows:` | `Expected values to be strictly deep-equal`, the page `Result` instead of the two rows | `0303-redB.log` |
| G11-error | The rows after Down | No `⊘ app stays installed: …` | `0303-redC2.log` |
| G12-fade | `the result of the browser disappears without input` | `the end of a result timed out after 15000 ms` | `0303-redC.log` |

G9 to G11 and the shared part of R13 and R14 passed on the pin before the source changed.

## Verify commands

| Command | Exit | Result |
| --- | --- | --- |
| `tui-scenarios.mjs` | 0 | 160 of 160 |
| Cucumber, `messages.feature` and `install-results.feature` | 0 | 26 of 26, `0303-greenC2.log` |
| `test:coverage:direct` | 0 each | browser-session, message-rows, notice-rows, plugin-browser, browse |
| `test/architecture/plugin-picker.test.ts` | 0 | 99 pass |
| `tui-compare.mjs --self-test` | 0 | 39 of 39 |
| `tui-compare.mjs --case`, G2, G3, G9, G10, G11, R13-overflow, R14-long and R14-short at every size and theme | 0 | 128 of 128 cells. `/var/tmp/pbt/pi-tui-compare-5ikrCu`, `-p8RqcL`, `-4k92rP`, `-PMZtwx` |
| `tui-compare.mjs --case`, every case at two sizes | 0 | 372 of 372 cells, 4,910 steps. `/var/tmp/pbt/pi-tui-compare-xBrmoC`, `-dXtTRd`, `-gGiWKz`, `-GZUriA` |
| Cucumber with faults, adapter and builtin | 1, 1 | 197 of 197 and 6 of 6 fail at their named step. `/var/tmp/pbt/browser-cases.duBVbu` |
| Cucumber without faults, adapter and builtin | 0, 0 | 197 of 197 and 6 of 6, same folder |
| `--test-audit` | 0 | 6 pass |
| `--audit-cases`, also as a replay of the reports | 0 | adapter 197, builtin 6 |
| Search for the rest of the full view | none found | Also none for `D-PBT-05` in source, tests, scripts and docs |
| `npm run test:modules` | 0 | On `050feb88`, no failure |

The two comparisons ran on the final source. No scenario needed a second run because of load. I did not run `npm run check` or `tui-compare.mjs --all`.

## Deviations from Plan

**1. [Rule 3 - Blocking] Clear messages came first**

- **Reason:** the comparison hid the row of `Clear messages ^L`. At 60 and 61 columns the pin then had one row less for the text of a long message, so R13 and R14 could not match before the control was there.
- **Commit:** `5e1993b1`

**2. [Rule 1 - Bug] A message taller than its list pushed the range and the hints off the screen**

- **Found during:** Task 1, at 60 by 20 with the long message of R14.
- **Fix:** the list draws no more rows than it has room for. A unit test covers it. The bug came with 03-02.
- **Commit:** `4cd75370`

**3. The failed refresh is in the commit of Task 1**

- **Reason:** the page `Result` had two uses, and the failed refresh was the second one. The page could not go without it.

**4. One rule of the comparison names two more cases**

- `Reinstall (component spacing)`, due in Phase 5, now covers R13-overflow and R14-long. They end on the page where R11 and R14-short already had this rule. It omits one blank row and no text.

**5. Small changes against the text of the plan**

- `productionBoundary` is now `endsOnlyInPi`. Its other uses have nothing to do with D-PBT-05, so the function stays.
- The test of T-03-12 is in `browse.test.ts`, where the offer is read again.
- G11-error has a new fault, `lingering result`, because `lingering overlay` changes the tab strip, which its step does not read.
- `docs/interactive-tui-harness.md` said nothing about the full view of a result. It now describes the two rows and their time.
- G7-many now opens the long list on both sides, as 03-02 asked.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-03-09: `notice-rows.test.ts` keeps the mark and the pointer at every width, and an error has no timer after 30 seconds of mocked time. T-03-10: G9-cancel for Enter, Escape and the arrows. T-03-11: a unit test advances the time after closing and sees no frame, and the timer does not hold the process. T-03-12: two unit tests change the offer after a failed refresh and expect a refusal. T-03-SC: no package was installed.

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| The old lists stay after a failed refresh | Empty them, as Phase 1 did | `mutate`, R8 and its unit tests |
| The ten seconds start with the first frame that shows the result | At the end of the operation | One call moves. A small terminal could then hide a result that nobody saw |
| The warning of a failed refresh joins the message of the operation | A message of its own | `report`, and another count in the strip |
| The mark stays that of the operation when only the refresh failed | An error mark | One condition, and the result would then stay until the page changes |
| Ctrl+S and typing keep an error | Treat them as another page | One call each, and a difference from the pin |
| Uninstall and Clear share one question | Two drawings | None |

## For the next plan

- `mutate` waits for the refresh before it stores the message. When 03-04 opens the browser for keys during work, the tab strip counts the result only after that.
- A new result goes through `this.notice = { text, isError, presented: false }` after `endNotice` or an input. A result that comes without input must end the timer of the one before it, so call `endNotice` first.
- `push`, `back` and `openTab` end a result that was drawn, also an error. A result set before such a call survives, because no frame has shown it.
- A new question needs a page kind in `isQuestion`, its two buttons through `confirmation`, and its lines in `question`.
- `seedResult` in `tui-reference.mjs` gives the pin the result text of Pi. A new kind of result needs its text there.
- The row of D-PBT-05 in `.planning/PROJECT.md` still reads as open. I did not edit that file.

## Self-Check: PASSED

- The files in `key-files` exist, and the four commits are in the history of `features/tui`.
- The guard for the project root ran before the first edit and before each commit.
- STATE.md, ROADMAP.md, REQUIREMENTS.md and PROJECT.md are unchanged.
