---
phase: 08-import-reset-and-command-help
plan: "01"
subsystem: import
tags: [browser, import, scoped-settings, cucumber]
requires:
  - phase: 07-pending-and-autoapply
    provides: Gated browser execution and the case registry
provides:
  - Scoped import observations with sanitized dispositions
  - Shared typed and browser command dispatch
  - Browser decision crosswalk and case index
affects: [08-02, 08-03, 08-14, 08-15]
actuals:
  tokens: 439762
  tasks: 3
  commits: 3
  plan_head_before: 1ce7704b12c4da0716106ada4da645578c4c53cf
  plan_head_after: ab189ae36f18197fcdf9ad2f740961c92d8cab7d
tech-stack:
  added: []
  patterns: [per-run observation, captured presentations]
key-files:
  created:
    - .planning/phases/08-import-reset-and-command-help/08-CASES.md
  modified:
    - features/plugin/import.feature
    - test/orchestrators/import/execute.test.ts
    - test/edge/handlers/plugin/import.test.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/import.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - test/edge/register.test.ts
    - test/edge/handlers/plugin/browse.test.ts
key-decisions:
  - Gather results from each scope's appended rows, retaining the typed result and message shapes.
  - Bind the browser dispatch to the same Import handler at registration.
requirements-completed: [PBS-05, PBV-03]
coverage:
  - id: D1
    description: Two copies of app@tools remain distinct and an unselected scope keeps every file.
    requirement: PBS-05
    verification:
      - kind: integration
        ref: features/plugin/import.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Private observations include skips, failures and completed work without raw errors or settings.
    requirement: PBS-05
    verification:
      - kind: unit
        ref: test/orchestrators/import/execute.test.ts and test/edge/handlers/plugin/import.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: The browser captures the shared Import behind both command gates.
    requirement: PBS-05
    verification:
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts and test/edge/register.test.ts
        status: pass
    human_judgment: false
  - id: D4
    description: The decision crosswalk indexes every baseline case and identifies ownership of remaining omissions.
    requirement: PBV-03
    verification:
      - kind: other
        ref: 08-CASES.md compared with productionCases and tui-browser-evidence.json
        status: pass
    human_judgment: true
    rationale: Later owners must reconcile proposed routes with the final menu and guide examples.
duration: 27min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 1: Scoped Import observations and command dispatch

Import now reports discoveries before it writes, then records what happened in each scope even if a later installation throws.

## Accomplishments

- `20dbd7dd7` indexes 591 browser examples across 39 feature files and proves that a repeat import preserves two scoped installations of the same plugin. A local check joined all 591 IDs and titles to the registry and verified the profile, assertion number and fault against 614 evidence rows.
- `435aaf084` forwards the observer after argument validation. It separates missing settings, unmappable sources, already present and enabled items, unavailable plugins, duplicate sources, replacements and failures. Source URLs, raw messages and option values stay outside the observer.
- `ab189ae36` shares one handler at registration. Browse supplies the current context and notification run. Both scope-root and generation refusals precede the handler.

## Integration notes

Call `handlers.import(scope, ctx, run, onScope)` from the menu. The scope is `"all"`, `"project"` or `"user"`. The bound callback uses `plugin import` and returns captured presentations. All sends an empty argument string. Single choices use `--scope`. Retain only safe facts in history. Raw captured presentations can contain source diagnostics.

The observer receives `planned` events in selected order before either scope runs. Each contains `scope` and `entries` with a kind and name. Then each attempted scope reports `finished` or `interrupted`, its outcomes, `needsReload`, and any diagnostic codes, dependency rows or MCP notice kinds. The outcome list follows discovery order and gives a status and any safe reason. A planned scope with no terminal event has not run. The menu and history consumer belong to 08-02 and 08-03.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=5`. All three final task commits passed their hooks. The isolated worktree holds the untracked, ignored TAP reports and GSD JSON records in `.gsd/tdd-evidence/08-01/`. Each named test ran with `node --import "$PWD/scripts/isolated-pi-home.mjs" --test --test-reporter=tap --test-name-pattern "<title>" <path>`, failed on the intended assertion with exit 1 and received `RED_EVIDENCE_OK`.

| Record | Test | First divergence |
| --- | --- | --- |
| 1.json | keeps each selected scope's marketplaces and plugins independent and renders both blocks | Only adds and installs were recorded. Both plan and outcome callbacks were absent. |
| 2.json | runs the real import workflow when the dependency object declares no delegate | No event arrived for either missing settings file. |
| 3.json | captures Import for project with the same command snapshot | No invocation carried the requested scope and notification snapshot. |

`npm run test:coverage:direct -- <path>` passed individually with 100% lines, branches and functions for the four pairs in the coverage block. The first pair and the two-copy scenario passed again on committed `20dbd7dd7`. `npm run check:features` passed. The following runs used `npm run test:cucumber:profile -- --profile <profile>` and exited 0.

| Profile | Selection | Scenarios | Steps |
| --- | --- | --- | --- |
| adapter | import.feature, ^Import preserves two scoped copies | 1 | 24 |
| adapter | import.feature, ^Import keeps the good scope or ^Importing the (project or user) scope reads | 4 | 63 |
| adapter | import.feature, generation refusal and held lock | 2 | 22 |
| adapter | features/plugin/import.feature | 45 | 591 |
| builtin | features/plugin/import.feature | 4 | 52 |
| adapter | features/plugin/tui/entry.feature and features/plugin/tui/browse.feature | 20 | 347 |

The new cases in `features/plugin/import.feature` both use the adapter profile with tuple `[]`. “Import preserves two scoped copies of the same plugin” uses two local catalogs, a false plugin setting, the typed command twice, exact Base declarations, both records and both staged skill files. Forcing User only on the first call failed at two successes instead of four (seed 718767, exit 1). “Import keeps the good scope when another source cannot be mapped” checks the complete cascade, warning and untouched User root alongside Project success. The single-scope cases now compare every file under the opposite root. The fixture uses a Local config with Autoapply off to provide a real sibling directory without creating pending work.

Spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` has no typed parser, real settings or storage. No shared browser example or ledger ID changed. `node scripts/tui-scenarios.mjs '^(Both commands keep an empty browser open|Both commands show the same local offers)'` passed both shared entry cases before the production entry checks. The parent owns the combined checks and the broader registration-dependent routes.

## Deviations from Plan

The existing Cucumber steps already supported distinct local catalogs and full skill-file assertions. The step module needed no change. Red tests landed with their green implementations because each commit hook requires passing direct coverage. The first hook caught a private type in an exported signature. The type now has a module export and remains outside the import barrel. No new packages or network operations were needed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All listed files exist and all three task commits are ancestors of the recorded revision. The GSD coverage classifier accepted four entries with no errors. Final route ownership remains subject to the combined review.
