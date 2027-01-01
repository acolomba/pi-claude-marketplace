---
phase: 06-marketplace-management
plan: "01"
subsystem: ui
tags: [tui, browser, bootstrap, marketplace, autoupdate, tui-compare, evidence]
requires:
  - phase: 05-installed-plugin-management
    provides: "One operation at a time, messages with Retry, the gates of a typed command, and the comparison with the pin"
provides:
  - "Bootstrap on Browse and Marketplaces, through the typed command and its gates"
  - "The way of a marketplace command from the browser to its handler: market-command, market-outcome and browse-market"
  - "The autoupdate value that applies, on the page of a marketplace"
  - "MarketplaceEntry.layer as a closed set: none, base, local, both"
  - "leaveOut in tui-reference.mjs, which takes missing controls out of the pin before it draws"
  - "06-CASES.md with the 43 inventory rows and the plans that own them"
affects: [plugin-browser, tui-compare, 06]
actuals:
  tokens: 48969
  tasks: 3
  commits: 4
plan_head_before: 066c6bd8722446710b6a994ca2f9d2bef7167429
plan_head_after: 7ad55802b0fbeeeb4008129df2484c7f6a76a557
tech-stack:
  added: []
  patterns:
    - "A control that Pi lacks is an entry of tui-unshipped.mjs with its key and its tabs. The pin then places the others itself"
    - "A fact of the configuration belongs in the fixture of a case, and typed commands create it in Pi"
key-files:
  created:
    - .planning/phases/06-marketplace-management/06-CASES.md
    - extensions/pi-claude-marketplace/edge/browser/market-command.ts
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse-market.ts
    - features/plugin/tui/bootstrap.feature
    - features/plugin/tui/marketplace.feature
    - features/step_definitions/plugin/picker-marketplace.steps.ts
    - test/edge/browser/market-command.test.ts
    - test/edge/browser/market-outcome.test.ts
    - test/edge/handlers/plugin/browse-market.test.ts
  modified:
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/shown-command.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - scripts/tui-unshipped.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-browser-cases.mjs
    - scripts/tui-case-proof.mjs
    - scripts/tui-case-audit.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-verify.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "The pin leaves out a control that Pi lacks before it draws, so the comparison needs no cut for each place"
  - "The official marketplace shows with its address, as every other source does"
  - "The page of a marketplace reads autoupdate from Local, then from Base, then from the default for the name"
requirements-completed: []
coverage:
  - id: D1
    description: "From an empty browser, Bootstrap adds the official marketplace to User and Base, and its plugins show at once without a reload."
    requirement: PBM-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bootstrap.feature (BS1, BS2-browse, BS2-markets)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Bootstrap shows on Browse and Marketplaces while no scope has the official marketplace, and its key is gone with it."
    requirement: PBM-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bootstrap.feature (BS3, BS3-project)"
        status: pass
      - kind: unit
        ref: "test/edge/browser/plugin-browser.test.ts (PBM-03: Bootstrap in the browser)"
        status: pass
    human_judgment: false
  - id: D3
    description: "A failed Bootstrap gives its reason, and Retry works once the obstacle is gone. A late result does not move the view."
    requirement: PBM-03
    verification:
      - kind: e2e
        ref: "features/plugin/tui/bootstrap.feature (BS2-failed, BS2-left, BS2-closed)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The page of a marketplace shows the autoupdate value that applies."
    requirement: PBM-01
    verification:
      - kind: e2e
        ref: "features/plugin/tui/marketplace.feature (MV1-value)"
        status: pass
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts (shows the autoupdate value that applies)"
        status: pass
    human_judgment: false
  - id: D5
    description: "The page of Bootstrap tells a new user what it downloads, from where, and into which scope."
    requirement: PBM-03
    verification:
      - kind: manual_procedural
        ref: "06-CASES.md, \"The ends of Bootstrap\""
        status: unknown
    human_judgment: true
    rationale: "The tests hold the words. Whether a new user understands them is for a person to judge."
duration: 128min
completed: 2026-12-27
status: complete
---

# Phase 6 Plan 1: Bootstrap and the Autoupdate Value Summary

**An empty browser can add the official marketplace with `Bootstrap ^B` and shows its plugins at once. The page of a marketplace shows the autoupdate value that really applies.**

## Commits

| Commit | Title |
| --- | --- |
| `839a58000` | test(browser): leave out missing controls before the pin draws |
| `3b5d9ebe6` | feat(browser): add the official marketplace from an empty browser |
| `18d7eaa5d` | feat(browser): show Bootstrap until the official marketplace is there |
| `7ad55802b` | fix(browser): show the autoupdate value that applies |

The body of `18d7eaa5d` has a wrong sentence. It says that the control shows while the user scope lacks the marketplace. The code, the tests and the plan say: while **no** scope has it. The history is not rewritten, so the squash message has to be right.

## Accomplishments

- Bootstrap opens a page that says what it downloads, runs the typed command behind the shared gates, and leads to the new plugins or to the new record.
- The control is on Browse and Marketplaces while no scope has the official marketplace.
- A failure keeps the page, gives the reason, and has a Retry in its message.
- An entry of Local without an autoupdate value no longer hides the value of Base.
- The comparison takes missing controls out of the pin before it draws. The entry of Bootstrap has ended.

## Red before the change

| What | Result |
| --- | --- |
| BS1, BS2-browse, BS2-failed, E1 | 4 of 9 scenarios failed: no `Bootstrap ^B` in the controls, and no page `Bootstrap`. `/var/tmp/pbt/0601/red1.log` |
| BS2-markets, BS3 | Failed at the controls, which had no `Bootstrap ^B` beside Filters and beside Scope. `/var/tmp/pbt/0601/red2.log` |
| BS2-left | Failed because `Ctrl+B` did nothing on Marketplaces beside a record (20 s limit of the step). The same log |
| MV1-value | Failed with `Autoupdate:  off` in the place of `on`. `/var/tmp/pbt/0601/red3.log` |
| Unit test of the value | 2 of 32 failed: `tools` with Base on and Local unset said `off`, and the official name with Base off and Local unset said `on`. `/var/tmp/pbt/0601/red3-unit.log` |
| Faults | All 400 adapter cases and all 21 builtin cases failed at their step, and passed without the fault. `/var/tmp/pbt/0601/proof-t2`. MV1-value: `/var/tmp/pbt/0601/proof-t3` |

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the changed pairs | 0 each | 100% |
| All of `features/plugin/tui`, adapter, 6 at once | 0 | 400 scenarios, 9,451 steps. Before the last commit |
| The builtin profile | 0 | 21 scenarios. Before the last commit |
| `marketplace` and `bootstrap` features | 0 | 9 scenarios, 171 steps, on the last tree |
| `tui-scenarios.mjs` on the pin | 0 | 243 passed |
| 8 folders of the first task | 0 | 8 matched. `/var/tmp/pbt/pi-tui-compare-yiBzJz` |
| 10 folders of the second task | 0 | 10 matched. `pi-tui-compare-FWelbX`, `-MYTaOi` |
| 32 folders of the third task | 0 after a repair | 28 matched in `-Fd9rfD`, `-J36SVM`, `-oKiyfn`, `-v2jzDH`. The 4 of MV1-value failed in my setup and matched in `-jGlkRE`, `-8t6gv3`, `-bIHWdr`, `-MArwM5` |
| All 389 cases at 60x20 | 0 in four parts | 389 asked, 390 folders matched |
| All 389 cases at 61x21 | 0 in four parts | The same. Both runs are deleted, as the plan says |
| `tui-compare.mjs --self-test` | 0 | 40 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 401, builtin 21, ledger 422 rows |
| `npm run test:tui` | 0 | 2 passed |
| `tsc`, ESLint, `npm run fallow`, Prettier, `check:features` | 0 each | clean |
| `npm run test:modules` | 0 | passed |

The folder more than asked is the second part of K10-refuse, which always runs with it. `npm run check` and `npm run check:merge` were not run here.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `--test-audit` named the first case of the first file**

- **Found during:** Task 3
- **Issue:** It expected `E1`. `bootstrap.feature` now sorts before `browse.feature`, so the first case is BS1. The audit was red since the first feature commit, whose verify commands do not run it.
- **Fix:** The test asks the index for the first case.
- **Commit:** `7ad55802b`

**2. [Rule 3 - Blocking] Two more places had the old controls**

- **Found during:** Task 2
- **Issue:** 12 tests of `browse.test.ts` and `scripts/tui-verify.mjs` expected the controls without Bootstrap.
- **Fix:** Both expect the new control. `tui-verify.mjs` was not in the plan's list.
- **Commit:** `18d7eaa5d`

### Differences from the plan

1. **BS3-project and BS2-closed had no red run of the product in Task 2.** The plan expected BS3-project to fail at the controls. It passed, because before the change the control did not show beside any record. The faults `needless control` and `lost result` prove them.
2. **`setup` gives Base its autoupdate value before it adds the marketplace to Local.** The scenario does it the other way round. Pi replaces its last status row, so two equal results cannot be told apart. The files are the same at the end.
3. **The unit test has 16 pairs and not nine.** Each file can have no entry, an entry without a value, on, or off.
4. **`showResult` calls `markMarket`.** The checks inside `showResult` went over the complexity limit of fallow.
5. **Ten ledger rows were renewed,** because the text of their steps gained the new control. No fault and no step number changed.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| The pin leaves out a missing control before it draws | Cut it out of the finished frame | Medium: one rule for each place, in three scripts |
| The empty browser keeps its old text until Add marketplace ships | No text at all | Small: one text and its scenarios |
| The page Bootstrap stays when the marketplace arrives meanwhile, and the command answers | Leave the page | Small: one condition and its scenario |
| The official marketplace shows as its address | The short name, as on the prototype | Small: one text, the seed of the pin and the cases that show it |
| The configuration of a marketplace is a closed set | A text | None. A change back has no use |
| The message of Bootstrap leaves out how the clone was made (HTTPS or SSH) | Show the note of the typed command | Small: one more cause line |

## Known Stubs

None.

## Weak proofs

- The full Cucumber run came before the last commit. That commit changes one read and the type of `layer`. The unit tests, 9 scenarios and both runs of all 389 cases came after it.
- BS2-left and BS2-closed run only in Pi, because an operation of the pin ends at once.

## Next Phase Readiness

- A new control needs its entry in `tui-unshipped.mjs` ended, and new texts in `browse.test.ts` and `tui-verify.mjs` too.
- A new marketplace command needs a member of the command, an end in `market-outcome.ts` and a handler in `browse-market.ts`.
- `autoLayers` works for Base and Local, on and off. Only `autoupdate` in Base has a scenario today.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- The created files and the four commits exist.
- The named logs and comparison folders exist.
- `uat.classify-coverage` reads five deliverables: four proven by tests, one for a person.
- The ledger has 422 rows.
