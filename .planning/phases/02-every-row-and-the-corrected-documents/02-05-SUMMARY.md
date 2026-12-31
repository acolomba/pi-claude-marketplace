---
phase: 02-every-row-and-the-corrected-documents
plan: "05"
subsystem: docs
tags: [parity-ledger, hooks, hook-handlers, hook-environment, cucumber]

requires:
  - phase: 01-the-ledger-and-its-gate
    provides: "The ledger, its pages, the gate, and the renderer"
provides:
  - "The 97 rows of the types of hooks, their fields, and the variables that a hook gets, with their page and their map"
  - "Four new scenarios about the hooks list of a group, `args`, `shell`, and the `if` of an MCP tool hook"
affects: [the other areas of the ledger, the correction of the documents, the milestone audit]

actuals:
  tokens: 30144
  tasks: 3
  commits: 4
  plan_head_before: 3f8ce4f73715845cfdb6f03c11d28602db445d67
  plan_head_after: 7d37890f0abd913c7fb0568b7336a3863083cd29

tech-stack:
  added: []
  patterns: []

key-files:
  created:
    - parity/hook-handlers.json
    - docs/parity/hook-handlers.md
    - .planning/phases/02-every-row-and-the-corrected-documents/02-map/hook-handlers.json
  modified:
    - docs/parity/README.md
    - features/hook/configuration.feature
    - features/hook/mcp-tool-hooks.feature
    - features/hook/process.feature

key-decisions:
  - "The word `powershell` for `shell` is open and not shipped with a limit, because nothing shows that it works on any system"
  - "A shell path has no row of its own, because Claude Code takes only two words"
  - "Seven rows that the seed calls shipped have a limit"

patterns-established: []

requirements-completed: []

coverage:
  - id: D1
    description: "The types, fields, and variables of a hook stand on their page, each with one state, its evidence, and its source"
    requirement: PLDG-03
    verification:
      - kind: other
        ref: "node 02-area.mjs check hook-handlers, and CI=1 npm run check:parity"
        status: pass
    human_judgment: true
    rationale: "A script checks the form, the citations, and the states. A reader must judge if a scenario proves its sentence. Start with the rows of thin evidence."
  - id: D2
    description: "The new scenarios pass, and each was seen failing"
    verification:
      - kind: e2e
        ref: "node 02-area.mjs run hook-handlers: 4 new scenarios, 6 runs passed"
        status: pass
    human_judgment: false

duration: 30min
completed: 2026-12-26
status: complete
---

# Phase 2 Plan 05: Hook Handlers Summary

**97 ledger rows for the five types of hooks, each of their fields, and every variable that a hook gets, with seven limits that the seed had not counted, and four new scenarios that run six cases**

## Commits

| Commit | Content |
| --- | --- |
| `14772fc` | Task 1: 32 rows of command and HTTP hooks, and three scenarios |
| `4bd11d1` | Task 2: 24 rows of prompt, agent, and MCP tool hooks, and one scenario |
| `555a425` | Task 3: 41 rows of the variables and the rules |
| `7d37890` | A correction of Task 3: the limit of `CLAUDE_EFFORT` |

## The rows

Output of `node 02-area.mjs check hook-handlers`, without the reasons and the thin rows, which stand below:

```text
hook-handlers: 97 rows: open 30, shipped 50, shipped-with-limit 17
the seed: 98 rows: open 29, shipped 58, shipped-with-limit 11
Departures from the seed: 8
Ids of the seed with no row of their own: 1
Rows that work and that no scenario proves: 0
Thin evidence: 17
```

Departures:

- `hook.behavior.agent-hook-turn-limit`: shipped -> shipped-with-limit D-RG13-02. Claude Code counts turns, and the extension counts tool calls: the scenario ends the check at call 51. D-RG13-02 chose it, and the maintainer confirmed the limits.
- `hook.env.CLAUDE_EFFORT`: shipped -> shipped-with-limit PHIO-11. The same difference as for the input field `effort.level`: at `minimal` Pi asks the model for `low`, and at `off` the default of the model counts.
- `hook.handler.agent.prompt`: shipped -> shipped-with-limit PLDG-07. The same reader as for a prompt hook: a backslash before another `$` than that of `$ARGUMENTS` stays.
- `hook.handler.command.shell.powershell`: shipped-with-limit PLDG-07 -> open PLDG-09. It does not start on macOS and Linux, and no scenario runs on Windows, so nothing shows that it works anywhere.
- `hook.handler.prompt.continueOnBlock`: shipped -> shipped-with-limit PLDG-07. On `PostToolUse` Claude Code ends the turn unless the field is set. `docs/hooks-compatibility.md` says that the turn goes on here in both cases. PHIO-05 names only `continue: false`, so it does not cover this field.
- `hook.handler.prompt.prompt`: shipped -> shipped-with-limit PLDG-07. The documentation says that `\$1.00` reads as `$1.00`. `promptInput` in `bridges/hooks/prompt-request.ts` removes the backslash only before `$ARGUMENTS`.
- `hook.type.agent`: shipped -> shipped-with-limit PHRN-12. A pi-subagents child skips each agent hook, in the background and in Pi's own process (D-RG13-04, D-FCH-05), and PHRN-12 names the tool calls of a subagent.
- `hook.type.mcp_tool`: shipped -> shipped-with-limit PLDG-09. Three differences that come from pi-mcp-adapter and from the load order. The decision behind them, D-RG14-05, waits for a review, so it cannot be the reason.

The id with no row of its own is `hook.handler.command.shell.path`. It stands in `hook.handler.command.shell`. Claude Code takes only the words `bash` and `powershell`, so a path is no capability of Claude Code. The note of `shell` says that a path works here.

No row stands under PLDG-10.

Thin evidence, for the reviewer to open first:

- `hook.behavior.agent-hook-turn-limit`: The cited scenarios have one call in each turn, so they do not show the case of the limit.
- `hook.behavior.types-for-each-event`: Shown for prompt hooks on `SessionStart` and `SubagentStart`, and for an agent hook on `SessionStart`. The other pairs stand in a table of the code only.
- `hook.env.CLAUDE_EFFORT`: The scenarios show one level that is set, and `minimal`. `off` is not shown.
- `hook.env.CLAUDE_ENV_FILE`: The scenario compares the path. That a hook can write to it is not shown.
- `hook.handler.agent.prompt`: The scenario has one `$ARGUMENTS`. A task with none, and an escape, are shown for prompt hooks or in unit tests only.
- `hook.handler.command.once`: Shown for PreToolUse. That a new start of the skill arms the hook again stands in another scenario of the same file.
- `hook.handler.command.shell`: The scenario ran on Linux. Nothing shows Windows.
- `hook.handler.http.once`: The rule for a success was measured in Claude Code for command, prompt, and agent hooks, not for HTTP hooks.
- `hook.handler.http.timeout`: The late reply itself is not shown, only that the request is closed and the tool runs.
- `hook.handler.mcp_tool.once`: The matcher of the scenario is the exact name of the tool. The rule for a success was measured in Claude Code for command, prompt, and agent hooks, not for MCP tool hooks.
- `hook.handler.prompt.continueOnBlock`: Shown for PreToolUse only. The scenarios cited show both values there. The limit rests on the documentation of the extension.
- `hook.handler.prompt.prompt`: The escape `\$ARGUMENTS` is shown by a unit test only, and the limit is read in the code.
- `hook.type.agent`: The limit is shown for a background child by another scenario, `features/hook/agent-isolation.feature`: A background child skips an installed agent check.
- `hook.type.mcp_tool`: The three limits rest on the reading of `docs/hooks-compatibility.md` and `docs/research/claude-mcp-tool-hooks.md`. No cited scenario shows them.
- `hook.variable.CLAUDE_PLUGIN_DATA`: Shown in `args`. `command` is shown for the folder of the plugin only.
- `hook.variable.CLAUDE_PROJECT_DIR`: Shown in `args`. `command` is shown for the folder of the plugin only.
- `hook.variable.user_config`: Shown in `args` only.

## New scenarios

| Scenario | Proves | Seen failing |
| --- | --- | --- |
| `configuration.feature :: Every hook in the hooks list of a matcher group runs` | `hook.group.hooks` | Yes. The first form expected two messages and got one that holds both answers. I then corrected the expected value. |
| `process.feature :: A command hook with args starts its program with no shell` | `hook.handler.command.args` | Yes, with `planSpawn` changed for one run to start a shell |
| `process.feature :: A command hook runs its command in the shell <shell> that its shell field names` | `hook.handler.command.shell`, with `bash`, `sh`, and `/bin/bash` | Yes, all three, with `planSpawn` changed for one run to ignore the field |
| `mcp-tool-hooks.feature :: An MCP tool hook with an if condition calls its server only for the calls that the rule selects` | `hook.handler.mcp_tool.if` | Yes, with the rule `Bash(*)` for one run |

`run` reports 4 new scenarios and 6 passed runs. The plan allowed five. The changes to `planSpawn` were undone before any commit.

`hook.handler.agent.once` needed no new scenario. `agent-install.feature :: A skill's check runs once on success` proves it.

## Acceptance criteria

| Task | Criterion | Result |
| --- | --- | --- |
| 1 | `check` prints the count of the 33 rows, or the map explains the difference | 32 rows. The map explains `shell.path` |
| 1 | `CI=1 npm run --silent check:parity` prints `Parity gate passed.` | Yes |
| 1 | The map has a `settled` text for both rows of `shell` | Yes |
| 1 | The commit holds the ledger file, both pages, the map, and the changed feature files | Yes, six files |
| 2 | `check` prints the count of the 24 rows | Yes: 56 rows with those of Task 1 |
| 2 | `check:parity` passes | Yes |
| 2 | Each shipped field row cites a scenario whose hook has that type | Yes |
| 3 | `check hook-handlers` prints 98 rows, or the map explains the difference | 97 rows. The map explains `shell.path` |
| 3 | No `gap` and no `not-applicable` | Yes |
| 3 | This file has the output of `check`, the rows of PLDG-10, and the thin rows | Yes. No row has PLDG-10 |
| 3 | `git status --porcelain -- parity docs/parity features` is empty after the last commit | Yes |
| All | `CI=1 npm run --silent check:static` exits 0 | Yes, at `555a425`. For `7d37890` the commit hook ran the same checks |
| All | A second render changes nothing | Yes |

I did not run the whole behavioral suite, as `02-METHOD.md` asks. I started neither Claude Code nor Pi by hand.

## Decisions Made

- `hook.handler.command.shell.powershell` is open. The extension starts a program named `powershell`. On macOS and Linux the program is named `pwsh`, and no scenario runs on Windows. PHRN-08 covers only a hook with no `shell`, so the row stands under PLDG-09 with "No requirement names this yet."
- The differences of `hook.type.mcp_tool` stand under PLDG-09, because D-RG14-05 waits for a review.
- The rows of MCP tool hooks say in their note that the scenarios run with pi-mcp-adapter only, as the plan asks. `hook.type.mcp_tool.builtin-mcp` holds the other implementation, so it is not a limit of each field.
- `hook.env.CLAUDE_ENV_FILE` is shipped with a narrow sentence: the hook gets the path of a file. Its note says that no later command reads the file. A maintainer can want a limit under PENF-01 there.
- The limit of `once` stands on all five types. The rule of Claude Code was measured for command, prompt, and agent hooks. The rows of HTTP and MCP tool hooks say that it was seen with other types.
- The limits of `hook.behavior.agent-hook-tools` and `agent-hook-turn-limit` cite D-RG13-01 and D-RG13-02. The gate accepts both. The note of the confirmation of D-RG13-01 names only "reads outside the project", and not the short list of tools.

## Deviations from Plan

**1. [Rule 3 - Blocking] The optional peers were missing in this worktree**

- **Found during:** Task 1, before the first run of a scenario.
- **Fix:** I copied `node_modules/.cache/optional-peers` from the main checkout. Git ignores the folder.
- **Commit:** none

**2. [Rule 1 - Bug] A row said more than is true**

- **Found during:** the last reading, against `02-DOC-CLAIMS.md`.
- **Issue:** `hook.env.CLAUDE_EFFORT` was shipped with no limit, while the row of the input field `effort` has one for the same reason.
- **Fix:** The row has the limit of PHIO-11 now.
- **Commit:** `7d37890`

`package-lock.json` was changed in the worktree before I started. I restored it, and no commit holds it.

## For the maintainer

- `hook.handler.command.shell.powershell` has no requirement. It can be built: the code for `!` commands already finds PowerShell. PHRN-08 could name it too.
- Limits under PLDG-07 with no requirement of their own: `bash` starts `bash` and not `sh` on macOS and Linux, and the first `bash` on the `PATH` on Windows; `once` ignores the matcher; the escape `\$1.00` in the text of a prompt or agent hook; and `continueOnBlock` on `PostToolUse`. PHIO-05 will try to end a turn after a tool, so it could take the last one.
- Limits under PLDG-09 for `hook.type.mcp_tool`: the size of an answer, `SessionEnd` when Pi loads the adapter first, and `approveTools`.
- Six open rows propose an answer under PLDG-09. `mcp-tool-second-try` and `CLAUDE_CODE_SESSION_ATTENDED` propose declined. `CLAUDE_CODE_REMOTE`, `CLAUDE_CODE_BRIDGE_SESSION_ID`, `CLAUDE_CODE_MESSAGING_SOCKET`, and `CLAUDE_CODE_MESSAGING_TOKEN` propose not applicable.
- PHEV-14 names the error text and the cancel of an MCP tool hook only in its list of rows. Its words speak about elicitation.
- Claude Code 2.1.357 removed a skill's prompt hook on `Stop` that has no `once` after a success. Here it stays. No row of its own holds this. It stands in the note of `hook.handler.prompt.once`.
- No row fails to work although the seed says that it works, apart from `shell.powershell`. Seven work less than the seed says.

## Wrong sentences

I found no sentence that `02-DOC-CLAIMS.md` does not list already. The claims 18, 32, 33, 35, 36, 38, 40, and 41 of that file are about rows of this area, and the rows agree with them.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three files that this plan created exist, and the four commits are on the branch.
