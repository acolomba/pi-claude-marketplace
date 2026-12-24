---
phase: 12-prompt-hooks
plan: "11"
subsystem: hooks
tags: [prompt, stop, subagent, cucumber]
requires:
  - phase: 12-08
    provides: Installed prompt handlers and scripted model assertions
provides:
  - Stop evidence, continuation and termination scenarios
  - Separate scripted replies and complete provider observations for child prompt hooks
  - Acting child, foreground observer and session fallback scenarios
affects: [prompt-hooks, subagent-hooks]
tech-stack:
  added: []
  patterns: [Loopback scripted provider, ordered child requests, isolated model fallback]
key-files:
  created:
    - features/hook/prompt-stops.feature
    - features/step_definitions/hook/prompt-stops.steps.ts
  modified:
    - features/lib/real-subagent-child.ts
    - features/step_definitions/plugin/subagent-hooks.steps.ts
    - features/plugin/subagent-child.feature
key-decisions:
  - "The loopback provider recognizes only the fixture marker in the final condition. Quoted task markers cannot advance the child's script."
  - "Parent and child requests retain their own order because a detached completion notice can wake the parent independently."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: Stop passes the visible transcript and condition to a tool-free evaluator and enforces the continuation cap.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/hook/prompt-stops.feature
        status: pass
    human_judgment: false
  - id: D2
    description: A child can act on a denial and use its own provider fallback. A parent observing a foreground stop makes no evaluator request.
    requirement: HTYP-05
    verification:
      - kind: e2e
        ref: features/plugin/subagent-child.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 7141
  tasks: 2
  commits: 2
plan_head_before: b8b68758217cc7838daade930e765d40c30780ca
plan_head_after: 24823ccecb784532e9da48326528b3e050e8a8fc
duration: 38min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 11: Stop feedback and child isolation Summary

The main session and an acting background child each received their own prompt feedback. The foreground command hook recorded SubagentStop, and the observer made zero prompt requests.

## Task Commits

1. `ebcad629` checks every Stop request and response. Each condition follows the exact visible transcript, including prior feedback. Acceptance and impossibility end the turn. Nine denials produce eight continuations and one override notice.
2. `24823cce` adds a separate reply script to the existing loopback provider. The background child calls Bash, receives a denial from keyed Haiku, continues once and gets a second verdict with the active flag set. Each event matches the recording command and names the launched child. Its transcript excludes the parent task and child system text. The isolated background child without Haiku uses its own model for PreToolUse. The attributed denial prevents the file write.

## Verification

Node v26.15.1 used temporary homes, local marketplace fixtures, dummy credentials, the cached pi-subagents peer and scripted models. No external provider or paid model ran. All checks below exited zero on their task changes.

- `npm run typecheck` and `npm run check:features` passed for both tasks. Scoped pre-commit fixers and both required `npm run check:commit` hooks passed. These changes have no paired production source.
- `npm run test:cucumber:profile -- --profile adapter features/hook/prompt-stops.feature features/hook/prompt-and-stop.feature` passed 14 scenarios and 204 steps before and after the tracer commit.
- `npm run test:cucumber:profile -- --profile adapter features/plugin/subagent-child.feature` passed 32 scenarios and 365 steps.
- `npm run test:cucumber:profile -- --profile builtin features/plugin/subagent-child.feature` passed 24 scenarios and 270 steps. Both profiles exercised all three new child scenarios.

## TDD evidence

GSD returned `RED_EVIDENCE_OK` for eight JUnit controls. The temporary production edits were removed before the passing runs.

- **A Stop denial continues once with the original rule and reason** lost the initial user message when history was shortened. Suppressing the denial separately left one main request instead of two.
- **An impossible Stop condition ends the turn** made a second main request when the impossible flag was ignored.
- **A met Stop condition settles without feedback** lost the initial user message when history was shortened.
- **A ninth Stop denial reaches the continuation cap** recorded eight main requests instead of nine after lowering the cap.
- **A background child receives its own prompt feedback and runs again** saw `scripted` in both evaluator rows when the keyed Haiku choice was bypassed.
- **An observed foreground child incurs no prompt evaluation** recorded one request against zero scripted replies when the observer and history guards were bypassed.
- **A child tool hook falls back to its own session model** received live session tools on the second call when the model fallback was removed. The evaluator must receive no tools.

## Deviations from Plan

The repository requires passing hooks. The commits contain passing tests and the failing controls ran separately. A detached completion notice sometimes added a parent request after settlement. The assertion allows that single additional launch marker on the parent model and checks every child and evaluator request. The initial child commit hook flagged a duplicate state check. The child test now requires a nonempty session ID. The Fallow scan, audit against `b8b68758`, both child profiles and the commit hook passed on the revised files.

## Pending maintainer review

D-RG12-01 through D-RG12-05 with amendments R1 through R9 await maintainer review. Matched prompt hooks may send event data to a provider and incur charges. The coordinator owns the combined-tree `npm run check` and shared planning records.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All five test files and this summary exist. Both task commits are ancestors of HEAD. The committed child diff matched the tested files. `git diff --check` passed.
