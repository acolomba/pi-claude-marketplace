---
phase: 13-agent-hooks
plan: "07"
subsystem: hooks
tags: [agent, prompt, dispatch, concurrency, ownership]
requires:
  - phase: 13-03
    provides: Agent lifetime signal and background status
  - phase: 13-04
    provides: Safe agent failures and observed child filtering
provides:
  - Live registration checks for queued and pending agent checks
  - One FIFO limit of twelve shared by prompt and agent checks across all native Edit pairs
  - Separate prompt and agent capacity failures for waiters after all twelve calls exceed their deadlines
affects: [13-09, 13-12, 13-14, 13-15, HTYP-06]
tech-stack:
  added: []
  patterns: [Closure per event, terminal promise tracking, declaration identity]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
    - test/bridges/hooks/dispatch.test.ts
    - test/bridges/hooks/http-exec.test.ts
key-decisions:
  - "The last matched model entry owns its verdict. Each merged once-copy retains its original skill identity."
  - "A live registration predicate controls authority to act. Session ownership determines whether to record usage."
  - "Track the peer response independently of the local wait for a verdict."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: Verify ownership and active membership at launch and settlement.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/bridges/hooks/dispatch.test.ts
        status: pass
      - kind: unit
        ref: test/bridges/hooks/http-exec.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Limit mixed calls, finish overdue waiters and preserve once-copy spending.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/bridges/hooks/dispatch.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 7997
  tasks: 2
  commits: 2
plan_head_before: b3b2eb780984755c87200bbb55fbe18719b3f7a4
plan_head_after: 56a33a2c8910926cd5dae9ec7cf281ff0aa29faf
duration: 21min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 07: Shared prompt and agent scheduling Summary

One dispatch admits twelve model checks across every native Edit pair. A second event has its own limit. Commands and HTTP calls start immediately. The dispatcher excludes background agents and discards stale answers without spending a skill hook. Installed agent admission stays closed.

## Task commits and evidence

1. `a7d4e3b9` kept the complete last matched agent declaration and added `HookInvocation.isCurrentRegistration`. Before the fix, the first owner's fields survived the merge and a project winner ran despite Pi refusing trust. Tests cover uninstall, identical replacement, disabled routing, skill expiry, cancellation, shutdown, generation, session, both trust checks and a throwing context. Background skips write one fixed debug line per event. The HTTP executor ignores model callbacks.
2. `56a33a2c` made capacity failures specific to the waiting handler. Before the fix an agent waiter reported a prompt failure. Tests hold sixteen mixed checks, release one, finish in reverse order and preserve the earlier command denial. Two overlapping calls, native preflight and result pairs, tool overruns, late rejection, a full queue of overdue requests and shared skill copies have separate assertions.

## Contract for delegation and admission

- In 13-09 check `entry.isCurrentRegistration?.()` before starting an agent and before accepting its verdict. A false answer means a silent noop. Usage in the original session has separate ownership rules. Check the live agent guard and caller lifetime as required by 13-03.
- Pass the actual peer completion promise once to `entry.trackPrompt`. A local deadline can end the wait while the promise stays pending. A child with no observable terminal reply occupies its slot for this event. When all twelve calls are overdue, waiters receive a safe capacity failure. Listener cleanup and registration disposal belong to the delegation owner.
- Until 13-12, injected agents use distinct source roots for independent checks because the inactive router uses command keys. Recheck agent deduplication after admission.
- For the 13-15 public control, change only `MAX_CONCURRENT_MODEL_CHECKS` at `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts:276` from 12 to 13. Confirm the mixed batch scenario fails on the early start, restore 12 and confirm it passes. HTYP-06 stays open.

## Verification

Node v26.15.1 ran with isolated homes, scripted executors, local fixtures and no live model or delegation requests. GSD accepted both failing TAP reports with `check tdd-red-evidence`.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{dispatch,http-exec,observed-subagent}.test.ts` passed 504 cases. The tracer passed again after commit, including coverage and typecheck.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{dispatch,skill-hook-overlay}.test.ts` passed 446 cases. Both runs include the prompt ownership and late-provider regressions.
- `npm run test:coverage:direct -- test/bridges/hooks/<name>.test.ts` passed with 100% line, function and branch coverage for dispatch and http-exec.
- `npm run typecheck`, `npm run fallow`, scoped ESLint and Prettier checks, `fallow audit --base HEAD`, pre-commit checks and both `npm run check:commit` hooks passed. The coordinator runs `npm run check` on the combined tree.

## Deviations from Plan

The mandatory commit hook requires passing tests. Both tasks kept failing evidence locally and committed tests with the implementation.

## Pending review

D-RG13-01 through D-RG13-04 and R1 through R5 await maintainer review. A local timeout cannot force a peer to stop. This limit applies to a single event.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All four source and test files and this summary exist. Git confirmed both task commits in the branch history. The diff passed `git diff --check`.
