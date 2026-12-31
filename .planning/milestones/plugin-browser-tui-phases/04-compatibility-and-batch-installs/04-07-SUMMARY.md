---
phase: 04-compatibility-and-batch-installs
plan: "07"
subsystem: ui
tags: [tui, browser, batch, install, progress, cancel, retry, messages, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "One typed install for each checked plugin, and a result with a line for each one that was left out (04-04 to 04-06)"
provides:
  - "The row above the hints counts the plugins of a batch, and Cancel or closing stops it before the next one"
  - "repeatBatch and remainingInstalls: Retry of what failed or did not start, with the choices of the first attempt"
  - "MemberInstall: a message keeps the command of each plugin and what the list said of its offer"
  - "canInstall: a plugin that is only declared, or that came in as a dependency, can be tried again"
  - "The git host stand-in can hold an answer and give it later"
affects: [plugin-browser, tui-compare]
actuals:
  tokens: 35968
  tasks: 3
  commits: 3
plan_head_before: 542e3fc358e69ed85642031ca4c0e493b87eb41f
plan_head_after: c39eee440cc3ce17e28b594570fed64e164cbabe
tech-stack:
  added: []
  patterns:
    - "The signal of a batch is read between two members only. No typed install gets it"
    - "A stored offer is compared with the list and not with Info, because Info can word the version differently"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - features/lib/https-git-host/server.ts
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/retry.feature
    - features/step_definitions/git-host.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - test/architecture/https-git-host-server.test.ts
    - test/edge/browser/batch.test.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/browser/shown-command.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - .agents/skills/cucumber/rules/world-and-stand-ins.md
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
key-decisions:
  - "A marketplace that the first attempt declared in the target scope, or took along from User, is the same source for a Retry. Another source text runs no command"
  - "Partial goes to a new attempt only when the status and the version of the offer are those that the user saw"
  - "A declaration alone no longer takes Retry away, also for a single install"
requirements-completed: []
coverage:
  - id: D1
    description: "While a batch runs the user sees which plugin installs and how many are done, and can stop it before the next one."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature (U15-progress, U16-cancel, U17-closed)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/batch.test.ts and test/edge/browser/plugin-browser.test.ts, a batch that is stopped"
        status: pass
    human_judgment: true
    rationale: "The plan marks the prohibition on a false Canceled and on a half installation for judgment."
  - id: D2
    description: "Retry installs exactly what is left, in the same scope and configuration and with the same options."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (V1-again, V2-rest, V3-other)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/retry.test.ts, and Retry of several plugins in test/edge/browser/plugin-browser.test.ts"
        status: pass
    human_judgment: true
    rationale: "The plan marks the prohibition on a wider consent for judgment. 04-CASES.md says where to look."
  - id: D3
    description: "A plugin that a file declares, but that is not installed, can be tried again."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (V4-declared)"
        status: pass
    human_judgment: false
duration: 80min
completed: 2026-12-26
status: complete
---

# Phase 4 Plan 7: Progress, Cancel and Retry of a Batch Summary

**An installation of several plugins counts what is done and stops before the next plugin on Cancel or when the browser closes. Its message offers Retry, which installs only what is left, with the choices of the first attempt.**

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1. Progress, Cancel and closing | `3ebf9226f` | feat(browser): show and stop an installation of several plugins |
| 2. Retry of what is left | `c48e4b057` | feat(browser): try the rest of a batch again from its message |
| 3. Cases, faults and records | `c39eee440` | test(browser): compare the progress, the stop and the Retry of a batch |

## Red results

Logs are under `/var/tmp/pbt/0407`.

| Check | Result |
| --- | --- |
| U15, U16 and U17 in Pi before the change | Exit 1, 3 of 3 fail at the first `Enter`: no count and no Cancel. `red1.txt` |
| V1 to V4 in Pi before the change | Exit 1, 4 of 4 fail. V1, V2 and V3 at the result, which did not point to Messages. V4 at its message without `Retry`. `red2.txt` |
| The run does not read the signal | U16 and U17 fail, `mut-ignore.txt` |
| The signal reaches the command | U16 and U17 fail, `mut-reach.txt` |
| A closed browser does not stop the run | U17 fails, `mut-close.txt` |
| Retry repeats every member | V3 fails, `mut-all.txt` |
| Retry drops the scope, the configuration or Map model | V2 fails each time, `mut-drop-*.txt` |
| The seven cases and U4-fail with their recorded faults | Exit 1, all fail at their named steps. `/var/tmp/pbt/browser-selected.yyOQhY` |
| U16 with `lost cancel` | Exit 1, `lostcancel.txt` |

The expected rows of V2 after its first failure were still open when it ran red. V1 and V3 had their final rows, apart from the words `+1 more`.

## Green results

Production code did not change after `c48e4b057`.

| Check | Result |
| --- | --- |
| `install-many` and `fetch-many` features, adapter profile (task 1) | Exit 0, 24 scenarios |
| `retry` and `messages` features, adapter profile (task 2) | Exit 0, 27 scenarios |
| V1 on the pin | Exit 0 |
| Direct coverage of `batch`, `operation`, `plugin-browser`, `retry`, `browser-session` and `shown-command` | Exit 0, 100% |
| `features/plugin/tui`, adapter and builtin profile | Exit 0, 281 and 19 scenarios |
| `tui-scenarios.mjs` | Exit 0, 200 of 200 on the pin |
| `tui-compare.mjs --self-test` | Exit 0, 41 of 41 |
| Comparison of all 269 cases at the first size and at 60x20 | Exit 0 in eight runs, 538 cells and two more of the second run of K10-refuse. `pi-tui-compare-{uiFMBW,e77RZL,A6KrUx,ek4cgw,qNhlRZ,963jYk,I2jTZv,Vj3Nw5}` under `/var/tmp/pbt` |
| V1-again in 16 folders | Exit 0 in four runs, `pi-tui-compare-{MWXJAR,R12nOV,Qg0I9G,lPkSTn}` |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, adapter 281, builtin 19 |
| `npm run test:tui` | Exit 0 |
| `npm run test:modules` | Exit 0 on `c39eee440` |

Two more attempts ran in Pi, outside the suite (`adhoc.feature` in the log folder). One plugin of a User marketplace was installed into Project, once with Base and once with Local, and Retry installed the other two. A plugin that came in as a dependency after its own install had failed became explicit through Retry.

`npm run check:merge` was not run here. The orchestrator runs it.

## Deviations from Plan

1. **[Rule 3 - Blocking] The git host stand-in got a new kind of answer**, with two steps, a test and a line in the cucumber rules. None of these files is in the list. The existing "stops holding" step never released a waiting request, so a held install could not finish.
2. **The scenarios hold `three` and leave `two`**, because lists are alphabetical. The plan names them in another order.
3. **[Rule 1 - Bug] Three tests in `browse.test.ts` failed at `c48e4b057`.** Their results now point to Messages, because Retry is offered. The commit hook runs only the pairs of changed files, so `npm run test:modules` found them. `c39eee440` has the new expected texts, although its message does not say so.
4. **`shown-command.ts` and its test changed**, which are not in the list. A batch keeps more than its commands now.
5. **A stored offer is compared with the version of the list.** Info can have another word for the same version, and an unchanged offer would have opened the form.
6. **The ledger has one fault for each case.** U16 has `started member`, the plugin that a stop must not install. `lost cancel` ran once beside it and fails too.
7. **`leaveFailure` itself did not change.** `isForm` in `tui-compare.mjs` and the same rule in `tui-scenarios.mjs` no longer match the form of a batch. This makes both rules narrower.
8. **All seven cases have a route**, because the audit wants one for each scenario. U15, U16, U17 and V2 end before the run.
9. **U4-fail has a new fingerprint.** Its message now has `Retry`, so its two rows were recorded again.
10. **The totals differ from the plan**, because the starting point was higher: 269 cases, 281 and 19 scenarios, 300 ledger rows. The seven new cases are those of the plan.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-04-24: `runBatch` reads the signal between two members, and a unit test checks that `perform` gets no control. U16 checks the files and the record of the plugin that was running. T-04-25: `repeatBatch` runs no command for a marketplace with another source, and one plugin that is left opens its form. Before the command, the check of the offer runs again as in a first attempt. T-04-26: any change of the status or the version drops `--partial`, and a plugin that ran without it never gets it. T-04-27: U17 finds the result in a browser that opened later. T-04-SC: no package was installed.

## Decisions to revisit

| Choice | Alternative | What a later change costs |
| --- | --- | --- |
| Cancel waits for the running plugin, also for its download | Stop a download at once | The download of a batch has to leave the typed install, as for one plugin |
| No Cancel during the last plugin | Show it without an effect, or undo | One condition in `beginBatch`, or a new undo |
| Retry of a batch starts without a form | Open the form with the rest | `installRest` |
| With one plugin left it runs as a single install, which can open the form | A batch of one | One branch in `installRest` |
| `⊘` when a plugin was not started, also beside installed ones | `✓` | One condition in `batchText` |
| A changed version or status drops the consent to Partial | Keep it | `hasSameContent` in `repeatBatch` |
| A batch from another source fails with a line in Messages, and one plugin that is left opens its form | Open a form for the batch too | `installRest` and `repeatBatch` |
| Retry of a dependency that a command refused as already installed is offered, because another version may accept it | Do not offer it | The exception in `canInstall` |
| After a refused key the row says `Still installing` until the next key, so the count is hidden. A fetch does the same | Bring the count back at the next plugin | `stillRow` in `operation.ts` |

## Notes for the next plans

- `BulkInstall.installs` holds `{ command, seen }`. `Message.unfinished` names what is left, for a batch as for a fetch.
- A step of the git host stand-in can hold an answer: `the git host holds its answer for the plugin "x"`, then `the git host gives its answer for the plugin "x"`.
- A result of the browser that gets a `Retry` also gets `See Messages.` Look for its text in `browse.test.ts`, which is no pair of the browser files.

## Self-Check: PASSED

All files of the lists above exist. The three commits are ancestors of `HEAD`, and `git rev-list` counts three before this summary. The report folders of the tables exist.
