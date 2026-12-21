---
phase: 11-http-hooks
plan: "05"
subsystem: hooks
tags: [http, network-policy, session, model-switch]
requires:
  - phase: 11-01
    provides: D-RG11-01 and the NFR-5 exceptions for session events
provides:
  - Per-runtime turn tracking for HTTP SessionEnd hooks
  - Offline restoration of a saved model
affects: [11-http-hooks, HTYP-04]
tech-stack:
  added: []
  patterns: [Filter routed entries before dispatch, keep stored declarations intact]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/model-switch.ts
    - test/bridges/hooks/runtime.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/model-switch.test.ts
key-decisions:
  - "D-RG11-01 uses a real run start to permit HTTP at shutdown. A rewake alone leaves the session offline."
  - "Only the synthetic resume source excludes HTTP from PostModelSwitch."
requirements-completed: [HTYP-04]
actuals:
  tokens: 3785
  tasks: 2
  commits: 2
plan_head_before: 6932592b0cc5d4025391819c8b174f8d01177ec1
plan_head_after: 57f49b0cbb4c24e7b9526ae23f92adc328a489e4
duration: 22min
completed: 2026-12-21
status: complete
coverage:
  - id: D1
    description: Shutdown preserves command hooks and sends HTTP only after a real turn.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/bridges/hooks/runtime.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/event-router.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: A saved model restores offline and an explicit model selection still dispatches HTTP.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/bridges/hooks/model-switch.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/event-router.test.ts
        status: pass
    human_judgment: false
---

# Phase 11 Plan 05: Offline hook dispatch Summary

An untouched session, a plugin command alone and a restored model keep HTTP hooks offline through shutdown. Existing command hooks still run.

## Task Commits

1. `3d5eb964` allows HTTP SessionEnd hooks after a real turn. Each session start clears the flag before hydration except a reload on the same runtime. A reload sends no SessionEnd.
2. `57f49b0c` filters HTTP before a restored model starts its PostModelSwitch hooks. An explicit selection still runs the matching HTTP hook before the first turn.

## TDD Gate Compliance

Both targets ran in `event-router.test.ts` with the isolated Pi home, Node's TAP reporter and `--test-isolation=none` to expose individual assertions. Each exited 1 and passed the GSD classifier with `RED_EVIDENCE_OK`.

- The untouched shutdown test saw an extra HTTP call after the expected command. The same happened after `list` and `list --invalid`. The runtime now filters HTTP until a turn starts.
- The restored model test saw an HTTP PostModelSwitch between the two expected command calls. The session ended offline. Filtering the synthetic event removed the extra call.

## Verification

Node v26.15.1 ran both tasks' checks with exit 0. The first task's tracer passed again after `3d5eb964`. Both commits passed scoped pre-commit checks and `npm run check:commit` in the Git hook.

- The isolated owner tests passed for runtime and event router, then event router and model switch. A separate run of the 12 new cases passed with zero skips.
- `npm run test:coverage:direct` passed for each pair at 100% lines, functions and branches. `npm run typecheck`, `npm run fallow`, both Fallow audits and `git diff --check` passed.
- Mixed declarations ran through registered callbacks with an injected executor. These tests made no HTTP requests. They cover T-11-14 through T-11-16. No package was installed.

## Deviations from Plan

The repository requires passing tests in the commit hook. Each task therefore committed its tests with its fix. The failing TAP evidence stayed in the ignored worktree directory. No separate red or refactor commits were made.

## Pending review

D-RG11-01 through D-RG11-06 await maintainer review. HTYP-04 remains shared with other plans. Plan 11-15 covers actual process exit and the protected verbs with a local listener. The orchestrator owns the combined-tree `npm run check` and shared planning updates.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All six files and this summary exist. Both task commits are ancestors of HEAD.
