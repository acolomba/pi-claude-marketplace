---
phase: 11-http-hooks
plan: "08"
subsystem: hooks
tags: [http, hooks, redaction, feedback]
requires:
  - phase: 11-04
    provides: Shared hook display names and redacted failure notices
provides:
  - Safe HTTP endpoint labels in tool feedback and Stop and child messages
  - Coverage of repeated Stop failures and suppressed child blocks
affects: [11-10, 11-11, 11-14, HTYP-03]
actuals:
  tokens: 2679
  tasks: 2
  commits: 2
plan_head_before: afa01398bf5a971eb016253f206ecc38612e4c10
plan_head_after: 3fa047a8a2fe9bae52de24de587485175eeee03a
tech-stack:
  added: []
  patterns: [Use hookDisplayName for the attributed declaration]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
    - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/subagent-start.ts
    - test/bridges/hooks/event-adapters.test.ts
    - test/bridges/hooks/settle.test.ts
    - test/bridges/hooks/subagent-start.test.ts
key-decisions:
  - "Apply D-RG11-04 to the hook label alone. Keep tool output, JSON reasons and suppression rules intact."
requirements-completed: [HTYP-03]
coverage:
  - id: D1
    description: PostToolUse feedback identifies the endpoint and preserves the tool output.
    requirement: HTYP-03
    verification:
      - kind: unit
        ref: test/bridges/hooks/event-adapters.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Stop and child messages name the endpoint without credentials.
    requirement: HTYP-03
    verification:
      - kind: unit
        ref: test/bridges/hooks/settle.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/subagent-start.test.ts
        status: pass
    human_judgment: false
duration: 22min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 08: Safe HTTP hook feedback Summary

PostToolUse feedback now identifies the blocking endpoint without its user information, query or fragment. The original tool output keeps its own URLs.

## Task Commits

1. `cf9f8377` uses the shared name in tool adapters. Commands retain their text. An unattributed block keeps its empty name.
2. `3fa047a8` uses the same name in Stop feedback and SubagentStart notices. Each Stop failure produces a notice. A child JSON block stays silent.

## Verification

GSD accepted three failing TAP reports. PostToolUse showed an empty command. The Stop fallback and child stderr notice showed empty brackets. Each suite failed only its target assertion.

Node v26.15.1 passed 167 adapter tests twice, 114 settle tests, 9 child start tests and 357 dispatch tests. Dispatch owns prompt notices and prompt suppression. These tests used isolated homes and injected outcomes. No HTTP request ran for these cases.

All three changed source files reached 100% direct line, function and branch coverage. Both task checks passed `npm run typecheck`. Task 2 passed `npm run fallow` and the Fallow audit against `afa01398`. Both scoped pre-commit runs and both commit hooks passed. The orchestrator runs `npm run check` on the combined wave.

## Deviations from Plan

The mandatory hook rejects a failing test commit. Each task records its failing tests locally and commits them with the passing implementation.

The initial child fixture gave both plugins one root. The current router merged them under its fallback key. Separate roots let the test prove that both hooks ran. Plan 11-11 covers the URL key.

## Pending review

R8 keeps ordinary paths visible. The shared redactor masks a GitHub token in a path, but an arbitrary path secret can still appear. D-RG11-04 awaits maintainer review.

The child stderr and Stop fallback cases use synthetic outcomes. Plan 11-14 covers measured behavior through Cucumber. HTYP-03 remains shared with the other HTTP hook plans.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All six source and test files and this summary exist. Both task commits are ancestors of HEAD. The implementation diff passed `git diff --check`.
