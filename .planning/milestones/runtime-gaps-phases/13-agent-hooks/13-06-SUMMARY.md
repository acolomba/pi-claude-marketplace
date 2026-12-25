---
phase: 13-agent-hooks
plan: "06"
subsystem: hooks
tags: [agents, skills, resolver, pi-subagents]
requires:
  - phase: 13-01
    provides: Agent hook declarations and typed configuration
provides:
  - Independent agentHook and skillAgentHook facts for materializable plugins
  - Optional flags argument for needsPiSubagents
affects: [13-08, 13-10, 13-12]
tech-stack:
  added: []
  patterns: [Detect retained hooks before projection, omit absent flags]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/pi-subagents-need.ts
    - extensions/pi-claude-marketplace/domain/hooks-resolution.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/domain/resolver-types.ts
    - extensions/pi-claude-marketplace/domain/skill-hooks-resolution.ts
    - test/domain/components/hooks/pi-subagents-need.test.ts
    - test/domain/hooks-resolution.test.ts
    - test/domain/plugin-resolver.test.ts
    - test/domain/resolver-types.test.ts
    - test/domain/skill-hooks-resolution.test.ts
key-decisions:
  - "D-RG13-04 and R5 keep the plugin and skill requirements separate because each source can commit independently."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: Retained handlers contribute independently, even with identical event and matcher summaries.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/domain/components/hooks/pi-subagents-need.test.ts
        status: pass
      - kind: unit
        ref: test/domain/hooks-resolution.test.ts
        status: pass
      - kind: unit
        ref: test/domain/skill-hooks-resolution.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Only materializable variants accept positive flags and rejected declarations add no requirement.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/domain/resolver-types.test.ts
        status: pass
      - kind: unit
        ref: test/domain/plugin-resolver.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 4235
  tasks: 3
  commits: 3
plan_head_before: 5d978462dcd276bca3242540de0d29292f637fe0
plan_head_after: b3c3fdd59ec23632100c6450a02e80f99b6a8fc8
duration: 21min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 06: Agent hook requirements in plugin resolution

The resolver tracks plugin and skill agent hooks separately before it reduces each group to an event and matcher. An installable or partially available result can carry `agentHook?: true` and `skillAgentHook?: true`. A missing key means the source has no retained agent hook.

## Task Commits

1. `ebffb55f` added the supported handler check and the optional fourth argument to `needsPiSubagents(agentCount, entries, forkCount, flags?)`. Existing three-argument calls and fork counts keep their meaning.
2. `702359d6` records a skill flag after discovery and filtering by `readSkillHooks`. An ordinary skill cannot clear a previous flag. HTTP host reporting and consent diagnostics remain intact.
3. `b3c3fdd5` projects the two keys from `HooksResolution.agentHookFlags` onto materializable results. The wrapper stays internal. Unavailable results and command output have no new fields.

## Verification

Node v26.15.1 used installed dependencies, isolated homes and offline fixtures. Every planned check exited 0. All three commits passed the scoped fixers, Fallow audit against `5d978462` and `npm run check:commit`.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed with each task's listed files. The first task repeated its tests, direct coverage and type checks after commit. All five test files together passed 374 tests with `--test-isolation=none`.
- `npm run test:coverage:direct -- <paired test file>` passed on all five pairs with 100% direct coverage of lines, branches and functions. `npm run typecheck` and `npm run fallow` passed.
- Typed supported groups exercised both flags with and without previous requirements. Real parsed mismatches, malformed skills and excluded events left the flags absent. Type checks reject false keys and new fields on unavailable results.

## RED evidence

GSD accepted the three assertion failures. A retained plugin agent check first returned false for the companion requirement. The skill test first saw the plugin key where it expected the skill key. A temporary projection from a dropped agent mismatch made the real resolver test fail on an unexpected key. Removing that projection restored the passing result.

## Deviations from Plan

Each task committed tests and implementation together after recording the failure because the repository requires passing commit hooks. The classifier stays closed until 13-12 as planned.

## Pending Review

Maintainer review of D-RG13-01 through D-RG13-04 remains open. Plan 13-08 owns persistence by source. Plan 13-10 owns command readers and 13-12 owns admission and real positive parse fixtures. The coordinator handles shared records and the combined-tree `npm run check` gate.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All ten planned files and this summary exist. All three task commits are ancestors of HEAD. `git diff --check 5d978462 HEAD` passed.
