---
phase: 05-installed-plugin-management
plan: "07"
subsystem: ui
tags: [tui, browser, reinstall, prune, bulk, tui-compare]
requires:
  - phase: 05-installed-plugin-management
    provides: "The form, the groups and the result of a command on several plugins (plan 05-06), and `Keep data` with its sentence (plan 05-05)"
provides:
  - "`Reinstall plugins` in `Plugin actions` and on the page of a marketplace, with a form that opens on `Keep data`"
  - "`Prune unused dependencies` with its scope and `Dry run`"
  - "`reinstallReport` and `pruneReport` in `bulk-outcome.ts`"
  - "`scripts/tui-unshipped.mjs` without an entry of this phase"
affects: [plugin-browser, prune, reinstall, tui-compare, 05]
actuals:
  tokens: 48723
  tasks: 3
  commits: 5
plan_head_before: a993bc4ab0e22e640b15377f92206905aa09751f
plan_head_after: cb3b3a080e32095bb6728b2773edf9846aa16a6c
tech-stack:
  added: []
  patterns:
    - "A command that names every target in its rows needs no events, and rows that do not fit give its text as an error"
    - "A scenario that holds a catalog with a pipe sends every read of that file to the one read of the pipe"
key-files:
  created:
    - features/plugin/tui/prune.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/bulk-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/removal-text.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - features/lib/picker-inspection.ts
    - features/plugin/tui/bulk.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "Both forms of a reinstall open on `Keep data`, so the key that opens one cannot delete data"
  - "The browser chooses no plugin for a prune. The command selects under its lock, and the result comes from its rows"
  - "The reinstall command stays as it is. When an error ends it before its rows, the result says that plugins may be reinstalled already"
requirements-completed: []
coverage:
  - id: D1
    description: "`Reinstall plugins` on Installed and on the page of a marketplace opens on `Keep data`, runs one command for the chosen scopes, and touches no other marketplace."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (B8-installed, B8-market)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (the key that opens the form for … cannot start it)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts (a reinstall of … gets its exact words)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The result of a reinstall of several plugins names or counts the disabled plugins and those that lost content, and the message has a line for each."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bulk.feature (B9-disabled)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/bulk-outcome.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A dry run names what a prune would remove, changes no file, and asks for no reload."
    requirement: PBL-09
    verification:
      - kind: e2e
        ref: "features/plugin/tui/prune.feature (P30-form, P31-dry, P32-none)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A prune removes unused dependencies with their data, and keeps what the user installed and what a disabled plugin needs."
    requirement: PBL-09
    verification:
      - kind: e2e
        ref: "features/plugin/tui/prune.feature (P32-prune, P33-kept, P34-changed)"
        status: pass
    human_judgment: false
  - id: D5
    description: "A prune that cannot take the lock or cannot read a manifest is an error and changes no file."
    requirement: PBL-09
    verification:
      - kind: e2e
        ref: "features/plugin/tui/prune.feature (P34-locked, P34-unreadable)"
        status: pass
    human_judgment: false
  - id: D6
    description: "The typed `reinstall` and `prune` behave as before."
    requirement: PBL-09
    verification:
      - kind: e2e
        ref: "features/plugin/prune.feature and features/plugin/reinstall.feature, both unchanged"
        status: pass
    human_judgment: false
  - id: D7
    description: "The sentences about saved data and the words of a dry run are plain enough."
    requirement: PBL-09
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Prohibitions that a person must judge\""
        status: unknown
    human_judgment: true
    rationale: "Neither form has a question after it. A person has to judge whether one sentence protects the data well enough."
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 7: Reinstall of Several Plugins and Prune Summary

**`Reinstall plugins` repairs the plugins of the chosen scopes or of one marketplace, and its form opens on `Keep data`. `Prune unused dependencies` removes what no plugin needs any more, or only names it with `Dry run`.**

## Commits

| Commit | Title |
| --- | --- |
| `d4fa6ddb8` | test(browser): let every reader wait for a held catalog |
| `c84a907ab` | docs(browser): put the comment of the update options back |
| `e77994d3c` | feat(browser): remove unused dependencies from the actions of Installed |
| `6213f6c89` | feat(browser): reinstall several plugins and ask about their saved data |
| `cb3b3a080` | test(browser): compare bulk Reinstall and Prune with the prototype |

The first two are the extra jobs that came with this plan.

## R14-long

The cause is confirmed. The scenario holds the catalog of `tools` with a pipe, and a pipe serves one reader. `readDependents` reads the same catalog for the other plugins at the same time. In all 12 counted runs of R14-long the pipe had two readers, and in all 12 runs of R14-short it had one. The second reader got an empty catalog, so the page said `{unparseable}`. This was a fault of the test and not of the browser.

Before the repair, 5 of 12 clean runs failed. Now every read of the held catalog waits for the one read of the pipe. After the repair, 12 of 12 clean runs passed, and 6 of 6 fault runs failed at their own step. The scenario did not change.

## Red before the change

| What | Result |
| --- | --- |
| P30-form, P31-dry, P32-prune, P32-none | Exit 1, 4 of 4 failed, because `Prune unused dependencies` was not there. `/var/tmp/pbt/0507/t1-red.log` |
| B8-installed, B8-market, B9-disabled | Exit 1, 3 of 3 failed at `Reinstall plugins`. `/var/tmp/pbt/0507/t2-red.log` |
| P33-kept, P34-locked, P34-unreadable, P34-changed | **No red run.** They were written after the code of the prune and passed at once. `/var/tmp/pbt/0507/t3-a.log`. Their proof is the fault run |
| Faults | `0507/rec1`: 31 of 31 faults failed at their step, for the 11 new cases and for the 20 whose scenario changed since the last record. Every clean run passed |

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the changed source and test pairs | 0 each | 100% |
| The six features with a changed page, adapter | 0 | 54 scenarios passed. `0507/t2-c.log` |
| `tui/prune.feature` and both features of the typed commands | 0 | 78 scenarios passed. `0507/t3-v1.log` |
| Both features of the typed commands against `e7e6c9c74` | 0 | No difference |
| `Reinstall plugins` below `Installed:` in the features, and no entry of this phase in the tools | 0 | 17 pages, no entry |
| `tui-scenarios.mjs` on the pin | 0 | 228 passed |
| The 43 folders that the plan names | 0 | 43 matched, and 13 more at 60x20 and 61x21. `/var/tmp/pbt/shard-mx-{0..5}.log` |
| All cases at the default size and at 60x20 | 0 in six parts | 702 names asked, 704 of 704 folders matched. `/var/tmp/pbt/shard-full7-{0..5}.log` |
| All cases at 61x21 | 0 in seven parts | 351 names asked, 352 of 352 folders matched. `/var/tmp/pbt/shard-sm61-{0..6}.log` |
| `tui-compare.mjs --self-test` | 0 | 38 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 363, builtin 20, ledger 383 rows |
| ESLint, `npm run fallow`, `tsc`, `check:features`, Prettier | 0 each | clean in the commit hooks |
| `npm run test:modules` | 0 | passed |

`npm run check` and `npm run check:merge` were not run here.

## Deviations from Plan

1. **The ledger has 383 rows and the builtin profile has 20, not 382 and 19.** U38-moved runs in both profiles since plan 05-04.
2. **[Rule 2] An error that ends the reinstall before its rows says more.** The command goes through every target, but it shows its rows at its end. An invalid `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` throws in the loop, so plugins that are done stay without a name. The result adds: `Some plugins may be reinstalled already. Reload Pi to use them.` The typed command did not change.
3. **A target with two rows gives the text of the command as an error.** The plan asks for one place for each plugin, and two rows cannot both be true.
4. **`Every plugin declared in Local is disabled: …`** stands for `Local only`. The table of the plan has only `installed`, which would be false for a plugin that Base alone declares.
5. **The kind `updated` of a member is `done` now**, because three commands use it.
6. **`Reinstall plugins` got more pages than the plan names.** 34 blocks of rows have it now, with those of `Plugin actions`.
7. **B8-market clicks on `Reinstall plugins`.** At 60x20 the pin has more rows on that page, so `Down` lands elsewhere. B3-market does the same.
8. **P33-kept matches the pin as a whole.** It stays a scenario of Pi alone, as planned, because the pin decides with a rule of its own.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| `Keep data` below `Configurations`, so a scope is above the first marker | The choice as the first row | Small: the order of one form, its scenarios and the words of the pin |
| The prune form opens on `Scope`, as on the prototype | On `Dry run` | Small: one mark |
| Its sentence stays while `Dry run` is on | A sentence for each state | Small |
| The names of a prune are complete with their marketplace, those of other groups are three without it | One rule for both | Small, but one of the results gets longer or says less |
| The list of a dry run is not compared with the prune that follows | Refuse when they differ | Medium: the command needs the list, as Uninstall has it |
| Q1 gets its full length in Phase 6 | A rule for the packed page until then | Small |
| The sentence about plugins that may be reinstalled already covers a thrown error | Change the typed command so that it always shows its rows | Medium: it changes the typed command |
| `Every plugin declared in Local is disabled` names the choice | The words of the plan, with `installed` | Small: one function |
| `Data kept.` stands when one row says so | Only when every row says so | Small |

## Known Stubs

None.

## Weak proofs

- P33-kept and the three cases of P34 have no red run.
- An error that the reinstall throws in the middle has a unit test alone.
- A prune where some plugins go and one fails has unit tests alone, and so has the warning after a finished prune.
- A data folder that cannot be deleted after a prune leaves only a line in the debug log. The result says nothing about it, as the plan assumes.

## What a person must judge

- Whether `Without it, the plugins' saved data is deleted.` is enough on a form without a question after it (D7).
- Whether `The saved data of what it removes is deleted.` may stand there while `Dry run` is on.
- Whether `Would prune` cannot be read as a removal.

## Next plan

- 05-08: `retry.ts` and `startAgain` offer nothing for `reinstall` without a plugin and for `prune`. The message does not keep the report.
- 05-09: README and the manual name neither action yet. In `01-CASES.md` the row of Phase 5 in "Controls that span phases" still reads as open.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the five commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D7 waits for a person.
