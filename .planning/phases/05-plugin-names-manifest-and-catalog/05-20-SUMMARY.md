---
phase: 05-plugin-names-manifest-and-catalog
plan: "20"
subsystem: plugin-resolution
tags: [engines, semver, dependencies, git, install]
requires:
  - phase: 05-19
    provides: Engine checks for dependency moves and updates
provides:
  - Bounded selection of earlier releases for new installations
  - Dependency resolution and reactivation at the chosen commit
  - Installed row explanations in print and JSON
affects: [05-21, 05-22, 05-26]
actuals:
  tokens: 579515
  tasks: 3
  commits: 4
  plan_head_before: 87da2fb83121ad511ac5267bdbe639d30a9816b0
  plan_head_after: e200a87a0e9cee770b6a8cb961dbd96fb9633d1d
tech-stack:
  added: []
  patterns: [findEarlierRelease, createReleaseSearch, recordedSourcePin]
key-files:
  created:
    - extensions/pi-claude-marketplace/orchestrators/plugin/engine-release-search.ts
    - test/orchestrators/plugin/engine-release-search.test.ts
  modified:
    - AGENTS.md
    - .planning/PROJECT.md
    - extensions/pi-claude-marketplace/domain/engine-range.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-cascade.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - features/plugin/engine-range.feature
    - features/plugin/github-transport.feature
    - features/marketplace/background-update.feature
    - docs/dependency-resolution.md
    - docs/output-catalog.md
    - docs/json-output.md
key-decisions:
  - "D-CPL5-06 amends NFR-5 for repository listings and up to five earlier stable releases per plugin."
  - "Keep the original engine refusal when a listing fails or no release fits."
patterns-established:
  - "Share choices, remaining attempts and repository listings across repeated graph walks."
requirements-completed: []
coverage:
  - id: D1
    description: Install the newest compatible eligible release within five tries
    requirement: PMNF-03
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/engine-release-search.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/engine-range.feature
        status: pass
    human_judgment: false
  - id: D2
    description: Rebuild dependencies at the chosen commit and preserve pins on reactivation
    requirement: PMNF-03
    verification:
      - kind: unit
        ref: test/orchestrators/plugin/install-cascade.test.ts
        status: pass
      - kind: integration
        ref: features/plugin/engine-range.feature
        status: pass
      - kind: integration
        ref: features/marketplace/background-update.feature
        status: pass
    human_judgment: false
  - id: D3
    description: Explain the original range on the affected installed row
    requirement: PMNF-03
    verification:
      - kind: integration
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
      - kind: integration
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
    human_judgment: false
duration: 45 min
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 20: Compatible plugin releases Summary

**Install now selects the newest eligible tag that supports Claude Code, follows that commit's dependencies and explains the choice on the installed row.**

## Performance

- Started 2026-12-29T00:03:21Z
- Completed verification 2026-12-29T00:48:38Z
- 45 minutes, 3 tasks, 45 files before this summary
- Token estimate uses characters divided by four for the diff, changed source, test and feature files and captured checks. It excludes other reference reads.

## Accomplishments

- Eligible roots use at most five stable candidates. Pins, the plugin directory and background updates stay outside this search.
- New required dependencies use the selected copy's own declarations. Reactivation and promotion retain the recorded tag and commit.
- Print and JSON explain the original offer on the affected row without adding a reason, severity or field.

## Task Commits

1. Policy first, `be819168d` docs: allow tag reads for releases that fit Claude Code
2. Task 1, `6c52848a6` feat: install the newest tagged release that fits Claude Code
3. Task 2, `ff4603012` feat: resolve dependencies from the release that fits
4. Task 3, `e200a87a0` feat: explain why an earlier plugin release was installed

## Files Created/Modified

- AGENTS.md and .planning/PROJECT.md alone carry the policy commit.
- The new engine-release-search module and test cover eligibility, descending bounds, stable candidates and failure handling. The declaration reader uses the bounded manifest and checks any declared version against the tag.
- Install planning, ledger and clone helpers share previews. The cascade checks the selected declarations again under the same scope, marketplace and conflict rules. Enable, promotion and reactivation use the shared recorded pin.
- The engine feature, background feature, transport expectations, catalog fixtures and paired tests cover the change. The dependency guide, output references, structure map and changelog document it.

## Decisions Made

Traced the direct install and dependency cascades, their OrPlanMoves variants and walkDependencyGraph through resolveCascade and plannedCascade. Traced prepareRootDeclarationPreview and previewInstallDependencyPlanRoot into the clone probe and preflight, then memberLedgerPin and buildInstallLedgerOptions through the ledger. The ready arm still checks the selected copy. Its engineNote flows through the summary to noteCause and appendCause on the relevant result row.

The walk checks fresh parents before their children. A failed closure can recover when a fresh declarer's replacement removes the offending edge. A complete walk can invalidate choices when incoming ranges tighten or relax. An incomplete walk cannot establish that a constraint disappeared. Keep the budget when a choice expires. Reject a repeated or non-descending pick. An unversioned original offer can still have tagged releases.

## Verification

The three TAP records passed RED_EVIDENCE_OK. Each target executed and failed on the intended assertion. The silent load lacked its background marker, the selected lib still brought in new instead of old, and the installed summary lacked the original offer's explanation. The plan's working order keeps each task's failing proof and implementation in one passing commit after the policy amendment.

| Focused scenario | Evidence before correction |
| --- | --- |
| Root selection | The install refused 2.0.0 instead of taking 1.1.0. |
| Five attempts | Allowing six installed 1.0.0 after five incompatible releases. |
| Source ref | Removing the ref guard installed a tag despite main. |
| Failed listing | Propagating the failure exposed the network error. |
| Required refusal | Reporting the last candidate named 1.0.0 and >=90 instead of 2.0.0 and >=99. |
| Dependency selection and changed closure | The root-only implementation refused lib or retained new. The selected copy requires old. |
| Reactivation and promotion | The original install failed during setup. Removing the promotion pin independently failed the promotion assertion. |
| Background update | Allowing a search reported app and kit instead of kit alone. |
| Installed explanations | The root and dependency rows lacked the exact cause. Unrelated rows keep all four cause and safety cells empty. |

All temporary mutations were reversed. The engine feature grew from 18 to 22 to 26 scenarios. The original required refusal remains a single scenario. Selected copies ran their tagged skills after reload. Promotion left the parent disabled.

- A pinned ref made one GET and two POST requests and no tag listing. Shared repository probes listed once. The four transport tables changed only order, with six HTTP requests, five SSH launches and no HTTP, then eleven HTTP requests in each constrained case. The initial constrained listing still precedes downloads.
- All task commands passed on the combined changes. Typecheck and direct coverage passed at 100% for the 15, 8 and 3 source pair selections. The tracer also passed its repeat.
- Adapter selections passed 130 install and transport scenarios, 221 dependency and background scenarios, and 26 engine scenarios. Built-in selections passed one submodule and five dependency and rollback scenarios. Selections overlap. Cucumber used three workers and unchanged deadlines.
- Catalog contract, parser and wire tests passed with 409 states, 427 presentations and 79,643 UTF-8 bytes. The new example added 209 bytes. Parity and feature checks passed with 4,035 scenarios and 852 step definitions. All task commits passed hooks.
- The full relative plan path returned no ready IDs. PMNF-03 and the release-whose-engines-do-not-fit parity row remain open. The orchestrator owns merged checks, phase-wide scenarios, STATE and ROADMAP.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

The hook caught missing braces and an unnecessary async test double. Fixed both and retried with hooks. The result table includes safety columns whenever a member has a cause. Only that member reports false for truncation.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## User Setup Required

None.

## Next Phase Readiness

05-21 can add its installed-version lower bound in the picker. The final contracts are:

```ts
function belowRelease(version: string): string | undefined;
interface PassedOverRelease { readonly version: string | undefined; readonly misfit: EngineMisfit }
interface ReleasePin { readonly oid: string; readonly version: string }
interface EarlierRelease<T> { readonly pin: ReleasePin; readonly value: T; readonly passedOver: PassedOverRelease }
function searchesReleases(run: Pick<NotificationRun, "origin">): boolean;
function offersEarlierReleases(marketplace: string, offered: { readonly source: ParsedSource; readonly marketplaceSource?: unknown }): boolean;
function findEarlierRelease<T>(search: {
  readonly newest: EngineRangeError;
  readonly tries: number;
  readonly pick: (below: string | undefined) => Promise<ReleasePin | undefined>;
  readonly take: (pin: ReleasePin) => Promise<T | undefined>;
}): Promise<{ readonly found?: EarlierRelease<T>; readonly triesLeft: number }>;
function earlierReleaseNote(installedVersion: string, passedOver: PassedOverRelease): string;
function readReleaseDeclaration(pluginRoot: string, tagVersion: string, reader?: DependencyDeclarationReader): Promise<DeclarationLookupResult | undefined>;
function rememberedCloneProbe(probe?: typeof probeInstallClone): typeof probeInstallClone;
function previewRelease(state: ExtensionState, locations: ScopedLocations, opts: InstallLedgerOptions): Promise<string | undefined>;
function createReleaseSearch(): ReleaseSearch;
```

MAX_RELEASE_TRIES is 5. The internal origin `{ kind: "load", background: true }` suppresses the optional previewRelease port in sharedCascadeOptions and prepareInstallDependencyPlan. It stays off the wire. The latter creates one ReleaseSearch for its walk calls. The command supplies constraintTagMemo and constraintMarketplaceTagMemo. Standalone walks use the search's tagMemo and marketplaceTagMemo. The chosen and triesLeft maps are per key. The clone probe caches promises by subject and source.

05-22 can use the same port for a missing optional member. ResolvedCascadeMember carries pin and passedOver into InstallLedgerOptions. Only engineNote reaches CascadeMemberOutcome and the installed dependency's cause. A constraint alone produces no explanation.

05-26 can still rely on previewInstall throwing EngineRangeError. previewRelease returns the plugin root without staging.

### Existing submodule difference

The ordinary cold root reuses the filled copy. When a dependency moves first, replay can clone the previewed SHA again without filling submodules. This pre-existing path was identified by inspection. The plan leaves that policy unchanged.

## Self-Check: PASSED

Both new files exist, all four commits are ancestors of HEAD and the coverage classifier reported no errors.
