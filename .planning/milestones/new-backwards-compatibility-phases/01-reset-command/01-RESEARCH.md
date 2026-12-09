# Phase 1: Reset Command - Research

**Researched:** 2026-12-05
**Domain:** Pi extension orchestration (TypeScript strict, no new packages): a new `/claude:plugin reset` verb that sweeps a scope's derived files under the state lock and rebuilds through `apply`'s step code
**Confidence:** HIGH (every in-repo claim below was read in this session; upstream absence was checked against the installed binary and the docs)

## Summary

`reset` is a new top-level verb. It has no upstream counterpart: Claude Code 2.1.337's `claude plugin --help` has no `reset` subcommand, the session `/plugin` table has none, and the binary has no `plugin reset` string. D-NBC-01 records the divergence. The nearest upstream notion is `uninstall --keep-data`, whose help text is "Preserve the plugin's persistent data directory (~/.claude/plugins/data/{id}/)". This project already carries that flag as `KEEP_DATA_FLAG` in `edge/flag-catalog.ts`.

For each scope, project first, the command runs two halves:

1. **The sweep.** It runs under one `withExistingScopeLock`-style lock, taken before any file is touched. It removes:
   - the extension root's contents, except `.state-lock`, the user-scope `git-neutral` directory, and (with `--keep-data`) `data/`,
   - generated agents that carry the marker,
   - `mcp-adapter.json` entries that carry the marker,
   - saved workflow files that `state.json` names.

   `state.json` is removed last, so an interruption converges.
2. **The rebuild.** It runs `apply`'s per-scope pass (`applyScopes`: the read pass, then marketplace add, install with the dependency cascade, toggles, convergence, and close), and each step takes its own lock.

One `reconcile-applied-cascade` notification reports both halves under a "Reset" label. Pre-sweep records that the rebuild did not bring back are added as `plugin-uninstalled` and `mp-removed` rows.

Three facts in the existing apply code conflict with the locked decisions. The planner must handle each one explicitly:

1. **Apply never installs a plugin that is declared `enabled: false` and has no record.** `orchestrators/reconcile/plan.ts::classifyDeclaredPlugin` returns early for an explicit `false`, and only a recorded plugin gets a `disable`. RST-03 requires such a plugin to be installed disabled after reset. So reset needs one extra step that installs it through the existing landed-disabled path (DFEN-04's disable cascade inside the install lock).
2. **An orchestrated install can write the config.** `writeOrchestratedDeclarations` stamps `{ enabled: false }` when a bare entry (no `enabled` key) meets a plugin whose manifest says `defaultEnabled: false`. That breaks "the config is never written" (RST-07). Reset must not set `applyDefaultEnabled`, or it must suppress that stamp.
3. **MIG-01 runs inside apply's read pass and can create `claude-plugins.json`** when the base config is absent and `state.json` holds records. Reset runs the read pass after the sweep has emptied the state, so MIG-01 writes nothing there. But reset's pre-sweep validation read must not reuse `readPassForScope`, or it would trigger MIG-01 before the sweep. The no-config scope belongs to Phase 2.

Built-in MCP registrations are session state held by Pi. Only `resyncBuiltinRegistrations({ pi, ctx, snapshot })` changes them, so reset needs a `pi`-bound resync injected from `index.ts`.

**Primary recommendation:** Build `orchestrators/reset/` with three parts, kept outside `NETWORK_SEAMS` and the ledger lists:

- `sweep.ts`: the locked removal.
- `reset.ts`: the per-scope driver that calls the new `apply.ts` export and merges the removed rows.
- `reset.messaging.ts`: the RESET context.

Expose one new function from `apply.ts`, `createApplyScopePass`, which runs `applyScopes` for one scope into caller-owned accumulators and sends nothing. Add one install option, `honorDeclaredDisabled`, that lands an explicit `enabled: false` declaration disabled without a config stamp. Wire the verb through the edge surface the way `prune` does (scope plus one consumed flag).

## Architectural Responsibility Map

The tiers here are the extension's own layers. There is no browser, server, or database.

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Parse `reset [--scope] [--keep-data]`, usage errors | edge (`edge/handlers/plugin/reset.ts`) | edge (`flag-catalog.ts`, `router.ts`) | Handlers parse args and call exactly one orchestrator (ARCHITECTURE.md edge layer) |
| Per-scope fan-out, project first, isolation of a failed scope | orchestrators (`orchestrators/reset/reset.ts`) | orchestrators (`scope-fanout.ts` pattern, `read-pass.ts::runScopeIsolated`) | The business flow belongs to the orchestrators |
| Locked sweep of the extension root and marked shared files | orchestrators (`orchestrators/reset/sweep.ts`) | bridges (agents, mcp, workflows markers and unstage helpers), transaction (`withExistingScopeLock`), shared (`assertPathInside`) | Ownership tests live in the bridges; the lock lives in transaction |
| Rebuild from the effective config | orchestrators (`orchestrators/reconcile/apply.ts` new export) | orchestrators (marketplace add, plugin install) | Locked decision: the rebuild runs apply's step code |
| Install a declared-disabled plugin | orchestrators (`orchestrators/plugin/install-flow-ledger.ts` option) | orchestrators/reset (calls it) | The landed-disabled path already exists in the install ledger |
| Built-in MCP unregister | orchestrators (`orchestrators/mcp/builtin-registration-step.ts::resyncBuiltinRegistrations`) | entry (`index.ts` binds `pi`) | Only the entry point holds `pi` |
| One cascade, `/reload` hint, `Reset: nothing to change.` | shared (`notification-types.ts`, `notification-grammar.ts`, `notify-context.ts`) | orchestrators/reset (`reset.messaging.ts` context) | IL-2: the only chokepoint is `shared/notification-dispatch.ts` |
| Hooks routing and completion caches after the sweep | orchestrators (`hooksRouting.rebuildRoutingTables()`, `CompletionCache`) | — | Same lifecycle effects that apply's `closeScopePass` runs |

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Command surface and output
- `reset` is recorded as a divergence from Claude Code under the decision ID **D-NBC-01** (this milestone's prefix is `D-NBC-`). Claude Code's `/plugin` has no reset command; the phase researcher confirms this with `.agents/skills/claude-code-compat-research` (docs plus the plugin command table) and records the evidence, and the D-NBC-01 row goes into PROJECT.md Key Decisions in this phase. License: a recorded project decision, because a rebuild of derived files after an upgrade has no upstream counterpart (upstream keeps no derived state to rebuild). — **Reversibility:** costly — the command, its help text, completions, and docs become a public surface users learn.
- No confirmation prompt: `reset` runs as typed, like `uninstall` and `apply`, in every mode (tui, print, json, rpc). Data loss is bounded by `--keep-data`, which the help text names. — **Reversibility:** costly — adding a prompt later changes the behavior scripts and json/rpc callers rely on.
- Output: one cascade notification for the whole run (both scopes, project first), built through the notification chokepoint like `apply`'s `reconcile-applied-cascade`. It has a row for each marketplace and each plugin the effective configuration declares (installed, installed disabled, or failed with its reason), plus a row for each plugin or marketplace that was recorded before the reset and that the configuration no longer declares, shown as removed. Then the `/reload` hint. A scope that held nothing and declares nothing reports `Reset: nothing to change.` for that scope, matching apply's wording pattern. Exact message type names and grammar are the planner's, following the subject-first row grammar and the tri-state severity model.
- RST-04: no value a user typed for a plugin option exists today. D-PG10-04 ships only step 1 of plugin options and D-PG10-23 says the install record "never holds a value that a user typed"; the record's `userConfig` field holds the declared schema, which is derived and rebuilt from the manifest at reinstall. So `--keep-data` covers exactly the plugin and marketplace data tree (`<extensionRoot>/data/`), and nothing else is kept. Record this as the answer to RST-04 in PROJECT.md (as part of D-NBC-02 or the same row set). When BACKLOG USRCFG-01 adds typed values, that work decides where they live; the recommendation recorded now is the config (the source of truth), so `reset` never has to keep them. — **Reversibility:** costly — USRCFG-01 inherits the constraint.

#### Removal set and identification
- The removal is a sweep, not a per-plugin uninstall loop, because `reset` must work on a scope whose records are incomplete or inconsistent: it does not depend on each record's recorded artifact lists being right. — **Reversibility:** costly — Phases 2, 3, and 6 build on this module shape (legacy leftovers, other-generation scopes, the RMV-07 fence).
- Identification rule: a shared directory or file (`<scopeRoot>/agents/`, `mcp-adapter.json`, the saved-workflow directory, Pi's built-in MCP registry) loses only what carries this extension's ownership: the generated-agent marker plus the agents index, the `_piClaudeMarketplace` entry marker, the `plugin_` built-in registrations this extension made, and, for workflows (which have no marker), the envelope names that the scope's `state.json` records. A file without the marker is never deleted. The extension root `<scopeRoot>/pi-claude-marketplace/` is owned outright: everything in it is removed except the state lock in use and, with `--keep-data`, the `data/` tree.
- A `state.json` that cannot be read makes `reset` refuse for that scope with a remedy and change nothing, because without it the workflow envelope names are unknown (project rule: fail closed on corrupt data). Phase 2 widens what counts as readable with its tolerant reader. — **Reversibility:** reversible within the milestone (Phase 2 revisits the reader), but questionable: a user with a corrupt state file has no command-level remedy.
- Marketplace clones, plugin clones, and hosted catalogs are removed and fetched again by the rebuild, so `reset` uses the network as `apply` does. NFR-5 gains `reset` beside `apply`; the amended wording is recorded in PROJECT.md in this phase and carried to AGENTS.md in Phase 7. — **Reversibility:** costly — NFR-5 is a published constraint.
- `--keep-data` keeps the whole `<extensionRoot>/data/` tree, including the data of plugins the configuration no longer declares; without it the tree is deleted. This mirrors `uninstall --keep-data` scope-wide.

#### Rebuild path and safety
- The rebuild calls the `apply` step code in `orchestrators/reconcile/apply.ts` (marketplace add, install with the dependency cascade, the declared `enabled: false`), not the `apply` command and not a second install path. Plugins install at the catalog's current version unless the declaration pins one.
- Lock: the removal runs under the scope's state lock (`withLockedStateTransaction` semantics, `retries: 0`). The lock is taken before any file in the scope, shared files included, is touched; a held lock fails the scope with the same lock-held message `apply` gives and changes nothing. The rebuild then runs through apply's own per-step locks. Between the two, the scope holds an empty state, which every command reads as "nothing installed", so an interruption anywhere converges on the next `reset` or `apply`.
- Config: `reset` in this phase reads the effective configuration and writes neither config file, on success or failure. Tests compare bytes before and after.
- Order: with no `--scope`, project scope first, then user scope, as `apply`. A failure in the project scope does not stop the user scope; each scope's rows carry their own outcome (same policy as apply's per-scope handling).
- Trust: the project scope follows exactly what the `apply` command does in an untrusted project; `reset` adds no trust rule of its own.

#### Decided autonomously
- [Module layout] Q: "Where does the reset module live?" → Selected: "A new directory `extensions/pi-claude-marketplace/orchestrators/reset/` (orchestrator, removal sweep, messaging), with the edge handler at `edge/handlers/plugin/reset.ts`; Phase 2 adds legacy knowledge under `orchestrators/reset/` so RMV-07 can fence one directory" — moving files within `orchestrators/` is a local rename.
- [Module layout] Q: "Does the reset module join NETWORK_SEAMS / BLOCK C ledger lists?" → Selected: "Only if a file in it must name the git surface itself; prefer receiving apply's injected deps so it stays outside NETWORK_SEAMS; the planner checks BLOCK C ledger rules against the imports it needs" — lint-list membership is a one-line change.
- [Surface] Q: "Flag parsing" → Selected: "Reuse `edge/flag-catalog.ts` (`--scope`, `KEEP_DATA_FLAG`); any other token is a usage error with the usage line, as other handlers do" — handler-local.
- [Surface] Q: "Help and completions" → Selected: "Add `reset` to the router's help lines and the completion provider with `--scope user|project` and `--keep-data`" — text-only.
- [Tests] Q: "Behavioral coverage" → Selected: "A new `features/plugin/reset.feature` with scenarios for each success criterion (both scopes, `--scope`, `--keep-data`, user-owned files byte-identical, config byte-identical on success and on failure, lock held changes nothing, `enabled: false`, pinned version, dependencies, the cascade rows and `/reload` hint, json mode), each failing without the change; unit tests per new source file for 100% direct coverage" — test files are local.
- [Built-in MCP] Q: "How are built-in MCP registrations removed?" → Selected: "Through the existing resync (`resyncBuiltinRegistrations` / the registration step's unregister of `plugin_` servers no record wants), run after the sweep and again after the rebuild" — reuses an existing seam.

### Claude's Discretion
- Exact message type names, row grammar details, and severity per row, within the notification family's closed vocabulary.
- Whether the sweep is one module or split by artifact kind, within the complexity ceilings.
- Plan decomposition: the user asked for maximum parallelism, so the planner cuts plans along disjoint `files_modified` (for example: edge surface and help/completions; the removal sweep; the rebuild/orchestrator wiring and messaging; behavioral scenarios) so a wave can hold several plans at once.

### Deferred Ideas (OUT OF SCOPE)
- Leftovers of earlier releases and the no-config scope: Phase 2.
- Where typed option values will live (BACKLOG USRCFG-01).
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| RST-01 | `/claude:plugin reset [--scope user\|project] [--keep-data]`; both scopes, project first; help and completions list it | Edge surface map (Pattern 5); `prune.ts` handler template; `flag-catalog.ts` `CATALOG` entry; completions derive from `TOP_LEVEL_SUBCOMMANDS` and the catalog, so no provider edit is needed; gate tests listed in Pitfall 9 |
| RST-02 | Removes state, clones, staged resources, caches, generated agents, marked `mcp-adapter.json` entries, saved workflow files, built-in registrations; user-owned agents, MCP servers, workflows untouched | Artifact inventory (Pattern 2); marker APIs (`isOwnedAgentFile`, `markerOwnerOf`/`isOwnedBy`, workflow names from `resources.workflows`); `resyncBuiltinRegistrations`; Pitfalls 3-6 |
| RST-03 | Re-adds declared marketplaces and installs declared plugins through apply's code, catalog version unless pinned, `enabled: false` stays disabled, dependencies come along | New `apply.ts` export over `applyScopes` (Pattern 3); the declared-disabled gap and the install option (Pattern 4, Pitfall 1) |
| RST-04 | Data deleted by default, kept with `--keep-data` | `data/` tree layout (`pluginDataDir`, `marketplaceDataDir`); the `data/_shared/` runtime files (Pitfall 7, Open Question 2) |
| RST-07 | Config never changes; a failure partway converges on reset or apply; one cascade then `/reload` | Config-write paths in the install and add code (Pitfall 2); sweep order with `state.json` removed last (Pattern 2); `buildReconcileAppliedCascade` plus a RESET context (Pattern 6) |
| RST-08 | Held lock fails and changes nothing | `withExistingScopeLock` raises `StateLockHeldError` on `ELOCKED`; `classifyReadPassThrow` maps it to `lock held`; the `invalid-block` `state.json` row shape (Pattern 1, Pitfall 8) |
</phase_requirements>

## Project Constraints (from AGENTS.md)

- Read every file before editing it, and trace a function's callers before changing it.
- Never commit to `main`. Merge, never rebase. Commit messages follow `.agents/skills/committing/SKILL.md`. Never use `--no-verify`.
- Every plan `SUMMARY.md` has a `## Threat Flags` section.
- Upstream parity is the default. A divergence needs a decision ID (D-NBC-01 here) or a Pi capability gap.
- File operations (NFR-1): every disk mutation is atomic. Use tmp plus rename, or `atomicWriteJson` / `atomicWriteText` from `shared/atomic-json.ts`. Plain `rm` of owned paths is allowed. `write-file-atomic` is banned outside `shared/atomic-json.ts`, `bridges/mcp/stage.ts`, and `orchestrators/plugin/prune-rollback.ts`.
- Recovery (NFR-2, NFR-3): no fix needs a Pi restart, and running `apply` then `/reload` must be enough. Every operation is safe to retry.
- Network (NFR-5): `reset` joins `apply` in the amended wording (PROJECT.md in this phase; AGENTS.md in Phase 7).
- Containment (NFR-10): writes stay inside `<scopeRoot>/pi-claude-marketplace/`, `<scopeRoot>/agents/`, `<scopeRoot>/mcp-adapter.json`, or `<scopeRoot>/mcp.json`. Saved workflows go through `platform/workflow-home.ts` paths and `assertPathInside`.
- Output (IL-2): one mode-selected transport, and only through `shared/notification-dispatch.ts`. No `process.stdout` or `process.stderr`, no `console.*`, no direct `ctx.ui.notify`. These are fallow rule-pack bans.
- Quality bar (NFR-6): `npm run check` stays green. It covers typecheck, ESLint (`--max-warnings 0`, cognitive complexity 15, `no-await-in-loop` with a reason on each site), fallow (dead code, health cognitive 15 and cyclomatic 20, dupes with no threshold, boundaries, rule pack), prettier, `test:corresponding`, `check:features`, `test:unpaired`, `test:integration`, both cucumber profiles, and 100% direct coverage per source-test pair.
- Behavioral tests: a user-visible change to `/claude:plugin` ships with a cucumber scenario under `features/` that fails without the change.
- Scope model (SC-1): only `user` and `project` scopes exist.
- No telemetry (IL-4) and English only (IL-1).
- Comments cite durable IDs (D-NBC-01, RST-0x). They never cite phase, plan, wave, or pitfall numbers.
- Tests that touch the user scope run under a hermetic Pi home: `withHermeticHome` (`test/orchestrators/plugin/install-flow-fixture.ts:120`) or a temp `PI_CODING_AGENT_DIR`. Never use the real `~/.pi/agent`.
- Versioning: before the PR, offer to bump the version. CHANGELOG entries describe what changed, not how.

## Standard Stack

No new packages. The phase composes existing modules.

### Core (in-repo)
| Module | Purpose | Why Standard |
|--------|---------|--------------|
| `transaction/with-state-guard.ts` (`withExistingScopeLock`, `withLockedStateTransaction`) | The scope lock (`proper-lockfile`, `retries: 0`) | The only sanctioned `proper-lockfile` caller (rule `proper-lockfile-chokepoint`) |
| `orchestrators/reconcile/apply.ts` (`applyScopes` and its steps) | Rebuild | Locked decision |
| `orchestrators/reconcile/read-pass.ts` (`openScopePass`, `closeScopePass`, `runScopeIsolated`) | Per-scope pass bracketing and isolation | Apply's own per-scope pattern |
| `orchestrators/reconcile/apply-outcomes.ts` (`PerEntryOutcome`, `classifyReadPassThrow`) | Row vocabulary | Closed outcome set the cascade projects |
| `orchestrators/reconcile/notify.ts` (`buildReconcileAppliedCascade`) | Cascade projection | Reused, so the row grammar matches apply |
| `bridges/agents/marker.ts` (`isOwnedAgentFile`, `GENERATED_AGENT_PREFIX`) | Agent ownership | Locked identification rule |
| `bridges/mcp/marker.ts`, `bridges/mcp/adapter-doc.ts`, `bridges/mcp/unstage.ts` | `mcp-adapter.json` ownership and choice-preserving removal | Locked identification rule |
| `bridges/workflows/unstage.ts` (`unstagePluginWorkflows`) | Removal by recorded name | Workflows have no marker |
| `orchestrators/mcp/builtin-registration-step.ts` (`resyncBuiltinRegistrations`) | Built-in unregister | Locked decision |
| `shared/path-safety.ts` (`assertPathInside`) | NFR-10 | The containment chokepoint |
| `node:fs/promises` `rm`, `readdir` | Directory removal | Not banned by the rule pack |

### Supporting
| Module | Purpose | When to Use |
|--------|---------|-------------|
| `persistence/locations.ts` (`locationsFor`) | Every path | Never build a path by hand |
| `persistence/state-io.ts` (`loadState`) | Pre-sweep read of the records and workflow names | Inside the lock |
| `persistence/config-merge.ts` / `config-io.ts` (`loadMergedScopeConfig`) | Pre-sweep config validation without MIG-01 | Before the sweep |
| `shared/completion-cache.ts` | Drop the cached marketplace and plugin indexes | After the sweep |

**Installation:** none.

## Package Legitimacy Audit

No external packages are installed in this phase.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none) | — | — | — | — | — | — |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

## Upstream Evidence (D-NBC-01)

- `claude plugin --help` (Claude Code 2.1.337, binary at `/home/linuxbrew/.linuxbrew/Caskroom/claude-code@latest/2.1.337/claude`, run 2026-12-05) lists these subcommands: `configure, details, disable, enable, eval, help, init|new, install|i, list, marketplace, prune|autoremove, restore-set-aside, tag, test, uninstall|remove, update, validate`. There is no `reset`. [VERIFIED: local binary help output]
- A grep of the binary for `plugin reset` found nothing (`LC_ALL=C grep -a`). [VERIFIED: local binary]
- The `uninstall` help reads `--keep-data  Preserve the plugin's persistent data directory (~/.claude/plugins/data/{id}/)`. [VERIFIED: local binary help output]
- The CLI reference ("What an uninstall deletes and keeps") says an uninstall from the last scope deletes the stored options, the secrets, and `~/.claude/plugins/data/<id>/`, and that `--keep-data` keeps the data directory. The session `/plugin` table has no reset. [CITED: https://code.claude.com/docs/en/plugins/cli-reference.md]
- Non-sensitive `userConfig` values live under `pluginConfigs` in settings.json; sensitive ones live in secure storage. This means upstream keeps typed values in the config side, which supports the RST-04 recommendation. [CITED: https://code.claude.com/docs/en/plugins-reference]

PROJECT.md rows to write in this phase:
- **D-NBC-01**: the `reset` divergence and its license.
- **The RST-04 answer**: `--keep-data` = `<extensionRoot>/data/`, and USRCFG-01 should put typed values in the config.
- **The NFR-5 amendment**: `reset` beside `apply`.

## Architecture Patterns

### System Architecture Diagram

```
/claude:plugin reset [--scope s] [--keep-data]
        |
        v
edge/handlers/plugin/reset.ts --(parse; usage error on any other token)--> deps.resetScopes({ctx, run, cwd, scope?, keepData, hooksRouting, completionCache})
        |
        v
orchestrators/reset/reset.ts   for scope in [project, user] (or the one scope):
        |
        |-- (1) pre-check: loadMergedScopeConfig (no MIG-01)
        |        invalid / layer gap --> row, skip scope, NOTHING removed
        |
        |-- (2) sweep.ts under withExistingScopeLock(locations)
        |        ELOCKED --> invalid-block state.json "lock held" row, skip scope
        |        loadState (persistMigration:false); unreadable --> refusal row, skip scope
        |        capture pre-sweep record keys (plugins, marketplaces)
        |        remove: workflows by recorded name -> marked agents + index
        |                -> marked mcp-adapter.json entries (keep serverChoices / keptOverride)
        |                -> extension root children except .state-lock, git-neutral, data/ (keep-data), data/_shared
        |                -> state.json LAST
        |        then hooksRouting.rebuildRoutingTables(); drop completion caches
        |
        |-- (3) resyncBuiltin() (pi-bound, injected)  -> unregisters plugin_ servers no record wants
        |
        |-- (4) apply scope pass (new apply.ts export) into caller accumulators
        |        read pass (state empty -> MIG-01 no-op) -> add marketplaces -> install (cascade)
        |        -> toggles -> converge -> missing deps -> closeScopePass
        |
        |-- (5) declared-disabled installs (enabled:false, no record) via install option
        |
        `-- (6) removed rows = pre-sweep keys absent from rebuild outcomes
        |
        v
resyncBuiltin() again  ->  one notify: reconcile-applied-cascade (label "Reset") + /reload
                          or reconcile-pending-empty {command:"reset"} -> "Reset: nothing to change."
```

### Recommended Project Structure
```
extensions/pi-claude-marketplace/
├── orchestrators/reset/
│   ├── reset.ts             # createResetScopes(composition): per-scope driver, removed-row merge, report
│   ├── sweep.ts             # sweepScope(locations, opts): the locked removal; returns pre-sweep inventory
│   └── reset.messaging.ts   # RESET_APPLIED_CONTEXT (label "Reset")
├── edge/handlers/plugin/reset.ts
test/orchestrators/reset/{reset,sweep,reset.messaging}.test.ts
test/edge/handlers/plugin/reset.test.ts
features/plugin/reset.feature
features/step_definitions/plugin/reset.steps.ts   # only if new steps are needed
```

If `sweep.ts` exceeds the complexity ceilings, split it by kind: `sweep-shared-files.ts` for agents, MCP, and workflows, and `sweep-extension-root.ts`. That split is the planner's call.

### Pattern 1: Lock, then read, inside one guard
**What:** Take the lock before any file is touched. Read the state inside the guard. Write nothing on refusal.
**Use:** `withExistingScopeLock(locations, body)`, exported from `transaction/with-state-guard.ts`. It does not `mkdir` the extension root; `withScopeLock` does. Existing callers: `mcp-migration.ts`, `agent-grants-step.ts`, `autoapply-setting.ts`. [VERIFIED: transaction/with-state-guard.ts, read this session]

A scope with no extension root has no lock to take, because `withExistingScopeLock` does not create the directory. Recommendation: check `existsSync(extensionRoot)` first. When the root is absent, the scope holds no records, so nothing the current build owns can exist; marked agents and marked MCP entries without a root are leftovers of earlier releases, which belong to Phase 2. The sweep is skipped and the rebuild runs. The planner should confirm this with a unit test.

Lock options: `{ lockfilePath: stateLockFile, realpath: false, retries: 0, stale: 10_000, update: 2_000, onCompromised }`. `ELOCKED` raises `StateLockHeldError(scope, lockFile)`, whose message is `Another pi-claude-marketplace operation is in progress for ${scope} scope (${lockPath}). Retry after it completes.` [VERIFIED: shared/errors.ts:909-921]

Load the state with `persistMigration: false` so the read itself writes nothing.

### Pattern 2: Sweep order (convergent under interruption)

1. Under the lock, `loadState`. On a throw, push the refusal row and return. Nothing has been removed yet.
2. Capture the inventory: recorded marketplace names, recorded `plugin@marketplace` keys, and every record's `resources.workflows` names. The record shape is `resources {skills, prompts, agents, mcpServers, hooks, workflows: string[]}` (`persistence/state-io.ts:194-214`).
3. Remove the workflow files with `unstagePluginWorkflows({ locations, previousWorkflowNames })`, one call per record or one call with the union. It unlinks by name, tolerates ENOENT, and raises `WorkflowsUnstageRefusedError` on containment. Phase 1 covers the current directory only. The function also touches the D-LOC-01 former directory, which is acceptable because it is ENOENT-tolerant, but the planner should not claim it as Phase 1 coverage.
4. Remove the agents: list `<scopeRoot>/agents/`, and for each `pi-claude-marketplace-*.md` where `isOwnedAgentFile(path)` is true, `rm` it. Then remove `agents-index.json`, which sits inside the extension root and is removed by step 6 anyway.
   - `GENERATED_AGENT_PREFIX = "pi-claude-marketplace-"`
   - `GENERATED_AGENT_MARKER = "generatedBy: pi-claude-marketplace"`
   - `GENERATED_AGENT_MARKER_LEGACY = "generated by pi-claude-marketplace"` [VERIFIED: bridges/agents/marker.ts]
   - A file with the prefix and no marker is the user's. Leave it.
5. Clean `mcp-adapter.json`:
   - Read it with `readMcpConfigDoc`. If the JSONC is invalid, refuse the file, but do not abort the scope. The planner decides whether this is a refusal row; recommend a row with reason `unreadable` and continuing, the way `unstageMcpServers` refuses.
   - Drop every server whose `_piClaudeMarketplace` marker names any owner.
   - Restore `keptOverride` servers marker-less, the same as `unstageMcpServers`.
   - Keep the top-level `_piClaudeMarketplace.serverChoices` (`withPluginServersKeepingChoices`). This lets the rebuild restore a user's per-server `disabled` or timeout choice. Cucumber already has steps that set those choices (`features/step_definitions/mcp-server/lifecycle.steps.ts`).
   - Write the file atomically, and only if something changed. `mcp.json` legacy entries belong to Phase 2.
   - Implementation: add a bridge helper `unstageAllOwnedMcpServers(locations)` in `bridges/mcp/unstage.ts` that reuses `partitionServers`. Do not reimplement the JSONC handling.
6. Clear the extension root: `readdir(extensionRoot)` and `rm({recursive:true, force:true})` each child except:
   - `.state-lock` (in use),
   - `git-neutral` (user scope; the git module recreates it on first use, but deleting it while it is in use is pointless),
   - `data` when `keepData`,
   - `data/_shared` always (see Pitfall 7),
   - `state.json` (handled in step 7).
7. Remove `state.json` last. An interruption before this point leaves the records, and the next reset sweeps again. After this point the scope is empty, and reset or apply rebuilds it.
8. Still under the lock, rebuild the hooks routing for the empty state. Or rely on apply's `closeScopePass`, which rebuilds after the rebuild; it skips when `state.json` is absent, so a scope whose rebuild installs nothing keeps stale routes. Recommendation: call `hooksRouting.rebuildRoutingTables()` after the sweep. Invalidate the completion cache for each removed marketplace (`invalidateMarketplaceCache(scope, mp)` or `dropMarketplaceCache`) and call `invalidateMarketplaceNames`.

### Pattern 3: Reuse apply per scope without its reporting
Today `apply.ts` exports only `createApplyReconcile` and `createScopeDependencyInstall`. `applyScopes(reader, restoreDeferredPin, opts, scopes, accumulators)` is private and already writes into caller-owned `ScopePassAccumulators {outcomes, migration:{rows, notices}}`. [VERIFIED: orchestrators/reconcile/apply.ts:2229-2325]

Add one export:

```typescript
// orchestrators/reconcile/apply.ts (new export; sketch)
export function createApplyScopePass(
  composition: ReconcileStateReader & {
    readonly restoreDeferredPin?: DeferredPinRestore;
    readonly newTransportContext?: () => PluginTransportContext;
  },
): (opts: ApplyReconcileOptions, scope: Scope, accumulators: ScopePassAccumulators) => Promise<void> {
  const newTransportContext = composition.newTransportContext ?? defaultPluginTransportContext;
  return async (opts, scope, accumulators) => {
    const runOpts: ApplyRunOptions = { ...opts, transportContext: newTransportContext() };
    const restore = composition.restoreDeferredPin ??
      ((s: Scope, key: string, before: ExtensionState) => restorePin(runOpts, s, key, before));
    await applyScopes(composition, restore, runOpts, [scope], accumulators);
  };
}
```

Reset also needs apply's post-cascade surfaces: `surfacePostCommitWarnings`, `surfaceCascadeStagingDiagnostics`, and `surfaceMcpConfigNotices`, all inside the private `reportScopePasses`. Parameterize `reportScopePasses` with the applied context, or export a `reportApplyPasses(opts, accumulators, context)`, so reset sends the same three trailing surfaces with the label "Reset". `notifyScopeOutcomes` in `read-pass.ts` hard-codes `RECONCILE_APPLIED_CONTEXT`, so give it an optional context argument. [VERIFIED: orchestrators/reconcile/read-pass.ts:643-659]

An `applyScopes` throw (APPLYTHROW-01, GHB-03) must still report the rows gathered so far. Mirror `applyReconcileWithReader`'s try/catch.

`reset.ts` never names `gitOps` or the default git ops. It receives the pass function by injection, so it stays out of `NETWORK_SEAMS`. `apply.ts` and `types.ts` are already seams. [VERIFIED: eslint.config.js NETWORK_SEAMS list, read this session]

### Pattern 4: Declared `enabled: false` with no record
`classifyDeclaredPlugin` (`orchestrators/reconcile/plan.ts:456-560`) handles an explicit `false` this way: `if (recorded && record !== undefined && !isRecordedButDisabled(record)) { acc.disable.push(...) } return;`. An unrecorded plugin goes into no bucket, so apply never installs it. [VERIFIED: orchestrators/reconcile/plan.ts:525-541]

The install ledger already has a land-disabled arm. It runs `disableCascade.disableFreshInstall` inside the install lock, after `runPhases` and before the write-back. Its condition is `opts.applyDefaultEnabled === true && declaredEnabled === undefined && !installed.root.resolved.defaultEnabled`. [VERIFIED: orchestrators/plugin/install-flow-ledger.ts:913-921]

Recommended change in `install-flow-ledger.ts`, kept as small as possible:
- Add `readonly honorDeclaredDisabled?: boolean` to the install options.
- Change the condition to `landedDisabled = (applyDefaultEnabled && declaredEnabled === undefined && !defaultEnabled) || (opts.honorDeclaredDisabled === true && declaredEnabled === false)`.
- Pass `writeOrchestratedDeclarations` a `landedDisabled` that is true only for the first arm, the DFEN-04 stamp. With an explicit `false` already in the config, nothing must be written.

Reset then runs one extra step after the apply pass. For each merged-config plugin with `enabled: false`, whose marketplace is declared and recorded and which has no record after the pass, call `installPlugin({... notifications:{mode:"orchestrated"}, honorDeclaredDisabled:true, local: configSource==="local", transportContext})`. Then push a `plugin-disabled` row; apply's DFEN-04 row has the shape at `apply.ts:605-640`. The planner picks the reason: none, or a new closed-set token such as `declared disabled`.

The step must take its keys from the merged config that the read pass loaded. `ScopeReadResult` carries `merged` (used by `readPassForScope`'s planner), so the planner should confirm the field is exposed, or have reset read `loadMergedScopeConfig` again.

Alternative: put the step inside apply's plan as a new bucket. That changes `apply` and `pending` behavior for every user, which is outside RST-03. Do not do it.

### Pattern 5: Edge surface (mirror `prune`)
- `edge/handlers/plugin/prune.ts` is the template. It extracts `--local` as an unknown flag, runs `withParsedArgs(parseArgs, USAGE, ...)` (positionals give "Too many arguments."), and maps a consumed flag (`scanned.consumedFlags.has(DRY_RUN_FLAG)`). For reset, map `KEEP_DATA_FLAG` to `keepData: true`; `uninstall.ts` does the same.
- `edge/flag-catalog.ts`: add `"reset"` to `CatalogVerb`, and add `reset: [SCOPE..., KEEP_DATA_FLAG_ENTRY]` to `CATALOG`. The help text of `KEEP_DATA_FLAG_ENTRY` is "Preserve the plugin's persistent data directory", which reads per-plugin. A reset-specific entry ("Keep the plugin and marketplace data tree") is better; the planner decides.
- `edge/router.ts`:
  - `SubcommandHandlers` gets a `reset` member.
  - `TOP_LEVEL_SUBCOMMANDS` gets `reset`.
  - `SPELLINGS_BEFORE_RELOAD` (`"bootstrap|install|uninstall|prune|update|fetch|reinstall|list|ls|info|pending|apply|autoapply|enable|disable|import|browse"`) gets `reset`.
  - `USAGE_LINES_BEFORE_RELOAD` gets `  reset [--scope user|project] [--keep-data]`.
  - `TOP_LEVEL_VERB_ROUTES` gets `["reset", { commandId: "plugin reset", handler: "pluginReset" }]`.
- `edge/register.ts`: add the handler to the `handlers` object (lines 145-192) and the verb to `COMMAND_DESCRIPTION`.
- `edge/types.ts`: add `resetScopes` to `EdgeDeps`.
- `index.ts`: compose `createResetScopes({ applyScopePass: createApplyScopePass({ loadState }), resyncBuiltin: (ctx, run) => resyncBuiltinRegistrations({ pi, ctx, snapshot: run }), ... })` next to `createApplyReconcile` (lines 149-154), and pass it in the `registerClaudePluginCommand` deps (lines 370-395).
- `edge/completions/provider.ts` derives verbs from `TOP_LEVEL_SUBCOMMANDS` and flags from the catalog. It needs no edit, but its test pins the verb list (Pitfall 9).

### Pattern 6: One cascade, "Reset" label
- New `RESET_APPLIED_CONTEXT` in `orchestrators/reset/reset.messaging.ts`: the same `rowPolicies` as `RECONCILE_APPLIED_CONTEXT` (`orchestrators/reconcile/reconcile.messaging.ts:145`, label "Reconcile"), with `Messaging: { label: "Reset" }`.
- The empty case: widen `ReconcilePendingEmptyMessage.command` from `"pending"|"apply"` to include `"reset"` (`shared/notification-types.ts:1336-1395`). Add the arm `"Reset: nothing to change."` to `renderReconcilePendingEmpty`'s switch (`shared/notification-grammar.ts:911-920`).
- The JSON payload carries no `command`; `origin.commandId` (`"plugin reset"`) names it (`shared/notification-wire.ts:620`). So the wire schema does not change. The planner should still run `wire-schema.test.ts`.
- "Nothing to change" is per run, not per scope: apply sends it only when no outcome exists in any scope. CONTEXT says "A scope that held nothing and declares nothing reports `Reset: nothing to change.` for that scope". With one scope empty and the other not, the cascade already shows only the other scope's rows. Recommendation: send the empty line only when the whole run has no row, as apply does, and confirm (Open Question 4).
- Removed rows: each pre-sweep plugin key that no rebuild outcome names becomes `{ kind: "plugin-uninstalled", scope, marketplace, plugin, version? }`. Each pre-sweep marketplace that the config no longer declares becomes `{ kind: "mp-removed", scope, marketplace }`. Merge them into `accumulators.outcomes` before reporting. `buildReconcileAppliedCascade` renders `mp-removed` as block status "removed" and `plugin-uninstalled` as `{status:"uninstalled", severity:"info", needsReload:true}`. [VERIFIED: orchestrators/reconcile/notify.ts, read this session]
- A recorded plugin that is still declared but whose reinstall failed already gets a failure row from the install step, so it gets no removed row.

### Anti-Patterns to Avoid
- **A per-plugin `uninstallPlugin` loop.** The locked decision rejects it: it trusts the recorded artifact lists, and every call takes its own lock.
- **Calling `applyReconcile` (the command).** It sends its own notification. Two notifications break IL-2.
- **Nesting `withLockedStateTransaction` around the apply pass.** The lock is not re-entrant: `StateLockHeldError` on the scope's own lock.
- **Deleting `<scopeRoot>/agents/` wholesale, or every `pi-claude-marketplace-*.md`.** Only files that carry the marker go.
- **Rewriting `mcp-adapter.json` when nothing was marked.** It changes the user's bytes (RECON-05 style byte stability).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Scope lock | A new lockfile or mkdir lock | `withExistingScopeLock` / `withLockedStateTransaction` | `proper-lockfile` chokepoint; stale and compromised handling |
| Agent ownership | A regex over frontmatter | `isOwnedAgentFile` (`bridges/agents/marker.ts`) | Covers both marker spellings and ENOENT |
| MCP entry ownership and JSONC | A JSON.parse edit | `readMcpConfigDoc`, `partitionServers`, `withPluginServersKeepingChoices` (`bridges/mcp/adapter-doc.ts`) | Comments, `keptOverride`, `serverChoices`, refusal of invalid JSONC |
| Workflow removal | `rm` by glob in the saved directory | `unstagePluginWorkflows` | Workflows have no marker; only recorded names are ours |
| Built-in unregister | Calling Pi's registry directly | `resyncBuiltinRegistrations` | Adapter no-op (MSEL-03), trust rule, `plugin_` filter |
| Path building | `path.join(scopeRoot, ...)` | `locationsFor(scope, cwd)` getters plus `assertPathInside` | NFR-10 |
| Rebuild | A new install loop | `applyScopes` via the new export | Locked decision; dependency cascade, convergence, trust |
| Cascade rendering | New row text | `buildReconcileAppliedCascade` plus a context | Dumb renderer; closed vocabulary |
| Atomic JSON write | `writeFile` | `atomicWriteJson` (`shared/atomic-json.ts`) | NFR-1; rule pack |

**Key insight:** every ownership question already has one answer in a bridge module. The sweep's job is to enumerate candidates and ask those modules, never to decide ownership itself.

## Common Pitfalls

### Pitfall 1: Declared-disabled plugins vanish after reset
**What goes wrong:** Apply's plan skips an unrecorded `enabled: false` plugin, so after the sweep it never comes back, which violates RST-03.
**How to avoid:** Use Pattern 4's extra step and the install option. Add a cucumber scenario: declare `enabled: false`, reset, and check that the record holds the plugin with `enabled: false`.
**Warning sign:** a scenario that checks only the rows passes while the record lacks the plugin.

### Pitfall 2: The rebuild writes the config
**What goes wrong:**
- `writeOrchestratedDeclarations` (`orchestrators/plugin/install-flow-results.ts:130-150`) writes `{ enabled: false }` through `writePluginConfigEntry` when `landedDisabled`. Apply's install loop passes `applyDefaultEnabled: true` unconditionally (`apply.ts:587`), so a bare `"p@mp": {}` entry plus a manifest `defaultEnabled: false` rewrites `claude-plugins.json`.
- `writePluginConfigEntry` re-serializes the whole file (`saveConfig`), so even an equal value can change the bytes.

**Checked and safe:**
- The EDEP-03 overwrite (`writeReEnabledCascadeMemberConfigEntries`) runs only when the full root write-back runs, which never happens for orchestrated installs ("Called only when the install's own root write-back also runs (never orchestrated)"). [VERIFIED: install-flow-results.ts:464-484]
- Orchestrated marketplace adds skip the write-back: `declare: action?.declare ?? opts.notifications?.mode !== "orchestrated"`. [VERIFIED: orchestrators/marketplace/add.ts:1262-1274]

**How to avoid:** Reset must not inherit `applyDefaultEnabled: true`. The new apply export takes a reset flag, for example `opts.mode === "reset"`. Under it the install loop passes `applyDefaultEnabled: false`, and the plugin installs enabled. That matches what the planner reads from a bare entry (D-04: absent means enabled), so a later apply sees a steady state. The alternative, landing it disabled without the stamp, makes every later `pending` and `apply` show "(will enable)". This is a user-visible divergence from apply, so it is Open Question 1.
**Warning sign:** the cucumber byte check fails only for the bare-entry fixture. Add exactly that fixture.

### Pitfall 3: Deleting a user's agent file
**What goes wrong:** Matching on the `pi-claude-marketplace-` prefix alone deletes a user file that happens to share the prefix.
**How to avoid:** Require `isOwnedAgentFile`. Add a scenario with a user agent file named `pi-claude-marketplace-mine.md` with no marker, plus a plain `mine.md`. Both must be byte-identical after reset.

### Pitfall 4: Losing a user's MCP server choices or their own servers
**What goes wrong:** Removing marked entries by hand drops the top-level `serverChoices`, or the `keptOverride` restore. A user's own unmarked server, or a JSONC comment, is lost on rewrite.
**How to avoid:** Use the adapter-doc helpers. A scenario writes one user server and one plugin server with a user choice, and checks after reset that the user server is unchanged and the choice still applies.

### Pitfall 5: Workflow names come only from `state.json`
**What goes wrong:** If the sweep deletes `state.json`, or reads it after any removal, the names are gone. A user's own saved workflow with an unrelated name must survive.
**How to avoid:** Read the names first, inside the lock. Remove `state.json` last.

### Pitfall 6: Deleting the lock directory in use
**What goes wrong:** `rm -rf extensionRoot` removes `.state-lock`. proper-lockfile's `update: 2_000` timer then reports a compromised lock (`onCompromised`), and the next acquire races.
**How to avoid:** Enumerate children and skip `.state-lock`. Never remove the extension root itself.

### Pitfall 7: `data/_shared/` is live runtime state, not plugin data
**What goes wrong:** `<extensionRoot>/data/_shared/` holds:
- `claude-env-<sessionId>.env` (`bridges/hooks/hook-env.ts:113`),
- the saved hook output (`bridges/hooks/hook-output-files.ts`),
- the async-rewake orphan pid table `async-rewake-pids.json` (`bridges/hooks/async-rewake/pid-table.ts`).

Deleting it under a live session breaks `CLAUDE_ENV_FILE` for running hooks and loses the orphan reap list.
**How to avoid:** Always keep `data/_shared/`, with or without `--keep-data`. Record this as part of the RST-04 PROJECT.md row (Open Question 2).

### Pitfall 8: A lock-held or unreadable scope must change nothing, shared files included
**What goes wrong:** Sweeping the agents or `mcp-adapter.json` before the lock is taken, or before `state.json` is read.
**How to avoid:**
- Take the lock first and read the state first.
- The row is the `invalid-block` shape `{ kind:"invalid-block", scope, basename:"state.json", reason: classifyReadPassThrow(err), cause }`, which `runScopeIsolated` already produces (`read-pass.ts:484-500`).
- `classifyReadPassThrow` maps `StateLockHeldError` to `lock held` and a `SyntaxError` cause to `unparseable`.
- Reuse `features/plugin/state-lock.feature`'s steps: `another process holds the state lock of the {word} scope`, then `the files of the {word} scope are remembered` / `are unchanged`.

That step lists the whole scope root recursively, including `<scopeRoot>/agents/` and `mcp-adapter.json`, so it covers the shared files. [VERIFIED: features/step_definitions/scope-state.steps.ts:20-39]

### Pitfall 9: Gates that pin the verb list
Adding a verb fails these until they are updated. All of them are in the edge plan:
- `test/architecture/flag-catalog-drift.test.ts`: `EXPECTED_CATALOG_VERBS` (about line 95), the pin table (about line 188), the help partition (about line 274).
- `test/edge/router.test.ts`: usage text (about lines 110 and 134), route table (about line 297).
- `test/edge/register.test.ts` (about lines 172, 195, 3788).
- `test/edge/flag-catalog.test.ts` (about line 68).
- `test/edge/completions/provider.test.ts` (about line 268).
- `features/plugin/help.feature`: the four usage blocks (about lines 13, 21, 39, 47).
- `features/plugin/usage-errors.feature`: add `reset` example rows (unknown flag, positional).

### Pitfall 10: Config validation after the sweep is too late
**What goes wrong:** An invalid config or a layer gap stops apply's read pass with no plan. If the sweep already ran, the scope ends up empty and unrebuildable.
**How to avoid:** Before the sweep, load the merged config with `loadMergedScopeConfig`. Do not call `readPassForScope`: it runs `migrateFirstRunConfig`, which writes `claude-plugins.json` when the base config is absent and the state is non-empty (`persistence/migrate-config.ts:252-288`). If the config is invalid, or the base config is absent while records exist (Phase 2's no-config scope), refuse the scope with the read pass's rows and remove nothing.

### Pitfall 11: The hermetic home
Any unit test or harness run that resolves the user scope must use `withHermeticHome` or a temp `PI_CODING_AGENT_DIR`. A user's real extension root holds files such as `state.json.broken-20261008`, which the owned-root sweep would delete.

### Pitfall 12: Complexity and `no-await-in-loop`
The sweep's per-kind loops and the per-scope loop each need a `// eslint-disable-next-line no-await-in-loop -- <reason>` line. Keep each function under cognitive complexity 15 in both ESLint and fallow. Split by kind early.

## Code Examples

### Lock-held and unreadable refusal row (existing shape)
```typescript
// Source: orchestrators/reconcile/read-pass.ts:484-500 (runScopeIsolated)
outcomes.push({
  kind: "invalid-block",
  scope,
  basename: "state.json",
  reason: classifyReadPassThrow(err),
  cause: new Error(redactAbsolutePaths(errorMessage(err))),
});
```

### Extension-root sweep (sketch)
```typescript
// Sketch -- names are the planner's. Runs inside withExistingScopeLock.
const KEEP_ALWAYS = new Set([".state-lock", "git-neutral", "state.json"]);
for (const entry of await readdir(locations.extensionRoot)) {
  if (KEEP_ALWAYS.has(entry) || entry === "data") {
    continue;
  }
  const target = path.join(locations.extensionRoot, entry);
  assertPathInside(locations.extensionRoot, target);
  // eslint-disable-next-line no-await-in-loop -- one removal at a time keeps a partial sweep convergent
  await rm(target, { recursive: true, force: true });
}
await sweepDataTree(locations, { keepData }); // drops data/* except _shared unless keepData
await rm(locations.stateJsonPath, { force: true }); // last
```
The names `git-neutral`, `.state-lock`, `state.json`, and `data` must be checked against `persistence/locations.ts` and `platform/git-neutral-directory.ts` by the executor. They are [ASSUMED] as literal spellings here, except `.state-lock`, which the cucumber step uses verbatim (`path.join(extensionRoot, ".state-lock")`, `features/step_definitions/scope-state.steps.ts:45`).

### Apply's landed-disabled row (template for the declared-disabled row)
```typescript
// Source: orchestrators/reconcile/apply.ts:605-640 (abridged)
outcomes.push({
  kind: "plugin-disabled",
  scope: op.scope,
  marketplace: op.marketplace,
  plugin: op.plugin,
  reasons: ["installs disabled"],
  enableHint: true,
  version: result.version,
  ...clone,
});
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Recover by hand-deleting files under `~/.pi/agent/pi-claude-marketplace/` | `/claude:plugin reset` | This phase | One supported command; config untouched |
| `apply` as the only bulk converge | `reset` = sweep plus apply's code | This phase | NFR-5 lists reset beside apply |

**Deprecated/outdated:** nothing is removed in this phase.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `ScopeReadResult` exposes the merged config, so reset can list declared-disabled keys without a second read | Pattern 4 | Low: reset reads `loadMergedScopeConfig` again |
| A2 | The literal directory names `git-neutral` and `data` match `locations.ts` and `git-neutral-directory.ts` | Code Examples | Low: the executor reads the getters |
| A3 | Keeping `git-neutral` is harmless, since it is private and empty | Pattern 2 | Low |
| A4 | The orphan pid table and env files under `data/_shared` must survive a reset | Pitfall 7 | Medium: deleting them breaks a live session's hooks until restart (NFR-2) |
| A5 | One built-in resync at the end gives the same end state as the two resyncs CONTEXT names | Pattern 1 diagram | Low: both are idempotent; keep both per CONTEXT |
| A6 | `unstagePluginWorkflows` touching the former D-LOC-01 directory is acceptable in Phase 1 | Pattern 2 | Low: ENOENT-tolerant and by recorded name only |

## Open Questions

1. **A bare config entry for a plugin whose manifest says `defaultEnabled: false`.**
   - What we know: apply stamps `{ enabled: false }` into the config (a config write). RST-07 forbids any config write.
   - Options:
     - (a) Install enabled: pass no `applyDefaultEnabled`. This converges with apply's plan and writes no config, but differs from what apply would do on the same config.
     - (b) Land disabled without the stamp. The next `pending` and `apply` then show "(will enable)".
   - Recommendation: (a). The planner adds a `checkpoint:human-verify` or asks the user before execution.
2. **`data/_shared/` under a reset without `--keep-data`.** Recommendation: always keep it (Pitfall 7), and record that in the RST-04 row.
3. **Phase 1 behavior when the base config is absent and records exist.** Recommendation: refuse that scope with a remedy and remove nothing. Phase 2 owns the real behavior.
4. **"Nothing to change" per scope or per run.** Recommendation: per run, as apply does. A run where one scope has rows shows only those rows.
5. **The `--keep-data` help text for reset.** The shared entry says "the plugin's persistent data directory". Recommendation: a reset-specific catalog entry that names the scope's plugin and marketplace data.
6. **A refused `mcp-adapter.json` (invalid JSONC) during the sweep.** Recommendation: a row with reason `unreadable` for that file; the rest of the sweep and the rebuild continue. The install's MCP stage will then refuse too, which matches how install treats that file today.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node | everything | ✓ | per engines (CI pins 24) | — |
| System git | rebuild clones (cucumber uses dir sources) | ✓ | existing requirement | dir-source fixtures |
| Optional peers (pi-subagents, pi-mcp-adapter, workflow engine) | integration tests and cucumber | installed by `scripts/install-test-peers.mjs` | declared floors | — |

No new dependency.

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | `node:test` (unit), `@cucumber/cucumber` (behavior, adapter and builtin profiles) |
| Config file | `package.json` scripts; `scripts/cucumber.mjs`; `scripts/check-features.mjs` |
| Quick run command | `npm run check:commit` (staged pairs) or `node --test test/orchestrators/reset/*.test.ts` |
| Feature-only | `node scripts/cucumber.mjs --profile adapter features/plugin/reset.feature` |
| Full suite command | `npm run check` |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| RST-01 | `reset` in help and usage; unknown flag and positional are usage errors; `--scope` limits to one scope; project first | cucumber plus unit | `help.feature`, `usage-errors.feature`, `reset.feature`; `test/edge/handlers/plugin/reset.test.ts`, router and register tests | ❌ reset files; ✅ help and usage features (edit) |
| RST-01 | Completions list `reset`, `--scope`, `--keep-data` | unit | `test/edge/completions/provider.test.ts`, `flag-catalog-drift.test.ts` | ✅ (edit) |
| RST-02 | Generated agents, marked MCP entries, recorded workflows, clones, caches, staging, `state.json` removed; user files byte-identical | cucumber plus unit | `reset.feature` (user agent with and without prefix, user MCP server, user workflow); `test/orchestrators/reset/sweep.test.ts` | ❌ |
| RST-02 | Built-in `plugin_` registrations removed | cucumber `@builtin-only` | `reset.feature` (builtin profile) | ❌ |
| RST-03 | Rebuild at the catalog version, the pinned version kept, dependencies installed, `enabled: false` installed disabled | cucumber | `reset.feature` | ❌ |
| RST-04 | Data deleted by default, kept with `--keep-data`; `_shared` kept | cucumber plus unit | `reset.feature`; `sweep.test.ts` | ❌ |
| RST-07 | Config bytes unchanged on success and on a failed install; one cascade with removed rows and the `/reload` hint; second reset converges; json mode | cucumber | `reset.feature` (`the config ... bytes ... remembered/unchanged`; a scope-only config-bytes step may be needed, since the existing step also compares `state.json`, which reset changes) | ❌ |
| RST-08 | Held lock leaves every file of the scope unchanged, row `lock held` | cucumber | `reset.feature` with `another process holds the state lock of the project scope` and `the files of the project scope are remembered/unchanged` | ✅ steps exist |

### Sampling Rate
- **Per task commit:** `npm run check:commit`
- **Per wave merge:** `npm run check`
- **Phase gate:** full `npm run check` green before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] `features/step_definitions/plugin/reset.steps.ts` or a shared step: "the config bytes of the {word} scope are remembered / unchanged", covering only the two config files. The existing `scopeBytes` step pairs the config with `state.json` (`features/step_definitions/config.steps.ts:60-65`). A config-only step belongs with `config.steps.ts`, which is a shared module, so it lands in the foundation plan.
- [ ] Steps for a user-owned agent file and a user-owned saved workflow, unless existing agent and workflow steps cover them. `workflow/storage.steps.ts` has "the saved workflows directory of the project holds these files:".
- [ ] Unit test files for each new source file (100% direct coverage).

## Proposed Plan Decomposition (maximum parallelism)

Shared files force ordering: `apply.ts`, `install-flow-ledger.ts`, `read-pass.ts`, `router.ts`, `flag-catalog.ts`, `register.ts`, `edge/types.ts`, `index.ts`, `notification-types.ts`, `notification-grammar.ts`, `help.feature`, `config.steps.ts`.

| Wave | Plan | files_modified (disjoint within the wave) |
|------|------|------------------------------------------|
| 1 | A. Notification vocabulary | `shared/notification-types.ts`, `shared/notification-grammar.ts`, `orchestrators/reset/reset.messaging.ts`, their tests, `docs/output-catalog.md` (optional; adding a section moves `EXPECTED_*` counts in `test/architecture/catalog-uat/catalog-contract.test.ts`) |
| 1 | B. Sweep | `orchestrators/reset/sweep.ts` (plus split files), `bridges/mcp/unstage.ts` (all-owners helper), their tests |
| 1 | C. Apply and install seams | `orchestrators/reconcile/apply.ts` (`createApplyScopePass`, reset mode, report export), `orchestrators/reconcile/read-pass.ts` (context parameter), `orchestrators/plugin/install-flow-ledger.ts` (`honorDeclaredDisabled`), tests |
| 1 | D. Decisions and shared steps | `.planning/PROJECT.md` (D-NBC-01, RST-04 answer, NFR-5 amendment), `features/step_definitions/config.steps.ts` (config-only byte step) |
| 2 | E. Reset orchestrator | `orchestrators/reset/reset.ts`, its test (depends on A, B, C) |
| 2 | F. Edge surface | `edge/handlers/plugin/reset.ts`, `edge/router.ts`, `edge/register.ts`, `edge/types.ts`, `edge/flag-catalog.ts`, edge tests, `flag-catalog-drift.test.ts`, `help.feature`, `usage-errors.feature` (needs only the `EdgeDeps` type shape, so it can run beside E against a declared interface) |
| 3 | G. Composition and behavior | `index.ts` wiring, `features/plugin/reset.feature`, `features/step_definitions/plugin/reset.steps.ts` |

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | git credentials stay with the user's helpers (D-SG-27); unchanged |
| V3 Session Management | no | — |
| V4 Access Control | yes (file ownership) | Marker checks; `assertPathInside` (NFR-10); project trust rule inherited from apply |
| V5 Input Validation | yes | Flag catalog parsing; config validated before the sweep; `state.json` fail-closed |
| V6 Cryptography | no | — |
| V12 Files and Resources | yes | Removal confined to the extension root and marked entries; no symlink traversal outside the roots |

### Known Threat Patterns

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Symlink inside the extension root pointing outside, followed by a recursive `rm` | Tampering | `rm` removes the link, not the target; `assertPathInside` on every target; never `realpath`-follow during the sweep |
| A user file mimicking the generated prefix | Tampering | Delete only with the marker (`isOwnedAgentFile`) |
| Concurrent command during the sweep | Tampering | Lock before any read or removal; `retries: 0` |
| Credential or absolute path in a row cause | Information disclosure | `redactAbsolutePaths` (already in `runScopeIsolated`) |
| Untrusted project config driving a rebuild | Elevation | Same trust behavior as apply; reset adds no rule |

## Sources

### Primary (HIGH confidence)
- In-repo files read this session:
  - `orchestrators/reconcile/{apply,read-pass,plan,apply-outcomes,notify,reconcile.messaging,types}.ts`
  - `orchestrators/plugin/{install-flow-ledger,install-flow-results,install-declared-enabled}.ts`
  - `orchestrators/marketplace/add.ts`
  - `transaction/with-state-guard.ts`, `shared/errors.ts`, `persistence/{locations,state-io,migrate-config,config-write-back}.ts`
  - `bridges/agents/marker.ts`, `bridges/mcp/{marker,unstage,adapter-doc}.ts`, `bridges/workflows/unstage.ts`
  - `orchestrators/mcp/builtin-registration-step.ts`
  - `edge/{router,register,types,flag-catalog}.ts`, `edge/handlers/plugin/{apply,prune,uninstall}.ts`
  - `shared/{notification-types,notification-grammar,notify-context,notification-wire}.ts`
  - `eslint.config.js`, `.fallowrc.json`, `rule-packs/architecture.json`
  - `features/step_definitions/{scope-state,config}.steps.ts`, `test/architecture/catalog-uat/catalog-contract.test.ts`
- Claude Code 2.1.337 local binary (`claude plugin --help`, `claude plugin uninstall --help`, binary grep).

### Secondary (MEDIUM confidence)
- https://code.claude.com/docs/en/plugins/cli-reference.md (uninstall deletes and keeps; `/plugin` table)
- https://code.claude.com/docs/en/plugins-reference (`userConfig` storage; `${CLAUDE_PLUGIN_DATA}`)

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH. Only in-repo modules are used, and each was read.
- Architecture: HIGH for the apply seam and the lock; MEDIUM for the exact split of `reportScopePasses`, which the planner chooses.
- Pitfalls: HIGH. Each config-write and plan-gap claim was read at its line.

**Research date:** 2026-12-05
**Valid until:** 2027-01-04 (stable in-repo code; re-check if `apply.ts` or `install-flow-ledger.ts` change on main before planning)
