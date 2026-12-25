---
phase: 11-http-hooks
plan: "11"
subsystem: hooks
tags: [http, dispatch, installation, deduplication]
requires:
  - phase: 11-09
    provides: Loopback HTTP server and isolated plugin fixtures
  - phase: 11-10
    provides: Guarded HTTP executor and hook decisions
provides:
  - HTTP handler admission across the supported event table
  - Exact URL and condition matching within a plugin root
  - Installation and denial scenarios through a scripted Pi session
affects: [11-12, 11-13, 11-14, 11-15, 11-16]
tech-stack:
  added: []
  patterns: [Exhaustive typed handler registry, loopback request assertions]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - test/domain/components/hooks/handler-types.test.ts
    - test/bridges/hooks/handler-router.test.ts
    - test/domain/components/hooks/partition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/bridges/hooks/dispatch.test.ts
    - features/hook/http.feature
    - features/step_definitions/hook/http.steps.ts
key-decisions:
  - "D-RG11-06 admits HTTP on the 14 applicable plugin events and preserves the SessionStart mismatch."
  - "D-RG11-04 uses the exact declared URL and condition for HTTP identity within a plugin root."
requirements-completed: [HTYP-03, HTYP-04]
coverage:
  - id: D1
    description: A plugin installs without partial consent and an HTTP reply denies a Bash call.
    requirement: HTYP-03
    verification:
      - kind: e2e
        ref: features/hook/http.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Only the matching event sends a request through the guarded HTTP executor.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/bridges/hooks/handler-router.test.ts
        status: pass
      - kind: e2e
        ref: features/hook/http.feature
        status: pass
    human_judgment: false
actuals:
  tokens: 9610
  tasks: 2
  commits: 2
plan_head_before: cee17af20eb18e310a8a27afcf48054b08f16abf
plan_head_after: 1df55fe75b944742a483f8829fca3aa040fda0d5
duration: 19min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 11: HTTP hook admission Summary

An HTTP-only plugin installed without `--partial`. After reload, its PreToolUse hook sent one JSON POST to the scenario server. The scripted model saw the denial and Bash never created the file.

## Task Commits

1. `4df60343` admitted HTTP through the existing handler table and wired the HTTP deduplication key. Command execution and its key stayed unchanged.
2. `1df55fe7` tested partition, composition, ordering, matching and repeated calls. Concurrent requests are compared as complete rows in any order. A successful HTTP reply leaves a skill's once slot armed.

## Verification

Node v26.15.1 used isolated homes and local fixtures. Both commits passed the scoped fixers, Fallow audit against `cee17af2` and the required `npm run check:commit` hook. The first hook caught a missing blank line. The corrected commit passed.

- Before admission, the runnable-set assertion saw only command and the install returned an error with no reload. GSD accepted both the TAP and JUnit failures. The SessionStart scenario still passed.
- The tracer passed before and after commit. All 36 owner tests, both direct coverage pairs, type checking, Fallow, feature checks and both adapter scenarios passed.
- Temporary controls marked Stop HTTP unsupported, keyed by timeout alone, skipped async declarations and omitted the condition when publishing. The five new scenarios caught the failed install, extra duplicate, missing query and condition variants, two unblocked calls and incorrect denial of an unrelated echo. GSD returned `RED_EVIDENCE_OK` for each failure. The controls were removed before the passing run.
- The partition, resolution and dispatch suites passed all 481 tests. All five source pairs reached 100% direct line, function and branch coverage. Type checking and feature checks passed. The final owner run and resolver coverage passed after moving the test below its fixture definitions.
- Both profiles passed all seven HTTP scenarios and 113 steps. The adapter also passed 19 selected handler, partial installation, command and skill regression scenarios with 219 steps.

## Deviations from Plan

The first populated request table needed the HTTP step changes in task 1. The step checks the exact byte count, host and payload, projecting the session and tool IDs to stable tokens. Fallow required the shared handler executor type to be exported because the router uses it in its public signature.

The repository requires passing hooks, so each task committed its passing tests with the work they cover. The sandbox blocked listeners on loopback. The authorized isolated test runs used local listeners outside that restriction. The builtin profile's normal tag filter selected zero scenarios. A temporary ignored configuration removed only that filter to exercise the full feature with the builtin implementation.

## Pending review

D-RG11-01, D-RG11-04 and D-RG11-06 await maintainer review. An installed HTTP hook can now send matching event data under D-RG11-01. The phase coordinator owns the combined-tree check and shared planning records.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All nine task files and the summary exist. Both task commits are ancestors of HEAD and `git diff --check` passed.
