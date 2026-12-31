---
phase: 03-fetch-messages-and-reload
plan: "05"
subsystem: ui
tags: [tui, browser, fetch, git-source, tui-compare]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "One running operation with its row and result, messages with causes, and the refresh of open pages"
provides:
  - "Fetch on the page of a remote plugin, and of a git source without a pinned commit"
  - "A result with a reason and causes, or with nothing to do: BrowserResult.failure and BrowserResult.unchanged"
  - "The source of each catalog entry for the select hook of the list"
  - "The scope check in front of every action of the browser, as for a typed command"
  - "Git plugins from repositories on disk in the comparison"
  - "Cases X1-fetch to X5-fail and the fault lost action"
affects: [03-fetch-messages-and-reload, plugin-browser, tui-compare]
actuals:
  tokens: 27993
  tasks: 3
  commits: 3
plan_head_before: 1361a2f5d3372ab07b0016aa8ec10167433447de
plan_head_after: 7a5c1ff1ab5100cdce5bfefae308c57c91653e8f
tech-stack:
  added: []
  patterns:
    - "The handler turns a catalog source into one boolean, so that no source reaches the browser"
    - "A form opens only when it has something to choose"
key-files:
  created:
    - features/plugin/tui/fetch.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/shown-command.test.ts
    - test/edge/browser/browser-list.test.ts
    - test/edge/browser/info-rows.test.ts
    - test/edge/browser/open-pages.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/plugin/list-flow.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/plugin-info.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - docs/interactive-tui-harness.md
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
key-decisions:
  - "A failed fetch names the reason of the command, and its causes stand on the page of the message"
  - "The message names /claude:plugin fetch, which is the handler that runs"
  - "A form for one scope and no layer is skipped, so Fetch runs with one key"
  - "The message of an ended command keeps its causes when the lists cannot be read after it"
requirements-completed: []
coverage:
  - id: D1
    description: "The page of a remote plugin fetches it, and the page, Info and the lists then show what it contains."
    requirement: PBC-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch.feature (X1-fetch)"
        status: pass
    human_judgment: false
  - id: D2
    description: "A folder plugin, and a pinned plugin that is here, offer no Fetch."
    requirement: PBC-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch.feature (X2-none)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts, offers Fetch for / offers no Fetch for"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its prohibition. 03-CASES.md says where to look."
  - id: D3
    description: "A fetch in one of two scopes names it, and leaves the other scope byte for byte alone."
    requirement: PBC-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch.feature (X3-scope)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Search, filters, chosen marketplaces and the marked action survive a fetch."
    requirement: PBC-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch.feature (X4-keep)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A failed fetch gives its reason, keeps the version that was there and changes no installation. Its text holds no credential."
    requirement: PBC-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch.feature (X5-fail)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts and test/edge/browser/plugin-browser.test.ts, titled PBO-04"
        status: pass
    human_judgment: false
  - id: D6
    description: "Opening the browser, a page or Info sends no request. A second operation waits during a fetch."
    requirement: PBO-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch.feature (X1-fetch, the request log at each step)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts, titled NFR-5"
        status: pass
    human_judgment: false
completed: 2026-12-25
status: complete
---

# Phase 03 Plan 05: Fetch for one plugin Summary

The page of a remote plugin offers `Fetch`. Enter runs the handler of `/claude:plugin fetch`, and then the page, Info and the lists say what the plugin contains: `✓ Fetched ghp.`

## What changed

- `Fetch` stands before `Info` when the plugin is remote, or when its git source has no pinned commit. The handler decides this from the catalog and passes only a boolean to the browser.
- It runs at once. Only when both scopes can fetch the plugin does a form ask for the scope, and it starts at the scope of the page.
- The result names the scope only when the other scope has the plugin installed.
- A failure gives the reason of the command. The causes and the output of git are on the page of the message, after the existing redaction.
- The marker stays on `Fetch`, or goes to `Info` when nothing is left to fetch.
- Every action of the browser now passes the check of the scope folders before the check of the generation, as a typed command does.

## Commits

| Commit | Title |
| --- | --- |
| `0590f559` | feat(browser): fetch a remote plugin from its page |
| `1e336a2f` | test(browser): cover what a fetch leaves alone |
| `7a5c1ff1` | docs(browser): record the evidence for fetching a plugin |

## Red runs

| Run | Result | Log |
| --- | --- | --- |
| X1 in Pi before the source change | exit 1 at "the plugin browser shows these rows:" on the page: `❯ Info`, and no `Fetch` | `/var/tmp/pbt/0305-red1.log` |
| X1 to X5 with faults | exit 1, each fails at its named step | `/var/tmp/pbt/browser-cases.gH2viI` |

X2 to X5 were written after the first commit and had no red run before the source change. See Deviations.

## Verify commands

All on the final code. Logs without a folder are in `/var/tmp/pbt`.

| Command | Exit | Result |
| --- | --- | --- |
| Cucumber, adapter, fetch.feature and plugin-info.feature | 0 | 12 of 12, 5 of them in fetch.feature |
| Direct coverage of list-flow, operation, plugin-browser, shown-command, browse and register | 0 | complete |
| `tui-compare.mjs --self-test` | 0 | 41 of 41 |
| `tui-scenarios.mjs` | 0 | 164 of 164 |
| `tui-compare.mjs`, X1 to X5 at every size and theme | 0 | 80 of 80 cells |
| `tui-compare.mjs`, every case at its default size and at 60 by 20 | 0 | 396 of 396 cells, 390 of them different (`0305-full5.out`) |
| Cucumber with faults | 1, as it must | adapter 209 of 209 and builtin 6 of 6 failed at their named step |
| Cucumber without faults | 0 | adapter 209 of 209, builtin 6 of 6. Reports: `/var/tmp/pbt/browser-cases.gH2viI` |
| `tui-browser-cases.mjs --test-audit` | 0 | 6 of 6 |
| `tui-browser-cases.mjs --audit-cases` | 0 | adapter 209, builtin 6 |
| `npm run test:tui` | 0 | 2 of 2 |
| `test/architecture/plugin-picker.test.ts` | 0 | 116 passed |
| `npm run test:modules` | 0 | no failure (`0305-f-modules.log`). The reporter prints failures only, so there is no count |

`npm run check` was not run here.

## Deviations from Plan

1. **[Rule 1 - Bug] A failed refresh dropped the causes of a message.** After a failed fetch and a failed refresh, Messages would have lost the reason. The amended message now keeps the lines. Unit: "a failed fetch keeps its causes when the lists cannot be read after it". Commit `0590f559`.
2. X2 to X5 passed on their first correct run, because the code of the first task covers them. Their red proof is the fault run.
3. X3 presses Ctrl+S to show Project first. In the view of all scopes, both the pin and Pi show the installation of User in the place of the Project offer.
4. The comparison routes differ a little from the scenarios. X3 does not open Marketplaces, because the pin counts one plugin for each scope there. The plugin of the X5 route has no components. With components, the pin at 60 by 20 leaves out a blank row to make room for `Update now` and `Reinstall`, and that would have needed a new allowance.
5. On a narrow terminal, the rule for `info --fetch` also joins the scope to the row above when it fits there. Without that, the shorter command of Pi wraps in another place.
6. The fault `wrong scope` learned the text of this result, and `forged action` can add a row `Fetch`. Before, it could only change a quoted text.
7. The self-test has 41 tests and not 40. It started at 39 and gained two.
8. `docs/interactive-tui-harness.md` was not in the plan. Its text about one more End key was no longer true.
9. The whole ledger was replayed, and not only the new rows, because the faults share code. It is equal to the reports.

Three commit attempts of the first task failed in the hook: a complexity limit and a feature title, then types and lint. Each was fixed in the source, with no check skipped.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-03-17: `register.ts` makes one fetch handler for the command and the browser, and `browse.ts` imports no git module. X1 reads the request log before Enter and after Info.
- T-03-18: the browser still checks its selection as before, and now also the scope folders.
- T-03-19: a unit test fetches from a source with a password and finds it neither in the result nor in Messages. The source ends in the handler.
- T-03-20: X5 reads the version, the record and the configuration again after the failure.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The reason in the words of the command, such as `source missing` | The fixed `source unreachable` of the pin | Small: `fetchResult` in `browse.ts` and X5 |
| `/claude:plugin fetch` in the message | `/claude:plugin info --fetch`, which a remote plugin also accepts | Small: `shown-command.ts`, and one rule less in both tools |
| `Nothing to fetch: ghp is up to date.` for a plugin that is already here, and no error mark | An error, or the words of the command | Small |
| The marker follows its action, so it stays on `Fetch` when `Install` appears above it | Keep the row number | Small: one line in `showResult` |
| Repositories with `file://` addresses in the comparison | A loopback host as in Cucumber | Medium: the comparison would have to start a host and trust its certificate |
| A git source without a pinned commit always offers `Fetch`, also when nothing is new | Ask the host first, which NFR-5 forbids when a page opens | Medium |
| The scope check stands in front of every action of the browser, not only Fetch | Only in front of Fetch | Small, but the typed command has it for all |

## For the next plan

- `Fetch` of the pin is no longer hidden anywhere. `omitOffer` hides only `Install` and its note, until Phase 4. The rule for `info --fetch` on Messages is permanent and already works for any plugin.
- No rule hides `Fetch plugins` on a marketplace page. A route that opens the page of a marketplace with a git plugin shows it on the pin.
- `fetchResult` in `browse.ts` reads one row. A batch needs its own reader. `BrowserResult.failure` and `unchanged` can carry a retry (03-07).
- `fetchScopes` in `plugin-browser.ts` says which scopes can fetch a plugin, from `PluginEntry.fetchable`.
- The abort of a running fetch, also in `dispose` (race 16), is still owed.
- In a comparison fixture, `gits`, `ghp` and `remotely` in `tui-browser-cases.mjs` give a remote git plugin. For a plugin that is installed in one scope and remote in the other, set `remote: false` on the installed entry, and name Project first in the list of marketplaces.
- The routes now know the names `ghp` and `pin` in a list with boxes too.
- The marker of the pin passes every row that Pi does not have with one rule, `stepToShown`. It needs no new code for a new hidden row, only the row in `hiddenRows` (comparison) and `hiddenLabels` (scenarios).
- Counts now: 209 adapter and 6 builtin scenarios, 164 on the pin, 215 ledger rows, 41 self-tests.

PBC-05 stays open, because 03-06 adds the fetch of a marketplace and of several plugins.

## Self-Check: PASSED

The files, commits, logs and report folders named above exist.
