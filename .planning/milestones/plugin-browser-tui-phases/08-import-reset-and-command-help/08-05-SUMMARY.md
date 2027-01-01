---
phase: 08-import-reset-and-command-help
plan: "05"
subsystem: reset
tags: [reset, scope-lock, recovery, cucumber]
requires:
  - phase: 08-03
    provides: Browser command outcomes and recovery
  - phase: 08-04
    provides: Settings navigation
provides:
  - A private Reset review and one-use confirmation through the typed handler
  - Guarded removal of approved files and per-scope progress through partial failures
affects: [08-07, 08-08, 08-12, 08-13, 08-14]
actuals:
  tokens: 161772
  basis: touched
  tasks: 3
  commits: 1
  plan_head_before: 05cc9f332492a0159c811cddb5ce5bfe696953d7
  plan_head_after: 56aa9859d072fe8df1388a916bddb7f77dfed76f
tech-stack:
  added: []
  patterns: [per-operation WeakMap, per-scope state lock, filesystem identity checks]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/mcp/unstage.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/legacy/former-workflows.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/reset.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep-removals.ts
    - extensions/pi-claude-marketplace/orchestrators/reset/sweep.ts
    - extensions/pi-claude-marketplace/persistence/config-merge.ts
    - features/plugin/reset-upgrade.feature
    - test/bridges/mcp/unstage.test.ts
    - test/edge/handlers/plugin/reset.test.ts
    - test/orchestrators/reset/legacy/former-workflows.test.ts
    - test/orchestrators/reset/reset.test.ts
    - test/orchestrators/reset/sweep-removals.test.ts
    - test/orchestrators/reset/sweep.test.ts
key-decisions:
  - Keep the original review object as a one-use key. File identities stay inside Reset.
  - Delete approved leaves individually. A directory with a new child stays in place.
requirements-completed: [PBS-06]
coverage:
  - id: D1
    description: Typed Reset and review select the same scopes and preserve the requested data policy.
    requirement: PBS-06
    verification:
      - kind: integration
        ref: features/plugin/reset-upgrade.feature and features/plugin/reset-recovery.feature
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/reset.test.ts and test/orchestrators/reset/reset.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Changed approval targets stop the sweep before it can delete newly eligible files.
    requirement: PBS-06
    verification:
      - kind: unit
        ref: test/orchestrators/reset/sweep.test.ts and test/orchestrators/reset/sweep-removals.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: A caller can distinguish data-only changes, completed sweeps and unfinished rebuilds.
    requirement: PBS-06
    verification:
      - kind: unit
        ref: test/orchestrators/reset/reset.test.ts and test/bridges/mcp/unstage.test.ts
        status: pass
    human_judgment: false
duration: 29min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 05: Reset review and confirmation summary

Reset can preview the selected scopes, reject a stale confirmation and report changes that survive a later failure. A typed Reset still runs immediately.

## Accomplishments

- The handler accepts an optional fifth argument. A review lists the actual scopes, declarations, installed versions, disabled plugins, data losses and missing Base reconstruction. A target without a summary is excluded.
- Confirmation checks the selection before any sweep and the approved files again under the scope lock. A rootless sweep rechecks markers without creating the root. The live lock, neutral git folder, shared data, existing configurations and other owners' files stay in place.
- The outcome reports each scope's actual changes, completed sweeps, rebuild progress, rows and MCP notices, even after a throw. The two scopes still rebuild User first through Apply.

## Task commits

Tasks 1 through 3 share `56aa9859d`. The review, locked checks and removal contract depend on each other. The plan calls for one green commit in this case. The repository requires passing hooks and excludes phase numbers from commit messages.

## Verification

Node v26.15.1, `TMPDIR=/var/tmp/pbt`, `TEST_CONCURRENCY=3`, disposable Pi homes and local fixtures. The base was `05cc9f332`. The final test inputs are in `56aa9859d`.

- All three named tests failed on their intended assertions before implementation. A review ran a sweep, a missing Base was written and data added after review disappeared. The three TAP records passed `gsd_run check tdd-red-evidence`. The temporary records are under `.gsd/tdd-evidence/08-05/` in the worktree.
- Five typed selector and safeguard scenarios passed before implementation. Swapping User for Project in the new explicit-scope case changed the reload flag and reduced two successes to one. Restoring User made the case pass. This was a functional negative control. No fixture or visual failure occurred.
- `npm run test:coverage:direct` passed 258 tests for the seven affected pairs with 100% lines, functions and branches on each pair. See `/var/tmp/pbt/p8-05-OaiLIu/pairs.log`.
- `npm run test:cucumber:profile` covered every `features/plugin/reset*.feature` and `features/workflow/shared-folder-reset.feature` example. Adapter passed 63 scenarios and 977 steps, including all 12 examples matched by the plan filters. Builtin passed 13 scenarios and 215 steps. No steps were skipped. Both runs passed twice. The final reports are in `/var/tmp/pbt/p8-05-final-arjoN3/`.
- `npm run check:features`, `npm run typecheck`, Fallow audit against the base, the pre-commit fixers and the full commit hook passed. The larger MCP server group spans more than ten feature files and remains for the combined checks. The parent owns the merge and phase gates.

## Evidence handoff

The new adapter title is `Reset with an explicit current scope leaves the other generation alone`. Typed Reset, file races and injected failures are Pi-only. No shared browser case ID, tuple or profile changed. Spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849` has no typed parser. Browser cases RS1 and RS2 follow in 08-07.

## Decisions made

Pass the original review back to the same handler with the same scope and Keep data flag. A missing, consumed or changed review returns a stale outcome. A refused target has no summary. Its valid sibling can still run. A finished rebuild may contain failed rows, so the browser must also inspect the reported outcomes.

## Deviations from plan

The MCP bridge now reports the number of owned servers and each completed removal. The former workflow helper exposes its existing checked path for review. Both changes include paired tests. Using the existing configuration merger made its unused-export suppression stale, so the commit removes the suppression. The existing recovery feature already covers the Project safeguard and both-old User refusal.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next phase readiness

The browser can use `ResetRequest`, `ResetReview` and `ResetOutcome` in the next plan. The approval covers two independent scope locks. A later failure leaves completed changes visible. File checks and mutations remain separate filesystem operations.

## Self-Check: PASSED

The implementation commit is an ancestor of HEAD. The coverage classifier accepted all three deliverables without errors.
