# Phase 6: Documents - Context

**Gathered:** 2026-12-27, reduced the same day by D-PO-08
**Status:** Ready for planning, after Phase 5 is built

<domain>
## Phase Boundary

The documents describe the complete milestone, and BACKLOG USRCFG-01 is closed. The form in the terminal is not part of this phase or this milestone (D-PO-08, BACKLOG OPTFORM-01).

</domain>

<decisions>
## Implementation Decisions

### Decision index

- **D-PO6-07:** The documents.

### Documents (D-PO6-07; OPTDOC-01)

- README.md and README.es.md in one commit, `docs/env-vars.md`, `docs/hooks-compatibility.md`, `docs/mcp-compatibility.md`, `docs/skills-commands-compatibility.md`, `docs/agents-compatibility.md`, `docs/output-catalog.md`, `docs/json-output.md`, and the architecture maps.
- They say how to set an option by command and at the install; the two files and which one not to sync; which scope counts; that the values belong to the source of the marketplace (D-PO-06); that no uninstall deletes them (D-PO-05); and each difference from Claude Code with its reason.
- One of these differences is the form: Claude Code opens one, and here `configure` with no value prints a list.
- No text promises a form for a later release.
- BACKLOG USRCFG-01 is closed, and its text is corrected. OPTFORM-01 and SECRETSCMD-01 stay open.

### The agent's discretion

- The wording and the order of the passages.

</decisions>

<code_context>
## Existing Code Insights

- `.agents/skills/readme`, `changelog`, `simple-english`, and `humanizer` for the documents.
- `docs/research/claude-plugin-options.md` and `docs/research/claude-plugin-options-form.md` hold the evidence.

</code_context>

<canonical_refs>
## Canonical References

- `.planning/PROJECT.md`: D-PO-01 to D-PO-08, D-PO1-01 to D-PO1-09, D-PO2-01 to D-PO2-08, D-PO3-01 to D-PO3-07, D-PO4-01 to D-PO4-07

</canonical_refs>

<deferred>
## Deferred Ideas

- The form in the terminal: BACKLOG OPTFORM-01.

</deferred>
