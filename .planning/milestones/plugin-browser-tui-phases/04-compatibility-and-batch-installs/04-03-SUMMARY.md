---
phase: 04-compatibility-and-batch-installs
plan: "03"
subsystem: ui
tags: [tui, browser, install, fetch, cancel, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "The install form with Partial and Map model, and the refusal without consent (04-02)"
provides:
  - "Install for a plugin that was not fetched: download, read again, then install, ask for Partial or show why not"
  - "Cancel during the download and never during the install"
  - "install-form.ts: isInstallable, partialRequest and afterDownload"
  - "A page behind an open form that is read again without the loss of a key"
  - "A comparison without the rule for the page of a remote plugin"
affects: [plugin-browser, tui-compare, 04, 05]
actuals:
  tokens: 34378
  tasks: 3
  commits: 5
plan_head_before: bef754fbef3d8d8d10e3693370052a4fc4b586cf
plan_head_after: 63ec4a3cae1981407e66d15679549c4f35149a4d
tech-stack:
  added: []
  patterns:
    - "One operation of the browser can run several typed commands. Outcome.ran is the one that the message shows"
    - "A read in the background draws again only when the page on screen changed"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/install-form.ts
    - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/tui/fetch.feature
    - features/plugin/tui/install.feature
    - features/plugin/tui/install-partial.feature
    - features/plugin/tui/plugin-info.feature
    - features/plugin/tui/reload-now.feature
    - features/plugin/tui/retry.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
key-decisions:
  - "A remote install is three calls of the browser: fetch, info and install"
  - "Partial from before the download never counts for what the download finds"
  - "The routes of J1 and J2 end before the page of the installed plugin, because the rule for that page belongs to Z5-journey alone"
requirements-completed: []
coverage:
  - id: D1
    description: "Install of a plugin that was not fetched downloads it, reads the offer again and then installs it. Opening the page or the form uses no network."
    requirement: PBL-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install.feature (J1-remote, J3-unavailable)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, the installation of a remote plugin"
        status: pass
    human_judgment: false
  - id: D2
    description: "Omissions that the download finds need a consent that is given after they are on screen."
    requirement: PBL-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-partial.feature (J2-omits, J6-consent, J8-named)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A failed or canceled download installs, declares and records nothing."
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (J4-fail), features/plugin/tui/install.feature (J5-cancel)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, a stop and a closed browser at each moment"
        status: pass
    human_judgment: false
  - id: D4
    description: "The page and the form of a remote plugin match the pin cell by cell without a repair."
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs, 239 cases at two sizes, and 4 cases at 16 sizes and themes"
        status: pass
    human_judgment: false
  - id: D5
    description: "The browser never suggests that an unknown plugin is compatible, and never counts an early consent."
    requirement: PBL-03
    verification:
      - kind: unit
        ref: "test/edge/browser/install-form.test.ts, test/edge/browser/plugin-browser.test.ts"
        status: pass
    human_judgment: true
    rationale: "Both are prohibitions. 04-CASES.md says where to look."
duration: 93min
completed: 2026-12-25
status: complete
---

# Phase 4 Plan 3: Install a Remote Plugin Summary

**`Install` works for a plugin that was not fetched yet. The browser downloads it with Cancel on offer, reads what it got, and then installs it, asks for Partial, or shows why it cannot be installed.**

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1. Download, read and install in one operation | `8b63a2aa4` | feat(browser): install a remote plugin in one step |
| 2. What a download can find | `cab0a884f` | test(browser): prove what a download can find |
| 3. Found by the comparison of J2 | `c4269e60a` | fix(browser): renew the page behind a form that asks again |
| 3. Found by the green run of J2 and J6 | `2aeac7831` | fix(browser): keep keys while the page behind a form is read |
| 3. The comparison without the missing row | `63ec4a3ca` | test(browser): compare the installs of remote plugins |

## Red results

Logs are under `/var/tmp/pbt`.

| Check | Result |
| --- | --- |
| J1-remote before the change in production | Exit 1 at the first `the plugin browser shows these rows:`. The page had no `Install`. `0403-j1-red.log` |
| No check for a stop after the download | Three unit tests fail: Cancel before a download that ends well, Cancel in the same moment, and a browser that closes. `0403-mut1.log` |
| No rule for a Partial from before the download | J6-consent fails at the files of both scopes. `0403-mut2.log` |
| J7-moved with a look at the page behind the form, before `c4269e60a` | Exit 1: `Components: Skills` without the server. The unit test failed too. `0403-j7r.log` |
| First recording, on `c4269e60a` | J2-omits and J6-consent hung under the built-in MCP, because a key was lost. `browser-cases.Omrn3A` |
| Unit test with a key in that moment, before `2aeac7831` | Exit 1: `[ ] Partial` in the place of `[x] Partial`. `0403-lost-red.log` |
| Every case with its recorded fault | Exit 1: 251 of 251 fail with pi-mcp-adapter and 13 of 13 with the built-in MCP, each at its named step. `browser-cases.gAXMiB` |

## Green results

Production code did not change after `2aeac7831`, and every run below except the two marked ones used it.

| Check | Result |
| --- | --- |
| Direct coverage of the 7 modules | Exit 0 for each, 100%. `plugin-browser.ts` ran again on `2aeac7831`. The other six did not change after they passed |
| `tui-scenarios.mjs` | Exit 0, 182 of 182 on the pin |
| `features/plugin/tui`, adapter profile | Exit 0, 251 scenarios |
| `features/plugin/tui`, builtin profile | Exit 0, 13 scenarios |
| Install, partial and retry features alone (before the two fixes) | Exit 0, 27 scenarios. The full run above has them all again |
| `tui-compare.mjs --self-test`, and the search for the deleted rule | Exit 0, 44 of 44, and no hit |
| Comparison of all 239 cases at the first size and at 60x20 | 476 of 478 match in four runs, `pi-tui-compare-{d0pzSS,RcCPJT,YOCx7A,7uVgeW}`. X2-none failed at both sizes, see deviation 5. With its new route it matches at both, exit 0, `pi-tui-compare-9ES0CX`. The other cases did not run again after that change of one route |
| Comparison of J1-remote to J4-fail in 16 folders each | Exit 0 in four runs, 64 folders. `pi-tui-compare-{b0711q,P2yAWK,qzbtis,i8x15P}` |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, adapter 251, builtin 13 |
| `npm run test:modules` | Exit 0 on `63ec4a3ca`. Its reporter prints no count |
| Hook of each commit, with `check:commit` | Passed |

`npm run check:merge` was not run here. The orchestrator runs it.

## Deviations from Plan

1. **[Rule 1 - Bug] The page behind a form that asks again was out of date.** It still had what the browser read before the download, so it named no components. An install from a moved source (J7) had the same fault since the last plan. In `c4269e60a`, with a unit test and a new step in the scenario of J7.
2. **[Rule 1 - Bug] The repair of deviation 1 lost keys.** The end of the new read dropped the frame of the form, and a key before the next frame did nothing. It looked like a slow machine, but the unit test shows it each time. In `2aeac7831`.
3. **`afterDownload` takes only the status.** The plan gave it `partial` too. Its answer is the same with and without Partial, so the argument had no use.
4. **The routes of J1 and J2 end before the install, and J3 before Messages.** At 60x20 the pin packs the page of an installed plugin, and the only rule for it belongs to Z5-journey. The message of an unavailable plugin has a reason and `Open plugin` in Pi alone (04-01). The shared scenarios compare the text of the installs.
5. **Three more old routes needed a `Down`: J7-moved, J9-broken and X2-none.** The plan named nine. X2-none showed itself only in the full comparison: it had opened the form of the install in the place of the form of the fetch. D11 needed no change, because it uses `End`.
6. **The totals differ from the plan.** 239 cases and not 236, and 264 ledger rows with 13 for the built-in MCP and not 6. The starting point was already higher, and J2, J3, J6 and J8 run under both MCP implementations.
7. **Three files outside the list of the plan changed**: `install-outcome.ts` and `browse.ts` share the sentence for an unavailable plugin, and `browse.test.ts` needs one more `Down`. The first commit of Task 1 failed in the hook because of that test. `operation.test.ts`, `messages.feature` and `operations.feature` needed no change.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-04-07: `afterDownload` never installs what was not on screen, and J6 proves it on disk. T-04-08: `confirmed` is the offer that was just read, J7 proves the refusal and J8 the result. T-04-09: J1 checks that the git host got no request before the install. T-04-10: a unit test stops the operation at each moment. T-04-11: the install gets no control, and `Ctrl+X` does nothing then. T-04-12: the scenario of the credential has a second part with `Install`. T-04-SC: no package was installed.

## Flagged assumptions (unresolved)

- PBL-01: a source that another Pi removes between the download and the read still counts as `remote`. The browser then runs the install, and the command gets the source itself. A unit test covers only that decision (`afterDownload`). No test runs the browser through it.
- A read in the background that does change the page on screen still drops its frame, so a key in that moment is lost as before. It is so on purpose, because the rows under the marker can move.

## Decisions to revisit

| Choice | Alternative | What a later change costs |
| --- | --- | --- |
| A remote install is three calls of the browser | One new command that does all | A new command with its own tests. `installRemote` goes away |
| Partial stays checked after the download found omissions, with `Check what Partial omits, then install again.` | Clear the box | One line in the form, and the rows of J6 |
| An available plugin is installed without `--partial` when Partial was checked before the download | Pass the flag | One condition. The shown command then has a flag that did nothing |
| With Partial, a source that moved again is installed and the result names the rest | Download again before each such install | One more fetch for each partial install, and J8 changes |
| Project takes a second download when the marketplace is in User | Share the cache between the scopes | A change of the clone cache, outside the browser |
| The page of a stopped download still says `remote`, and its message has no causes | Say how far the download came | One field in the result of a stop |

## Self-Check: PASSED

All files of the lists above exist. The five commits are ancestors of `HEAD`, and `git rev-list` counts five before this summary. The report folders of the tables exist.
