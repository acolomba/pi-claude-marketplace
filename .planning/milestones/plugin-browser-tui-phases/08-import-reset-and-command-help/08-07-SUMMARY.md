---
phase: 08-import-reset-and-command-help
plan: "07"
subsystem: browser
tags: [reset, settings, recovery, cucumber]
requires:
  - phase: 08-05
    provides: Private Reset review, guarded sweep and per-scope outcomes
  - phase: 08-06
    provides: Startup recovery fixtures
provides:
  - Settings Reset with Cancel selected and a separate Keep data choice
  - Scoped sweep and rebuild messages with safe details
  - Scoped invalid JSON guidance at Browse startup
affects: [08-08, 08-09, 08-12, 08-13, 08-14]
actuals:
  tokens: 739774
  basis: touched
  tasks: 3
  commits: 2
  plan_head_before: c8abf127e8cb2f0950ee3511e117831a3395be98
  plan_head_after: c63e40085134aea7ee10d469b3480cd6e42a9045
tech-stack:
  added: []
  patterns: [shared command gates, one-use Reset review, captured results]
key-files:
  created:
    - features/plugin/tui/reset.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/orchestrators/marketplace/shared.ts
    - extensions/pi-claude-marketplace/persistence/state-io.ts
    - features/lib/plugin-picker.ts
    - features/plugin/state-generation-refusal.feature
    - features/step_definitions/plugin/reset.steps.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - test/architecture/plugin-picker.test.ts
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/marketplace/shared.test.ts
    - test/persistence/state-io.test.ts
key-decisions:
  - Keep consent on the active question and return the same review to the registered handler.
  - Use the state reader's failing root for recovery guidance when Browse reads both scopes.
requirements-completed: [PBS-06]
coverage:
  - id: D1
    description: Reset previews the selected scopes and leaves files untouched on cancellation.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/tui/reset.feature RS1
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Confirmation applies the reviewed data policy once and reports actual changes.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/tui/reset.feature RS2, RS3-data and RS4-owners
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: A corrupt state file reports the failing scope without revealing JSON or a path.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/state-generation-refusal.feature
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts
        status: pass
    human_judgment: false
duration: 41min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 07 Reset in Settings

Reset previews the actual targets and data policy, starts with Cancel selected and reports each scope's progress after confirmation.

## Accomplishments

- Settings offers All, Project and User with Keep data unchecked. The review shows excluded scopes, saved options, missing Base recovery, owned resources and planned rebuilds. Cancel leaves the menu in place.
- Typed and interactive Reset share the registered handler. The active question holds the one-use review. Messages retain the command, completed work, failures and remaining scopes. A data-only removal requires no reload.
- Browse identifies invalid JSON by the failing state root. Both entry points offer scoped recovery instructions without the parser message or absolute path. The invalid marketplace source diagnosis and typed outputs remain unchanged.

## Task commits

- `ffcf6ba4d` addresses the startup defect carried from 08-06.
- `c63e40085` covers tasks 1 through 3 together. The scenarios, handler injection and browser contracts cross all three tasks. The plan calls for a single green commit for these coupled changes.

## Verification

Node v26.15.1 with `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=4`, two Cucumber workers, disposable Pi homes, local plugin fixtures and separate projects. The base was `c8abf127e`. The integrated revision was `c63e40085`. Logs remain outside Git in `/var/tmp/pbt/agent-p8-07/`.

- Startup unit tests first reproduced the raw JSON message and wrong scope (`browse-red`). Adapter passed 52 scenarios and 947 steps for `state-generation-refusal.feature` (`parse-green`), including both scopes with bare and explicit Browse.
- `node scripts/tui-scenarios.mjs '^Reset (starts with Cancel|rebuilds only the chosen)'` passed all five examples on spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The first production difference after Left, Down, Down was Reload now selected where the pin had Reset (`ui-red`). Pin replay follows the real confirmation action up to command creation. Pi verifies disk inventory, execution and retained data.
- `npm run test:cucumber:profile` passed the three planned adapter selections with 5, 1 and 4 scenarios (`task1`, `task2`, `task3-final`). All seven new examples passed together (`pi-final`). The final owner check also covered a user file with a generated-looking name. Typed `reset-removal.feature` passed 10 adapter and 3 builtin scenarios (`typed-adapter`, `typed-builtin`).
- `node scripts/tui-compare.mjs --case` matched 52 transitions in seven 120 by 40 dark terminals. Frame directories under `/var/tmp/pbt/` are `pi-tui-compare-K7luEc`, `pi-tui-compare-TKsGoP`, `pi-tui-compare-2zQzfi` and `pi-tui-compare-Plv4l4`. The comparison self-test passed 39 tests and 26 control frames (`pi-tui-compare-NioPIB`).
- `npm run test:coverage:direct` passed with 100% lines, branches and functions for all affected source pairs, including registration, Browse, PluginBrowser, OpenPages, BrowserSession, Retry, Operation, state IO and marketplace shared helpers. Feature validation, pre-commit fixers and commit hooks passed.

## Evidence handoff

All seven Reset examples use adapter. `scripts/tui-browser-cases.mjs` holds the exact tuples and `audit` records their checked targets. Paired terminal routes cover the shared menu. The pinned scenario runner also checks the common question, Cancel and generated command.

| Case | Scenario | Outcome step | Fault |
| --- | --- | --- | --- |
| RS1 | Reset starts with Cancel and keeps both scopes unchanged | 14 | lost focus |
| RS2-project-discard, RS2-user-discard, RS2-project-keep, RS2-user-keep | Reset rebuilds only the chosen scope | 26 | lost row |
| RS3-data | Reset reports a data-only sweep | 17 | lost row |
| RS4-owners | Reset retains saved options and other owners | 30 | lost row |

The parent owns combined checks and the final matrix. Related work spans more than ten features. Plan 08-08 covers retry, recovery races, closing in flight and activation. Plan 08-09 owns earlier Settings assertions and the remaining Import inventory.

## Deviations from plan

The parent requested the 08-06 startup fix in a separate commit. The shared picker driver now recognizes the Reset button and work row. The step definitions verify repeated confirmation and notes on disk. Their fixtures take byte snapshots after Pi writes startup settings. The browser groups bulk actions and rows to stay within the complexity limits.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All changed files exist. Both implementation commits are ancestors of HEAD. The coverage classifier accepted all three deliverables.
