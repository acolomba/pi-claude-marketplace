---
phase: 12-prompt-hooks
plan: "07"
subsystem: hooks
tags: [prompt-hooks, typescript, session-history, continuation]
requires:
  - phase: 12-05
    provides: Session guards and bounded dispatch
  - phase: 12-06
    provides: Prompt evaluator, model selection and accounting
provides:
  - Verdict handling for all seven eligible prompt events
  - Private preview delivery on acting Stop boundaries
  - A bounded transcript with complete tool exchanges and a separate condition
affects: [12-08, 12-10, 12-11, HTYP-05]
tech-stack:
  added: []
  patterns: [Scoped invocation fields, labelled transcript, existing Stop continuation cap]
key-files:
  created:
    - extensions/pi-claude-marketplace/bridges/hooks/prompt-request.ts
    - test/bridges/hooks/prompt-request.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-prompt.ts
    - extensions/pi-claude-marketplace/bridges/hooks/settle.ts
    - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
    - test/bridges/hooks/dispatch-prompt.test.ts
    - test/bridges/hooks/settle.test.ts
    - test/bridges/hooks/http-exec.test.ts
key-decisions:
  - "Use labelled JSON lines in a single transcript message. Keep the condition in a separate final user message."
  - "Only a matching prompt invocation can request the current boundary preview. Observers and mismatched child identities cannot send a request."
requirements-completed: []
actuals:
  tokens: 11248
  tasks: 3
  commits: 3
plan_head_before: c3e31ac18d4995c2fac5b58b73e740f715ba1432
plan_head_after: 5f408d7df80ce3e60175587b71f6ccba962a6829
duration: 22min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 07: Event decisions and Stop evidence Summary

Submit and expansion denials stop the request. Post-tool denials preserve the original content and error state and append feedback. Only the main session's Stop or a matching active child's SubagentStop can send conversation evidence. Installed prompt hooks remain disabled until plan 12-08.

## Task Commits

1. `8a453800` extracted the request builder and handled five input and tool events. All eight incompatible events skip model selection. The builder preserves literal dollar sequences and Unicode during substitution.
2. `e96e5163` passed the current boundary's model preview through a fresh prompt invocation. A sibling command receives the original event. A sibling HTTP hook retains its policy callback and original body.
3. `5f408d7d` added the transcript projection and active-session checks. A false verdict gives bracketed feedback. An impossible condition ends continuation. The existing Stop cap admits eight continuations and overrides the ninth denial.

## Stop input and limits

Pi exposes `event.context.llmMessages` before other extensions apply their context filters. Visible text, tool arguments and results can therefore include sensitive content even if a later filter would remove it. The projection copies user and assistant text, replaces images with markers, and pairs each tool call with its own result by ID and name. The tests put private markers in system text, sections, tool definitions, environment, reasoning, signatures, diagnostics, provider fields, image bytes, nested calls, tool details and unmatched records. None reached the request.

The history allowance uses a quarter of the selected context window at four characters per token. It reserves the answer limit, instructions, condition, serialized input and omission note. The newest whole exchanges fit within 64,000 characters at most. On overflow the judge still gets the condition and event JSON. A missing or empty preview yields an unavailable-input failure without model access. No path is opened. A child's normal event JSON retains the root identifiers and paths required by the hook contract, while the earlier transcript message uses only the child's preview.

## Verification

Node v26.15.1 ran these groups in isolated homes with scripted models and local fixtures. No external service or paid model was used.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{prompt-request,dispatch-prompt,event-adapters}.test.ts` passed 240 cases before and after the tracer commit.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{settle,http-exec,observed-subagent}.test.ts` passed 219 cases.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{prompt-request,dispatch-prompt,settle}.test.ts` passed 206 cases. Both acting lanes used their own provider and current turn, with `stop_hook_active` false initially and true on reentry. Missing Escape signals still left the deadline in force.
- `npm run test:coverage:direct -- <test-file>` passed for all four source pairs with 100% lines, branches and functions. `npm run typecheck`, `npm run fallow`, scoped pre-commit checks and the three `npm run check:commit` hooks passed. An initial lint failure in the mixed-bucket test required one blank line. `git diff --check c3e31ac1..5f408d7d` passed. The coordinator owns the combined-tree gate.

## TDD evidence

GSD returned `RED_EVIDENCE_OK` for three assertion failures. The first expected `stop` with reason `not allowed` on submission and received `noop`. The second expected the prompt's private preview and received `undefined`. The third expected a Stop `block` with reason `review` and received `noop`. The ignored `.gsd/tdd-evidence/12-07/` directory holds the isolated TAP reports and assessments.

## Deviations from Plan

The repository requires passing commits, so each task committed the tests with its implementation after recording the failing assertion locally. The executor uses a labelled transcript, one of the plan's permitted representations. The Stop boundary reads the preview lazily so a command-only or HTTP-only bucket never accesses it.

## Pending maintainer review

D-RG12-01 through D-RG12-05 and rulings R1 through R9 remain pending. HTYP-05 stays open for installation, admission, behavioral tests and combined verification.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All eight implementation and test files and this summary exist. The three task commits are ancestors of HEAD. The diff has no unfinished stubs or skipped tests.
