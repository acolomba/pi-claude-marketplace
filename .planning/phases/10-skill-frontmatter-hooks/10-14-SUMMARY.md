---
phase: 10-skill-frontmatter-hooks
plan: 14
subsystem: skills
tags: [hooks, frontmatter, cucumber]
requires:
  - phase: 10-04
    provides: Shared skill discovery and frontmatter parsing
  - phase: 10-13
    provides: Resolution of unsupported skill hooks
provides:
  - Install notes for skipped events and invalid skill hooks
  - Regression coverage for typed skill effort with invalid hooks
affects: [10-15]
actuals:
  tokens: 7027
  tasks: 2
  commits: 2
plan_head_before: f43fa3cc1fea9a5d796ca4f414fed18915031cee
plan_head_after: c664fa88d145b206a189577f62b103ea02868e01
tech-stack:
  added: []
  patterns: [Shared event filtering at install and start]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/skill-hooks.ts
    - extensions/pi-claude-marketplace/domain/invocation-frontmatter.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - extensions/pi-claude-marketplace/bridges/commands/staged-command.ts
    - test/domain/skill-hooks.test.ts
    - test/domain/invocation-frontmatter.test.ts
    - features/skill/frontmatter.feature
    - features/skill/run-effort.feature
key-decisions:
  - The parser's reason takes precedence over the list of skipped events.
patterns-established: []
requirements-completed: [FMRUN-08]
coverage:
  - id: D1
    description: Only commands list hooks as dropped. Skills name skipped events.
    requirement: FMRUN-08
    verification:
      - kind: integration
        ref: npm run test:cucumber:profile -- --profile adapter features/skill/frontmatter.feature features/slash-command/frontmatter.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Invalid skill hooks give one reason and preserve typed effort.
    requirement: FMRUN-08
    verification:
      - kind: integration
        ref: npm run test:cucumber:profile -- --profile adapter features/skill/frontmatter.feature features/skill/run-effort.feature features/skill/hooks.feature
        status: pass
      - kind: unit
        ref: npm run test:coverage:direct -- test/domain/invocation-frontmatter.test.ts
        status: pass
    human_judgment: false
duration: 43 min
completed: 2026-12-21
status: complete
---

# Phase 10 Plan 14: Skill hook install notes Summary

**Install names skipped skill hooks or explains why parsing failed. A typed skill keeps its effort even when its hooks are invalid.**

## Performance

The plan covered two tasks and eight files in approximately 43 minutes. The start estimate uses the worktree base time (2026-12-21T04:28:10Z). Task 2 began at 05:01:21 UTC. Verification finished at 05:11 UTC.

## Accomplishments

- The skill and command bridges pass their kind explicitly. Only commands list hooks as dropped. Install and start share the same event filter.
- Invalid skill hooks produce one note without degrading the plugin. Both calls of the typed run use high effort.

## Task Commits

1. `60be7b5f` added the shared filter, split the install notes by kind and covered skipped events.
2. `c664fa88` added inline parser reasons and covered invalid values, line order, repeated reads and typed effort.

## Decisions Made

D-RG10-04 and D-RG10-05 govern the notes. The extension keeps other run settings even where Claude Code drops allowed-tools with invalid hooks.

## Questionable decisions

- One line lists events in key order. It quotes only unknown names and shows up to ten names before the remaining count.
- An explicit null gets a reason. An absent key and an empty mapping stay silent. If a runnable event is malformed, the parser's reason replaces the skipped-event list.

## Verification

- Before the fix, string, list and null inputs lacked the reason. A malformed PreToolUse beside Notification reported the skipped event instead of the array error.
- Removing the event warning in Task 1 failed `Then the command reports these results` per the dispatch. Suppressing the parser reason in Task 2 failed the same step because `[watch] hooks: must be object` was missing.
- Dropping the typed settings for string hooks failed `Then the model calls run at these thinking levels`. Both calls used medium instead of high. Each mutation was restored and checked with `cmp -s`.
- All 184 focused tests passed. All four source pairs reached 100% direct coverage. Typecheck, ESLint, Fallow, feature validation and 302 documentation citations passed. The four affected adapter files passed together (80 scenarios, 1,061 steps). The two post-commit runs passed 35 and 72 scenarios respectively, with overlapping frontmatter coverage.
- The orchestrator owns the full check.

## Deviations from Plan

The ten-name test shipped in Task 1. Task 1 notes were absent, so the dispatch and commit supplied the earlier results. Project commit titles omit plan numbers. GSD's subject search returned no matches before the summary existed. The worktree ledger and ancestry checks confirmed both commits.

## Issues Encountered

The sandbox denied the local test server a loopback socket. The isolated reruns reached the intended assertions.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 10-15. Phase 17 owns the remaining FMRUN-08 work.

## Self-Check: PASSED

Both task commits are ancestors of HEAD. All eight changed files exist.
