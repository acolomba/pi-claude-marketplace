---
phase: 12-prompt-hooks
plan: "01"
subsystem: hooks
tags: [prompt, model-registry, network-policy, compatibility]
requires:
  - phase: "01"
    provides: Event admission and hook dispatch
  - phase: "07"
    provides: Explicit model selection under D-RG7-02
provides:
  - Pending provider permission and verdict rules D-RG12-01 through D-RG12-05
  - Versioned observations, adapter retry inventory and Pi limits
affects: [12-prompt-hooks, HTYP-05]
tech-stack:
  added: []
  patterns: [Registry-only model requests, per-session usage]
key-files:
  created: [docs/research/claude-prompt-hooks.md]
  modified: [.planning/PROJECT.md, AGENTS.md, .planning/ROADMAP.md]
key-decisions:
  - "D-RG12-01 permits one eligible, tool-free registry call within one deadline. The existing offline restrictions stay in force."
  - "D-RG12-02 and D-RG12-03 select a configured model and record reported usage in the calling session."
  - "D-RG12-04 and D-RG12-05 define seven eligible events, eight mismatches, verdicts and recovery. All five decisions await review."
requirements-completed: [HTYP-05]
actuals:
  tokens: 12482
  tasks: 2
  commits: 3
plan_head_before: 3fae68fd9fcb8d2f06ae636b10b5b10799918eb6
plan_head_after: 5fd7741ffb78e754419e0f963508a16f0a1232f5
duration: 6min
completed: 2026-12-21
status: complete
---

# Phase 12 Plan 01: Prompt hook policy and evidence Summary

The identical NFR-5 constraints now cite D-RG12-01. The [evidence page](../../../docs/research/claude-prompt-hooks.md) distinguishes Claude Code 2.1.348 measurements from Pi 1.9.1 source findings and pending local choices. HTYP-05 remains pending implementation and verification.

## Task commits

1. `ee102ebc` recorded the provider policy, decisions and roadmap notes before any executable edits.
2. `5b535abd` qualified R9 against the installed adapters during the SDK review.
3. `5fd7741f` published the sanitized probe, p12a and p12b follow-ups and retry inventory.

## Findings and pending decisions

D-RG12-01 through D-RG12-05 and R1 through R9 await maintainer review. An explicit model uses D-RG7-02. The default prefers keyed Haiku on the current provider and then the session model. A child uses its own session. Explicit models and virtual routes can change providers. Each call can incur charges. Stop history can include text that other extensions filter from the main request.

The evaluator asks for a JSON verdict and treats the event as evidence. A malformed answer gives no verdict and leaves the action unchecked. The extension warns without showing the answer. An observer-only child makes no request. The SDK cannot force a common schema, end a turn after a tool result or expose an abort signal at input and settlement.

The original Pi probe exercised `complete()`. Installed source supports `streamSimple(...).result()` for virtual routing. The 4096-token ceiling and `maxRetries: 10` are local choices. Retry behavior varies by adapter. No new probes, paid calls or external requests ran.

## Verification

Node v26.15.1 ran both `node --input-type=module -e` assertions from 12-01-PLAN.md with exit 0. The policy assertion passed again after `ee102ebc` and `5b535abd`. At `5fd7741f` both assertions, the dated review and link checks, and `git diff 3fae68fd..HEAD --check` passed. The diff contains only the four declared documents.

Scoped `SKIP=npm-check pre-commit run --files` checks and the three task commit hooks passed. No staged file matched the build input rule for `npm run check:commit`. The coordinator owns the combined-tree `npm run check` gate.

## Deviations from Plan

The SDK review prompted one additional documentation commit, `5b535abd`. In `openai-responses.js` and `openai-completions.js`, an adapter can supply an explicit off value even when the caller omits reasoning. The corrected D-RG12-01 limits the server-default claim to requests that omit effort. The caller's options remain as planned.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All four documents and this summary exist. All three task commits are ancestors of HEAD.
