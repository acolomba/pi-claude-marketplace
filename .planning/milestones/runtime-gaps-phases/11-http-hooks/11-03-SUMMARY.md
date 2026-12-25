---
phase: 11-http-hooks
plan: "03"
subsystem: hooks
tags: [http, validation, config, typebox]
requires:
  - phase: 11-01
    provides: HTTP hook policy and compatibility evidence
provides:
  - Offline HTTP URL validation for all plugin hook sources
  - Optional string lists in each scope config and preservation tests for writes
affects: [11-http-hooks, HTYP-04]
tech-stack:
  added: []
  patterns: [TypeBox handler refinement, optional string arrays]
key-files:
  created: [features/hook/http-settings.feature]
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
    - extensions/pi-claude-marketplace/persistence/config-io.ts
    - features/hook/handler-types.feature
    - test/domain/components/hooks.test.ts
    - test/domain/components/hooks/schema.test.ts
    - test/persistence/config-io.test.ts
    - test/persistence/config-write-back.test.ts
key-decisions:
  - "Require a string that URL.canParse accepts only for HTTP handlers. Leave protocol policy to dispatch."
  - "Keep missing lists distinct from empty arrays and reject a wrong type anywhere in either list."
requirements-completed: [HTYP-04]
actuals:
  tokens: 5076
  tasks: 2
  commits: 4
plan_head_before: 6932592b0cc5d4025391819c8b174f8d01177ec1
plan_head_after: aa0c62e106ff025593ec6092a0423eb1f5422458
duration: 29min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 03: HTTP hook declarations and config Summary

A malformed HTTP URL makes the plugin unavailable even with `--partial`. A wrong type for either HTTP list invalidates the config file.

## Accomplishments

The common validator checks syntax without a lookup or request. Its error names the event, group, handler and URL field. It omits the raw URL. Other handler types can use the same field names freely. A parseable FTP URL passes this step. The skill parser still reports malformed values as warnings.

The config reader accepts `allowedHttpHookUrls` and `httpHookAllowedEnvVars` as optional string arrays. Existing marketplace, plugin, autoapply, cascade and batch writers keep both lists through atomic saves. Tests compare exact bytes for empty arrays, duplicate names, order, URL case and unknown fields. The config version stays at 1.

## Task Commits

1. `2df0512c` added the failing info and install scenarios. `cea9a15f` validated URLs and added direct tests.
2. `71108fdf` added the failing local config examples. `aa0c62e1` validated both lists and covered reads and writes.

## Verification

Node v26.15.1 ran the tests with isolated homes. All four scoped pre-commit checks and commit hooks passed, including `npm run check:commit` on each build input commit.

- Before the URL change, the adapter profile failed both new scenarios. Info showed `partially-available`. Install with `--partial` returned success and requested a reload. The schema accepted `/relative` when the unit test expected rejection.
- At `cea9a15f` all 94 owner tests and 11 handler scenarios passed. Both direct coverage checks and `npm run check:features` exited 0. The full tracer check passed again after the commit. Exact diagnostics contained neither dummy credential.
- Before the config change, all three outline rows returned `autoapply-status` instead of refusing the write. The loader returned `valid` for a null URL list. Both failing unit assertions earned `RED_EVIDENCE_OK` with the isolated home preload and TAP reporter.
- At `aa0c62e1` all 47 config tests and three config scenarios passed. The loader reports the full path for a bad array element. The command shortens that path to its final index. Both direct coverage checks, `npm run typecheck` and `npm run check:features` exited 0. All four source pairs reached 100% line, function and branch coverage.
- The final adapter run of both feature files passed all 14 scenarios and 139 steps with zero skips. The orchestrator owns the combined-tree `npm run check` gate.

## Deviations from Plan

No change to `hooks.ts` was necessary. The existing parser uses the same TypeBox validator for both checks and errors. The refinement keeps the required string check and adds URL syntax validation in one place.

## Pending maintainer review

D-RG11-02 and D-RG11-06 still await review, including the default for omitted lists, additive trusted settings and install behavior. HTYP-04 remains open for the dispatch and network plans. This plan adds no request path.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All eight changed files and the summary exist. All four task commits are ancestors of HEAD. The diff passed `git diff --check`.
