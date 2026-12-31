---
phase: 05-installed-plugin-management
plan: "05"
subsystem: ui
tags: [tui, browser, reinstall, saved-data, partial, tui-compare]
requires:
  - phase: 05-installed-plugin-management
    provides: "The form of an update, `updateOutcome`, `targetRow` and the offer that Info reads (plans 05-03 and 05-04)"
provides:
  - "`Reinstall` on the page of an enabled plugin, with a form that always opens on `Keep data`"
  - "`reinstallOutcome`, `lacksVersion`, `omissionLine` and `dataWarning` for the bulk form"
  - "One reinstall handler for the typed command and the browser"
  - "A comparison without a rule for the actions of an installed plugin, and seven routes that go to the end of their scenario"
affects: [plugin-browser, reinstall, tui-compare, 05]
actuals:
  tokens: 50558
  tasks: 3
  commits: 4
plan_head_before: 36ae45382a9dbf7422e84fbbcb569bffe8c0aa36
plan_head_after: 687d70d150ac7f0756bebde7a29159d09c7f39c2
tech-stack:
  added: []
  patterns:
    - "An action that deletes data opens a form whose first key can only keep the data"
    - "A page that asks about an offer gets it from a read that asked for it, or the browser reads again"
key-files:
  created:
    - features/plugin/tui/reinstall.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/removal-text.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/update-form.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - features/step_definitions/plugin/uninstall.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "The form of a reinstall opens on `Keep data`, also when the choice of a configuration stands above it"
  - "The form names the kinds of parts that the offered version leaves out, and asks for no consent"
  - "A failed reinstall has no Retry until the plan about Retry"
requirements-completed: []
coverage:
  - id: D1
    description: "`Reinstall` stands on the page of an enabled plugin only. Its form always opens on `Keep data`, which is off, and a second Enter starts nothing."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reinstall.feature (R31-form)"
        status: pass
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --case R31-form, at the default size and five others in three themes"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (only an enabled plugin has Reinstall on its page)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The saved data goes without `Keep data`, stays with it, and stays after a failure."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reinstall.feature (R32-delete, R32-keep, R32-failed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The result names both versions, the left-out content and the kept data."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reinstall.feature (R33-moves)"
        status: pass
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --case R33-moves"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts (a reinstall says …)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A reinstall uses no network."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/reinstall.feature (R34-offline)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The page of an installed plugin is compared with the prototype as it is, and seven routes go to the end of their scenario."
    requirement: PBL-07
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs, all cases at the default size, at 60x20 and at 61x21"
        status: pass
    human_judgment: false
  - id: D6
    description: "The form says plainly enough that a reinstall deletes the saved data."
    requirement: PBL-07
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Prohibitions that a person must judge\""
        status: unknown
    human_judgment: true
    rationale: "No question follows the form. A person has to judge whether one sentence below the box is enough before data goes for good."
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 5: Reinstall of One Plugin Summary

**`Reinstall` on the page of an enabled plugin opens a form on `Keep data`, says that the data goes without it, and names both versions, the left-out content and the kept data afterwards.**

## Commits

| Commit | Title |
| --- | --- |
| `7cc97bd93` | feat(browser): reinstall one plugin from its page |
| `4f4e65767` | feat(browser): say what a reinstall changes and leaves out |
| `d3ce1a983` | fix(browser): keep the offer and the facts of a plugin in view |
| `687d70d15` | test(browser): compare installs up to the page of the plugin |

## Red before the change

| What | Result |
| --- | --- |
| R32-delete, R32-keep, R32-failed | Exit 1, 3 of 3 failed: the page had no `Reinstall`, so the keys opened the form of a removal. `/var/tmp/pbt/0505/red1.log` |
| R31-form | Exit 1 at the form of `lib`, which had no line about left-out parts. `/var/tmp/pbt/0505/red2.log` |
| R33-moves | Exit 1 at the result, which was `✓ Reinstalled lib. Data kept. unsupported hooks`. The same log |
| R34-offline | **No red run.** One of its steps had a wrong name in `red2.log`, and the code came with the first commit. Its fault sends one request, and the step that expects none fails |
| H6-second at 61x21 | The comparison failed on the page of `app`: Pi had `Status: ● upgradable · Version: 1.0.0` on one row, the prototype had two rows. `/var/tmp/pbt/shard-p5long-6.log`. The unit test of the same rule failed before the change too |
| Faults | 74 of 74 runs of a fault failed at their step, for the new cases and for every case whose page gained the row (`0505/rec1`, `rec2`, `rec3`). The six other cases with a page of an installed plugin failed too, and the ledger stayed the same (`0505/inst`). Every clean run passed |

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the changed source and test pairs | 0 each | 100% |
| `features/plugin/tui`, adapter | 0 | 344 scenarios passed |
| `features/plugin/tui`, builtin | 0 | 20 scenarios passed |
| `tui-scenarios.mjs` on the pin | 0 | 216 passed |
| All cases at the default size and at 60x20 | 0 in seven parts | 664 names asked, 666 of 666 folders matched. `/var/tmp/pbt/shard-p5fin-{0..6}.log` |
| All cases at 60x20 and at 61x21, after the change of the packed page | 0 in seven parts | 664 names asked, 666 of 666 folders matched. `/var/tmp/pbt/shard-p5sm-{0..6}.log` |
| The longer routes at 80x24 and 100x32 | 0 in six of seven parts | 20 of 20 matched. The seventh part held H6-second at 61x21, see above |
| `tui-compare.mjs --self-test` | 0 | 39 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 344, builtin 20, ledger 364 rows |
| ESLint, `npm run fallow`, `tsc`, `check:features`, Prettier | 0 each | clean, also in the commit hook |
| `npm run test:modules` | 0 | passed. One test changed its style after that, and its file passed again |

`npm run check` and `npm run check:merge` were not run here.

## Deviations from Plan

1. **The ledger has 364 rows and the builtin profile has 20, not 363 and 19.** U38-moved runs in both profiles since plan 05-04.
2. **[Rule 1] A late read took the line about left-out parts away.** After another operation the browser reads the open page again. When the form of a reinstall or an update opened during that read, the answer had no offer, and the form lost its line. The browser now reads again with the offer. The plan asked for a renewal of the form, and not for this order of events.
3. **[Rule 1] The page of an installed plugin packed its facts too early.** With a description, Pi put two facts on one row while two rows were still free. That kept room for the two actions that only the prototype had. The longer route of H6-second showed it at 61x21, which the plan does not ask for.
4. **A skipped row of the command has no version.** So the browser reads the record for `app stays at 1.0.0`, without the network. The three such ends of an update use the same path.
5. **`not in manifest` and `manual recovery` have a text**, which the plan does not name: `app stays at 1.0.0. tools does not offer it any more.` and `Reinstall failed for app: rollback partial.`
6. **R32-failed is compared up to its form.** The message of the prototype has Retry already.
7. **The fixture `bareLib` is gone.** It was a plugin without files, so that its page looked the same with and without `Reinstall`.
8. **Files more than the plan names**: `open-pages.ts` and `removal-text.ts` with their tests, and `uninstall.steps.ts`, whose step about the data folder now also serves a reinstall. No key of an older scenario had to change.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The form opens on `Keep data` also when it has a choice of configuration above | The first choice, as in other forms | Small: one mark, the scenario and the words of the pin |
| The sentence about the data is a row below its choice | A longer label | Small: `dataWarning` and the pages of the scenarios |
| The line about left-out parts names reasons, not parts | An `Info` row in the form, as Update has | Medium: a control with its click, key and tests |
| `Reinstall` has no question before it deletes data | A question with Cancel, as Uninstall has | Medium: a new page, all scenarios and the pin |
| A version that leaves out more than the form named goes on, and the result says it | The check that Update has (`omitsMore`) | Medium: the command needs `shownOffer` |
| A form whose offer nobody could read has no line about parts and still runs | A line that says so | Small: `omissionLine` |

## Known Stubs

None.

## Weak proofs

- A reinstall that a dependent holds back, a plugin that the marketplace no longer offers, `rollback partial` and the text for a twin have unit tests alone.
- The late read (deviation 2) has a unit test alone. No step can hold one read of a page and let the next one go.
- The fault of Q3-keep is still the hidden count. No fault forges the boxes at the end of its longer route.

## What a person must judge

- Whether `Without it, the plugin's saved data is deleted.` is warning enough, because no question follows (D6).
- Whether `unsupported hooks` in the form tells enough, because the form has no way to Info.

## Next plan

- `retry.ts` and `startAgain` have an arm for `reinstall` that offers nothing. The plan about Retry (05-08) has to pass on `keepData` and `local`. A Retry without them deletes data that the user wanted to keep.
- The bulk form (05-07) can use `omissionLine` and `dataWarning`. `wordReinstall` in `scripts/tui-reference.mjs` gives the prototype its words for one plugin only.
- Q1-box stays short until Phase 6.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the four commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D6 waits for a person.
