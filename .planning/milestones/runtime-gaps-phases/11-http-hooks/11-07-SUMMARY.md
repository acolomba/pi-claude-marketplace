---
phase: 11-http-hooks
plan: "07"
subsystem: hooks
tags: [http, hooks, configuration, trust]
requires:
  - phase: 11-02
    provides: HTTP executor and local transport
  - phase: 11-03
    provides: Validation of both configuration lists
  - phase: 11-04
    provides: HTTP failure notices
provides:
  - Additive lists from the user and trusted project
  - Full URL matching before the request
  - One settings read per matching dispatch
affects: [11-http-hooks, HTYP-04]
tech-stack:
  added: []
  patterns: [Dispatch-local promise, literal wildcard segments]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/http-allowlist.ts
    - test/domain/components/hooks/http-allowlist.test.ts
  modified:
    - extensions/pi-claude-marketplace/persistence/config-merge.ts
    - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - test/persistence/config-merge.test.ts
    - test/bridges/hooks/http-exec.test.ts
    - test/bridges/hooks/dispatch.test.ts
key-decisions:
  - "D-RG11-02 limits project reads to the exact trusted directory. A change in trust during a read cancels the send."
  - "Only an omitted URL list uses HTTP_HOOK_URLS_WHEN_UNSET. An empty list blocks all destinations."
requirements-completed: [HTYP-04]
actuals:
  tokens: 9251
  tasks: 3
  commits: 3
plan_head_before: afa01398bf5a971eb016253f206ecc38612e4c10
plan_head_after: 4c30563a8b628b01b23490ef753091cc99d7a27b
duration: 31min
completed: 2026-12-21
status: complete
coverage:
  - id: D1
    description: Invalid files block HTTP hooks and only trusted layers contribute.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/persistence/config-merge.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/http-exec.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Full URL comparisons preserve path case, escapes and queries.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/domain/components/hooks/http-allowlist.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Hooks share one read across edit pairs and read again on the next dispatch.
    requirement: HTYP-04
    verification:
      - kind: unit
        ref: test/bridges/hooks/dispatch.test.ts
        status: pass
    human_judgment: false
---

# Phase 11 Plan 07: Trusted HTTP settings Summary

Each matching dispatch reads the HTTP settings once. An invalid file or an unmatched URL stops the request before the executor reaches the network adapter.

## Task Commits

1. `1c97e8b5` reads eligible files in parallel and adds the URL and environment lists independently in user then project order. Errors name only the scope and filename.
2. `6e5c5401` compares literal segments against the full normalized URL. It checks the destination without credentials as well when a wildcard can mistake userinfo for a host. Refusals use the redacted URL.
3. `4c30563a` shares a lazy reader across matching invocations and keeps the original entries in the outcomes. Cancellation, a stale generation or a change in project trust stops the send.

## Verification

Node v26.15.1 ran isolated tests with temporary homes and local fixtures. All three scoped pre-commit checks and commit hooks passed. The initial hook flagged a sequential read and spacing. The parallel read keeps file order stable. The hook passed on retry.

- The first task passed 68 tests and both direct coverage checks. The complete tracer passed again after the commit.
- The second task passed 39 tests and both direct coverage checks. Cases include a long wildcard pattern and an untrusted project that tries to widen an empty user list.
- The third task passed 397 tests and direct coverage for dispatch, the router and the HTTP executor. Type checking passed for each task. Fallow passed for tasks 2 and 3.
- At `4c30563a` all five test modules passed together, with 473 tests and no skips. Every pair reached 100% line, branch and function coverage. The orchestrator owns the combined-tree `npm run check`.

## Deviations from Plan

The repository hook requires passing tests at commit time. Each task committed its test and implementation together. GSD returned `RED_EVIDENCE_OK` for the three isolated TAP reports. Before each fix, the fail-fast sender caught a request despite an unreadable user file, an empty user list or a generation change during a read.

## Pending review

D-RG11-01, D-RG11-02 and D-RG11-04 await maintainer review. HTYP-04 stays open for the remaining integration plans. Plan 10 uses the effective environment list before reading header values. Plan 13 covers public policy scenarios. Ordinary URL paths can still appear in diagnostics under the existing redaction rules.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All nine source and test files and this summary exist. Git confirmed that the three task commits are ancestors of HEAD. The diff passed `git diff --check`.
