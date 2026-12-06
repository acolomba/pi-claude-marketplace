# Phase 4: Load Without Migrations - Context

**Gathered:** 2026-12-06
**Status:** Ready for planning

<domain>
## Phase Boundary

A load, `apply`, `pending`, and `autoapply` migrate nothing. Two migrations leave the code:

1. The MIG-01 first-run config migration (RMV-02): `persistence/migrate-config.ts` (`migrateFirstRunConfig`, `buildConfigFromState`) and its callers in `orchestrators/reconcile/{read-pass,load,apply,pending,autoapply-setting}.ts`, with the `MigrateConfigSaveError` sentinel in `apply-outcomes.ts` and pending's `mergedViewForPlanning` projection. After this phase no code outside `reset` writes `claude-plugins.json` from state.
2. The AMIG-01 load-time move from `mcp.json` to `mcp-adapter.json` (RMV-03): `orchestrators/reconcile/mcp-migration.ts`, `bridges/mcp/legacy.ts`, the legacy branches of `bridges/mcp/{stage,unstage,types,index}.ts`, the `removeLegacyMcpEntries` call in `orchestrators/plugin/update-swap.ts`, the `mcp.json` snapshot in `orchestrators/plugin/prune-rollback.ts`, and the `notifyMcpMigration` / `mcp-migration` notification family in `shared/notification-*.ts`, the wire schema, and `docs/json-output.md`. After this phase install, update, uninstall, and prune neither read nor write the extension's entries in `mcp.json`; only `reset` touches them.

Kept, because they are not migrations: the D-PG10-25 option hold-back (`orchestrators/reconcile/option-withhold.ts`, `bridges/mcp/option-withhold.ts`, and its startup call in `index.ts`), and the read of Pi's own `mcp.json` files that `info` makes to report `overridden by mcp.json` (`bridges/mcp/builtin-overrides.ts`, `orchestrators/plugin/info-mcp-status.ts`, BLT-04/05). `locations.mcpJsonPath` stays: reset and that info read use it.

Requirements: RMV-02, RMV-03. Scopes of another generation never reach this code: Phase 3 refuses them, and `reset` is their way out. So every case below is a scope of the current generation (`schemaVersion: 4`).

</domain>

<decisions>
## Implementation Decisions

### A current-generation scope with `state.json` and no `claude-plugins.json`
- With MIG-01 gone, a scope whose base config is absent plans against the local config alone, so `apply` (and a load with `autoapply` on) would uninstall every record that `claude-plugins.local.json` does not declare. Such a scope arises only when the user deletes or moves `claude-plugins.json` (a current build writes it on every install), or when every declaration lives in the local file.
- Fail-safe rule: when the base config is **absent** and the scope's plan would uninstall a plugin or remove a marketplace, the read pass aborts that scope's plan as CFG-03 aborts an invalid config: one `(failed)` row naming `claude-plugins.json` with a closed-set reason, a remedy that says to restore the file or run `/claude:plugin reset --keep-data` (reset's RST-06 trigger writes the config from the recorded state, and its tolerant reader accepts generation 4), no plan, no change. `apply`, the load with and without `autoapply`, and `pending` share the rule, so `pending` shows the row the load and `apply` stop on. A plan with no uninstall and no removal (for example every record declared in the local file, or an empty state) runs as today. — **Reversibility:** reversible — one condition in the read pass; it adds a user-visible row, so it ships with a cucumber scenario.
- `autoapply on|off` writing the base config: when the base config is absent and the scope's state holds a record the local config does not declare, `autoapply` refuses with the same remedy and writes nothing, because a fresh `{ "autoapply": ... }` base would make the next `apply` uninstall everything. With no such record it creates the file as today. — **Reversibility:** reversible.
- The other write-back commands (install, uninstall, enable, disable, marketplace add/remove) keep creating a base config with their one entry when it is absent. A user who deleted the config and then installs has declared a new config; the plan guard above no longer fires once the base file exists. Recorded as accepted, not guarded. — **Reversibility:** reversible.
- Recorded in PROJECT.md Key Decisions under the next free D-NBC number, in the phase's first plan, as Phase 1 recorded D-NBC-01..05.

### What replaces the AMIG-01 step in the load and in `apply`
- The per-scope MCP step becomes the hold-back alone. `McpMigrationInput` / `McpMigrationStep` / `migrateMcpEntries` are renamed to names that say "MCP load step" (exact names at Claude's discretion), and the pi-subagents child keeps injecting the no-op step, so a child still writes no MCP file (D-MB-12). The hold-back still runs after the read pass, under the scope's lock, also when the config is invalid, and never escapes the load (NFR-2). — **Reversibility:** reversible.
- The hold-back's MCP config notices (`comments-dropped` and the others it emits) go through the existing `notifyMcpConfigNotices` path, which `notifyMcpMigration` already used when it had no rows. A throw out of the hold-back stays user-visible (it is never only a debug line) and never aborts either scope's reconcile; which surviving surface carries it is Claude's discretion. — **Reversibility:** reversible.
- The `mcp-migration` kind leaves the JSON and RPC wire, the wire schema (`npm run schema:generate`), `docs/json-output.md`, and the catalog tests in the same plan as its producer, because `test/architecture/json-output-docs.test.ts` and the wire-schema test gate them. The wire `schemaVersion` stays 1: a consumer never receives the kind again, and no remaining kind changes shape. — **Reversibility:** costly — the published wire schema loses a kind.

### What the install family does with `mcp.json` now
- Stage, unstage, update, and prune read and write only `mcp-adapter.json` (and Pi's built-in registrations). A marked entry an earlier release left in `mcp.json` is byte-identical after install, update, uninstall, and prune (SC 3); Pi's built-in MCP may still run it under its old name until the user runs `reset`, which the generation warning already demands for any scope an earlier release wrote. — **Reversibility:** reversible.
- The pi-mcp-adapter leftovers that the AMIG-01 code removed under legacy names (marker-less `/mcp-adapter disable` stubs in the project `mcp-adapter.json`, and direct-tools panel copies) are not carried into `reset`: they carry no marker, and reset removes only what carries the extension's marker (D-NBC-05, AG-5 / MC-5 ownership). They name no live server, so pi-mcp-adapter ignores them. — **Reversibility:** reversible — a later change can teach reset/legacy to recognize them.

### Removal order and gates
- Each removal lands with its unit tests, integration tests, feature files, and step definitions in the same plan (milestone Green gate; `check:features` fails on an unused step, `fallow dead-code` on an orphan). Known removals: `test/persistence/migrate-config.test.ts`, `test/orchestrators/reconcile/mcp-migration.test.ts`, `test/bridges/mcp/legacy.test.ts`, `test/architecture/mcp-migration-notice.test.ts`, `features/plugin/config-migration.feature`, `features/mcp-server/legacy-move.feature`, their steps, and the MIG-01 references in `test/integration/load-reconcile-race.test.ts` and `test/orchestrators/reconcile/apply-outcomes.test.ts`.
- The module README `orchestrators/reconcile/README.md` changes with the code it describes (MIG-01 and AMIG-01 paragraphs); prose pages under `docs/` other than `json-output.md` wait for Phase 7.

### Decided autonomously
- [Tests] Q: "Behavioral coverage" → Selected: "Scenarios: a scope with `state.json` and no `claude-plugins.json` gets no config from a load, `apply`, `pending`, or `autoapply`, and shows the fail-safe row with the reset remedy; a scope whose every record is declared in `claude-plugins.local.json` and has no base config applies normally; a load with a marked `mcp.json` entry prints no move notice and leaves `mcp.json` and `mcp-adapter.json` byte-identical; install, update, and uninstall of an MCP plugin leave a marked `mcp.json` entry byte-identical while the servers still reach `mcp-adapter.json` (adapter profile) or Pi's built-in MCP (builtin profile, `@mcp`)" — test-only.
- [Layout] Q: "Where does the absent-config guard live?" → Selected: "One pure function beside `planReconcile` that `read-pass.ts` (load and apply) and `pending.ts` both call after planning" — internal.
- [Scope] Q: "Is info's read of Pi's `mcp.json` a legacy reader under RMV-03?" → Selected: "No. It reads the user's own servers in Pi's config to report overrides (BLT-04/05), not the extension's marked entries; it stays" — the requirement text targets install, update, and uninstall.

### Claude's Discretion
- The fail-safe row's closed-set reason token and exact remedy wording within the notification grammar (subject-first, a `Warning:`/`Error:` label followed by a summary).
- Names of the renamed MCP load-step types.
- Plan decomposition: MIG-01 removal (reconcile + pending + autoapply-setting + guard) and AMIG-01 removal (bridge + update-swap + prune-rollback + notification family) touch disjoint files except `read-pass.ts`, `apply.ts`, and `load.ts`; sequence those shared files or give them to one plan.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `persistence/config-io.ts` `loadConfig` trichotomy (`absent` / `invalid` / `valid`) and `loadMergedScopeConfig`: the guard keys on `outcome.base.status === "absent"`.
- `read-pass.ts` `readScopeLocked` CFG-03 abort and `readPassFailureOutcome`: the shape the fail-safe row follows.
- `shared/notification-dispatch.ts` `notifyMcpConfigNotices`: the carrier for the hold-back's notices.
- `orchestrators/reset/sweep.ts` RST-06 write (base config absent and state present): the remedy the guard names.

### Established Patterns
- CFG-03: never coerce a missing or invalid config into an empty desired state that plans a mass uninstall.
- NFR-2: the load's MCP step is isolated per scope; a throw becomes a row, never an escape.
- AFILE-04: a notice describes a write only after the write returned.

### Integration Points
- `orchestrators/reconcile/{read-pass,load,apply,pending,autoapply-setting,apply-outcomes,types}.ts`.
- `bridges/mcp/{stage,unstage,types,index}.ts`, `orchestrators/plugin/{update-swap,prune-rollback}.ts`.
- `shared/notification-{types,dispatch,grammar,json,wire,resolve,mcp}.ts`, `schema/claude-plugin.schema.json`, `docs/json-output.md`, `test/architecture/catalog-uat/`.
- `eslint.config.js` BLOCK F `NETWORK_SEAMS` and `.fallowrc.json` need no entry change unless a removed file is named there; check both.

</code_context>

<specifics>
## Specific Ideas

- Subagents that write tests must use a hermetic Pi home (`withHermeticHome` or a temp `PI_CODING_AGENT_DIR`); never touch the real `~/.pi/agent`.
- Every new or edited `state.json` fixture is generation 4 with complete records (Phase 3 Pitfall 1); import `STATE_SCHEMA_VERSION`, never a literal.

</specifics>

<deferred>
## Deferred Ideas

- Guarding the write-back commands against creating a base config over undeclared records (see the accepted decision above): not needed while the plan guard covers the load and `apply`; revisit if a user report shows the deleted-config case.
- Prose under `docs/` (the "Legacy mcp.json entries" section of `docs/mcp-compatibility.md`, the upgrade notes) and the NFR-10 wording: Phase 7.

</deferred>
