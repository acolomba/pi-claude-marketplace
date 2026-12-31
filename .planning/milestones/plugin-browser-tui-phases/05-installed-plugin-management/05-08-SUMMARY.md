---
phase: 05-installed-plugin-management
plan: "08"
subsystem: ui
tags: [tui, browser, retry, messages, update, reinstall, prune, tui-compare]
requires:
  - phase: 05-installed-plugin-management
    provides: "Update, reinstall and prune of one and of several plugins, with a result that names each plugin (plans 05-04 to 05-07)"
provides:
  - "`Retry` for a failed update, reinstall and prune, with the scope, configuration and options of the first attempt"
  - "`Retry` after several plugins, which runs one typed command for each plugin that failed or was not started"
  - "Messages with a line for each plugin, and results that name Messages first when they need more than two rows"
affects: [plugin-browser, messages, retry, tui-compare, 05, 06]
actuals:
  tokens: 48682
  tasks: 3
  commits: 3
plan_head_before: 0bc6509b0cf02883f24f385c78904ca368739e4e
plan_head_after: 8869b4f4a5eb0ec495cecd75662b7111ad75d42f
tech-stack:
  added: []
  patterns:
    - "Retry and `See Messages.` come from one function, so a result never promises a Retry that its message does not have"
    - "Consent to left-out parts travels as a value: what a form showed, or `\"any\"` for a bulk form. An absent value refuses"
    - "A table over the kinds of an outcome does not compile while a new kind has no row"
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/messages.feature
    - features/plugin/tui/retry.feature
    - features/plugin/tui/update.feature
    - features/step_definitions/plugin/update.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
key-decisions:
  - "Retry after several plugins runs only what is left, although the pin repeats the whole command"
  - "A failed sync ends the turn of its own marketplace, and the next marketplace follows"
  - "Closing the browser stops no command of a Retry of several plugins. A reload or a new session of Pi does"
requirements-completed: []
coverage:
  - id: D1
    description: "Retry of an update or a reinstall repeats scope, configuration and options, and keeps `Keep data` as it was."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y30-update, Y30-reinstall)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts (Retry of … gives each plugin its exact words)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Retry of an update changes nothing and asks again when the new offer would leave out more than the form showed."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y34-changed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Retry after several plugins runs one command for each plugin that failed or was not started, and it goes on after the browser closes."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y31-rest, Y31-closed)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/bulk-outcome.test.ts and test/edge/browser/retry.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Retry of a prune repeats its scope and its dry run, and no other scope changes."
    requirement: PBL-09
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature (Y35-prune)"
        status: pass
    human_judgment: false
  - id: D5
    description: "An end that would be refused again offers no Retry."
    requirement: PBL-07
    verification:
      - kind: unit
        ref: "test/edge/browser/retry.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "A message lists every plugin with marketplace, scope and reason, and a long result names Messages first."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/messages.feature (X30-rows, X31-message)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (Every end of a change has a message)"
        status: pass
    human_judgment: false
  - id: D7
    description: "The message of an update that stopped halfway has the command that repairs it, and Retry updates once the obstacle is gone."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (X33-half)"
        status: pass
    human_judgment: false
  - id: D8
    description: "A user understands from the result and the message what is done, what is left, and that Retry runs only the rest."
    requirement: PBL-07
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Retry and Messages\""
        status: unknown
    human_judgment: true
    rationale: "No row says how many plugins Retry will take, and a repeated reinstall can delete saved data without a new question. A person has to judge whether that is clear enough."
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 8: Retry of Update, Reinstall and Prune, and Complete Messages Summary

**A failed update, reinstall or prune can be tried again from its message with the choices of the first attempt. After several plugins, only those that failed or did not start run again.**

## Commits

| Commit | Title |
| --- | --- |
| `894b8a0f0` | feat(browser): try a failed update or reinstall again |
| `0ea76c1ff` | feat(browser): try the rest of a bulk change or a prune again |
| `8869b4f4a` | test(browser): prove the messages of updates, reinstalls and prunes |

## Accomplishments

- `Retry` for an update and a reinstall of one plugin, for the rest of a command on several, and for a prune.
- A repeated update asks again when it would leave out more than its form showed.
- Every kind of result of this phase has a message. The third commit changes no production code: the messages were complete already, and it proves that.

## Red before the change

| What | Result |
| --- | --- |
| Y30-update, Y30-reinstall, Y34-changed | 3 of 3 failed, because no message offered Retry. `/var/tmp/pbt/0508/t1-red.log` |
| Y31-rest, Y31-closed, Y35-prune | 3 of 3 failed for the same reason. `/var/tmp/pbt/0508/t2-red.log` |
| Y31-closed with a loop that ends with its browser | Failed at the installation record. `/var/tmp/pbt/0508/t2-neg-closed.log` |
| X30-rows, X31-message, X33-half | **No red run of the product.** Their first runs failed only at rows that I had written wrong. `/var/tmp/pbt/0508/t3-red.log`, `t3-red2.log`. Their proof is the fault run |
| Faults | `0508/rec2` (6 cases) and `0508/rec3` (3 cases): every fault failed at its step, and every clean run passed |

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the changed source and test pairs | 0 each | 100%. The pairs that the third commit did not touch ran before the second one |
| `retry`, `update`, `reinstall` features, adapter | 0 | 59 scenarios passed. `0508/v-a.log` |
| `retry`, `bulk`, `prune` features, adapter | 0 | 55 scenarios passed. `0508/v-b.log` |
| `messages`, `update` features, adapter | 0 | 32 scenarios passed. `0508/v-c.log` |
| `tui-scenarios.mjs` on the pin | 0 | 235 passed, and the three selections of the plan gave 2, 1 and 2. `0508/pin-all.log` |
| The 25 folders that the plan names, and X33-half twice | 0 | 27 of 27 matched, with all 16 of X30-rows. `/var/tmp/pbt/shard-t3final-{0..3}.log` |
| All cases at the default size and at 60x20 | 0 in six parts | 720 names asked, 722 of 722 folders matched. `/var/tmp/pbt/shard-full8-{0..5}.log` |
| `tui-compare.mjs --self-test` | 0 | 38 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 372, builtin 20, ledger 392 rows |
| ESLint, `npm run fallow`, `tsc`, `check-features.mjs`, Prettier | 0 each | clean, also in the commit hooks |
| `npm run test:modules` | 0 | passed |

The parts of a comparison ran side by side instead of in one command. `npm run check` and `npm run check:merge` were not run here. All cases at 61x21 were not run. X30-rows was, in three themes.

## Deviations from Plan

1. **The ledger has 392 rows and the builtin profile has 20, not 391 and 19.** U38-moved runs in both profiles since plan 05-04.
2. **`Message.shownOffer` is a field of its own.** The plan puts the shown offer into `Message.confirmed`, which holds what the user saw before an installation. The two are compared in different ways.
3. **Bulk commands pass the consent `"any"`.** The plan gives them no offer. Then a forgotten value would have read as consent, so an absent one refuses now.
4. **U40-locked, R32-failed and P34-locked changed on purpose.** With a Retry in Pi, both sides show the same row. The first two are scenarios of the pin now. The comparison of P34-locked really fails on both sides and has no dry run any more.
5. **B5-causes, B6-stopped and P34-unreadable have `Retry` in their messages.** Their rows changed because the product changed as planned.
6. **`needed` keeps its Retry, and so does `changed`,** the end of a removal that asks again. Both were there before.
7. **A bulk reinstall that a thrown error ended repeats the whole command,** with the same words. It named no plugin, so nothing smaller is known.
8. **X33-half is compared with a real obstacle.** `obstruct` puts a file of the user where the new skill goes, so the comparison covers the failure, the message and the Retry. The scenario stays one of Pi alone.
9. **Extra faults `late pointer` and `lost plugin line`** in `tui-case-proof.mjs`, for `See Messages.` at the wrong end and for a missing line.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| A Retry of an update uses the consent check of the command alone. A new version without a new loss installs without a question | Compare the whole offer, as a Retry of an installation does | Small: one comparison and its scenario |
| After a failed sync the next marketplace follows, although the bulk command stops there | Stop as well | Small: one condition of the loop |
| Pi's own `/reload` or a new session between two commands ends a Retry of several plugins, and its message goes with the old session | Keep the rest on disk and offer it again | Large: a new file with a format of its own |
| One plugin that is left of a bulk run keeps the Partial of the bulk form | Ask in its own form | Small |
| A reinstall repeats without a question, also when it deletes saved data | Ask, as for a removal | Medium: a question page and its scenarios |
| An old message of an update keeps its Retry while the plugin is installed | Compare the versions offline | Medium: only a sync knows the newest version |
| A plugin that nothing declares and that is no dependency gets no Retry | Offer it with the words of the first attempt | Small |
| A plugin that was not started counts in the total of the work row | Count only the commands that really run | Small |
| The result of the rest of one marketplace still says `of <marketplace>` | Leave the marketplace out | Small |

## Known Stubs

None.

## Weak proofs

- X30-rows, X31-message and X33-half have no red run.
- Y31-rest and Y31-closed are compared with the pin only up to a plain update, because the Retry of the pin repeats the whole command.
- The end of a Retry through Pi's own `/reload` has a unit test alone.
- No scenario shows Y32. `retry.test.ts` has every kind.

## What a person must judge

- Whether it is clear that `Retry` after several plugins runs only the rest (D8).
- Whether a repeated reinstall without `Keep data` may delete the data without a new question.
- Whether two `ENOTDIR` lines in the message of X33-half help a user, below the sentence with the repair.

## Next plan

- 05-09: README, the manual and the changelog do not say what `Retry` repeats. The helpers and the traps are in `/var/tmp/pbt/notes-05-08.md`.
- Phase 6: a marketplace command needs an arm in `retrySelection` and in `startAgain`. Without one it offers nothing.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the three commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D8 waits for a person.
