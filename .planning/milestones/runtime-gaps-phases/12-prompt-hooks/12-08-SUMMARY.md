---
phase: 12-prompt-hooks
plan: "08"
subsystem: hooks
tags: [prompt, dispatch, installation, recovery]
requires:
  - phase: 12-04
    provides: Scripted hook evaluator and per-model request assertions
  - phase: 12-07
    provides: Guarded prompt executor and event context
provides:
  - Prompt handler admission for seven events
  - Prompt deduplication within each plugin root
  - Proof of explicit restaging for previously omitted handlers
affects: [12-09, 12-10]
tech-stack:
  added: []
  patterns: [Exhaustive handler registry, isolated scripted model calls]
key-files:
  created:
    - features/step_definitions/hook/prompt-install.steps.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - test/domain/components/hooks/handler-types.test.ts
    - test/bridges/hooks/handler-router.test.ts
    - features/hook/prompt-hooks.feature
    - test/domain/components/hooks/partition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/skill-hooks-resolution.test.ts
    - features/hook/handler-types.feature
    - test/orchestrators/plugin/info.test.ts
key-decisions:
  - "D-RG12-01 permits a matched installed prompt to request a verdict. The router reuses the guarded executor."
  - "D-RG12-05 preserves the staged copy during inspection and reload. Explicit reinstall or update stages the prompt."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: An eligible prompt installs without partial consent and can stop a Bash turn after reload.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/hook/prompt-hooks.feature
        status: pass
      - kind: unit
        ref: test/domain/components/hooks/handler-types.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: List, info and reload leave an earlier partial installation unchanged until explicit restaging.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/hook/handler-types.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/info.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 11456
  tasks: 3
  commits: 3
plan_head_before: 90d63977a400906e6502046701083af175a7fd86
plan_head_after: 05c2b5150b5da52fb04a71267b32e0e6a1d66f77
duration: 21min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 08: Prompt hook admission Summary

A plugin with a PreToolUse prompt installs without `--partial`. After reload the scripted evaluator denied Bash once, returned the reason to the tool and ended the turn. The file stayed absent.

## Task Commits

1. `c6fc8628` admitted seven events through the existing table and kept eight mismatches. Prompt identity uses the resolved plugin root, type, rule text, model or null, and condition or empty string. Command and HTTP keys are unchanged. The unsupported control now uses `mcp_tool`.
2. `40ce1eda` verified plugin and skill install and info, declaration order, mixed command and HTTP groups, mismatches, unsupported handlers and skill skip rules. Neither info read called the evaluator.
3. `05c2b515` verified read-only inspection, reload and recovery. A valid unsupported handler represented the omission in the earlier partial record. Reload reported pending reconciliation. The prompt-only case reported newly supported components. The mixed case kept its command sibling and reported the new version. Both kept the same installation bytes and allowed Bash before restaging. Each explicit operation followed by reload activated exactly one denial.

## Verification

Node v26.15.1 used isolated Pi and Claude directories, local marketplace fixtures, a scripted main model and a fake evaluator. No real provider or external network was used. Policy commit `ee102ebc` precedes the base and every task commit.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed 44 handler type and router cases, 137 partition and resolution cases, and 436 plugin info and catalog cases. The uncached git info cases verified unchanged bytes and no clone request.
- `npm run test:coverage:direct -- <pair>` passed at 100% lines, branches and functions for handler types, router, partition, hooks resolution, skill hooks resolution and plugin info. The catalog contract, parser and wire tests passed. Summing UTF-8 bytes over the parsed output examples independently measured 354 states and 65,923 bytes.
- `npm run typecheck`, `npm run check:features`, `npm run fallow`, scoped pre-commit checks, Fallow audits against `90d63977` and each required `npm run check:commit` hook passed.
- `npm run test:cucumber:profile -- --profile adapter features/hook/prompt-hooks.feature features/hook/handler-types.feature` passed 14 scenarios and 166 steps before and after the first commit. The handler feature alone passed 13 scenarios and 151 steps in task 2. The final combined run passed 18 scenarios and all 279 steps, including the original denial. After the last commit the focused denial at `features/hook/prompt-hooks.feature:69` passed all 21 steps. The standard builtin tag filter excludes these cases.

## TDD evidence

GSD returned `RED_EVIDENCE_OK` for all six JUnit controls. The temporary changes were removed before the passing runs.

- **A PreToolUse prompt hook denies Bash and ends the turn** failed before admission because installation returned an error without a reload. A separate allow verdict let Bash run and broke the one-main-request assertion.
- **Info lists an eligible prompt hook before and after installation** and **A skill with a PreToolUse prompt hook installs without partial consent** each failed the available status and empty reasons checks when prompt was removed from the runnable set. Both reported `partially-available` and `unsupported hooks`.
- **Reinstall activates a prompt omitted by an earlier partial installation** and **Updating a mixed plugin stages its previously omitted prompt** each failed the evaluator request comparison when the published replacement rule started with `Probe` instead of `Check`.

## Deviations from Plan

The new tool-result assertion moved from task 3 to task 1 because the denied turn ends before another main request can show the tool error. All three denial scenarios use it. The repository requires passing hooks, so the commits contain passing work with the failing controls recorded separately. Local listener tests used the authorized isolated runs outside the sandbox.

## Pending maintainer review

D-RG12-01 through D-RG12-05, as amended by R1 through R9, await maintainer review. A matched installed prompt can now send event data to the selected provider and incur usage. The coordinator owns the combined-tree check and shared planning records.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All eleven implementation and test files and this summary exist. The policy and task commits are ancestors of HEAD. `git diff --check` passed.
