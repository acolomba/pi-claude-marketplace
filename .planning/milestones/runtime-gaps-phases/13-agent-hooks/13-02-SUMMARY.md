---
phase: 13-agent-hooks
plan: "02"
subsystem: hooks
tags: [pi-subagents, delegation, cancellation, usage]
requires:
  - phase: 13-01
    provides: Foreground wire evidence and limits of the installed optional peer
provides:
  - Structured foreground request and terminal projection in the existing bus client
  - Tuple-scoped cancellation, listener cleanup and bounded hook diagnostics
affects: [13-09, 13-15, HTYP-06]
tech-stack:
  added: []
  patterns: [TypeBox validation, synchronous bus subscriptions, idempotent cleanup]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/platform/subagent-bus.ts
    - test/platform/subagent-bus.test.ts
key-decisions:
  - "Structured checks expose numeric progress and an activity flag. Raw output, tool names and peer errors stay out of hook diagnostics."
  - "Closing or cancelling a pending structured exchange removes listeners before issuing a single cancel. The caller ends its own wait."
requirements-completed: []
actuals:
  tokens: 7657
  tasks: 2
  commits: 2
plan_head_before: 5d978462dcd276bca3242540de0d29292f637fe0
plan_head_after: a1d2a0b07b7d3d1728f4c8b85ed098b5c961b2c2
duration: 24min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 02: Structured delegation summary

The existing bus client sends a fresh foreground check with a selected model, timeout, hard budget of 50 tool calls and a structured result schema. It keeps valid usage even when the peer reports failure or the result is malformed. Text forks keep their existing wire format.

## Task commits

1. `bdb214f5` added the structured request and projected the inner value, effective model and terminal usage.
2. `a1d2a0b0` isolated cancellation, subscriptions, progress and registration errors across overlapping exchanges.

## Integration with 13-09

Pass `"structured"` as the fourth argument to `registerRuntimeAgent`. Put nested delegation policy on the definition. Use `delegate(events, { ...ids, agent, task, cwd, kind: "structured", model, timeoutMs, schema }, onUpdate)`. The caller supplies the resolved provider/model, an integer deadline in milliseconds and a plain object schema.

Check `kind` for an answer. On an answered delegation, the response has `status`, `runId` and optional `value`, `model` and `usage`. The value is unknown. The caller validates it and checks the terminal counts, guard and session before acting. A missing or invalid aggregate gives no usage. Zero counts stay zero. A valid report carries `input`, `output`, `cacheRead`, `cacheWrite`, `cost`, `turns`, `toolCalls` and `durationMs`.

An update with positive `toolCount`, positive `tokens` or `hasOutput` signals work. A bad output getter cannot hide an overrun. Both `cancel()` and `close()` abandon a pending structured check synchronously. They leave an unanswered response promise pending. The caller must race its wait against interruption and track the real response separately.

## Verification

Node v26.15.1 ran the checks in an isolated worktree. The tests used the local fake bus. The cached pi-subagents 0.89.2 adapter supplied wire evidence. No provider calls or package changes were needed.

- GSD verified the two failing TAP assertions before implementation. The first showed the missing structured fields. The second showed two cancellation events for one tuple.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/platform/subagent-bus.test.ts test/orchestrators/fork/run-fork.test.ts` passed 234 tests twice for the tracer and 249 for the completed client.
- `npm run test:coverage:direct -- test/platform/subagent-bus.test.ts` passed the full direct line, function and branch gate.
- `npm run typecheck`, `npm run fallow`, Fallow audit against the base and `git diff --check` passed.
- The commit hooks passed for both tasks after fixing formatting, statement spacing and a test binding. The coordinator runs `npm run check` on the combined wave.

## Deviations from Plan

None. The failing tests and fixes share each task commit so that every commit passes the repository hooks.

## Pending decisions

D-RG13-01 through D-RG13-04 and R1 through R5 remain subject to maintainer review. This client adds no public handler admission. HTYP-06 remains open for the execution, accounting and release plans.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both source and test files exist. Git confirms both task commits are ancestors of the recorded head. The final verification passed all 249 tests with no skips.
