---
phase: 10-skill-frontmatter-hooks
plan: 11
subsystem: hooks
tags: [skills, reload, session, typescript]
requires:
  - phase: 10-10
    provides: Bounded registration of skill hooks
provides:
  - Session entries for skill starts, spent slots, removals and boundaries
  - Replay of matching staged skill hooks on reload
affects: [10-12, 10-15]
actuals:
  tokens: 12436
  tasks: 3
  commits: 3
  plan_head_before: 6f068b22e66646d054ea3efc279427c43274ab2b
  plan_head_after: bd339c61caf45fbf0f3ef4e31372bca053f9ebe9
tech-stack:
  added: []
  patterns: [Session branch replay in start order]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/skill-hooks-entry.ts
    - extensions/pi-claude-marketplace/edge/skill-hooks.ts
    - test/orchestrators/skill-hooks-entry.test.ts
    - test/edge/skill-hooks.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/skill-hooks.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/orchestrators/skill-hooks.test.ts
    - test/index.test.ts
    - features/skill/hooks.feature
key-decisions:
  - Close the record after any start since the last boundary, even if it ended.
patterns-established:
  - Compare the staged hooks digest before restoring spent slots.
requirements-completed: [FMRUN-06]
coverage:
  - id: D1
    description: Reload restores matching skill hooks.
    requirement: FMRUN-06
    verification:
      - kind: integration
        ref: "features/skill/hooks.feature#A skill's hooks stay active over a reload"
        status: pass
    human_judgment: false
  - id: D2
    description: Reload skips spent slots and ended starts.
    requirement: FMRUN-06
    verification:
      - kind: integration
        ref: "features/skill/hooks.feature#A spent once hook stays removed over a reload"
        status: pass
      - kind: unit
        ref: "test/orchestrators/skill-hooks.test.ts#an update ends a registered start once"
        status: pass
    human_judgment: false
  - id: D3
    description: Boundaries exclude prior sessions and replay checks each staged file and owner.
    requirement: FMRUN-06
    verification:
      - kind: unit
        ref: "npm run test:coverage:direct -- test/orchestrators/skill-hooks.test.ts"
        status: pass
    human_judgment: false
duration: 85 min
completed: 2026-12-20
status: complete
---

# Phase 10 Plan 11: Skill hook replay Summary

**Pi restores active skill hooks on reload and keeps spent once hooks inactive.**

## Performance

The first saved test evidence dates from 2026-12-20T19:56:55Z. Verification
finished at 2026-12-20T21:22:17Z. The estimated 85 minutes include gaps
between executors. Three tasks changed nine files.

## Accomplishments

- Reload reads the staged skill by path and checks its owner and hooks digest.
- A new start replaces the previous one. Replay skips spent slots and removals.
- Startup, new, resume and fork close prior starts. Replay refuses unsafe paths,
  malformed entries and files, untrusted projects, and missing or disabled owners.

## Task Commits

1. **Record and replay starts** - `a6d67342` (feat)
2. **Preserve spent slots and removals** - `2e79dc89` (feat)
3. **Close the record and test refusals** - `bd339c61` (feat)

## Files Created/Modified

The entry module validates and folds the branch. The session orchestrator
records changes and restores starts. The edge handler and index register
replay after the hooks bridge. Four paired tests and two scenarios cover them.

## Verification

- Task 1 initially registered the hook without appending its identity and digest.
  Disabling replay failed “Then the hooks record these runs” because the
  expected PreToolUse run was missing. After restoration, 113 focused tests
  passed and all four pairs reached 100% direct coverage.
- Task 2 initially returned an empty spent set instead of PreToolUse|1|2.
  Omitting spent slots from replay failed “Then the hooks record no runs”
  because the hook ran for `echo two`. Both mutations were restored and
  checked with `cmp -s`. All 18 adapter scenarios passed and both pairs
  reached 100% direct coverage.
- Task 3 failed five boundary assertions. Startup returned an empty list
  after two starts instead of appending one boundary. GSD returned
  RED_EVIDENCE_OK for that assertion. All 60 tests then passed under the
  isolated Pi home. Direct coverage reached 100%. Typecheck, Fallow and
  the commit hook passed on Node v26.15.1.
- The orchestrator owns the combined-tree `npm run check`.

## Decisions Made

The boundary check looks for any start after the last boundary, including
one that a later removal ended. A branch with only a removal needs no write.

## Questionable decisions

The digest sorts object keys and preserves array order. A removed entry
without a skill ends all starts of that plugin. Replay remembers refused
starts so a later plugin drop can end them. It appends nothing. An old
extension whose late append fails logs the failure and loses that change.
Another process's changes are visible only through current plugin state
and the staged digest. The session now supplies the starter directly.

## Deviations from Plan

The project requires one passing commit per task and forbids plan numbers
in titles. The executors kept the failing evidence separately. The subject
search found no matching commits, so the worktree ledger and Git ancestry
identify the three commits. The parent owns the decisions scratchpad.

## Issues Encountered

The default TAP reporter showed only a file failure. Running the same
isolated tests with `--test-isolation=none` exposed the assertions.
The linked cache needed write access. Two spacing errors caught by the
first commit hook were fixed before retrying.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 10-12 lifetime scenarios. FMRUN-06 remains open across the phase.

## Self-Check: PASSED

All nine files exist and all three task commits are ancestors of HEAD.
