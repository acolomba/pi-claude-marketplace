---
phase: 13-agent-hooks
plan: "11"
subsystem: hooks
tags: [agents, skills, info, list, pi-subagents]
requires:
  - phase: 13-08
    provides: Separate plugin and skill agent hook requirements on installed records
provides:
  - Installed list dependencies from the committed plugin and skill requirements
  - Info dependencies from the same inventory that supplies the component list
affects: [13-12, 13-16]
tech-stack:
  added: []
  patterns: [Private companion requirements, read-only inventory]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
    - test/orchestrators/plugin/info.test.ts
    - test/orchestrators/plugin/list-installed-row.test.ts
key-decisions:
  - "D-RG13-04 and R5 keep both source flags outside public rows. Current catalog files cannot add a staged requirement to an earlier record."
requirements-completed: [HTYP-06]
coverage:
  - id: D1
    description: Installed rows list the agents dependency once and preserve dependency order.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/list-installed-row.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Info distinguishes current and persisted inventory and leaves local state unchanged.
    requirement: HTYP-06
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/info.test.ts
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
    human_judgment: false
actuals:
  tokens: 5163
  tasks: 2
  commits: 2
plan_head_before: bebcad45af2d6e632d2fa371a1190796f972d760
plan_head_after: 5ae9a051b148564718f4a7442a702eeba89dd5a9
duration: 21min
completed: 2026-12-22
status: complete
---

# Phase 13 Plan 11: Agent hook requirements in list and info

List and info show the existing pi-subagents requirement once for either or both hook sources. A new declaration in the catalog leaves the installed requirement unchanged until the user restages the plugin.

## Task Commits

1. `9efe6dde` passes the saved record to `needsPiSubagents` when composing an installed row. User and project records retain the agents, MCP and workflow dependency order. Disabled and partially installed rows keep their existing marker policy.
2. `5ae9a051` carries the two flags beside the private fork count through fresh, cached, partially available and installed inventory. The public event and matcher rows, command options and output schema stay unchanged.

## Verification

Node v26.15.1 ran with isolated homes, installed dependencies and local fixtures. Neither command started a model call, delegation or external fetch. Both commits passed scoped fixers, Fallow audit against `bebcad45` and `npm run check:commit`.

- `node --import "$PWD/scripts/isolated-pi-home.mjs" --test` passed with the plan's file lists. The list tracer repeated its 52 tests, direct coverage and type checking after commit.
- List, info and the compatibility test passed 416 cases together. The catalog contract, parser and wire suites passed 82 cases and verified 354 states and 65,923 UTF-8 bytes.
- `npm run test:coverage:direct -- <paired test file>` passed with 100% line, branch and function coverage for both pairs. `npm run typecheck` and `npm run fallow` passed.
- The new info cases checked unchanged state bytes and refused transport creation. They covered missing and loaded companions, a cold installed Git source, earlier records, both materializable states and both local and cached trees. Real SessionStart mismatches and skipped skill hooks added no requirement.

## RED evidence

GSD accepted three assertion failures. The list row omitted agents before MCP and workflows for a stored project skill check. Info omitted the requirement for a saved skill with no cached copy. A fresh skill with no plugin hook also lacked the line.

## Deviations from Plan

The mandatory hook requires passing tests. Each task committed its tests and implementation together after recording the failures. Fallow flagged the shared seed function's complexity, so the new cases set the flags through the state API in their own setup.

An extra `--test-isolation=none` run of the catalog contract and wire suites together reused strict Pi mocks. This reproduced with just those unchanged files. All catalog checks passed with normal file isolation and when run separately.

## Pending Review

D-RG13-01 through D-RG13-04 await maintainer review. Until admission, typed fixtures use an optional `PluginInfoReader.resolvePlugin` dependency. Production continues to use `resolveStrict`. Plan 13-16 should check whether real parser fixtures can replace this override after 13-12. The coordinator owns shared state and the combined-tree `npm run check` gate.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

All four planned files and this summary exist. Both task commits are ancestors of HEAD. `git diff --check bebcad45 HEAD` passed.
