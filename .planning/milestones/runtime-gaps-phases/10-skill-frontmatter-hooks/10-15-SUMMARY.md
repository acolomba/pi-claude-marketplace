---
phase: 10-skill-frontmatter-hooks
plan: 15
subsystem: documentation
tags: [skills, hooks, frontmatter, compatibility]
requires:
  - phase: 10-skill-frontmatter-hooks
    provides: Skill hook routing, replay, resolution and install diagnostics through 10-14
provides:
  - Claude Code evidence and scenario references for skill hooks
  - Five decisions pending review and updated module maps
affects: [FMRUN-06, FMRUN-08, HSRC-06]
actuals:
  tokens: 82297
  tasks: 3
  commits: 3
  plan_head_before: c63ae015543f318459310fb9aee9d94c6a06852e
  plan_head_after: 8bffb78e3fd1eb81c763df1bec188c00f8871dcc
tech-stack:
  added: []
  patterns: [Scenario title citations]
key-files:
  created: [docs/research/claude-skill-hooks.md]
  modified:
    - docs/hooks-compatibility.md
    - docs/skills-commands-compatibility.md
    - docs/research/parity-gaps/skills-commands.md
    - docs/env-vars.md
    - .planning/PROJECT.md
    - .planning/REQUIREMENTS.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
key-decisions:
  - D-RG10-01 through D-RG10-05 await maintainer review.
patterns-established: []
requirements-completed: [FMRUN-06, FMRUN-08]
coverage:
  - id: D1
    description: Hooks page and upstream evidence include limits and unverified cases
    requirement: FMRUN-06
    verification:
      - {kind: other, ref: "10-15-PLAN.md task 1 documentation and citation checks", status: pass}
    human_judgment: false
  - id: D2
    description: Skills, parity and environment pages distinguish skill hooks from command fields
    requirement: FMRUN-08
    verification:
      - {kind: other, ref: "10-15-PLAN.md task 2 checks and 29 scenario title references", status: pass}
    human_judgment: false
  - id: D3
    description: Decisions, amendments, requirement wording and module maps
    requirement: FMRUN-06
    verification:
      - {kind: other, ref: "10-15-PLAN.md task 3 checks excluding the parent-owned roadmap criterion", status: pass}
    human_judgment: true
    rationale: The maintainer must review the autonomous decisions and the measured list cost.
duration: 19 min
completed: 2026-12-21
status: complete
---

# Phase 10 Plan 15: Skill frontmatter hooks summary

**The compatibility pages explain when skill hooks start, what survives reload and why a plugin may require `--partial`.**

## Performance

- Started 2026-12-21T05:33:43Z (worktree creation, approximate plan start)
- Completed 2026-12-21T05:52:49Z
- 19 minutes, three tasks, nine files

## Accomplishments

- Recorded Claude Code 2.1.348 evidence and the Pi limits, upgrade instructions and unverified behavior.
- Linked all 29 skill hook scenarios, closed SKILL-12 and documented the plugin data restriction.
- Recorded five decisions and six amendments. FMRUN-06 now names typed starts and model reads. Both requirement checkboxes remain open.

## Task Commits

1. `e02664a9` documented the upstream evidence and hook behavior.
2. `bc9fb53b` aligned the skills, parity and environment pages.
3. `8bffb78e` updated the decisions, requirement and codebase maps.

## Files Created/Modified

The evidence file and four public pages listed above describe behavior. The four planning files record the decisions and trace the implementation from discovery through replay.

## Decisions Made

D-RG10-01 through D-RG10-05 cover starts, lifetime, routing, warnings and partial installation. The 2,000-skill benchmark in 10-13 measured a median increase from 691.78 ms to 2,456.10 ms for `list` (3.55×).

## Questionable decisions

- The two Skill hooks sections follow Hook sources and the skill-read fill respectively. The environment table uses ※ for the skill exception.
- D-RG10-05 amends D-CF1-05, D-CF2-08, D-RG5-06, D-RG6-07 and D-RG7-07. D-RG10-03 qualifies D-CF5-17. D-CF3-09 covers commands alone and still applies.

## Deviations from Plan

The parent reserved the roadmap edit and criterion 2 check, the scratchpad and the combined gate. The executor left shared files untouched.

## Verification

The documentation gates passed before and after the records commit within the assigned scope. Task 1 checked 334 citations. The final pages have 366 valid Scenario or Scenario Outline citations. Task 2 rejected a mutation from `features/skill/hooks.feature:7` to line 8, a Given step. The record checks found five decisions, the open FMRUN-06 wording and both overlay references. Changelog and version files were unchanged. The task hooks passed. No runtime tests ran in this documentation plan.

## Issues Encountered

The earlier notes file was absent. The previous commits, dispatch results and repeated gates supplied the evidence.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

After merge the parent must update and check Phase 10 roadmap criterion 2 and run `npm run check` on the combined tree.

## Self-Check: PASSED

The evidence file exists and all three task commits are ancestors of HEAD.
