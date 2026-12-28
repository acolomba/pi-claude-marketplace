No external API integration: the phase changes documents and records. It adds no code, and it calls no outside service.

The detector does not fire on the two plans and the roadmap entry. If it fires after a later change, it fires on words such as "mcp", "configure", and "connects". In the plans these words name pi-mcp-adapter and Pi's built-in MCP, which this extension already works with, and the documents about them.

## Edge coverage (spec-less probe fallback)

Source: the deterministic edge probe over OPTDOC-01. The phase has no SPEC, so `EDGE_ABSENT=1` and `PROHIB_ABSENT=1`. The probe reported 3 applicable items, 0 resolved, 3 unresolved. Each item has a truth in a plan's `must_haves.truths`. None is dropped.

| requirement | probe category | resolution | where |
| --- | --- | --- | --- |
| OPTDOC-01 | adjacency | truth: the README names the two files of the user scope, says that the plugin's own mark decides which of the two gets a value, and says that option values in a project config or in a local config have no effect (D-PO-01, D-PO4-01, D-PO-07) | 06-01 |
| OPTDOC-01 | empty | truth: the documents say that `configure` with only the plugin lists the options, and that a plugin installs without `--partial` while its options are not set (D-PO3-01, D-PO3-05) | 06-01 |
| OPTDOC-01 | ordering | truth: in each document, `/reload` stands after the save that needs it, and README.es.md has the headings, code blocks, and links of README.md in the same order, changed in the same commit (D-PO1-06) | 06-01 |

**Tally:** 3 applicable = 3 with truths. 3 surfaced, 3 authored.

## Prohibitions (spec-less recall)

The kept prohibitions stand in each plan's `must_haves.prohibitions`, with no `check_*` field, so each is flagged as unverified until a person or the verifier judges it.

| requirement | prohibition | plan |
| --- | --- | --- |
| OPTDOC-01 | No document may lead a user to commit, share, or sync `claude-plugins.secrets.json`, or to write a secret into `claude-plugins.json`, an entry of `mcp-adapter.json`, or a file of a project | 06-01 |
| OPTDOC-01 | No document may tell a user to type a secret on a command line without a link to the places where the line can stay | 06-01 |
| OPTDOC-01 | No example may hold a text that looks like a real token | 06-01 |
| OPTDOC-01 | No document may promise a form, or name a later release as a way to save a value | 06-01 |
| OPTDOC-01 | No document may say that a hook sees every call of a tool of a server without an entry | 06-01 |
| OPTDOC-01 | No document may present as Claude Code's behavior what nobody measured, unless the sentence says so | 06-01 |
| OPTDOC-01 | The closed entry may not lose open work: what is left stands in an entry of the backlog or in a row of a comparison page | 06-02 |
| OPTDOC-01 | No changed record may name `state.json`, a keychain, or a file of a project as the place where this extension keeps a secret | 06-02 |
| OPTDOC-01 | No changed record may say when a form comes | 06-02 |

## Multi-source coverage audit

| SOURCE | ID | Feature/Requirement | Plan | Status | Notes |
| --- | --- | --- | --- | --- | --- |
| GOAL | 1 | A user can read how to set a plugin's options | 06-01 | COVERED | README section; `docs/env-vars.md` already holds the reference |
| GOAL | 2 | A user can read where the values are stored | 06-01 | COVERED | README section with the table of the two files |
| GOAL | 3 | A user can read where this extension differs from Claude Code | 06-01 | COVERED | one list in `docs/env-vars.md` |
| ROADMAP | criterion 1 | The README, the environment variable, hooks, MCP, and skills documents, and the output catalog say it | 06-01 | COVERED | Tasks 1 to 3 |
| ROADMAP | criterion 2 | No document, message, or help text promises a form | 06-01, 06-02 | COVERED | a check over both READMEs and `docs/*.md`; B24 for the skill reference. The help texts and messages were read, and none promises one |
| ROADMAP | criterion 3 | BACKLOG USRCFG-01 is closed, and OPTFORM-01 holds what is left of the form | 06-02 | COVERED | Task 1 |
| ROADMAP | note | The documents say that Claude Code opens a form and that this extension does not | 06-01 | COVERED | README section, and the first item of the list |
| ROADMAP | note | `README.es.md` changes in the commit of `README.md` | 06-01 | COVERED | Task 1 and the last check of the plan |
| ROADMAP | note | Check `docs/agents-compatibility.md` | 06-01 | COVERED | A32 |
| REQ | OPTDOC-01 | How to set options, where values are stored, and each difference from Claude Code | 06-01, 06-02 | COVERED | the only requirement of the phase |
| RESEARCH | none | The phase has no research step | -- | N/A | `docs/research/claude-plugin-options.md` and `claude-plugin-options-form.md` are the evidence, and both plans leave them unchanged |
| CONTEXT | D-PO6-07 | README.md and README.es.md in one commit | 06-01 | COVERED | A1 to A13 |
| CONTEXT | D-PO6-07 | `docs/env-vars.md` | 06-01 | COVERED | A14 to A20 |
| CONTEXT | D-PO6-07 | `docs/hooks-compatibility.md` | 06-01 | COVERED | A24 to A27, A34 |
| CONTEXT | D-PO6-07 | `docs/mcp-compatibility.md` | 06-01 | COVERED | A28 to A31 |
| CONTEXT | D-PO6-07 | `docs/skills-commands-compatibility.md` | 06-01 | COVERED | A33 |
| CONTEXT | D-PO6-07 | `docs/agents-compatibility.md` | 06-01 | COVERED | A32 |
| CONTEXT | D-PO6-07 | `docs/output-catalog.md` | 06-01 | COVERED | A21 to A23 |
| CONTEXT | D-PO6-07 | `docs/json-output.md` | 06-01 | COVERED | A21 |
| CONTEXT | D-PO6-07 | The architecture maps | 06-02 | COVERED | B25 to B30 |
| CONTEXT | D-PO6-07 | How to set an option by command and at the install | 06-01 | COVERED | A6, A9, A10 |
| CONTEXT | D-PO6-07 | The two files and which one not to sync | 06-01 | COVERED | A5, A6 |
| CONTEXT | D-PO6-07 | Which scope counts | 06-01 | COVERED | A3, A4, A6 |
| CONTEXT | D-PO6-07 | The values belong to the source of the marketplace (D-PO-06) | 06-01 | COVERED | A6 |
| CONTEXT | D-PO6-07 | No uninstall deletes them (D-PO-05) | 06-01 | COVERED | A6, A11 |
| CONTEXT | D-PO6-07 | Each difference from Claude Code with its reason, the form among them | 06-01 | COVERED | A14 to A20, A29 |
| CONTEXT | D-PO6-07 | No text promises a form for a later release | 06-01, 06-02 | COVERED | a check in each of the two parts |
| CONTEXT | D-PO6-07 | USRCFG-01 closed and corrected; OPTFORM-01 and SECRETSCMD-01 open | 06-02 | COVERED | B1 |
| REQUEST | 1 | "Plugin configuration files" says that a shared config can hold option values | 06-01 | COVERED | A1, A3, A5 |
| REQUEST | 1 | What is different for an MCP server with a secret | 06-01 | COVERED | A2, A6 |
| REQUEST | 3 | The other documents, the help texts, and the maps fit the code and each other | 06-01, 06-02 | COVERED | the tables A1 to A34 and B1 to B30. The help texts need no change |
| REQUEST | 4 | HOOKDASHKEY-01 stays open | 06-02 | COVERED | the check of Task 1 counts its heading |
| REQUEST | 5 | `docs/hooks-compatibility.md` names all cases of AR-05-13, and no sentence says that a guard cannot miss a call | 06-01 | COVERED | A24, A25, A34 |
| REQUEST | 6 | An agent can need a second `/reload` after a change by hand | 06-01 | COVERED | A30, A32. `docs/mcp-compatibility.md` said it for one of three causes, and `docs/agents-compatibility.md` did not say it |

Deferred and in no plan: the form in the terminal (BACKLOG OPTFORM-01).

## Left to the orchestrator

These sentences are outdated or do not fit each other. They stand in files that no plan of this phase changes:

- `.planning/ROADMAP.md`: the overview and the goal of Phase 4 say that the values go away with the last installation, and Phase 4 names the form of Phase 6. D-PO-05 and D-PO-08 changed both.
- `.planning/PROJECT.md`: PC-16 "waits for USRCFG-01", which this phase closes. D-PO6-07 has no row there.
- `.planning/REQUIREMENTS.md`: the reason for the options of an `.mcpb` server is "No MCP implementation runs a bundle today". `docs/mcp-compatibility.md` says that not a missing runner but missing work of this project is the reason (D-CF6-01).
- `.planning/phases/05-secrets-in-mcp-servers/05-SECURITY.md`: the last column of AR-05-13 says that three cases are not documented. After plan 06-01, all six stand in `docs/hooks-compatibility.md`. The third case does not say that a `.` counts for a direct call and not for a call through a proxy tool.
