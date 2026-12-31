---
phase: 05-installed-plugin-management
plan: "04"
subsystem: ui
tags: [tui, browser, update, partial, consent, tui-compare]
requires:
  - phase: 05-installed-plugin-management
    provides: "`Update now` with its form, `updateOutcome`, `updateText` and the offer that Info reads (plan 05-03)"
provides:
  - "`omitsMore`, which says whether a version leaves out a part that the user did not see"
  - "The option `shownOffer` of the update handler. The typed command, `apply` and the background pass never give it"
  - "Results of a held, a disabled and a refused update, and `targetRow`, which finds the failure of a command that stopped before it came to the plugin"
  - "Proof that an update ends after the browser closes, with its versions and its reload"
affects: [plugin-browser, update, tui-compare, 05]
actuals:
  tokens: 37743
  tasks: 3
  commits: 3
plan_head_before: 28caf2148eb6fabef5b90ebf5c7ef226b3e2578c
plan_head_after: 69519398f365f03fd6537c8f1b858925deb862d6
tech-stack:
  added: []
  patterns:
    - "The command checks a consent after its own sync and before its first change, against the row that the form showed"
    - "An option that is absent for the typed command keeps that command as it was"
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/omitted-parts.ts
    - test/orchestrators/plugin/omitted-parts.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/install-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - features/plugin/tui/operations.feature
    - features/plugin/tui/update.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "An update from the browser declines when the version leaves out a part that its form did not name, also for a disabled plugin and when nobody could read the offer"
  - "A version that leaves out less, or the same, goes on without a question"
  - "The sentence of a held update takes the first cause of the command"
requirements-completed: []
coverage:
  - id: D1
    description: "When the offer moves while the form is open and the new version leaves out more, the update changes nothing, and the form comes back with the new offer and without Partial."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (U38-moved, U38-grown, U38-unknown, U38-disabled)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/omitted-parts.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "A version that leaves out less than the form showed is installed without a second question."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (U38-fewer)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The typed update command, apply, marketplace update, the background pass and dependency moves behave as before."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/update.feature, features/plugin/info.feature"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts, test/orchestrators/plugin/dependency-move.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "An update of a disabled, a held or a locked plugin says what is installed now and why, and changes nothing that it does not name."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (U39-disabled, U40-held, U40-locked)"
        status: pass
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --case U39-disabled,U39-disabled-60x20-dark-color"
        status: pass
    human_judgment: false
  - id: D5
    description: "An update ends after the browser closes. The next browser has its message with both versions and the reload."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/operations.feature (X32-closed)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (has no Cancel, and it ends after the browser closes)"
        status: pass
    human_judgment: false
  - id: D6
    description: "A consent never covers a part that the form did not name."
    requirement: PBL-07
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Consent to what an update leaves out\" and \"Prohibitions that a person must judge\""
        status: unknown
    human_judgment: true
    rationale: "The check compares parts as Info names them. A person has to accept its written limits, such as a second handler under an event and a matcher that the form named already."
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 4: Consent and the Other Ends of an Update Summary

**An update that would leave out a part its form did not name changes nothing and asks again. A held, disabled, locked or closed update says what is installed now.**

## Commits

| Commit | Title |
| --- | --- |
| `6078a1b73` | feat(browser): ask again when an update leaves out more |
| `79694312d` | feat(browser): say what stopped an update |
| `69519398f` | test(browser): record the proofs of an update that asks again |

## Red before the change

All runs used `npm run test:cucumber:profile -- --profile adapter features/plugin/tui/update.feature` with a filter of titles.

| What | Result |
| --- | --- |
| U38-moved, U38-grown, U38-unknown, U38-disabled | Exit 1 at "the plugin browser shows these rows". The update had gone through, for example `✓ Updated app: 1.0.0 → 3.0.0. Omitted: unsupported mcp.` instead of `⊘ The offer changed. Check it again.` `/var/tmp/pbt/0504/red1.log` |
| U38-fewer | **Passed before the change**, because the old code never asked. Its fault run shows that it can fail |
| U40-held | Exit 1 at the same step: `⊘ No change. A plugin operation needs attention. …`, the raw text of the command. `/var/tmp/pbt/0504/red2.log` |
| U39-disabled, U40-locked | **No useful red run.** Both failed in `red2.log` because my expected rows were wrong. The code of U39 came with the first commit, and U40-locked worked already |
| X32-closed | **Passed at its first run.** The code came with earlier plans |
| Faults | 9 of 9 failed at their step in the adapter profile, 1 of 1 in the builtin profile, and every clean run passed. `/var/tmp/pbt/0504/t3b` |

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the 12 changed source and test pairs | 0 each | 100% |
| `update.feature` of the browser, adapter | 0 | 16 scenarios passed |
| `operations.feature`, adapter | 0 | 11 scenarios, 281 steps passed |
| Typed `update.feature` and `info.feature` with the browser one | 0 | 66 scenarios passed on the tree of the last commit. Both typed files are the same as in `e7e6c9c74` |
| `tui-scenarios.mjs` on the pin | 0 | 214 passed |
| Comparison of all cases at the default size and at 60x20 | 0 in five parts | 652 names asked, 654 of 654 folders matched. `/var/tmp/pbt/shard-p4full-{0,1,2,3,4}.log` |
| `tui-compare.mjs --self-test` | 0 | 39 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 338, builtin 20, ledger 358 rows |
| ESLint, `npm run fallow`, `tsc`, `check:features`, Prettier | 0 each | clean, also in the commit hook |
| `npm run test:modules` | 0 | passed |

After the full comparison I changed two scenarios, two step numbers and their two ledger rows (deviation 3). No route or fixture of the comparison changed. `npm run check` and `npm run check:merge` were not run here.

## Deviations from Plan

1. **The ledger has 358 rows and the builtin profile has 20, not 357 and 19.** U38-moved names an MCP server, so the rules of the feature files give it `@mcp`, and it runs in both profiles.
2. **U38-moved, U38-grown and U38-fewer are three scenarios, not one outline.** The third one ends differently, and an outline needs three examples of the same steps.
3. **[Rule 3] Two scenarios of `operations.feature` failed at random, and I repaired them.** "Space changes a plugin without leaving the list" and "A toggle lets the user go elsewhere" got `Cannot inspect this plugin` in about half of the runs, on an idle machine too. They hold the catalog of `tools` with a pipe, and a pipe serves one reader. Since plan 05-01 the browser reads who needs a plugin beside its Info, and that read wants the same catalog. The summary of 05-03 took one such failure for load. Users are not affected, because a normal file serves both readers. The other plugin of each scenario now comes from the marketplace `extras`. Every step that they checked is still there. Five runs in a row passed, and both ledger rows are new.
4. **`plugin-browser.ts` did not change in the third task.** The work row, the keys and the result after closing were right already.
5. **Four files more than the plan names**: `install-outcome.ts` and `open-pages.ts` with its test, `dependency-move.test.ts`, which proves that a dependency move cannot give a `shownOffer`, and the harness document. `tui-reference.mjs`, `info.test.ts` and `update-swap.test.ts` did not have to change.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The check compares parts as Info names them, with the limits in 05-CASES.md | Count every handler and component | Medium: the row of Info needs more data |
| A version that leaves out less or the same goes on without a question | Refuse every version that the form did not show | Small: `omitsMore` |
| Lost parts of dependencies are named afterwards | Ask for them before | Large: the preview has to resolve the dependencies |
| The sentence of a held update takes the cause of the command | Own words with the name and the range | Medium: the row has to carry both |
| The recorded version of a disabled plugin comes from a second offline read | A version in the row of the command | Medium: it changes the typed output |
| A form that could not read the offer counts as one that showed nothing | Let Partial cover whatever is left out then | Small: `omitsMore` |
| A disabled plugin that lacks parts is checked against its form, and goes on without Partial when the form showed the same parts, as in the typed command and on the prototype | Ask for Partial there too | Small: the preflight and one scenario |
| The page of a disabled plugin does not say that the offered version leaves parts out. The form and Info do. The pin says it on the page | Show the note there too | Medium: the row of the list has to carry the offer of a disabled plugin |

When the range of another plugin chooses an older version than the form showed, the form cannot name what that version leaves out. It then asks again each time. The typed command with `--partial` still updates the plugin.

## Known Stubs

None.

## Weak proofs

- `… the offered version is recorded, nothing installed.`, a range that chose an older version, and the failed rows of the marketplace and of the command have unit tests alone.
- U40-held, U40-locked and the U38 cases are compared with the pin up to the form.

## Next plan

`startAgain` in `plugin-browser.ts` runs an update without a check, and `browse.ts` asserts on one. No message of an update offers Retry yet, so nothing reaches it. The plan about Retry (05-08) has to pass `{ kind: "update", shownOffer }` there.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the three commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D6 waits for a person.
