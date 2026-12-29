---
phase: 05-plugin-names-manifest-and-catalog
plan: "24"
subsystem: plugin lifecycle
tags: [renames, forceRemoveDeletedPlugins, catalog, messages]
requires:
  - phase: 05-05
    provides: Manifest documents with leftOutEntries
  - phase: 05-14
    provides: Catalog facts and inventory rows
  - phase: 05-15
    provides: Installed info for delisted plugins
  - phase: 05-19
    provides: Shared skip causes
  - phase: 05-23
    provides: Optional plugin lifecycle
provides:
  - Read-only catalog rename and removal lookup
  - Install errors, skip causes, inventory causes, info notes and load warnings
  - Six output examples and wire fixtures
affects: [05-25, 05-26, 05-27, PMNF-04]
actuals:
  tokens: 1686366
  tasks: 3
  commits: 3
  plan_head_before: 9f6e5b4ffb004c03379b88d7e054d85924543e7c
  plan_head_after: 445296b3cefa87770ea0dd5e0f9cabc6408b184e
tech-stack:
  added: []
  patterns: [Own-key lookup, iterative rename chains, shared catalog notes]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/catalog-renames.ts
    - test/domain/catalog-renames.test.ts
    - features/plugin/catalog-renames.feature
  modified:
    - extensions/pi-claude-marketplace/domain/manifest.ts
    - extensions/pi-claude-marketplace/shared/errors.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-preflight.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/update-row.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/delisted-plugins.ts
    - docs/output-catalog.md
    - docs/json-output.md
    - .planning/PROJECT.md
    - .planning/codebase/STRUCTURE.md
    - CHANGELOG.md
key-decisions:
  - D-CPL5-09 extends the catalog wording to install and update. This part only reports changes.
patterns-established:
  - A catalogNote explains a skip without changing its reasons or notes.
requirements-completed: []
coverage:
  - id: D1
    description: Resolve catalog names safely and show the replacement on failed installs.
    requirement: PMNF-04
    verification:
      - kind: unit
        ref: test/domain/catalog-renames.test.ts
        status: pass
      - kind: integration
        ref: "features/plugin/catalog-renames.feature#Installing or updating a plugin under its old name names the new one"
        status: pass
    human_judgment: false
  - id: D2
    description: Keep the installed plugin and explain skips, inventory, info and load warnings.
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: features/plugin/catalog-renames.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/delisted-plugins.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Match six documented states to rendered text and wire output.
    requirement: PMNF-04
    verification:
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
    human_judgment: false
duration: 60 min
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 24: Renamed and dropped plugins Summary

**Pi names a listed replacement or reports removal while preserving plugin records and the existing command statuses.**

## Performance

- Started at 2026-12-29T05:28:33Z
- Completed checks at 2026-12-29T06:28:57Z
- Duration of 60 min across 3 tasks and 42 files
- Token estimate uses characters in the changed files and diff divided by four. It excludes verification output.

## Accomplishments

- The catalog accepts any rename map. Install suggests only safe, listed targets in the same marketplace.
- Update, reinstall, list, search, info, load and apply share the same explanation. No action follows from either field.
- Six examples bring the catalog to 424 states, 442 presentations and 82,728 UTF-8 bytes.

## Task Commits

1. `c2856f795` feat: show the new plugin name when an install fails
2. `062ed868b` feat: explain marketplace renames and removals on plugin rows
3. `445296b3c` docs: show how plugin commands report renames and removals

## Files Created/Modified

The new domain module, paired test and feature cover the lookup. Manifest and error types carry the input and install hint. Update and reinstall pass the note through their outcomes. Candidate facts, inventory rows, info and reconciliation read the same document. The output catalog, five fixtures, three catalog tests, JSON reference, decision row, structure map and changelog document the result.

## Decisions Made

D-CPL5-09 awaits maintainer review. The phase research observed the wording on Claude Code list. The locked context also calls for hints on install and update here. A listed name wins. The walk follows own keys exactly and stops at the first listed target, which must pass `assertSafeName`. Null means removal. A cycle or unusable chain remains unknown even with the flag. A missing mapping permits forced removal only with a true flag and zero omitted entries. A missing or malformed map counts as empty.

## Interfaces for the next plans

- `catalogFate(document: MarketplaceManifestDocument, plugin: string): CatalogFate` returns listed, renamed with `to`, removed, force-removed or unknown.
- `catalogFateNote(fate: CatalogFate, marketplace: string): string | undefined` uses the recorded name and omits a note for listed and unknown.
- `skippedCause(reasons: readonly ContentReason[], notes: readonly string[], catalogNote?: string): Error | undefined` gives the catalog note priority over constraint and engine notes.
- `reportDelistedPlugins(scope: Scope, state: ExtensionState | undefined, outcomes: PerEntryOutcome[], loadManifest: typeof loadMarketplaceManifestDocument = loadMarketplaceManifestDocument): Promise<void>` keeps the existing enabled and suppression checks. The refusal pass also loads documents.

## Readers of not-in-manifest

- `plugin/install.messaging.ts` keeps the failed row and reason. The error message names the replacement, also for enable.
- `import/execute.ts` sends the same message through the unavailable warning.
- `marketplace/shared.ts` classifies the cause as not in manifest. It does not rewrite the message.
- `reconcile/apply-outcomes.ts` maps the error to the same reason. The separate delisted warning uses the catalog sentence.

## Verification

Before the install change the cause stopped at `"fixtures".` and omitted `It is now "new@fixtures".` Before the second change the update row lacked the cause columns and both list rows lacked their causes. Reload said `Plugin "lib" not found in marketplace "tools"`. Each scenario failed on its first differing assertion.

On Node 26.15.1 all three task checks passed on `445296b3c`. Type checking and direct coverage passed for all 14 pairs. The install selection passed 58 scenarios. The second selection passed 301 scenarios during development. The final serial run passed 552 scenarios and 7,334 steps including lifecycle, the entire second selection and apply, pending, install-dependencies, cross-scope-install, import and enable. Selections overlap. Catalog contract, parser, wire, wire schema, JSON docs and both notify coverage checks passed. Parity, features, formatting and `npm run check:static` passed. Each commit ran normal hooks.

All acceptance checks passed. Task 1 counts were 1, 1, 1 and 3 with domain and shared imports only. Task 2 counts were 2, 4, 1 and 5 with three scenarios. Only catalog-renames reads the map. The existing marketplace update, info and reconcile features stayed unchanged. Task 3 counts were 6, 1 and 1. No parity, schema, lockfile or shared state changes.

## Deviations from Plan

1. [Rule 2 - Project conventions] The feature gate required `Plugin catalog renames` for the planned path. The title changed in `c2856f795`. The gate passed.
2. [Rule 1 - Evidence] The decision in `445296b3c` attributes list wording to Claude Code and the additional install and update hints to Pi, consistent with the observed behavior in 05-RESEARCH-C. Parity passed.

Two adjustments affected wording only. The draft archive contained no 05-24 patch.

## Issues Encountered

The hook rejected an unnecessary default on an exhaustive switch. Removing it cleared lint. The final three-worker search JSON process reached its 25-second deadline. The complete selection passed in a private temporary directory with lifecycle first, defined order and one worker. No deadline changed.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Self-Check: PASSED

All three created files exist. All three task commits are ancestors of HEAD. The coverage classifier passed all three deliverables.

## Next Phase Readiness

Ready for 05-25. The full relative path to `05-24-PLAN.md` returned no ready IDs and blocked PMNF-04. Both ledger rows remain open. The orchestrator owns shared planning updates and the combined gate.
