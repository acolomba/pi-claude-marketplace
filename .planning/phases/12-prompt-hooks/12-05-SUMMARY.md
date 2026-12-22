---
phase: 12-prompt-hooks
plan: "05"
subsystem: hooks
tags: [prompt, dispatch, concurrency, subagents, timeout]
requires:
  - phase: 12-03
    provides: Ordered prompt verdicts and tool termination
provides:
  - A limit of twelve simultaneous prompt evaluations per event across native edit pairs
  - Cancellation, generation and project trust checks before queued prompts start
  - Command and HTTP hook execution without prompt checks for an observed child
  - A one-second minimum and safe timeout diagnostics for prompts
affects: [12-06, 12-07, 12-08, 12-09, HTYP-05]
tech-stack:
  added: []
  patterns: [FIFO slot handoff, per-event closure]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - extensions/pi-claude-marketplace/bridges/hooks/observed-subagent.ts
    - extensions/pi-claude-marketplace/bridges/hooks/timeout.ts
    - test/bridges/hooks/dispatch.test.ts
    - test/bridges/hooks/observed-subagent.test.ts
    - test/bridges/hooks/timeout.test.ts
key-decisions:
  - "One event owns both the lazy HTTP policy and the prompt queue. Only prompts wait for a slot."
  - "Filter observed SubagentStop prompts before dispatch. Keep the active child's settle path unchanged."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: Share the limit across pairs and drop stale waiters.
    requirement: HTYP-05
    verification:
      - kind: unit
        ref: test/bridges/hooks/dispatch.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Exclude prompts when observing a finished child.
    requirement: HTYP-05
    verification:
      - kind: unit
        ref: test/bridges/hooks/observed-subagent.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Apply the prompt minimum and keep raw timeout values private.
    requirement: HTYP-05
    verification:
      - kind: unit
        ref: test/bridges/hooks/timeout.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 5478
  tasks: 2
  commits: 2
plan_head_before: f225d0c7b8fe654c6ead703a2fd7b8f90899f250
plan_head_after: e884464f0503c8d5c27d440556f58b94e1ace013
duration: 23min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 05: Prompt dispatch limits and child observation Summary

Each event runs up to twelve prompt checks at once. An observed child that has ended incurs no prompt call. A live prompt gets 30 seconds by default and at least one second for a positive timeout.

## Task commits and evidence

1. `aba8056c` limited prompt dispatch in `eventExecutor`, the closure that shares HTTP settings across all native Edit pairs. Before the fix all sixteen checks started immediately. Now twelve start, one release admits the next check and the bucket drains in routing order even when replies arrive in reverse. Commands and HTTP hooks start immediately. The tests also cover concurrent events, both Edit paths, rejection, signal replacement after abort, reload and lost project trust. A stale waiter returns a silent noop without spending a skill hook.
2. `e884464f` excluded prompt entries from `runObservedSubagentStop` and applied the prompt minimum in `resolveTimeoutSeconds`. The failing tests recorded a prompt between the command and HTTP callbacks for a finished child and a timeout of 0.125 seconds. The passing tests preserve sibling matching and notices, skip every prompt for current and stale observations, and check fractional values, defaults and the SessionEnd cap. Prompt diagnostics omit the supplied timeout.

## Verification

Node v26.15.1 used isolated homes, local fixtures and injected executors. No live provider calls ran. GSD accepted three failing TAP reports with `check tdd-red-evidence`. Each report identified the intended failed assertion.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/dispatch.test.ts` passed 375 cases, including the mixed denial regressions. The dispatch tests, direct coverage and type check passed again after the first commit.
- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/bridges/hooks/{observed-subagent,timeout}.test.ts` passed. Repeating with `--test-isolation=none` and the abort suite passed all 80 cases.
- `npm run test:coverage:direct -- test/bridges/hooks/<name>.test.ts` passed for dispatch, observed-subagent and timeout. All three modules reached 100% line, branch and function coverage.
- `npm run typecheck` and `npm run fallow` passed. Each task passed `fallow audit --base HEAD`, scoped pre-commit checks and the mandatory `npm run check:commit` hook. The coordinator runs `npm run check` after merging the wave.

## Cucumber control for 12-09

Installed prompt admission stays closed until 12-08. HTYP-05 still needs the public scenario “A thirteenth prompt check waits until one of twelve finishes”. Change only `MAX_CONCURRENT_PROMPTS` in `extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts` from 12 to 13 and confirm the scenario fails. Restore 12 and check sixteen independently keyed replies, twelve held calls, one release and a complete drain.

## Deviations from Plan

The repository requires green tests at commit time. Both tasks kept the failing evidence locally and committed the passing tests with their implementation.

## Pending review

D-RG12-01 through D-RG12-05 and R1 through R9 await maintainer review. Pi provides no Escape signal for UserPromptSubmit, UserPromptExpansion or Stop. The prompt deadline bounds those calls.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All six source and test files and this summary exist. Git confirmed both task commits in the branch history. The diff passed `git diff --check`.
