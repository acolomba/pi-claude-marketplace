---
phase: 04-compatibility-and-batch-installs
plan: "02"
subsystem: ui
tags: [tui, browser, install, partial, map-model, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "installOutcome, the list of missing controls and 04-CASES.md (04-01)"
provides:
  - "Partial and Map model in the install form of one plugin, off for each new form"
  - "install-form.ts: needsPartial, the options with their start values, and the item on which a form opens"
  - "A refusal without a command when a plugin needs Partial, and the new offer in the same form when the source changed"
  - "A result that names what a partial install left out"
  - "Install forms that the comparison checks without a rule of their own"
affects: [plugin-browser, tui-compare, 04, 05]
actuals:
  tokens: 52526
  tasks: 3
  commits: 4
plan_head_before: a47d9b0827428d3cd5c23cbd30ba84c08bfea48f
plan_head_after: ab25a688805b0fd0f30b2f87e9da856722dfcd8b
tech-stack:
  added: []
  patterns:
    - "selectionFlags writes the flags of a selection, and runSelection accepts only its result"
    - "The choices of a form are copied as one spread, not field by field"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/install-form.ts
    - test/edge/browser/install-form.test.ts
    - features/plugin/tui/install-partial.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/plugin/tui/install-scope.feature
    - features/step_definitions/plugin/compatibility.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - docs/interactive-tui-harness.md
    - .planning/phases/04-compatibility-and-batch-installs/04-CASES.md
key-decisions:
  - "The browser refuses an install that needs Partial without running the command"
  - "The result names the omissions, and Info of the form names them first"
  - "The routes of H1 and H5 end before the page of the installed plugin, because a rule for that page would be a wider allowance"
requirements-completed: []
coverage:
  - id: D1
    description: "A plugin that Pi supports in part is installed after a consent that names what Pi leaves out. Without the consent nothing changes."
    requirement: PBL-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-partial.feature (H1-partial, H1-refused, J7-moved)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts, the options of an installation"
        status: pass
    human_judgment: false
  - id: D2
    description: "Map model sets the model of the installed agent, and the shown command has the same flags."
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-partial.feature (H3-model)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/shown-command.test.ts, test/edge/handlers/plugin/browse.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The form shows what the chosen scope offers now and keeps the options and the marker."
    requirement: PBL-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-scope.feature (H5-scope, H6-second, H7-offer)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Install forms match the pin cell by cell without a repair."
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs, 232 cases at two sizes, and 4 cases at 16 sizes and themes"
        status: pass
    human_judgment: false
  - id: D5
    description: "The browser never leaves out a part that neither the form nor the result names, and never checks Partial by itself."
    requirement: PBL-03
    verification:
      - kind: unit
        ref: "test/edge/browser/install-form.test.ts, test/edge/browser/plugin-browser.test.ts"
        status: pass
    human_judgment: true
    rationale: "Both are prohibitions. 04-CASES.md says where to look."
duration: 90min
completed: 2026-12-25
status: complete
---

# Phase 4 Plan 2: Partial and Map Model in the Install Form Summary

**The browser installs a plugin that Pi supports only in part, after Partial is checked in a form that names what Pi leaves out. Map model is the second new option, and the shown command has the flags of both.**

## Commits

| Task | Commit | Title |
| --- | --- | --- |
| 1. Install a partial plugin after consent | `5eea63f76` | feat(browser): install a plugin that Pi supports in part |
| 3. Found by the comparison of H4 | `a2d77e700` | fix(browser): keep the place in Info when the first choice is marked |
| 2. The comparison without the two missing rows | `6121687c9` | test(browser): compare install forms without a repair |
| 3. Models, scopes, options and a source that moved | `ab25a6888` | test(browser): prove consent, scope and models of an install |

## Red results

| Check | Result |
| --- | --- |
| H1-partial before the change in production | Exit 1 at the first `the plugin browser shows these rows:`. The page had only `❯ Info`, without `Install` and `Install shows what Partial will omit.` `/var/tmp/pbt/0402-h1-red.log` |
| H1-refused with the refusal of the browser taken out | Exit 1 at the count of the locks, `1 !== 0`. `/var/tmp/pbt/0402-h1-norefusal.log` |
| H4-long before the fix, on the last `Up` | Exit 1 at the range: `Info 1–4 of 20` in the place of `Info 6–9 of 20`. The unit test failed in the same way. `/var/tmp/pbt/0402-h4-red.log`, `/var/tmp/pbt/pi-tui-compare-AzcwKv` |
| First full comparison without the deleted rules | 3 of 450 cells differ: D9-variables at both sizes and H1-partial at 60x20. `/var/tmp/pbt/pi-tui-compare-{BfqQof,TMf5za,27IZCW}`. See the deviations |
| Every case with its recorded fault | Exit 1: 244 of 244 fail with pi-mcp-adapter and 9 of 9 with the built-in MCP. The audit confirms that each fails at its named step. `/var/tmp/pbt/browser-cases.8HeQaX` |

## Green results

These runs used the files of `ab25a6888`. Only one word of the J7-moved scenario changed after the full scenario run. That case then ran again, red and green, under both MCP implementations: `/var/tmp/pbt/browser-selected.Zotpvx`.

| Check | Result |
| --- | --- |
| Direct coverage of the 8 modules | Exit 0 for each, 100% |
| `tui-scenarios.mjs` | Exit 0, 178 of 178 on the pin |
| `tui-scenarios.mjs` for H1, H3, H4 and H5 | Exit 0, 4 of 4 |
| `features/plugin/tui`, adapter profile | Exit 0, 244 scenarios |
| `features/plugin/tui`, builtin profile | Exit 0, 9 scenarios |
| `install-partial.feature` and `install-scope.feature`, adapter profile | Exit 0, 16 scenarios |
| `tui-compare.mjs --self-test`, and the search for the deleted rules | Exit 0, 45 of 45, and no hit |
| Comparison of all 232 cases at the first size and at 60x20 | Exit 0 in four runs, 464 folders. `/var/tmp/pbt/pi-tui-compare-{alO4Py,CMbV21,F6VLu0,GTCjz4}` |
| Comparison of H1-partial, H3-model, H4-long and H5-scope in 16 folders each | Exit 0 in four runs, 64 folders. `/var/tmp/pbt/pi-tui-compare-{lcjtPs,RnMxgT,XREE16,ysALZa}` |
| `tui-browser-cases.mjs --test-audit` and `--audit-cases` | Exit 0, adapter 244, builtin 9 |
| `npm run test:modules` | Exit 0. Its reporter prints no count |
| Hook of each commit, with `check:commit` | Passed |

`npm run check:merge` was not run here. The orchestrator runs it.

## Deviations from Plan

1. **[Rule 1 - Bug] Info jumped to its first line when the marker reached the first choice.** `moveTo` set the offset back for the heading of Filters, and a form uses the same offset for its Info. Partial needs more rows, so this became easy to see. One condition, one unit test and one step in H4. In `a2d77e700`.
2. **The acceptance criterion "without the refusal in the browser H1 fails at the step that compares the files" cannot hold.** The command refuses too and changes no file, so H1 still passes. A ninth case, H1-refused, counts the attempts to lock the scope and does fail. In `5eea63f76`.
3. **The routes of H1 and H5 end before the install.** On the page of an installed plugin the pin has two more actions until Phase 5, so on a small screen it packs the facts of a partially installed plugin. A match would need a wider rule. The shared scenarios compare the text of that page and of its message on both sides. At 120x40 the longer route of H1 matched 17 of 17 screens in `/var/tmp/pbt/pi-tui-compare-Ym4kIM`.
4. **The route of H3 installs a plugin without an agent**, for the same reason: the warning takes two rows. R11-agent compares that warning.
5. **D9-variables still ends at Info.** The form of the pin names the MCP implementation (PBC-04). The plan allowed a note in `04-CASES.md` for this.
6. **The ledger has 253 rows, not 249.** H1-refused is new, and H1-partial and J7-moved run under both MCP implementations. The audit says `builtin: 9`. The verify text says 6, and 7 was right before this plan.
7. **The page of the installed plugin does not name a left-out hook.** The installation record holds none (INFO-11). `tui-reference.mjs` gives the pin the same record.
8. **One scenario of long catalog text has one more resize**, because the two options take two rows of a small screen.
9. **The renewal of the lists behind an open form has its proof in `open-pages.test.ts`.** A form cannot open while an operation runs, so the browser test could not reach it.
10. **`inject` in `tui-case-proof.mjs` lost two branches to helpers**, because the new fault took it over the limit of fallow.

One commit had to run again: `test/architecture/pi-rpc-sandbox.test.ts` failed once in the hook ("refuses a relative kept spelling that reaches outside the temporary directory") and passed alone three times and in the next run. This plan did not touch that code.

## Known Stubs

None. A remote plugin still has no `Install` on its page. The next plan adds it.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-04-03: `noOptions` starts every new form with both options off, `confirmed` compares the whole offer, and J7-moved proves the refusal of new omissions. T-04-04: a unit test puts an escape sequence, a line break and a direction mark into the names. T-04-05: `selectionFlags` writes the flags, and `runSelection` accepts only its result. T-04-06: H5, the Retry table and the tests of `open-pages.ts` and `retry.ts` hold both options. T-04-SC: no package was installed.

## Flagged assumptions (unresolved)

- PBL-01: the five statuses of today are all that an offer can have, and each has a form or a page that says what an install would do. Nothing proves it for a status that a later release adds.
- PBL-03: consent belongs to one plugin, one offer and one press of `Install`. Nothing proves what the typed command reads after its own check, so only the result can name an omission that came in that moment.

## Decisions to revisit

| Choice | Alternative | What a later change costs |
| --- | --- | --- |
| The browser refuses an install without Partial itself and runs no command | Run the command and read its refusal | Remove one check, and lose case H1-refused |
| The result says `Omitted: …` and `Some options are not set.` | Only a pointer to Info | One function in `browse.ts`, its tests and three scenarios |
| The reasons come first when no row names the omission, as with an output style | Leave them below the supported kinds | One condition in `info-rows.ts` and one unit test |
| A retry after a changed offer keeps both options | Start with both off | One spread in the form that Retry opens, and one row of its test |
| Map model is lost when a plugin is disabled and enabled again, as with the typed commands | Store the choice | A new field in the installation record, and a change of both commands |
| The reasons `unsupported hooks` and `unsupported mcp` also show below the rows that name each part | Leave them out there | One condition in `info-rows.ts`. The pin shows them, so it would be a new difference |
| H1 and H5 end before the page of the installed plugin | Widen the rule for that page until Phase 5 | Extend two routes and record two cases again |

## Self-Check: PASSED

All files of the lists above exist. The four commits are ancestors of `HEAD`, and `git rev-list` counts four. The report folders of the tables exist.
