---
phase: 13-agent-hooks
plan: "13"
subsystem: hooks
tags: [agent-hooks, outcomes, failures, privacy, cucumber]
requires:
  - phase: 13-12
    provides: Installed agent checks on the seven eligible events
provides:
  - Scenarios for the tool, submission, expansion and Stop outcomes of an agent check
  - Scenarios for unusable answers, one corrected answer and private diagnostics
affects: [13-17, HTYP-06]
tech-stack:
  added: []
  patterns: [Compare complete parent and child records]
key-files:
  created:
    - features/hook/agent-outcomes.feature
    - features/hook/agent-failures.feature
    - features/step_definitions/hook/agent-outcomes.steps.ts
  modified:
    - features/lib/pi-process.ts
key-decisions:
  - "D-RG13-03 governs each decision. A check with no valid answer allows the action and warns once."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: An agent answer decides tool, submission, expansion and Stop outcomes.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-outcomes.feature
        status: pass
      - kind: unit
        ref: test/bridges/hooks/settle.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: An unusable answer allows the action and discloses no private text.
    requirement: HTYP-06
    verification:
      - kind: integration
        ref: features/hook/agent-failures.feature
        status: pass
    human_judgment: false
plan_head_before: 79f50090
plan_head_after: 9f395d55
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 13: Agent check outcomes and failures

An agent check controls the action only through a valid structured answer. A check that gives no usable answer allows the action, shows one warning and keeps the child's text private.

## Task commits

1. Task 1, `30457358`: allowed, denied, impossible and mixed tool outcomes, with feedback after successful and failed Bash calls.
2. Task 2, `e74d5b7a`: a stopped and an approved submission, a typed command checked before its expansion, and a fresh child for Stop.
3. Task 3, `9f395d55`: five unusable answers, one corrected answer and a provider error after a file read.

## Verification

Node v26.15.1 used isolated homes, local marketplaces, the cached pi-subagents 0.89.2 and scripted models. No external requests, installs or paid model calls ran.

These commands ran at `9f395d55`:

- `npm run test:cucumber:profile -- --profile adapter features/hook/agent-failures.feature features/hook/agent-outcomes.feature` passed 20 scenarios and 379 steps.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed 439 tests in the event-adapters, dispatch-agent, settle and hook-labels owner modules.
- The commit hook ran `npm run check:commit`, which includes the type check, ESLint, fallow, Prettier and the feature check, and passed.

The coordinator owns the combined gate and the shared planning records.

## TDD evidence

Each scenario failed under a temporary control. The reports are in the ignored directory `.gsd/tdd-evidence/13-13/`.

| Scenario | Failure with the control |
| --- | --- |
| An allowed check leaves the Bash action intact | A forced denial returned `bash failed`. |
| A denial with no reason gives the caller a readable error | Forced approval returned `ready`. |
| An impossible condition still denies the action and continues | Forced approval returned `ready`. |
| A stricter sibling still ends the turn, in both orders | A weakened sibling allowed a second parent request. |
| The tool result survives an agent's feedback, four rows | Approval left the result with no feedback. |
| The agent can stop a submitted prompt | Forced approval removed the rejection notice. |
| An approved submission reaches the session once | Forced denial removed the only session call. |
| A typed command is checked before its expansion runs | The allowed expansion wrote `marker`. |
| A completed turn asks a fresh child to check Stop | An injected parent prompt appeared in the child's input. |
| An unusable agent answer leaves the action unchecked, rows 1 to 4 | Permissive parsing denied Bash. |
| An unusable agent answer leaves the action unchecked, row 5 | Temporary logging exposed `private-rule`. |
| A corrected wrapped reply is the only verdict | Accepting the unwrapped approval returned `ready`. |
| A failing child keeps its diagnostics private | Temporary logging exposed `private-rule`. |

## Deviations from Plan

The new steps read `stderrText` through a parameter typed as `ScenarioWorld`, so fallow now resolves that member. The `unused-class-member` marker in `features/lib/pi-process.ts` became stale and failed the commit hook. The commit removes the marker. The plan did not list this file.

A pause split task 3 across two sessions. The evidence runs came from the first session. The checks above ran again in the second.

## Pending maintainer review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All four task files exist and the three task commits are ancestors of HEAD.
