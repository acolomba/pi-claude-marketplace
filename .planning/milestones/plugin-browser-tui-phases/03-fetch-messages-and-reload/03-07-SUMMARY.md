---
phase: 03-fetch-messages-and-reload
plan: "07"
subsystem: ui
tags: [tui, browser, retry, messages, tui-compare]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "Messages with a typed selection, the one running operation, and the events of a fetch of several plugins"
provides:
  - "Retry on the page of a message, for a failed or canceled fetch, install, enable, disable or uninstall"
  - "retry.ts: retrySelection, one pure rule from the stored intent and the current lists"
  - "FetchControl.only: a fetch of the named sources alone"
  - "The pointer See Messages. behind an error that can be tried again"
  - "Failures on both sides of the comparison: fixture failure, leaveFailure"
  - "Cases Y1-fetch to Y7-secret and the fault lost retry"
affects: [03-fetch-messages-and-reload, plugin-browser, tui-compare]
actuals:
  tokens: 50194
  tasks: 3
  commits: 3
plan_head_before: ccadc1dcb45342e7517bd3181a07ed838c9b4d89
plan_head_after: 22f9015f0b8060f68e88bed789e5e33b208dce8b
tech-stack:
  added: []
  patterns:
    - "A new attempt starts from the typed selection of the first one, never from a text"
    - "The page of a message and the action Retry ask the same function, each after a new read"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - test/edge/browser/retry.test.ts
    - features/plugin/tui/retry.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/notice-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/messages.steps.ts
    - features/step_definitions/scope-state.steps.ts
    - features/support/world.ts
    - features/plugin/tui/fetch.feature
    - features/plugin/tui/fetch-many.feature
    - features/plugin/tui/operations.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/orchestrators/plugin/fetch.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
key-decisions:
  - "An install whose offer changed opens its form with the first choices"
  - "A removal is only asked again, with a new preview and Cancel selected"
  - "A failure of catalogs alone offers no Retry"
  - "See Messages. stands only behind an error that can be tried again"
  - "After a failure the marker stays on the action that failed"
requirements-completed: []
coverage:
  - id: D1
    description: "A message offers Retry only while a new attempt can still change something, decided on lists read when it opens and again when Retry is chosen."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y1-fetch, Y3-gone)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/retry.test.ts and test/edge/browser/plugin-browser.test.ts, titled PBO-05"
        status: pass
    human_judgment: false
  - id: D2
    description: "Retry keeps the scope, the configuration and the options of the first attempt and runs no text."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y2-install)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, Retry of a change"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its two prohibitions. This summary says where to look."
  - id: D3
    description: "Retry of a removal asks again and removes nothing by itself."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y4-remove)"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its two prohibitions. This summary says where to look."
  - id: D4
    description: "Retry after a canceled or partly failed fetch fetches only what is not done."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y5-canceled, Y6-market)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A failure shows no credential of its source in notice, message, command or Info."
    requirement: PBO-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y7-secret)"
        status: pass
    human_judgment: false
completed: 2026-12-25
status: complete
---

# Phase 03 Plan 07: Retry of a failed or canceled operation Summary

A message of a failed or canceled operation has `Retry`. It repeats what is still missing, in the scope and configuration of the first attempt, and asks again before a removal.

## What changed

- The page of a message has `Open plugin` or `Open marketplace`, then `Retry`, then `Dismiss message`.
- An error that can be tried again ends with ` See Messages.` when it fits in its row.
- An install reads its offer again. The same offer installs at once. Another offer opens the form with `The offer changed. Check it again.`
- A removal opens its question with a new preview and `Cancel` selected.
- After a canceled or partly failed fetch, only the sources that are not done are fetched.
- When another Pi settled the failure: `Nothing left to retry.`, without a message.
- A failed install, enable, disable or removal now keeps its reason and its causes in its message, as a fetch did.

## Commits

| Commit | Title |
| --- | --- |
| `1b7c18be` | feat(browser): try a failed fetch again from its message |
| `3e562819` | feat(browser): try a failed install, change or removal again |
| `22f9015f` | test(browser): record the evidence for Retry |

## The two prohibitions, for a person to judge

### Retry never removes a plugin without a new question

- `startAgain` in `edge/browser/plugin-browser.ts` sends an uninstall to `askAgain`. That function reads Info and opens the question. It calls no command. Only the button `Uninstall` calls `submit`.
- `Message.selection` has no place for the preview of the first question: its type leaves `expectedRemoval` out. `removalPage` makes a new preview from the lists that Retry just read.
- The command still compares the preview under its lock. When it is out of date, the browser now says `Uninstall preview changed. Review it again.`
- Y4-remove: Retry shows the question with `Cancel` selected, Enter keeps the plugin, and only a second Retry with Right and Enter removes it.
- Unit, `plugin-browser.test.ts`: "a removal asks again with a preview of the lists of now" and "the question of a removal has Cancel selected".

### Retry never acts in another scope or configuration, and never runs a command text

- `startAgain` hands on the stored `selection`, with its scope and its `local`. A fetch of several plugins only gets `only`, which can leave sources out and add none.
- `Message.commands` is written in `report` and read in `message-rows.ts`, where a message is drawn. No other code reads it, and no function takes it as input.
- Y2-install: the first attempt was in User and Local. Afterwards only `claude-plugins.local.json` of User declares the plugin, and Project has no configuration file.
- Unit, `plugin-browser.test.ts`, "runs … with the arguments of the first attempt": install, disable, enable and removal. The complete arguments of both attempts are equal.
- Unit, `browse.test.ts`: the text that each command handler gets is the same in both attempts.

### Data read anew, both times

- When a message opens, its page reads the lists again, and `retrySelection` decides on them. While this read runs, only Escape works.
- `retry` in `plugin-browser.ts` reads the lists once more before it starts anything. When the read fails, or the catalog of a target cannot be read, it starts nothing and says so.
- An install reads its offer after that, and an enable or disable reads the plugin.
- Y3-gone: the message is open and offers Retry, another Pi runs the typed command, and Enter says `Nothing left to retry.`
- W7-unread: Retry with a broken catalog changes nothing. After the repair the same message disables the plugin.
- Unit, `plugin-browser.test.ts`: "reads the lists when the message opens, and offers what they allow", "reads the lists again before it runs, and says when nothing is left", "starts nothing when the lists cannot be read".

One gap stays. Between the last read and the lock of the command another Pi can still act. Then the command itself refuses or says that nothing changed.

## Red runs

| Run | Result | Log |
| --- | --- | --- |
| Y1 and Y6 before the source change | exit 1, both failed | `/var/tmp/pbt/y-red.log` |
| Y2, Y3, Y4, Y5 and Y7 before the change of the second task | exit 1, 5 failed, Y1 and Y6 passed. Y5 and Y7 failed on expectations of mine that were wrong, not on missing code | `/var/tmp/pbt/y2-red.log` |
| Self-test with a wrong reason of a failure | the comparison turns red, as wanted | part of `--self-test` |
| All browser scenarios with faults | exit 1, each fails at its named step | `/var/tmp/pbt/browser-cases.qtcfhS` |

Only the fault runs prove that Y5 and Y7 can fail. The code that they need came with the first task.

## Verify commands

| Command | Exit | Result |
| --- | --- | --- |
| Cucumber, adapter, retry, fetch and fetch-many (first task) | 0 | 14 of 14 |
| Direct coverage of the pairs of the first task | 0 | complete |
| `tui-compare.mjs`, Y1 and Y6 at two sizes | 0 | 4 folders. `/var/tmp/pbt/pi-tui-compare-bXoWcV` |
| `tui-scenarios.mjs` | 0 | 172 of 172 |
| Cucumber, adapter, `features/plugin/tui` | 0 | 223 of 223, 5,352 steps |
| Direct coverage of retry, plugin-browser and browse | 0 | complete |
| `tui-compare.mjs --self-test` | 0 | 44 of 44 |
| `tui-compare.mjs`, Y1 to Y7 at every size and theme | 0 | 112 of 112. `/var/tmp/pbt/pi-tui-compare-8ZDnZj` |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 0 | 418 of 418, 5,639 steps. `/var/tmp/pbt/pi-tui-compare-rOOyw3` |
| Cucumber with faults | 1, as it must | adapter 223 of 223 and builtin 6 of 6 failed at their named step |
| Cucumber without faults | 0 | adapter 223 of 223, builtin 6 of 6 |
| `tui-browser-cases.mjs --test-audit` | 0 | passed |
| `tui-browser-cases.mjs --audit-cases` | 0 | adapter 223, builtin 6 |
| `npm run test:tui` | 0 | no failure |
| `npm run test:modules` | 0 | no failure (`/var/tmp/pbt/0307-modules.log`) |
| `npm run lint`, `npm run fallow` | 0, 0 | no finding |
| Cucumber, `features/plugin/fetch.feature` | 0 | 13 of 13, the file is unchanged (`/var/tmp/pbt/0307-typed.log`) |

**The count of all cells is below the number in the plan.** The plan asks for at least 422 folders, and the run has 418. The 422 names were all asked for. Six cases have 60 by 20 as their default size, so one run takes their two names as one cell. `K10-refuse` adds one more cell to each of its two. No case and no size is missing.

`npm run check` was not run here.

## Deviations from Plan

1. **[Rule 1 - Bug] A failure moved the marker to the first action.** Y4 showed `❯ Disable plugin` after a failed removal, and the pin keeps the marker on `Uninstall`. Pi now does the same. Commit `3e562819`.
2. **[Rule 1 - Bug] Two overlapping reads of the lists could lose the sources of the marketplaces.** The browser now reads more often, so both reads share one map in `browse.ts`. No test forces this race. Commit `3e562819`.
3. **[Rule 2 - Missing] A failed install, change or removal kept no causes.** Its message now has them, with a leaked file or a failed rollback. Commit `3e562819`.
4. A removal whose preview is out of date keeps its own sentence, `Uninstall preview changed. Review it again.` Without this the new text would have been `Uninstall failed for app: concurrently updated.`
5. Y2 installs `app`, not `lib`. At 60 by 20 the comparison knows the hidden rows of the form only for `app`. I changed the case, not the rule.
6. Y5 reads `✓ Fetched 2 plugins of gits.` The plan leaves out `of gits`, but a retry of a marketplace has the text of Y6.
7. Install offers no Retry when the plugin is already installed in that scope, or when Base would use a marketplace that only Local declares. The table of the plan does not name these two.
8. A fetch of several plugins that a check refused before it began offers no Retry, because no source started.
9. `Message.confirmed` holds the Info, the scope and the source of the offer, and not the Info alone. A changed source must open the form too.
10. The preview of a removal names no dependent plugins in this phase. So the unit test of a new preview adds a declaration in the other configuration, and not a dependent.
11. `retry.ts` exports `same`, and `plugin-browser.ts` uses it. The gate `manifest-lookup-drift` refused a second lookup by name.
12. W7-unread goes on with Retry: once with the broken catalog, once after the repair. No row of catalog-text or navigation had to change.
13. Y3 says `another process holds the state lock …` twice, the second time as a `When`. Y7 checks its message by its actions only, because the name of the copy depends on the port of the host.
14. The route of Y5 and of Y7 compares the nearest pages that both sides have. 03-CASES.md says why.
15. In `fetch.test.ts` one helper got one more optional parameter. No older expectation changed.
16. `operation.ts`, `shown-command.ts`, `message-rows.test.ts`, `plugin-picker.ts` and `world.ts` were not in the list of the plan. They carry the new fields and the release of a lock.

One commit attempt of the first task failed in the hook, on the gate of item 11. No check was skipped.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-03-26: `installAgain` compares the new offer with the confirmed one, and `checkTarget` compares the source of the marketplace. A difference opens the form. Unit tests change the version, a component and the source.
- T-03-27 and T-03-28: see the two prohibitions above.
- T-03-29: `retrySelection` takes the typed message and the lists. It reads `selection`, `unfinished` and `mayRetry`.
- T-03-30: `report` sends each line through `shownText` before it stores it. Y7 checks the whole output of the terminal.
- T-03-SC: nothing was installed.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| An install whose offer changed opens its form | Install the new offer at once, as the pin does | Small, but a user would install what they did not see |
| `Nothing left to retry.` adds no message | Keep it in the history | Small |
| A failure of catalogs alone offers no Retry | Offer it, because the catalog may be repaired by then | Medium: the message must then keep the catalogs |
| The message of a narrowed fetch shows the command of the whole fetch | List the plugins | Medium: no typed command takes a list |
| ` See Messages.` only when Retry is offered | For every error | Small, with many scenario rows |
| A failed operation returns to its page | Stay on the form, as the pin does | Medium, and it ends `leaveFailure` in the comparison |
| Only Escape works while the lists are read for an opened message | Let the other keys work on the old lists | Small, but Retry could then stand on old data |
| No Retry for an install of a plugin that is already in that scope | Offer it for the other configuration | Small: `canInstall` in `retry.ts` |

## For the next plan

- **A failure can be compared now.** A fixture with `failure: { operation, reason, causes }` and a step marked with `fails` or `failing(...)` in `tui-browser-cases.mjs` is enough. `lockHeld(operation, scope)` gives the one for a held lock.
- The pin can fail once in a run. A second failure needs an entry in `firstOnlyInPi`.
- `retrySelection` must learn each new operation. Without a rule it treats an action like Enable or Disable. Later phases add batches, updates and marketplace changes.
- `needsRemovalControls` in `tui-compare.mjs` lists the cases that open the form of a removal. A new one joins the list with P2, P7 and Y4-remove.
- A line added to messages.steps.ts moved 8 recorded rows. Only a full replay corrects them.
- `/var/tmp/pbt/record.sh` took about 11 minutes, and all cells about 16.
- The matrix `--all` was not run. The last plan of this phase runs it.
- Counts now: 223 adapter and 6 builtin scenarios, 172 on the pin, 229 ledger rows, 44 self-tests, 211 cases.

PBO-04 and PBO-05 stay open for the orchestrator to close.

## Self-Check: PASSED

The files, commits, logs and report folders named above exist.
