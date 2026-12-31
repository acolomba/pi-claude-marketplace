---
phase: 03-fetch-messages-and-reload
plan: "06"
subsystem: ui
tags: [tui, browser, fetch, cancel, progress, tui-compare]
requires:
  - phase: 03-fetch-messages-and-reload
    provides: "Fetch for one plugin, the one running operation with its row, and messages with causes"
provides:
  - "Fetch plugins on the page of a marketplace, and for All, Project or User from Actions ^A on Installed"
  - "FetchControl: progress events and a stop for the one fetch loop"
  - "Cancel ^X for a fetch, by key and by click, and a stop when the browser closes"
  - "One result and one message for a fetch of several plugins: fetchReport and fetchEnd"
  - "Open marketplace on the page of a message"
  - "Cases X6-market to X12-lock and the faults lost cancel and wrong reason"
affects: [03-fetch-messages-and-reload, plugin-browser, tui-compare]
actuals:
  tokens: 46940
  tasks: 3
  commits: 3
plan_head_before: f1c859c9d10cc77544b5b63a6aa71549343bc008
plan_head_after: 744e482ae827762b781da7574af9c42aeb7c6e92
tech-stack:
  added: []
  patterns:
    - "The fetch loop reports events, and the browser counts only those events"
    - "A failure after a stop is canceled, whatever kind its error has"
key-files:
  created:
    - features/plugin/tui/fetch-many.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/fetch.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/fetch.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - test/orchestrators/plugin/fetch.test.ts
    - test/edge/handlers/plugin/fetch.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/shown-command.test.ts
    - test/architecture/plugin-picker.test.ts
    - features/lib/plugin-picker.ts
    - features/step_definitions/plugin/operations.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - .planning/phases/03-fetch-messages-and-reload/03-CASES.md
key-decisions:
  - "Cancel ^X stands in the row of the running fetch and works on every page"
  - "A stopped fetch counts fetched, failed, canceled and not started plugins, from the events of the loop alone"
  - "A catalog that cannot be read has no number and makes the result an error"
  - "Actions ^A stands on Installed only with an installed plugin and something to fetch"
requirements-completed: []
coverage:
  - id: D1
    description: "The page of a marketplace fetches its plugins, and Installed fetches every plugin of a scope or of both. A scope with nothing to fetch cannot be chosen."
    requirement: PBC-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch-many.feature (X6-market, X7-all, X8-none)"
        status: pass
    human_judgment: false
  - id: D2
    description: "While several plugins are fetched, the row names the current one and counts those that are done. Only plugins that use git count."
    requirement: PBO-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch-many.feature (X9-cancel)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/fetch.test.ts and test/edge/browser/operation.test.ts, titled PBO-02"
        status: pass
    human_judgment: false
  - id: D3
    description: "Cancel stops a fetch, and the result says what was fetched, what was canceled and what was not started."
    requirement: PBO-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch-many.feature (X9-cancel, X10-again)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts and test/orchestrators/plugin/fetch.test.ts, titled PBO-03"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its three prohibitions. This summary and 03-CASES.md say where to look."
  - id: D4
    description: "Closing the browser cancels a fetch, and its message waits in the next browser."
    requirement: PBO-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch-many.feature (X11-closed)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A lock held by another process fails only the plugins of its scope."
    requirement: PBC-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/fetch-many.feature (X12-lock)"
        status: pass
    human_judgment: false
completed: 2026-12-25
status: complete
---

# Phase 03 Plan 06: Fetch many plugins, with progress and Cancel Summary

The browser fetches the plugins of a marketplace, of a scope or of both scopes. Its row says how far it is, and Ctrl+X stops it: `⊘ Fetch canceled: 1 fetched, 1 canceled, 1 not started.`

## What changed

- The page of a marketplace has `Fetch plugins` when one of its plugins has a source to fetch.
- `Actions ^A` on Installed opens `Plugin actions`, and `Fetch plugins` there asks for `All`, `Project` or `User`. A scope with no source says so and cannot be chosen.
- The row reads `Fetching two@gits: 1 of 3 done   Cancel ^X`. After Cancel it reads `Canceling…` until the command has ended.
- The result is one line and one message, also for both scopes. The message names the plugins of each group.
- Closing the browser stops the fetch. Its message waits in the next browser.
- `Open marketplace` on the page of a message opens the marketplace that was fetched.
- The fetch loop in `orchestrators/plugin/fetch.ts` is still the only one. It takes an optional control that follows it and stops it.

## Commits

| Commit | Title |
| --- | --- |
| `f348210c` | feat(browser): fetch a marketplace and stop it in the middle |
| `b24e7677` | feat(browser): fetch every plugin of a scope or of both |
| `744e482a` | test(browser): record the evidence for fetching many plugins |

## The three prohibitions, for a person to judge

### Nothing says canceled for a fetch that ended, or for a change of an installation

- `outcomeOf` in `orchestrators/plugin/fetch.ts` calls a source canceled only when its row is a failure and the stop had already come. A source that finished after the stop is `fetched`. A failure before the stop stays `failed`, and so does `lock held`.
- `fetchReport` in `edge/browser/operation.ts` counts only the events of the loop. An unexpected error that ends the loop gets no report, so it names no plugin.
- `begin` in `edge/browser/plugin-browser.ts` makes an `AbortController` for the action `fetch` alone. Every other operation has nothing to stop. `finish` drops it as soon as the command has ended, before the lists are read again.
- Unit, `plugin-browser.test.ts`: "a fetch that finished before the stop keeps its result", "a fetch whose command ended cannot be canceled while the lists are read", "an installation change has no Cancel, no control and no key for it".
- Unit, `fetch.test.ts`: a stop between two sources, before the first, after the last, and during one that still finishes.
- X9 compares the text with the log of the host, and with the three plugins, the configuration and the record afterwards.

### The abort scope surrounds only the call of the fetch handler

- `selectedHandler` in `edge/handlers/plugin/browse.ts` has the only call of `runWithGitAbortSignal` in the browser. Its body is one call of `handlers.fetch`. The checks before it and the refresh after it are outside.
- Unit, `browse.test.ts`: "Cancel stops the git commands of the fetch alone". A real git command runs before, during and after the fetch. Only the one during the fetch is stopped.

### The output of the typed `/claude:plugin fetch` does not change

- The control is optional, and the router passes none. Without one, the loop runs as before.
- The diff of `test/orchestrators/plugin/fetch.test.ts` and of `test/edge/handlers/plugin/fetch.test.ts` removes no line, so every older expectation still holds.
- `features/plugin/fetch.feature` is unchanged, and its 13 scenarios pass (`/var/tmp/pbt/0306-typed.log`).
- Unit, `fetch.test.ts`: "following a fetch of … does not change what it prints", for four targets.

## Red runs

| Run | Result | Log |
| --- | --- | --- |
| X6 and X9 before the source change | exit 1, both failed | `/var/tmp/pbt/0306-red1.log` |
| X7, X8 and X12 before the source change | exit 1, the three failed. X10 and X11 already passed | `/var/tmp/pbt/0306-red2-keep.log` |
| X10 and X11 with a temporary mutation: one abort signal for every fetch, and closing without the stop | exit 1, exactly these two failed. The mutation was removed | `/var/tmp/pbt/0306-mut2.log` |
| X6 to X12 with faults | exit 1, each fails at its named step | `/var/tmp/pbt/browser-selected.GL2eUE` |

## Verify commands

| Command | Exit | Result |
| --- | --- | --- |
| Cucumber, adapter, fetch-many.feature and `features/plugin/fetch.feature` (first task) | 0 | 15 of 15 |
| Direct coverage of the seven pairs of the first task | 0 | complete |
| `test/architecture/plugin-picker.test.ts`, then ESLint on fetch.ts and `edge` | 0 | 122 passed, no finding |
| `tui-compare.mjs --self-test` | 0 | 42 of 42 |
| `tui-scenarios.mjs` | 0 | 167 of 167 |
| Cucumber, adapter, fetch-many.feature and fetch.feature of the browser | 0 | 12 of 12 |
| Direct coverage of operation, plugin-browser, browse, shown-command and open-pages (second task) | 0 | complete |
| `tui-compare.mjs`, X6 to X12 at every size and theme | 0 | 112 of 112 cells. `/var/tmp/pbt/pi-tui-compare-Ctjy26` |
| `tui-compare.mjs`, every case at its default size and at 60 by 20, in four parts | 0 | 410 of 410 cells, 5,452 steps |
| Cucumber with faults, all browser features | 1, as it must | adapter 216 of 216 and builtin 6 of 6 failed at their named step |
| Cucumber without faults, all browser features | 0 | adapter 216 of 216, builtin 6 of 6. Reports: `/var/tmp/pbt/browser-cases.QIIksy` |
| X9, X11 and X12 three times in a row | 0, 0, 0 | 3 of 3 each time. `/var/tmp/pbt/triple-1.log` to `-3.log` |
| `tui-browser-cases.mjs --test-audit` | 0 | passed |
| `tui-browser-cases.mjs --audit-cases` | 0 | adapter 216, builtin 6 |
| `npm run test:tui` | 0 | no failure |
| `npm run test:modules` | 0 | no failure (`/var/tmp/pbt/0306-modules.log`). The reporter prints failures only, so there is no count |

The list of all cases has 408 entries, and `K10-refuse` adds one more cell to each of its two. 404 of the 410 cells are different, because six cases have 60 by 20 as their default size.

`npm run check` was not run here.

**Time from Ctrl+X to the result in X9:** 2,052, 2,042 and 2,050 ms. This is the design of `platform/process-run.ts`. It waits one second after it asks git to end and one more after it kills the process group, also when git ends sooner.

## Flagged assumption, still open

The edge probe could not classify PBO-03. This plan assumed two things:

- Fetch is the only operation that can be canceled.
- A canceled fetch changes no installation. X9, X11 and X12 find the configuration and the record unchanged.

After Cancel, the ssh check (3 seconds) and a local git command still run to their own end. Nothing proves that every git and every credential helper of a user stops within two seconds. The runs above used one git, on Linux, with a local host.

## Deviations from Plan

1. **[Rule 1 - Bug] The sentence under a scope had the wrong color.** Pi drew it muted. The comparison of X8 showed that the pin draws it in the normal color. Commit `b24e7677`.
2. X10 and X11 could not fail before their source change, because the stop and the abort in `dispose` came with the first task. A temporary mutation proves them.
3. `lock held` stays a failure after a stop, because no git ran for that plugin. A plugin whose files are still not there after its fetch counts as failed.
4. The code and texts for a catalog that cannot be read came with the first task, not the second.
5. X9 has one more step, which reads the row above the hints. The fault `lost cancel` needs a step with a result.
6. The fault of X12 has its own name, `wrong reason`. The first version extended `wrong message`, and that put one function over the complexity limit.
7. The routes click `Fetch plugins`. In a narrow terminal the page of a marketplace has one more row, `Info`, so Down does not reach the same row at every size.
8. The rule that hides `Actions ^A` on Installed now looks at the fixture: it hides the control only where no plugin has a git source. The list of plugin names that the comparator reads with their boxes gained `one`, `two` and `three`. `pickerControls` no longer drops `Actions ^A`.
9. The unit test "the row names the fetch, and a second one waits" got the new texts with `Cancel ^X`.
10. The whole ledger was replayed. Seven rows are new. W1-move and W2-busy have a new line number, because their step stands lower in `operations.steps.ts` now.
11. `open-pages.ts` was not in the plan's list. It names the kinds of pages. `browser-session.test.ts` and `tui-reference.mjs` were in the list and needed no change.

Four commit attempts failed in the hook: a feature title, a lint rule, the complexity limit of deviation 6, and Prettier, which rewrote one line. Each was fixed in the source, with no check skipped.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-03-21: the groups come from the events of the loop, as the first prohibition says.
- T-03-22: the scope holds one call, as the second prohibition says.
- T-03-23: `dispose` stops the fetch before it waits. X11 sees the request end at the host.
- T-03-24: `begin` refuses a second operation. The sources run one after another.
- T-03-25: X12 holds the lock of one scope from another process. The plugin of the other scope is fetched.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| Ctrl+X, and `Cancel ^X` in the row of the progress | A page with a button | Medium: another page and its scenarios |
| `Fetching two@gits: 1 of 3 done`, and the groups `fetched`, `canceled` and `not started` | Other words | Small: `operation.ts` and the scenarios |
| `Actions ^A` on Installed only with an installed plugin and something to fetch | Always, with a page that says that there is nothing | Small |
| A catalog that cannot be read is an error without a number, also beside fetched plugins | Count it as one failed plugin | Small: `fetchEnd` |
| `Fetched 1 of 2 plugins.` with the error mark | A success with a warning | Small |
| One message for a whole fetch, also for both scopes | One message for each scope | Medium |
| A marketplace that both scopes have is fetched in the scope of its page | A form with Scope, as on the pin | Small |

## For the next plan

- **With no installed plugin a fetch of every plugin cannot be reached.** `Actions ^A` is absent on an empty Installed, as on the pin. The page of each marketplace still has `Fetch plugins`.
- The selection of a message can now be a `BulkFetch`, which has no `plugin`. `selectionOf` in `plugin-browser.ts` keeps what a retry needs. A canceled or partly failed fetch keeps the whole selection, so a retry of it asks for every plugin again. Pinned plugins that are already here cost no request.
- `messageItems` puts `subjectItems` first and `Dismiss message` last. `Retry` belongs there.
- `BrowserResult.canceled` is for one plugin, and `BrowserResult.report` for several. `endOf` turns both into words.
- `Fetch plugins` and its scope page have no rule in the comparison any more. `Actions ^A` and `Prune unused dependencies` are still hidden until Phase 5.
- `offersFetch` in `tui-compare.mjs` decides about `Actions ^A` from the fixture. A new fixture with a git plugin shows the control on both sides.
- `everywhere` and `remotes` in `tui-browser-cases.mjs` give git plugins in both scopes.
- A line added to a step file moves the recorded line numbers of its steps. The audit does not report that. Only a full replay corrects them.
- Counts now: 216 adapter and 6 builtin scenarios, 167 on the pin, 222 ledger rows, 42 self-tests.

PBC-05, PBO-02 and PBO-03 stay open for the orchestrator to close, because later plans of this phase use them too.

## Self-Check: PASSED

The files, commits, logs and report folders named above exist.
