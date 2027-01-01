---
phase: 05-plugin-names-manifest-and-catalog
plan: "14"
subsystem: plugin inventory
tags: [manifest, search, display, cache, unicode]
requires:
  - phase: 05-03
    provides: Manifest validation and refusal reasons
  - phase: 05-06
    provides: displayText for terminal and JSON
  - phase: 05-13
    provides: Current plugin names and output catalog
provides:
  - Catalog-first plugin metadata and list rows
  - Offline search by local display name and description
  - Unicode-safe detail lines and repeatable search timing
affects: [05-15, 05-16, info, browse, search]
actuals:
  tokens: 1750070
  basis: touched
  tasks: 3
  commits: 3
  plan_head_before: 60cfe119fabdea5f0a67b1dd89c6484b705d7706
  plan_head_after: 8f05f320b789636182e7b6f22db054416315b781
tech-stack:
  added: []
  patterns: [Lazy candidate display reads, format 10 status facts]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/plugin-display.ts
    - test/domain/plugin-display.test.ts
  modified:
    - extensions/pi-claude-marketplace/domain/plugin-resolver.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/candidate-facts.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/list-flow.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/search.ts
    - extensions/pi-claude-marketplace/shared/completion-cache.ts
    - extensions/pi-claude-marketplace/shared/notification-grammar.ts
    - schema/claude-plugin.schema.json
    - test/live-uat/search-timing.mjs
key-decisions:
  - "D-CPL5-05 amends D-PS-11, D-PS-13 and D-PS-14. The maintainer review is pending."
patterns-established:
  - "Share one fact between installed-row display and the upgrade check."
requirements-completed: []
coverage:
  - id: D1
    description: Catalog-first display fields and cache limits
    requirement: PMNF-01
    verification:
      - kind: unit
        ref: test/domain/plugin-display.test.ts
        status: pass
      - kind: e2e
        ref: features/plugin/list.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Offline ranking and installed and disabled rows
    requirement: PMNF-01
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/search.test.ts
        status: pass
      - kind: e2e
        ref: features/plugin/search.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Code point truncation, model details, output catalog and timing
    requirement: PMNF-01
    verification:
      - kind: unit
        ref: test/shared/notification-grammar.test.ts
        status: pass
      - kind: unit
        ref: test/edge/handlers/tools.test.ts
        status: pass
      - kind: integration
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
      - kind: other
        ref: node test/live-uat/search-timing.mjs
        status: pass
    human_judgment: false
duration: 74 min
completed: 2026-12-28
status: complete
---

# Phase 05 Plan 14: Plugin display names and descriptions Summary

**List and search use the catalog first for each text, then the local plugin manifest. The plugin name remains the install key.**

## Performance

- Started 2026-12-28T14:41:29Z
- Completed 2026-12-28T15:55:53Z
- Duration 74 min
- Three tasks and 51 files across the task commits
- Character estimate uses the three task diffs combined, files touched per task and captured verification logs, divided by four.

## Accomplishments

- The resolver carries raw display values from a parsed object even after a refusal. Format 10 stores just the missing row texts alongside the existing facts.
- Ranking reads eligible candidates lazily. Installed and disabled rows show the offered copy's texts. The upgrade check shares the same read.
- A detail line stops at 66 code points. The model tool keeps its text line and gains JSON details. Two new catalog states and a repaired timing script exercise the change.

## Task Commits

1. `68f1b876b` feat: list plugin display names and descriptions from local manifests
2. `eb92029ba` feat: search plugin display names and descriptions from local manifests
3. `8f05f320b` fix: truncate plugin display lines at Unicode code point boundaries

## Files Created/Modified

The new domain module and test own display precedence. Resolver types, candidate facts, list rows, search, notification types, resolution, grammar, wire schema, JSON and their tests carry the values. The list and search features, tool test, catalog fixtures and totals, timing driver and README, parity rows and pages, JSON reference, output catalog, changelog, codebase maps and decision record reflect the result.

## Decisions Made

D-CPL5-05 awaits maintainer review. Each field prefers usable entry text. The terminal suppresses a label equal to the command name. JSON preserves it. The model's MCP server description still uses manifest-first ANAME-06. Format 10 skips facts above the existing version limit of 256, display name limit of 256 or description limit of 1,024 UTF-16 units. The visible cut counts code points. After catalog changes the first search can read as many files as list.

### Callers traced

- `resolveStrict` runs preflight, reads the contained manifest and decides the arm. Candidate resolution, info and materialization consume it. `resolutionFor` supplies the active MCP view.
- `readCatalogFacts` and the list fallback call `pluginFactReader`. List enumeration calls `availableRowMessage` and `composeInstalledListRow`. Edge completion calls `classifyInstalledForImplementation` directly and avoids display reads.
- Plugin operations bind `createSearchPlugins`. Its two passes call `loadPluginListPayload`, also used by list, browse and the list tool. Only ranking calls candidate display functions.
- List and search share `resolveRows`, `composeRowTailLines` and `wireRow`. The tail calls `truncateDescription`. The timing driver calls `writeCatalog` and `startHost`.

### API for 05-15 and 05-16

```ts
export interface PluginDisplay {
  readonly displayName?: string;
  readonly description?: string;
  readonly license?: string;
  readonly homepage?: string;
  readonly repository?: string;
  readonly category?: string;
  readonly author?: { readonly name: string; readonly email?: string; readonly url?: string };
  readonly keywords?: readonly string[];
  readonly tags?: readonly string[];
}
export function pluginDisplay(
  entry: Readonly<Record<string, unknown>> | undefined,
  manifest: Readonly<Record<string, unknown>> | undefined,
): PluginDisplay
export type RowTexts = Pick<PluginDisplay, "displayName" | "description">;
export function rowTextsOf(entry: ManifestPluginEntry, fact: PluginFact | undefined): RowTexts
export async function readRowTexts(entry: ManifestPluginEntry, factOf: CatalogFacts["factOf"]): Promise<RowTexts>
```

Use `{ ...manifestDisplay }` for the record argument. Only the catalog supplies category and tags. Clean text at presentation time.

## Verification

Before implementation the first list scenario omitted alpha and gamma details and showed only beta's entry description. Search returned no matches for review. Installed alpha and disabled beta lacked their detail lines. The existing Review Deployer case already passed with the first task's renderer. The long line ended in `�...` instead of `𝐀...`.

All task commands passed on the final tree. The tracer also passed again immediately after its commit. Direct coverage reached 100% of lines, functions and branches for each changed source below.

- Domain modules `plugin-display`, `plugin-resolver`, `resolver-types`, `components/plugin`
- Plugin orchestrators `candidate-facts`, `list-candidate-row`, `list-installed-row`, `list-flow`, `search`
- Shared modules `completion-cache`, `notification-types`, `notification-resolve`, `notification-grammar`, `notification-json`, `notification-wire`

The final hook checked all pairs. Wire, JSON reference, stamp, producer, manifest agreement and catalog architecture checks passed. The catalog has 397 states, 415 presentations and 76,772 UTF-8 bytes. All three adapter groups passed with 50, 109 and 52 scenarios respectively. The 36 extra scenarios in failure messages, browse and command completion passed. Static checks, feature gate and parity gate passed. All acceptance counts passed. Review confirmed that only the domain helper selects display precedence, no display value becomes a key and the reader uses local files only.

### Search timing

Intel Xeon E5-2680 0 at 2.70 GHz, 28 logical CPUs, 62.8 GiB, Linux 7.3.4-200.fc44.x86_64, Node v26.15.1. Each run generated 5,000 plugins. The second run on `8f05f320b` met all five budgets. No other checks from this executor ran during its warm-cache measurements. The host was shared.

| State | Command | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| empty | `search e --available` | 1 | 26090.6 | 26090.6 | 26090.6 | - | no budget |
| later | `search quartz relay` | 20 | 63.5 | 55.9 | 80.4 | 150 | met |
| later | `search zzqxj` | 20 | 56.6 | 45.3 | 81.0 | 150 | met |
| later | `search e` | 20 | 73.7 | 67.8 | 87.8 | 300 | met |
| later | `search quartz relay --available` | 20 | 61.4 | 53.2 | 81.2 | 300 | met |
| later | `search e --available` | 20 | 138.2 | 129.1 | 258.4 | 150 | met |
| later | `list` | 20 | 200.5 | 178.1 | 261.5 | - | no budget |
| first | `search quartz relay` | 20 | 203.0 | 172.4 | 287.7 | - | no budget |
| changed | `search quartz relay` | 20 | 28866.1 | 21126.3 | 31111.0 | - | no budget |
| changed | `search e` | 20 | 29277.6 | 21751.1 | 31657.6 | - | no budget |

The first run started from `eb92029ba` with task 3 in the working tree. Its broad filtered search exceeded the median target by 10.3 ms.

| State | Command | Runs | Median ms | Min ms | Max ms | Budget ms | Result |
|---|---|---|---|---|---|---|---|
| empty | `search e --available` | 1 | 25262.0 | 25262.0 | 25262.0 | - | no budget |
| later | `search quartz relay` | 20 | 66.6 | 59.0 | 101.7 | 150 | met |
| later | `search zzqxj` | 20 | 64.0 | 49.7 | 93.8 | 150 | met |
| later | `search e` | 20 | 75.6 | 63.5 | 105.9 | 300 | met |
| later | `search quartz relay --available` | 20 | 66.1 | 57.1 | 103.3 | 300 | met |
| later | `search e --available` | 20 | 160.3 | 134.3 | 223.6 | 150 | missed |
| later | `list` | 20 | 228.0 | 187.3 | 311.4 | - | no budget |
| first | `search quartz relay` | 20 | 217.7 | 179.2 | 287.1 | - | no budget |
| changed | `search quartz relay` | 20 | 26433.7 | 22817.4 | 32175.9 | - | no budget |
| changed | `search e` | 20 | 26616.3 | 23327.3 | 28547.8 | - | no budget |

## Deviations from Plan

**[Rule 2] Task 1 updated the complete resolver expectation in `test/architecture/integration-materialization-gate.test.ts`.** The hook detected the new manifest description. The expectation now includes it and still checks the stored MCP bytes. The architecture suite passed in `68f1b876b`.

One additional test fixture changed. The supplied archive contained no 05-14 draft. The current plan and tree supplied the implementation. The host supported IPv6 and cached peers, so the hooks ran directly.

## Issues Encountered

The first hook caught a readonly fixture, lint spacing and a private return type. Moving cache limits to a top-level table kept the suite within its complexity limit. One JSON-mode scenario timed out on the final rerun with eight workers. The full group passed with three workers and the original timeout. GSD's subject search did not recognize conventional subjects without plan IDs. The commit ledger and Git ancestry verify all three commits.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-15. The full relative plan path in `requirements.ready-ids` returned no ready IDs and blocked PMNF-01 pending sibling plans. No ledger row closed. The orchestrator owns shared updates and the combined gate.

## Self-Check: PASSED
