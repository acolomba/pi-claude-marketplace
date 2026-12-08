# Phase 3: Generation Stamp - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning

<domain>
## Phase Boundary

`schemaVersion` in `state.json` becomes the generation of every derived file the extension writes in a scope. This build writes one value and reads only that value. A scope whose `state.json` holds another value is of another generation: a load warns once and names `/claude:plugin reset`, every command except the exempt ones refuses with the same remedy, and nothing in that scope changes. A scope with no `state.json` is of the current generation. `loadState` stops converting older documents, so `persistence/migrate.ts`, the `persistMigration` option and its callers, the background rewrite with its IL-3 `console.warn`, and the `migrate-console-warn-only` rule plus the `no-console` exemption in `rule-packs/architecture.json` go in the same change.

Requirements: GEN-01, GEN-02, GEN-03, GEN-04, RMV-01. Phase 2's tolerant reader inside `orchestrators/reset/legacy/` is the only code left that reads an older `state.json`.

</domain>

<decisions>
## Implementation Decisions

### The generation value (GEN-01)
- The current generation is `schemaVersion: 4`, one more than the last value any release wrote (0.23.0 writes 3). Phase 5 completes the record shape under the same value 4, because no release ships between the two phases. Every writer of `state.json` writes 4; a read accepts exactly 4. — **Reversibility:** one-way — a released 4 is what the next generation change compares against.
- GEN-01 open question, `agents-index.json`'s own `schemaVersion`: it stays in the file as the constant `1` that the index schema already requires, and nothing treats it as a separate version: no code migrates the index by its version, and a new index format changes the state generation instead. Removing the field would itself be a format change for no gain. — **Reversibility:** costly — documents the rule every later format change follows.

### What a load does with another generation (GEN-02)
- One warning per scope per load, through the notification chokepoint, naming the scope, the found value, and `/claude:plugin reset` (exact wording per the notification grammar: subject-first, `Warning:` followed by a summary). It never throws, with or without `autoapply`; `autoapply` does not run for that scope.
- GEN-02 open question: that scope still gives the load the skills and commands already staged under its extension root, because they are plain files Pi reads, exactly as the generated agents and the `mcp-adapter.json` entries of that scope keep working (pi-subagents and pi-mcp-adapter read them directly and this extension cannot stop them). Everything that needs the scope's state is skipped for that scope: hook routing, Pi built-in MCP registrations, the agent grants step, option process variables, plugin `PATH` entries, the background autoupdate, and completions. — **Reversibility:** reversible — a later change can withhold the staged resources too; it is one condition in `aggregateDiscoveredResources`.

### Which commands refuse (GEN-03)
- Exempt: `reset`, `help`, and `reload` (reload reads no state; it only asks Pi to reload). Every other `/claude:plugin` command, including `list`, `info`, `pending`, `apply`, `autoapply`, `browse`, `import`, and every `marketplace` subcommand, refuses in a scope of another generation with the same remedy and changes nothing. A command that spans both scopes refuses when either scope it touches is of another generation, naming that scope. The LLM tools (`edge/handlers/tools.ts`) answer with the same remedy as an `isError` result. — **Reversibility:** reversible — the exempt list is one set.
- The refusal is one typed error (a new class in `shared/errors.ts`, e.g. `StateGenerationError` with the found value and scope) raised by the one state reader, so every command gets it without a per-command check, plus an explicit pre-check only where a command would otherwise act before reading state.

### Removal (RMV-01)
- `loadState` reads one shape: the current schema at value 4. Missing file means current generation and empty state (GEN-04). Another value, or no `schemaVersion`, raises the generation error; a malformed document of value 4 stays `{unreadable}` as today.
- `persistence/migrate.ts`, the legacy fills (`ensurePluginProvenance` and the like), the `persistMigration` option of every caller, the background rewrite and its `console.warn`, the `migrate-console-warn-only` rule, and the `no-console` exemption for `persistence/migrate.ts` go in the commit that changes `loadState`, with their tests, because a rule-pack rule whose `files` match nothing fails `npm run fallow`.

### Decided autonomously
- [Tests] Q: "Behavioral coverage" → Selected: "A feature file for the generation stamp: fresh install prints no warning and writes 4; a 0.23.0-shaped scope warns once with autoapply on and off and stays byte-identical; each non-exempt command refuses with the remedy; after reset the warning and refusals are gone; reload and help still work" — test-only.
- [Layout] Q: "Where does the generation check live?" → Selected: "In `persistence/state-io.ts` (the one state reader) and a small load-side helper in `orchestrators/reconcile/load.ts` for the warning" — internal.

### Claude's Discretion
- Message type names and exact wording within the notification vocabulary.
- Plan decomposition for maximum parallelism: the state reader change and RMV-01 removal must land together; caller updates (10 `persistMigration` call sites) and the load-time warning and command refusals can be separate plans with disjoint files once the reader's error type exists.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `persistence/state-io.ts` (`loadState`, `STATE_SCHEMA` with `schemaVersion: 1|2|3`, line ~468), `persistence/migrate.ts` (319 lines).
- `orchestrators/reconcile/load.ts` and `read-pass.ts`: the load's per-scope pass.
- `persistence/agents-index-io.ts`: index `schemaVersion: 1` validation.
- `rule-packs/architecture.json`: `no-console`, `migrate-console-warn-only`.

### Established Patterns
- Typed errors narrowed by `instanceof`; fail closed with a remedy.
- NFR-2: a throw never escapes `resources_discover` or `session_start`.

### Integration Points
- Every `loadState` caller (about 31 files) and the edge handlers' error rendering.

</code_context>

<specifics>
## Specific Ideas

- Subagents that write tests must use a hermetic Pi home; never touch the real `~/.pi/agent`.

</specifics>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope.

</deferred>
