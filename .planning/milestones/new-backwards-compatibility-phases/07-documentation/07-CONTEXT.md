# Phase 7: Documentation - Context

**Gathered:** 2026-12-06
**Status:** Ready for planning

<domain>
## Phase Boundary

The user-facing and contributor-facing documents describe `reset`, the upgrade step, and the code as it stands after Phases 1 to 6, with no migration code:

- `README.md` and every `README.*.md` translation (today `README.es.md`): `reset`, `--scope`, `--keep-data`, and the upgrade step (DOC-01).
- `CHANGELOG.md`: the command and the breaking change (DOC-02).
- `.planning/PROJECT.md`: `reset` as a divergence under D-NBC-01 (its wording checked), and the amended NFR-2 and NFR-10 wording as recorded decisions (DOC-03).
- `AGENTS.md`: the same NFR-2, NFR-5, and NFR-10 wording, and no IL-3 (DOC-03).
- `.planning/codebase/`: no removed module, rule, or exemption; the reset module and the legacy fence described (DOC-03).
- The prose pages under `docs/` that describe removed behavior (for example the "Legacy mcp.json entries" section of `docs/mcp-compatibility.md`).

No code changes. The version bump offer belongs to the pull request step, not this phase.

Requirements: DOC-01, DOC-02, DOC-03.

</domain>

<decisions>
## Implementation Decisions

### README (DOC-01)
- `reset` joins the Plugin section of the Command reference with its synopsis `/claude:plugin reset [--scope user|project] [--keep-data]`: what it removes, that it rebuilds from `claude-plugins.json` and `claude-plugins.local.json` and never changes them, that it writes `claude-plugins.json` from the recorded state when the scope has none, that with no `--scope` it runs the project scope then the user scope, and that it deletes plugin data unless `--keep-data`. — **Reversibility:** reversible.
- A short "Upgrading" passage under Usage: after you upgrade the extension, run `/claude:plugin reset` in the first session, then `/reload`; until then a load warns once per scope and every command but `reset`, `help`, and `reload` refuses. The `readme` skill allows an upgrade step "while a user on a supported version still needs it", and every user of 0.23.0 or earlier needs this one. It names no version. — **Reversibility:** reversible.
- `README.es.md` gets the same change in the same commit, translated (the `readme` skill), with command names, flags, and paths identical.
- Writing passes: `simple-english` (Plain) and `humanizer` on every added or changed passage.

### CHANGELOG (DOC-02)
- One reader-facing entry under `[Unreleased]` for the milestone's pull request, in the shape the `changelog` skill gives (a lead bullet of 40 words or fewer, sub-bullets for the details, the PR number once it exists): the new `/claude:plugin reset` and its flags; the breaking change that a scope an earlier release wrote must be reset before any other command works there, with the warning a load prints; that the load no longer writes `claude-plugins.json` from `state.json` and no longer moves `mcp.json` entries; and that `reset` keeps the config files byte-identical. No per-phase breakdown, no internals unless marked `Internal:` (memory: CHANGELOG aggregate, what not how). — **Reversibility:** reversible.

### Recorded decisions and constraints (DOC-03)
- D-NBC-01 stays the divergence record; this phase checks that its wording matches the shipped command (flags, order, the RST-05/RST-06 amendments) and the D-NBC decisions Phases 3 to 6 recorded, and fixes drift in place.
- NFR-2, new decision (next free D-NBC number): "No fix may require a Pi process restart; `/claude:plugin apply`, then `/reload`, must suffice (APL-D2). A scope that another generation of the extension wrote needs `/claude:plugin reset`, then `/reload`." — **Reversibility:** costly — NFR-2 is a published constraint.
- NFR-10, new decision (next free D-NBC number): the write roots stay `<scopeRoot>/pi-claude-marketplace/`, `<scopeRoot>/agents/`, `<scopeRoot>/mcp-adapter.json`, and `<scopeRoot>/mcp.json`, and the `mcp.json` root's reason changes from "kept for legacy entries" to "only `reset` writes it, to remove the entries an earlier release marked". — **Reversibility:** costly.
- `AGENTS.md` Constraints take the same NFR-2 and NFR-10 text, the NFR-5 sentence D-NBC-03 added to PROJECT.md (`reset` may use the network as `apply` does), and an Output channel line without IL-3: no `console.*` call except the env-gated `console.error` of `shared/debug-log.ts` (OBS-01). — **Reversibility:** reversible.
- The Evolution / Current State sections of PROJECT.md get the milestone's outcome line as the GSD close does; the milestone audit and archive are the PR step's (AGENTS.md Git rule), not this phase's.

### Codebase map (DOC-03)
- Targeted edits to `.planning/codebase/{STACK,CONVENTIONS,ARCHITECTURE,STRUCTURE,TESTING,CONCERNS,INTEGRATIONS}.md`, not a regeneration with `/gsd-map-codebase`: a regeneration rewrites curated text that later milestones rely on. Remove every mention of `persistence/migrate.ts`, `persistence/migrate-config.ts`, `orchestrators/reconcile/mcp-migration.ts`, `bridges/mcp/legacy.ts`, `bridges/agents/legacy-grant-form.ts`, the legacy MCP reader, the AMIG-01 move, MIG-01, IL-3 and the `migrate-console-warn-only` rule; add the reset module (`orchestrators/reset/` and `reset/legacy/`), the generation stamp, and the `local/no-legacy-name` fence. Update the "Analysis Date" stamps. — **Reversibility:** reversible.

### Prose pages under `docs/`
- `docs/mcp-compatibility.md` "Legacy mcp.json entries" is rewritten: entries an earlier release wrote stay in `mcp.json`, Pi's built-in MCP may run them under their old names until you run `reset`, and `reset` removes them. Its "Upgrading" anchor points at the README passage. Any other page that describes a removed migration or notice is corrected the same way; the wire-contract page `docs/json-output.md` already changed with the code in Phase 4.

### Decided autonomously
- [Verification] Q: "How is DOC-03's 'names no removed module' proven?" → Selected: "A grep of `AGENTS.md`, `.planning/codebase/`, `README*.md`, and `docs/` for every Phase 6 fence entry and removed module path, listed in the phase verification; no committed test" — docs are not build inputs a gate reads.
- [Scope] Q: "Do the in-tree module READMEs (`orchestrators/reconcile/README.md`) belong here?" → Selected: "They changed with their code in Phases 4 to 6; this phase only sweeps for leftovers" — internal.

### Claude's Discretion
- Exact README section placement and headings, the Spanish wording, and the CHANGELOG sub-bullet order.
- Plan decomposition: README pair, CHANGELOG, PROJECT.md + AGENTS.md, codebase map, and `docs/` pages are disjoint files and can run in one wave; PROJECT.md and AGENTS.md share the NFR text, so one plan owns both.

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `.agents/skills/readme/SKILL.md`, `.agents/skills/changelog/SKILL.md` and `rules/`, `simple-english`, `humanizer`.
- `README.md` sections "Usage", "Command reference" > "Plugin"; `CHANGELOG.md` `[Unreleased]` entries as shape examples.
- PROJECT.md Key Decisions table rows D-NBC-01..05 as the row format.

### Established Patterns
- README and translations change in one commit and never drift.
- Decision rows carry the requirement IDs, the rejected alternative, and a reversibility rating.

### Integration Points
- `AGENTS.md` Constraints block (Recovery model, Network policy, Containment, Output channel lines).
- `.planning/codebase/*.md`, `docs/mcp-compatibility.md`.

</code_context>

<specifics>
## Specific Ideas

- Subagents that write tests must use a hermetic Pi home; this phase writes no test, but any check that runs Pi (for example a manual `help` or `reset` run to quote output) uses a temp `PI_CODING_AGENT_DIR`, never the real `~/.pi/agent`.
- Markdown is formatted by `mdformat` and linted by `markdownlint-cli2` in pre-commit, not by Prettier.

</specifics>

<deferred>
## Deferred Ideas

- Version bump in `package.json`, `package-lock.json`, and `sonar-project.properties`: the pull request step.

</deferred>
