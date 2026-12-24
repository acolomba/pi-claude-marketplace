---
phase: 12-prompt-hooks
plan: "04"
subsystem: testing
tags: [hooks, prompt, cucumber, faux]
requires:
  - phase: 12-01
    provides: Recorded model permissions and event eligibility
provides:
  - Independent replies and call logs for explicitly armed faux models
  - SessionStart installation and reload mismatch scenario
  - Unsupported handler regressions independent of prompt admission
affects: [12-08, 12-09, 12-10, 12-11, 12-12]
tech-stack:
  added: []
  patterns: [synchronous per-model step reservation, scenario-owned script files]
key-files:
  created:
    - features/hook/prompt-hooks.feature
    - features/step_definitions/hook/prompt-hooks.steps.ts
  modified:
    - features/lib/hook-files.ts
    - features/lib/scripted-model/script.ts
    - features/lib/scripted-model/extension.ts
    - test/domain/components/hooks/partition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/skill-hooks-resolution.test.ts
key-decisions:
  - "Use fixed harness file names and exact faux model keys. Count each key's calls separately before yielding."
  - "Keep two distinct rejected handler types in ordered-drop tests so swapping them fails."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: A model switch consumes an independent script and SessionStart calls no evaluator.
    requirement: HTYP-05
    verification:
      - kind: integration
        ref: features/hook/prompt-hooks.feature
        status: pass
    human_judgment: false
  - id: D2
    description: The partition and resolvers keep supported siblings, drops and mismatches separate.
    requirement: HTYP-05
    verification:
      - kind: unit
        ref: test/domain/components/hooks/partition.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 7273
  tasks: 2
  commits: 2
plan_head_before: 580acc35cb8f3c8cdc35e34a8ecb01e91d630c02
plan_head_after: a2b43070046da50895c62141b11f58d49d911312
duration: 31min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 04: Scripted prompt hook calls Summary

Pi installed a SessionStart prompt hook with the mismatch reason and made no model call on reload. A model-switch control verified the evaluator's own transcript and replies.

## Task Commits

1. `5d1d5316` added scripted evaluator selection, prompt declaration fields, transcript checks and two scenarios.
2. `a2b43070` preserved unsupported siblings and ordered drops in the partition, plugin and skill tests.

## Accomplishments

An explicit `faux/provider-model` key selects an array in `hook-model-script.json`. Each invocation queues its own player before the faux core shifts it. The player counts only that model's calls and appends the complete request to `hook-model-calls.jsonl` before awaiting a reply. The shared main script still serves unarmed models. The fixed files live under the scenario home. An abort releases delayed replies, and a delay cannot exceed 15 seconds.

The assertion compares every evaluator call, index, overflow flag, thinking level, tool list, system text and conversation row. The control compares Pi's normal tools and prompt against the first session call with the model description changed. A real hook can supply literal system and rule text, including event JSON. The fixture preserves literal `$ARGUMENTS` and converts `continue on block` to a boolean.

## Verification

Node v26.15.1, isolated homes and cached peers, local faux models only. The following controls exited 1 on the intended assertions. GSD accepted all three reports as `RED_EVIDENCE_OK`.

- In “A SessionStart prompt hook reports a mismatch without calling its model”, a temporary switch and prompt returned the scripted refusal and failed the empty evaluator log comparison.
- In “Each scripted model consumes its own replies”, the switched call matched its transcript, then returned `Hook answer.` where the control expected the main script's `Second answer.`.
- In “keeps HTTP and command handlers in order across an unsupported sibling”, the former expected drop of `prompt` failed against `mcp_tool` with both supported siblings intact.

After restoring the controls, these checks exited 0.

- `npm run typecheck`, `npm run check:features`, and `npm run test:cucumber:profile -- --profile adapter features/hook/prompt-hooks.feature features/hook/handler-types.feature` passed before and after the first commit. All 13 scenarios and 145 steps passed. These scenarios have no MCP tags.
- A local provider probe opened 16 distinct armed models with identical input, another call on one key and a main call together. It verified independent replies, error, length, per-key indexes and a logged extra call after exhaustion. It also checked invalid delay and hook column values and the serialized prompt declaration.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/domain/components/hooks/partition.test.ts test/domain/hooks-resolution.test.ts test/domain/skill-hooks-resolution.test.ts` passed. A repeat with `--test-isolation=none` showed 134 passes and no skips. `npm run test:coverage:direct -- <test>` for each path gave 100% lines, functions and branches. Type checking passed.
- Both scoped pre-commit runs, both commit hooks including `npm run check:commit`, and Fallow audits against `580acc35` passed.

## Deviations from Plan

Two ordered-drop cases already used `mcp_tool` first. Two identical drop records could hide a reversal. These cases use a valid unsupported `agent` first and `mcp_tool` second. Production classification and mismatch fixtures are unchanged. All negative controls were temporary and both task commits contain passing tests.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

Admission and the installed concurrency scenario follow in later plans. The synchronous reservation covers streams in a single Pi. Separate Pi processes sharing a script must still take turns. The orchestrator runs the combined-tree gate. D-RG12-01 through D-RG12-05 with R1 through R9 await maintainer review.

## Self-Check: PASSED

All eight task files and this summary exist. Both task commits are ancestors of HEAD.
