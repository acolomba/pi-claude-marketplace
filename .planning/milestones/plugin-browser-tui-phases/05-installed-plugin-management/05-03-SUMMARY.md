---
phase: 05-installed-plugin-management
plan: "03"
subsystem: ui
tags: [tui, browser, update, partial, versions, tui-compare]
requires:
  - phase: 05-installed-plugin-management
    provides: "`changeOutcome`, `publishUpdates` for a newer version in a fixture, and the seed of the pin (plans 05-01 and 05-02)"
provides:
  - "`Update now` on the page of every installed plugin, with a form of Partial, Map model, Info and `Update`"
  - "`versionLine`, the row about the installed and the offered version, read without the network"
  - "Info of an installed plugin shows what a newer version brings and leaves out"
  - "`updateOutcome` and `updateText`: updated, up to date, needs Partial, and not offered any more"
affects: [plugin-browser, update, tui-compare, 05]
actuals:
  tokens: 50999
  tasks: 3
  commits: 3
plan_head_before: dd5ee5aa7916b4398d966ca817bb5b536dab2495
plan_head_after: d89b2fd6a68a81a53e2427af8ccabe572778d6c9
tech-stack:
  added: []
  patterns:
    - "The browser calls the update handler of the typed command, and it reads the versions from the row of that command"
    - "A form that needs the offer reads it with `info` without `--fetch`, and a failed read still opens the form"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/update-form.ts
    - test/edge/browser/update-form.test.ts
    - features/plugin/tui/update.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-text.ts
    - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
    - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - features/step_definitions/plugin/update.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - scripts/tui-verify.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "The form has one row about the versions, in the words of Info, and it never says which version the update will install"
  - "`Update` without Partial still runs the command, because only its own sync knows the offer. The command refuses by itself"
  - "A failed update offers no Retry yet"
requirements-completed: []
coverage:
  - id: D1
    description: "Update now stands on the page of every installed plugin. It opens a form on Update, or on Partial when the offered version leaves parts out."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (U31-form)"
        status: pass
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --case U31-form and its 15 other folders"
        status: pass
    human_judgment: false
  - id: D2
    description: "An update of one plugin changes the page, the record and the staged files, and the result names both versions. The second update says that the plugin is up to date and changes nothing."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (U34-plain, U34-same, U35-current)"
        status: pass
    human_judgment: false
  - id: D3
    description: "The page, the form and Info show the versions and the losses that this machine knows, and send no request to the git host."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (U32-unknown, U33-info)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/update-form.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "An update that would leave parts out changes nothing without Partial, and the form stays. With Partial the result names what was left out."
    requirement: PBL-07
    verification:
      - kind: e2e
        ref: "features/plugin/tui/update.feature (U36-partial, U37-omits)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The form never presents the offered version as the one that the update will install, and an update without Partial never leaves out a part without saying so."
    requirement: PBL-07
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Prohibitions that a person must judge\""
        status: unknown
    human_judgment: true
    rationale: "These are prohibitions of the plan. Tests cover the known ways to break them, and a person judges the sentences as a whole."
completed: 2026-12-26
status: complete
---

# Phase 5 Plan 3: Update of One Plugin Summary

**A user updates a plugin from its page. The form says which versions this machine knows, and the result says which version is installed now. An update that would leave parts out changes nothing until the user checks Partial.**

## Commits

| Commit | Title |
| --- | --- |
| `cc76d485b` | feat(browser): update a plugin from its page |
| `5fdde908c` | feat(browser): name the versions and the losses of an update |
| `d89b2fd6a` | feat(browser): say how each update of a plugin ended |

## Red before the change

All runs used `npm run test:cucumber:profile -- --profile adapter features/plugin/tui/update.feature`.

| What | Result |
| --- | --- |
| U34-plain | Exit 1 at "the plugin browser shows these rows": `‹ Uninstall · app` instead of `❯ Update now`. `/var/tmp/pbt/0503/red1.log` |
| U31-form, U32-unknown, U33-info | Exit 1. U31 and U33 lacked the note and the row with the versions. U32 failed because my expected rows were wrong. `/var/tmp/pbt/0503/red2.log` |
| U34-same, U35-current, U36-partial, U37-omits | **No red run against the old code.** See deviation 1. The first run had two failures, and both came from wrong expected rows. `/var/tmp/pbt/0503/red3.log` |
| Faults | Every fault failed at its step, and every clean run passed: 57 ledger rows in `/var/tmp/pbt/0503/t1`, 3 in `t2`, 4 in `t3` |

## Checks

Every check below ran on the tree of the last commit, except where the row says otherwise.

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the ten changed source and test pairs | 0 each | 100% |
| The 15 feature files of the browser that the plan names | 0 | 197 scenarios, 4548 steps passed |
| `update.feature` alone | 0 | 8 scenarios, 136 steps passed |
| Blocks with `Update now` below `Disable plugin` or `Enable plugin` | 0 | 63, and the entry `plugin updates` has no such row |
| `tui-scenarios.mjs` on the pin | 0 | 213 passed. `(update\|Update)`: 6 passed |
| `tui-compare.mjs --self-test` | 0 | 39 passed |
| U31-form in all 16 folders and U33-info in three | 0 in four parts | 19 of 19 matched |
| Comparison of all cases at the default size and at 60x20 | 0 in five parts | 634 names asked, 636 of 636 folders matched |
| `--test-audit` and `--audit-cases` | 0 | adapter 329, builtin 19, ledger 348 rows |
| ESLint of `scripts`, `features` and `test/edge`, `npm run fallow`, `tsc`, `check:features`, Prettier | 0 each | clean. The commit hook ran the whole ESLint check |
| `npm run test:modules` | 0 | passed |

Two runs failed once under load before the first commit and passed when run again. The fault run of R14-long failed at a wrong step. In `operations.feature`, "Space changes a plugin without leaving the list" got `Cannot inspect this plugin`. `npm run check` and `npm run check:merge` were not run here. The logs of the comparisons are `/var/tmp/pbt/shard-t3full-{0,1,2,3,4}.log` and `/var/tmp/pbt/shard-t3u31-{0,1,2,3}.log`.

## Deviations from Plan

1. **The code of `needs-partial`, `gone` and the omissions came with the second commit.** The form of that commit already needed them. So the four scenarios of the third task had no red run against the old code. Only their fault runs show that they can fail.
2. **The comparison of U37-omits ends in the form.** After the update its page has a note and a row with components, and Pi has no `Reinstall` yet. At 60x20 Pi then has one blank row more than the pin. I shortened the route and did not widen the rule `stageDetails`. The shared scenario checks the result on the pin and in Pi. When `Reinstall` ships, the route can end with the update.
3. **`test/edge/register.test.ts` did not change.** `register.ts` hands the browser the one constant that the typed command uses, and its coverage stays at 100%. No test compares the two objects.
4. **Three files more than the plan names**: `browser-text.ts` with its test, `scripts/tui-verify.mjs`, whose expected rows gained `Update now`, and `update.steps.ts` for the steps about requests and a new commit.
5. **The form has a sentence for an installed plugin without a version**, `Offered: 2.0.0. The installed plugin has no version.` The table of the plan has three sentences.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| One row about the versions as the first row of the form, in the words of Info | A table with two rows | Small: `versionLine`, the seed of the pin and the scenarios |
| Versions without a `v`, as on the prototype | With one, as in the typed command | Small: `versionLine` and `versionStep` |
| `Update` without Partial still runs the command, because only its sync knows the offer | Refuse in the form | Medium: the form would refuse on an offer that can be old |
| A plugin that its marketplace does not offer any more is an error of the update | A success without a change | Small: `endOf` and the unit tests |
| No Retry for a failed update until the plan about Retry | Retry at once | Small: one arm in `retry.ts` |

## Known Stubs

None.

## Weak proofs

- `app stays at 1.0.0. tools does not offer it any more.` has unit tests alone.
- U32-unknown counts requests at the git host. It does not see a git command that sends no request.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the three commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D5 waits for a person.
