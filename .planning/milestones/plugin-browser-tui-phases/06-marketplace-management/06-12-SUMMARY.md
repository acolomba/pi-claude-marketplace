---
phase: 06-marketplace-management
plan: "12"
subsystem: orchestrators
tags: [agents, plugins, dependencies, cucumber]
requires:
  - phase: 06-marketplace-management
    provides: "06-10 browser review baseline and D-PBT-11"
provides:
  - "Each installed agent keeps the model mapping from its last successful replacement."
  - "Promoting a disabled dependency reports the version of the files Pi stages."
affects: [plugin-browser, install, update, reinstall, enable]
tech-stack:
  added: []
  patterns:
    - "Store the effective model flag alongside the generated agent names."
    - "Use the stored commit and version together for a pinned source."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - features/plugin/enable.feature
    - features/plugin/install-dependencies.feature
    - features/plugin/model-tools.feature
    - test/architecture/compat-01-no-expansion.test.ts
    - test/orchestrators/plugin/enable-disable.test.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - test/orchestrators/plugin/install-outcome.test.ts
    - test/orchestrators/plugin/update-swap.test.ts
    - test/persistence/state-io.test.ts
key-decisions:
  - "An absent mapModel retains the historical default. Reading an old record leaves it unchanged."
  - "Only a successful agent replacement changes the stored model choice. Reinstall still has no mapping flag."
  - "A recorded commit fixes the source and version. A mutable path takes its version from the staged manifest."
requirements-completed: []
actuals:
  tokens: 460008
  tasks: 3
  commits: 5
plan_head_before: 45c3009fb2fed989582eff85a9b420a6363d6d32
plan_head_after: b934382c586fc848c86540e9c5a816b2cd90243a
coverage:
  - id: D1
    description: "Optional mapping values validate, old state stays unchanged and mapped and inherited agents survive a toggle."
    requirement: PBL-03
    verification:
      - kind: unit
        ref: "test/persistence/state-io.test.ts and test/orchestrators/plugin/install-outcome.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/model-tools.feature:7"
        status: pass
    human_judgment: false
  - id: D2
    description: "Enable restores independent root and dependency mappings without changing the other scope."
    requirement: PBL-06
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/enable-disable.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/enable.feature:14"
        status: pass
    human_judgment: false
  - id: D3
    description: "Updates and reinstalls replace the mapping with the agent files. A failed agent swap preserves both."
    requirement: PBL-07
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/enable.feature:14 and :122"
        status: pass
    human_judgment: false
  - id: D4
    description: "Disabled and enabled promotions report the staged version and preserve recorded Git revisions."
    requirement: PBL-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/install-flow-results.test.ts"
        status: pass
      - kind: e2e
        ref: "features/plugin/install-dependencies.feature:7, :43 and :85"
        status: pass
    human_judgment: false
duration: 32min
completed: 2026-12-28
status: complete
---

# Phase 06 Plan 12: Agent mapping and dependency promotion summary

**Enable restores each plugin's agent model choice. Promoting a disabled dependency keeps its Git commit or reports the version from its current path.**

## Accomplishments

- Install saves the effective `mapModel` boolean for plugins with staged agents. Schema validation rejects invalid types. Older records still load unchanged.
- Enable uses each record's own choice when it restores the root and dependencies.
- Update and Reinstall change the choice only when the agent files change successfully. Removing the last agent clears the field.
- Promotion reuses the command's transport context. A Git cache miss restores the recorded commit. A mutable path uses its current manifest. Already enabled plugins keep their staged files.

## Commits

| Task | Commit | Change |
| --- | --- | --- |
| 1 | `589db4918` | Reproduce lost mapping after enabling. |
| 1 | `edd50fab8` | Validate and store the installed choice and reuse it when staging. |
| 2 and 3 | `5a6157cd1` | Reproduce update, reinstall and promotion failures in Pi. |
| 2 | `d3e8c536a` | Track successful agent replacements and restore each record separately. |
| 3 | `b934382c5` | Match the promotion result to the staged version and commit. |

## Evidence for 06-20

The pinned spike at `a0b0e3cbf` passed 277 checks with `node --import "$PWD/scripts/isolated-pi-home.mjs" scripts/tui-scenarios.mjs`. These six cases start with typed commands and require Pi's disk, Git or reload behavior. There is no shared interactive frame. The table records the first differing native observation. The feature files under `features/plugin/` hold the exact commands, fixtures and assertions. The shared comparison files remain with 06-20.

| Scenario and source | Before the fix | After the fix |
| --- | --- | --- |
| A mapped agent keeps its model after disable and enable (`model-tools.feature:7`) | The generated file lost `model: claude-sonnet-5-5` and `originalModel: sonnet` after the toggle. | Generated and reloaded agents retain the mapped and inherited choices. The 22 steps passed twice. |
| Enable restores the model mapping from the last update (`enable.feature:14`) | The project root lost the model selected by Update. | All 24 steps passed. The project root remains mapped, its dependency and the user installation remain unmapped. |
| Reinstall clears the model mapping for later enables (`enable.feature:122`) | A toggle restored the old mapped model after Reinstall. | The agent still inherits its model. |
| Promoting a disabled dependency reports the version it loads (`install-dependencies.feature:7`) | The result reported 1.2.0 after the path advanced to 2.0.0. | All 18 steps passed. The result, saved record, list and loaded skill agree on 2.0.0. |
| Promoting a disabled git dependency restores its commit after a cache miss (`install-dependencies.feature:43`) | A fresh clone used revision 2 (`08d443ea`) instead of revision 1 (`dd988906`). | The installed SHA matches revision 1. The result, record, list and loaded skill agree on 1.2.0. |
| Promoting an enabled dependency keeps its staged version (`install-dependencies.feature:85`) | The negative control already passed. | The result and staged skill still show 1.2.0 after the source advances to 2.0.0. |

## TDD and checks

Local logs under `.gsd/tdd-evidence/06-12/` are temporary. The table above and the committed tests preserve the evidence. The live failures are in `1.red` and `red23`, the focused passes in `1.green`, `1.tracer`, `2.green`, `3.green` and the wider runs in `final-adapter` and `final-builtin`.

Each unit regression failed on the expected assertion before its implementation. Tasks 2 and 3 used an isolated copy of the pre-fix files under `trial/`. The GSD RED validator accepted `1.json`, `2.json` and `3.json`. Run the named tests with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=tap --test-name-pattern "<name>" test/orchestrators/plugin/<file>.test.ts`.

| File | Test name | First mismatch |
| --- | --- | --- |
| install-outcome | records the model mapping used to stage an agent for a new install | Missing true value. |
| update-swap | an update records the mapping used to generate its agents | The file was mapped but the record had no flag. |
| install-flow-results | promoting a disabled path dependency records its current manifest version and options | Stored 1.2.3 instead of 2.0.0. |

The three planned commands passed 288, 687 and 224 tests respectively, with no skips. The three named live checks used `npm run test:cucumber:profile -- --profile adapter --parallel 1 --name '^<scenario>$' features/plugin/<file>.feature`.

```bash
node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/persistence/state-io.test.ts test/orchestrators/plugin/install-outcome.test.ts
node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/enable-disable.test.ts test/orchestrators/plugin/update-swap.test.ts
node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/plugin/install-flow-results.test.ts test/orchestrators/plugin/install-outcome.test.ts
```

- Each changed pair passed `npm run test:coverage:direct -- <test-file>` separately at 100% lines, functions and branches.
- `npm run check:features` passed. `npm run test:modules` passed.
- Both profiles passed the changed features and their callers, with 424 adapter scenarios and 17 built-in scenarios.
- Git hooks ran on every commit. The orchestrator owns the combined wave checks.

```bash
for profile in adapter builtin
do
  npm run test:cucumber:profile -- --profile "$profile" --parallel 4 features/plugin/{enable,disable,install,install-rollback,update*,partial-install,apply,state-*,reinstall,model-tools}.feature features/marketplace/state-lock.feature features/plugin/install-dependencies.feature
done
```

## Deviations from Plan

- [Rule 2] The COMPAT-01 check lists the allowed install record fields. Task 1 added `mapModel` to `test/architecture/compat-01-no-expansion.test.ts` in `edd50fab8` so it still guards against other additions.
- The live regression scenarios for tasks 2 and 3 share a test commit. The corresponding failing unit assertions ran before each fix and shipped with their fixes so each commit passed the repository's unit and coverage hooks.

## Issues encountered

The module suite caught a record that carried a release tag without a SHA. Keeping the existing tag independent of the commit override preserves D-04-07. The focused regression and module suite passed after this correction.

## Decisions to revisit

No decision is pending. An older record cannot reveal a previous model preference. Enable uses the old default until an explicit choice is recorded. Reinstall retains the D-PG1-05 options. A mutable path without a saved commit cannot recover earlier bytes, so the promotion reports what it actually staged.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All 14 changed files and the five implementation and test commits are present. The GSD classifier accepted all four deliverables. The diff passed the whitespace check.
