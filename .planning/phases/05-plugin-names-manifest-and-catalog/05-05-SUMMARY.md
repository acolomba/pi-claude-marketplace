---
phase: 05-plugin-names-manifest-and-catalog
plan: "05"
subsystem: catalog
tags: [manifest, pluginRoot, submodules, parity]
requires:
  - phase: 05-04
    provides: Entry validation and component path checks
provides:
  - Typed catalog fields and leftOutEntries
  - Shared root handling for catalog entries and submodule selection
  - Three shipped marketplace ledger rows
affects: [marketplace-info, plugin-install, marketplace-update, submodules, status-cache]
actuals:
  tokens: 98434
  tasks: 3
  commits: 3
  plan_head_before: 474005169286161ec2861befba3ebe2596abd6c5
  plan_head_after: 8d66a995e6e256f2d117c9c961c4ffb59156d2b5
tech-stack:
  added: []
  patterns: [TypeBox catalog validation, shared relative source placement]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/manifest.ts
    - extensions/pi-claude-marketplace/domain/name.ts
    - extensions/pi-claude-marketplace/domain/submodule-selection.ts
    - test/domain/manifest.test.ts
    - test/domain/submodule-selection.test.ts
    - parity/marketplaces.json
key-decisions:
  - "Keep the original items for duplicate positions and comparison text."
  - "Use the same path rules in the lenient submodule reader and strict catalog reader."
patterns-established:
  - "Count omitted items separately from named entries with a fault."
requirements-completed: []
coverage:
  - id: D1
    description: A bare source installs under a valid catalog root and an escaping root counts as absent
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/plugin/install.feature#A source of one bare word installs from the folder that pluginRoot names"
        status: pass
      - kind: unit
        ref: "test/domain/manifest.test.ts#metadata.pluginRoot"
        status: pass
    human_judgment: false
  - id: D2
    description: Catalog validation isolates nameless items and keeps installed skills available after owner loss
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/plugin/reconcile.feature#An installed plugin keeps running when its catalog has no owner"
        status: pass
      - kind: unit
        ref: "test/domain/manifest.test.ts#catalog entries"
        status: pass
    human_judgment: false
  - id: D3
    description: The marketplace fetches the plugin submodule and three parity rows cite the scenarios
    requirement: PMNF-04
    verification:
      - kind: integration
        ref: "features/marketplace/submodules.feature#Adding a marketplace fetches the submodule of a plugin that pluginRoot places"
        status: pass
      - kind: other
        ref: "CI=1 npm run --silent check:parity"
        status: pass
    human_judgment: false
duration: 28min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 05: Catalog fields and plugin roots Summary

**A catalog can name its plugin folder once. Installation and submodule selection now resolve bare sources in that folder.**

## Performance

- **Duration:** 28 min
- **Started:** 2026-12-28T05:11:39Z
- **Completed:** 2026-12-28T05:40:17Z
- **Tasks:** 3
- **Files modified:** 20

## Accomplishments

- Bare sources use a valid `metadata.pluginRoot`. Invalid paths leave the source alone.
- The reader validates catalog fields, counts entries without usable names and preserves installed skills when the catalog loses its owner.
- Submodule selection fetches the plugin directory. The ledger now records `marketplace.field.plugins`, `marketplace.field.metadata.pluginRoot` and `marketplace.entry.name` as shipped.

## Task Commits

1. `72f471798` feat: find a plugin under the pluginRoot of its catalog
2. `c285c3b06` feat: validate catalog fields and skip entries without usable names
3. `8d66a995e` feat: fetch the submodule of a plugin under pluginRoot

## Files Created/Modified

- The domain reader, name validator and submodule selector share name and source rules. Their domain tests and the marketplace update, plugin update-flow and dependency-index tests cover the new contracts.
- Marketplace add and submodules, plus plugin install, list and reconcile, cover the public behavior.
- The marketplace ledger, generated page and index, PRD MM-1 and MM-3, architecture map, project decisions and changelog record the change.

## Decisions Made

Kept the existing diagnostic for refused entries. A separate line counts omitted items without disclosing names. The reader checks duplicate usable names against original file positions, even when a named entry has a fault. It preserves the author's parsed JSON for comparisons and copies only entries whose source changes before validation.

## Callers and safety review

The document loader serves marketplace add, update and hosted catalogs. The manifest loader serves marketplace info, counts, reconciliation, MCP descriptions, plugin install, update preflight, fetch, info and candidate facts. `readCatalogFacts` maps entries by object identity. `submodule-step.ts` calls `selectMarketplaceSubmodules`, which reads raw JSON leniently via `manifestPlugins` and `entryPluginPath`.

The root check rejects absolute and climbing paths, internal empty or dot segments, backslashes and colons. A rootless bare word stays unsupported in `parseEntrySource`. Placed paths still go through `sourceEscapeReason` and `assertPathInside`. No new transport or package was added.

## Verification

Before each change, the focused adapter run showed the following results.

- All three root spellings returned unavailable with unsupported source. The escaping-root control already passed.
- All three malformed catalogs returned info on add. Reload without an owner returned no warning. A nameless item prevented the healthy sibling from reaching list and install.
- The git host saw only the three tools requests. After the change it saw all six for tools and alpha, none for big, and the skill loaded.

All three task commands passed again at `8d66a995e`. Direct coverage reached 100% for manifest, name and submodule-selection through the task checks and commit hooks. Update, update-flow, update-swap, candidate-facts and dependency-index also passed direct coverage. Adapter runs passed 89 install/list, 128 add/reconcile/list/reserved-name and 102 submodule/update cases. The first two groups overlap. Nine further feature files passed 231 adapter cases. Apply and import passed 9 built-in cases. The static, parity and feature gates passed, including Fallow, 3,928 scenarios and 850 step definitions. All acceptance counts passed.

The marketplace page has 35 open, 11 limited, 0 impossible, 0 deferred, 1 declined, 13 inapplicable and 34 shipped rows.

## Deviations from Plan

1. **[Rule 3 - Fixture]** During task 2, typecheck found a missing owner in `test/orchestrators/plugin/dependency-index.test.ts`. Added it to `refusedManifest`. Typecheck and direct coverage passed in `c285c3b06`.
2. **[Rule 3 - Generated index]** During task 3, rendering also updated `docs/parity/README.md`. Included the totals and verified parity in `8d66a995e`.

**Total deviations:** Two additional files required by checks. No additional product behavior.

## Issues Encountered

The first hook flagged complexity and the architecture guard caught a duplicate test literal. Extracting source placement and asserting the existing refused-entry fixture resolved both. All commits ran hooks.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-06. `MarketplaceManifestDocument.leftOutEntries` counts omitted items. `MarketplaceManifest` types owner, description, version and metadata. The reader preserves `renames` and valid `forceRemoveDeletedPlugins` as written. The planned status-cache format change in 05-14 remains important before release because omissions shift positions. The full plan path in `requirements.ready-ids` leaves PMNF-04 blocked on sibling plans. The orchestrator owns shared records and the combined gate.

## Self-Check: PASSED

All three task commits are ancestors of HEAD. GSD classified all three deliverables as covered with no errors.
