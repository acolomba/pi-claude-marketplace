# Phase 1: Reset Command - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning

<domain>
## Phase Boundary

A new `/claude:plugin reset [--scope user|project] [--keep-data]` command. Per scope, project first, it removes every artifact the current build writes for the extension in that scope, then rebuilds the scope from its effective configuration through the code `apply` uses, and reports one cascade followed by the `/reload` hint. It never writes `claude-plugins.json` or `claude-plugins.local.json`, it changes nothing when the scope's state lock is held, and a failure partway converges on the next `reset` or `apply`.

Out of this phase: the files only earlier releases wrote (`mcp.json` marked entries, pre-0.10 agent markers, the former saved-workflow directory) and the scope with a `state.json` but no config (both Phase 2); the generation stamp (Phase 3).

Requirements: RST-01, RST-02, RST-03, RST-04, RST-07, RST-08.

</domain>

<decisions>
## Implementation Decisions

### Command surface and output
- `reset` is recorded as a divergence from Claude Code under the decision ID **D-NBC-01** (this milestone's prefix is `D-NBC-`). Claude Code's `/plugin` has no reset command; the phase researcher confirms this with `.agents/skills/claude-code-compat-research` (docs plus the plugin command table) and records the evidence, and the D-NBC-01 row goes into PROJECT.md Key Decisions in this phase. License: a recorded project decision, because a rebuild of derived files after an upgrade has no upstream counterpart (upstream keeps no derived state to rebuild). — **Reversibility:** costly — the command, its help text, completions, and docs become a public surface users learn.
- No confirmation prompt: `reset` runs as typed, like `uninstall` and `apply`, in every mode (tui, print, json, rpc). Data loss is bounded by `--keep-data`, which the help text names. — **Reversibility:** costly — adding a prompt later changes the behavior scripts and json/rpc callers rely on.
- Output: one cascade notification for the whole run (both scopes, project first), built through the notification chokepoint like `apply`'s `reconcile-applied-cascade`. It has a row for each marketplace and each plugin the effective configuration declares (installed, installed disabled, or failed with its reason), plus a row for each plugin or marketplace that was recorded before the reset and that the configuration no longer declares, shown as removed. Then the `/reload` hint. A scope that held nothing and declares nothing reports `Reset: nothing to change.` for that scope, matching apply's wording pattern. Exact message type names and grammar are the planner's, following the subject-first row grammar and the tri-state severity model.
- RST-04: no value a user typed for a plugin option exists today. D-PG10-04 ships only step 1 of plugin options and D-PG10-23 says the install record "never holds a value that a user typed"; the record's `userConfig` field holds the declared schema, which is derived and rebuilt from the manifest at reinstall. So `--keep-data` covers exactly the plugin and marketplace data tree (`<extensionRoot>/data/`), and nothing else is kept. Record this as the answer to RST-04 in PROJECT.md (as part of D-NBC-02 or the same row set). When BACKLOG USRCFG-01 adds typed values, that work decides where they live; the recommendation recorded now is the config (the source of truth), so `reset` never has to keep them. — **Reversibility:** costly — USRCFG-01 inherits the constraint.

### Removal set and identification
- The removal is a sweep, not a per-plugin uninstall loop, because `reset` must work on a scope whose records are incomplete or inconsistent: it does not depend on each record's recorded artifact lists being right. — **Reversibility:** costly — Phases 2, 3, and 6 build on this module shape (legacy leftovers, other-generation scopes, the RMV-07 fence).
- Identification rule: a shared directory or file (`<scopeRoot>/agents/`, `mcp-adapter.json`, the saved-workflow directory, Pi's built-in MCP registry) loses only what carries this extension's ownership: the generated-agent marker plus the agents index, the `_piClaudeMarketplace` entry marker, the `plugin_` built-in registrations this extension made, and, for workflows (which have no marker), the envelope names that the scope's `state.json` records. A file without the marker is never deleted. The extension root `<scopeRoot>/pi-claude-marketplace/` is owned outright: everything in it is removed except the state lock in use and, with `--keep-data`, the `data/` tree.
- A `state.json` that cannot be read makes `reset` refuse for that scope with a remedy and change nothing, because without it the workflow envelope names are unknown (project rule: fail closed on corrupt data). Phase 2 widens what counts as readable with its tolerant reader. — **Reversibility:** reversible within the milestone (Phase 2 revisits the reader), but questionable: a user with a corrupt state file has no command-level remedy.
- Marketplace clones, plugin clones, and hosted catalogs are removed and fetched again by the rebuild, so `reset` uses the network as `apply` does. NFR-5 gains `reset` beside `apply`; the amended wording is recorded in PROJECT.md in this phase and carried to AGENTS.md in Phase 7. — **Reversibility:** costly — NFR-5 is a published constraint.
- `--keep-data` keeps the whole `<extensionRoot>/data/` tree, including the data of plugins the configuration no longer declares; without it the tree is deleted. This mirrors `uninstall --keep-data` scope-wide.

### Rebuild path and safety
- The rebuild calls the `apply` step code in `orchestrators/reconcile/apply.ts` (marketplace add, install with the dependency cascade, the declared `enabled: false`), not the `apply` command and not a second install path. Plugins install at the catalog's current version unless the declaration pins one.
- Lock: the removal runs under the scope's state lock (`withLockedStateTransaction` semantics, `retries: 0`). The lock is taken before any file in the scope, shared files included, is touched; a held lock fails the scope with the same lock-held message `apply` gives and changes nothing. The rebuild then runs through apply's own per-step locks. Between the two, the scope holds an empty state, which every command reads as "nothing installed", so an interruption anywhere converges on the next `reset` or `apply`.
- Config: `reset` in this phase reads the effective configuration and writes neither config file, on success or failure. Tests compare bytes before and after.
- Order: with no `--scope`, project scope first, then user scope, as `apply`. A failure in the project scope does not stop the user scope; each scope's rows carry their own outcome (same policy as apply's per-scope handling).
- Trust: the project scope follows exactly what the `apply` command does in an untrusted project; `reset` adds no trust rule of its own.

### Resolved after research (2026-12-05, autonomous)
- A bare config entry (`{}`) for a plugin whose manifest says `defaultEnabled: false`: reset installs it enabled and writes no config, because apply's plan reads a bare entry as enabled, so a later `pending` shows nothing to change. Reset passes no `applyDefaultEnabled` stamp to the install, so `writeOrchestratedDeclarations` never rewrites the config (RST-07). — **Reversibility:** costly — user-visible enabled state.
- A plugin declared `enabled: false` with no record is installed disabled through a new install option (research names it `honorDeclaredDisabled` on the DFEN-04 path in `install-flow-ledger.ts`), without any config stamp.
- `<extensionRoot>/data/_shared/` (live session hook env files, saved hook output, orphan pid table) is always kept, with or without `--keep-data`; `--keep-data` keeps the rest of `data/`. Record this in the RST-04 decision row.
- A scope whose `state.json` holds records but whose base config is absent: Phase 1 refuses that scope and removes nothing; Phase 2 replaces the refusal with the RST-06 config write.
- `Reset: nothing to change.` prints only when the whole run has no rows (as apply does), not once per empty scope.
- `--keep-data` gets a reset-specific flag-catalog entry and help text (the shared one talks about one plugin's data).
- An `mcp-adapter.json` that does not parse: reset refuses that scope before removing anything (fail closed, same as an unreadable `state.json`). The whole validation (lock, state read with `persistMigration: false`, merged config validated without `readPassForScope`, adapter doc parse) runs before the first deletion; `state.json` is removed last so an interrupted reset completes on the next run.

### Decided autonomously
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

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `orchestrators/reconcile/apply.ts` (`createApplyReconcile`, `createScopeDependencyInstall`) and `orchestrators/reconcile/apply-outcomes.ts`: the apply steps and their outcome rows the rebuild reuses.
- `orchestrators/plugin/uninstall.ts` and `uninstall.messaging.ts`: the `keepData` disposition and its row reasons (DATA-01, D-02-02, D-05-09).
- `edge/flag-catalog.ts`: `KEEP_DATA_FLAG` and the scope flag; `edge/handlers/plugin/apply.ts` and `uninstall.ts` as handler patterns; `edge/router.ts` help lines.
- `persistence/locations.ts`: `extensionRoot`, `dataRoot`, `sourcesDir`, `pluginClonesDir`, `hooksDir`, `cacheDir`, staging dirs, `agentsDir`, `workflowsHomeDir` and the saved-workflow dir; every path getter is NFR-10 contained.
- `bridges/agents/marker.ts`, `bridges/agents/unstage.ts`, `persistence/agents-index-io.ts`: generated-agent ownership.
- `bridges/mcp/marker.ts` (`isOwnedBy`), `bridges/mcp/stage.ts`/`unstage.ts`: marked `mcp-adapter.json` entries.
- `bridges/workflows/unstage.ts`: removal strictly by recorded name, including the D-LOC-01 former project copy.
- `orchestrators/mcp/builtin-registration-step.ts`: unregisters `plugin_` servers no record wants.
- `transaction/with-state-guard.ts`: the per-scope lock (`retries: 0`, not re-entrant).

### Established Patterns
- One cascade notification per command through `shared/notification-dispatch.ts`; commands stamp severity and reasons, the renderer is dumb.
- Project scope before user scope (`orchestrators/scope-fanout.ts`).
- Guard-free ledger bodies exist so a caller holding the lock does not nest a second guard.

### Integration Points
- `edge/router.ts` subcommand table, `edge/register.ts` handler wiring, `orchestrators/edge-deps.ts`, completions under `edge/completions/`.
- PROJECT.md Key Decisions (D-NBC-01, the RST-04 answer, the NFR-5 amendment).

</code_context>

<specifics>
## Specific Ideas

- Every removal stays inside the NFR-10 roots; the sweep reuses the containment chokepoint (`shared/path-safety.ts`).
- Subagents that write tests must use a hermetic Pi home (`withHermeticHome` or a temp `PI_CODING_AGENT_DIR`); never touch the real `~/.pi/agent`.

</specifics>

<deferred>
## Deferred Ideas

- Leftovers of earlier releases and the no-config scope: Phase 2.
- Where typed option values will live (BACKLOG USRCFG-01).

</deferred>
