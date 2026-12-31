---
phase: 05-installed-plugin-management
plan: "01"
subsystem: ui
tags: [tui, browser, enable, disable, dependencies, tui-compare]
requires:
  - phase: 04-compatibility-and-batch-installs
    provides: "The install form, the typed commands behind each action, results, Messages and Retry"
provides:
  - "The page of a plugin says `(Local overrides Base)`, and a change that Local overrides is refused with its reason"
  - "Info has `Required by:`, a blocked Disable names the plugins that need it, and an Enable names what came back"
  - "`readDependents` in `orchestrators/plugin/removal-preview.ts`, for the questions of Uninstall and Disable"
  - "A fixture can hold a marketplace that offers a newer version after the install"
  - "05-CASES.md, with one owner for each of the 56 inventory rows"
affects: [plugin-browser, tui-compare, 05]
actuals:
  tokens: 29026
  tasks: 3
  commits: 3
plan_head_before: 458c4d88bb160188a49385161849a4f24e7a024d
plan_head_after: 3550ffc55d3f7bec7cd2cfaa67a36541f84f5f88
tech-stack:
  added: []
  patterns:
    - "The end of a change is a value read from the status and the reasons of the row (`changeOutcome`), and never from its text"
    - "Words that only Pi has reach the pin through `seed`, so every cell is still compared"
key-files:
  created:
    - extensions/pi-claude-marketplace/edge/browser/change-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/removal-preview.ts
    - test/edge/browser/change-outcome.test.ts
    - test/orchestrators/plugin/removal-preview.test.ts
    - .planning/phases/05-installed-plugin-management/05-CASES.md
  modified:
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - extensions/pi-claude-marketplace/edge/browser/info-rows.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/installed.feature
    - features/plugin/tui/plugin-info.feature
    - scripts/tui-browser-cases.mjs
    - scripts/tui-browser-evidence.json
    - scripts/tui-case-proof.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-reference.mjs
    - scripts/tui-scenarios.mjs
    - docs/interactive-tui-harness.md
key-decisions:
  - "The Scope row says `(Local overrides Base)` only when the two values of `enabled` differ. Base without a value counts as on"
  - "A blocked Disable shows the first cause of the typed command, which names the plugins and the order"
  - "`Also enabled:` names the dependencies that came back whole. One that lost parts keeps its own note"
requirements-completed: []
coverage:
  - id: D1
    description: "The page of an installed plugin shows its effective state and says when Local overrides Base. A change of Base under such a Local changes nothing and names Local."
    requirement: PBL-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/installed.feature (E32-base, M5-form-true, M5-form-false, M5-form-absent)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Info names the plugins of the same scope that need a plugin, with the disabled ones marked, and says so when nobody can tell."
    requirement: PBL-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/plugin-info.feature (E33-needed, E36-unreadable)"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/removal-preview.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "A Disable that another plugin blocks names that plugin, and an Enable names the dependencies that came back."
    requirement: PBL-06
    verification:
      - kind: e2e
        ref: "features/plugin/tui/installed.feature (E34-needed, E35-back)"
        status: pass
    human_judgment: false
  - id: D4
    description: "A comparison case and a replayed scenario can hold a marketplace that offers a newer version after the install."
    verification:
      - kind: automated_ui
        ref: "scripts/tui-compare.mjs --case H6-second and its 15 other folders"
        status: pass
    human_judgment: false
  - id: D5
    description: "The browser never shows an overridden state as the effective one, and never shows a failed read of the dependents as if nothing needed the plugin."
    requirement: PBL-06
    verification:
      - kind: manual_procedural
        ref: "05-CASES.md, \"Prohibitions that a person must judge\""
        status: unknown
    human_judgment: true
    rationale: "Both are prohibitions of the plan. Tests cover the known ways to break them, and a person judges the sentences as a whole."
completed: 2026-12-26
status: complete
---

# Phase 5 Plan 1: Enable and Disable with Local and Dependencies Summary

**The page of an installed plugin says when Local decides its state. Info, Disable and Enable name the plugins that depend on each other. The comparison can now hold a plugin that has a newer version.**

## Commits

| Commit | Title |
| --- | --- |
| `2374d591f` | feat(browser): say when Local decides the state of a plugin |
| `fe8836590` | feat(browser): name the plugins that need a plugin |
| `3550ffc55` | test(browser): compare a plugin that has a newer version |

## Red before the change

| What | Result |
| --- | --- |
| Local overrides Base, 4 scenarios | 2 failed: the Scope row still said `(Base, Local)`, and the refusal had the general text. `/var/tmp/pbt/0501-red1.log` |
| Dependencies, 4 scenarios | 4 failed: no `Required by:` in the two of Info, `Disable failed for lib: dependents remain. See Messages.`, and `lib@tools installed (dependency enabled)` after the Enable. `/var/tmp/pbt/0501-red2.log` |
| Faults | E32 and the three M5 cases failed at their step (`/var/tmp/pbt/0501/t1`), and so did E33 to E36 (`/var/tmp/pbt/0501/t2`). All eight clean runs passed |

Two parts have no red run of their own. The table of the work rows was extended together with `isWorkRow`. The changed H6-second passed at its first run on the pin.

## Checks

| Check | Exit | Result |
| --- | --- | --- |
| Direct coverage of the changed source and test pairs | 0 each | 100% |
| `installed.feature` and `plugin-info.feature` | 0 | 23 scenarios passed |
| `install-scope.feature` | 0 | 10 scenarios passed |
| `retry.feature` and `messages.feature` | 0 | 42 scenarios passed |
| `tui-scenarios.mjs` on the pin | 0 | 205 passed |
| `tui-compare.mjs --self-test` | 0 | 40 passed |
| `tui-reference.mjs --probe` | 0 | passed |
| Comparison of all cases at the default size and at 60x20 | 0 in four parts | 598 names asked, 600 of 600 folders matched |
| Comparison of H6-second in all 16 folders | 0 in four parts | 16 of 16 matched, 2.0.0 on both sides |
| `plugin-picker.test.ts` | 0 | 182 passed |
| `--test-audit` and `--audit-cases` | 0 | adapter 311, builtin 19 |
| No `nameDependencies` in the comparison, no `removal-preview` in `eslint.config.js` | 0 | none |
| `npm run test:modules` | 0 | passed |

No run was repeated because of load. `npm run check` and `npm run check:merge` were not run here. The four folders of the large comparison are deleted (2.6 GB). Their logs are `/var/tmp/pbt/shard-full5-{0,1,2,3}.log`.

## Deviations from Plan

1. **The end of a change has a field of its own.** `BrowserResult.change` stands beside `outcome`, because the batch code takes every kind of `outcome`.
2. **The refused change also needed the pin to change its message.** In Pi every message about a plugin has `Open plugin`. The pin has it only when the message has a Retry, so `seed` adds it.
3. **E35-back is compared up to the list and the page.** After the second `Space`, Pi says `Skipped lib@tools (already enabled)` and the pin does not. The scenario covers the rest in Pi. This text was there before.
4. **"Info of a plugin that was not fetched says what is unknown" now runs further on the pin** than the plan asked, up to the last typed command.
5. **The plugin of the H6-second route has no description.** The pin still has two more rows on the page of an installed plugin, which moves the blank rows at 61x21. It ends when `plugin updates` leaves `tui-unshipped.mjs`. The scenario has the description.
6. **[Rule 3] The replay tool was split into more functions**, because fallow counted `fixtureFor` and `replayScenario` as too complex.

## Decisions to revisit

| Choice | Alternative | Cost to change later |
| --- | --- | --- |
| `(Local overrides Base)` in the Scope row | A note below, or a line in Info | Small: one label, the seed of the pin and two scenarios |
| A blocked Disable shows the cause of the typed command | Own words with the names | Small. Own words need the names from `readDependents` |
| `Also enabled:` with three names and a count | The raw row, `lib@tools installed (dependency enabled)` | Small: `appliedNotes` in `browse.ts` |
| A plugin that `apply` holds back has no ` (disabled)` in `Required by:`, because the commands count it as enabled | Mark it too | Small, but Info and Disable would then disagree |
| Words that only Pi has reach the pin through its seed | Rules in the comparison | Medium: each seed becomes a rule with its self-test |
| Enable and Disable before Uninstall | The order of the research | None, it is done |
| Enable still says `Skipped lib@tools (already enabled)` for a dependency that was on | Leave this note out | Small. Then E35-back can be compared to its end |

## Known Stubs

None.

## Weak proofs

- Another Pi can write Local between the look and `Space` on the list. Only a unit test in `plugin-browser.test.ts` covers that.
- The plan keeps two assumptions: two configurations with the same state show no override, and a scope that cannot be read offers no change. `05-CASES.md` says what covers each. Nobody asked a user about them.
- No scenario shows the work rows of Update, Reinstall and Prune yet.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Every file in `key-files` exists, the three commits are ancestors of `HEAD`, and `uat.classify-coverage` reads the coverage block with no error. D5 waits for a person.
