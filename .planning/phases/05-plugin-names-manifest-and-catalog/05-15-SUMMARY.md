---
phase: 05-plugin-names-manifest-and-catalog
plan: "15"
subsystem: plugin info
tags: [manifest, containment, terminal, json, parity]
requires:
  - phase: 05-06
    provides: Text and link cleaning and marketplace owner formatting
  - phase: 05-07
    provides: Component prefixes in resolver answers and records
  - phase: 05-10
    provides: Installed copy name reads
  - phase: 05-14
    provides: Field precedence through pluginDisplay
provides:
  - Offline display values and resolved component prefixes in info
  - A shared bounded manifest reader for info, dependencies and the picker
  - Two catalog examples and evidence for eight shipped parity rows
affects: [05-16, 05-17, info, browse, dependencies]
actuals:
  tokens: 1955078
  basis: touched
  tasks: 3
  commits: 3
  plan_head_before: 73f8722afd6f510bc2f8e6834ef8d6fb453633e8
  plan_head_after: 7d491eab9db489cd5686c829f72c63ab1e68b4d4
tech-stack:
  added: []
  patterns: [Bounded offline manifest reads, field-level display precedence]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/own-manifest-read.ts
    - test/orchestrators/plugin/own-manifest-read.test.ts
  modified:
    - extensions/pi-claude-marketplace/orchestrators/plugin/info.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/dependency-declaration-read.ts
    - extensions/pi-claude-marketplace/shared/notification-present.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - extensions/pi-claude-marketplace/shared/notification-json.ts
    - features/plugin/info.feature
    - docs/output-catalog.md
    - docs/json-output.md
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-05 amends D-01-32 for info display fields. Maintainer review remains pending."
patterns-established:
  - "Pass the offered read result to readShownManifest. Only undefined permits an installed copy fallback."
requirements-completed: []
coverage:
  - id: D1
    description: Display fields and safe terminal and JSON output
    requirement: PMNF-01
    verification:
      - kind: e2e
        ref: features/plugin/info.feature
        status: pass
      - kind: unit
        ref: test/shared/notification-present.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Local copy selection, containment, dependencies and component prefixes
    requirement: PMNF-01
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/own-manifest-read.test.ts
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/info.test.ts
        status: pass
      - kind: integration
        ref: test/architecture/manifest-read-agreement.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Output catalog examples and parity evidence
    requirement: PMNF-01
    verification:
      - kind: integration
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
      - kind: other
        ref: npm run check:parity
        status: pass
    human_judgment: false
duration: 39 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 15: Plugin info display and manifest containment Summary

**Plugin info combines nine fields from the catalog and a bounded local manifest, shows distinct component prefixes and keeps dependency reads offline.**

## Performance

- Started 2026-12-28T16:25:04Z
- Completed 2026-12-28T17:04:30Z
- Duration 39 min
- Three tasks changed 33 files before this summary.

## Accomplishments

- Terminal and schema v1 JSON output share cleaned display values. The terminal skips a display name equal to the plugin name. JSON retains it.
- Info and dependency reads share one bounded walk. Dropped plugins can show installed metadata. A resolved row names a different component prefix.
- Two new examples bring the catalog to 399 states and 77,281 UTF-8 bytes. Eight parity rows shipped. Three await the picker.

## Task Commits

1. `1f22f5df0` feat: show a plugin's author, links, and license in info
2. `7e9daf025` fix: keep info inside the plugin when it reads plugin.json
3. `7d491eab9` docs: describe the display lines of info

## Files Created/Modified

The new reader and its paired tests live under `orchestrators/plugin/`. The info and dependency orchestrators use it. The manifest path comments, notification types, presenter, grammar, JSON mapping, wire schema, generated schema, paired tests, agreement test and feature reflect the new output. The output catalog, its fixture and count tests, JSON guide, two parity ledgers and three rendered pages, structure map, project decision and changelog record the contract.

## Callers traced

- `createGetPluginInfo` binds the reader for `getPluginInfoWithReader`. Scope blocks reach `buildBlock`, which selects state-only, malformed, installed and offered rows. Both normal and invalid blocks go through `wrapBlock`. The path and git builders feed resolved components from `composeResolvedComponents`. Installed rows use `composeRecordComponents` through the record view and `recordInstalledRow`.
- Single and cascade presentations reach `redactPluginInfo` before terminal grammar or JSON serialization. `renderPluginInfoCascade` calls `renderPluginInfo`. `wirePluginInfo` calls `wirePluginInfoRow`. The payload schema and generator consume the wire fields.
- Dependency closure, candidate selection and the installed index use the declaration readers. Installed name and dependency lookups share the same owner check. The catalog fixture map feeds contract, parser and wire tests. Parity render and check consume both changed ledgers.

## Reader API for 05-16

All four functions are asynchronous. The module is `orchestrators/plugin/own-manifest-read.ts`.

- `OwnManifestReader` has `isRegularFile`, `readTextFile` and `makePresenceProbe`. Info passes its reader plus the offline probe.
- `OwnManifestRead` has kind `readable` with `manifest: Readonly<Record<string, unknown>>`, or kind `absent` or `unusable`.
- `InstalledManifestOptions` holds `boundary: ManifestBoundary` and `ownerRoot: string`. Use `installedCopyReadOptions(record, { marketplaceRoot, pluginClonesDir })` from the declaration reader.
- `offeredManifestBoundary(reader, { marketplaceRoot, source, locations })` takes a parsed source and returns a boundary or undefined. A path is checked in place. Only a materialized git probe supplies a clone.
- `readBoundedManifest(reader, boundary)` returns an OwnManifestRead. Each candidate passes through `locateManifestCandidate`. Only absence permits the next candidate.
- `readInstalledManifest(reader, options)` checks the owner before the walk and returns an OwnManifestRead.
- `readShownManifest(reader, offered, installed)` returns the parsed object or undefined. Pass undefined for no offered boundary. An offered absent or unusable result suppresses installed fallback. Use `pluginDisplay(entry, result)` for field precedence.

## Decisions Made

D-CPL5-05 awaits maintainer review. Info includes license, keywords, category and tags beyond the observed Claude Code detail screen. Only entries supply category and tags. An uncached offer, refused entry or dropped plugin can use installed files. An explicit fetch refreshes display values while dependencies keep the pre-fetch manifest-first decision. The terminal shows a distinct prefix before resolved components.

## Verification

All six scenarios failed before implementation and passed afterward.

| Scenario | Failure before the change |
| --- | --- |
| All display fields | The available row showed skills without the description or eight detail lines. |
| Entry precedence before and after install | The first JSON comparison lacked author, display name, fallback description and other fields. The successful run also checked install and the second info response. |
| Wrong types and unsafe links | The available row omitted the valid description. |
| Escaping manifest | The external license and display name appeared and malformed dependencies produced invalid manifest instead of unreadable manifest. |
| Dropped plugin | The installed row lost its description, display name and license. |
| Different prefix | The installed skill used kit but the prefix line was missing. |

All three task verification commands passed on `7d491eab9` with Node 26.15.1. The first task also passed its post-commit tracer. The adapter ran 28 info scenarios and 298 steps. The six unchanged features for git sources, partial installs, component directories, install dependencies, options and shared roots passed 207 scenarios and 2,793 steps. Architecture checks covered wire, JSON docs, notification producers, manifest agreement and catalog fixtures. The feature gate checked 4,001 scenarios and 850 step definitions. Static checks, parity, formatting and all commit hooks passed.

Direct coverage reached 100% for each changed source pair. These were `info.ts`, `own-manifest-read.ts`, `dependency-declaration-read.ts`, `manifest-path.ts`, `notification-types.ts`, `notification-grammar.ts`, `notification-present.ts`, `notification-json.ts` and `notification-wire.ts`. The unchanged dependency declaration tests and dependency index pair passed too. The fixture commit ran the hook for all pairs.

Acceptance counts passed. The final tree has four pluginDisplay matches, zero old description spreads, one author marker and three display scenarios. The reader exists, info has zero candidate-list references, the wire has one prefix match, the obsolete containment phrase is gone and three more scenarios cover copy choice and prefix. The catalog has two new states and no exclusive catalog-description rule. The ledgers retain one and two PMNF-01 references respectively. The map and amendment each match once.

## Deviations from Plan

- **Rule 1, agreement fixtures**. Task 1 exposed two escaping links and a device fallthrough in the old walk. The first commit recorded the observed descriptions. Task 2 replaced that walk and asserted refusal without leaked text in `manifest-read-agreement.test.ts`. The final agreement and feature tests passed. Use both commits together.
- **Rule 2, existing output contract**. Task 2 added the prefix to the existing hook-conflict JSON expectation and covered warm partial clones. The shared presenter already cleans the prefix through its recursive text pass. A separate branch was unnecessary. Fallow required the installed options type in public signatures, so the declaration options extend it. Verified by the second commit's tests and hook.
- The archive contained no 05-15 patch. Implementation followed the current tree. Task 3 corrected the disabled-row wording and avoided implying that a dropped plugin retains catalog-only fields. The changelog uses the project's short single-sentence form. The catalog pins include the measured byte count.

## Issues Encountered

Git LFS and the linked dependency cache needed escalated writes. The normal hooks passed after import ordering, complexity, spacing and regex fixes. No hook was bypassed. No package was installed.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced. Tests cover containment, rejected links, text cleanup, whole-item limits and offline behavior.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-16. The full relative plan path in `requirements.ready-ids` returned no ready IDs and blocked PMNF-01. The orchestrator owns shared state, roadmap and the post-merge gate.

## Self-Check: PASSED

Both created files exist. All three task commits are ancestors of HEAD. GSD classified all three deliverables as automatically covered with no errors.
