---
phase: 13-agent-hooks
plan: "10"
subsystem: hooks
tags: [installation, enablement, pi-subagents, dependency]
requires:
  - phase: 13-08
    provides: Independent committed flags for plugin and skill agent hooks
provides:
  - Agent dependency signals for install, promotion, enable and cascade results
  - Tests for missing and present companions, partial plugins and rollback
affects: [13-12, 13-16, HTYP-06]
tech-stack:
  added: []
  patterns: [Per-plugin ledger summaries, persisted declaration facts]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-results.ts
    - test/orchestrators/plugin/install-flow-results.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - test/orchestrators/plugin/install-flow-ledger.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - test/orchestrators/plugin/install-cascade.test.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/enable-disable.ts
    - test/orchestrators/plugin/enable-disable.test.ts
key-decisions:
  - "D-RG13-04 and R5 use the committed facts for the plugin on each row. Only the existing declaresAgents and stagedAgents signals reach the public result."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: Fresh and existing installations retain each source of the pi-subagents requirement.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/install-flow-ledger.test.ts
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/install-flow-results.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Enable and cascade outcomes keep each member's requirement on its own row.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/install-cascade.test.ts
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/enable-disable.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 6372
  tasks: 2
  commits: 2
plan_head_before: bebcad45af2d6e632d2fa371a1190796f972d760
plan_head_after: 9342f3281de7ac2586b2002af5452c066ebeec99
duration: 23min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 10: Agent hook requirements during install and enable

A committed plugin or skill agent hook now contributes to the existing `requires pi-subagents` marker. Seven calls to `needsPiSubagents` now receive the source facts for the plugin on that row.

## Task commits

1. `db66d725` uses the saved record for declaration-only installs and enabled promotions. A disabled promotion uses the new summary. A direct installation uses the committed ledger context. An available companion suppresses the warning.
2. `9342f328` passes the matching summary to the cascade member, enable root and enabled dependency checks. A requirement on a dependency stays off the root. A failed root still rolls back the dependency.

## Reconciliation and compatibility

`apply.ts` passes install results and members to `declaredDependencies`. It forwards enable signals through `degradationFromEnable`, and `reconcile/notify.ts` reads them with `enableRowDependencies`. Reinstall carries `run.declaresAgents` through `reinstall-record.ts` to `reinstalledRowFromOutcome`. No new public keys, reasons, transports or eligibility rules were added.

## Verification

Node v26.15.1 ran the tests with isolated homes, local fixtures and the existing dependencies. No model requests or external network access were needed.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` ran the two install flow owner suites and `test/architecture/compat-01-no-expansion.test.ts`. All 403 tests passed before and after the first commit.
- The same command ran the install cascade and enable-disable suites with the compatibility suite. All 360 tests passed. The catalog contract, parser and wire suites passed all 82 tests, including the exact 354 states and 65,923 UTF-8 bytes.
- `npm run test:coverage:direct -- <owner test>` passed at 100% lines, functions and branches for each of the four source pairs. `npm run typecheck`, `npm run fallow`, scoped pre-commit fixers, Fallow audits against `bebcad45` and both `npm run check:commit` hooks passed.

## TDD evidence

Before task 1, ten cases failed. Three fresh install notifications omitted the requirement when the companion was absent. Seven declaration and promotion results returned `declaresAgents: false`. The loaded companion, real fork, no-hook and removal controls passed. GSD accepted TAP evidence for all four call paths.

Before task 2, three cascade tests omitted the agents requirement on the dependency. The standalone enable notification also omitted that marker, and the orchestrated enable result missed `stagedAgents: true`. GSD accepted the TAP evidence for these three paths. The passing tests retain MCP support and the original unsupported hook and LSP categories. A repeated enable skipped the plugin and preserved its state bytes.

## Deviations from Plan

The repository requires passing commit hooks. The failing reports were recorded in the ignored worktree evidence directory, and each fix was committed with its passing tests. The first commit attempt caught two missing blank lines in a new test. The corrected hook passed.

## Pending maintainer review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. Admission stays closed in this plan. The owner tests supply hook facts at the resolver or ledger boundary. Plan 13-16 covers public commands after admission. The coordinator owns combined verification and shared planning updates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All eight task files and this summary exist. Both task commits are ancestors of HEAD and `git diff --check` passed.
