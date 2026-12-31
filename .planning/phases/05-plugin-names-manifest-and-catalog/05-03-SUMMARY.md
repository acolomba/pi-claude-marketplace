---
phase: 05-plugin-names-manifest-and-catalog
plan: "03"
subsystem: domain
tags: [plugin-json, manifest, validation, update, catalog]
requires:
  - phase: 05-02
    provides: Entry field rules and refusal causes
provides:
  - Manifest name checks with safe diagnostics
  - Shared field validation and a distinct syntax error across plugin commands
  - Four output examples with fixtures
affects: [05-05, 05-07, 05-08]
actuals:
  tokens: 65392
  tasks: 3
  commits: 3
plan_head_before: e864c8c0a3628b23091f15d5d85ebbd1886baca2
plan_head_after: f8f8ab1723cc74d143374bdb10834d132a9803ae
tech-stack:
  added: []
  patterns:
    - Shared field rules return the first fault without the supplied value
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/name.ts
    - extensions/pi-claude-marketplace/domain/components/plugin.ts
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/shared/probe-classifiers.ts
    - extensions/pi-claude-marketplace/shared/completion-cache.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-cascade.ts
    - docs/output-catalog.md
key-decisions:
  - "D-CPL5-02 validates the name as written and reports only the rule and any offending code point."
  - "D-CPL5-08 uses shared field rules for plugin.json and a constant note for invalid JSON."
patterns-established:
  - Classify manifest notes before substring checks
requirements-completed: []
coverage:
  - id: D1
    description: Refuse unsafe names without quoting them
    requirement: PMNF-02
    verification:
      - kind: unit
        ref: test/domain/name.test.ts#manifestNameRefusal
        status: pass
      - kind: integration
        ref: features/plugin/install.feature#A plugin whose plugin.json name <rule> is refused
        status: pass
    human_judgment: false
  - id: D2
    description: Validate shared fields, distinguish syntax errors and preserve installed plugins
    requirement: PMNF-04
    verification:
      - kind: unit
        ref: test/domain/components/plugin.test.ts#manifestFault
        status: pass
      - kind: integration
        ref: features/plugin/update.feature
        status: pass
      - kind: unit
        ref: test/architecture/cross-surface-reason-parity.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Pin four manifest diagnostics in the output catalog
    requirement: PMNF-04
    verification:
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
    human_judgment: false
duration: 28 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 03: Plugin manifest names and fields Summary

**The resolver rejects unsafe names and malformed fields without quoting their values. A syntax error produces `{unparseable}`, and a failed update leaves the installed version active.**

## Performance

- **Started** 2026-12-28T03:22:41Z
- **Completed** 2026-12-28T03:51:35Z
- **Duration** 28 min
- **Tasks** 3
- **Files modified** 35

The token estimate counts the diff and verification logs at four characters per token. It excludes file reads.

## Accomplishments

- Checked names without case conversion or Unicode normalization. A plugin without a manifest still uses its catalog name.
- Shared field checks with catalog entries, ignored malformed display fields, and preserved the installed skill through a skipped update and reload.
- Added four catalog states with matching fixtures and updated the PRD, architecture guide, decision records and changelog.

## Task Commits

1. `80a049a5c` feat: refuse the plugin names that Claude Code refuses
2. `58d00f387` feat: check the fields of plugin.json as Claude Code does
3. `f8f8ab172` docs: describe a plugin.json that is refused

## Files Created/Modified

The resolver, name rules, component rules, classifiers, completion cache and plugin orchestrators changed with their tests. Five plugin feature files exercise the commands. The catalog tests and three fixtures check the four documented outputs.

## How the scenarios failed before the change

| Scenario | Observed failure |
| --- | --- |
| Install with a missing, empty, dotted, path-like, space, control or direction name | Nine cases succeeded and requested reload. The numeric name produced `unsupported source` without a cause. |
| List with a refused name | Alpha appeared as available. |
| Info with U+202E | Demo appeared as available without a note. |
| Install with a bad field | Version and skills gave `unsupported source`. Settings and an experimental theme gave partial availability and an unsupported component hint. |
| Install with bad display fields | The resolver rejected the plugin as an unsupported source. |
| Syntax error across list, info and install | The first list assertion saw `unsupported source`. |
| Update with a wrong name, version or skills | The original reader installed the empty-name version 1.1.0. Version and skills lacked the cause. The name case already passed after the tracer. |
| Update with invalid JSON | The skip said `no longer installable` without the syntax cause. |
| Options with missing title or malformed option under --partial | Both installs lacked the cause chain. |
| Info with malformed options | All seven examples lacked the safe field note. |

## Callers and review decisions

- `resolveStrict` reaches `preflightStages`, then `readManifest` and `readOpenedManifest`. The reader checks JSON syntax, object shape, name, then `manifestFault`. Catalog validation calls the same function last from `entryFault`.
- The install classifier and `narrowResolverNotes` both call `refusedManifestReason`. Info's `buildBlock` passes dependency faults to `invalidManifestBlock`. Update preflight calls `candidateFailure`, and `projectSkippedOutcome` calls `cascadeSkipSeverity`.
- D-CPL5-02 and D-CPL5-08 await maintainer review. The project adds path containment checks for `.`, `..` and both separators to the observed upstream set. It accepts other characters as written. No fresh upstream probe was part of this run.
- The full plan path in `requirements.ready-ids` blocks both PMNF-02 and PMNF-04 pending sibling plans. The orchestrator owns the shared records.

## Verification

All three task commands passed on their respective trees and again on `f8f8ab172` with Node 26.15.1. All three commits passed `npm run check:commit`. The fixture commit checked all pairs.

- Direct coverage reached 100% of lines, functions and branches in each of `name.ts`, `plugin-resolver.ts`, `components/plugin.ts`, `probe-classifiers.ts`, `completion-cache.ts`, `info.ts`, `install.messaging.ts`, `update-preflight.ts` and `update-cascade.ts`.
- The tracer passed 116 scenarios twice. The final adapter runs passed 122 scenarios for install, list, info and reserved names and 139 for install, info, update and options. The additional search, import, enable, apply and marketplace update run passed 272 scenarios.
- Both architecture tests and all three catalog tests passed. Parity, feature validation, typecheck and `npm run --silent check:static` passed. All acceptance counts matched. Neither parity directory changed.
- The orchestrator runs the combined-tree gate and the phase suite. Other command families and the full behavioral suite remain for those checkpoints.

## Deviations from Plan

The draft parity test had fewer existing cases. Both code commits kept the extra rows and inserted the new notes. The host has IPv6 loopback and no draft gVisor wrapper, so the normal hooks ran directly. Project rules exclude plan IDs from subjects. The subject-only GSD query matched no commits, so the saved Git ledger and ancestry checks establish the three task commits.

## Issues Encountered

The initial test setup could not access the registry in the sandbox. Reusing the exact cached optional peer versions allowed the tests to run without a package install. The lockfile did not change.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-04. Plan 05-05 can remove the temporary Fallow marker when it imports `refusedNameCharacter`. Plan 05-07 can reuse `manifestNameRefusal` for component prefixes. The catalog now pins 384 states, 402 presentations and 73,878 UTF-8 bytes.

## Self-Check: PASSED

All three task commits are ancestors of HEAD. The coverage classifier accepted all three deliverables without errors.
