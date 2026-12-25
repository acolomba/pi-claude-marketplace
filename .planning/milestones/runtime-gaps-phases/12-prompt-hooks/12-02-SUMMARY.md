---
phase: 12-prompt-hooks
plan: "02"
subsystem: hooks
tags: [architecture, fallow, typescript, model-registry]
requires:
  - phase: 12-01
    provides: D-RG12-01 and the model registry constraint
provides:
  - A production-wide Fallow ban on direct pi-ai imports
  - A TypeScript syntax check for literal model package references
affects: [12-prompt-hooks, HTYP-05]
tech-stack:
  added: []
  patterns: [Fallow banned-import rule, TypeScript syntax tree walk]
key-files:
  created: [test/architecture/pi-ai-chokepoint.test.ts]
  modified: [rule-packs/architecture.json]
key-decisions:
  - "D-RG12-01 applies to all extension sources, including platform/pi-api.ts. The scripted provider stays in the development harness."
requirements-completed: []
actuals:
  tokens: 1638
  tasks: 2
  commits: 2
plan_head_before: 580acc35cb8f3c8cdc35e34a8ecb01e91d630c02
plan_head_after: 9b252160707fdf5c5baaeaf63b8bf02b462453d5
duration: 23min
completed: 2026-12-22
status: complete
---

# Phase 12 Plan 02: Model registry import checks Summary

The extension cannot import `@earendil-works/pi-ai` directly. The Fallow rule directs callers to `ExtensionContext.modelRegistry` through `platform/pi-api.ts`. The architecture suite catches literal dynamic loads that the rule misses.

## Task Commits

1. `13e258d8` added `pi-ai-chokepoint` with the package root and all eight fixed exports. No file has an exemption.
2. `9b252160` added four architecture cases. The scanner parses sources with the installed TypeScript parser. It reports the importer and exact package path. It ignores comments, ordinary string data and similarly named packages.

## Verification

Node v26.15.1 and Fallow 3.51.0 ran in the isolated worktree. All temporary edits to `platform/pi-api.ts` were restored. The checks read the fixtures as source. They ran no model calls and used no external services.

- Before the rule, the plan's export assertion failed because the rule was absent. After the change, the same assertion and `npm run fallow` exited 0, including the rerun at `13e258d8`.
- With one temporary static import at a time, `fallow dead-code --no-cache --fail-on-issues --format json --quiet` exited 1 and reported `architecture/pi-ai-chokepoint` for the package root, `/models` and `/providers/faux`. The installed Fallow also matched static re-exports and import types.
- With `void import("@earendil-works/pi-ai/providers/faux")` in the facade, Fallow exited 1 solely for `dev_dependencies_in_production`. Its policy list was empty. The new architecture test exited 1 with `extensions/pi-claude-marketplace/platform/pi-api.ts imports @earendil-works/pi-ai/providers/faux`. In-memory cases also covered import-equals, require, template literals and nested paths.
- After restoration, `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/architecture/pi-ai-chokepoint.test.ts test/architecture/peer-floor.test.ts` passed 15 tests, including a scan of 479 extension TypeScript files. `npm run typecheck` and `npm run fallow` exited 0 on the inputs committed in `9b252160`.
- Both scoped pre-commit checks, both `npm run check:commit` hooks and `git diff --check 580acc35..9b252160` passed. Neither change has a production source pair. Both `check:commit` and `check` run `test:unpaired`, which includes the architecture suite. The coordinator runs the combined-tree gate.

## TDD evidence

The initial nested import case failed its assertion because the scanner returned an empty list where the exact importer and module were expected. GSD returned `RED_EVIDENCE_OK` for the isolated TAP report. The report and assessment are in the ignored `.gsd/tdd-evidence/12-02/` directory.

## Deviations from Plan

The passing-test commit policy kept the initial failing test in local evidence. The second commit contains the scanner and its passing tests together. Static nested imports already triggered the Fallow rule, so the independent negative control used the nested dynamic import that the rule missed.

## Pending maintainer review

D-RG12-01 through D-RG12-05 and their rulings remain pending. HTYP-05 stays open for implementation and verification. These checks cover direct imports and literal module names. They do not resolve computed strings. The scripted provider remains in `features/lib/scripted-model/extension.ts`, and pi-ai remains a development dependency.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

Both implementation files and this summary exist. Both task commits are ancestors of HEAD.
