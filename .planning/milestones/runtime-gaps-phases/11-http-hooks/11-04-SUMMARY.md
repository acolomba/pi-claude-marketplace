---
phase: 11-http-hooks
plan: "04"
subsystem: hooks
tags: [http, hooks, redaction, dispatch]
requires:
  - phase: 11-01
    provides: HTTP hook behavior and network policy
provides:
  - HTTP failure messages and safe hook names
  - Per-event notices and HTTP blocking rules
affects: [11-08, 11-10, HTYP-03, HTYP-04]
tech-stack:
  added: []
  patterns: [Redact before truncating, reuse HookExitFacts]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
    - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - test/bridges/hooks/exec-result.test.ts
    - test/bridges/hooks/hook-labels.test.ts
    - test/bridges/hooks/on-failure.test.ts
    - test/bridges/hooks/dispatch.test.ts
key-decisions:
  - "D-RG11-04 applies the command background exceptions only to commands. Stop and SubagentStop ignore onFailure for both types."
  - "R8 keeps ordinary paths in errors. Userinfo, query strings and fragments stay out of the displayed URL."
requirements-completed: [HTYP-03, HTYP-04]
coverage:
  - id: D1
    description: Redact HTTP failures before limiting the display line.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/bridges/hooks/hook-labels.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Block eligible failures and report each event.
    requirement: HTYP-03
    verification:
      - kind: unit
        ref: test/bridges/hooks/on-failure.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/dispatch.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 4868
  tasks: 2
  commits: 1
plan_head_before: 6932592b0cc5d4025391819c8b174f8d01177ec1
plan_head_after: 527aeaf69fc85459caa784631fd11e6782a8245a
duration: 19min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 04: HTTP hook failures and blocking rules Summary

HTTP errors now use a safe URL in notices and blocking reasons. No HTTP request runs through this change. Both shared requirements remain open for the executor and integration work.

## Accomplishments

- `hookDisplayName` keeps command text intact and hides malformed HTTP URLs. `redactHttpHookText` passes the declared URL to the shared redactor before the formatter limits the line.
- `onFailureBlock` uses the failure or timeout from `HookExitFacts` and redacts the HTTP cause. An explicit block keeps its own reason unless the hook timed out.
- Each eligible event shows its HTTP failures. Identical outcomes from one hook on the same event still produce one notice. Command start failures retain their keys.

## Task Commits

Tasks 1 and 2 share `527aeaf6`. The plan requires the helper and its production callers to land together for the reachability check.

## Verification

GSD accepted the three failing TAP reports. The formatter passed an undefined HTTP message to the line trimmer. An async flag suppressed the expected block. Two prompts produced one notice with the URL fragment still visible.

Node v26.15.1 passed the isolated owner tests and direct coverage checks. The label suite ran 62 tests. The policy and dispatcher suites ran 390 tests. All runtime sources reached 100% line, function and branch coverage. The result pair is compile-only. The tracer passed twice.

`npm run typecheck`, `npm run fallow`, the Fallow audit against `6932592b`, scoped pre-commit checks and the commit hook passed. The orchestrator runs `npm run check` after combining the wave.

## Deviations from Plan

The tests ran red locally. A failing test commit would violate the mandatory repository hook. The passing tests and implementation share the planned atomic commit.

## Pending review

D-RG11-04 and R8 await maintainer review. A secret in an ordinary path can appear in the error text. Plan 08 covers the remaining display callers. Plan 10 supplies the HTTP executor and must exclude failed response bodies and request headers from the cause.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All eight source and test files and this summary exist. Git confirmed that `527aeaf6` is an ancestor of HEAD. The diff passed `git diff --check`.
