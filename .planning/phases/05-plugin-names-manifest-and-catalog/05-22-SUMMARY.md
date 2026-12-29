---
phase: 05-plugin-names-manifest-and-catalog
plan: "22"
subsystem: plugin
tags: [optional-dependencies, install, import, reconcile, prune]
requires:
  - phase: 05-21
    provides: Release selection and notes for dependencies
provides:
  - Optional installs after a successful plugin transaction
  - Optional dependency rows and opt-out notes across import, apply and reset
  - Optional holders for prune and uninstall --prune
affects: [05-23, PMNF-03]
actuals:
  tokens: 616370
  basis: touched
  tasks: 3
  commits: 4
  plan_head_before: c0d62950d43b5b42099a47c4fff5958075d0c1c2
  plan_head_after: 1453d455cc3d1752b4ccd69fa78bcfab2c4d23cb
tech-stack:
  added: []
  patterns: [Post-commit dependency installation, separate optional holder index]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/optional-dependencies.ts
    - test/orchestrators/plugin/optional-dependencies.test.ts
    - features/plugin/optional-dependencies.feature
  modified:
    - extensions/pi-claude-marketplace/domain/dependencies.ts
    - extensions/pi-claude-marketplace/domain/dependency-orphans.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-index.ts
    - extensions/pi-claude-marketplace/orchestrators/import/execute.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - docs/dependency-resolution.md
    - docs/output-catalog.md
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-07 follows optional listings from installed copies and counts holders only for pruning. Maintainer review pending."
patterns-established: [Install each optional plugin in its own transaction after releasing the parent lock]
requirements-completed: []
coverage:
  - id: D1
    description: Direct installs and promotion follow optional listings after saving the parent
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/optional-dependencies.feature:11"
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/install-flow-ledger.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Import, apply and reset preserve choices and report optional outcomes
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/optional-dependencies.feature:269"
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/apply.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Prune respects optional holders while pending and disable ignore them
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: "features/plugin/optional-dependencies.feature:430"
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/uninstall.test.ts
        status: pass
      - kind: other
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
    human_judgment: false
duration: 67min
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 22: Optional dependencies summary

**Pi installs optional plugins independently, explains skips and keeps each dependency while an installed plugin still lists it.**

## Performance

Started 2026-12-29T02:17:13Z. Completed 2026-12-29T03:24:40Z after 67 minutes including the checkpoint. Three tasks changed 67 files excluding this summary. The ledger counts the checkpoint commit alongside the three task commits.

## Accomplishments

- Direct installs and promotions read `optionalDependencies` from the installed manifest. A failure leaves the parent installed.
- Import, apply and the reset rebuild follow nested listings, respect named installs and opt-outs, and report disabled or skipped dependencies.
- Prune and uninstall with `--prune` include optional holders, even disabled ones. Optional listings alone never cause pending changes or cascading disables. Four output examples document these results.

## Task Commits

1. `564b32534` feat: install the optional dependencies of a plugin
2. `d5f8f856b` feat: bring optional dependencies with import, apply, and reset
3. `1453d455c` feat: keep the optional dependencies that a plugin lists

The checkpoint at `154616fbf` recorded the JSON reset timeout. This summary supersedes it.

## Files Created/Modified

The new module, paired tests and feature cover the optional install loop. The manifest and ledger modules handle parsing, staging and reporting. The orphan index, prune and uninstall modules protect listed plugins. Updated the catalog and fixtures, dependency guide, changelog, decision row and codebase maps.

## Scenario evidence

| Scenario | Failure observed before the change |
| --- | --- |
| Install with helper | The helper row was missing. |
| Missing plugin, impossible range, forbidden marketplace | All three examples gave a generic dependency failure instead of the specific reason. |
| Config turns helper off | The helper installed and the opt-out note was absent. |
| Optional dependencies of dependencies | The later round was missing. |
| Default off | The plugin landed enabled. |
| Disabled required child | The optional plugin did not skip as required. |
| Incompatible engines | The skip lacked the engine reason. |
| Earlier compatible release | Already passed after Task 1. Disconnecting the optional step temporarily removed the library row and release note. |
| Apply | The optional install row was absent. |
| Import | The helper was absent. |
| Import with helper off | The settings opt-out note was missing. |
| Reset | The rebuilt scope lost the helper. |
| Prune then uninstall | The first prune returned a removal cascade instead of `prune-empty`. |
| Missing optional plugin | Initially passed. Temporarily routing required reads through the optional reader made pending report a cascade. |
| Disabled optional plugin | Initially passed. The same temporary change made disable report an error. |

Both temporary changes were removed before implementation. The feature grew from 1 to 12 to 15 scenario headings, with 17 examples in the final version.

## Callers and test repairs

- `operations` calls `createInstallPlugin` and `createPrunePlugin`. The install flow builds `createInstallLedgerPlugin` and injects the missing dependency operation. The ledger calls `promotedRowOutcome`, `optionalDependenciesMember` and `composeCascadeMemberRows`. Install results also compose member rows.
- The ledger and apply call `installOptionalDependencies`. Its reader calls `readRecordOptionalDependencies`, then `readInstalledCopyOptional` and `parseOptionalDependencies`. The required and optional readers share the installed copy boundary.
- Both ledgers use `composeLedgerDisableCascade`, which calls `composeInstallDisableCascade`. The missing dependency ledger calls `cascadeFailureReasons`. Import marketplace planning calls `extractEnabledPluginRefs`. Apply calls `dependencyInstallRows` from reconcile notification code.
- `leftOutNote` serves optional rows, install results, cascade messaging and apply. `withRowNote` serves optional and cascade rows. `noteCause` serves import, reconcile, the install ledger and cascade messaging.
- Prune preview and execution call `buildSweepSnapshot`. That snapshot and uninstall's sweep call `buildOptionalHolderIndex` and `joinDeclarationIndexes`. Required-only callers of `buildScopeDeclarationIndex` include enable/disable, marketplace removal and uninstall's guard.
- Registered the new manifest reader in the agreement test. Updated import mocks for the standing callback, ledger expectations for orchestration and disabled hooks, and marker and message tests for the new row variants. Apply's malformed skill fixture expects the separate diagnostic. Prune, package cleanup and edge uninstall fixtures now locate copies under the owning marketplace so containment checks can distinguish absent and unreadable manifests.

## Interfaces for 05-23

`installOptionalDependencies(args: OptionalDependencyArgs): Promise<OptionalDependencyRows>` takes `parents: readonly string[]`, `install: (options: InstallMissingDependencyOptions) => Promise<InstallMissingDependencyOutcome>`, `shared: Omit<InstallMissingDependencyOptions, "marketplace" | "plugin" | "ranges" | "requiredBy" | "declarers" | "requirers" | "optional">`, `standing?: (key: string) => "own" | "off" | undefined` and `declaredOffFollows?: true`.

`OptionalDependencyRows` always returns readonly arrays for `rows` (OptionalDependencyRow), `declined` (DeclinedDependency with key and declarer), `postCommitWarnings` (string), `mcpConfigNotices` (McpConfigNotice) and `stagingDiagnostics` (DependencyStagingDiagnostic). `OptionalDependencyRow` is the union of PluginInstalledMessage, PluginPartiallyInstalledMessage, PluginDisabledMessage, PluginUpdateSkippedMessage and PluginFailedMessage.

- `leftOutNote(declined: readonly DeclinedDependency[], declarer?: string): string | undefined` filters by declarer and deduplicates keys.
- `withRowNote<R extends { readonly cause?: Error }>(row: R, note: string | undefined): R` appends a note.
- `noteCause(...notes: readonly (string | undefined)[]): { readonly cause?: Error }` keeps note order.
- `buildOptionalHolderIndex(options: ScopeDeclarationIndexOptions): Promise<ScopeDeclarationIndexResult>` reads optional listings only and honors the exclusion.

## Decisions Made

D-CPL5-07 is locked pending maintainer review. A parent's failure boundary ends before optional installs. Only pruning counts optional listings. The full relative plan path in `requirements.ready-ids` returned an empty ready list and blocked PMNF-03. The ledger row stays open.

## Verification

- Node 26.15.1. Task 1 verification and tracer rerun each passed 56 adapter scenarios. Task 2 passed 139 scenarios and 2,007 steps after the retry and again after the classification fix. Task 3 passed 100 scenarios and 1,415 steps.
- On the final source tree, private TMPDIR with `node_modules/.bin/cucumber-js --order defined --parallel 1` passed all 440 adapter scenarios (5,888 steps) and 10 applicable builtin scenarios (133 steps) across the 11 plan files. The only later input edit was a unit fixture outside the behavioral harness. Both profiles exited 0. The parent runs the wider phase gate.
- `npm run check:static`, direct coverage of the plan pairs, the manifest and marker architecture checks and catalog UAT passed. The feature gate counted 4,058 scenarios and 852 definitions. The catalog contains 415 states, 433 presentations and 81,030 UTF-8 bytes.
- Acceptance counts by task were 1/1/1/5/1, 4/1/1/1/12 and 2/0/4/1/1/2/15. The lifecycle test and lockfile stayed unchanged.
- All three task commits passed normal hooks. Task 3 staged two shared catalog fixtures, selecting every pair. The hook printed the following results and suppressed individual passing pair output.

```text
npm run check:commit.....................................................Passed
npm run check:parity.....................................................Passed
```

## Deviations from Plan

1. [Rule 2 - Classification] Task 2's architecture check rejected inline checks. Used `isRecordedButDisabled` in the cascade and `isDeclaredEnabled` for config. The guard and hook passed in `d5f8f856b`.
2. [Rule 3 - Fixture] Task 3's all-pair hook caught the invalid orphan path in `test/edge/handlers/plugin/uninstall.test.ts`. Set the path to the catalog location. Direct coverage and the full hook passed in `1453d455c`. The apply catalog fixture lives in `reconcile-applied.ts` in this tree.

Two fixes preserved the existing classification and containment rules.

## Issues Encountered

[Node Repair - RETRY] JSON reset timed out under load. The orchestrator authorized retry with private temporary storage and defined serial ordering. All affected checks passed without extending deadlines.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-23 to add update, enable and decline memory. The orchestrator owns shared state and the post-merge gate.

## Self-Check: PASSED

All three created files exist. Git confirmed all four ledger commits are ancestors of HEAD. The subject-based evaluation query matched no commits because project subjects omit plan IDs. The recorded range and ancestry checks verify the commits directly. The coverage classifier accepted all three deliverables with no errors.
