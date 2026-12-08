# Phase 4: Load Without Migrations - Research

**Researched:** 2026-12-06
**Domain:** Removal of two load-time migrations (MIG-01 config-from-state write, AMIG-01/02 `mcp.json` move) from the reconcile pipeline, the MCP bridge, the install family, and the notification wire
**Confidence:** HIGH (every call site was read in this session; the post-Phase-3 tree is inferred from the Phase 3 plans, which are still executing)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### A current-generation scope with `state.json` and no `claude-plugins.json`
- With MIG-01 gone, a scope whose base config is absent plans against the local config alone, so `apply` (and a load with `autoapply` on) would uninstall every record that `claude-plugins.local.json` does not declare. Such a scope arises only when the user deletes or moves `claude-plugins.json` (a current build writes it on every install), or when every declaration lives in the local file.
- Fail-safe rule: when the base config is **absent** and the scope's plan would uninstall a plugin or remove a marketplace, the read pass aborts that scope's plan as CFG-03 aborts an invalid config: one `(failed)` row naming `claude-plugins.json` with a closed-set reason, a remedy that says to restore the file or run `/claude:plugin reset --keep-data` (reset's RST-06 trigger writes the config from the recorded state, and its tolerant reader accepts generation 4), no plan, no change. `apply`, the load with and without `autoapply`, and `pending` share the rule, so `pending` shows the row the load and `apply` stop on. A plan with no uninstall and no removal (for example every record declared in the local file, or an empty state) runs as today. — **Reversibility:** reversible — one condition in the read pass; it adds a user-visible row, so it ships with a cucumber scenario.
- `autoapply on|off` writing the base config: when the base config is absent and the scope's state holds a record the local config does not declare, `autoapply` refuses with the same remedy and writes nothing, because a fresh `{ "autoapply": ... }` base would make the next `apply` uninstall everything. With no such record it creates the file as today. — **Reversibility:** reversible.
- The other write-back commands (install, uninstall, enable, disable, marketplace add/remove) keep creating a base config with their one entry when it is absent. A user who deleted the config and then installs has declared a new config; the plan guard above no longer fires once the base file exists. Recorded as accepted, not guarded. — **Reversibility:** reversible.
- Recorded in PROJECT.md Key Decisions under the next free D-NBC number, in the phase's first plan, as Phase 1 recorded D-NBC-01..05.

#### What replaces the AMIG-01 step in the load and in `apply`
- The per-scope MCP step becomes the hold-back alone. `McpMigrationInput` / `McpMigrationStep` / `migrateMcpEntries` are renamed to names that say "MCP load step" (exact names at Claude's discretion), and the pi-subagents child keeps injecting the no-op step, so a child still writes no MCP file (D-MB-12). The hold-back still runs after the read pass, under the scope's lock, also when the config is invalid, and never escapes the load (NFR-2). — **Reversibility:** reversible.
- The hold-back's MCP config notices (`comments-dropped` and the others it emits) go through the existing `notifyMcpConfigNotices` path, which `notifyMcpMigration` already used when it had no rows. A throw out of the hold-back stays user-visible (it is never only a debug line) and never aborts either scope's reconcile; which surviving surface carries it is Claude's discretion. — **Reversibility:** reversible.
- The `mcp-migration` kind leaves the JSON and RPC wire, the wire schema (`npm run schema:generate`), `docs/json-output.md`, and the catalog tests in the same plan as its producer, because `test/architecture/json-output-docs.test.ts` and the wire-schema test gate them. The wire `schemaVersion` stays 1: a consumer never receives the kind again, and no remaining kind changes shape. — **Reversibility:** costly — the published wire schema loses a kind.

#### What the install family does with `mcp.json` now
- Stage, unstage, update, and prune read and write only `mcp-adapter.json` (and Pi's built-in registrations). A marked entry an earlier release left in `mcp.json` is byte-identical after install, update, uninstall, and prune (SC 3); Pi's built-in MCP may still run it under its old name until the user runs `reset`, which the generation warning already demands for any scope an earlier release wrote. — **Reversibility:** reversible.
- The pi-mcp-adapter leftovers that the AMIG-01 code removed under legacy names (marker-less `/mcp-adapter disable` stubs in the project `mcp-adapter.json`, and direct-tools panel copies) are not carried into `reset`: they carry no marker, and reset removes only what carries the extension's marker (D-NBC-05, AG-5 / MC-5 ownership). They name no live server, so pi-mcp-adapter ignores them. — **Reversibility:** reversible — a later change can teach reset/legacy to recognize them.

#### Removal order and gates
- Each removal lands with its unit tests, integration tests, feature files, and step definitions in the same plan (milestone Green gate; `check:features` fails on an unused step, `fallow dead-code` on an orphan). Known removals: `test/persistence/migrate-config.test.ts`, `test/orchestrators/reconcile/mcp-migration.test.ts`, `test/bridges/mcp/legacy.test.ts`, `test/architecture/mcp-migration-notice.test.ts`, `features/plugin/config-migration.feature`, `features/mcp-server/legacy-move.feature`, their steps, and the MIG-01 references in `test/integration/load-reconcile-race.test.ts` and `test/orchestrators/reconcile/apply-outcomes.test.ts`.
- The module README `orchestrators/reconcile/README.md` changes with the code it describes (MIG-01 and AMIG-01 paragraphs); prose pages under `docs/` other than `json-output.md` wait for Phase 7.

#### Decided autonomously
- [Tests] Q: "Behavioral coverage" → Selected: "Scenarios: a scope with `state.json` and no `claude-plugins.json` gets no config from a load, `apply`, `pending`, or `autoapply`, and shows the fail-safe row with the reset remedy; a scope whose every record is declared in `claude-plugins.local.json` and has no base config applies normally; a load with a marked `mcp.json` entry prints no move notice and leaves `mcp.json` and `mcp-adapter.json` byte-identical; install, update, and uninstall of an MCP plugin leave a marked `mcp.json` entry byte-identical while the servers still reach `mcp-adapter.json` (adapter profile) or Pi's built-in MCP (builtin profile, `@mcp`)" — test-only.
- [Layout] Q: "Where does the absent-config guard live?" → Selected: "One pure function beside `planReconcile` that `read-pass.ts` (load and apply) and `pending.ts` both call after planning" — internal.
- [Scope] Q: "Is info's read of Pi's `mcp.json` a legacy reader under RMV-03?" → Selected: "No. It reads the user's own servers in Pi's config to report overrides (BLT-04/05), not the extension's marked entries; it stays" — the requirement text targets install, update, and uninstall.

### Claude's Discretion
- The fail-safe row's closed-set reason token and exact remedy wording within the notification grammar (subject-first, a `Warning:`/`Error:` label followed by a summary).
- Names of the renamed MCP load-step types.
- Plan decomposition: MIG-01 removal (reconcile + pending + autoapply-setting + guard) and AMIG-01 removal (bridge + update-swap + prune-rollback + notification family) touch disjoint files except `read-pass.ts`, `apply.ts`, and `load.ts`; sequence those shared files or give them to one plan.

### Deferred Ideas (OUT OF SCOPE)
- Guarding the write-back commands against creating a base config over undeclared records (see the accepted decision above): not needed while the plan guard covers the load and `apply`; revisit if a user report shows the deleted-config case.
- Prose under `docs/` (the "Legacy mcp.json entries" section of `docs/mcp-compatibility.md`, the upgrade notes) and the NFR-10 wording: Phase 7.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RMV-02 | No code outside `reset` writes `claude-plugins.json` from state. The first-run migration leaves the load, `apply`, `pending`, and `autoapply`. [VERIFIED: .planning/REQUIREMENTS.md:38] | "MIG-01 call-site inventory" (4 production importers, all listed); the absent-config guard seam in `readScopeLocked` and pending's loop; the autoapply refusal; Plan 04-01 |
| RMV-03 | The load-time move from `mcp.json` to `mcp-adapter.json` and its notice are gone, and install, update, and uninstall no longer read `mcp.json`. [VERIFIED: .planning/REQUIREMENTS.md:39] | "AMIG inventory" (load step, stage, unstage, update-swap, prune-rollback, install-outcome, notification family, wire); hidden orphans; Plans 04-02, 04-03, 04-04 |
</phase_requirements>

## Summary

Both migrations hang off one hub: `orchestrators/reconcile/read-pass.ts`. Its `readScopeLocked` calls `migrateFirstRunConfig` under the scope lock before it loads the merged config (MIG-01). Its `openScopePass` then runs the per-scope MCP step, `defaultMcpStep`, which runs `migrateLegacyMcpEntries` (AMIG-01) and then `withholdUnreadableOptionServers` (D-PG10-25). MIG-01 has exactly four production importers: `read-pass.ts`, `pending.ts` (`buildConfigFromState` in `mergedViewForPlanning` and `layerMarketplaceGapBlocks`), `autoapply-setting.ts`, and the `MigrateConfigSaveError` sentinel in `apply-outcomes.ts`. No gate file (`.fallowrc.json`, `eslint.config.js`, `rule-packs/architecture.json`, `sonar-project.properties`, `test/architecture/gate-targets.ts`) names `migrate-config.ts`, `mcp-migration.ts`, or `bridges/mcp/legacy.ts`, so no gate entry changes.

The AMIG removal is wider than the CONTEXT list. It reaches into the install family (the `stage.ts` replace that removes legacy entries, `unstage.ts`'s second write target, `update-swap.ts`'s explicit `removeLegacyMcpEntries` call, `install-outcome.ts`'s legacy notice push, and `prune-rollback.ts`'s `mcp.json` snapshot). The removal also orphans seven things that fallow or `tsc` will flag: `makeRecordedShaPresenceProbe` and its private helper `readUsableMirrorSha` (`git-source-probe.ts`), the `withPluginServers` export (`adapter-doc.ts`), `McpUnstagePartialError` with its `marketplace/shared.ts` arm, the `leftover-removed` MCP config notice kind (its only producers are `stage.ts` and `legacy.ts`), and the "release 0.19.2 mcp.json" step in `legacy-move.steps.ts`, which the reset features still use. The `subagent-child.feature` scenario that asserts the parent's later move must be rewritten.

The fail-safe guard has one clean seam. In `readScopeLocked` it goes after the CFG-03/LAYER-06 check and after the final (toggled) plan is computed, before `finish`: return `{ plan: undefined, invalidOutcomes: [row] }`. The load already routes `invalidOutcomes` to `configOutcomes`, which pending's block reports. In `pending.ts` it goes right after `firstPlan = planFor(firstVerdict)`: push a block and `continue`. One pure predicate beside `planReconcile` in `plan.ts` serves both, and `autoapply-setting.ts` can reuse it by planning `mergeScopeConfigs({}, local)` against state.

**Primary recommendation:** Run four plans in three waves. Wave 1 has two parallel plans: MIG-01 removal plus the guard, and the unstage/update-swap/prune-rollback legacy removal. Wave 2 removes the AMIG load step together with the `mcp-migration` notification family and every `legacy.ts` export that only `mcp-migration.ts` used. Wave 3 removes the stage legacy branch and the rest of `legacy.ts`, and adds the SC-3 byte-identical scenarios. Each plan's deletions share a commit with the code that last consumed them.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Absent-config fail-safe predicate | `orchestrators/reconcile/plan.ts` (pure, beside `planReconcile`) | — | CONTEXT [Layout] decision; pure, no I/O, so it stays out of `NETWORK_SEAMS` |
| Fail-safe row in load/apply | `orchestrators/reconcile/read-pass.ts` `readScopeLocked` | `apply-outcomes.ts` (`invalid-block` outcome), `notify.ts` (renders it) | The CFG-03 abort already lives here and returns `{ plan: undefined, invalidOutcomes }` |
| Fail-safe block in pending | `orchestrators/reconcile/pending.ts` | `reconcile.messaging.ts` (cause sentence) | Pending builds its own `MarketplaceRows<PendingMsg>` blocks |
| autoapply refusal | `orchestrators/reconcile/autoapply-setting.ts` `writeUnderLock` | `plan.ts` predicate | The only MIG-01 write outside the read pass |
| Per-scope MCP load step (hold-back only) | `orchestrators/reconcile/read-pass.ts` (`openScopePass`) | `option-withhold.ts`, `bridges/mcp/option-withhold.ts` | D-PG10-25 stays; AMIG step leaves |
| MCP config notice delivery | `shared/notification-dispatch.ts` `notifyMcpConfigNotices` | — | Sole carrier after `notifyMcpMigration` goes |
| MCP adapter file writes (install family) | `bridges/mcp/{stage,unstage}.ts` | `orchestrators/plugin/{install-outcome,update-swap,prune-rollback}.ts` | After the phase, only `mcp-adapter.json` and built-in registrations |
| Legacy `mcp.json` removal | `orchestrators/reset/legacy/mcp-json.ts` + `sweep.ts` | — | Untouched; reset's own reader, which imports nothing being deleted |

## Standard Stack

No new libraries. The phase deletes code and reuses existing modules.

### Core (existing, reused)
| Module | Purpose | Why Standard |
|---------|---------|--------------|
| `persistence/config-io.ts` `ConfigLoadResult` | `absent` / `invalid` / `valid` trichotomy the guard keys on | [VERIFIED: persistence/config-io.ts:116-119] `export type ConfigLoadResult = \| { readonly status: "absent" } \| { readonly status: "invalid"; readonly filePath: string; readonly error: string } \| { readonly status: "valid"; readonly filePath: string; readonly config: ScopeConfig };` |
| `persistence/config-merge.ts` `ScopeLoadOutcome` | `merged`, `base`, `local` | [VERIFIED: persistence/config-merge.ts:71-75] `export interface ScopeLoadOutcome { readonly merged: MergedConfig; readonly base: ConfigLoadResult; readonly local: ConfigLoadResult; }` |
| `orchestrators/reconcile/types.ts` `ReconcilePlan` | Buckets the guard reads | [VERIFIED: orchestrators/reconcile/types.ts:287-298] `readonly marketplacesToRemove: readonly PlannedMarketplaceRemove[];` … `readonly pluginsToUninstall: readonly PlannedPluginUninstall[];` |
| `apply-outcomes.ts` `InvalidBlockOutcome` | The fail-safe row shape (no new wire value) | [VERIFIED: orchestrators/reconcile/apply-outcomes.ts:714-717] `readonly kind: "invalid-block"; readonly scope: Scope; readonly basename: string;` plus `reason: ContentReason` and optional `cause` |
| `shared/notification-types.ts` `Reason` | Closed-set token for the row | [VERIFIED: shared/notification-types.ts:14-16] `export type Reason = … \| "not found"` |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `invalid-block` + `"not found"` | A new outcome kind / new reason token | A new token widens the closed `Reason` set, the wire schema, `docs/json-output.md`, and the catalog. Reuse adds nothing to the wire. Recommend reuse |
| Predicate in `plan.ts` | New module `absent-config-guard.ts` | A new source file needs its own test pair (`test:corresponding`) and a fallow zone check. `plan.ts` (1073 lines) already has `plan.test.ts`. Either satisfies CONTEXT; prefer `plan.ts` |

**Installation:** none.

## Package Legitimacy Audit

No external packages are installed in this phase.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Architecture Patterns

### System Architecture Diagram (after the phase)

```
resources_discover / /claude:plugin apply / pending / autoapply
        │
        ▼
 Phase 3 generation pre-check (load.ts, edge gate)  ── other generation ──▶ refused (Phase 3)
        │ current generation (schemaVersion 4)
        ▼
 readScopeLocked (under scope lock, write-free)
   loadState ─▶ loadMergedScopeConfig ─▶ CFG-03 invalid? ──yes──▶ invalidOutcomes (failed rows), no plan
                                         LAYER-06 gap?   ──yes──▶ invalidOutcomes, no plan
                                              │ no
                                              ▼
                    verdict ─▶ planReconcile ─▶ toggled plan
                                              │
                       base absent AND (uninstall or marketplace remove)? ──yes──▶ invalidOutcomes:
                                              │ no                              [claude-plugins.json (failed) {not found}
                                              ▼                                  cause: restore or reset --keep-data], no plan
                                         finish(plan)
        │
        ▼
 openScopePass ─▶ MCP load step (hold-back only; child: no-op)
                    ├── notices ─▶ accumulators.mcpConfigNotices ─▶ notifyMcpConfigNotices
                    └── throw   ─▶ invalid-block row (mcp-adapter.json) in outcomes; plan still runs
        │
        ▼
 load: pending block report  |  apply: steps ─▶ cascade ─▶ notifyMcpConfigNotices
```

The `pending` command follows the same order in its own loop. It shows the same `claude-plugins.json` row as a block and continues with the next scope.

### Pattern 1: The fail-safe guard (one predicate, three callers)

**What:** A pure function that reports whether a scope's plan would uninstall or remove something while its base config is absent.
**When to use:** In `readScopeLocked` after the toggled plan is computed, in `pending.ts` after `firstPlan`, and in `autoapply-setting.ts` before the base write.

```typescript
// Sketch for orchestrators/reconcile/plan.ts. The predicate name is [ASSUMED];
// the field names are quoted from types.ts:287-298 and config-io.ts:116-119.
export function plansRemovalWithoutBaseConfig(
  base: ConfigLoadResult,
  plan: ReconcilePlan,
): boolean {
  return (
    base.status === "absent" &&
    (plan.pluginsToUninstall.length > 0 || plan.marketplacesToRemove.length > 0)
  );
}
```

Seam in `readScopeLocked`. Today's code [VERIFIED: orchestrators/reconcile/read-pass.ts:388-405]:

```typescript
      const firstPlan = withMarketplaceSourceRepairs(
        outcome.merged,
        state,
        planReconcile(outcome.merged, state, scope, firstVerdict),
      );
      ...
      return finish({ merged: outcome.merged, state, locations: loc, verdict, plan: toggled });
```

Insert before the `return finish(...)`:

```typescript
      if (plansRemovalWithoutBaseConfig(outcome.base, toggled)) {
        return { plan: undefined, invalidOutcomes: [absentBaseConfigOutcome(scope, loc)] };
      }
```

`absentBaseConfigOutcome` is [ASSUMED] as a name. It builds `{ kind: "invalid-block", scope, basename: path.basename(loc.baseConfigJsonPath), reason: "not found", cause: new Error(composeAbsentBaseConfigCause(scope)) }`. Note that `{ status: "absent" }` carries no `filePath` [VERIFIED: persistence/config-io.ts:117], so the basename must come from `loc.baseConfigJsonPath`.

The `{ plan: undefined, invalidOutcomes }` return already exists for CFG-03 [VERIFIED: orchestrators/reconcile/read-pass.ts:359-360] `if (invalidOutcomes.length > 0) { return { plan: undefined, invalidOutcomes }; }`. `openScopePass` routes the rows [VERIFIED: orchestrators/reconcile/read-pass.ts:604-605] `if (readResult.invalidOutcomes.length > 0) { (input.configOutcomes ?? input.outcomes).push(...readResult.invalidOutcomes);`.

Seam in `pending.ts` [VERIFIED: orchestrators/reconcile/pending.ts:482-488]:

```typescript
    const view = mergedViewForPlanning(outcome, state);
    ...
    const firstPlan = planFor(firstVerdict);
```

After the phase, `view` is `outcome.merged`, `mergedViewForPlanning` is deleted, and the guard runs on `firstPlan`. Pending's uninstall bucket does not depend on the toggle verdict, so checking `firstPlan` gives the same answer as checking the toggled plan [ASSUMED]. The executor confirms this with a unit test. When the guard fires, push a block built like `buildLayerGapBlock` [VERIFIED: orchestrators/reconcile/pending.ts:177-199] (name = basename, one failed plugin row with `cause`, `severity: "error"`, `needsReload: false`) with reason `"not found"`, then `continue`.

`layerMarketplaceGapBlocks` must stop projecting from state. Today [VERIFIED: orchestrators/reconcile/pending.ts:230-231] `const base = outcome.base.status === "valid" ? outcome.base.config : buildConfigFromState(state, local);`. Replace this with the same reading that `read-pass.ts` `layerMarketplaceGapOutcomes` uses (`declaredConfig(outcome.base)`, [VERIFIED: orchestrators/reconcile/read-pass.ts:146-149]). Then pending and the load agree again.

### Pattern 2: The autoapply refusal

Today [VERIFIED: orchestrators/reconcile/autoapply-setting.ts:191-201]:

```typescript
    if (filePath === loc.baseConfigJsonPath) {
      let state: ExtensionState;
      try {
        state = await loadState(loc.extensionRoot);
      } catch (error) {
        return { kind: "state-unreadable", error };
      }
      ...
      await migrateFirstRunConfig(loc, state);
    }
```

Replace the call with a check. When `loadConfig(loc.baseConfigJsonPath)` reads `absent`, plan `mergeScopeConfigs({}, local)` against `state` with `planReconcile` (it has a default verdict, [VERIFIED: orchestrators/reconcile/plan.ts:1027-1031] `verdict: ScopeSatisfactionVerdict = NO_HELD_DECLARERS,`). If the predicate fires, return a new `WriteOutcome` arm (for example `{ kind: "base-absent" }`) that `notifySetFailure` renders with subject `claude-plugins.json`, reason `"not found"`, and the same cause sentence. This makes the autoapply rule exactly "would the next `apply` stop on the guard". It counts marketplace records as well as plugin records (see Open Question 3).

### Pattern 3: The MCP load step after AMIG-01

Today [VERIFIED: orchestrators/reconcile/read-pass.ts:443-446]:

```typescript
async function defaultMcpStep(input: McpMigrationInput): Promise<void> {
  await mcpStepIsolated(input, migrateLegacyMcpEntries);
  await mcpStepIsolated(input, withholdUnreadableOptionServers);
}
```

A throw becomes a `stopped` row in the migration channel [VERIFIED: orchestrators/reconcile/read-pass.ts:453-462] `input.rows.push({ kind: "stopped", scope: input.scope, detail: redactAbsolutePaths(errorMessage(err)), });`. That channel leaves with the `mcp-migration` kind, so the throw needs a new surface. Recommended: reuse the `runScopeIsolated` coercion [VERIFIED: orchestrators/reconcile/read-pass.ts:485-499], which pushes `{ kind: "invalid-block", scope, basename: "state.json", reason: classifyReadPassThrow(err), cause: new Error(redactAbsolutePaths(errorMessage(err))) }` into `outcomes`. Add a basename parameter (default `"state.json"`) so the hold-back row names `mcp-adapter.json`, the file it rewrites. The row lands in `outcomes` (not `configOutcomes`), so the load prints it through `notifyScopeOutcomes` and `apply` puts it in the cascade. The step runs after the read pass and the plan still runs, so the throw never aborts the reconcile. This meets the CONTEXT rule: user-visible and non-aborting.

Renames (Claude's discretion, recommended):

| Today | After | Notes |
|-------|-------|-------|
| `McpMigrationInput` (`types.ts:417-423`) | `McpLoadStepInput` = `{ scope; cwd; notices: McpConfigNotice[] }` | `plan` and `rows` drop. The hold-back takes only `Pick<…,"scope"\|"cwd"\|"notices">` today, so `plan` has no remaining reader [ASSUMED: A4; re-check `option-withhold.ts` at execution] |
| `McpMigrationStep` (`types.ts:426`) | `McpLoadStep` | |
| `migrateMcpEntries?` in `ApplyReconcileOptions`, `LoadReconcileOptions`, `ScopePassInput` | `mcpLoadStep?` | Child injects the no-op (`NO_MCP_MOVE` in `load.ts`, rename to `NO_MCP_LOAD_STEP`) |
| `ScopePassAccumulators.migration: { rows; notices }` | `mcpConfigNotices: McpConfigNotice[]` | Touches `apply.ts`, `load.ts`, `reset.ts:330`, `reset.test.ts:249` |
| `migrateScopeIsolated`, `defaultMcpStep`, `mcpStepIsolated` | `runMcpLoadStep` (one function) | With one default step, the two-layer isolation collapses |
| `notifyScopePasses` calls `notifyMcpMigration` | calls `notifyMcpConfigNotices(ctx, run, accumulators.mcpConfigNotices)` | [VERIFIED: orchestrators/reconcile/read-pass.ts:675] `notifyMcpMigration(ctx, run, accumulators.migration);` |

Delivery invariant: `notifyMcpMigration` sends notices even when there are no rows [VERIFIED: shared/notification-dispatch.ts:410-413] `if (report.rows.length === 0) { notifyMcpConfigNotices(ctx, run, report.notices); return; }`. `apply.ts` `reportApplyPasses` returns early when there is no cascade. The hold-back notices must still go out when the pass has no outcomes, so call `notifyMcpConfigNotices` unconditionally in `notifyScopePasses` (and in `load.ts` `readOnlyPass`). Do not move the call behind the cascade check.

### Anti-Patterns to Avoid
- **Coercing an absent base to "empty desired state" without the guard:** this is the CFG-03 mass-uninstall hazard in a new form. The guard must run in every planner caller: `readScopeLocked` (load, apply, the apply refresh `readPlainPlanForScope`, and `createScopeDependencyInstall`) and pending.
- **Leaving `export` on a function whose last consumer you deleted:** fallow `dead-code` fails, because a test-only consumer does not count in production mode. See the orphan table.
- **Moving `notifyMcpConfigNotices` behind the cascade check in `reportApplyPasses`:** it silently drops hold-back notices on an apply with nothing to change.
- **Deleting `legacy.ts` while `mcp-migration.ts` or `stage.ts` still imports it:** each plan's own worktree must typecheck. See the wave split.
- **Literal `schemaVersion` in new fixtures:** import `STATE_SCHEMA_VERSION` (CONTEXT specifics, Phase 3 Pitfall 1).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Fail-safe row rendering | A new outcome kind or wire value | `invalid-block` outcome + `notify.ts` existing arm (`notify.ts:1228`) | Already renders `(failed)` with reasons and a cause child row; no schema change |
| Pending failure block | New block grammar | `buildLayerGapBlock` shape in `pending.ts` | Same row grammar the load prints |
| Throw isolation for the hold-back | New try/catch row kind | `runScopeIsolated` (add a basename parameter) | Existing WR-01 coercion, redaction included |
| "Would apply uninstall?" for autoapply | A state-vs-local diff | `planReconcile(mergeScopeConfigs({}, local), state, scope)` + the shared predicate | One rule for all three callers |
| Writing the config from state as a remedy | Any new writer | `/claude:plugin reset --keep-data` (RST-06 in `orchestrators/reset/sweep.ts`) | RMV-02: no code outside reset writes config from state |

**Key insight:** every surface this phase needs already exists. The work is deletion, a rename, and one predicate.

## Runtime State Inventory

| Category | Items Found | Action Required |
|----------|-------------|------------------|
| Stored data | (1) Users' `<scopeRoot>/mcp.json` may hold marked entries from releases up to 0.19.2. After the phase, no load or command touches them; `reset` removes them (D-NBC-05). (2) A current-generation scope whose user deleted `claude-plugins.json`: no longer regenerated; the guard reports it. (3) Marker-less pi-mcp-adapter disable stubs and panel copies under old names: left in place (CONTEXT decision) | None (code edit only). No data migration: that is the point of the phase |
| Live service config | Pi's built-in MCP may still run a legacy `mcp.json` entry under its old name until `reset` (CONTEXT, SC 3). pi-mcp-adapter reads `mcp.json` as one of its sources | None; Phase 3's generation warning already sends earlier-release scopes to `reset` |
| OS-registered state | None. The extension registers no OS-level tasks or services [VERIFIED: ARCHITECTURE.md describes only Pi event handlers] | None |
| Secrets/env vars | None. Neither migration reads an env var. `shared/session-env.ts:113-118` has a comment and a guard about legacy `mcp.json` entries; that is RMV-06 (Phase 6) | None in Phase 4 |
| Build artifacts | `schema/claude-plugin.schema.json` is generated (`npm run schema:generate`) and committed; it must be regenerated in the plan that drops the `mcp-migration` kind. `test/live-uat/mcp-adapter-canary.mjs` plus `test/live-uat/fixtures/mcp-adapter-canary/legacy-v0.19.2.json` drive the removed move (outside the typed tree, ESLint-ignored) | Regenerate schema (Plan 04-03); delete or update the canary (Open Question 5) |

## MIG-01 call-site inventory (RMV-02)

| File | Site | Action |
|------|------|--------|
| `persistence/migrate-config.ts` | `buildConfigFromState` (l.136), `migrateFirstRunConfig` (l.252), private `isHeldByDependencyCheck`, legacy autoupdate read | **Delete file.** No importer outside the four below [VERIFIED: grep over extensions/test/features/scripts] |
| `orchestrators/reconcile/read-pass.ts` | l.33 import; l.42 `MigrateConfigSaveError` import; l.312-321 try/`migrateFirstRunConfig`/catch; `readPassFailureOutcome` l.424-435 (`isMigrateSave` arm) | Delete the call and the arm: every read-pass throw then names `state.json`. Add the guard before `finish` |
| `orchestrators/reconcile/pending.ts` | l.60 import; `layerMarketplaceGapBlocks` l.230-231; `mergedViewForPlanning` l.274-281; l.479-482 call site | Delete projection; use `outcome.merged` and `declaredConfig(outcome.base)`; add the guard block |
| `orchestrators/reconcile/autoapply-setting.ts` | l.32 import; header comment l.18-21; l.201 call | Replace with the refusal arm |
| `orchestrators/reconcile/apply-outcomes.ts` | `MigrateConfigSaveError` l.889-904 [VERIFIED: quoted above] | Delete class + `apply-outcomes.test.ts` `describe("MigrateConfigSaveError")` (~l.975-1000) |
| `orchestrators/reconcile/types.ts` | l.49 comment naming `buildConfigFromState` | Rewrite comment |
| `orchestrators/reconcile/README.md` | l.63 (`isHeldByDependencyCheck`), l.74 (`migrateFirstRunConfig` fires first), l.112 (`mergedViewForPlanning`) | Rewrite paragraphs |
| `orchestrators/reset/sweep.ts` | Header says it "never runs the MIG-01 read pass" | Comment only; optional wording fix. Reset imports nothing from `migrate-config.ts` |

`readPassForScope` and `readPlainPlanForScope` both go through `readScopeLocked`, so they need no separate edit. The apply refresh and `createScopeDependencyInstall` receive `plan: undefined` when the guard fires (Open Question 7).

## AMIG inventory (RMV-03): every reader/writer of `<scopeRoot>/mcp.json`

| File | Reads/writes `mcp.json` | Action |
|------|------|--------|
| `orchestrators/reconcile/mcp-migration.ts` (953 l.) | Load-time move | **Delete** + its test |
| `bridges/mcp/legacy.ts` (416 l.) | Owners, names, removal, disable stubs | **Delete** + `legacy.test.ts` (two waves; see split) |
| `bridges/mcp/stage.ts` | `readLegacyMcpNames(locations.mcpJsonPath, …)` l.607; `legacyPath: locations.mcpJsonPath` l.622; snapshot of `mcpJsonPath` l.798-801; `removeLegacy`, `leftoverNotices`, `_legacy`, `restoreFiles` legacy stop; imports l.72-78 [VERIFIED: read this session] | Remove legacy branch; the replace writes only `mcp-adapter.json` |
| `bridges/mcp/unstage.ts` | `legacyTarget = await readUnstageTarget(… locations.mcpJsonPath …)` l.247-257; partial-failure throw l.218 | Single target; delete the `withPluginServers` branch of `compose` and the `McpUnstagePartialError` throw (unreachable with one target, which would break 100% direct coverage) |
| `bridges/mcp/types.ts` | `PreparedMcpStaged._legacy`, `McpReplacementReplaced.legacy`, `LegacyMcpOwner`, `McpLeftoverPlace`, `ProjectDisableStubOwner`, `RemoveLegacyMcpInput`, `RemoveLegacyMcpResult` | Delete members/types with their last consumer |
| `bridges/mcp/index.ts` | Re-exports from `./legacy.ts` | Delete re-exports + `index.test.ts` l.105-160 cases |
| `orchestrators/plugin/install-outcome.ts` | l.1523-1525 [VERIFIED] `if (installCtx.mcpReplacement.kind === "replaced") { installCtx.mcpConfigNotices.push(...installCtx.mcpReplacement.legacy.notices); }`; undo comment "`mcp.json` first" | Delete push; fix comment; tests l.3344, 3380 |
| `orchestrators/plugin/update-swap.ts` | l.1384-1389 [VERIFIED] `const legacy = await removeLegacyMcpEntries({ … }); mcpConfigNotices = [...mcpConfigNotices, ...legacy.notices];`; import l.83; doc l.1282-1306 | Delete call; tests l.2703, 2743 |
| `orchestrators/plugin/prune-rollback.ts` | l.433-441 snapshot of `locations.mcpJsonPath`; snapshot indices used at l.471, 513 | Delete snapshot; renumber indices; retarget `prune-rollback.test.ts` uses of `mcpJsonPath` (~35, as a generic metadata vehicle) to the adapter path |
| **Stays:** `bridges/mcp/builtin-overrides.ts`, `orchestrators/plugin/info-mcp-status.ts` (`mcpJsonFiles` l.184-186) | Pi's own `mcp.json` override read (BLT-04/05) | Keep (CONTEXT [Scope]) |
| **Stays:** `bridges/mcp/collision-slots.ts` `walkMcpSources` | Reads pi-mcp-adapter's nine sources incl. `<agentDir>/mcp.json`, `<cwd>/.pi/mcp.json` for the AFILE-05/MC-4 collision check | Keep (Open Question 2) |
| **Stays:** `orchestrators/reset/legacy/mcp-json.ts`, `orchestrators/reset/sweep.ts` | Reset's own legacy reader/remover; imports only `adapter-doc` (`readMcpConfigDoc`, `PI_MCP_SERVER_KEYS`), `marker.ts` (`markerOwnerOf`), `atomicWriteJson` | Keep; nothing it imports is deleted |
| **Stays:** `persistence/locations.ts` `mcpJsonPath` | Used by reset and the info read | Keep (CONTEXT) |

### Hidden orphans the removal creates (fallow `dead-code` / `tsc noUnusedLocals`)

| Symbol | Why it orphans | Fix (same commit as the consumer's removal) |
|--------|---------------|------|
| `makeRecordedShaPresenceProbe` (`orchestrators/plugin/git-source-probe.ts:216`) | Only consumer is `mcp-migration.ts:113,305` [VERIFIED: grep] | Delete + `git-source-probe.test.ts` `describe("makeRecordedShaPresenceProbe")` (l.19 import, l.314-~560) |
| `readUsableMirrorSha` (`git-source-probe.ts:134`, private) | Only caller is `makeRecordedShaPresenceProbe` (l.228) [VERIFIED: grep] | Delete (`noUnusedLocals` fails otherwise) |
| `withPluginServers` export (`bridges/mcp/adapter-doc.ts:410`) | After unstage drops its non-adapter branch, only an internal use (l.664) and `adapter-doc.test.ts` remain [VERIFIED: grep] | Drop `export`; test through `withPluginServersKeepingChoices` or the public writer |
| `McpUnstagePartialError` (`shared/errors-bridges.ts:199-215`) | Thrown only for a later target failing after an earlier write; one target makes it unreachable | Delete class, `marketplace/shared.ts:48` import + `instanceof` arm l.637-645, tests in `errors-bridges.test.ts` (5 refs), `marketplace/shared.test.ts` l.969/1012/1085/1115, `unstage.test.ts` l.1071/1232/1283/1328 |
| `McpLeftoverRemovedNotice` / `leftover-removed` kind | Producers are only `stage.ts` (legacy branch) and `legacy.ts` | Delete from types, resolve, mcp, json, wire, schema, `docs/json-output.md` (l.526, 978), `docs/output-catalog.md` block `mcp-leftover-removed` (~l.5511), `test/architecture/mcp-config-notices.test.ts` l.88 (Open Question 1) |
| `legacy-move.steps.ts` step "the mcp.json file of the {word} scope holds this text, as release 0.19.2 wrote it:" | Used by `reset-upgrade.feature:85`, `reset-earlier-releases.feature:20,72` | Move the step + helpers (`mcpJsonText`, `markedEntriesByPlugin`, `pluginRootOf`) to `features/step_definitions/plugin/reset.steps.ts` before deleting `legacy-move.steps.ts` |
| `legacy-move.steps.ts` steps "…holds the user's own servers before the legacy move…" and "…holds no plugin options, as an earlier release wrote it" | Only `legacy-move.feature` | Delete with the feature |
| `features/lib/mcp-configuration.ts` `legacyMcpServers`, `writeLegacyMcpConfig` | Still used by reset steps and `subagent-child` | Keep unless the last user goes; run `check:features` + `npx fallow dead-code` |
| `test/integration/mcp-plugin-seed.ts` `seedLegacyMcpInstall`, `mcpJsonPath` writes l.123-146 | Only the deleted integration tests use them | Delete if orphaned |

## Notification family removal (`mcp-migration` kind)

| File | Sites |
|------|-------|
| `shared/notification-types.ts` | `McpMigration*Row` types (~l.1557-1730), `McpMigrationSurface` (~1758), `LoadSurface` union member (~1802), `McpMigrationReport` |
| `shared/notification-dispatch.ts` | `notifyMcpMigration` (l.399-416); `case "mcp-migration"` in the presentation switch (~l.133) |
| `shared/notification-resolve.ts` | `resolveMcpMigration`, `ResolvedMcpMigration`, redact/compare helpers (~l.650-1080) |
| `shared/notification-grammar.ts` | ~l.1439, 1501 |
| `shared/notification-mcp.ts` | `composeMcpMigrationText` and row-line helpers (~l.175-306) |
| `shared/notification-json.ts` | ~l.182, 295-340 |
| `shared/notification-wire.ts` | ~l.9-12, 230-255, 851, 901 |
| `schema/claude-plugin.schema.json` | regenerate with `npm run schema:generate` |
| `docs/json-output.md` | `#### mcp-migration` (~l.538), `mcp-migration-row` (~l.812-826), `McpMigrationRowKind` (~l.984). Its own text (~l.166) says removing a kind keeps the version at 1 |
| `docs/output-catalog.md` | Blocks `mcp-migration-moved`, `-stopped`, `-left-in-place`, `-removed`, `-unfinished` (~l.5577-5660), under "## Out-of-band notifications". `catalog-parser.ts` recognizes only `/claude:plugin …`, `Manual recovery anchors`, and `reconcile-applied-cascade` H2 sections [VERIFIED: test/architecture/catalog-uat/catalog-parser.ts:21-22] `/^## (\`(\/claude:plugin [^\`]+)\`\|Manual recovery anchors\|reconcile-applied-cascade)\s*$/`, so deleting these blocks changes no catalog count |
| Tests | delete `test/architecture/mcp-migration-notice.test.ts`; edit `catalog-uat/catalog-wire.test.ts` (~l.177, 240, 343, 524), `wire-schema.test.ts`, `json-output-docs.test.ts`; `test/shared/notification-{dispatch,grammar,json,mcp,resolve,wire,types}.test.ts` |

Phase 3 plan 03-02 edits the same notification files, schema, `docs/json-output.md`, `catalog-wire.test.ts`, `json-output-docs.test.ts`, and `.fallowrc.json` (it adds the generation kind). Plan against its result.

## Tests, fixtures, and scenarios to delete or rewrite

**Delete outright**
- `test/persistence/migrate-config.test.ts`
- `test/orchestrators/reconcile/mcp-migration.test.ts`
- `test/bridges/mcp/legacy.test.ts`
- `test/architecture/mcp-migration-notice.test.ts`
- `test/integration/mcp-migration.test.ts` (AMIG-02 fault injection)
- `test/integration/mcp-verdict-migration.test.ts` (all cases are AMIG-01)
- `features/plugin/config-migration.feature` (13 scenarios after Phase 3 03-10 drops the two 0.4.3 ones). Two non-MIG behaviors must survive in the replacement feature: "A load reports a config that is not valid and keeps it byte for byte" (CFG-03, l.137) and "A load reports an unreadable local config and writes no project config" (l.159). The LAYER-06 scenarios at l.185 and l.213 ("before the first-run migration") change meaning; see Open Question 6
- `features/mcp-server/legacy-move.feature` (23 scenarios) + `features/step_definitions/mcp-server/legacy-move.steps.ts` (after moving the shared 0.19.2 step)

**Rewrite**
- `features/plugin/subagent-child.feature` ~l.65-114, "A background child's load leaves a release 0.19.2 mcp.json for the next parent load to move". The parent no longer moves, so assert that both files stay byte-identical after the parent load as well. The step it uses lives in `features/step_definitions/mcp-configuration.steps.ts:116` and stays
- `test/integration/load-reconcile-race.test.ts`: delete the "Concurrent first-load race … legacy autoupdate" case (~l.426-) and its header text; keep RECON-06 (~l.291)
- Reconcile unit tests: `read-pass.test.ts` (~l.448, 465, 801, 841, 906, 938, 992, 1018, 1317, 1330; accumulator helper ~756-761), `load.test.ts` (~516, 547, 715, 933, 950; helpers ~525, 555, 865-903), `apply.test.ts` (~1280, 8395, 8485, 8530, 8572, 8643, 11869-11932, 12086+ `reportApplyPasses`), `types.test.ts` (~17-18, 56, 196-204), `pending.test.ts` (~543, 564, 588, 613, 647), `autoapply-setting.test.ts` (~261, 346), `apply-outcomes.test.ts` (~975-1000), `option-withhold.test.ts` (type rename), `test/orchestrators/reset/reset.test.ts` (~249 accumulator shape)
- Bridge tests: `stage.test.ts` (AMIG cases ~1206, 1238, 3248-3459, 3919-3934, 4125-4199, 4371-4389), `unstage.test.ts` (~696, 742, 784, 822, 860, 891, 960, 986, 1042, 1071, 1204, 1232, 1258, 1283, 1328), `index.test.ts`, `types.test.ts`, `adapter-doc.test.ts`
- Plugin tests: `install-outcome.test.ts` (~3344, 3380), `install-flow-ledger.test.ts` (~4599-4611: "legacy mcp.json, which the stage leaves alone"; re-check the claim), `update-swap.test.ts` (~2703, 2743), `prune-rollback.test.ts`, `uninstall.test.ts` (~508; check LIFE-04 ~3994), `update-flow.test.ts` (check MENV-04 ~11167), `git-source-probe.test.ts`, `marketplace/shared.test.ts`, `shared/errors-bridges.test.ts`
- Line numbers are at HEAD; Phase 3 shifts them. The executor rediscovers them with `grep -rn "AMIG-0\|MIG-01\|mcpJsonPath\|McpMigration\|legacy" test/`

**New scenarios (CONTEXT [Tests])**
- `features/plugin/absent-config.feature` (new; or the surviving part of config-migration.feature renamed): load / `apply` / `pending` / `autoapply on` on a scope with `state.json` and no `claude-plugins.json`; each shows the fail-safe row and writes no config. A scope whose every record is in `claude-plugins.local.json` applies normally. Plus the two CFG-03 survivors
- `features/mcp-server/legacy-entries-kept.feature` (new): a load with a marked `mcp.json` entry prints no move notice and both files stay byte-identical; install, update, and uninstall leave the marked entry byte-identical while servers reach `mcp-adapter.json` (adapter profile) or the built-in registry (`@mcp`, builtin profile)

## Gate and config entries

- `.fallowrc.json`, `eslint.config.js` (`NETWORK_SEAMS` lists `orchestrators/reconcile/{apply,types}.ts`, which stay), `rule-packs/architecture.json` (the write-file-atomic exemption for `bridges/mcp/stage.ts` and `orchestrators/plugin/prune-rollback.ts` stays: both still restore `mcp-adapter.json` bytes on rollback), `sonar-project.properties`, and `test/architecture/gate-targets.ts` name none of the deleted files [VERIFIED: grep this session]. **No gate entry changes.**
- `test/architecture/config-state-write-seams.test.ts` names `persistence/migrate.ts`; Phase 3 handles that.
- New source file (only if the guard is not put in `plan.ts`) needs a test pair for `test:corresponding`.

## AGENTS.md / codebase-map text for Phase 7 (note only; not edited in Phase 4)

- The NFR-5 text in AGENTS.md does **not** name `mcp.json` [VERIFIED: AGENTS.md Constraints, read this session].
- NFR-10 (Containment) says "`<scopeRoot>/mcp.json` (kept for legacy entries)". After this phase only `reset` writes it. Phase 7 rewords it (CONTEXT Deferred).
- `.planning/codebase/ARCHITECTURE.md` mentions the AMIG-01 move (~l.55, 170, 173, 181); `STACK.md` ~l.63 names `mcp.json`. Phase 7.

## Recommended plan split

Parallel plans must have disjoint `files_modified` and must each be green in their own worktree. The hub files (`read-pass.ts`, `load.ts`, `apply.ts`, `types.ts`) therefore go to different waves, not to parallel plans.

| Plan | Wave | Content | Key files | Commit grouping |
|------|------|---------|-----------|-----------------|
| **04-01 MIG-01 removal + fail-safe guard** | 1 | D-NBC-06 in PROJECT.md; guard predicate; read-pass guard + MIG call removal; pending; autoapply refusal; `MigrateConfigSaveError` delete; cause composer; README MIG paragraphs; new absent-config feature | `persistence/migrate-config.ts` (del), `orchestrators/reconcile/{plan,read-pass,pending,autoapply-setting,apply-outcomes,reconcile.messaging}.ts`, `README.md`, tests of each, `test/persistence/migrate-config.test.ts` (del), `test/integration/load-reconcile-race.test.ts`, `features/plugin/config-migration.feature` (del) → `features/plugin/absent-config.feature`, `features/step_definitions/config.steps.ts` (if steps change), `.planning/PROJECT.md` | `migrate-config.ts` deletion, its 4 call sites, `MigrateConfigSaveError`, and `config-migration.feature` share one commit (orphan + unused-step gates) |
| **04-02 Uninstall/update/prune stop touching `mcp.json`** | 1 | Unstage single target; `McpUnstagePartialError` removal; `withPluginServers` un-export; update-swap call removal; prune-rollback snapshot removal | `bridges/mcp/{unstage,adapter-doc}.ts`, `shared/errors-bridges.ts`, `orchestrators/marketplace/shared.ts`, `orchestrators/plugin/{update-swap,prune-rollback}.ts`, their tests, `test/orchestrators/plugin/uninstall.test.ts` | `removeLegacyMcpEntries` stays exported (still used by `stage.ts` and `mcp-migration.ts`). No feature edits: no surviving scenario runs uninstall/update over a legacy `mcp.json` [VERIFIED: grep of features] |
| **04-03 AMIG load step + `mcp-migration` notification family** | 2 (after 04-01) | Delete `mcp-migration.ts`; MCP load step = hold-back only, renames, throw → `invalid-block` row; `notifyMcpConfigNotices` wiring; delete `notifyMcpMigration` and the whole `mcp-migration` kind (types, resolve, grammar, mcp, json, wire, schema, `docs/json-output.md`, `docs/output-catalog.md` blocks, catalog tests); delete the `legacy.ts` exports only `mcp-migration.ts` used (`readLegacyMcpOwners`, `checkMcpAdapterConfig`, `projectDisableStubNames`, `removeProjectDisableStubs`) with their `index.ts` re-exports, types, and `legacy.test.ts` cases; delete `makeRecordedShaPresenceProbe` + `readUsableMirrorSha`; delete `legacy-move.feature` (load scenarios fail without the move) after moving the 0.19.2 step to `reset.steps.ts`; rewrite the subagent-child scenario; delete the two integration tests; README AMIG paragraphs | `orchestrators/reconcile/{mcp-migration(del),read-pass,load,apply,types,option-withhold}.ts`, `orchestrators/reset/reset.ts`, `orchestrators/plugin/git-source-probe.ts`, `bridges/mcp/{legacy,index,types}.ts`, `shared/notification-*.ts`, `schema/…`, `docs/json-output.md`, `docs/output-catalog.md`, `test/architecture/*`, `features/mcp-server/legacy-move.feature` (del), `features/step_definitions/{mcp-server/legacy-move.steps.ts (del), plugin/reset.steps.ts}`, `features/plugin/subagent-child.feature`, `test/integration/{mcp-migration,mcp-verdict-migration}.test.ts` (del), `mcp-plugin-seed.ts` | **One commit:** `mcp-migration.ts` + its wiring + `notifyMcpMigration` + every `McpMigration*` type + wire/schema/docs/catalog + `mcp-migration-notice.test.ts` + the now-orphan `legacy.ts` exports + `git-source-probe` export + `legacy-move.feature`/steps (load scenarios), because fallow fails on each orphan and `check:features` on each unused step. Install-path scenarios of `legacy-move.feature` (l.305-627, 770, 844) still pass here, but the file goes as a whole |
| **04-04 Stage stops touching `mcp.json` + SC-3 scenarios** | 3 (after 04-02, 04-03) | Remove the stage legacy branch, `leftoverNotices`, `_legacy`, `McpReplacementReplaced.legacy`; delete the rest of `legacy.ts` and `legacy.test.ts`; remove the install-outcome push; remove `leftover-removed` notice kind (if Open Question 1 is accepted: wire/schema/docs/catalog/`mcp-config-notices.test.ts`); new `legacy-entries-kept.feature` (load, install, update, uninstall; both profiles) | `bridges/mcp/{stage,types,legacy(del),index}.ts`, `orchestrators/plugin/install-outcome.ts`, `shared/notification-{types,resolve,mcp,json,wire}.ts`, `schema/…`, `docs/json-output.md`, `docs/output-catalog.md`, tests, new feature | `legacy.ts` deletion, the stage branch, the `types.ts` legacy members, and the `leftover-removed` kind share one commit |

Why not fewer, larger plans: 04-01 and 04-02 are independent and run at once. Folding 04-04 into 04-03 is valid (one sequential plan), but it doubles the blast radius of a single commit. Why not more parallelism: `stage.ts` still imports `readLegacyMcpNames`, `leftoverNames`, `withoutServers`, `namesWithNoLiveServer`, and `removeLegacyMcpEntries` from `legacy.ts` [VERIFIED: bridges/mcp/stage.ts:72-78], and `mcp-migration.ts` imports the rest. So `legacy.ts` can only shrink as each consumer goes. The SC-3 byte-identical scenarios can only pass once both the load move (04-03) and the stage replace (04-04) are gone, because every scenario starts Pi and the load would move the entry first.

### Phase 3 overlap (plan against the post-Phase-3 tree)

| Shared file | Phase 3 plan(s) | Phase 4 plan |
|-------------|-----------------|--------------|
| `orchestrators/reconcile/read-pass.ts` | 03-10 (comment ~l.306-309) | 04-01, 04-03 |
| `orchestrators/reconcile/load.ts` (+ test) | 03-03 (generation pre-check, scope exclusion), 03-10 (header) | 04-03 |
| `orchestrators/reconcile/README.md` | 03-10 (Load path) | 04-01, 04-03 |
| `persistence/migrate-config.ts` | 03-10 (comments) | 04-01 (delete) |
| `orchestrators/reconcile/option-withhold.ts` | 03-10 (drops `{ persistMigration: false }`) | 04-03 |
| `orchestrators/reset/reset.ts` (+ test) | 03-10; test also 03-07 | 04-03 |
| `orchestrators/marketplace/shared.ts` | 03-10; test 03-08 | 04-02 |
| `features/plugin/config-migration.feature` | 03-10 (deletes 0.4.3 scenarios) | 04-01 (delete) |
| `features/mcp-server/verdict-list.feature` | 03-10 (deletes 0.19.2 scenarios) | none (verify nothing remains) |
| Reconcile tests (`read-pass`, `pending`, `apply`, `types`, `mcp-migration`, `option-withhold`, `autoapply-setting`, `plan`) | 03-07; `pending.test.ts` also 03-01, 03-10; `autoapply-setting.test.ts` also 03-01 | 04-01, 04-03 |
| `update-swap.test.ts`, `prune-rollback.test.ts` | 03-06 | 04-02 |
| `uninstall.test.ts` | 03-10 | 04-02 |
| `install-outcome.test.ts`, `install-flow-ledger.test.ts` | 03-05 | 04-04 |
| `load-reconcile-race.test.ts` | 03-09 | 04-01 |
| `shared/notification-*.ts` + tests, `schema/…`, `docs/json-output.md`, `catalog-wire.test.ts`, `json-output-docs.test.ts`, `.fallowrc.json` | 03-02 | 04-03, 04-04 |
| `test/index.test.ts`, `features/plugin/import.feature` | 03-04 | none |

## Common Pitfalls

### Pitfall 1: The guard misses a planner caller
**What goes wrong:** `apply`'s refresh (`readPlainPlanForScope`) or `createScopeDependencyInstall` plans against an absent base and uninstalls.
**Why it happens:** Several entry points share `readScopeLocked`, but pending has its own loop.
**How to avoid:** Put the guard inside `readScopeLocked` (covers every read-pass caller) and in pending's loop. Unit-test both with a state that holds an undeclared record and an absent base.
**Warning signs:** an `apply` test where a `pluginsToUninstall` step runs with `base.status === "absent"`.

### Pitfall 2: Hold-back notices disappear on an empty pass
**What goes wrong:** `comments-dropped` and the other hold-back notices stop printing when nothing else changes.
**Why it happens:** `notifyMcpMigration` printed notices with no rows. `reportApplyPasses` returns early when there is no cascade.
**How to avoid:** Call `notifyMcpConfigNotices` unconditionally in `notifyScopePasses` and the load's `readOnlyPass`. Keep an existing option-withhold notice test under both load and apply.

### Pitfall 3: Orphans only fallow sees
**What goes wrong:** `npm run check` fails on `fallow dead-code` after a green unit run.
**How to avoid:** Run `npx fallow dead-code` after each deletion. Use the orphan table above.

### Pitfall 4: The shared 0.19.2 step dies with `legacy-move.steps.ts`
**What goes wrong:** `reset-upgrade.feature` and `reset-earlier-releases.feature` fail with an undefined step.
**How to avoid:** Move the step and its helpers to `reset.steps.ts` in the same commit that deletes `legacy-move.steps.ts`.

### Pitfall 5: A load in the cucumber harness re-runs the move
**What goes wrong:** An SC-3 install/uninstall scenario "passes" or "fails" for the wrong reason, because Pi's start-up load moved the entry before the command ran.
**How to avoid:** Land the byte-identical scenarios only after 04-03 (load move gone) and 04-04 (stage replace gone).

### Pitfall 6: Coverage drop from an unreachable branch
**What goes wrong:** `test:coverage:direct:all` fails on `unstage.ts` or `stage.ts`.
**Why it happens:** With one write target, the partial-failure and rollback-stop branches become unreachable.
**How to avoid:** Delete those branches; do not keep them with a fake test.

### Pitfall 7: Real home touched by tests
**How to avoid:** Every test and subagent uses `withHermeticHome` or a temp `PI_CODING_AGENT_DIR`; run node tests with `--import "$PWD/scripts/isolated-pi-home.mjs"` (CONTEXT specifics).

### Pitfall 8: LAYER-06 drift between pending and load
**What goes wrong:** Pending projects the base from state (`buildConfigFromState`) while the load reads `declaredConfig(outcome.base)`, so they disagree on gaps.
**How to avoid:** Both read the declared config only, as Pattern 1 says.

## Code Examples

### Cause sentence (reconcile.messaging.ts)
```typescript
// [ASSUMED] name and wording; style follows composeLayerMarketplaceCause
// (reconcile.messaging.ts:177-188), which states the problem, then the repair.
export function composeAbsentBaseConfigCause(scope: Scope): string {
  return (
    `The ${scope} scope has installed plugins but no claude-plugins.json, ` +
    `so applying would uninstall them. Restore claude-plugins.json, ` +
    `or run /claude:plugin reset --keep-data --scope ${scope} to write it from the installed plugins.`
  );
}
```
`--keep-data` and `--scope` are existing reset flags (D-NBC-01: `/claude:plugin reset [--scope user|project] [--keep-data]`) [CITED: .planning/PROJECT.md:2721].

### Hold-back throw row
```typescript
// Extends runScopeIsolated (read-pass.ts:485-499) with a basename; [ASSUMED] signature.
await runScopeIsolated(scope, outcomes, () => step(input), "mcp-adapter.json");
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Load writes `claude-plugins.json` from state (MIG-01) | Only `reset` writes config from state (RST-06); the read pass refuses to plan removals over an absent base | This phase | Users who delete the config see a failed row instead of a silent rebuild |
| Load moves marked `mcp.json` entries into `mcp-adapter.json` (AMIG-01), install finishes the move (AMIG-02) | `reset` removes marked `mcp.json` entries; install family ignores `mcp.json` | This phase | Legacy entries stay until `reset` |

**Deprecated/outdated:** the `mcp-migration` wire kind (removed; `schemaVersion` stays 1).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The predicate/helper names (`plansRemovalWithoutBaseConfig`, `absentBaseConfigOutcome`, `composeAbsentBaseConfigCause`, `McpLoadStep*`) | Patterns | None; naming is Claude's discretion |
| A2 | The pending guard on `firstPlan` gives the same answer as on the toggled plan (uninstall/remove buckets do not depend on the verdict) | Pattern 1 | Pending and apply disagree in a dependency edge case; cover with a unit test, or run the guard on the settled plan |
| A3 | `"not found"` is an acceptable closed-set reason for an absent config | Standard Stack | Grammar/UX review may prefer another existing token; no wire impact either way |
| A4 | The hold-back's input does not read `plan` (so `plan` drops from the input) | Pattern 3 | If it does, keep `plan` in `McpLoadStepInput` |
| A5 | Line numbers given at HEAD shift after Phase 3 | Inventories | Executor must re-grep; content does not change |
| A6 | `install-flow-ledger.test.ts` ~l.4599 case ("legacy mcp.json, which the stage leaves alone") still holds after 04-04 | Tests | One test to rewrite if not |

## Open Questions

1. **Remove the `leftover-removed` MCP config notice kind?**
   - What we know: its only producers are the stage legacy branch and `legacy.ts`. CONTEXT says the `mcp-migration` kind leaves and "no remaining kind changes shape".
   - What's unclear: dropping a member of the `mcp-config-notices` union narrows that kind's shape.
   - Recommendation: remove it in 04-04 on the same "a consumer never receives it again" ground, keep `schemaVersion` 1, and flag it to the user. The alternative is keeping a dead type with a fallow `unused-type` marker, which the project accepts only for published compatibility types.

2. **Does the AFILE-05/MC-4 collision walk's read of `mcp.json` stay?**
   - What we know: `walkMcpSources` reads pi-mcp-adapter's nine sources, including both `mcp.json` files, to refuse a server name another source declares. It exempts the plugin's own marked entries.
   - What's unclear: CONTEXT says stage "read[s] and write[s] only `mcp-adapter.json`".
   - Recommendation: keep it. It is a collision check against the user's servers (like info's override read), not a legacy reader. Its marked-entry exemption keeps a legacy entry of the same plugin from blocking the install. Confirm with the user.

3. **Does the autoapply refusal count marketplace records?**
   - Recommendation: yes. Using the same predicate (a planned marketplace removal also refuses) keeps "autoapply refuses" equal to "the next apply would stop".

4. **Which surface carries a hold-back throw?**
   - Recommendation: an `invalid-block` row naming `mcp-adapter.json` through `runScopeIsolated`, as in Pattern 3.

5. **The live-UAT canary** (`test/live-uat/mcp-adapter-canary.mjs`, `fixtures/mcp-adapter-canary/legacy-v0.19.2.json`, `test/live-uat/README.md`) drives the removed move.
   - Recommendation: delete the legacy fixture and its canary step in 04-03, or retarget the canary to `reset`. It is outside the typed tree and no gate catches it.

6. **The LAYER-06 scenarios of `config-migration.feature` (l.185, l.213).** Their setup deletes the configs and declares a plugin in the local file.
   - What we know: without MIG-01, the base is absent. If the recorded marketplace is not declared anywhere, the plan removes it and the guard fires. If the local file declares the marketplace, the plan may run.
   - Recommendation: rewrite them as fail-safe scenarios in `absent-config.feature`. Drop the "before the first-run migration" framing.

7. **`createScopeDependencyInstall` and the apply refresh receive `plan: undefined` when the guard fires.**
   - What we know: they share `readScopeLocked`.
   - Recommendation: the executor checks that both treat `plan: undefined` as "skip this scope" and that the guard row reaches the user through the main pass, not only through these callers.

## Environment Availability

Step 2.6: SKIPPED (no external dependencies identified). The phase changes code, tests, and docs only. The existing toolchain (node, npm, git, the cucumber harness with the optional peers that `scripts/install-test-peers.mjs` installs) is what `npm run check` already uses.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit, integration) + cucumber (`features/`, adapter and builtin profiles) |
| Config file | `package.json` scripts; `scripts/cucumber.mjs`; `scripts/isolated-pi-home.mjs` |
| Quick run command | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test <test files>` |
| Full suite command | `npm run check` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RMV-02 | Guard predicate | unit | `node --import "$PWD/scripts/isolated-pi-home.mjs" --test test/orchestrators/reconcile/plan.test.ts` | ✅ (add cases) |
| RMV-02 | Read pass returns the fail-safe row and no plan; no config written | unit | `… --test test/orchestrators/reconcile/read-pass.test.ts` | ✅ (rewrite MIG cases) |
| RMV-02 | Pending block | unit | `… --test test/orchestrators/reconcile/pending.test.ts` | ✅ |
| RMV-02 | autoapply refuses and writes nothing | unit | `… --test test/orchestrators/reconcile/autoapply-setting.test.ts` | ✅ |
| RMV-02 | Load / apply / pending / autoapply on an absent base (user-visible) | cucumber | `npm run test:cucumber:profile -- --profile adapter features/plugin/absent-config.feature` | ❌ Wave 0 of 04-01 |
| RMV-03 | Load step = hold-back only; notices via `notifyMcpConfigNotices`; throw → row | unit | `… --test test/orchestrators/reconcile/{read-pass,load,apply}.test.ts` | ✅ (rewrite) |
| RMV-03 | Unstage/update/prune write only the adapter file | unit | `… --test test/bridges/mcp/unstage.test.ts test/orchestrators/plugin/{update-swap,prune-rollback}.test.ts` | ✅ (rewrite) |
| RMV-03 | Stage/install write only the adapter file | unit | `… --test test/bridges/mcp/stage.test.ts test/orchestrators/plugin/install-outcome.test.ts` | ✅ (rewrite) |
| RMV-03 | Wire/schema/docs consistent without `mcp-migration` | architecture | `npm run test:unpaired` (runs `test/architecture/**`) | ✅ |
| RMV-03 | `mcp.json` byte-identical after load, install, update, uninstall | cucumber, both profiles | `npm run test:cucumber:profile -- --profile adapter features/mcp-server/legacy-entries-kept.feature` and `--profile builtin` | ❌ Wave 0 of 04-04 |

### Sampling Rate
- **Per task commit:** the quick run on the touched test files; `npm run test:coverage:direct -- <source>` for each touched source; `npx fallow dead-code`; `npm run check:features` when a feature or step changes. The pre-commit hook runs `check:commit`.
- **Per wave merge:** `npm run check` on the merged tree.
- **Phase gate:** `npm run check` green before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `features/plugin/absent-config.feature` (+ any steps): covers RMV-02 user-visible behavior
- [ ] `features/mcp-server/legacy-entries-kept.feature` (+ steps reusing `mcp-configuration.steps.ts:116` and the moved 0.19.2 step): covers RMV-03 SC 3
- No framework install needed

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | — |
| V3 Session Management | no | — |
| V4 Access Control | no | — |
| V5 Input Validation | yes | Existing typebox config validation (`loadConfig` trichotomy); the guard adds no parsing |
| V6 Cryptography | no | — |
| V7 Error handling / logging | yes | Rows carry basenames only and `redactAbsolutePaths` causes (T-53-02-02, T-55-02-01); the new cause sentence interpolates only the scope token |
| V12 Files and resources | yes | NFR-10 containment unchanged; fewer files written (no `mcp.json`, no generated config) |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Mass uninstall from a missing config (data loss) | Tampering / Denial of service | Fail-safe guard (D-NBC-06) in every planner caller |
| Path disclosure in the new row | Information disclosure | Basename subject; cause with no path |
| Hold-back throw escaping the load | Denial of service | `runScopeIsolated` coercion (NFR-2) |

## Project Constraints (from CLAUDE.md / AGENTS.md)

- Never commit to `main`; merge, never rebase; commit per `.agents/skills/committing/SKILL.md`; never `--no-verify`.
- GSD gates run `npm run check` on the combined tree (post-merge of each wave, phase gate). A passing hook is not a full verdict.
- A user-visible `/claude:plugin` change ships with a cucumber scenario that fails without the change (the guard row; the absence of the move notice).
- 100% direct coverage for every source-test pair; fallow (dead-code, health with `maxCognitive` 15, dupes, rule pack) and ESLint `sonarjs/cognitive-complexity` 15 both apply.
- Output only through `shared/notification-dispatch.ts`; no `console`/stdio.
- All disk mutations atomic (NFR-1); NFR-2 (no restart needed; load never throws past Pi events); NFR-3 (retry-safe).
- Upstream parity: the guard is a recorded divergence (D-NBC-06), as CONTEXT requires.
- Comments cite durable IDs (D-NBC-06, RMV-02, CFG-03), never phase/plan numbers.
- Every plan `SUMMARY.md` includes `## Threat Flags`.
- Tests use a hermetic Pi home; fixtures import `STATE_SCHEMA_VERSION`.
- Cucumber rules: `.agents/skills/cucumber/SKILL.md` (no And/But, one When, lower-case steps).

## Sources

### Primary (HIGH confidence)
- Codebase, read this session: `orchestrators/reconcile/{read-pass,pending,autoapply-setting,apply-outcomes,types,plan,reconcile.messaging}.ts`, `persistence/{config-io,config-merge}.ts`, `shared/notification-{types,dispatch}.ts`, `bridges/mcp/{stage,unstage,legacy,adapter-doc}.ts`, `orchestrators/plugin/{install-outcome,update-swap,prune-rollback,git-source-probe}.ts`, `test/architecture/catalog-uat/catalog-parser.ts`, features under `features/plugin/` and `features/mcp-server/`
- `.planning/phases/04-load-without-migrations/04-CONTEXT.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/PROJECT.md` (D-NBC-01..05 at l.2721-2725)
- `.planning/phases/03-generation-stamp/03-0{1..11}-PLAN.md` frontmatter `files_modified`

### Secondary / Tertiary
- None. No web sources were needed: the phase is internal deletion.

## Metadata

**Confidence breakdown:**
- Call-site inventory: HIGH (grep plus reads this session)
- Guard seam and wiring: HIGH (code read); helper names ASSUMED
- Plan split: HIGH for the import constraints; MEDIUM for line numbers after Phase 3
- Pitfalls: HIGH

**Research date:** 2026-12-06
**Valid until:** until Phase 3 merges (re-grep line numbers then); content valid for about 30 days
