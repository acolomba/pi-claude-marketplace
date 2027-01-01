---
phase: 17-plugin-sources
plan: "08"
subsystem: plugin-sources
tags: [offline, metadata, dependencies, consent]
requires: [17-05, 17-06, 17-07]
provides:
  - Catalog metadata for cold snapshots
  - Installed metadata from the verified owner only
  - Offline and dependency consent scenarios
affects: [17-09]
actuals:
  tokens: 10032
  tasks: 3
  commits: 1
plan_head_before: 3c2ecf1d92ff320c685f1de18eeb5d9744063581
plan_head_after: 79dc78464704d985598c0307af35023a7612fb98
tech-stack:
  added: []
  patterns: [catalog facts, owner-checked installed manifests, scenario-local request counters]
key-files:
  created:
    - features/plugin/source-metadata.feature
    - features/step_definitions/plugin/source-metadata.steps.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-candidate-version.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-installed-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts
    - features/plugin/install-dependencies.feature
key-decisions:
  - "D-CPL17-01 through D-CPL17-03 preserve offline commands and require explicit installation of executable dependencies."
requirements-completed: [PSRK-01, PSRK-02, PSRK-03]
coverage:
  - id: cold-metadata
    description: "Supported entries show catalog metadata without contacting the source."
    requirement: PSRK-01
    verification:
      - kind: integration
        ref: "features/plugin/source-metadata.feature"
        status: pass
    human_judgment: false
  - id: owned-metadata
    description: "Installed details require a verified owner, and a missing copy or a sibling cannot supply those details."
    requirement: PSRK-02
    verification:
      - kind: unit
        ref: "test/orchestrators/plugin/info.test.ts"
        status: pass
      - kind: unit
        ref: "test/orchestrators/plugin/list-installed-row.test.ts"
        status: pass
    human_judgment: false
  - id: dependency-consent
    description: "A copied manifest supplies dependencies and a shell dependency waits for an explicit install."
    requirement: PSRK-03
    verification:
      - kind: integration
        ref: "features/plugin/install-dependencies.feature"
        status: pass
    human_judgment: false
duration: 19min
completed: 2026-12-30
status: complete
---

# Phase 17 Plan 08: Offline plugin metadata and dependency approval

**The catalog supplies cold rows. A verified local snapshot can supply additional display text and dependencies without starting a provider.**

## Accomplishments

- List, search and info recognize valid npm, command and archive entries as remote before installation. Unknown kinds stay unavailable.
- Installed rows retain the recorded status and version. Info applies the owned manifest's dependency declaration and prefers catalog display text. The shared catalog cache stores no installed snapshot text.
- The new scenarios count registry requests, archive requests and command launches across reload, reads, uninstall and marketplace removal. A separate ZIP supplies a dependency missing from its catalog entry. Two terminal cases require the user to install and approve the command or header helper dependency separately before retrying its parent.

## Verification

Node 26.15.1 on features/gaps5, based on 3c2ecf1d9.

- GSD accepted the initial TAP failures for cold archive classification and missing display text from an owned snapshot.
- Direct coverage reached 100% of lines, branches and functions for list-candidate-version, info, candidate-facts, list-installed-row and list-flow. The owner checks include valid, missing and forged copies.
- All four metadata cases passed under the adapter profile. The cold case passed after correcting the expected column set for a list with no installed plugin. The three new dependency cases passed all 54 steps. Twelve linked-cache and unsupported-kind cases passed all 173 steps. The status freshness cases passed in the 17-02 regression sample.

## Deviations from Plan

The scenario state extends the world locally and adds no fixture lifecycle. The production reader is exported from dependency-declaration-read so installed rows can reuse the checked manifest boundary. The unsupported-source fixtures now use an unknown kind. The coordinator owns combined verification and the shared implementation commit. The draft token count covers the measured diff only.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The combined implementation is in `79dc78464704d985598c0307af35023a7612fb98`. See [review corrections](17-REVIEW-FIX.md) for the regressions added after the initial checks.
