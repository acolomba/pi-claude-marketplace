---
phase: 11-http-hooks
plan: "09"
subsystem: testing
tags: [hooks, http, cucumber, installation]
requires:
  - phase: 11-03
    provides: HTTP hook URL validation at installation
provides:
  - Scenario-owned loopback HTTP hook server and request history
  - SessionStart mismatch and zero-request scenario
  - Independent unsupported handler and persisted partial record tests
affects: [11-11, 11-http-hooks]
actuals:
  tokens: 6111
  tasks: 2
  commits: 2
plan_head_before: afa01398bf5a971eb016253f206ecc38612e4c10
plan_head_after: 3047681b72d4205ff9efca4875cc5444903c9c43
tech-stack:
  added: []
  patterns: [scenario-owned HTTP listener, complete request comparison]
key-files:
  created:
    - features/hook/http.feature
    - features/lib/http-hook-server.ts
    - features/step_definitions/hook/http.steps.ts
  modified:
    - features/lib/hook-files.ts
    - features/support/world.ts
    - test/domain/components/hooks/partition.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/orchestrators/plugin/info.test.ts
key-decisions:
  - "Keep every HTTP request across install and session load so an unexpected request in either action fails the scenario."
  - "Use a supported command in the current source to prove that info preserves an earlier partial installation."
requirements-completed: [HTYP-03, HTYP-04]
coverage:
  - id: D1
    description: A SessionStart HTTP hook installs with a mismatch and sends no request.
    requirement: HTYP-03
    verification:
      - kind: integration
        ref: features/hook/http.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Reading a partial installation preserves its recorded status and bytes.
    requirement: HTYP-03
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/info.test.ts
        status: pass
    human_judgment: false
duration: 27min
completed: 2026-12-21
status: complete
---

# Phase 11 Plan 09: HTTP hook test fixtures Summary

A real Pi session installed `demo@fixtures` without `--partial`, reported `hook type mismatch` and made no HTTP request on SessionStart.

## Task Commits

1. `495c1487` added the scenario, HTTP declaration parser, loopback server and request checks.
2. `3047681b` moved generic dropped-handler fixtures to `mcp_tool` and checked a persisted partial installation against current supported hooks.

## Accomplishments

Each scenario owns its listener on `127.0.0.1` and uses `{http hook server}/check` in the plugin table. The server records method, path and query, distinct header values, bytes and decoded JSON in the scenario's memory. Release closes the listener and active connections after the profile Pi stops. The harness keeps its normal environment allowlist and isolated homes.

Mixed command groups, ordered drops, the dedicated SessionStart HTTP mismatch, and both installed info paths retain their assertions. No production classification changed.

## Verification

Node v26.15.1 with cached peers and local fixtures only. Both scoped pre-commit passes and both final `npm run check:commit` hooks passed.

- Red controls for “An HTTP hook on SessionStart installs with a mismatch and sends nothing” each exited 1. A synthetic loopback POST appeared as an extra row after 13 passing steps. Substituting `unsupported hooks` in the plugin row failed on the actual `hook type mismatch`. GSD accepted both JUnit reports as `RED_EVIDENCE_OK`.
- After restoring the controls, `npm run typecheck`, `npm run check:features` and `npm run test:cucumber:profile -- --profile adapter features/hook/http.feature` passed. The post-commit rerun passed. Both adapter and builtin executed one scenario and passed all 15 steps.
- A local probe checked malformed cells, external URL refusal, full declaration fields, repeated and unexpected requests, a redirect response, a destroyed socket and release during a held response.
- Removing the recorded unsupported kind in the info control produced `installed` and failed the full notification assertion. GSD accepted the TAP failure as `RED_EVIDENCE_OK`. Restoring the prior record yielded `partially-installed` and byte-identical state after info.
- The isolated Node owner run passed 464 tests with zero skips. Direct coverage passed at 100% for lines, functions and branches in partition, hooks-resolution and info. Type checking and Fallow audit against `afa01398` passed.

## Deviations from Plan

The plan requires a complete scenario history and header-only empty table. This step compares the entire table directly across both actions. The usual command request windows would discard install traffic. The builtin profile filters out untagged scenarios, so the focused run used an ignored copy with only the tag filter removed. The repository profile is unchanged.

The work adds tests for existing behavior. Negative controls stayed local to the worktree. Each task committed its passing tests without committing the intentional failures.

## Issues Encountered

The sandbox denied loopback listeners. The authorized local harness ran outside that restriction. The first clean run exposed an unchecked turn, so the scenario also checks that the command recorder logged no runs. The first commit hook caught spacing and private type exposure. The server now verifies its bound address, and the corrected code passed the duplication gate and hook.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

The server supports populated tables and a parameterized denial for activation. HTTP admission and the combined-tree `npm run check` belong to later work and the wave orchestrator respectively. D-RG11-01 through D-RG11-06 remain pending maintainer review.

## Self-Check: PASSED

All eight task files and this summary exist. Both task commits are ancestors of HEAD.
