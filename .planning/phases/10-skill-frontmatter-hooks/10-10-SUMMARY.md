---
phase: 10-skill-frontmatter-hooks
plan: 10
subsystem: hooks
tags: [skills, frontmatter, limits]
requires:
  - phase: 10-09
    provides: Runtime skill shares and spent hook slots
provides:
  - Per-plugin registration limits for skill hooks in each runtime
  - Tests for exact limits and refusal one unit over
affects: [10-11, 10-15]
actuals:
  tokens: 4407
  tasks: 2
  commits: 2
  plan_head_before: 1033cbe0eb9fae750b8694fa3b652756b3c81c7f
  plan_head_after: e7bd1a3e97a99c9aa16c9549f75b119cabf012a8
tech-stack:
  added: []
  patterns: [Store raw counts alongside parsed skill shares]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/skill-hooks.ts
    - extensions/pi-claude-marketplace/bridges/hooks/routing-state.ts
    - extensions/pi-claude-marketplace/bridges/hooks/skill-hook-overlay.ts
    - test/domain/skill-hooks.test.ts
    - test/bridges/hooks/skill-hook-overlay.test.ts
    - test/bridges/hooks/runtime.test.ts
    - features/skill/hooks.feature
    - features/step_definitions/skill/frontmatter-hooks.steps.ts
key-decisions:
  - Count JavaScript string length once per handler under a matcher.
patterns-established:
  - Sum other active shares of the same scope, marketplace and plugin at registration.
requirements-completed: [FMRUN-06]
coverage:
  - id: D1
    description: Count known events and refuse an entire skill above either plugin limit.
    requirement: FMRUN-06
    verification:
      - kind: integration
        ref: npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature
        status: pass
      - kind: unit
        ref: test/bridges/hooks/skill-hook-overlay.test.ts#storeSkillHooks
        status: pass
    human_judgment: false
  - id: D2
    description: Accept both exact limits, refuse one more and count a shared matcher per hook.
    requirement: FMRUN-06
    verification:
      - kind: unit
        ref: npm run test:coverage:direct -- test/domain/skill-hooks.test.ts
        status: pass
      - kind: unit
        ref: npm run test:coverage:direct -- test/bridges/hooks/skill-hook-overlay.test.ts
        status: pass
    human_judgment: false
duration: 37 min
completed: 2026-12-20
status: complete
---

# Phase 10 Plan 10: Skill hook limits Summary

**Each plugin can register up to 1,024 skill hooks and 16,384 matcher characters per runtime. A start above either limit registers none of that skill's hooks.**

## Performance

The worktree sentinel dates the start to approximately 2026-12-20T18:48:53Z.
Verification finished at 2026-12-20T19:26:17Z, about 37 minutes later including
the pause between executors. The two tasks changed eight files.

## Accomplishments

- The overlay counts handlers for every known event, including the four that cannot run from a skill. It ignores unknown events and inherited fields. A refused start supplies the starter with one reason to log.
- Five tests cover both exact limits, a second skill adding one hook or one matcher character, and three handlers sharing a ten-character matcher for a total of 30.

## Task Commits

1. Task 1 applied the limits and added the scenario in `fe8427cd`.
2. Task 2 pinned both boundaries in `e7bd1a3e`.

## Files Created/Modified

The domain counts raw hooks. Routing state holds each share's counts and the
overlay checks the sum. The domain and overlay tests cover those rules. The
runtime fixture includes counts. The feature and step module exercise a long
matcher through a typed skill start.

## Verification

Task 1's initial restart test failed because the 16,385-character matcher
registered one handler. With the refusal disabled, the scenario failed at
`Then the hooks record these runs:`. Both `wide` and `small` ran. Only
`small` should run. After restoration, Task 1 reported 16 passing adapter
scenarios, 53 passing focused tests, full direct coverage, and passing
typecheck, Fallow and feature checks.

Task 2 passed all 58 focused tests with an isolated Pi home. Both pairs
reached 100% line, function and branch coverage. The commit hook passed.
The hook count has unit coverage only. The orchestrator runs the full check.

## Decisions Made

The overlay checks the shares it owns. Dropping a plugin frees its counts.
A fresh runtime starts at zero.

## Questionable decisions

The limits come from Claude Code documentation. The upstream probe did
not verify enforcement or how Claude Code counts characters. JavaScript
string length counts UTF-16 code units. A restart removes the old share
before the check, so a refusal leaves the skill with no active hooks.

## Deviations from Plan

Task 1 also updated the required counts in the runtime test fixture
(`fe8427cd`, Rule 3). Typecheck passed. Task 2 needed no production edits.
The repository requires descriptive commit scopes, so the GSD subject
search found no numbered commits. The worktree ledger and Git ancestry
identify both commits.

## Issues Encountered

The initial Task 2 fixtures used an unknown tool matcher that the parser
dropped before registration. Using a Bash alternative and a one-character
wildcard exercised both comparisons without changing production code.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 10-11 to replay starts in order after reload. FMRUN-06 remains
open across the phase. Install warnings still await 10-14.

## Self-Check: PASSED

All eight files exist and both commits are ancestors of HEAD.
