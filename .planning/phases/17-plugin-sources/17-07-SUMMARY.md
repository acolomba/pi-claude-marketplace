---
phase: 17-plugin-sources
plan: "07"
subsystem: update
tags: [plugin-sources, consent, snapshots]
requires: [17-05]
provides:
  - Target-specific confirmation after marketplace refresh
  - Verified source acquisition during preflight
  - Stable comparison across distinct staging directories
  - Durable ownership transfer and cleanup
  - One live copy after repeating an update
affects: [17-08, 17-09]
actuals:
  tokens: 418742
  tasks: 3
  commits: 1
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
tech-stack:
  added: []
  patterns: [invocation-local confirmation, operation-scoped snapshots]
key-files:
  created: [extensions/pi-claude-marketplace/orchestrators/plugin/recorded-snapshot.ts]
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/shared.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-swap.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-flow.ts
    - extensions/pi-claude-marketplace/edge/register.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/update.ts
key-decisions:
  - "D-CPL17-03 allows an individual terminal request to reuse an exact producer approval. Helpers always ask."
  - "An explicit update refreshes the candidate. Reinstall and apply read an existing matching snapshot."
requirements-completed: [PSRK-01, PSRK-02, PSRK-03]
coverage:
  - id: named-update
    description: "Target-specific confirmation after marketplace refresh"
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/edge/register.test.ts"
        status: pass
    human_judgment: false
  - id: candidate
    description: "Verified source acquisition during preflight"
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-preflight.test.ts"
        status: pass
    human_judgment: false
  - id: revision
    description: "Stable comparison across distinct staging directories"
    requirement: PSRK-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/shared.test.ts"
        status: pass
    human_judgment: false
  - id: swap
    description: "Durable ownership transfer and cleanup"
    requirement: PSRK-01
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-swap.test.ts"
        status: pass
    human_judgment: false
  - id: retry
    description: "One live copy after repeating an update"
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/update-flow.test.ts"
        status: pass
    human_judgment: false
  - id: recorded-copy
    description: "Snapshot reuse requires a matching record and an unredirected directory."
    requirement: PSRK-03
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/recorded-snapshot.test.ts"
        status: pass
    human_judgment: false
duration: 14min
completed: 2026-12-30
status: complete
---

# Phase 17 Plan 07: Updating a plugin snapshot

**Named updates acquire a verified copy, compare its contents and keep the previous copy until the replacement is durable.**

## Accomplishments

- Direct terminal updates bind confirmation to one named plugin and its installed scope. Bulk and cascade calls receive no command authority.
- Preflight compares source identity, content revision and version independently of the temporary path. Reinstall and apply reuse a matching saved copy. A changed source requires an update.
- Enabled swaps and disabled record refreshes check the live owner under lock. Deferred collection keeps live copies and retires superseded candidates after save.

## Verification

Node 26.15.1 on features/gaps5, working tree based on 3c2ecf1d9.

- GSD accepted RED evidence for a skipped candidate, incorrect equality at a new path and an unchanged old release. The first task passed twice. A separate regression failed before passing the installed record into preflight and passed after the change.
- Registration, update flows, cascade and constraint tests passed. Adapter update, rollback and dependency scenarios passed 76 of 76.
- Review reproduced an update skipping a deleted copy. The new recorded-snapshot check verifies the directory, owner and path before skipping. A matching revision now repairs a missing copy. The regression and the refreshed five-pair review run passed at 100% direct coverage.
- The original six changed pairs reached 100% direct coverage. The initial parallel adapter run hit 21 Cucumber invocation errors during shared edits. The serial rerun passed all 123 reinstall, apply and Git update scenarios (1,856 steps).

## Deviations from Plan

The cascade acquires candidates in update-flow. Its result formatter in update-cascade required no change. The coordinator owns shared acceptance tests and commits.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
