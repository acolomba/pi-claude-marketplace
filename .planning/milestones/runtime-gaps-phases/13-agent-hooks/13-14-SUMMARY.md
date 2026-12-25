---
phase: 13-agent-hooks
plan: "14"
subsystem: hooks
tags: [agent-hooks, isolation, recursion, offline, peer-conformance]
requires:
  - phase: 13-12
    provides: Installed agent checks on the seven eligible events
provides:
  - Scenarios for the child's tool limits, recursion exclusions and offline operations
  - Installed peer conformance for a missing or suppressed guard entry
affects: [13-17, HTYP-06, HTYP-08]
tech-stack:
  added: []
  patterns: [Require an armed witness before asserting no calls]
key-files:
  created:
    - features/hook/agent-isolation.feature
    - features/hook/agent-offline.feature
    - features/step_definitions/hook/agent-isolation.steps.ts
    - test/integration/agent-hook-guard-conformance.test.ts
  modified:
    - features/lib/scripted-model/script.ts
key-decisions:
  - "D-RG13-01 and D-RG13-04 limit a check to four inspection tools and to the main session."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: The child has four inspection tools and the result tool, and a missing guard gives no verdict.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-isolation.feature
        status: pass
      - kind: integration
        ref: test/integration/agent-hook-guard-conformance.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Protected operations, reload, resume and untrusted projects start no check.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-offline.feature
        status: pass
    human_judgment: false
plan_head_before: 79f50090
plan_head_after: 11e2e02d
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 14: Agent check isolation and offline policy

A hook child can only inspect files and return a result. It can read a file outside the working directory when the run allows it. It cannot start a second check, and protected operations start none.

## Task commits

1. Task 1, `d149c54d`: the child's tool set, a readable sibling file, inherited limits and the missing guard entry.
2. Task 2, `75e37cd4`: recursion, background children, observed children and a foreign `subagent` tool.
3. Task 3, `11e2e02d`: protected commands, load, reload, resume and project trust.

## Verification

Node v26.15.1 used isolated homes, synthetic files, the cached pi-subagents 0.89.2 and scripted models. No external requests, installs or paid model calls ran.

These commands ran at `11e2e02d`:

- `npm run test:cucumber:profile -- --profile adapter features/hook/agent-isolation.feature features/hook/agent-offline.feature` passed 17 scenarios and 322 steps.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed 914 tests in the guard conformance, hook-guard, fork-child, observed-subagent, dispatch, event-router and dispatch-agent modules.
- The commit hook ran `npm run check:commit`, which includes the type check, ESLint, fallow, Prettier and the feature check, and passed.

The coordinator owns the combined gate and the shared planning records.

## TDD evidence

The reports are in the ignored directory `.gsd/tdd-evidence/13-14/`.

| Cases | Failure with the control |
| --- | --- |
| Five scenarios for inherited limits | The old fixture discarded each tool result, so the child result table failed. |
| Three guard conformance tests | Registration proceeded, or `read` appeared in a restricted native plan. |
| Four recursion scenarios and all eight offline scenarios | One extra injected request failed the comparison of the whole bus record. |

The control for the last group shows that the assertions detect an unauthorized request. It does not remove a production exclusion. The owner tests cover those branches.

## Deviations from Plan

`features/lib/scripted-model/script.ts` gained an opt-in observer for the child's tool results. The plan did not list this file.

The first commit attempt of task 3 failed the type check on a possibly undefined child message. A separate assertion fixed it.

A pause split task 3 across two sessions. The evidence runs came from the first session. The checks above ran again in the second.

## Pending maintainer review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. They include access to files outside the working directory.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All five task files exist and the three task commits are ancestors of HEAD.
