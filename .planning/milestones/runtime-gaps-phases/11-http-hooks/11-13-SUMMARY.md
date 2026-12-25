---
phase: 11-http-hooks
plan: "13"
subsystem: hooks
tags: [http, cucumber, allowlist, headers]
requires:
  - phase: 11-11
    provides: Installed HTTP hooks and complete loopback request comparisons
provides:
  - Live policy edits, trust and URL matching through installed user hooks
  - Guarded metadata refusal and a loopback proxy witness
  - Exact request framing, synthetic credentials and safe notices
affects: [11-16]
tech-stack:
  added: []
  patterns: [Scripted Pi sessions, per-scenario loopback requests]
key-files:
  created: [features/step_definitions/hook/http-settings.steps.ts]
  modified: [features/hook/http-settings.feature]
key-decisions:
  - "Use Pi's saved trust refusal to isolate the effect of project policy."
  - "Use one loopback listener to record both direct paths and rejected absolute proxy URLs."
requirements-completed: [HTYP-03, HTYP-04]
coverage:
  - id: D1
    description: Trusted lists add up and a live edit takes effect at the next Bash call.
    requirement: HTYP-04
    verification:
      - kind: e2e
        ref: features/hook/http-settings.feature
        status: pass
    human_judgment: false
  - id: D2
    description: The guard refuses metadata, skips the proxy for loopback and sends only authorized header values.
    requirement: HTYP-03
    verification:
      - kind: e2e
        ref: features/hook/http-settings.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 8600
  tasks: 2
  commits: 2
plan_head_before: e7d14f27a65d9b99f20e62dcb0cd0a9b65e463c9
plan_head_after: 972785f7873344db0a131ed379a7dcb2a064e789
duration: 30min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 13: HTTP policy scenarios Summary

Installed user hooks checked the latest trusted configuration at each Bash call. The scenarios compared the tool's file side effect, complete notices and the local server's request history, including each body and its byte count.

## Task Commits

1. `24a2ea10` covered list merging, missing and empty lists, project trust, unreadable files, repair and normalized URL matching.
2. `972785f7` covered address refusal, proxy bypass, interpolation, credential names, request framing, Basic authentication and redaction.

## Verification

Node v26.15.1 used isolated homes and local fixtures. Both commits passed the scoped pre-commit checks and `npm run check:commit`. The first task passed type and feature checks and all 15 adapter cases before and after commit. The final tree passed type and feature checks and all 21 cases (346 steps) under each implementation. All final checks exited zero. Direct coverage passed at 100% for lines, functions and branches on the six pairs for HTTP address, allowlist, config merge, headers, executor and transport.

The metadata case cleared uppercase and lowercase proxy variables and checked the launch log. The independent GitHub redirect extension loaded before the product with no redirection target. Before publication, after reload and after the prompt, every entry in its log identified the current Pi process loading the guard. No routed or refused request reached that interceptor.

## Mutation evidence

The adapter profile ran the feature with temporary changes in the isolated worktree. Each control exited 1. GSD classified each targeted JUnit assertion failure as `RED_EVIDENCE_OK`. The product files matched the base again before the passing checks.

- Reversing configured matches removed required refusals or added unexpected refusals. Changing the unreadable-file message failed the exact notice check. All 12 policy cases detected the changes.
- Changing only the metadata refusal sentence failed the notice check after the empty request log passed.
- Routing loopback through the rejecting server returned 404. Honoring the false length returned 400. Removing the path changed the expected safe URL.
- Ignoring the environment restrictions leaked the hook-only value and three synthetic credentials. Both cases failed on those headers with matching request bodies.

## Deviations from Plan

The standard builtin profile selected zero non-MCP scenarios. A temporary ignored copy of the profile removed only its tag filter to run the feature with the builtin implementation. No shared configuration changed. The checks used the installed dependency cache and permission to bind local listeners. Each test-only task committed passing scenarios after the mutation checks.

## Pending review

Pi's empty trust store could still permit project settings when no file required a trust decision. The untrusted scenario uses the user's saved refusal.

D-RG11-01 through D-RG11-05 await maintainer review. The parent owns the combined-tree gate and shared planning records.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both task commits are ancestors of HEAD. Both test files exist and the production tree matches the base.
