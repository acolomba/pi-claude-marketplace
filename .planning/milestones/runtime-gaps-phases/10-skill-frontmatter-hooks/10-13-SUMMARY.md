---
phase: 10-skill-frontmatter-hooks
plan: 13
subsystem: plugin-resolution
tags: [skills, hooks, cucumber, performance]
requires:
  - phase: 10-04
    provides: Shared skill discovery and frontmatter parsing
  - phase: 10-12
    provides: Skill hook lifetime scenarios
provides:
  - Consent for dropped skill hooks on install and update
  - Dropped skill hooks in plugin info
  - Catalog listing measurements
affects: [10-14, 10-15]
actuals:
  tokens: 5563
  tasks: 3
  commits: 2
plan_head_before: 862859273d5dda7dcd73db8ac6e63e8861954149
plan_head_after: a256bae17f21829b4cbe43aec54c7c8645f7d105
tech-stack:
  added: []
  patterns: [Shared discovery for resolution and staging]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
    - test/domain/skill-hooks-resolution.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/skill-discovery.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - test/domain/plugin-resolver.test.ts
    - test/orchestrators/plugin/info.test.ts
    - features/skill/hooks.feature
key-decisions:
  - "D-RG10-05 requires --partial when Pi drops a hook Claude Code would run from a skill."
patterns-established: []
requirements-completed: [FMRUN-06, FMRUN-08]
coverage:
  - id: D1
    description: Install requires consent for dropped skill hooks.
    requirement: FMRUN-06
    verification:
      - kind: unit
        ref: test/domain/skill-hooks-resolution.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Info lists dropped hooks, update holds the old version and unknown events allow installation.
    requirement: FMRUN-08
    verification:
      - kind: e2e
        ref: npm run test:cucumber:profile -- --profile adapter features/skill/hooks.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Compare list times on the same 200 plugins.
    verification:
      - kind: other
        ref: node --import ./scripts/isolated-pi-home.mjs tmp/time-list.mjs
        status: pass
    human_judgment: true
    rationale: The median exceeded twice the baseline. The maintainer must judge the cost.
duration: 40min
completed: 2026-12-21
status: complete
---

# Phase 10 Plan 13: Consent for dropped skill hooks Summary

**Pi now asks for `--partial` when it would drop a skill hook that Claude Code runs. Listing 2,000 skills took 3.55 times as long.**

## Performance

The worktree started at 2026-12-21T03:24:47Z. Verification finished at 2026-12-21T04:04:41Z. The three tasks took about 40 minutes and changed eight tracked files before this summary.

## Accomplishments

- The resolver checks the same skills that staging admits. It preserves plugin drops and records the unsupported hooks reason once. Skipped or unreadable skills add no reason.
- `info` lists dropped skill events even when the plugin stages no hooks of its own. An update that needs consent keeps the installed version. Unknown events allow installation.
- The benchmark compared both revisions against one local catalog.

## Task Commits

1. `fa69ad10` added resolution, unit tests and the install scenario.
2. `a256bae1` fixed the info breakdown and covered info, update and unknown events.
3. The benchmark changed no tracked files and had no task commit.

## Verification

Task 1 passed 373 unit tests, direct coverage at 100% for the resolver, discovery and skill hook resolution pairs, typecheck, lint, fallow, the features check and all 13 install scenario steps. Task 2 passed the features check, 29 adapter scenarios with 444 steps and 100% direct coverage for info.

| Mutation | First failing assertion |
| --- | --- |
| Disable the stage during install | “the results list these marketplaces and plugins” showed installed with no reason |
| Disable the stage during info | “the result has these fields” lost the dropped hook breakdown |
| Disable the stage during update | “the result lists these plugins” failed to show the held update |
| Remove the known-event filter | “the results list these marketplaces and plugins” failed for NotAnEvent |

The earlier executors restored the mutated files and checked them with `cmp` before the passing runs.

## List timing

Node v26.15.1 ran `loadPluginListPayload` three times per revision in one isolated Pi home. The project had one directory marketplace with 200 uninstalled plugins and 10 skills each. Five skills per plugin declared a single PreSkillShellCommand command hook. Catalog generation and registration were outside the timer.

| Revision | Runs (ms) | Median (ms) |
| --- | --- | ---: |
| 86285927 | 795.89, 641.71, 691.78 | 691.78 |
| a256bae1 | 2579.04, 2373.61, 2456.10 | 2456.10 |

All six runs returned 200 rows. Every plugin changed from available to partially available. After cleanup, the extension diff was empty, no worktree remained under `tmp/`, and no tracked file had changed.

## Decisions Made

Skill hooks stay in the skill record. The resolver adds no supported plugin hook component.

## Questionable decisions

- The median grew by 1,764.33 ms (3.55×), above the 2× review threshold. Discovery reads skill names, then resolution rereads the files. The benchmark does not isolate the cost of each read.
- Every plugin incurred a dropped hook. Catalogs with only supported hooks may have different costs.
- Type mismatches accumulate in `hookTypeMismatches` without requiring consent. Skill hooks have no separate matcher mismatch check.

## Deviations from Plan

**[Rule 1 - Bug]** Task 2 found that info omitted dropped events when no plugin hooks were staged. The fix in `orchestrators/plugin/info.ts` and its paired test shipped in `a256bae1`. The info scenario and direct coverage passed. One fix changed the breakdown only.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Issues Encountered

The measured slowdown needs maintainer review. No optimization was in scope.

## User Setup Required

None.

## Next Phase Readiness

Ready for 10-14 to revise install warnings. The orchestrator owns the full check. FMRUN-06 and FMRUN-08 stay open.

## Self-Check: PASSED

All eight files exist and both task commits are ancestors of HEAD.
