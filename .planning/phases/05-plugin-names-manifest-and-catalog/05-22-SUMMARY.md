---
phase: 05-plugin-names-manifest-and-catalog
plan: "22"
subsystem: plugin
tags: [optional-dependencies, install, cucumber]
requires:
  - phase: 05-21
    provides: Release selection and notes for dependencies
provides:
  - Direct install of optional plugins from the installed manifest in one round
affects: [05-23, prune, import, reconcile]
actuals:
  tokens: 584879
  basis: touched
  tasks: 1
  commits: 1
  plan_head_before: c0d62950d43b5b42099a47c4fff5958075d0c1c2
  plan_head_after: 564b325346fc5d23cb69836959041acf83af8f75
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts
    - test/orchestrators/plugin/optional-dependencies.test.ts
    - features/plugin/optional-dependencies.feature
  modified:
    - extensions/pi-claude-marketplace/domain/dependencies.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
tech-stack:
  added: []
  patterns: [Injected missing dependency operation after the parent transaction]
key-decisions: []
patterns-established: [Optional install failures leave the parent installed]
requirements-completed: []
coverage:
  - id: D1
    description: Direct install reads the installed manifest and installs listed plugins separately
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/optional-dependencies.feature:11"
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/optional-dependencies.test.ts
        status: pass
    human_judgment: false
duration: 33min
completed: 2026-12-29
status: blocked
---

# Phase 05 Plan 22: Optional dependencies (blocked)

**Direct installs can bring an optional plugin after the parent transaction commits. The import and reconcile changes remain uncommitted in this worktree.**

## Performance

Started at 2026-12-29T02:17:13Z and paused at 2026-12-29T02:50:03Z after 33 minutes. One of three tasks completed. The first commit changed 20 files. Task 2 has 39 unstaged files.

## Accomplishments

- Direct installation reads optional listings from the installed copy, installs missing entries separately and reports their results in the cascade.

## Task Commits

1. `564b32534` feat: install the optional dependencies of a plugin

## Self-Check: FAILED

The three new files exist, Git confirms the task commit is an ancestor and the coverage classifier passed D1 with zero errors. The subject-based evaluation scope returned no matches for the required conventional subject. The JSON reset timeout blocks completion.

## Files Created/Modified

The new module and its paired tests cover grouping by plugin key, permissions, failures and diagnostics. The manifest reader, dependency index and install ledger connect it to direct installs and promotion. The feature exercises local marketplaces.

## Verification

Task 1 initially failed because the helper row was missing. The automated check and tracer rerun passed typechecking, direct coverage, architecture checks and 56 adapter scenarios each. The five acceptance counts were 1, 1, 1, 5 and 1. The commit hook passed.

Task 2 initially failed 12 of 14 examples. Missing plugins, unsatisfied ranges, forbidden marketplaces and incompatible engines gave a generic dependency failure. The config opt-out lacked a note, nested installs stopped early, the default-off plugin landed enabled and an off prerequisite did not prevent installation. Apply, import and reset lacked optional rows. Import also lacked the settings opt-out note. The earlier release example already passed, so temporarily disconnecting the optional step reproduced the missing library row. The connection was restored. All 14 examples then passed.

The second task's typecheck, direct coverage and four architecture tests passed. Its acceptance counts were 4, 1, 1, 1 and 12. The lifecycle policy test remains unchanged. The feature gate passed 4055 scenarios and 852 definitions. The combined adapter check passed 138 of 139 scenarios twice. See the blocker below.

## Callers and test repairs

- The install flow composes the missing dependency operation and injects it into the ledger. The transaction and promotion paths call the optional step after saving. The results and cascade messaging modules include its rows.
- The optional step calls `readRecordOptionalDependencies`, which calls `readInstalledCopyOptional`, which uses `parseOptionalDependencies`. The required read shares the installed copy boundary. The manifest agreement test registers the new reader.
- Import planning, install outcomes and apply use the same operation in the working tree. Import mocks now match the standing callback. Apply tests exercise a malformed skill with two notifications, explicit versus optional installs and declined notes. The ledger tests check the disabled hooks bucket, cleanup failure and marketplace refusal reason. The marker policy and message fixtures cover the new row variants.

## Interfaces for continuation

In the working tree, `installOptionalDependencies(args: OptionalDependencyArgs): Promise<OptionalDependencyRows>` takes parent keys, the injected missing dependency install, shared options without marketplace, plugin, ranges, requiredBy, declarers, requirers or optional, plus optional standing and declaredOffFollows. Standing returns own, off or undefined for a key. The result always carries rows, declined, postCommitWarnings, mcpConfigNotices and stagingDiagnostics. Optional rows admit installed, partially installed, disabled, skipped and failed results.

`leftOutNote(declined, declarer?)` returns a string or undefined. `withRowNote(row, note)` preserves the row type. `noteCause(...notes)` chains defined notes in order. Task 3 has yet to add `buildOptionalHolderIndex`, four catalog states and the decision row. No all-pairs hook has run.

## Decisions Made

D-CPL5-07 still awaits the maintainer's review. The plan confines optional holders to orphan sweeps. The next plan owns updates, enable and remembering declined plugins. The full plan path returned no ready requirements for PMNF-03.

## Deviations from Plan

[Rule 3 - Blocker] Task 2 could not clear the existing JSON reset scenario. The executor stopped before the second commit. No deadlines or shared orchestration records changed.

## Issues Encountered

[Node Repair - RETRY] The JSON reset process exceeded 25000 ms with parallelism 3 on Node 26. A rerun and isolated runs on Node 26 and Node 22.22.2 timed out at the same step in features/plugin/reset.feature:333. No assertion result was available. The failure's cause remains unconfirmed.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced.

## User Setup Required

None.

## Next Phase Readiness

Resume Task 2 in this worktree after the orchestrator decides how to handle the timeout. Rerun verification and the normal commit hook. Task 3 and final verification remain outstanding. Do not merge this partial execution.
