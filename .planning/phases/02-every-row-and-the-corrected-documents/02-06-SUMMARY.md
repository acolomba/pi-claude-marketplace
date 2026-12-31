---
phase: 02-every-row-and-the-corrected-documents
plan: "06"
subsystem: docs
tags: [parity-ledger, mcp, pi-mcp-adapter, builtin-mcp, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
  - phase: 02-every-row-and-the-corrected-documents
    provides: "Rows about behavior with no name, and the section Open"
provides:
  - "The 59 rows of the fields, tool marks, and behaviors of a plugin's MCP server, with their page and their map"
  - "Eight scenarios about time limits, OAuth fields, alwaysLoad, pictures, long tool names, failed servers, and servers that ended"
affects: [the correction of the documents, the MCP phases, the milestone audit]

actuals:
  tokens: 27571
  tasks: 2
  commits: 3
  plan_head_before: 3f8ce4f73715845cfdb6f03c11d28602db445d67
  plan_head_after: 42b82c5e0f153aeb4ded5a60bd661cdad0ecfe9d

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/mcp-servers.json
    - docs/parity/mcp-servers.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/mcp-servers.json
  modified:
    - docs/parity/README.md
    - features/mcp-server/builtin-values.feature
    - features/mcp-server/configuration.feature
    - features/mcp-server/invocation.feature
    - features/mcp-server/listing.feature

key-decisions:
  - "Tasks and prompts of a server are open under PMCP-12, because neither works as it is installed"
  - "Six behaviors that work wait under PLDG-10, because the stub servers cannot show them"
  - "The names of tools, the variables in fields, and the type sse have a limit that the seed did not name"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The 59 capabilities of an MCP server stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check mcp-servers, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run mcp-servers: 8 new scenarios, 13 runs passed"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 06: MCP servers Summary

**59 ledger rows for the fields, tool marks, and behaviors of a plugin's MCP server, each with the MCP program that its evidence covers, and eight new scenarios that run 13 times over the two profiles**

## Commits

| Commit | Task | What |
| --- | --- | --- |
| `54b934b` | 1 | The 34 rows that work or work with no proof, and the eight scenarios |
| `11fb125` | 2 | The 25 rows that wait |
| `42b82c5` | 2 | A correction of five notes of my own |

PLDG-03 is shared with the other areas, so it is not marked complete.

## The rows

Output of `node 02-area.mjs check mcp-servers`, shortened:

```text
mcp-servers: 59 rows: declined 1, deferred 1, open 31, shipped 17, shipped-with-limit 9
the seed: 59 rows: declined 1, deferred 1, open 23, shipped 22, shipped-with-limit 12
Departures from the seed: 11
Ids of the seed with no row of their own: 0
Rows that work and that no scenario proves: 6
Thin evidence: 14
```

Departures:

| Row | Seed | Now | Why |
| --- | --- | --- | --- |
| `mcp.behavior.changed-tool-list` | shipped | open, PLDG-10 | No stub server says that its tools changed |
| `mcp.behavior.elicitation` | limit, PLDG-07 | open, PLDG-10 | No stub server asks for input |
| `mcp.behavior.instructions` | shipped | open, PLDG-10 | No stub server sends instructions |
| `mcp.behavior.long-result-goes-to-a-file` | limit, PMCP-09 | open, PLDG-10 | The file has a random name, and the steps have no token for it |
| `mcp.behavior.roots` | limit, PLDG-09 | open, PLDG-10 | No stub server asks for the folders |
| `mcp.behavior.sign-in-with-oauth` | limit, PLDG-07 | open, PLDG-10 | The stand-in for a remote server never refuses a call |
| `mcp.behavior.prompts-as-commands` | limit, PMCP-12 | open, PMCP-12 | The documented command does not work here |
| `mcp.behavior.tasks` | limit, PMCP-12 | open, PMCP-12 | We write no `protocolVersion`, so no plugin server runs a task as it is installed |
| `mcp.behavior.tool-names` | shipped | limit, D-PG1-07 and D-MB-13 | Two pairs of scenarios show names that differ |
| `mcp.behavior.variables-in-fields` | shipped | limit, PLDG-07 | pi-mcp-adapter makes an unset variable empty |
| `mcp.field.type.sse` | shipped | limit, PLDG-07 | Pi's built-in MCP refuses the type |

Rows that work and wait for proof under PLDG-10: the first six rows of the table.

Thin evidence, for the reviewer to open first:

- `mcp.behavior.apps`: only the first message of each program, which announces no screens.
- `mcp.behavior.both-mcp-implementations`: the scenario has both turned on, and one serves. The case of the limit, with both running, is in no scenario.
- `mcp.behavior.failed-server-is-named`: a local server that cannot start, when the model connects it. The part about Pi's built-in MCP was read in its source.
- `mcp.behavior.lost-connection-is-made-again`: a local server whose process is killed. The capability is about remote servers too, and no scenario drops a remote connection.
- `mcp.behavior.picture-in-a-result`: that the picture arrives, not its bytes.
- `mcp.behavior.unknown-fields-are-ignored`: not `discoveryCache`.
- `mcp.behavior.variables-in-fields`: `env` and `headers` only.
- The four `mcp.field.oauth.*` rows: the value that each program gets. No scenario signs in.
- `mcp.field.timeout` and `mcp.field.request_timeout_ms`: the value that each program gets. No scenario waits until a call ends.
- `mcp.field.type.sse`: the entry of the adapter. No scenario connects to such a server.

## New scenarios

All eight that the plan allows. Each was seen failing with a wrong expected value, under each profile that runs it.

| Scenario | Row | Profiles |
| --- | --- | --- |
| `configuration.feature`: A remote server's request_timeout_ms is written to mcp-adapter.json as its time limit, and a timeout beside it wins (ANAME-07) | `mcp.field.request_timeout_ms`, `mcp.field.timeout` | both |
| `configuration.feature`: A remote server's OAuth fields are written to mcp-adapter.json, and a field that Claude Code does not read is left out (D-MB-11) | the four `mcp.field.oauth.*` rows, `mcp.behavior.unknown-fields-are-ignored` | both |
| `builtin-values.feature`: A remote server's request_timeout_ms reaches Pi in seconds as its time limit, and a timeout beside it wins (BLT-02) | `mcp.field.request_timeout_ms`, `mcp.field.timeout` | built-in |
| `invocation.feature`: A server with alwaysLoad offers its tool to the model from the first call, with no search, under pi-mcp-adapter (PG-MCP-02) | `mcp.field.alwaysLoad` | adapter |
| `invocation.feature`: A stdio server that ended during the session is started again by the next call of its tool | `mcp.behavior.lost-connection-is-made-again` | both |
| `invocation.feature`: A model that connects a server that cannot start reads which server failed and why (D-CF6-05) | `mcp.behavior.failed-server-is-named` | adapter |
| `invocation.feature`: A picture in a tool's result reaches the model beside the text | `mcp.behavior.picture-in-a-result` | both |
| `listing.feature`: A tool whose full name passes 128 characters stays callable, under a name that Pi can send (PG-MCP-02, D-MB-13) | `mcp.behavior.long-tool-name` | both |

A wrong expected value shows that a scenario compares. I did not break the code to see it fail, because most of this behavior is in Pi and in pi-mcp-adapter. The scenarios use the stub servers and made-up values only.

## Acceptance criteria

| Task | Criterion | Result |
| --- | --- | --- |
| 1 | `check mcp-servers --only works` counts 34 rows | Yes |
| 1 | `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Yes |
| 1 | A row whose scenarios all run with one MCP program names it | Yes: `failed-server-is-named` |
| 1 | The map has `settled` for the three guessed limits | Yes |
| 1 | The commit holds the ledger file, both pages, the map, and the feature files only | Yes |
| 2 | `check mcp-servers` prints 59 rows | Yes |
| 2 | No `gap` and no `not-applicable` | Yes |
| 2 | This file has the output of `check` | Yes, shortened |
| 2 | `git status --porcelain -- parity docs/parity features` is empty | Yes |
| All | `CI=1 npm run --silent check:static` exits 0 | Yes, at `42b82c5` |
| All | A second render changes nothing | Yes |

I did not run the whole behavioral suite, as `02-METHOD.md` asks.

## Decisions Made

- `mcp.behavior.project-server-starts-without-a-question` is proposed as declined. The question of pi-mcp-adapter protects the user, and the extension never answers it.
- `mcp.behavior.server-types-of-anthropic-hosts` is proposed as not applicable. Both rows wait under PLDG-09.
- `mcp.behavior.lost-connection-is-made-again` stays a limit under PLDG-09, as in the seed. A stricter reader could call it open, because the scenario has a local server only.
- `mcp.behavior.long-tool-name` is shipped with a note. Claude Code leaves the tool out, and here it stays callable under a shorter name. The purpose, a session that does not break, is met.
- `mcp.behavior.both-mcp-implementations` has no counterpart in Claude Code. Its sentence says what Claude Code does instead: each server runs once.
- The rows about rules for one tool say that a tool that the author blocked can be called today. That is a fact about safety that a reader needs.
- The sources of Claude Code were its documentation, its changelog, its SDK types, and words in its binary. I did not start Claude Code.

## Deviations from Plan

**1. [Rule 1 - Bug] Five notes said more than the sources show**

- **Found during:** the reading for this file, after the commit of Task 2.
- **Issue:** My notes said that every lost call fails, that a new sign-in asks for the same scopes, and that a tool with a choice at the top of its schema loses all its parameters. The text about a failed server under Pi's built-in MCP and the one about bad schemas were too short to be right.
- **Fix:** Each note now says what the source of each program does, and that the part about scopes was read and not tried.
- **Commit:** `42b82c5`

**2. [Rule 3 - Blocking] The work tree at the start**

- `package-lock.json` was changed when I started, by an npm run and not by me. I restored it. The folder of the companion packages, which git ignores, was missing, so I copied it from the main checkout. I installed nothing.

## For the maintainer

- `mcp.behavior.prompts-as-commands` and `mcp.behavior.tasks` do not work as they are installed, although the seed says that they work with a limit.
- `mcp.behavior.missing-scope`: PMCP-11 wants the missing scope asked for at the next sign-in. The libraries under both MCP programs already hold code for that (`@modelcontextprotocol/client` for the adapter, `@earendil-works/pi-mcp/dist/oauth/flow.js` for Pi). Try it before anything is built. The part that seems to be missing is a text that names the scope.
- `mcp.behavior.variables-in-fields`: PMCP-11 covers an unset variable in a header only. The other fields have no requirement, so the limit names PLDG-07.
- `mcp.field.type.sse`: no requirement names a server of this type under Pi's built-in MCP.
- `mcp.behavior.both-mcp-implementations`: no requirement covers the case where another program starts pi-mcp-adapter with its own configuration.
- `mcp.field.toolPermissions` and `mcp.field.tools.permission_policy`: it is not settled whether Claude Code applies these rules to the server of a plugin. PMCP-06 needs that answer first.
- Six rows under PLDG-10 need a stub server that sends messages by itself, asks for input, asks for the folders, sends instructions, or refuses a call without a token.
- The gate refused no decision. It accepted D-PG1-07 and D-MB-13 as reasons of a limit.

## Wrong sentences

Claims 57 to 66 of `02-DOC-CLAIMS.md` are about this area, and I found nothing against them. One place is not in the list:

- `docs/mcp-compatibility.md` does not say that pi-mcp-adapter does not start a server that failed once again by itself in a later session. This is something missing and not a wrong sentence. PMCP-11 covers it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three files that this plan created exist, and the three commits are on the branch.
