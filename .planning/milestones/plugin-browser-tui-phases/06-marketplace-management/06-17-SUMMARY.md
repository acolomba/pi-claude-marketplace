---
phase: 06-marketplace-management
plan: "17"
subsystem: ui
tags: [browser, install, configuration, retry]
requires:
  - phase: 06-marketplace-management
    provides: "Install forms, scoped retries and browser confirmation through 06-16."
provides:
  - "Single and batch installs warn before Apply can reverse them."
  - "Changed settings invalidate consent on Retry and before dispatch."
affects: [plugin-browser, tui-compare, 06-20]
tech-stack:
  added: []
  patterns: ["Read both layers at submission and bind the accepted warning to the qualified plugin and current scope."]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/batch.ts
    - extensions/pi-claude-marketplace/edge/browser/install-form.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - features/plugin/tui/install-configuration.feature
    - features/plugin/tui/install-many.feature
    - features/plugin/tui/retry.feature
    - test/architecture/plugin-picker.test.ts
    - test/edge/browser/batch.test.ts
    - test/edge/browser/install-form.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - "D-PBT-11 uses resolveInstallDeclaredEnabled and the winning declaration to predict Apply."
  - "Only runnable members with pending disabling declarations need consent. D-04-07 promotions write enabled."
requirements-completed: [PBL-02, PBL-03, PBL-05, PBL-06, PBO-05]
actuals:
  tokens: 1394370
  basis: touched
  tasks: 3
  commits: 4
plan_head_before: 7d490a4a20eec5abb808c57e335976d3dec59ecb
plan_head_after: 292f3e13cce30332910ec948ee14cd06ddc51a88
coverage:
  - id: AW1
    description: "Before a manual install the browser names the disabling layer, asks for confirmation and preserves both settings."
    requirement: PBL-02
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-configuration.feature#Install warns when Apply would disable the plugin"
        status: pass
    human_judgment: false
  - id: AW2
    description: "Retry reads current settings, keeps the original Partial choice and supports cancellation."
    requirement: PBO-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/retry.feature#Retry asks again when Local would undo the install"
        status: pass
    human_judgment: false
  - id: AW3
    description: "A batch lists the affected members in the chosen scope and rechecks after removal."
    requirement: PBL-05
    verification:
      - kind: e2e
        ref: "features/plugin/tui/install-many.feature#A batch identifies the plugins Apply would disable"
        status: pass
    human_judgment: false
duration: 50min
completed: 2026-12-29
status: complete
---

# Phase 06 Plan 17: Review Apply conflicts before install

The browser checks the settings that Apply will use, then asks before installing a plugin that Apply will disable.

## Accomplishments

- `2f2bcca48` shows the scope, plugin ID and deciding layer. Cancel starts selected. Escape returns to the form and leaves the installation, staged files and both declarations untouched.
- `3f49cee0d` checks the current settings again after confirmation and on Retry. The confirmed set belongs to one scope and one attempt. The final offer check stops if a new disabling setting arrives while the browser reads the offer. Retry keeps the original Partial choice.
- `5998bebf0` checks eligible members together and attaches consent to each qualified ID. The batch includes checked plugins hidden by a search. The warning excludes installed copies and dependency promotions. A scope change or selection edit produces a fresh list.

## TDD Gate Compliance

The local evidence directory is `.gsd/tdd-evidence/06-17/`. The executor ran the new examples against spike 029 at `a0b0e3cbf`, then in Pi before changing production. The reports `red1.json`, `red2.json` and `red3.json` each passed `gsd_run check tdd-red-evidence` with their matching TAP failures. The orchestrator requested one commit for each task's tests and implementation after RED. The tracer passed again after its commit.

`control.feature` and `controls6.log` record five typed install and Apply controls. Local false disables even with Base true. Base false disables when Local leaves enabled unset. Local false wins when both say false. Local true over Base false keeps the plugin enabled, as does a missing declaration. `enabled.log` also checks the Local true override through the browser. A plugin that starts disabled with no explicit setting already agrees with Apply.

## Comparison handoff

`pin.mjs` and `combined.mjs` run the shared steps. `pinFinal.log` and `<width>-AW<case>-<example>.json` contain the 20 prefix runs, inputs and frames at 60×20, 80×24, 100×32 and 120×40. The pin lacks the warning and cannot change a file from a second process or verify a real Apply. The following proposed cases use `firstOnlyInPi` at the step shown.

| ID and title | First Pi-only step | Observations |
| --- | --- | --- |
| AW1, Install warns when Apply would disable the plugin | `the user presses "Enter" in the plugin browser` after `Enter Enter` | `liveRed.log` installed immediately. `green1b.log` and `tracer1.log` verify all three layer combinations, cancellation, live skill loading and removal on Apply. |
| AW2, Retry asks again when Local would undo the install | `the other process releases the state lock of the user scope` | `liveRed.log` skipped the warning. `green2.log` verifies cancellation, then the original `--partial` on both commands in Messages. |
| AW3, A batch identifies the plugins Apply would disable | `the user presses "Enter" in the plugin browser` after `Down i` | `liveRedBatch.log` installed all three without warning. `green3b.log` checks User, Project and the revised User selection, both configuration files and the absence of a Project record. |

The four I8 cases for User or Project and Base or Local add `Right Enter` after `<keys>` and before `Escape Escape`. Plan 06-20 owns shared routes, comparison and ledger updates.

## Verification

The worktree ran Node v26.15.1 with isolated Pi homes, local sources and a loopback host.

- `npm run test:cucumber:profile -- --profile adapter --name '^<title>$' features/plugin/tui/<file>.feature` passed AW1, AW2 and AW3 with three, one and one examples respectively. `size1.log` and `size23.log` cover 15 more examples at 60×20, 80×24 and 100×32. `finalPin.log` records the last reference replay.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/edge/handlers/plugin/browse.test.ts test/edge/browser/{batch,plugin-browser,install-form}.test.ts test/architecture/plugin-picker.test.ts` passed 2,495 tests with none skipped (`finalUnits.log`). The tracer ran 2,105 tests and the three live warning examples after the first commit.
- `npm run test:coverage:direct -- <paired-test>` passed separately for batch, plugin-browser, install-form, open-pages and the browse handler with 100% lines, functions and branches. See `pairsFinal2.log` and the final handler check in `raceCoverage.log`.
- `npm run test:cucumber:profile -- --profile adapter --parallel 5 features/plugin/tui/{install,install-configuration,install-many,install-partial,install-results,install-scope,browse,retry}.feature` passed 138 scenarios and 3,112 steps (`adapterAll.log`). The same files with `--profile builtin --parallel 3` passed 14 scenarios and 304 steps (`builtinAll.log`).
- `npm run check:features` passed (`finalFeatures.log`). `npm run test:tui` passed the dark and light terminal runs (`finalTui.log`). `TEST_CONCURRENCY=5 npm run test:modules` passed during the batch work (`checkModules.log`). The final focused checks cover the later changes. The orchestrator owns combined checks and shared planning records.

## Deviations from Plan

- The warning uses the existing confirmation controls. The page union in `open-pages.ts` needed the new kind. All three paths share the same preview and final offer check. The existing selector supplies the effective value. The existing own-key helper identifies the winning layer.
- The first wider run caught a transient `Working…` row before `Fetching`. The browser now identifies the configuration read. The terminal helper and its architecture test recognize that row as busy. The changed generation and two declaration races then failed in `adapterFinal.log`. `292f3e13c` leaves the reset explanation to the command gate. The test helper holds the final target read after the new preview and Info. All three scenarios passed 54 steps in `raceLive.log`.
- Local evidence and execution notes stay inside the assigned worktree. The orchestrator owns STATE, ROADMAP, REQUIREMENTS and the decision scratchpad.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-06-49 reads the selected scope again before dispatch and refuses a changed disabling layer. T-06-SC uses the installed toolchain.

## Decisions to revisit

- The browser verifies settings up to dispatch. A write after dispatch still follows the existing typed installer and its lock. No transaction or storage semantics changed.
- Keep the two preliminary reads in the declaration-only test in sync with the actual sequence if the Apply preview or Info moves.

## Self-Check: PASSED

All 14 changed files and this summary exist. The four commits through `292f3e13c` passed the hooks and are ancestors of the worktree head. `uat.classify-coverage` accepted all three entries without errors. Shared planning records remain with the orchestrator.
