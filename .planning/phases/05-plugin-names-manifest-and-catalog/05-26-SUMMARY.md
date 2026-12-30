---
phase: 05-plugin-names-manifest-and-catalog
plan: "26"
subsystem: reconcile
tags: [catalog, renames, apply, pending, clone-gc]
requires:
  - phase: 05-25
    provides: Cached catalog changes and data-preserving uninstalls
provides:
  - Preview and apply of catalog renames
  - Scope-local clone retention during replacement
  - Rename output fixtures and recovery instructions
affects: [05-27, apply, pending, autoapply]
actuals:
  tokens: 1834192
  tasks: 3
  commits: 5
  plan_head_before: 721d92d95e2394ff6ee861a6fc596cf37f77c489
  plan_head_after: 6e50c38e2632da5d8fbd425d715dd4fa3f8d232a
tech-stack:
  added: []
  patterns: [AsyncLocalStorage, dependency graph preview]
key-files:
  created:
    - features/plugin/rename-preflight.feature
  modified:
    - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-changes.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/catalog-change-step.ts
    - extensions/pi-claude-marketplace/orchestrators/reconcile/apply.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/clone-gc.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-planning.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-flow-dependency-ledger.ts
    - extensions/pi-claude-marketplace/orchestrators/plugin/install-outcome.ts
    - extensions/pi-claude-marketplace/bridges/skills/stage.ts
    - extensions/pi-claude-marketplace/persistence/config-write-back.ts
    - features/plugin/catalog-renames.feature
    - docs/output-catalog.md
    - .planning/PROJECT.md
key-decisions:
  - "D-CPL5-09 checks the offered replacement and required graph before editing either layer. Apply keeps old data and retries from the new key after a late failure."
  - "Defer both clone collectors across the scope, including unrelated removals, until all installs finish."
patterns-established:
  - "Reuse the install planner with a snapshot that excludes the outgoing plugin from dependency resolution."
requirements-completed: []
coverage:
  - id: D1
    description: Offline rename proposals, replacement checks, key writes and recovery
    verification:
      - kind: integration
        ref: features/plugin/rename-preflight.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/reconcile/catalog-change-step.test.ts
        status: pass
    human_judgment: false
  - id: D2
    description: Rename chains, destination settings and one pinned fetch across scope removals
    verification:
      - kind: integration
        ref: features/plugin/catalog-renames.feature
        status: pass
      - kind: integration
        ref: features/plugin/rename-preflight.feature
        status: pass
      - kind: unit
        ref: test/orchestrators/plugin/clone-gc.test.ts
        status: pass
    human_judgment: false
  - id: D3
    description: Four catalog examples tied to rendered output and wire fixtures
    verification:
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-contract.test.ts
        status: pass
      - kind: unit
        ref: test/architecture/catalog-uat/catalog-wire.test.ts
        status: pass
    human_judgment: false
duration: 74min
completed: 2026-12-29
status: complete
---

# Phase 05 Plan 26: Catalog renames during apply Summary

**Apply checks a replacement and its required dependencies before moving the keys, keeps the old data on uninstall and reuses the preview clone through the last install.**

## Performance

- Started 2026-12-29T08:33:37Z
- Completed 2026-12-29T09:47:38Z after 74 minutes
- 3 tasks, 50 changed files and 5 commits before this summary
- The token estimate uses characters divided by four over the diff, changed files, planning context and captured verification logs. It omits repeated reads.

## Accomplishments

- Pending and a read-only load show the move offline. Apply checks the offered replacement, writes the accepted keys and keeps the old data even when staging fails.
- Rename chains reach the listed plugin. Existing settings survive key collisions. Unrelated removals no longer force a second pinned fetch.
- Four examples cover a move, refusal, config-only change and pending proposal. The catalog has 430 states, 448 presentations and 84,231 UTF-8 example bytes. The closed set has 90 reasons.

## Task Commits

1. `4b638efd4` and `1b63d39bc` cover and implement replacement checks, application and retry.
2. `027991240` and `a524a202d` cover rename variants and protect preview clones.
3. `6e50c38e2` records the decision, output fixtures, enablement rules, apply order and changelog.

## Files Created/Modified

The new `rename-preflight.feature` exercises refusal, warning, recovery and mixed removals. The existing catalog feature covers ten rename scenarios. The paired sources and tests cover config, claims, graph planning, reconciliation, staging and cleanup. The reason tables, schema and JSON reference share the new token. The output catalog and fixtures describe the four rendered states. No parity ledger, STATE or ROADMAP changes.

## Decisions Made

D-CPL5-09 remains costly to reverse because apply edits shared project config. Each write is atomic per file. Apply checks both layers again under the lock, saves base then local, uninstalls with data kept, then installs. A failed second read or key write stops the scope before uninstall. A refused preview triggers another plan without the affected old keys moving. An incomplete dependency index and enabled dependents still protect installed declarations.

Only the exact replacement may reuse the outgoing plugin's claims. The graph cannot satisfy a requirement from the outgoing record. A disabled member uses its recorded pin. Preview does no package work and never runs dependency steps. A root needing partial installation or an older compatible release needs manual installation. Config-only moves need no preview. A replacement skips default-enabled stamping. An existing destination wins within its file. Otherwise the first old key wins. If moving would change the installed destination's enabled state, drop only the old keys.

## Scenario evidence

The two paired RED reports passed `gsd_run check tdd-red-evidence`. First, the planner returned no rename reason for a listed destination. Second, it planned `next@mp` for an enabled declaration even though that would switch on a disabled installation. Both assertions exercised their target behavior. The red commits contain the feature checks. Paired tests landed with production to keep the required commit hooks green.

| Scenario | Failure or distinguishing check |
| --- | --- |
| Move with old data | The original warning requested no reload. Apply now reports the old uninstall with renamed and data kept, followed by the new install. |
| Loading and pending | Pending was empty. Both now show the move without changing record or config bytes. |
| Missing source | The old warning omitted the failed replacement. The new source-missing error keeps both layers and the installation. |
| Old manifest name | The old warning left the old plugin installed. The replacement reuses its command, agent and workflow names. |
| Missing transitive dependency | The original warning missed the failed dependency. Skipping preview produced one unwanted uninstall and a reload. |
| Offered root engine | The old warning omitted the engine refusal. Skipping checks lost the installation. The restored check made no git request. |
| Required grandchild engine | The old warning omitted the dependency failure. Skipping checks lost the installation. The restored check made one refs GET and one upload POST to fixtures.git. |
| Package failure | The old warning omitted the move and package diagnostic. One GET for the tarball returned 404. The enabled installation remained without packages. |
| Blocked skill and retry | The original warning never attempted staging. The first implementation deleted the blocker on undo. After repair, one uninstall succeeded and the new install failed with source missing. Only the new key, old data and blocking file remained. Moving the file and applying again installed new once. Reload exposed both skills. |
| Chain | The old warning left the original name. The listed end of the chain now wins. |
| Unresolved chain | The existing warning was correct. Temporarily treating unknown as removed in `whyOf` broke all four examples (cycle, dead end, numeric value and list). Restoring the branch preserved both byte snapshots. |
| Both project layers | The initial local fixture lacked the marketplace and failed validation. That baseline did not isolate the rename. With that declaration present, both layers now move and local keeps enabled true. |
| Existing destination | The original warning left the old key. Now only the old uninstall appears. |
| Config only | Pending counted one operation instead of two. It now shows the new install and skipped old key. |
| Pinned git source | The preview clone vanished during uninstall. The request count fell from twelve to six. |
| Pinned source with unrelated removals | Suppressing only the old uninstall's collection fixed the isolated case but left twelve requests here. Scope-wide deferral produced six and removed spare and retired, including other. |

Both git windows used the same ordered sequence. G means GET `/acme/renamed.git/info/refs?service=git-upload-pack` and P means POST `/acme/renamed.git/git-upload-pack`. Every status was 200.

| Window | Before | After |
| --- | --- | --- |
| Pinned alone | G P P G P P G P P G P P | G P P G P P |
| Pinned with uninstall and marketplace cascade | G P P G P P G P P G P P | G P P G P P |

Both assert the pinned revision and reloaded skill. Paired tests cover separate uninstall, retry, cascade, both removals, refusal, two installs, late failure, failed second install, per-row transport notes, nested and independent collection, union of candidates, keeps, held lock, abort and cleanup leaks.

## Interfaces for 05-27

- `PluginKeyChange` carries readonly `from: string` and optional `to?: string`. `withPluginKeyChanges(config: ScopeConfig, changes: readonly PluginKeyChange[]): ScopeConfig` previews a layer. `renamePluginConfigEntries(current: ScopeConfig, targetConfigPath: string, scopeRoot: string, changes: readonly PluginKeyChange[]): Promise<void>` saves it.
- `CatalogChange` adds optional `to: string`, `newKey: string` and `refused: true`. `planCatalogChanges({merged, state, locations, plan}, rules: CatalogChangeRules = {}): Promise<readonly CatalogChange[]>` takes optional `refused?: ReadonlySet<string>` of recorded keys.
- `settleCatalogChanges(reader: ReconcileStateReader, opts: CatalogChangeStepOptions, scope: Scope, initial: ScopeReadResult, outcomes: PerEntryOutcome[]): Promise<ScopeReadResult>`. Options extend `ApplyReconcileOptions` with transport context and optional workflow reader, clone candidates and preview transports.
- `PlannedPluginInstall.replaces?: string` and `InstallLedgerOptions.replaces?: { readonly plugin: string }` identify the outgoing record. `assertAgentTargetsFree(locations: ScopedLocations, owner: { readonly marketplace: string, readonly plugin: string }, generatedNames: readonly string[], replaces?: string): Promise<void>`.
- `createRenamePreviewOperation(hooksRouting: InstallHooksRouting, completionCache: CompletionCache): ReturnType<typeof createRenamePreview>` binds the private transaction. Its result accepts install options and a preview containing replacement state and plugin, clone probe, candidates and root commit, returning `Promise<void>`.
- `withDeferredCloneCollection<T>(locations: ScopedLocations, step: (candidates: Set<string>) => Promise<T>): Promise<T>` flushes outside the async context under a new lock.

## Deviations from Plan

- **[Rule 1 - Bug]** Task 1 exposed a rollback that removed a user file. The skills bridge reports owned directories to the install ledger, including stale directories whose cleanup must be retried. The bridge pair, blocked-skill scenario and existing shared-dependency rollback checks passed in `1b63d39bc`.
- **[Rule 2 - Project conventions]** The feature assertions follow the existing aggregate package warning, source-missing staging classification, missing-manifest warning and local marketplace declaration requirement. The actual install planner exposes ports through its bound composition. Project commit subjects omit plan IDs. The user confirmed native IPv6, so the hooks ran directly. The draft archive supplied no 05-26 patch.

## Verification

- The committed tracer passed 234 scenarios. Its final selection passed 244 scenarios and 3,627 steps. The second selection passed 106 scenarios and 1,611 steps. The unchanged autoapply, dependency, cross-scope, reset and prune selection passed 184 scenarios and 2,404 steps. These overlapping adapter selections used three workers and the original deadlines.
- Focused direct coverage, pending and architecture checks, the catalog contract, parser, wire, producer and JSON checks passed. The feature gate counted 4,098 scenarios and 853 step definitions. Parity, formatting, typecheck and the static checks passed. All commits ran their normal hooks, including shared-fixture coverage.
- The acceptance counts were 1 reason declaration, 12 schema matches, 1 config writer, 1 replacement field on each requested interface, 4 new catalog states and 1 enablement reference. No parity files changed.

## Issues Encountered

The first stale-directory cleanup change altered an existing rollback diagnostic. Retaining ownership of those directories preserved the previous behavior. The catalog fixture needed explicit error severity and the measured byte count.

## Threat Flags

None -- no security-relevant surface outside the plan's threat model was introduced. Preview uses the existing install network paths. Both config writes remain confined to their scope. Rollback protects the user's blocking file.

## User Setup Required

None.

## Next Phase Readiness

Ready for 05-27 to handle disabled declarations. The full plan path passed to `requirements.ready-ids` returned an empty ready list for PMNF-04. The orchestrator owns shared planning updates and the post-merge gate.


## Self-Check: PASSED

All five commits are ancestors of HEAD. The created feature exists. The classifier accepted all three deliverables without errors.
