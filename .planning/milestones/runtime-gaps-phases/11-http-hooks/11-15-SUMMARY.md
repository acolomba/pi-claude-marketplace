---
phase: 11-http-hooks
plan: "15"
subsystem: hooks
tags: [http, cucumber, shutdown, trust, pi-subagents]
requires:
  - phase: 11-11
    provides: Installed HTTP hooks and the loopback request recorder
provides:
  - Offline command and load checks through process exit
  - SessionEnd request, socket closure and next-session checks
  - Child identity, URL list and untrusted project checks
affects: [11-16]
tech-stack:
  added: []
  patterns: [Loopback HTTP, scripted Pi sessions, command hook witness]
key-files:
  created:
    - features/hook/http-sessions.feature
    - features/step_definitions/hook/http-sessions.steps.ts
  modified: []
key-decisions:
  - "D-RG11-01 and D-RG11-04 keep shutdown offline until a turn and bound the final request."
  - "D-RG11-02 applies the URL list in child and print sessions."
requirements-completed: [HTYP-03, HTYP-04]
coverage:
  - id: D1
    description: An offline session runs the command witness alone. After a turn Pi sends one bounded final request.
    requirement: HTYP-03
    verification:
      - kind: e2e
        ref: features/hook/http-sessions.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Child and print sessions enforce the URL list. Only user hooks run in an untrusted project.
    requirement: HTYP-04
    verification:
      - kind: e2e
        ref: features/hook/http-sessions.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 5861
  tasks: 2
  commits: 2
plan_head_before: e7d14f27a65d9b99f20e62dcb0cd0a9b65e463c9
plan_head_after: bbe8d6f86df68d822c64d642ea7da7b938acf557
duration: 29min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 15: HTTP session boundaries Summary

A user plugin sent no requests through exit after a load, reload or protected command. After a turn, its final POST matched the command hook's session ID, working directory, transcript path and reason.

## Task Commits

1. `166d7915` covers the four protected commands in JSON mode, untouched RPC exit, reload, normal exit and session replacement after an HTTP 500 or an unanswered request.
2. `bbe8d6f8` checks the child agent and tool call IDs against Pi and the scripted model, verifies the URL list in child and print modes, and distinguishes user and project hooks.

## Verification

Node v26.15.1 used local fixtures and isolated Pi and Claude directories. Both commits passed the scoped pre-commit fixers and `npm run check:commit`. No source pair changed.

- Task 1 passed `npm run typecheck`, `npm run check:features` and the adapter run of both HTTP sessions and the existing SessionEnd feature. The tracer repeated all three checks after commit. Both runs passed 27 scenarios and 355 steps.
- Task 2 passed type checking and the feature check. The adapter passed 13 scenarios and 216 steps. The builtin profile selected and passed both MCP child scenarios and 31 steps. A second builtin run with only the profile tag filter removed passed all 13 scenarios and 216 steps.
- The server watched the socket close before teardown. A replacement session answered RPC after both the 500 and the held response. The check allows a busy worker up to five seconds for socket closure around the 1.5 second hook budget. It does not measure the precise timer threshold.

## Negative controls

GSD returned `RED_EVIDENCE_OK` for all 13 target assertions in the original Cucumber JUnit reports. Every temporary change stayed in this worktree and was removed before the passing checks.

- Allowing HTTP on RPC shutdown produced an extra POST in the untouched and reload cases. All four JSON commands still passed.
- Allowing HTTP on JSON shutdown produced an extra POST for list, info, uninstall and marketplace remove. Suppressing HTTP after a turn removed the ordinary exit POST and left zero connections in both replacement cases.
- Omitting child identity removed the expected agent type and ID. Bypassing the URL list let the child's forbidden request through and added a second path in print mode.
- Forcing trust in one hydration callback alone left the project hook blocked. Running the fixture in a trusted profile exposed the additional project POST. The untrusted profile sent only the user POST.

## Deviations from Plan

The repository requires passing commits. Each task committed its passing scenarios after testing local mutations of already implemented behavior. The sandbox refused loopback listeners, so the isolated Cucumber runs used approved local execution. The extra builtin configuration stayed in the ignored evidence directory.

## Pending review

D-RG11-01, D-RG11-02, D-RG11-04 and D-RG11-06 await maintainer review. The phase coordinator owns shared planning records and the combined-tree `npm run check` gate.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both test files and the summary exist. Both task commits are ancestors of HEAD. `git diff --check` passed.
