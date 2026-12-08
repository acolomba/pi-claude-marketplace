# Phase 2: Reset for Earlier Releases - Context

**Gathered:** 2026-12-05
**Status:** Ready for planning

<domain>
## Phase Boundary

`reset` (built in Phase 1 under `extensions/pi-claude-marketplace/orchestrators/reset/`) learns the scopes earlier releases wrote:

1. It also removes what only earlier releases created (RST-05): the marked entries in `<scopeRoot>/mcp.json`, generated agent files that carry the pre-0.10 marker, and workflow envelopes in the former saved directory (`formerWorkflowsSavedDir`, the D-LOC-01 location under the user's workflow home).
2. In a scope with a `state.json` and no `claude-plugins.json`, it reads the old state with a small tolerant reader, writes `claude-plugins.json` from it, then rebuilds (RST-06). An unreadable state refuses, writes no config, and deletes nothing.

Requirements: RST-05, RST-06. Phase 1 decisions (01-CONTEXT.md) stay in force: sweep by ownership, lock first, rebuild through apply's step code, one cascade, config never changed once it exists.

</domain>

<decisions>
## Implementation Decisions

### Where reset keeps legacy knowledge
- All legacy knowledge lives under `extensions/pi-claude-marketplace/orchestrators/reset/legacy/` as reset's own small implementations: the tolerant state reader, the legacy `mcp.json` entry recognizer, the pre-0.10 agent marker check, and the former saved-workflow directory rule. Nothing in `orchestrators/reset/` imports `persistence/migrate.ts`, `persistence/migrate-config.ts`, `bridges/mcp/legacy.ts`, `bridges/agents/legacy-grant-form.ts`, or `orchestrators/reconcile/mcp-migration.ts`, so Phases 3 to 5 delete those modules without touching reset, and Phase 6 fences one directory (RMV-07). Reset may import current, non-legacy modules (`persistence/config-io.ts` to write the config, `persistence/locations.ts`, `shared/path-safety.ts`, `shared/atomic-json.ts`, the current agent marker constants). — **Reversibility:** costly — Phases 3 to 6 are planned around this split.
- The existing legacy modules are the specification, not the source: reset's code is written for its narrower need (read and recognize only), not copied. If `fallow dupes` still reports a clone group between a reset/legacy file and a module a later phase deletes, the group gets the reviewed inline `fallow-ignore-next-line code-duplication` marker (CONVENTIONS.md), and STATE.md records which phase deletes the original so that phase removes the marker with it. — **Reversibility:** reversible.

### Tolerant state reader (RST-06)
- It reads `state.json` as raw JSON with no whole-document schema check, from any `schemaVersion` an earlier release wrote (1, 2, 3, or absent), and extracts exactly four things: each marketplace's name and source text, each plugin's name, and each plugin's disabled flag (schemaVersion 1 records have no `enabled` field and count as enabled; `enabled: false` counts as disabled). It also reads each record's recorded workflow envelope names when present, only to find the files RST-05 removes. Source text follows today's state-to-config projection rules of `persistence/migrate-config.ts` (string sources and pre-hosted url sources included), re-implemented. — **Reversibility:** costly — the reader defines which old scopes `reset` can rescue.
- Fail closed (project rule "we don't paper over corrupt data"): a file that is not JSON, a non-object document, a `marketplaces` member that is not an object, or any marketplace whose source cannot be turned into config source text makes `reset` refuse that scope with a remedy naming the file (write `claude-plugins.json` by hand, or move `state.json` aside), write no config, and delete nothing. One bad entry refuses the whole scope rather than dropping that entry. — **Reversibility:** reversible.
- Not carried into the written config: version pins, the legacy marketplace `autoupdate` field, and any other record field. Plugins reinstall at the catalog's current version (RST-03 default). — **Reversibility:** reversible (adding a field later is additive).

### When the config is written
- Trigger: the base config `claude-plugins.json` is absent (ENOENT) and `state.json` exists, the same trigger as today's MIG-01 (it keys on the base config only; a local config alone does not stop the write). An invalid existing base config is not "absent": `reset` refuses the scope, as apply does for an unreadable config (CFG-03).
- Order: take the scope lock, run the tolerant read, write `claude-plugins.json` atomically through `persistence/config-io.ts` (`saveConfig`, schema-checked), then sweep and rebuild as Phase 1 does. If the sweep or the rebuild fails afterwards, the written config stays: it is now the source of truth, and the next `reset` or `apply` converges (RST-07 holds because the file did not exist before). The cascade notes that the config was written. — **Reversibility:** costly — the written file is user-owned from then on.
- Only the base config is written, never `claude-plugins.local.json`.

### Earlier-release leftovers (RST-05)
- `mcp.json`: remove only the entries carrying the extension's legacy marker (the recognition `bridges/mcp/legacy.ts` applies today, re-implemented); the user's entries stay byte-identical as JSON values, and any other top-level content stays. If no server entry and no other content remains, the file is deleted; otherwise it is written back atomically. A file that cannot be parsed refuses the scope (fail closed) and deletes nothing.
- Agents: remove files in `<scopeRoot>/agents/` that pass both the basename-prefix check and the pre-0.10 marker check; a file with neither is never touched.
- Former saved workflows: remove the envelopes whose generated names the (tolerantly read) state records, from `formerWorkflowsSavedDir`; with no recorded names nothing there is touched, because that directory is shared with the user's own workflows and the envelopes carry no marker.

### Decided autonomously
- [Tests] Q: "Where do the 0.23.0 fixtures come from?" → Selected: "Hand-authored fixture files whose shapes are checked against the writers at the `v0.23.0` tag (and older tags for schemaVersion 1 and 2) with `git show`, stored with the feature scenarios; one combined fixture holds leftovers of every kind" — fixtures are test data.
- [Tests] Q: "How is success criterion 4 (equivalence with a fresh install) checked?" → Selected: "A cucumber scenario resets the 0.23.0-shaped scope and compares its marketplaces, plugin records' names/enabled, and staged artifact lists with a scope where the same declarations were installed fresh" — test-only.
- [Layout] Q: "File split under reset/legacy/" → Selected: "one module per legacy kind (state reader, mcp.json, agent marker, former workflows), each with its paired unit test" — internal layout.

### Claude's Discretion
- Exact remedy wording within the notification grammar.
- Plan decomposition for maximum parallelism: the four legacy kinds are independent files, so they can be separate plans in one wave, followed by the wiring plan and the scenario plan.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `persistence/config-io.ts` (`loadConfig` trichotomy, `saveConfig` atomic + schema check + NFR-10 containment).
- `persistence/migrate-config.ts`: the state-to-config projection rules to re-implement (spec only; Phase 4 deletes it).
- `bridges/mcp/legacy.ts` and `orchestrators/reconcile/mcp-migration.ts`: the legacy `mcp.json` marker recognition (spec only; Phase 4 deletes them).
- `bridges/agents/marker.ts`: `GENERATED_AGENT_MARKER_LEGACY = "generated by pi-claude-marketplace"` and the basename prefix (Phase 5 removes the legacy constant from it).
- `persistence/locations.ts`: `formerWorkflowsSavedDir`, `formerWorkflowArtifactPath`.
- `persistence/state-io.ts`: schemaVersion 1/2/3 history in its comments (ENBL-02, D-04-03).

### Established Patterns
- Fail closed on corrupt data with `{unreadable}` and a remedy.
- Atomic writes only through `shared/atomic-json.ts` / `saveConfig`.

### Integration Points
- The Phase 1 reset orchestrator: a pre-sweep step (no-config write) and extra sweep members (legacy leftovers).

</code_context>

<specifics>
## Specific Ideas

- Subagents that write tests must use a hermetic Pi home (`withHermeticHome` or a temp `PI_CODING_AGENT_DIR`); never touch the real `~/.pi/agent`.

</specifics>

<deferred>
## Deferred Ideas

- None — discussion stayed within phase scope.

</deferred>
