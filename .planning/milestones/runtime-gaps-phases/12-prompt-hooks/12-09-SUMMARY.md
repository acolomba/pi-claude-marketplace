---
phase: 12-prompt-hooks
plan: "09"
subsystem: testing
tags: [hooks, prompt, cucumber, faux, concurrency]
requires:
  - phase: 12-08
    provides: Installation and dispatch of prompt hooks
provides:
  - Bash verdict, filtering and complete evaluator transcript scenarios
  - Model choice and persisted charge checks in isolated Pi sessions
  - Independent held replies and a per-event concurrency test
affects: [12-10, 12-11, 12-12]
tech-stack:
  added: []
  patterns: [per-model release signals, ordered sandbox event logs]
key-files:
  created: []
  modified:
    - features/hook/prompt-hooks.feature
    - features/step_definitions/hook/prompt-hooks.steps.ts
    - features/lib/scripted-model/extension.ts
    - features/lib/scripted-model/script.ts
key-decisions:
  - "Compare complete requests in model order only for concurrent checks. Keep the event history in arrival order."
  - "Use the unique prompt to find the saved session and compare ordinary messages to Pi's completed turn."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: Bash denial, success, filters and every prompt interpolation
    requirement: HTYP-05
    verification:
      - kind: integration
        ref: features/hook/prompt-hooks.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Keyed, explicit and fallback models with exact session charges
    requirement: HTYP-05
    verification:
      - kind: integration
        ref: features/hook/prompt-hooks.feature
        status: pass
    human_judgment: false
  - id: D3
    description: One Bash event admits twelve of sixteen prompt checks and replaces each returning check
    requirement: HTYP-05
    verification:
      - kind: integration
        ref: features/hook/prompt-hooks.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 15765
  tasks: 3
  commits: 3
plan_head_before: b8b68758217cc7838daade930e765d40c30780ca
plan_head_after: 4ce1f0f2dd275b1498c3ff51d06920b245d6c46e
duration: 36min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 09: Installed prompt hook behavior Summary

One installed Bash invocation kept twelve distinct evaluations open, admitted one replacement after a release and completed all sixteen checks before writing one marker.

## Task Commits

1. `011c31ff` covered Bash decisions, conditional dispatch and complete requests.
2. `c94ff2b2` covered keyed Haiku, explicit models, family aliases, fallback and persisted charges.
3. `4ce1f0f2` added held scripted replies and the installed concurrency scenario.

## Verification

Node v26.15.1 used isolated Pi homes, cached peers, local fixtures and faux models. Each task passed `npm run typecheck`, `npm run check:features`, a Fallow audit against `b8b68758`, scoped pre-commit checks and the full commit hook including `npm run check:commit`. No production source pair changed.

- At `011c31ff`, `npm run test:cucumber:profile -- --profile adapter features/hook/prompt-hooks.feature` passed all 12 scenarios and 198 steps before and after the commit.
- At `c94ff2b2`, the same command with `features/skill/run-model.feature` added passed all 39 scenarios and 604 steps. Both valid and malformed replies recorded one 1,234-input-token charge with zero output, cache and cost. The unmatched hook produced no call or charge. Saved messages matched every ordinary message Pi completed. The rule and reply canaries stayed out of the session.
- At `4ce1f0f2`, the prompt-hook command alone passed all 21 scenarios and 356 steps. The provider acknowledged a checkpoint on its next event-loop turn while every reply was held. The log contained 12 starts and 0 returns, then 13 starts and 1 return after one release. Peak occupancy stayed at 12 and all 16 models finished once. Every model received its own rule, no tools, and the same translated event. The saved history ended with no outstanding checks. A finally block and world cleanup release pending and future replies.

Every passing run exited 0 with no skipped cases. These scenarios have no MCP tags. The coordinator owns the combined-tree gate.

## Reversible Controls

Each focused run exited 1. GSD returned `RED_EVIDENCE_OK` for all 18 new cases, including individual outline examples. All controls were restored.

| Case | Failing assertion |
| --- | --- |
| A denied call with continueOnBlock gives the next request the tool error | Ending the turn removed the second request with its bracketed rule and error. |
| A missing reason gives a readable denial | The tool result said `Missing.` in place of the project sentence. |
| An impossible PreToolUse verdict still denies the call | A Stop-specific message replaced `Cannot comply.` in the failed Bash result. |
| An allowed prompt hook passes the original Bash input | Blocking the allowed answer removed the successful second request. |
| A nonmatching prompt condition sends nothing and A nonmatching tool sends nothing to the prompt hook | Unconditional dispatch added one request to each empty evaluator log. |
| The evaluator receives the event at every argument marker or after the rule | Returning the raw rule lost both substitutions, the appended event, or the literal dollar sequences in the event. |
| A prompt hook prefers keyed Haiku without switching the session | The request went to Opus. |
| A declared model chooses the evaluator and A declared family chooses the evaluator | The request went to Haiku in both Opus cases. |
| An unavailable hook model uses the recorded default and A provider without Haiku uses the session model | Skipping fallback removed the evaluator request from the shared model history. |
| The session records each evaluator charge once | Removing the append lost both billed rows in their respective runs. Bypassing the matcher added a call to the unmatched row. |
| A thirteenth prompt check waits until one of twelve finishes | Changing only `MAX_CONCURRENT_PROMPTS` in `dispatch.ts` from 12 to 13 added a thirteenth start before the checkpoint. No reply had returned. No script overflow or timeout occurred. |

## Deviations from Plan

The existing session reader already located the unique prompt. Its single consumer here parses the charge rows locally. The session helper needed no change. The existing request and tool-result steps also covered all first-task assertions.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

The fallback assertions reflect project decisions. D-RG12-01 through D-RG12-05 as amended by R1 through R9 await maintainer review. The provider holds replies only when the scenario opts in. All coordination files live in the isolated harness.

## Self-Check: PASSED

All four modified files and this summary exist. All three task commits are ancestors of HEAD. The production tree matches the worktree base.
