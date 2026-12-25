---
phase: 12-prompt-hooks
plan: "10"
subsystem: hooks
tags: [prompt, cucumber, input, tool-result]
requires:
  - phase: 12-08
    provides: Prompt hook admission and the separate scripted evaluator
provides:
  - Exact input rejection and expansion checks
  - Success and failure feedback checks across both post-tool events
affects: [12-13]
tech-stack:
  added: []
  patterns: [Local scripted models, complete evaluator and main request comparisons]
key-files:
  created:
    - features/hook/prompt-outcomes.feature
    - features/step_definitions/hook/prompt-outcomes.steps.ts
  modified:
    - features/step_definitions/hook/prompt-hooks.steps.ts
key-decisions:
  - "D-RG12-04 R5 applies to every continueOnBlock setting. Pi cannot end a turn from tool_result."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: Rejected inputs show one notice and never reach the session model.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/hook/prompt-outcomes.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Post-tool feedback follows the original output or diagnostic and preserves the Bash error flag.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/hook/prompt-outcomes.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 5156
  tasks: 2
  commits: 2
plan_head_before: b8b68758217cc7838daade930e765d40c30780ca
plan_head_after: 2c8e8144a29f3fe8c1587898d22c3b915920ecfb
duration: 20min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 10: Prompt outcomes Summary

Eight examples compare both model histories, the hook notices and the outcome of each turn. The Bash examples install both post-tool hooks and require exactly one evaluator call. They check the file, output or diagnostic, error flag and final assistant reply.

## Task Commits

1. `d5a31bdb` checked rejected text, a typed plugin command with two arguments and an allowed prompt. Existing steps cover the complete input events and responses.
2. `2c8e8144` checked success with all three settings of `continueOnBlock`, an exit-7 failure and an allowed result. The outcome step checks Pi's recorded error flag and final reply after the main request comparison.

## Verification

Node v26.15.1 used isolated homes, cached dependencies, local fixtures and two scripted models. No live evaluator ran. Each command below passed with status 0. The standard builtin filter excludes this untagged feature.

- At `d5a31bdb`, `npm run typecheck && npm run check:features && npm run test:cucumber:profile -- --profile adapter features/hook/prompt-outcomes.feature features/hook/prompt-expansion.feature` passed 14 scenarios and 222 steps before and after commit.
- At `2c8e8144`, `npm run typecheck && npm run check:features && npm run test:cucumber:profile -- --profile adapter features/hook/prompt-outcomes.feature features/hook/tool-failure.feature` passed 21 scenarios and 330 steps.
- At `2c8e8144`, `npm run test:cucumber:profile -- --profile adapter features/hook/handler-types.feature features/hook/prompt-hooks.feature features/hook/http-answers.feature:673 features/hook/tool-use.feature:1589:1699` passed 21 scenarios and 324 steps.
- Both tasks passed the scoped pre-commit checks, `fallow audit --base b8b68758` and the required `npm run check:commit` hook. No production pair changed.

## Negative controls

`npm run test:cucumber:profile -- --profile adapter features/hook/prompt-outcomes.feature` with JUnit output exited 1 for each set of reversed verdicts. GSD returned `RED_EVIDENCE_OK` for every example. Restoring the verdicts restored all assertions.

- **A prompt hook stops submitted text before the main request** lost the sole notice `Operation stopped by hook: Wait for approval.` when forced to allow.
- **A prompt hook stops a typed command at expansion** lost the notice `Operation stopped by hook: Production is frozen.` when allowed.
- **An allowed prompt reaches the main model once** recorded no main request after rejection.
- **A post-tool denial returns the reason and continues in Pi** lost the bracketed rule and `Review the report.` when allowed. The main model read only `complete` in all three cases, with the flag omitted, false and true.
- **A failed tool keeps its error before the prompt hook feedback** kept `missing` and exit code 7 when allowed. The model lost the bracketed rule and `Check the source.`
- **An allowed tool result reaches the model unchanged** gained unexpected feedback after rejection.

## Deviations from Plan

The coordinator approved a one-line change to the shared evaluator step. It replaces a final numeric `duration_ms` value with `{milliseconds}` so the comparison can check the rest of the complete request. The step API stayed unchanged. The new outcome step was only needed for task 2.

The repository requires passing hooks, so the commits include passing tests and the local negative controls remain separate. The sandbox restricts listeners and Git metadata. The approved local checks ran outside that restriction.

## Pending maintainer review

D-RG12-01 through D-RG12-05 and R1 through R9 await maintainer review. Pi cannot terminate a turn from `tool_result`. R5 preserves feedback and continues after a denial even when `continueOnBlock` is absent or false. The coordinator owns the combined-tree gate and shared planning records.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All three test files and this summary exist. Both task commits and policy commit `ee102ebc` are ancestors of HEAD. `git diff --check b8b68758..HEAD` passed.
