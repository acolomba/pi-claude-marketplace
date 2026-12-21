---
phase: 11-http-hooks
plan: "14"
subsystem: hooks
tags: [http, cucumber, decisions, timeout]
requires:
  - phase: 11-11
    provides: Installed HTTP hook dispatch and the request ledger
provides:
  - Exact HTTP exchanges, Bash effects, notices and model turns for 54 cases
  - Loopback support for content types, reply sequences and client disconnects
affects: [11-16]
tech-stack:
  added: []
  patterns: [Scripted model, loopback HTTP, complete request tables]
key-files:
  created:
    - features/hook/http-answers.feature
    - features/step_definitions/hook/http-answers.steps.ts
  modified:
    - features/lib/http-hook-server.ts
    - features/step_definitions/hook/http.steps.ts
key-decisions:
  - "Keep the Pi capability gap visible. A PreToolUse stop blocks the call and ends the turn."
  - "Use the existing per-scenario listener to observe client disconnects and script the two Stop replies."
requirements-completed: [HTYP-03]
coverage:
  - id: D1
    description: HTTP decisions affect the tool, model and user according to the event and failure policy.
    requirement: HTYP-03
    verification:
      - kind: e2e
        ref: features/hook/http-answers.feature
        status: pass
    human_judgment: true
actuals:
  tokens: 20058
  tasks: 3
  commits: 3
plan_head_before: e7d14f27a65d9b99f20e62dcb0cd0a9b65e463c9
plan_head_after: a7dfd07020100d4f4c6d9ced3503abe675c494dd
duration: 24min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 14: HTTP hook answers Summary

Installed HTTP hooks changed Bash input, denied commands, saved a 12 MiB context and sent feedback to the model. The tests compare every request, notice and model message for each case.

## Task Commits

1. `6179813c` covered empty successes, a JSON denial served as plain text, input replacement, an early stop, system messages, 201 context and the saved preview.
2. `b049c435` covered status errors, all five redirect codes, invalid bodies, dropped and refused connections, deadlines and repeated notices. The redirect target shared the listener. Its complete request log contained only the original POST. Both timeout cases awaited the client disconnect.
3. `a7dfd070` covered prompt blocking with and without the original prompt, prompt context, PostToolUse feedback, Stop continuation, a failed Stop and a condition that skips Stop.

## Verification

Node v26.15.1 used isolated homes, cached dependencies and loopback listeners. The sandbox denied local listeners, so the checks ran with permission to bind loopback. Each task passed type checking, `npm run check:features`, the scoped fixers, Fallow audit against `e7d14f27` and the `npm run check:commit` hook. No production pair changed.

- The adapter passed 10 scenarios and 182 steps twice for the first task, then 47 scenarios and 850 steps for the second. The seven new event cases passed separately.
- The final adapter and builtin runs each passed 54 scenarios and 971 steps in `features/hook/http-answers.feature`. The normal builtin filter selected zero HTTP scenarios. The second run used a temporary ignored copy of `cucumber.json` with only `builtin.tags` removed.
- The context check compared all 12,582,912 bytes in the project scope and the entire model conversation, including the wrapper, file name and first 2,000 characters.

## Negative controls

GSD accepted the JUnit evidence for all 27 scenario titles with `RED_EVIDENCE_OK`. Each control failed on a behavioral assertion. All mutations were local to the test fixtures and were removed before the passing checks.

- Changing the success status blocked Bash. Removing the denial or rewrite ran the original command. Changing the stop reason changed the notice. Empty JSON removed the system message or 201 context. Short context produced no saved preview.
- Changing 404 to 200 removed the notice. A different redirect status and two changed 500 replies produced different notices. Valid JSON removed the malformed-body error. Swapping dropped, refused and unanswered connections changed the error. Removing each blocking policy let Bash run.
- Empty replies let a refused prompt reach the model, dropped prompt context or post-tool feedback, and ended Stop after one model call. Removing suppression exposed the original prompt. A successful Stop removed the failure notice. Removing the tool condition produced an unexpected Stop notice.

## Deviations from Plan

The first test used the probe's expectation that Bash runs before a PreToolUse `continue: false` ends the turn. Bash never created the marker. Pi 1.9.1 exposes `terminate` for a blocked tool call only. In `pi-coding-agent/dist/core/agent-session.js`, `_afterToolCall` returns no termination flag. In `_installAgentBoundaryHooks`, a false `turn_end` continuation yields no decision. The loop in `pi-agent-core/dist/agent-loop.js` continues after a successful batch. The scenario therefore names the Pi capability gap and checks the absent marker, stop notice and single model request. No product code changed.

The coordinator approved two fixture changes outside the original file list. The shared server needed plain text, disconnect observation, safe repeat closure and queued responses. The existing HTTP request comparison now projects a final numeric `duration_ms` to a token for PostToolUse. The tests and fixtures landed together in each passing commit.

## Pending review

D-RG11-01 and D-RG11-04 await maintainer review. The coordinator owns the compatibility record for the PreToolUse stop difference, shared planning updates and the combined-tree check.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All four test files and the summary exist. All three task commits are ancestors of HEAD. `git diff --check e7d14f27..HEAD` passed.
