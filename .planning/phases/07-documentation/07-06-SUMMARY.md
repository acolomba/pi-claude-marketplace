---
phase: 07-documentation
plan: 06
subsystem: docs
tags: [mcp, reset, upgrade, agents]
requires: []
provides:
  - "docs/mcp-compatibility.md: the MCP compatibility reference after the removal of the load-time move, with the Upgrading section pointing at ../README.md#upgrading"
affects: [docs/mcp-compatibility.md]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified: [docs/mcp-compatibility.md]
decisions:
  - "The D-MB-21 divergence keeps the page's 'Reason: a Pi capability gap (D-MB-21)' form, then states the RMV-03 / D-NBC-01 fact"
  - "The pi-subagents bullet of 'What the new names cost' now says reset writes again only the agent files this extension generated, so the user edits the overrides and their own agent files by hand"
  - "The Upgrading section also says, beside the adapter warning, that pi-mcp-adapter and Pi's built-in MCP run the old entries under their old names until reset (replaces the 'first session runs them once' paragraph)"
status: complete
metrics:
  duration: ~25 min
  completed: 2026-12-07
actuals:
  tokens: 13900
  tasks: 3
  commits: 1
plan_head_before: 3f8fb2dcb6d416641ad9f409976078d84c95eb6c
plan_head_after: 007e03cc
requirements: [DOC-03]
---

# Phase 7 Plan 06: MCP compatibility page describes reset Summary

docs/mcp-compatibility.md no longer describes the load-time move of `mcp.json` entries: old entries stay in `mcp.json` and run under their old names until `/claude:plugin reset` removes them, the Upgrading section points at the README step and states reset's MCP handling, and every earlier-release agent note points at reset instead of `update` or `reinstall`.

## Tasks

| Task | Name | Commit |
| ---- | ---- | ------ |
| 1 | The "entries stay until reset" story (intro, Legacy mcp.json entries, D-MB-21 divergence) | 007e03cc |
| 2 | Upgrading section, command/status/option passages | 007e03cc |
| 3 | Migration divergences, live-test references, earlier-release agent notes, sweep, commit | 007e03cc |

The plan commits the file once, at the end of Task 3, so all three tasks share one commit.

## Passages changed, by heading

- Intro (the paragraph that starts "This extension does not run MCP servers itself."): reset removes the old `mcp.json` entries and installs the servers again into `mcp-adapter.json`.
- Version paragraph near the top: deleted the live-canary sentence and its pointer to Further reading.
- `### Legacy mcp.json entries`: entries from releases before 0.20.0 stay until reset (RMV-03); both implementations run them under old names; Pi's `$`/`!` rules (D-MB-21); reset removes marked entries and keeps the rest (RST-05).
- `## Translated fields`, timeout paragraph: `reset` in the rewrite list; an earlier-release entry without `requestTimeoutMs` uses 60 seconds until `/claude:plugin reset` (D-PG1-12, GEN-03).
- `## Tool permission rules`: "the move on `/reload`" became "reset".
- `### Customizing generated agents`, agent-grants paragraph (MGRT-02): dropped "moves no MCP server".
- `### Plugin options`: "the move on `/reload`" became "reset"; dropped the clause that an earlier-release record holds no options.
- `## Upgrading`: new body (README link, reset's MCP handling incl. D-NBC-05 refusal and AFILE-04 comments notice, new key and tool names, the old entries and the adapter warning until reset).
- `### What the new names cost`: scoped to pre-0.20.0 `mcp.json` servers; deleted the extra `/reload` bullet; last bullet reworded for reset (RST-02) with no catalog link.
- Deleted `### Entries that stay in mcp.json` (with its table) and `### Entries that the move removes`.
- `## Server status in info`, `not loaded` pi-mcp-adapter cell: kept only "The plugin was installed in this session. Run `/reload`."
- `## Divergences and documented absences`: deleted `### Migration`; rewrote the D-MB-21 bullet under `### Pi's built-in MCP`.
- `## Further reading`: deleted the MCP adapter canary entry.

## Earlier-release notes changed, by opening words

1. "An agent that an earlier release installed keeps its full name" (excludeTools): until `/claude:plugin reset` writes the agent again (GEN-03).
2. "An agent file that an earlier release wrote can hold two warnings": a start or `/reload` leaves it, also after an implementation switch (GEN-02); reset writes it again; added the GEN-02 agent-grants scenario to the evidence.
3. "An earlier release kept the quote marks of a quoted name": cites APL-D1, GEN-02; reset removes the old file and rebuild writes the new one (RST-02, RST-03); three cases reworded for reset (AG-5 marker rule, `agentOverrides`, PI-6 failure); evidence now reset-removal.feature and the frontmatter quoted-values scenario.
4. "An agent file that an earlier release wrote holds `async: false`": reset removes and reinstalls without the key; RST-07 recovery; evidence from reset-removal.feature, reset-recovery.feature, frontmatter.feature; dropped the update-swap and reinstall-flow unit-test links.
5. "An earlier release stored a warning that said Claude Code runs the agent in the foreground": row exists only in an earlier-release scope; GEN-02; reset writes the current wording.

Kept as they are: the `CLAUDE_PROJECT_DIR` sentence ending with reset removing the old entries (CR-02), and the residual note on this extension's own defaults.

## Gate results (start -> end)

Start values are the plan's `@489ba827` baselines; this tree (HEAD 3f8fb2dc) matched them where measured (`/claude:plugin reset` count was 2).

| Gate | Start | End |
| ---- | ----- | --- |
| `grep -c '/claude:plugin reset'` (>=4) | 2 | 12 |
| Legacy section mentions reset (>=1) | 0 | 1 |
| `^### Legacy mcp.json entries$` (>=1) | 1 | 1 |
| `D-MB-21` (>=1) | 2 | 2 |
| `README.md#upgrading` (>=1) | 0 | 1 |
| `^### Entries that` (==0) | 2 | 0 |
| `amig-0` (==0) | 4 | 0 |
| `old-mcp-server-settings` (==0) | 1 | 0 |
| `^## Upgrading$` (>=1) | 1 | 1 |
| Upgrading section names `mcp-adapter.json` (>=1) | 2 | 2 |
| Timeout earlier-release line names reset (>=1) | 0 | 1 |
| Removed-name / ID pattern (==0) | 7 | 0 |
| `the move` (==0) | 14 | 0 |
| `moves (them...)` -w (==0) | 4 | 0 |
| `canary` (==0) | 2 | 0 |
| `^### Migration$` (==0) | 1 | 0 |
| Earlier-release lines naming update/reinstall (==0) | 4 | 0 |
| Earlier-release lines naming reset (>=8) | 2 | 9 |
| Each of the five agent-note openings shares a line with reset | 0 each | 1 each |
| `still rewrites such a file` / `A reinstall that fails puts...` / unit-test links (==0) | 1 / 1 / 1 | 0 / 0 / 0 |
| `reset-removal.feature` / `reset-recovery.feature` / GEN-02 scenario (>=1) | 0 / 0 / 0 | 2 / 1 / 1 |
| `AG-5` line names marker (>=1) | 0 | 1 |
| `agentOverrides` (>=1) | 2 | 2 |
| `SKIP=npm-check pre-commit run --files docs/mcp-compatibility.md` | -- | exit 0 (mdformat reformatted the info table once) |
| `git status --porcelain -- docs/mcp-compatibility.md` | -- | empty |

## Deviations from Plan

None - plan executed exactly as written. Judgement calls are listed under `decisions` in the frontmatter. The paragraph "Under Pi's built-in MCP, the first session after the upgrade also runs the old entries once" in the old Upgrading body was not named by the plan; it was false after RMV-03, so the sweep folded it into the new "Until reset removes the old entries" paragraph.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: docs/mcp-compatibility.md
- FOUND: 007e03cc (ancestor of HEAD)
