---
phase: 13-agent-hooks
plan: "09"
subsystem: hooks
tags: [pi-subagents, agent-hooks, foreground, usage, guard]
requires:
  - phase: 13-02
    provides: Structured bus request and terminal report
  - phase: 13-03
    provides: Guard leases and runtime cancellation
  - phase: 13-04
    provides: Model selection, timeouts and safe failures
  - phase: 13-07
    provides: Registration authority and shared scheduler
provides:
  - Guarded agent hook evaluator behind the closed classifier
  - Independent cancellation, response validation and progress limits
  - Terminal usage accounting in the originating session
affects: [13-12, 13-13, 13-14, 13-15, HTYP-06]
tech-stack:
  added: []
  patterns: [Foreground event bus, shared model slots, session ownership, structured verdicts]
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-agent.ts
    - extensions/pi-claude-marketplace/bridges/hooks/agent-delegation.ts
    - extensions/pi-claude-marketplace/bridges/hooks/agent-usage.ts
    - test/bridges/hooks/dispatch-agent.test.ts
    - test/bridges/hooks/agent-delegation.test.ts
    - test/bridges/hooks/agent-usage.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - test/bridges/hooks/prompt-request.test.ts
key-decisions:
  - "Require live registration, the original session and the child guard before accepting a structured decision."
  - "The event slot tracks peer completion independently of the local deadline. A silent cancelled child keeps its slot for this event."
  - "Account once in the live owning session even when a completed check loses authority to act."
requirements-completed: []
actuals:
  tokens: 13700
  tasks: 3
  commits: 3
plan_head_before: bebcad45af2d6e632d2fa371a1190796f972d760
plan_head_after: 7fc7905599fba7d4357cf7ef99bf0d29205a4d2d
duration: 30min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 09: Guarded agent evaluation summary

The executor registers a fresh guarded child, asks it for one structured verdict and attributes reported usage to the owning session. The handler table references it. Public admission remains closed until 13-12.

## Task commits

1. `09c4eb82` wired the foreground exchange, shared substitution and model deduplication. A denial blocks a tool without ending the turn. It stops submitted text or expansion and supplies feedback at the other eligible events. Only a successful check spends a skill's once flag.
2. `4c13bc6f` separated registration and delegation. Checks use the guard's exact tools, exclusions and child extension. A deadline, loss of the caller, an unmarked child or a budget overrun stops the wait. The first cutoff wins even during synchronous progress. The child must report one through fifty turns and tool calls with no observed regression.
3. `7fc79055` recorded a single terminal aggregate for the originating live session. Failures in accounting leave the verdict unchanged.

## Verification

Node v26.15.1 ran isolated tests with the local event bus and synthetic model registry. No external provider, paid request, dependency installation or real user state was involved.

- GSD verified each failing TAP assertion before implementation. The first saw a noop instead of a continuing denial. The second accepted call 51. The third reported no parent usage.
- All focused suites used `node --import "$PWD/scripts/isolated-pi-home.mjs" --test`. The executor, prompt request, router and verdict tests passed 92 cases, including a repeat after the tracer commit. The executor, delegation, bus and abort tests passed 213 cases. The executor and accounting tests passed 71 cases.
- `npm run test:coverage:direct -- <owner-test>` passed the full direct line, branch and function gate for all five source pairs. `npm run typecheck`, `npm run fallow`, scoped Fallow audits and `git diff --check` passed.
- Scoped pre-commit fixers and the full commit hooks passed. The coordinator owns the combined-tree `npm run check`, state and roadmap.

## Saved-session checks for 13-15

Expect one parent `claude_hook` entry per reported child attempt, including an actual failed, malformed or over-budget attempt. Its note is `agent hook <plugin>/<event>`, with a fixed plugin fallback for an unsafe identifier. A clear provider/model pair overrides the selection for accounting. Sum input, output, cache reads and cache writes into total tokens. Pi receives the reported aggregate in total cost with zeroes for unavailable category costs. This aggregate cannot establish a provider invoice.

The child can outlive cancellation. The bus removes its listeners immediately on abandonment. With no terminal report there is no estimate, late entry or replacement-session charge. Track the original peer promise so overdue calls continue to count against the shared capacity for this event. Progress is never a usage report.

## Deviations from Plan

None. Each task committed its tests with the implementation to keep the repository hooks green.

## Pending decisions

D-RG13-01 through D-RG13-04 and R1 through R5 remain subject to maintainer review. HTYP-06 remains open for admission and real-peer controls. The native tool budget cannot enforce a hard assistant turn limit or stop all provider spending.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All nine implementation and test files exist. Git confirms that all three task commits are ancestors of the recorded head. The scoped diff contains no stubs or skipped tests.
