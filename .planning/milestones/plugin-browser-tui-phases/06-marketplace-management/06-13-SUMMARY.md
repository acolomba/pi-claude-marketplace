---
phase: 06-marketplace-management
plan: "13"
status: complete
subsystem: orchestrators
tags: [plugin-browser, cleanup, cucumber]
requires:
  - phase: 06-marketplace-management
    provides: "06-11 destructive retry checks and D-PBT-09"
provides:
  - "Scoped saved data warnings on committed prune, uninstall, reinstall and marketplace removal."
  - "Five browser scenarios with real filesystem permission failures."
affects: [plugin-browser, prune, uninstall, reinstall, marketplace-remove, 06-20]
tech-stack:
  added: []
  patterns:
    - "Preserve successful rows and put the warning in the existing notification."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/market-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/remove.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/reinstall.messaging.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/uninstall.ts
    - extensions/pi-claude-marketplace/orchestrators/types.ts
    - features/plugin/tui/prune.feature
    - features/plugin/tui/reinstall.feature
    - features/plugin/tui/remove-marketplace.feature
    - features/plugin/tui/uninstall.feature
    - features/step_definitions/plugin/picker-marketplace.steps.ts
    - test/edge/browser/market-outcome.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/marketplace/remove.test.ts
    - test/orchestrators/plugin/reinstall-flow.test.ts
    - test/orchestrators/plugin/reinstall.messaging.test.ts
    - test/orchestrators/plugin/uninstall.test.ts
    - test/orchestrators/types.test.ts
key-decisions:
  - "Name the affected plugin and scope in partial removals. Use the final directory result when removing an entire marketplace."
  - "Keep the reinstall success row and preserve existing disclosure details when a cleanup warning accompanies them."
requirements-completed: [PBL-07, PBL-08, PBL-09, PBM-06, PBO-01]
actuals:
  tokens: 546782
  tasks: 3
  commits: 3
plan_head_before: 926f2d0bccc37c922f7cd9ca0c28f5f5c8574c0b
plan_head_after: a814f720f7442f3195fc862f3f41937919a6fed9
coverage:
  - id: D1
    description: "Prune reports saved data it could not delete."
    requirement: PBL-09
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/prune.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/prune.feature:486"
        status: pass
    human_judgment: false
  - id: D2
    description: "Uninstall names every removed plugin whose saved data may remain."
    requirement: PBL-08
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/uninstall.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/uninstall.feature:1375"
        status: pass
    human_judgment: false
  - id: D3
    description: "Reinstall reports a saved data cleanup failure."
    requirement: PBL-07
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/reinstall-flow.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/reinstall.feature:248"
        status: pass
    human_judgment: false
  - id: D4
    description: "A bulk reinstall reports the plugin whose saved data may remain."
    requirement: PBO-01
    verification:
      - kind: unit
        ref: "test/edge/handlers/plugin/browse.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/reinstall.feature:289"
        status: pass
    human_judgment: false
  - id: D5
    description: "A removed marketplace reports undeleted saved data."
    requirement: PBM-06
    verification:
      - kind: unit
        ref: "test/orchestrators/marketplace/remove.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/tui/remove-marketplace.feature:1068"
        status: pass
    human_judgment: false
duration: 34min
completed: 2026-12-29
---

# Phase 6 Plan 13: Report saved data left after cleanup

The browser and typed commands report what succeeded and which saved data may remain. The warning alone never offers a second destructive operation.

## Accomplishments

- Prune reports the affected member in Messages after the picker reopens. The other member's data disappears normally.
- Uninstall reports each affected plugin, including dependencies pruned in the same command.
- Reinstall shows the new version, activation hint and warning together.
- Bulk reinstall identifies only the affected member. Existing disclosure details remain available.
- Marketplace removal reports residual data for the removed scope and preserves its twin. A partial removal names the affected plugin alongside the original failure.

## Task Commits

1. `16d9113a6` reports remaining data after prune and uninstall.
2. `9387e3b9a` carries cleanup warnings through single and bulk reinstall.
3. `a814f720f` reports remaining marketplace data after removal.

## Evidence for 06-20

The five proposed case IDs below use the scenario titles verbatim. Each row gives the first step that only Pi can check after replaying the shared inputs on spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The pin simulates the commands, so it cannot observe failed filesystem deletion, installed records or surviving files. Pi runs with an isolated home, makes the saved file's parent read-only, checks that a write fails with `EACCES` and restores permissions at teardown.

| ID | Scenario | firstOnlyInPi |
| --- | --- | --- |
| D09-P | Prune reports saved data it could not delete | `the installation record of the user scope holds these plugins:` |
| D09-U | Uninstall names every removed plugin whose saved data may remain | `the installation record of the project scope holds no plugins` |
| D09-R | Reinstall reports a saved data cleanup failure | `the installation record of the project scope holds these plugins:` |
| D09-B | A bulk reinstall reports the plugin whose saved data may remain | `the reinstall has removed the data directory of "lib@tools" from the project scope` |
| D09-M | A removed marketplace reports undeleted saved data | `the project scope holds no marketplace record` |

Each task has local logs under `.gsd/tdd-evidence/06-13/`. For task N, `tN-pin.log` records the fixture, inputs and shared frames before production edits. `tN-red.json` records the independently verified failing unit test (`RED_EVIDENCE_OK`). The following first differences occurred in live Pi.

- **D09-P**. User has two unused dependencies, lib and old. Protect lib, press `Right Ctrl+A End Enter End Enter`, close with `Escape Escape`, reopen and press `Right Right Right Enter`. The message went straight from lib's removed row to old's. It now includes `Saved data may remain.` under lib.
- **D09-U**. Protect both app and its dependency lib in Project. Press `Right Enter End Up Enter End Enter Right Enter`, then `Right Right Enter`. The message stopped after `Uninstalled app. Pruned: lib@tools.` It now names both scoped plugins. Task 1 went from `t1-red2.log` to `t1-tracer.log` with 44 passing steps.
- **D09-R**. Project app moves from 1.0.0 to 2.0.0 with protected notes. Press `Right Enter Down Down Enter End Enter`. The notice showed only the version change. It now warns about saved data, also in Messages after `Escape Right Right Enter`.
- **D09-B**. Install Project app and lib and protect app's notes. Press `Right Right Enter Down Down Down Enter End Enter Escape Right Enter`. Both rows said reinstalled and neither carried the warning. Only app now has it. Task 2 went from `t2-red.log` to `t2-green.log` with 37 passing steps.
- **D09-M**. Install app from tools in both scopes and protect Project notes. Press `Right Right Enter End Enter Right Enter`. The result stopped after `Removed marketplace tools from Project scope and uninstalled app.` It now warns for `tools [project]` in the notice and in Messages after `Right Enter`. Task 3 went from `t3-red.log` to `t3-green.log` with 23 passing steps.

## Verification

The following checks ran on Node v26.15.1 with isolated Pi homes. Verification artifacts are local to the temporary worktree.

- `all-green.log` records all five new live scenarios together (104 steps). The focused adapter controls passed 235 scenarios and 4,119 steps. Rerun each group with `npm run test:cucumber:profile -- --profile adapter --parallel 3` and the corresponding paths below.

  1. `features/plugin/tui/prune.feature features/plugin/tui/uninstall.feature features/plugin/prune.feature features/plugin/uninstall.feature` passed 96 scenarios (`t1-controls.log`).
  2. `features/plugin/tui/reinstall.feature features/plugin/tui/bulk.feature features/plugin/reinstall.feature features/plugin/tui/browse.feature` passed 59 scenarios (`t2-controls.log`).
  3. `features/plugin/tui/remove-marketplace.feature features/marketplace/remove.feature` passed 80 scenarios (`t3-controls.log`).

  No selected scenario had the builtin profile tag.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed on the following groups.

  1. `test/orchestrators/plugin/uninstall.test.ts test/orchestrators/plugin/prune.test.ts` passed 221 tests.
  2. `test/orchestrators/plugin/reinstall-flow.test.ts test/edge/handlers/plugin/browse.test.ts test/orchestrators/plugin/reinstall.messaging.test.ts test/orchestrators/types.test.ts` passed 556 tests.
  3. `test/orchestrators/marketplace/remove.test.ts test/edge/browser/market-outcome.test.ts` passed 194 tests.

- `CI=true npm run test:coverage:direct -- <test>` passed separately for each changed source or test pair. All executable pairs have 100% line, branch and function coverage. The types pair is type-only. Results are in `tN-*.test.ts.log`.
- `npm run check:features`, `npm run test:tui` (light and dark), `npm run test:modules` (exit 0), `fallow audit --base 926f2d0bc`, `git diff --check` and all three code commit hooks passed. The module run logged Node’s warning about the test environment disabling TLS certificate verification.
- The local copy `all-pin.mjs` accounts for these five transitions and the three changed 06-11 titles and transitions. It passed all 285 shared scenario replays (`all-pin.log`). Plan 06-20 owns the shared scripts and ledger.
- `TMPDIR=/var/tmp/pbt node --import "$PWD/scripts/isolated-pi-home.mjs" scripts/tui-compare.mjs --case <IDs>` matched all 24 control comparisons at 120x40, 60x20, 80x24 and 100x32 in dark color. With the `/var/tmp/pbt/pi-tui-compare-` prefix, the folder suffixes for the first and last two sizes respectively are `Yrn47D` and `LL7uJG` for P32-prune and M3-orphan, `Jnexjl` and `blNCg7` for R32-delete and B8-market, `nGVBbw` and `quqKJw` for RM1-data and RM8-twin.

## Deviations from Plan

- The existing step vocabulary lacked a saved-data permission fault. One shared fixture step checks a real write denial and registers permission restoration. The assertion fails if the host bypasses the permissions.
- Prune already handled per-member cleanup errors. Uninstall now supplies them and collects its own advisories. Extracting its report kept the function within the complexity limit.
- The browser already preserves the cause on a successful reinstall row. The typed outcome and row composer now distinguish this warning from other notes. The browser needed a regression test only.
- Each task pairs the failing tests with their fix in a single commit after recording the failure locally. The orchestrator owns shared planning records and combined checks. The token estimate covers the diff, changed files, key callers and verification logs.

## Decisions to revisit

- If a second maintenance action starts emitting notes on reinstall, distinguish its result from saved-data cleanup before setting the warning flag. Today the maintenance function only removes saved data.
- A successful final marketplace sweep supersedes a per-plugin deletion failure. Reporting both attempts would claim that data may remain after it has already gone.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-06-45 is covered by scoped warnings that omit raw filesystem errors and paths. T-06-SC is covered by using the installed toolchain without dependency changes.

## Self-Check: PASSED

All 18 changed files exist, the three code commits are ancestors of the verified head and the coverage classifier accepted all five deliverables.
