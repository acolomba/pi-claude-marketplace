---
phase: 08-import-reset-and-command-help
plan: "02"
subsystem: browser
tags: [settings, import, cucumber]
requires:
  - phase: 08-01
    provides: Gated Import command and per-scope observations
provides:
  - Import scope menu and one command per choice
  - Scoped results in Messages and refreshed browser lists
  - Six matched terminal routes with real Pi file assertions
affects: [08-03, 08-04, 08-14, 08-15]
actuals:
  tokens: 522694
  tasks: 3
  commits: 1
  plan_head_before: 46c0d2798906726f85e80bfca1d9736ba6030f9c
  plan_head_after: f3188ad4cacf3f75ef9c3f63292402b2cbeb94ff
tech-stack:
  added: []
  patterns: [captured command presentations, scoped operation history]
key-files:
  created:
    - features/plugin/tui/import.feature
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/open-pages.ts
    - extensions/pi-claude-marketplace/edge/browser/operation.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - features/lib/plugin-picker.ts
    - scripts/tui-browser-cases.mjs
    - scripts/tui-compare.mjs
    - scripts/tui-gherkin.mjs
    - scripts/tui-scenarios.mjs
    - scripts/tui-unshipped.mjs
    - test/architecture/plugin-picker.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - Use one gated Import for All and keep both scopes on the same message.
  - Share the Apply progress and refresh lifecycle while keeping Import out of generic plugin Retry.
requirements-completed: [PBS-05]
coverage:
  - id: D1
    description: Opening, canceling and reopening Import retains focus and preserves both stores.
    requirement: PBS-05
    verification:
      - kind: integration
        ref: features/plugin/tui/import.feature IM1
        status: pass
    human_judgment: false
  - id: D2
    description: All imports both scoped copies and lists their materialized records in a single result.
    requirement: PBS-05
    verification:
      - kind: integration
        ref: features/plugin/tui/import.feature IM2
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: A single direct choice preserves the other scope and rejects repeated and canceled input.
    requirement: PBS-05
    verification:
      - kind: integration
        ref: features/plugin/tui/import.feature IM3-project, IM3-user, IM3-up and IM4
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
    human_judgment: false
duration: 22min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 2: Import from Settings

Import opens with All selected and runs the existing gated command once for the selected scope. The result stays in Messages while the browser refreshes its lists.

## Accomplishments

- IM1 covers the Settings note, Scope choices, Escape, restored focus and initial selection when reopened. Both stores remain unchanged.
- IM2 imports two distinct versions of app@tools in one action. The test reads both declarations, installation records and staged skill files, then checks the scoped result and the refreshed list.
- IM3 and IM4 check single-scope commands, the untouched sibling, canceled mouse input and the successful click. The browser tests also cover repeated Enter, busy input, undersized terminals and retained reload state.

## Verification

Node v26.15.1 with `TMPDIR=/var/tmp/pbt` and `TEST_CONCURRENCY=5`. The pin was spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`. The shared replay stops at the selected command before any simulated write. File observations and real results run only in Pi.

The title expression for `node scripts/tui-scenarios.mjs` and `npm run test:cucumber:profile -- --profile adapter --name` was `^Import (returns to Settings|keeps the scope|changes only|ignores a canceled)`. All six pin examples passed before the implementation. On adapter seed 295400, all six Pi examples first diverged on Down in Settings, where Reload now occupied the Import position. The first green run and the post-commit replay on `f3188ad4c` (seed 594424) passed all six examples and 171 steps. Logs are in `/var/tmp/pbt/import-02-XTg8` including `pin.log`, `red.log`, `green.log`, `finalpi.log` and `tracer.log`.

| Adapter case | Tuple | Step | Fault |
| --- | --- | --- | --- |
| IM1 | [] | 19 | lost focus |
| IM2 | [] | 20 | newer version |
| IM3-project | Down, Project, project, user, 1.0.0 | 24 | disabled |
| IM3-user | Down Down, User, user, project, 2.0.0 | 24 | disabled |
| IM3-up | End Up, Project, project, user, 1.0.0 | 22 | lost row |
| IM4 | [] | 20 | lost focus |

- `node scripts/tui-compare.mjs --case` matched the six IDs at 120×40 and 60×20 in dark color. Frames are in `/var/tmp/pbt/pi-tui-compare-STThco` and `/var/tmp/pbt/pi-tui-compare-lao1uy`. The comparison self-test and browser case audit passed.
- `npm run test:coverage:direct` passed for each of plugin-browser, browser-session, operation, retry, open-pages and handlers/plugin/browse with 100% direct lines, branches and functions.
- `npm run check:features` passed. The adapter run of typed Import and TUI Browse passed 51 scenarios and 725 steps. Builtin typed Import passed four scenarios and 52 steps.
- The hook initially flagged a nested conditional, statement spacing and regex spaces. After those fixes the commit hook passed. The combined gate, existing Settings journeys, full case evidence and full test suite remain with the phase owners.

## Deviations from Plan

The three tasks share browser types and scenarios. They landed in one green commit as planned. Existing Import steps handled both scopes. The first TUI Background needed the shared Gherkin reader to handle a child without a scenario. The Pi driver and its test now recognize Importing as work. Without this change the driver could inspect the terminal before the operation finished. The resized case checks the wrapped scope on its own line at 80×24. No fixtures or results changed on the pin.

## Handoff

Plan 08-03 owns the distinction between additions, replacements and re-enables in totals, grouped failures and live Import retry. History carries remaining scopes separately from generic plugin retries. Plan 08-04 owns existing Settings journeys that counted rows before Import was available.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The new feature and summary exist. The implementation commit is an ancestor of HEAD. The coverage classifier accepted all three deliverables without errors.
