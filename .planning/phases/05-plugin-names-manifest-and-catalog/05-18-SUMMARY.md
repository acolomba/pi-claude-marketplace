---
phase: 05-plugin-names-manifest-and-catalog
plan: "18"
subsystem: plugin-resolution
tags: [engines, semver, install, info, parity]
requires:
  - phase: 05-17
    provides: Bounded manifest display and the final note about ineffective fields
provides:
  - Engine checks for install previews and writes
  - Engine diagnostics across commands and info
  - A release constant checked against the parity ledger
affects: [05-19, 05-20, 05-21, 05-22, 05-26]
actuals:
  tokens: 68577
  tasks: 3
  commits: 3
  plan_head_before: e757fe6d3c37f924286084eb49506c941d62f114
  plan_head_after: d15487e3c339aa9f4e1b29a59a00f36c0cba30e7
tech-stack:
  added: []
  patterns: [semver, displayText, ManifestBoundary]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/claude-code-version.ts
    - extensions/pi-claude-marketplace/domain/engine-range.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/engine-check.ts
    - features/plugin/engine-range.feature
    - test/domain/claude-code-version.test.ts
    - test/domain/engine-range.test.ts
    - test/orchestrators/plugin/engine-check.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - scripts/check-parity-ledger.mjs
    - docs/output-catalog.md
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-06 checks the first usable manifest or entry range against Claude Code 2.1.358."
  - "A local marketplace can install a relative path with a note. Enabling the recorded release remains possible."
patterns-established:
  - "One preflight checks previews and writes. Notes travel with outcomes and stay out of saved state."
requirements-completed: []
coverage:
  - id: D1
    description: Install and dependency checks with actionable refusals
    verification:
      - kind: integration
        ref: "features/plugin/engine-range.feature scenarios 1-4"
        status: pass
      - kind: unit
        ref: "test/domain/engine-range.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: Recorded enable, changed enable, apply, import and local notes
    verification:
      - kind: integration
        ref: "features/plugin/engine-range.feature scenarios 5-9"
        status: pass
    human_judgment: false
  - id: D3
    description: Offered and installed ranges in info, with four catalog states and a release gate
    verification:
      - kind: integration
        ref: "features/plugin/engine-range.feature scenarios 10-11"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts"
        status: pass
      - kind: other
        ref: "test/architecture/catalog-uat/catalog-contract.test.ts"
        status: pass
      - kind: other
        ref: "CI=1 npm run --silent check:parity"
        status: pass
    human_judgment: false
duration: 60 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 18: Plugin engine compatibility Summary

**Install checks the Claude Code range before writing a plugin. Info explains incompatible copies while installed plugins keep running.**

## Performance

- Started 2026-12-28T21:17:10Z
- Completed 2026-12-28T22:17:51Z
- 60 min, three tasks, 66 files changed across the task commits
- The partial token estimate covers 274,307 characters of diff and verification logs. It excludes file reads.

## Accomplishments

- Refused incompatible roots and required dependencies with the range, followed release and remedy.
- Preserved recorded enables and carried engine failures and local notes through install, enable, import and apply.
- Added info notes, four catalog examples, release guidance and a parity check for the followed version.

## Task Commits

1. `20dd87f71` feat: refuse a plugin whose engines do not fit
2. `ca2db69d0` feat: explain plugin engine requirements across install commands
3. `d15487e3c` feat: show plugin engine requirements in info and check release parity

## Files Created/Modified

The resolver carries raw `manifestEngines` and the catalog accepts `engines`. The domain modules above parse and format the requirement. The plugin orchestrators judge copies and pass notes to row builders. Shared reasons, the wire schema and the feature token support the new messages. The catalog fixtures, dependency and JSON guides, changelog, compatibility skill, codebase maps and project decision describe the behavior.

## Decisions Made

D-CPL5-06 uses the first usable own `claude-code` range from the manifest then the entry. Blank, invalid, non-string and over-4,096-character ranges count as absent. A local exception requires both a folder marketplace and a relative plugin path. A git source there still has to fit. No flag bypasses the check. When either copy has a SHA, an enable must match the recorded SHA for the exemption. Otherwise it must match the resolved version, including the hash fallback. A load leaves installed plugins alone. The range and version use `displayText` with limits of 200 and 64 characters. No new network operation, package, state field or JSON field was needed.

## Refusal paths and interfaces

`runInstallLedgerBody` calls `preflightInstallResolve` for the write. `previewInstall` calls it on cloned state and propagates `EngineRangeError`. The cold git root in `prepareRootDeclarationPreview` and the root in `previewInstallDependencyPlanRoot` report a failed root with `engines mismatch`. The member preview in `prepareInstallDependencyPlan` identifies the failed dependency and the parent reports dependency failure.

- `engineMisfit(manifestEngines: unknown, entryEngines: unknown, version = CLAUDE_CODE_VERSION): EngineMisfit | undefined` returns the display range and `needsNewer`.
- `engineRangeError(plugin: string, version: string | undefined, misfit: EngineMisfit): EngineRangeError` and `localFolderEngineNote(plugin: string, version: string | undefined, misfit: EngineMisfit): string` build the refusal and exception. `engineInfoNote(version: string | undefined, misfit: EngineMisfit, keepsRunning: boolean): string` describes the shown copy.
- `judgeEngines(candidate: EngineCandidate): Promise<EngineAnswer | undefined>` takes `entry`, `resolved` with pluginRoot and manifestEngines, `marketplace` with marketplaceRoot and marketplaceSource, and optional sourcePin and releaseVersion strings. The result is undefined, `{ kind: "refused", error: EngineRangeError }` or `{ kind: "noted", note: string }`.
- `noteCause(note: string | undefined): { readonly cause?: Error }` in update-row.ts converts the optional `readonly engineNote?: string` from the ledger summary, cascade member and installed outcomes to a row cause. Standalone and cascade rows, disabled rows, import and apply use it. Recorded enables, promotions and reset dependency rows reconstructed by `pushDependencyRows` have no new note. Info checks the copies independently.

## Red evidence

| Scenario | Failure observed |
| --- | --- |
| Newer release required | Install succeeded at info severity and requested reload. |
| Range below the release | Install succeeded without the suggestion to try a newer plugin. |
| Required dependency | Install succeeded instead of naming the incompatible dependency. |
| Manifest precedence | Reversing manifest and entry priority made the successful install fail. |
| Changed enable | The failure row lacked the engine reason. |
| Recorded enable | Removing the recorded-release exemption made enable fail. |
| Apply | The failure was classified as unreadable and omitted the engine cause. |
| Import | The failed plugin had no engine reason. |
| Local folder | Both app and lib installed without the expected causes. |
| Available info | The plugin notes field was missing. |
| Installed info | The running plugin note was missing. The passing scenario also checked the skill after reload. |

The precedence and recorded-enable scenarios already passed on the starting behavior. Both temporary mutations were undone. The local fixture declares the dependency in the manifest too. The import fixture supplies the matching known marketplace.

## Verification

All three task commands passed, including type checking, direct coverage, architecture tests, parity, feature and format checks. The final focused adapter runs passed 66 install, 34 enable and 40 info scenarios, each including the 11 engine scenarios. The tracer also passed twice before expansion. The three commit hooks passed `check:commit`, including `check:static`. All 202 unchanged import, apply, install-dependencies and reset scenarios passed together in declaration order with three workers and 2,848 passing steps.

The catalog has 27 modules, 29 sections, 404 states, 422 presentations and 78,479 UTF-8 example bytes. The deliberate mismatch exited 1 with this finding.

> extensions/pi-claude-marketplace/domain/claude-code-version.ts has CLAUDE_CODE_VERSION 2.1.359 and scripts/claude-code-release.json has claudeCode 2.1.358. Raise both together.

Restoring 2.1.358 passed. The gate checks agreement only. A maintainer must still review the release.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The JSON reset case exceeded 25 seconds in randomized combined runs. It passed in isolation with a private temporary directory. The deadline stayed unchanged. GSD's subject search found no plan IDs in the required conventional subjects. The saved base, commit count and ancestry checks identify the task commits.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

**Nothing may be released before 05-19.** Update and reinstall checks are pending. The full relative plan path returned no ready requirements and blocked PMNF-03. The parent owns shared progress files and the post-merge gate.

## Self-Check: PASSED

All seven created files exist. All three task commits are ancestors of HEAD. GSD classified all three deliverables as covered with no errors.
