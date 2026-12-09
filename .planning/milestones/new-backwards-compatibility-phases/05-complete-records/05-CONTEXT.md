# Phase 5: Complete Records - Context

**Gathered:** 2026-12-06
**Status:** Ready for planning

<domain>
## Phase Boundary

Every install writes every field a current plugin record can carry, the state type marks those fields required, and every reader takes a record's MCP servers, hook entries, options, skill names, and agent grants from the record (and the record's agents-index row, and the staged files the same install wrote) alone. No reader re-resolves any of them from plugin files, and no reader treats a missing field as a record that predates the field.

Removals: the legacy reader of `orchestrators/mcp/recorded-servers.ts` (`readLegacyServers`, `LegacyServers`, `LegacyServersReader`, the `re-resolved` answer) and the `LegacyServersSource` name threaded through list, info, install, update, convergence, `mcp-verdict-read.ts`, the hooks bridge's server table, and the built-in MCP registration (RMV-04); the hook-entry fallback in `info.ts` that reads the materialized file when `hookEntries` is absent; the pre-record skill alias (`legacyAliases` in `orchestrators/skill-alias-state.ts`); the adapter-basis reading of a record without `compatibilityBasis` where no current writer produces it; and `bridges/agents/legacy-grant-form.ts` with the legacy-row path of `grant-rewrite.ts` and the pre-0.10 marker of `bridges/agents/marker.ts` (RMV-05). `reset` keeps its own copies from Phase 2.

Requirements: GEN-05, RMV-04, RMV-05. Runs after Phase 4 because both phases change `orchestrators/plugin/update-swap.ts` and the MCP bridge. The record shape completes under the same `schemaVersion: 4` Phase 3 stamps, because no release ships between the two phases (03-CONTEXT).

This phase is **not** an AI integration phase. Its words (MCP, agents, grants, tools, model) name Pi and Claude plugin artifacts the extension translates; no LLM call, prompt, eval, or model selection is built. If a GSD gate (the AI-integration or UI plan gate, which match keywords) flags it, record the false positive and continue without an AI-SPEC.md.

</domain>

<decisions>
## Implementation Decisions

### Which plugin record fields become required (GEN-05)
- Required, with an explicit empty value, because their absence today means "the record predates the field": `hookEntries` (`[]` when the plugin declares no supported hook), `mcpServerConfigs` (`[]` when it declares no non-malformed server), `mcpBundle` (a required boolean, `false` when no bundle), `dependencyDisabled` (a required boolean, `false` unless the load-time check holds the record down), and `userConfig` (required; `null` when the manifest declares no `userConfig`, the parsed declaration otherwise, so "declares none" and "declares `{}`" stay distinct). The writers that must fill them: the install ledger's state phase (`install-outcome.ts`), the update swap (`update-swap.ts`) and its preflight pin (`update-preflight.ts`), reinstall and convergence through `materialize-latest.ts`, enable through `runInstallLedger`, import, apply, and every record copy (`toDisabledRecord`, `removePluginRecord`). Making the schema fields required lets the compiler list each writer and each reader's fallback. — **Reversibility:** costly — generation 4 ships with this shape; changing it again means generation 5 and a `reset`.
- `compatibilityBasis`: if every current writer writes `"neutral"`, the field becomes a required literal and the adapter-basis branches (`mcp-verdict.ts`, `mcp-verdict-read.ts`, `domain/mcp-implementation.ts`) lose their absent arm; if a current writer still writes the adapter basis by omission, the field becomes a required `"adapter" | "neutral"` and that writer names it. The planner settles which with a grep of the writers. — **Reversibility:** costly (same reason).
- Stay optional, because their absence is a value a current install writes, not a missing fact: `resolvedSha` (not a git source) and `resolvedVersion` (no version range selected a tag), the hook entry's `matcher`, and the marketplace record's fields. Any reader branch that exists only for a record written before such a field (the pre-GV-01 reading of `version` with `sha-<12>`, the missing marketplace baseline) is RMV-06 and goes in Phase 6. — **Reversibility:** reversible.
- A generation-4 record that lacks a required field fails `state.json` validation and reads as `{unreadable}`, with the existing unreadable remedy, never as a record to re-resolve (project rule: fail closed on corrupt data). Phase 3's `{unreadable}` path already carries this; no new error class.

### MCP servers from the record alone (RMV-04)
- `recordedMcpServers` reads `mcpServerConfigs` and `mcpBundle` and nothing else; the `re-resolved` arm, the legacy reader, and its `RecordedServersUnreadableError` reasons that only the legacy reader produced go. The callers stop passing a legacy reader.
- The UF-1 containment check **stays** on the stored-servers path: the built-in MCP registration substitutes the record's plugin root into the stored commands (`builtin-registration-step.ts` passes `pluginRoot: source.record.resolvedSource`), and a project record is a file a repository can commit. The branded source keeps its role (only one builder, scope-matched locations) under a name without "Legacy" (for example `RecordedServersSource`), so SC 3 holds by name while NFR-10 keeps the refusal of an uncontained record. This corrects the roadmap note that the check goes with the reader. — **Reversibility:** reversible — dropping the check later is one call; adding it back after a release would not be.

### Hook entries, options, and skill names (RMV-04)
- `info` lists hook entries from `record.hookEntries` only; `readStateOnlyHookEntries` and its materialized-file read go. The hook **routing** keeps reading the staged hooks configuration under the extension root: that file is the install's own derived output of the same generation, not a plugin file, and `hookEntries` holds no handler payload by design (D-100-02), so it cannot route. SC 2's "even after the plugin's files change on disk" holds because neither source reads the plugin's files. — **Reversibility:** reversible.
- Options read `record.userConfig` through `recordedOptionsOf` / `unreadableUserConfigOf` only; `null` reads as no options. The D-PG10-25 hold-back keeps parsing the stored value again, because a project record is committed text.
- A staged skill whose frontmatter carries no stored names gets no alias: `legacyAliases` goes, and `names` reads the stored record only (D-CF2-02 residual retired). A generation-4 install always writes the stored names. — **Reversibility:** reversible.

### Agent grants from the index row alone (RMV-05)
- The agents-index row's `mcpImplementation` and `mcpForms` become required for every row a current install writes, with the forms the current writer always produces (the planner reads `index-mutation.ts` / `grant-forms.ts` to fix the exact shape, for instance both implementations' forms). The index keeps `schemaVersion: 1` as a constant (03-CONTEXT GEN-01 decision); the stricter row is part of generation 4. A row without them makes the index unreadable: the session-start grants step skips that scope with its existing logged failure (NFR-2) and commands that read the index report `{unreadable}`, whose remedy is `reset`. — **Reversibility:** costly — the index format of generation 4.
- `grant-rewrite.ts` swaps from stored forms only: `isLegacyCandidate`, `translateLegacyFile`, and the import of `legacy-grant-form.ts` go, and `legacy-grant-form.ts` is deleted with its test. `isMcpAsyncWarning` stays in `mcp-async-warning.ts` only if a non-legacy caller still uses it; otherwise its legacy-only export goes.
- `bridges/agents/marker.ts` recognizes the current marker only; `GENERATED_AGENT_MARKER_LEGACY` and its branch in `isOwnedAgentFile` go, and the legacy rows of `test/architecture/markers-snapshot.test.ts` and `test/bridges/agents/marker.test.ts` go with them. A pre-0.10 file is now foreign to the bridge (AG-5 refuses to touch it); only `reset/legacy/agent-marker.ts` claims it. — **Reversibility:** costly — an install over a scope holding a pre-0.10 file now refuses the basename instead of overwriting it; the generation refusal makes such a scope unreachable before `reset`.

### Decided autonomously
- [Tests] Q: "Behavioral coverage" → Selected: "Scenarios: after an install, editing the plugin's `.mcp.json`, `hooks.json`, `userConfig`, and skill frontmatter on disk changes nothing that `list`, `info`, the built-in MCP registration (`@mcp`), or the hook routing show until the plugin is updated or reinstalled; a switch between pi-mcp-adapter and Pi's built-in MCP rewrites each generated agent from its index row; the scenarios and `features/lib/` helpers that seed records or index rows without the fields (`mcp-builtin-earlier-record.ts`, `mcp-agent-earlier-index.ts`, the legacy rows in `features/mcp-server/agent-grants.feature` and `verdict-list.feature`) go" — test-only.
- [Tests] Q: "Proof that the state type requires the fields" → Selected: "The compiler and the writers' unit tests that assert the saved record equals a complete literal; no architecture gate test, because typecheck already guards a required field" — follows "don't test what a gate already guards".
- [Order] Q: "Schema flip and reader removals in one commit or several?" → Selected: "Writers first (every writer fills the fields while the schema still accepts absence), then one commit that makes the fields required and removes the readers' absent arms, then the agents slice" — keeps each commit green.

### Claude's Discretion
- The new name of the branded servers source and the exact compatibilityBasis outcome after the writer grep.
- Plan decomposition: the agents slice (`bridges/agents/`, index schema, grants step) is disjoint from the state-record slice (`persistence/state-io.ts`, writers, MCP readers, info, skill aliases) and can run in parallel; the schema flip of each slice is one plan.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `persistence/state-io.ts` `PLUGIN_INSTALL_RECORD_SCHEMA` (optional fields at its `Type.Optional` lines), `toDisabledRecord`, `replaceCompatibility`, `recordedOptionsOf`, `unreadableUserConfigOf`.
- `orchestrators/mcp/recorded-servers.ts`: `recordedMcpServers`, `recordedMcpServerNames`, `legacyServersSourceFor`, `isPluginRootContained`.
- `persistence/agents-index-schema.ts` (optional `mcpImplementation`, `mcpForms`), `bridges/agents/grant-rewrite.ts` `storedSwap`.
- `orchestrators/skill-alias-state.ts` `SKILL_KIND.names`, `installedForms`.

### Established Patterns
- Typed records validated by typebox at the one reader; required fields make the compiler find every construction site (WLIF-01 precedent for `resources.workflows`).
- NFR-10 `assertPathInside` before any path a record names is used.
- Fail closed: a record or row that does not validate is `{unreadable}`; never re-derive it.

### Integration Points
- Writers: `orchestrators/plugin/{install-outcome,update-swap,update-preflight,materialize-latest,enable-disable,shared}.ts`, `orchestrators/import/execute.ts`, `orchestrators/reconcile/apply.ts` (converge).
- Readers: `orchestrators/plugin/{list-installed-row,info,info-mcp-status,mcp-verdict,mcp-verdict-read}.ts`, `orchestrators/mcp/builtin-registration-step.ts`, `orchestrators/reconcile/convergence.ts`, `bridges/hooks/mcp-server-table.ts`, `index.ts` hooks hydration, `domain/mcp-implementation.ts`.
- Agents: `bridges/agents/{grant-rewrite,legacy-grant-form,marker,mcp-async-warning,index-mutation}.ts`, `orchestrators/mcp/agent-grants-step.ts`.

</code_context>

<specifics>
## Specific Ideas

- Subagents that write tests must use a hermetic Pi home (`withHermeticHome` or a temp `PI_CODING_AGENT_DIR`); never touch the real `~/.pi/agent`.
- Phase 3 already completes the test fixtures at generation 4; this phase adds the newly required fields to the shared seeds (`test/orchestrators/scope-state-seeds.ts`, `test/edge/handlers/marketplace-seed.ts`, the harness writers under `features/lib/`) in the writers-first plan, so the flip commit finds them complete.

</specifics>

<deferred>
## Deferred Ideas

- The pre-GV-01 `version` reading and `sha-<12>` versions, and the missing marketplace baseline: Phase 6 (RMV-06).
- Storing typed option values (BACKLOG USRCFG-01): not this milestone; D-NBC-02 recommends the config side.

</deferred>
