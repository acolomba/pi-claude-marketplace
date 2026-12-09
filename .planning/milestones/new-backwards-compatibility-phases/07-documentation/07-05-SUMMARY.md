---
phase: 07-documentation
plan: 05
subsystem: documentation
tags: [codebase-map, eslint, legacy-fence, rule-pack]
requires: []
provides:
  - "Codebase maps without the removed migration console rule, with the local/no-legacy-name fence and its limits"
affects:
  - .planning/codebase/STACK.md
  - .planning/codebase/CONVENTIONS.md
  - .planning/codebase/CONCERNS.md
  - .planning/codebase/TESTING.md
  - .planning/codebase/INTEGRATIONS.md
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/codebase/STACK.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/CONCERNS.md
    - .planning/codebase/TESTING.md
    - .planning/codebase/INTEGRATIONS.md
decisions:
  - "The fence's limits entry in CONCERNS.md describes the index-form bypass without naming the removed module path, so the plan's own retired-name gate stays at 0"
metrics:
  duration: 15min
  completed: 2026-12-07
status: complete
requirements: [DOC-03]
actuals:
  tokens: 6000
  tasks: 3
  commits: 1
plan_head_before: 3f8fb2dcb6d416641ad9f409976078d84c95eb6c
plan_head_after: 86d43cb5
---

# Phase 7 Plan 05: Codebase Map Update Summary

The five codebase maps now list the rule pack with `debug-log-console-error-only` as the one console companion rule, describe the `local/no-legacy-name` fence (RMV-07) with its exempt files and accepted limits, name `mcp-adapter.json` as the written MCP file with `mcp.json` rewritten only by reset, and give `/claude:plugin reset` as the fix of the apply concern.

## What changed

- STACK.md: rule list without `migrate-console-warn-only`; the `eslint` bullet names the fence; the `write-file-atomic` bullet lists `state.json`, `mcp-adapter.json`, `agents-index.json`, plus reset's `mcp.json` rewrite (RST-05).
- CONVENTIONS.md: `no-console` points at IL-2 and OBS-01; one companion rule; Logging names one console call; a new key-rule bullet for `local/no-legacy-name`; the "gate's run over the real tree" bullet includes the fence.
- CONCERNS.md: rule-pack gaps list without the removed rule; a new Tech Debt entry for the fence's closed lists (IN-02, accepted); the apply concern has a Fix approach line naming reset (D-NBC-01).
- TESTING.md: a bullet under Architecture Tests saying the fence is an ESLint rule and naming the seven exempt test files.
- INTEGRATIONS.md: Key files list `mcp-adapter.json` and reset's `mcp.json`.
- All five: both date stamps set to 2026-12-07.

## Gate results

| Gate | Start | End |
|------|-------|-----|
| retired names in STACK / CONVENTIONS / CONCERNS | 1 / 4 / 1 | 0 / 0 / 0 |
| `call except two` in CONVENTIONS | 1 | 0 |
| `no-legacy-name` in STACK / CONVENTIONS / CONCERNS / TESTING | 0 / 0 / 0 / 0 | 1 / 2 / 1 / 1 |
| `reset` in the apply concern | 0 | 1 |
| `mcp-adapter.json` in INTEGRATIONS / STACK write-file-atomic bullet | 0 / 0 | 1 / 1 |
| `2026-11-30` across five files | 10 | 0 |
| today's date across five files | 0 | 10 |
| pre-commit on the five files | - | exit 0 |

## Deviations from Plan

None - plan executed exactly as written. One wording adjustment: the first draft of the CONCERNS limits entry used `persistence/migrate/index.ts` as the index-form example, which tripped the plan's retired-name gate; it now describes the form without the path.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- The five modified files exist and hold the edits (gates above).
- Commit 86d43cb5 is on HEAD.
