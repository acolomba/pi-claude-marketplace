# Phase 2: Every Row and the Corrected Documents - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

The ledger holds every capability that the research found, each with one state (PLDG-03), and the documents no longer claim a gap that does not exist (PLDG-06).

Out of this phase: building a capability, the check of new Claude Code releases (Phase 3), and the state columns of the hand-written pages (Phase 24).

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

- **D-CPL2-01 (ids):** Where Claude Code has a name, the id is that name in the families that the extractors of the release check use (`hook.input.<Event>.<field>`, `*` for fields of all events, `hook.output.*`, `hook.handler.<type>.<field>`, `manifest.*`, `marketplace.*`, `frontmatter.*`). So Phase 3 can compare names with ids. A constant such as `hook_event_name` gets a row too, so that the comparison needs no list of exceptions. A part with another state gets one more segment (`hook.output.PreToolUse.permissionDecision.defer`). Behavior with no upstream name gets `<area>.behavior.<kebab-words>`. An id never changes later. A space in a command becomes a dot (`cli.plugin.install`).
- **D-CPL2-02 (name check):** The name check does not apply to `*.behavior.*` ids, because their words are ours. Every other id keeps it. The page shows the cited titles, so a reader can judge.
- **D-CPL2-03 (a row that works but has no scenario):** Search for a scenario first, by behavior and not only by name. When none exists and the existing steps can state it, write it. When neither is practical, the row is `open`, names the new requirement PLDG-10, and its note says that the behavior works and that no scenario proves it. It never becomes `shipped` on a reading alone. The label of `open` on the page must cover this case.
- **D-CPL2-12 (decisions as evidence):** A `declined` or `deferred` row cites a decision whose row names the maintainer or the user (D-CPL1-03 as amended). A row whose decision names nobody, SC-1 and APL-D1 among them, is `open` with PLDG-09, and it joins the list for the maintainer.
- **D-CPL2-13 (the gate grows with the ledger):** The gate compares the handler types, the unsupported component kinds, and the source fields with their code tables where the table is a plain list (WR-04 of the review). It holds a list of the areas that must exist, so that a lost area fails (WR-05). For `cli.plugin.<verb>` it looks for `/claude:plugin <verb>` in the scenario (WR-02). It adds no other rule.
- **D-CPL2-14 (one MCP implementation):** A row about MCP says in its note when its scenarios prove it under one MCP implementation only (IN-03 of the review).
- **D-CPL2-04 (limits):** Each limit has one reason: a gap that a second reader confirmed, a decision that the maintainer confirmed, or a requirement. A limit that can be closed and has no requirement names PLDG-07.
- **D-CPL2-05 (not applicable, and declines that nobody confirmed):** Such a row is `open` with PLDG-09, and the note gives the proposed state and reason. PLDG-09 covers a decline that rests on an unreviewed decision too.
- **D-CPL2-06 (tools):** Rows about Claude Code tools that Pi lacks are `deferred` under D-CPL-03, and language servers and themes `declined` under D-CPL-02. Neither is a gap (D-CPL1-09).
- **D-CPL2-07 (gaps):** A row is a `gap` only after the second reading, and only when no public API lets the extension carry or build the capability. A route makes it `open`. After the readings in `02-GAP-REVIEW.md` and `01-GAP-REVIEW.md`, only three limits are left with no public interface: more than 16 agents at once in a workflow (N-32), and the lines and the colors that pi-subagents draws itself (T-02, AF-27). Every gap row of the research that neither file names follows its event or feature, and the planner checks each one.
- **D-CPL2-15 (advice against building):** The readers advise to defer 23 rows and to decline 10. These rows are `open` with PLDG-09, and the note gives the advice. The maintainer has the list (Q9).
- **D-CPL2-08 (disagreements):** Where two research files differ, the code is read again, and `02-DISAGREEMENTS.md` holds the reading.
- **D-CPL2-09 (the map):** A JSON file in the phase folder maps each research id to its ledger ids. The plan checks that the map is complete; no gate for it is committed.
- **D-CPL2-10 (documents):** Only wrong claims change. The state columns stay until Phase 24.
- **D-CPL2-11 (new requirements):** A buildable row with no requirement gets one in the area where it fits, and the maintainer gets the list.

### Amended after research

- **D-CPL2-16 (points on which the seed and the decisions above differed):** The seed `02-ROWS.json` wins on these points.
  - A row that a requirement already names keeps that requirement: the nine advice rows under PHEV-16 do not move to PLDG-09, and TN-33 and TN-34 stay under PHEV-16.
  - A row that works today with a limit is `shipped-with-limit`, also when a reader advises against more work. The limit names PLDG-09.
  - The 21 more id families of the seed are allowed, such as `hook.env`, `mcp.field`, and `setting.key`.
  - The names `sdk.agent.*` get no row, because they belong to programs that use the Agent SDK. Phase 3 leaves the family out and says why.
  - IF-02 is `open` with PLDG-10, unless a scenario settles it.
- **D-CPL2-17 (what the gate gains, and when):** The comparisons of states land with the frame. The list of areas and "every name of the code has a row" land last, because every commit would fail until all areas exist. `UNHONORED_FIELDS` is not compared.
- **D-CPL2-18 (documents):** Compatibility pages that call something a gap of Pi or of a companion are corrected everywhere, not only at the listed places, because the ledger holds no gap row. A dated report under `docs/research/` or `docs/prd/` keeps its text and gets one line at the top that points to the ledger. Decision rows stay as they are, and the maintainer gets their list. The two claims that are faults of the code (HTTP 529 and the model aliases) stay with their requirements.
- **D-CPL2-19 (evidence):** An executor reads each scenario that it cites, in full, before the row says `shipped`. It never takes a candidate of the seed on trust.

### Order of work

1. The frame: the rules of the gate (D-CPL2-13), id rule, name check for behavior rows, label of `open`, PLDG-10, the map, and one small area as the tracer.
2. The areas, at most three worktrees at once. Each plan writes its own `parity/<area>.json`, page, scenarios, and its part of the map. The index conflicts at each merge: the orchestrator renders it again.
3. The documents (PLDG-06).
4. The completeness check and the list for the maintainer.

### Claude's Discretion

- The split into area files (each below 64 KB), and the wording of the sentences.

</decisions>

<canonical_refs>
## Canonical References

- `.planning/research/FEATURES-HOOKS.md`, `FEATURES-SKILLS-AGENTS.md`, `FEATURES-CONTAINER.md`, `STACK.md`, `ARCHITECTURE.md`
- `.planning/phases/01-the-ledger-and-its-gate/01-CONTEXT.md` and `01-GAP-REVIEW.md`
- `02-GAP-REVIEW.md` (the table of the second readings), `02-GAP-REVIEW-HOOKS.md`, `02-GAP-REVIEW-MCP.md`, `02-GAP-REVIEW-WORKFLOWS.md` (trials and wrong claims), `.agents/skills/cucumber/SKILL.md`
- Wrong claims: FEATURES-HOOKS section 15, FEATURES-SKILLS-AGENTS section 12, FEATURES-CONTAINER section 18, STACK section 3.1, ARCHITECTURE "Where our documents are wrong or old", 01-GAP-REVIEW "Claims in this repository", and the lists of wrong claims in the three files of the second readings

</canonical_refs>

<deferred>
## Deferred Ideas

- The extractors and their comparison with the ids: Phase 3.

## Requirements that this phase added

PLDG-10, PHIO-11, PHRN-11, PHRN-12, PMCP-07 to PMCP-12, and PWFL-05 are new, because the second readings found buildable rows that no requirement held (D-CPL2-11). More rows joined existing requirements. PLDG-09 now also covers what the milestone leaves out.

</deferred>
