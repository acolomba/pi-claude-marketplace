---
phase: 08-import-reset-and-command-help
plan: "03"
subsystem: browser
tags: [settings, import, retry, cucumber]
requires:
  - phase: 08-02
    provides: Gated Import actions and scoped history
provides:
  - Distinct outcomes for each scoped discovery
  - Retry limited to unfinished Import scopes
  - Real Pi activation and delayed completion checks
affects: [08-04, 08-14, 08-15]
actuals:
  tokens: 487338
  tasks: 3
  commits: 1
  plan_head_before: cc7c48bcc841ed7f2534de779fd9fb78b84c1df9
  plan_head_after: 890c642db0145718e761fdba79128e6cbd415def
tech-stack:
  added: []
  patterns: [gated read-only planning, scoped operation history]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/edge/browser/browser-session.ts
    - extensions/pi-claude-marketplace/edge/browser/plugin-browser.ts
    - extensions/pi-claude-marketplace/edge/browser/retry.ts
    - extensions/pi-claude-marketplace/edge/handlers/plugin/browse.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - extensions/pi-claude-marketplace/orchestrators/import/index.ts
    - features/plugin/tui/import.feature
    - features/step_definitions/plugin/import.steps.ts
    - features/step_definitions/plugin/operations.steps.ts
    - scripts/tui-scenarios.mjs
    - test/edge/browser/browser-session.test.ts
    - test/edge/browser/operation.test.ts
    - test/edge/browser/plugin-browser.test.ts
    - test/edge/browser/retry.test.ts
    - test/edge/handlers/plugin/browse.test.ts
    - test/orchestrators/import/execute.test.ts
    - test/orchestrators/import/index.test.ts
key-decisions:
  - Recheck the remaining scopes on message open and immediately before dispatch.
  - Describe that Retry reviews current settings across each affected scope.
requirements-completed: [PBS-05]
coverage:
  - id: D1
    description: Results distinguish updates and enables from additions, group skips and failures, and omit credentials.
    requirement: PBS-05
    verification:
      - kind: integration
        ref: features/plugin/tui/import.feature IM5 through IM8
        status: pass
      - kind: unit
        ref: test/edge/handlers/plugin/browse.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Retry preserves completed work and disappears after external repair or refusal.
    requirement: PBS-05
    verification:
      - kind: integration
        ref: features/plugin/tui/import.feature IM9 and IM10
        status: pass
      - kind: unit
        ref: test/orchestrators/import/execute.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Reopening shows one result and Reload now activates the installed skill and server.
    requirement: PBS-05
    verification:
      - kind: integration
        ref: features/plugin/tui/import.feature IM11 and IM12
        status: pass
      - kind: unit
        ref: test/edge/browser/plugin-browser.test.ts
        status: pass
    human_judgment: false
duration: 24min
completed: 2026-12-30
status: complete
---

# Phase 8 Plan 3: Import outcomes and recovery

Import records each scope's results in Messages and only offers Retry for unfinished scopes that still have work.

## Accomplishments

- Scoped counts distinguish additions, updates, enables, skipped items and failures. The result includes content reasons, dependencies and scopes that were never attempted. Empty settings and a repeat with no changes have distinct outcomes.
- Opening the message and choosing Retry each run a read-only review behind the command gates. The browser describes the scope of the rerun. The importer replans current settings in eligible scopes under its existing lock. A later Import supersedes older retries only for scopes it visits.
- The operation survives closing the browser and produces one terminal result. The new Pi examples check partial activation, retained history and a usable skill and MCP server after Reload now with both MCP profiles.

## Verification

Node v26.15.1, isolated homes, local fixtures and TEST_CONCURRENCY=4. The reports are in `/var/tmp/pbt/import-03-40Con7/`. The renderer uses spike 029 at `a0b0e3cbfb846f1d7d836abd227ca34d931dd849`.

- `node scripts/tui-scenarios.mjs` passed the eight new shared prefixes first, then all 14 matching `^Import ` routes (`pin.log`, `pin-final.log`). No visual divergence remained within those prefixes.
- `npm run check:features` and `npm run typecheck` passed. Each of the seven changed test pairs passed `npm run test:coverage:direct -- <pair>` individually at 100% lines, branches and functions (`final-*.log`).
- All five focused `npm run test:cucumber:profile` commands in the plan passed. The adapter ran 4 outcome cases, 2 retry cases, 1 close case and 1 activation case. Builtin ran the activation case (`task-*.log`).
- The adapter passed 65 scenarios and 1,110 steps across browser Import, typed Import and Browse (seed 669411, `adapter-final.log`). Builtin passed 5 Import scenarios and 78 steps (seed 439691, `builtin-final.log`). The adapter also passed shared-scope-roots.feature:60 and state-generation-refusal.feature:61, 2 cases and 31 steps (seed 526668, `gates.log`).
- The first commit hook flagged complexity, declaration order, an optional array element and whitespace. After simplifying that code, ESLint, Fallow audit, both affected direct coverage checks, all 14 pinned routes and 14 adapter and 1 builtin Pi Import cases passed again (`refactor-*.log`). The complete commit hook passed on retry (`commit-final.log`).

## TDD Gate Compliance

All three red test records passed the GSD evidence check. Local copies are in `.gsd/tdd-evidence/08-03/`.

1. Before the change an interrupted report counted an update and an enable as two additions and omitted unattempted User work.
2. Earlier Import history still offered a scope that a later operation had visited.
3. The message showed Dismiss alone when an eligible failed scope remained.

The first Pi run exposed an incorrect addition count, missing scoped Retry and indistinguishable empty results (`redpi.log`). The second exposed generic unavailable reasons, repeat status and a doubled marketplace suffix on a dependency (`redfixtures.log`). Fixture fixes addressed the repeated menu selection, operation timing and Reload now navigation. Seeding an existing dependency let the activation case observe a real update. A first retry left the previous row selected and duplicated the result notice. Focused repeats passed after the selection fix (`green2.log`).

## Case handoff

The evidence owner received the eight new titles and proposed IDs IM5 through IM12 in feature order. Each has an empty example tuple. All use adapter and IM12 also uses builtin. Shared prefixes stop before Claude settings, held locks, delayed I/O or service effects. The Pi steps check exact messages, redaction, unchanged store bytes, installed records, reload and service behavior. Existing case indices and spike 029 are unchanged.

## Deviations from Plan

The observer needed the existing content reasons and the browser needed to review current settings through the existing planner. The changes therefore include the Import executor and its barrel with their paired tests. No new storage or command transport was added. The three tasks share types and scenarios and ship in one green commit as permitted by the plan.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next steps

The parent covers combined browser regression cases outside these focused runs, the evidence registry, wave checks and full phase gates. The shared browser code reaches more than ten features.

## Self-Check: PASSED

Verified all 17 changed files and the implementation commit in this worktree. GSD classified all three deliverables as covered without errors. After the commit, the tracer repeated direct coverage for the Browse handler and all four scoped outcome scenarios passed again (96 steps, `tracer-coverage.log` and `tracer.log`).
