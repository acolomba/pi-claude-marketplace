---
phase: 04-compatibility-and-batch-installs
plan: "05"
subsystem: ui
tags: [tui, browser, selection, batch, install, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "The boxes, the form for all checked plugins and one typed install for each (04-04)"
provides:
  - "The page `Selected plugins` behind the form of a batch, with the page of each plugin behind it"
  - "A form and a list that follow the lists of the browser and leave with their last plugin"
  - "`i install` on a list without rows, and checks that end when a plugin cannot be installed any more"
  - "OfferCheck.isAdded: a batch into Project knows the marketplace that its first install took along"
affects: [plugin-browser, tui-compare, 04-06, 04-07]
actuals:
  tokens: 32874
  tasks: 3
  commits: 3
plan_head_before: 3d1ea31bf0940e15ad3aface60bbbdfd476bcd85
plan_head_after: 15a1c6bc6ff5cd6bcdecafc25d8f9f3357b23765
tech-stack:
  added: []
  patterns:
    - "Open pages of a batch hold no plugins. Each frame and each press compute them from the present lists"
    - "A refresh compares the installations before and after it, and ends the checks of what came in"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - extensions/pi-claude-marketplace/edge/browser/footer-hints.ts
    - extensions/pi-claude-marketplace/edge/browser/install-form.ts
    - extensions/pi-claude-marketplace/edge/browser/message-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/selection.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/selection.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - test/edge/handlers/plugin/browse.test.ts
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
key-decisions:
  - "The choice of a scope stays when the scope is not permitted for a while, and comes back with it"
  - "A read that finds a plugin unavailable ends its check at once, for both scopes"
  - "The check before each install of a batch accepts a marketplace that the same batch added, when it has the source that the user saw"
requirements-completed: []
coverage:
  - id: D1
    description: "The user reads, opens and installs each plugin of a batch from its form without losing the batch."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature (U3-scope, U5-list, U6-follow)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, Selected plugins"
        status: pass
    human_judgment: false
  - id: D2
    description: "The install key works on every list that can hold a checked plugin, also on an empty one, and on the page of a marketplace it takes only its plugins."
    requirement: PBL-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/selection.feature (Q4-none, Q5-market)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/footer-hints.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A check ends when the plugin cannot be installed any more or came into a scope."
    requirement: PBL-04
    verification:
      - kind: e2e
        ref: "features/plugin/tui/selection.feature (Q6-ends, Q7-removed, Q8-scope)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/selection.test.ts, TUI-S84 in test/edge/browser/plugin-browser.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The comparison hides no control of this phase."
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs, 252 cases at two sizes, and 9 cases at 16 sizes and themes"
        status: pass
    human_judgment: false
duration: 85min
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 5: Selected Plugins Summary

**The form of the checked plugins has a row `Selected plugins (N)`. It opens the list of them, each row opens the page of its plugin, and the form follows whatever changes there.**

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1. The page of the selected plugins | `d3d301d63` | feat(browser): list the selected plugins behind their install form |
| 2. The install key without a row, and checks that end | `8418e07a7` | feat(browser): keep the install key and the checks of plugins right |
| 3. Cases, faults and records | `15a1c6bc6` | test(browser): compare the selected plugins and the end of a check |

## Red results

Logs are under `/var/tmp/pbt`.

| Check | Result |
| --- | --- |
| `install-many.feature` in Pi before the change | Exit 1, 5 of 5 fail, because no form has the row `Selected plugins`. `red-pi-0405-1.txt` |
| `selection.feature` in Pi before the change | Exit 1, 1 of 8 fails. Q8 said `✓ Installed app.` without the scope. `red-pi-0405-2.txt` |
| Q8, one step further | Exit 1, `⊘ Installed fmt in Project scope. Failed: kit.` See deviation 1 |
| The form offers User to a plugin that only Project has | U3 fails, `m1.txt` |
| The form keeps the plugins it opened with | U6 fails, `m2.txt` |
| The hint of an empty list leaves out the install key | Q4 fails, `mut-Q4.txt` |
| `i` takes every checked plugin on the page of a marketplace | Q5 fails, `mut-Q5.txt` |
| A refresh keeps every check | Q7 and 5 unit tests fail, `mut-Q7.txt`, `mu2.txt` |
| A read that finds a plugin unavailable keeps its check | 3 unit tests fail, `mu1.txt` |
| Only the missing box ends a check, or the result names no scope | Q8 fails each time, `mut-Q8c.txt`, `mut-Q8b.txt` |
| Every case with its recorded fault | Exit 1: 264 of 264 fail with pi-mcp-adapter and 14 of 14 with the built-in MCP, each at its named step. `browser-cases.Z4Lo0P` |

Q4 to Q7 were green before this plan, through the rules of 04-04. Only the changed code above shows that they test something. **Q6 is the weak one:** three rules cover its result, and it fails only when all three are off (`mut-Q6.txt`). The unit tests show each of the first two alone.

## Green results

Production code did not change after `8418e07a7`.

| Check | Result |
| --- | --- |
| Direct coverage of each changed module | Exit 0, 100%, by hand and in the hook of each commit |
| `selection`, `filters`, `search`, `install` and `install-scope` features, adapter profile | Exit 0, 52 scenarios |
| `features/plugin/tui`, adapter and builtin profile | Exit 0, 264 and 14 scenarios |
| `tui-scenarios.mjs` | Exit 0, 194 of 194 on the pin |
| `tui-compare.mjs --self-test` | Exit 0, 41 of 41 |
| Comparison of all 252 cases at the first size and at 60x20 | Exit 0 in four runs, 504 cells and two more of the second run of K10-refuse. `pi-tui-compare-{AdQSj9,FQtpTQ,FYe62D,TRbCLe}` |
| Seven new cases and U2-one in 16 folders each | Exit 0 in four runs, 128 cells. `pi-tui-compare-{4oCtFd,8LnNpm,aABlt5,XWJNOG}` |
| Q7-removed in 16 folders | Exit 0, 16 cells. `pi-tui-compare-{fs5fmV,gjFkEA,nGNacL,xUetXc}` |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, adapter 264, builtin 14 |
| `npm run test:tui` | Exit 0, 2 of 2 |
| `npm run test:modules` | Exit 0 on `15a1c6bc6` |

`npm run check:merge` was not run here. The orchestrator runs it.

## Deviations from Plan

1. **[Rule 1 - Bug] A batch of several plugins from one User marketplace into Project installed only the first.** Q8 found it, and the code is from 04-04. The first install takes the marketplace along to Project (D-MF-04), and the check before the second one then said `The marketplace changed.` Now `runBatch` tells the check that the batch added the marketplace. The check still refuses another source, and a Base install while only Local declares the marketplace. `batch.ts` and `browse.ts` with their tests are outside the file list of the plan.
2. **The commit of task 2 needed a second try.** The hook found a type error in `installRemote` that I had missed, because my own `tsc` run could end at a time limit without a message. Fixed before the commit.
3. **Q7 has a route**, although the plan names seven routes. The audit wants one for each scenario. It ends before the fetch, so there are 252 cases and not 251.
4. **Q6 has a pinned source.** After a fetch of any other source that finds the plugin unavailable, the marker stays on `Fetch` in Pi and goes to `Info` on the pin. Q6 also names an MCP server, so it runs under both implementations and has two ledger rows.
5. **The totals differ from the plan**, because the starting point was higher: 252 cases, 264 and 14 scenarios, 278 ledger rows. Nine rows are new. U1-two and U2-one have a new fingerprint for the added row.
6. **The event `Room for the form` and its key `everywhere` are gone.** U2-one compares its form at every size.
7. `scripts/tui-verify.mjs` did not change. It lists the form of one plugin that was not checked, and that one has no row `Selected plugins`.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

The check of deviation 1 lets one more case through: a marketplace that the target scope did not have when the user pressed `Install`. It holds only after this batch installed a plugin of that marketplace there, and only for the same source.

T-04-18: the members come from the present lists at each frame and at the press. Q7 and U6 fail without that, and an install whose marketplace is gone runs nothing. T-04-19: a unit test has a description that looks like a row of the list. T-04-SC: no package was installed.

## Decisions to revisit

| Choice | Alternative | What a later change costs |
| --- | --- | --- |
| `Selected plugins` has no control to uncheck a plugin, as in the prototype | Space in this list | One key and its hint |
| The choice of a scope comes back when it is permitted again | Keep the fallback | `choicesOf` |
| A plugin that a fetch finds partial stays checked, and its form then asks for Partial | Uncheck it | One status in `uncheckBarred` |
| A check also ends when the plugin came in as a dependency or by another Pi, so the user no longer makes a dependency explicit with it | End it only for the plugins of the install | Drop `arrivals` in `selection.ts` |
| A read that finds the plugin unavailable ends the check for both scopes | Only for the scope that was read | The key of a check gets a scope |
| After a fetch that finds the plugin unavailable, the marker stays on `Fetch` | Go to `Info`, as the pin does | The marker rule of the page of a plugin |
| The result names the scope when the list that led to the form shows only the other scope | Always name it | `placeOf` and many expected texts |

## Notes for the next plans

- An operation refuses `i` and the rows of a form while it runs. So an open form meets new lists only from its own list or from a browser above it.
- Every new scenario needs a route, also one that only Pi can run.
- K10-refuse writes two folders for each cell.

## Self-Check: PASSED

All files of the lists above exist. The three commits are ancestors of `HEAD`, and `git rev-list` counts three before this summary. The report folders of the tables exist.
