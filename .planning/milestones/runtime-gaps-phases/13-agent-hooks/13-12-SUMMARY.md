---
phase: 13-agent-hooks
plan: "12"
subsystem: hooks
tags: [admission, pi-subagents, deduplication, installation]
requires:
  - phase: 13-05
    provides: Scripted child and request observations
  - phase: 13-09
    provides: Guarded execution and declared model hook keys
  - phase: 13-10
    provides: Companion requirement during install and enable
  - phase: 13-11
    provides: Installed list and info companion requirements
provides:
  - Installed agent checks on the seven eligible events
  - Resolver and installed scope tests for equivalent and distinct declarations
affects: [13-13, 13-14, 13-15, 13-16, HTYP-06]
tech-stack:
  added: []
  patterns: [Closed handler table, scripted peer with real tool dispatch]
key-files:
  created: []
  modified:
    - test/domain/components/hooks/partition.test.ts
    - features/step_definitions/hook/agent-hooks.steps.ts
    - features/hook/agent-hooks.feature
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - test/domain/components/hooks/handler-types.test.ts
    - test/bridges/hooks/handler-router.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/skill-hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
key-decisions:
  - "D-RG13-01 through D-RG13-04 allow foreground checks on matched events. The existing event table governs admission."
  - "Dedupe by resolved source, handler type, declared prompt, model and condition across scopes."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: The event table admits seven events and rejects eight mismatches.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/domain/components/hooks/handler-types.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/handler-router.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Both origins retain eligible checks and the installed child can block Bash once.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/domain/plugin-resolver.test.ts
        status: pass
      - kind: integration
        ref: features/hook/agent-hooks.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 7573
  tasks: 3
  commits: 2
plan_head_before: 234c3903d46c559cca8d044c7fdf308484107895
plan_head_after: 8c37794501bcf0bb7b352f1b81f7cf439ab8f7eb
duration: 17min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 12: Installed agent checks

An installed agent hook can block Bash with one structured child. The parent receives the reason and continues the turn.

## Task commits

1. Tasks 1 and 2 shipped together in `17a76495` as the plan requires. The positive scenario uses an armed local child. Two unrelated drop-order tests use an unknown type alongside `mcp_tool`. Adding `agent` to the runnable set and making the router record exact activates the guarded executor from 13-09. The event table, other keys and public event shape stayed unchanged.
2. Task 3 in `8c377945` covers plugin-only, skill-only and combined declarations. Duplicate skill discovery contributes one dropped sibling. A mismatch alone requires no partial consent. The installed tests distinguish identical sources in both scopes, shared text across kinds and skipped checks.

## Verification

Node v26.15.1 used isolated homes, local directory marketplaces, the cached pi-subagents 0.89.2 and scripted models. No external requests, package downloads or paid model calls ran.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed all 62 partition cases before admission. The adapter SessionStart mismatch passed 21 steps with no child.
- The same runner passed all 114 handler type, router and partition tests. `npm run test:coverage:direct -- <owner test>` passed at 100% lines, functions and branches for handler-types and handler-router. The two adapter features passed 17 scenarios and 271 steps.
- The final resolver, partition and pi-subagents-need selection passed 439 tests. `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature features/hook/agent-hooks.feature` passed 20 scenarios and all 325 steps. The companion registered only read, grep, find and ls. One structured request reached the selected child and completed. The second parent request contained `bash failed: PreToolUse:Bash hook error: [agent hook]: No files.`. The file was absent.
- `npm run typecheck`, `npm run check:features`, `npm run fallow`, scoped pre-commit checks, Fallow audits against `234c3903` and both `npm run check:commit` hooks passed. The coordinator owns the combined gate and shared planning state.

## TDD evidence

GSD accepted the failing JUnit and TAP reports in the ignored local evidence directory. Before admission, the router returned a bare noop and the runnable list omitted agent. Removing membership again failed exactly four origin and partition cases. The combined plugin became partially available.

| Scenario | Failing assertion before admission or with a temporary control |
| --- | --- |
| An installed agent check blocks Bash and the next request gets its reason | Installation returned error severity, no reload and “A plugin operation has failed.” The scenario expected info, reload and no failure summary. |
| An identical check installed in both scopes runs once for Bash | Including scope in the key gave two child calls where one was expected. |
| A prompt and an agent sharing a rule both check the tool | Removing handler type from the key failed `assert.ok(child)`. |
| An unmatched check sends no delegation | Matching echo in the condition returned the agent denial where the parent expected `bash returned: ok\n`. |

All temporary controls were removed before the passing runs.

## Deviations from Plan

The first installed run exposed two fixture assumptions. The child records the task with a `task ` prefix. The text-only reply assertion rejects tool calls, so the scenario compares both complete parent requests and checks the file independently. The task commits include passing tests as required by the repository.

## Pending maintainer review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. The NFR-5 amendment in `2a56d04b` preceded admission.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All ten task files and this summary exist. Both task commits are ancestors of HEAD and `git diff --check` passed.
