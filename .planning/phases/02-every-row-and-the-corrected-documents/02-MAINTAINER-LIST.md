# Phase 2: Rows that wait for the maintainer

These rows rest on a decision that the parity gate refuses today, because the row of the decision does not say that the maintainer made or confirmed it (D-CPL1-03). Until then they are `open` with PLDG-09 (D-CPL2-12). The states come from a run of the gate's own check over every decision ID.

## Declines that need a yes or a no

| Row | Ledger id | Decision | Why the gate refuses it | What it says |
| --- | --- | --- | --- | --- |
| X-10 | `cli.behavior.local-scope` | SC-1 | names nobody | We have two scopes and not the third one of Claude Code. |
| HF-44 | `hook.behavior.mcp-tool-second-try` | D-RG14-05 | waits for your review | A hook does not call an MCP tool a second time, because the first call may have run. |
| EN-10 | `hook.env.CLAUDE_CODE_SESSION_ATTENDED` | D-RG1-01 | waits for your review | A hook does not get this variable. |
| IN-16 | `skill.behavior.line-from-another-extension` | D-CF2-05 | made by an agent | A line that another extension sends does not start a skill as a typed line does. |
| P-32 | `mcp.behavior.project-server-starts-without-a-question` | D-CF6-03 | made by an agent | pi-mcp-adapter asks before a project starts a server, and we do not answer for the user. |
| W-06 | `workflow.behavior.meta-that-breaks-a-rule` | D-CF7-04 | made by an agent | A script with a wrong `meta` installs with a note. Claude Code does not load it. |
| W-07 | `workflow.behavior.clock-and-random-numbers` | D-CF7-03 | made by an agent | A script that reads the clock is refused at install. In Claude Code it fails when it runs. |
| W-53 | `workflow.behavior.linked-script` | D-14 | no such row in PROJECT.md | A workflow script that is a symbolic link is not installed. |
| G-32 | `plugin.behavior.plugin-in-a-skills-folder` | none | stands under Out of Scope with no ID | A plugin that lies in a skills folder of Claude Code is not loaded. |

Eight of these are question Q7 of `tmp/parity-ledger-questionable-decisions.md`. X-10 is new in the list.

## Limits that need a yes or a no

These rows work. A decision explains their limit, and the gate refuses that decision. Until your answer, the limit names a requirement.

| Row | Ledger id | Decision | Requirement now | The limit |
| --- | --- | --- | --- | --- |
| Y-07 | `plugin.behavior.missing-dependencies-are-installed` | APL-D1 | PLDG-09 | A plain load installs no missing dependency, because a load changes nothing. |
| HF-05 | `hook.handler.*.once` (five ids) | D-RG17-07 | PLDG-07 | A success removes the hook, whatever its matcher is. |
| AS-02 | `hook.behavior.async-goes-on-over-a-reload` | D-62-05 | PLDG-07 | On Linux, a reload stops an async hook. PROJECT.md has no row for this ID. |

`transcript_path` (CI-02) cites the refused D-CF5-07 too, but PHIO-11 will close it, so it needs no answer.

## Two larger groups

- **Not applicable:** 86 rows wait for one general yes to that state (question Q1). `02-ROWS.json` marks 85 of them, with the note "Proposed: not applicable" and a reason, and F-25.
- **Advice against building:** 33 rows (question Q9). `02-ROWS.json` holds the advice in the note.

`02-DOC-CLAIMS.md` lists the decisions whose stated reason is wrong. They need no answer before the ledger can close, except where you want to change the decision (question Q10).
