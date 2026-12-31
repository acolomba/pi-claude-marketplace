---
phase: 03-fetch-messages-and-reload
plan: "01"
subsystem: ui
tags: [tui, browser, reload, settings, tui-compare]
requires:
  - phase: 02-search-and-navigation
    provides: "The pointer rows, the search fields, the page keys and the evidence ledger"
provides:
  - "Reload now by Ctrl+R, by a click on the notice and from Settings, through the code of /claude:plugin reload"
  - "One browser session for each load of the extension, which remembers that a reload is due"
  - "The Settings tab with Reload now, and a tab strip with its own module"
  - "A refusal for a busy Pi that names the next step in the browser"
  - "Comparison tools that take a missing tab or a missing Settings row out of a frame of the pin"
  - "Cases Z1-key, Z2-click, Z3-settings and Z4-busy, and 03-CASES.md"
affects: [03-fetch-messages-and-reload, plugin-browser, tui-compare]
actuals:
  tokens: 46186
  tasks: 3
  commits: 6
plan_head_before: cd505e1df56ec6669796b1dc866657b1e43e3630
plan_head_after: 18c61cdb3390da10d852dfdcc01112351f10f3f9
tech-stack:
  added: []
  patterns:
    - "A rule of the comparison has a due phase, and a hidden tab makes the pin take the same key again"
    - "State that outlives one browser is in BrowserSession, made once in registerClaudePluginCommand"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/tab-strip.ts
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/tab-strip.test.ts
    - features/plugin/tui/reload-now.feature
    - features/step_definitions/plugin/reload-now.steps.ts
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/pointer.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/reload.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - features/support/pi-process.ts
    - features/support/world.ts
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-browser-evidence.json
key-decisions:
  - "Nothing clears a due reload. Only a new load of the extension, which makes a new session, ends the notice."
  - "The browser closes first, and then the handler of /claude:plugin reload runs its own busy check."
  - "A busy Pi answers the browser with the next step in the browser. The typed command keeps its old text."
requirements-completed: [PBO-06]
coverage:
  - id: D1
    description: "Ctrl+R on any page reloads Pi after a change, and the installed plugin works in the same Pi."
    requirement: PBO-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reload-now.feature (Z1-key)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts and test/edge/handlers/plugin/browse.test.ts (PBO-06)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A click on the notice and Reload now in Settings reload Pi, Settings also without a change."
    requirement: PBO-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reload-now.feature (Z2-click, Z3-settings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A refused reload keeps the notice and says what to do next."
    requirement: PBO-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reload-now.feature (Z4-busy)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/reload.test.ts and test/edge/register.test.ts (PBO-06)"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of the two prohibitions of PBO-06."
  - id: D4
    description: "Every case of the browser matches the pin and has its evidence again."
    verification:
      - kind: other
        ref: "tui-compare.mjs, 348 cells. tui-browser-cases.mjs --audit-cases, 185 and 6"
        status: pass
    human_judgment: false
duration: 125min
completed: 2026-12-24
status: complete
---

# Phase 03 Plan 01: Reload now and Settings Summary

**A user reloads Pi from any page of the browser, by Ctrl+R, by a click on the notice or from the new Settings tab, and a busy Pi says what to do instead.**

## What changed

- `Changes applied. Reload now ^R` stands at the bottom of every page while a reload is due, also in a browser that was opened again. It takes a click over its whole text.
- Settings is the last tab. It has `Reload now`, and that works without a change too.
- The browser closes, its last operation ends, and then the handler of `/claude:plugin reload` runs.
- In a busy Pi the browser's request gets `The session is busy, so plugins were not reloaded. Wait until it is idle, then use Reload now or /reload.`
- The comparison takes Messages, Pending and the unfinished rows of Settings out of the frames of the pin. Each rule has a due phase. 03-CASES.md lists them with the work that ends each one.

## Commits

- `f1550722` feat(browser): reload Pi from the browser with Ctrl+R
- `cc806850` test(browser): start every test Pi from the warm compile cache
- `a3fbd45f` feat(browser): add Settings with Reload now and a clickable notice
- `0326e2f5` feat(browser): say what to do when Pi is too busy to reload
- `167a2e6e` test(browser): expect the reload notice in a browser opened again
- `18c61cdb` test(browser): record the evidence for Reload now and Settings

## Red runs before the source change

All with Cucumber, profile adapter. The logs are in `/var/tmp/pbt/`.

| Case | Failing step | Message | Log |
| --- | --- | --- | --- |
| Z1-key | The rows after the install | Pi showed `Run /reload after closing.` in place of the new notice | `0301-red1.log` |
| Z1-key, with the new notice only | Ctrl+R | `terminal text Reloaded keybindings timed out after 20000 ms` | `0301-red2.log` |
| Z2-click | The click on the notice | `terminal text Reloaded keybindings timed out after 20000 ms` | `0302-red.log` |
| Z3-settings | `the plugin browser has no search field` | Found `Search marketplaces…`, because Left went to Marketplaces | `0302-red.log` |
| Z4-busy | The refused Ctrl+R, after 11 passed steps | Pi printed `Ask again once it is idle.` | `0303-red.log` |

Z1 to Z3 passed on the pin before they ran in Pi. Z4 needs a busy Pi, which the pin does not have.

## Verify commands

| Command | Exit | Result |
| --- | --- | --- |
| Search for the old notice text | 0 | No hit |
| `tui-compare.mjs --self-test` | 0 | 40 of 40 |
| `tui-scenarios.mjs` | 0 | 149 of 149. The four scenarios of Task 2 alone: 4 of 4 |
| Cucumber, `reload-now.feature` in Task 1 | 0 | 1 scenario, 14 steps |
| Cucumber, `reload-now`, `search`, `catalog-text` | 0 | 38 scenarios, 857 steps |
| Cucumber, `reload-now.feature` and `plugin/reload.feature` | 0 | 8 scenarios, 102 steps |
| `test:coverage:direct`, six pairs | 0 each | browser-session, tab-strip, plugin-browser, browse, reload, register |
| `plugin-picker.test.ts` | 0 | 93 of 93 |
| `tui-compare.mjs --case`, Task 1 | 0 | 26 cells matched. `/var/tmp/pbt/pi-tui-compare-ldqJoH`, `-TxAyDt`, `-tDej8z`, `-zNcx8C` |
| `tui-compare.mjs --case`, Task 2 | 0 | 48 cells matched. `/var/tmp/pbt/pi-tui-compare-xhADjA`, `-vFTqJj`, `-2MqfzZ`, `-KwF0Ro` |
| `tui-compare.mjs --case`, every case at two sizes | 0 | 348 cells, 4,302 steps matched. `/var/tmp/pbt/pi-tui-compare-VyOJiU`, `-5g0kGd`, `-dSeCky` |
| Cucumber with faults, adapter and builtin | 1, 1 | 185 of 185 and 6 of 6 fail at their named step. `/var/tmp/pbt/browser-cases.aF515Z` |
| Cucumber without faults, adapter and builtin | 0, 0 | 185 of 185 and 6 of 6, same folder |
| `--test-audit` | 0 | 6 of 6 |
| `--audit-cases`, also as a replay of the reports | 0 | adapter 185, builtin 6 |
| `npm run test:tui` | 0 | 2 of 2 |
| `npm run test:modules` | 0 | On `0326e2f5`. Later commits change one feature file, the ledger and planning files |

The long comparisons ran in three or four parts side by side, with every part at exit 0. I did not run `npm run check` or `tui-compare.mjs --all`.

## Deviations from Plan

**1. [Rule 3 - Blocking] A new test Pi compiled the whole extension within its start limit**

- **Found during:** Task 1. After a source change the terminal did not start within 15 seconds.
- **Fix:** `{home}/tmp/jiti` of every test Pi is a link to the cache that the shared Pi warms. A start took 24.4 seconds before and 4.7 after. No limit changed. This also resolves the item in 02's `deferred-items.md`.
- **Files:** `features/support/pi-process.ts`, `features/support/world.ts`. **Commit:** `cc806850`

**2. [Rule 1 - Bug] One older scenario asserted the old behavior**

- **Found during:** Task 3, in the first full recording (184 of 185 passed). R8 opened the browser again after an install and expected no notice.
- **Fix:** it expects the whole page with the notice, as D-19 says. This replaces two text checks with exact rows. Everything was recorded again, and the first recording is not used.
- **Files:** `install-results.feature`. **Commit:** `167a2e6e`

**3. Small changes against the text of the plan**

- The route of Z1-key has one Back less, because the plan's route closed the pin too early.
- Step texts say `pi`, and the feature is titled "Plugin TUI reload now". `check:features` asks for both.
- In `tui-compare.mjs` the walk over hidden tabs is `stepToShown` and `shownFrame`. In `tui-scenarios.mjs` it is `passHiddenTabs`.
- Z4-busy has its own step for the refused key, and closes the browser before the tool ends, because Pi shows the reply only without the browser.
- `plugin-info.feature` shows the notice too, so it changed although the plan does not list it.
- The guard for the project root did not run before my very first edit. It ran after that and before every commit, always with exit 0.

## Known Stubs

None. Settings hides Autoapply, Import, Reset and Help until they work, and the strip hides Messages and Pending.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-03-01: case Z4-busy. T-03-02: the unit tests titled `PBO-06` in `register.test.ts`. T-03-03: the reload runs after `settle()`, and a unit test proves the order after the view is gone. T-03-04: the self-tests of the tab and Settings rules.

## Open assumption about PBO-06

Nothing proves what a reload that fails halfway leaves behind. Pi has no way to force such a failure. A unit test covers only that the notice stays when `reload()` rejects.

Today only Ctrl+C works while an operation runs, so no test starts a reload during one. The plan that opens the browser for keys during an operation must add that test.

## Decisions to revisit

| Choice | Alternative | Later cost |
| --- | --- | --- |
| Settings comes before Messages | Both at once | None after 03-02 |
| The refusal has its own text in the browser: `Wait until it is idle, then use Reload now or /reload.` | Claude Code's words, as in the typed command | One text, one unit test and Z4-busy |
| The browser closes before the busy check | Check first and stay open | A busy check in the browser, a notice on the page, and new frames without a reference on the pin |
| Three rules of the comparison are due inside this phase | Delete them at once and accept red cases until the plans land | None after the last plan |
| The case IDs have the letter Z | The letters of the inventory, which older cases already use | New IDs in four files and the ledger |
| Every test Pi shares the compile cache of the shared Pi | One cache for each run, warmed before the first scenario | A few lines in two files, and one slow start for each run |
| The notice stays after a refused, failed or empty reload | Clear it on Ctrl+R, as the pin does | A new rule for when it returns, and a risk against PBO-06 |

## For the next plan

- `tabs` in `tab-strip.ts` is the one list of tabs. A new tab needs an entry in `queries`, `scopes` and `nouns` of `plugin-browser.ts`, and the compiler asks for them.
- The next plan deletes the entry for Messages in `hiddenTabs`. The compact strip then says 1/5.
- A change of the notice, the strip or a tab changes the digest of about 36 ledger rows, so plan one full recording. It takes about 20 minutes with four runs side by side.
- A state that outlives one browser belongs in `BrowserSession`.
- Do not delete the ESLint cache. A lint without it needs more than Node's default memory and about 9 minutes.

## Self-Check: PASSED

- The files in `key-files` exist, and the six commits are in the history of `features/tui`.
- STATE.md, ROADMAP.md, REQUIREMENTS.md and PROJECT.md are unchanged.
