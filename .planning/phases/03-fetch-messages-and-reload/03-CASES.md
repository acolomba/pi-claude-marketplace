# Phase 3 browser cases and evidence contract

This file records the cases of Reload now, Settings, Messages, Fetch and Retry. The execution rules, the meaning of **Read**, **Write** and **Cancel**, and the reference are those of [01-CASES.md](../01-persistent-browser-and-first-install/01-CASES.md). The pin is `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The inventory is in [03-RESEARCH.md](03-RESEARCH.md), section "Inventory of prototype behavior".

A new case needs all of these:

- a scenario that passes on the pin and in Pi
- a comparison case in `scripts/tui-browser-cases.mjs` and its number of transitions in `scripts/tui-compare.mjs`
- a fault run that fails at the named step
- a row in `scripts/tui-browser-evidence.json`

A scenario that the pin cannot run goes into the `onlyInPi` list of `scripts/tui-scenarios.mjs`. Its comparison case then has a route with the nearest screens that both sides have.

The letters of the inventory rows G, N, F, R and S are taken by older cases, so the cases of this phase have the letter that their plan gives them. Z stands for Reload now and Settings.

## Production feature files

| Feature | Cases |
| --- | --- |
| [reload-now.feature](../../../features/plugin/tui/reload-now.feature) | Z1-key, Z2-click, Z3-settings, Z4-busy |

The scenario "An empty search field passes the tab keys to the tabs" in search.feature (N3) now ends the same way on the pin and in Pi, because both have Settings behind Browse.

## Rules of the comparison

`scripts/tui-compare.mjs` reads `current_phase` from STATE.md. A rule ends when that number reaches its due phase. These rules are new or changed in this phase.

| Rule | What it does to the frame of the pin | Due | Ends with |
| --- | --- | --- | --- |
| `hiddenTabs`: Pending | Takes the tab out of the full strip. In the compact strip it corrects the place and the total. | 7 | Phase 7 |
| `hiddenTabs`: Messages | The same, and removes `Messages (N)` beside the compact strip. | 4 | 03-02 |
| `stageSettings` | Omits `Autoapply` (7), `Import`, `Reset` and `Help` (8) on Settings, each with its second row. | 7 and 8 | Phases 7 and 8 |
| `Fetch` on the page of a remote or partial plugin | Omits the row. | 4 | 03-05 |
| D-PBT-05, the prompt of a long result | Compares the page that Pi opens with the text of the pin. | 4 | 03-03 |

A selected tab always stays in the strip, so a pin that stands on a hidden tab fails the comparison. A rule that is due in Phase 4 and still there after the last plan of this phase fails the phase.

Gone since Phase 2: the rule that rewrote the strip as one text, the rule that read `Changes applied. Reload now ^R` as the old sentence, and the rule for `Settings`.

The pin has more tabs and more rows in Settings, so it needs more keys to reach the same page. On a hidden tab it gets the same key again. On Settings it gets Down until the marker is on `Reload now`. Each of these steps is saved beside the numbered one, as `N-shown-1` and so on, with its frame, its input and its check for a new frame. Only a key can do this. A pointer event that lands on a hidden tab stops the comparison.

## Reload now and Settings

Project `tools` offers `app`.

| ID | Scenario title | Initial facts, keys and observable result |
| --- | --- | --- |
| Z1-key | Reload now activates the plugin that the browser installed | The running Pi has no skill `app-skill`. `Enter Enter Enter` installs `app`: `✓ Installed app.` and `Changes applied. Reload now ^R`. Pi only: Ctrl+R closes the browser, Pi prints its reload line, and the same Pi has the skill. |
| Z2-click | A click on the reload notice reloads Pi | `app` is installed in Project, and the running Pi has its skill. `Right Space` disables it. The notice stands three spaces after the range. Pi only: a click on it reloads Pi, and the skill is gone. |
| Z3-settings | Settings offers Reload now when nothing has changed | After Pi started, another Pi installs `app`. `Left` wraps to Settings: `❯ Reload now`, its description, no field, no range, no notice. Ctrl+R and typed text change nothing. `Right` goes to Browse, `Shift+Tab` back. Pi only: Enter reloads Pi, and the skill of the other Pi's plugin is there. |
| Z4-busy | A refused reload keeps the notice and says what to do | Pi only. A scripted prompt runs a tool that waits for a file. The browser installs `app`. Ctrl+R closes it and Pi says `The session is busy, so plugins were not reloaded. Wait until it is idle, then use Reload now or /reload.` Opened again, the browser still has the notice. The tool ends, Ctrl+R reloads, and the notice is gone. |

On the pin, Reload now only closes the browser. So the routes of the comparison stop before it. The route of Z4-busy disables an installed plugin on its page and compares the notice there.

Z3-settings crosses both ends of the tab strip and both hidden tabs: `Left` from Browse, then `Right` through Browse, Installed and Marketplaces back to Settings.

### Fault runs

Each fault changes what the result step reads, after the real keys. Production stays as it is.

| ID | Step | Fault | What the step then reads |
| --- | --- | --- | --- |
| Z1-key | 8 | lost notice | no row below `✓ Installed app.` |
| Z2-click | 9 | lost notice | `1–1 of 1` without the notice |
| Z3-settings | 10 | lost row | no `❯ Reload now` |
| Z4-busy | 12 | lost notice | `1–1 of 1` without the notice |

## Inventory rows

"Unit" means a test in `test/edge/`. A case proves its row with its scenario, its fault run and its frames. A row without a proof names the plan or the phase that owes it.

| Inventory row | Proved by, or owed by |
| --- | --- |
| G1, tabs in the order of the pin | Settings: case Z3-settings. Unit in `browser/tab-strip.test.ts`, titled `TUI-S5`. Messages: 03-02. Pending: Phase 7. |
| G2, `Messages (N)` in the strip | 03-02 |
| G3, a message never moves the layout | Unit in `browser/plugin-browser.test.ts`, titled `TUI-S30`: only the width of the terminal decides the form of the strip, at 79, 80, 87 and 88 columns. 03-02 adds the label with its count and must check the same widths with `Messages (100+)`. |
| G4, the count beside the compact strip | 03-02 |
| G5, Scope row of Messages | 03-02 |
| G6, a row of Messages | 03-02 |
| G7, the command in the second line | 03-02 for one command, with a unit test for several. Phase 4 for the batches that make them. |
| G8, newest first | 03-02 |
| G9, `Clear messages ^L` | 03-03 |
| G10, the question before Clear | 03-03 |
| G11, the page of a message | 03-02 for the text, `Open plugin` and `Dismiss message`. 03-06 for `Open marketplace`, 03-07 for `Retry`. |
| G12, the empty text | 03-02 |
| G13, `Open marketplace` | 03-06 |
| G14, the fixture of 105 messages | 03-02, for the comparison only |
| N1, a success clears | 03-03 |
| N2, an error stays until its page changes | 03-03 |
| N3, `See Messages.` after an error that can be tried again | 03-07 |
| N4, at most two rows | 03-03 |
| N5, a long success starts with `See Messages.` | 03-03 |
| N6, the notice and its click | Cases Z1-key and Z2-click. Unit in `browser/plugin-browser.test.ts`: the rows "reload notice" of the `TUI-S83` table, and the tests titled `PBO-06` for the first and last cell, a row without a due reload and a result of two rows. |
| N7, Ctrl+R on every page while a reload is due, and only then | Cases Z1-key and Z3-settings. Unit in `browser/plugin-browser.test.ts`, titled `PBO-06`: a list, a search field and a page, with and without a change. |
| N8, which results make a reload due | 03-05 for Fetch. For the other commands: unit in `browser/plugin-browser.test.ts`, "a result with reload … counts after the browser closed". |
| F1, `Fetch` on a plugin page | 03-05 |
| F2, `Fetch plugins` on a marketplace page | 03-06 |
| F3, a form that only names its scope runs at once | 03-05 |
| F4, the scope page of `Fetch plugins` | 03-06 |
| F5, results of a fetch | 03-06, and 03-05 for one plugin |
| F6, a failed fetch | 03-05 |
| F7, the scope in the result | 03-05 |
| F8, the page after a fetch | 03-05 |
| F9, an unavailable plugin leaves the selection | Phase 4 |
| R1, R2, R3, R4, R5, R6, R7 | 03-07 |
| S, `Reload now` | Case Z3-settings. Unit in `browser/plugin-browser.test.ts`: the tests titled `TUI-S5` and `PBO-06` about Settings, and the rows of the `TUI-S83` table for the item and its note. |
| S, Autoapply | Phase 7 |
| S, Import, Reset, Help | Phase 8 |

## Reviewed differences

| Reviewed difference | Decision |
| --- | --- |
| Reload now closes the browser on the pin and reloads nothing | The pin has no Pi behind it. Only Pi runs the steps after it. |
| Pi keeps the notice after a refused or failed reload, the pin forgets it on Ctrl+R | T-03-02: no code can see that a reload failed, so only a new load of the extension ends the notice. |
| Z3-settings: the pin needs three more Down keys to reach `Reload now` | The rows above it come in Phases 7 and 8. |

## Prohibitions that a person must judge

No tool checks these sentences as a whole. Each row says where to look.

| Rule | Where the proof is |
| --- | --- |
| PBO-06. The browser must never drop the reload notice before Pi has reloaded, and no text may claim a reload that did not happen | `browser-session.ts` has no code that clears the flag. Case Z4-busy, and the unit tests in `register.test.ts` titled `PBO-06`. Only Pi itself prints that it reloaded |
| PBO-06. No text may ask the user to restart Pi (NFR-2) | The refusal names Reload now and `/reload`. The notice and Settings name Reload now |

## Pi only

The pin draws screens and has no Pi behind it. It cannot show these results, so only Cucumber in a real Pi and unit tests prove them.

| Behavior | Proof |
| --- | --- |
| The same Pi has the new skill, or has it no longer, after Reload now | Cases Z1-key, Z2-click and Z3-settings ask the running Pi for its skills before and after. |
| A busy Pi refuses, and the text names the next step | Case Z4-busy. Unit in `handlers/plugin/reload.test.ts` for both texts. |
| The notice survives closing the browser and a refused, rejected or empty reload, and ends with a new load of the extension | Case Z4-busy. Unit in `register.test.ts`, titled `PBO-06`. |
| The browser asks for the reload once, and only after its view is gone and its last operation has ended | Unit in `handlers/plugin/browse.test.ts`, titled `PBO-06`. Today no key but Ctrl+C works during an operation, so a reload during one cannot start. 03-04 opens the browser for keys then and must test that order. |
| A reload that fails halfway | Not proved. Pi has no way to force it, so a unit test only covers that the notice stays when `reload()` rejects. |

## Evidence

### Reload now and Settings

All runs were on 2026-12-24 on Linux. The comparison ran on revision `0326e2f5`, the Cucumber runs on `167a2e6e`. Between them only one expected text in install-results.feature changed, which the comparison does not run. The commits after them change the ledger and planning files.

| Check | Result |
| --- | --- |
| `tui-scenarios.mjs` | 149 of 149 shared scenarios on the pin |
| `tui-compare.mjs --self-test` | 40 of 40 |
| `npm run test:tui` | 2 of 2, dark and light |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 348 of 348 cells, 4,302 steps, none failed. 5 minutes in three parts: `/var/tmp/pbt/pi-tui-compare-VyOJiU`, `-5g0kGd` and `-dSeCky` |
| Cucumber with faults | adapter 185 of 185 and builtin 6 of 6 fail with an assertion at their named step |
| Cucumber without faults | adapter 185 of 185, builtin 6 of 6. Reports of both runs: `/var/tmp/pbt/browser-cases.aF515Z` |
| Ledger | 191 rows, and the replay of the reports is equal to it. Four rows are new. 36 older rows have a new digest, because their text has the new notice, and N3 because it crosses Settings. No older row has another step, fault or assertion |

Z1-key, Z2-click and Z3-settings also matched at 60 by 20, 61 by 21, 79 by 24, 80 by 24 and 100 by 32 in dark, light and monochrome, 48 cells with the default size, on revision `a3fbd45f`. The full matrix of every case (`--all`) was not run. The last plan of this phase runs it.

The first recording found one scenario that the change had made wrong. R8 opened the browser again after an install and expected no notice. That was right while each browser forgot its changes. It now expects the whole page with the notice (`167a2e6e`). The reports of that recording are in `/var/tmp/pbt/browser-cases.l7Akua` and prove nothing for the ledger.
