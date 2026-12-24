---
phase: 12-prompt-hooks
plan: "03"
subsystem: hooks
tags: [prompt, notices, dispatch, termination]
requires:
  - phase: 12-01
    provides: Prompt hook policy and local evidence
provides:
  - A closed set of prompt failure causes and safe user notices
  - Optional turn termination on denied tool calls
  - Stable attribution for mixed hooks and native edit pairs
affects: [12-05, 12-06, 12-07, 12-08, HTYP-05]
tech-stack:
  added: []
  patterns: [Typed failure causes, routing order independent of completion order]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-adapters.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - test/bridges/hooks/exec-result.test.ts
    - test/bridges/hooks/hook-labels.test.ts
    - test/bridges/hooks/event-adapters.test.ts
    - test/bridges/hooks/dispatch.test.ts
key-decisions:
  - "A prompt failure names the plugin and marketplace and uses one of nine fixed messages. A verdict displays the declared prompt with literal input markers."
  - "For one Pi tool call, an explicit stop wins. Otherwise the first block supplies the reason and any block can request termination."
requirements-completed: [HTYP-05]
coverage:
  - id: D1
    description: Keep prompt input, keys, errors and model responses out of failure notices.
    requirement: HTYP-05
    verification:
      - kind: unit
        ref: test/bridges/hooks/hook-labels.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Deny a call with or without termination and preserve post-tool content.
    requirement: HTYP-05
    verification:
      - kind: unit
        ref: test/bridges/hooks/event-adapters.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Preserve termination across mixed hooks and edit pairs.
    requirement: HTYP-05
    verification:
      - kind: unit
        ref: test/bridges/hooks/dispatch.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 6040
  tasks: 3
  commits: 3
plan_head_before: 580acc35cb8f3c8cdc35e34a8ecb01e91d630c02
plan_head_after: b6f79073d2f135bea14e7ec43c7d84d7ddba4f74
duration: 22min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 03: Prompt verdict presentation and tool termination Summary

A failed evaluation shows one safe notice per hook and event. A prompt denial can end the turn while the first blocking hook keeps its reason. The handler admission gate stays closed. HTYP-05 remains open for execution and installation tests.

## Task commits and evidence

1. `f81d1a7a` added typed failures, the block marker and prompt labels. The failing test showed the command field instead of the prompt. The passing tests cover all nine causes and check the complete notice against private markers.
2. `cbd6fc02` passed the termination request to Pi. The failing adapter test received the expected denial without `terminate: true`. Both post-tool cases kept their output, structured content and original error state.
3. `b6f79073` preserved termination across mixed hooks and edit pairs. Both reversed-order tests lost the later termination request before the fix. Independent calls keep separate decisions, and identical failures across pairs appear once per edit.

## Verification

GSD accepted four failing TAP reports. Node v26.15.1 ran the following commands with exit 0 for each applicable pair. Each row names the test under `test/bridges/hooks/` and covers its matching source.

| Test | Runtime cases | Direct coverage |
| --- | ---: | --- |
| `exec-result.test.ts` | Compile only | Type-only module |
| `hook-labels.test.ts` | 76 | 100% |
| `event-adapters.test.ts` | 172 | 100% |
| `dispatch.test.ts` | 367 | 100% |

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test-path>` passed. The failing tests used `--test-isolation=none --test-reporter=tap` and a name filter.
- `npm run test:coverage:direct -- <test-path>` covered every line, branch and function of the runtime sources.
- `npm run typecheck` passed for each task. The first task passed its tests, coverage and type check again after the commit.
- `npm run fallow` passed after the dispatch change. Each task passed `fallow audit --base HEAD`, scoped pre-commit checks and the `npm run check:commit` hook.

The sandbox denied the existing HTTP fixture permission to bind 127.0.0.1. Its isolated rerun with loopback access passed. The tests used injected hook results and made no live model requests. The coordinator runs `npm run check` on the combined tree.

## Deviations from Plan

The mandatory repository hook requires passing tests. Each task kept its failing evidence locally and committed its passing tests with the implementation.

## Pending review

D-RG12-01 through D-RG12-05 and R1 through R9 await maintainer review. The mixed-hook precedence rule is local because the supplied probe did not measure it. Pi ends a multi-tool batch only when every tool result requests termination. Post-tool feedback cannot end the turn.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All eight source and test files and this summary exist. Git confirmed all three commits in the branch history. The diff passed `git diff --check`.
