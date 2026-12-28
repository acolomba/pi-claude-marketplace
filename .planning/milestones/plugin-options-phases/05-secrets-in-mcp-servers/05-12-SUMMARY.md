---
phase: 05-secrets-in-mcp-servers
plan: 12
subsystem: plugin-options
tags: [secrets, MCP, hooks, tool limits, cucumber, registration in memory]
requires:
  - "The servers in memory of plans 05-07 to 05-10 and the live set that hooks and tool limits read"
provides:
  - "A listing wait of the cucumber harness that knows the tools of a server in pi-mcp-adapter's memory"
  - "Sixteen scenarios and Outlines (nineteen rows) on servers whose arguments name a secret: hooks, tool limits, info, list, every command that changes a plugin, and a changed MCP implementation"
  - "Steps for the server names in mcp-adapter.json and for Pi's own tool search"
affects: [documentation, closing checks of the phase]
actuals:
  tokens: 18490
  tasks: 3
  commits: 3
plan_head_before: c0deba70adc8024f763cdc0166b5537dbbb53609
plan_head_after: 31013a61a1b65e9de4f830be5ce5ffb15a858ead
tech-stack:
  added: []
  patterns:
    - "A new version whose stub server has another first argument proves that a command changed the server, without a count of starts"
key-files:
  created: []
  modified:
    - features/lib/mcp-implementation.ts
    - features/hook/mcp-tool-names.feature
    - features/hook/mcp-tool-hooks.feature
    - features/hook/mcp-tool-sessions.feature
    - features/skill/run-tool-limits.feature
    - features/mcp-server/secrets.feature
    - features/mcp-server/implementation-switch.feature
    - features/step_definitions/mcp-server/secrets.steps.ts
key-decisions: []
requirements-completed: []
duration: 55min
completed: 2026-12-28
status: complete
---

# Phase 5 Plan 12: Servers Without an Entry Behave as the Other Servers Summary

**Scenarios in a real Pi prove that a server whose arguments name a secret works as every other server of a plugin, for hooks, tool limits, `info`, `list`, each command that changes a plugin, and a change of the MCP implementation. No scenario found a defect in the production code.**

## What was built

- **The harness.** pi-mcp-adapter gives a tool of a server in memory another name in Pi than a tool of an entry. The step that waits for the listed tools now knows both names. Before this change, the first new scenario timed out at that step, as the plan expected.
- **Hooks and tool limits** (commits `f411de96`, `79424159`). Three scenarios cover hooks on the tools of such a server, an `mcp_tool` hook that calls one, and the `SessionStart` hook of a new session. One scenario covers a skill's limit for the three ways to call the tool.
- **Commands and implementations** (commit `31013a61`). Eleven scenarios and Outlines in `secrets.feature` and one in `implementation-switch.feature`.

## Checks

| Check | Result |
| --- | --- |
| Adapter profile, the three hook files and `listing.feature` | 49 scenarios passed |
| Builtin profile, `mcp-tool-names.feature` and `listing.feature` | 15 scenarios passed |
| Adapter profile, `run-tool-limits.feature` | 48 scenarios, 690 steps passed |
| Adapter profile, `secrets.feature` and `implementation-switch.feature` | 49 scenarios, 921 steps passed |
| Builtin profile, `secrets.feature` | 22 scenarios, 389 steps passed |
| Each new scenario at least three more times, under each profile it is tagged for | passed each time |
| The two `grep -c` checks of the plan for tasks 1 and 3, and the one for task 2 | 1 each |
| `npx tsc --noEmit`, `npm run fallow`, `npm run check:features` | passed |
| `test/architecture/**` | 1159 passed |
| Commit hook (`check:commit`) | passed for each commit |

`npm run check`, `npm run check:merge`, and whole cucumber profiles did not run, as the launch message asked.

## Deviations from Plan

**1. [Rule 3 - Blocking] The scenario on a plugin's only server writes the secret by hand**

- **Found during:** Task 3
- **Issue:** `install --config` stages the servers before it saves the values. The file `mcp-adapter.json` then exists with an empty list, which 05-09 recorded as its deviation 3 and covers with a scenario. So the plan's "no file" cannot hold after that install.
- **Fix:** The scenario writes the secrets file first and then runs a plain install. The `info` scenario does the same, so that the stage of its install already sees the secret.
- **Commit:** `31013a61`

**2. [Rule 1 - Bug in my first draft] The commands of one Outline run in the Pi of the scenario**

- **Found during:** Task 3
- **Issue:** Under Pi's built-in MCP, `reset` registers the servers again in the Pi that runs it (D-MB-10), and Pi starts them at once. A server without any option does the same, so this is no defect of the secrets. In the shared Pi of the harness, the started server outlived the scenario.
- **Fix:** Pi starts before the command. The new version's first argument is different, and the scenario waits for the tools of the server with that argument, so it does not count starts.
- **Commit:** `31013a61`

**3. [Rule 3 - Blocking] One step more than the plan names**

- **Found during:** Task 2
- **Issue:** The model reaches the tool under its name in Pi only through Pi's tool search, which is off by default.
- **Fix:** The step `the user has turned on pi's tool search` in `secrets.steps.ts`, a file of the plan.
- **Commit:** `79424159`

The commits change only files that the plan lists.

## Questionable decisions

1. **A trusted project's server without an entry starts with no approval.** The user sees no question from pi-mcp-adapter for this server, while the same project's server with an entry can need an approval. The scenario fixes this as the plan and D-PO5-03 say, because Claude Code asks for none either. The alternative is to hold such a server back until the user approves it, which needs production code and a new notice.
2. **The secret of two scenarios is written by hand.** The user sees nothing. The alternative is `install --config`, which cannot show the case "no file". To change it costs a few lines in each scenario.
3. **No scenario counts the starts after `reinstall`, `update`, and `reset`.** The number differs by command and MCP implementation. A server that starts once too often in these three cases would not fail them. Separate tables for each case would cost one Outline column and more fixtures.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None.

## Notes for later plans

Each mutation was made for a moment in the file named below `extensions/pi-claude-marketplace/`, seen to fail, and taken back.

| Scenario | Rule taken out | Step that failed |
| --- | --- | --- |
| Hooks on a tool of a server whose arguments name a secret | The hooks bridge gets no live set of servers in memory (`index.ts`) | The hooks record these runs |
| An MCP tool hook gets the answer | The server key for a declared server (`bridges/hooks/mcp-server-table.ts`) | The model receives these calls |
| The same | The registration in memory (`orchestrators/mcp/runtime-servers.ts`) | The listing of the tools |
| A new session runs its SessionStart hook | The registration after the first one | The model receives these calls |
| A limit holds for each way to call | The judge gets no live set of servers in memory (`index.ts`) | The messages of model call 6: the call under Pi's name ran |
| The same | The proxy tool counts as a proxy (`orchestrators/run-settings/mcp-limits.ts`) | The messages of model call 6: another name in the refusal |
| Info shows the state | The record names every declared server, also one without an entry (`bridges/mcp/stage.ts`) | The result has these fields: the server has no state |
| A plugin's only server has no `mcp-adapter.json` | The stage writes no file when no server needs an entry (`bridges/mcp/stage.ts`) | The file does not exist |
| The secret in a new session | The registration after the first one (`runtime-servers.ts`) | The last model call |
| The same, under the built-in MCP | The registration after the first one (`bridges/mcp/builtin-registration.ts`) | The last model call |
| Disable and enable; uninstall and install | The stage keeps the secrets file (`bridges/mcp/stage.ts`) | The listing of the tools |
| Reinstall, update, reset (three rows) | The stage keeps the secrets file, under both profiles; for adapter also the registration after the first one | The listing of the tools of the new version |
| Gone after disable, uninstall, marketplace remove (three rows) | The servers come from the enabled records, not from the last pass (`runtime-servers.ts`) | The last model call: Pi still has the server |
| Gone after disable | The walk leaves out disabled records (`orchestrators/mcp/enabled-records.ts`) | The last model call |
| An update marks an option as sensitive | The stage chooses the place from the value (`runsFromMemory` in `domain/claude-mcp-variables.ts`) | The file names no server |
| An update moves a secret from `env` to an argument | The same | The file names no server |
| An update moves a secret from an argument to `env` | A secret in `env` keeps the entry (`runsFromMemory`) | The file names these servers |
| A trusted project's server needs no approval | The same rule as the sensitive mark: the server gets an entry | The listing of the tools |
| From pi-mcp-adapter to the built-in MCP and back | The built-in MCP gets a server that names a secret (`bridges/mcp/builtin-entry.ts`) | The built-in listing |

- With `runsFromMemory` always false, all 16 new rows of task 3 fail.
- After a secret moves out of the arguments of a server, its tools have other names in Pi. The step `the mcp implementation has listed the tools of the stub mcp server ...` handles both.
- Under the built-in MCP, a command that rebuilds a scope starts its servers in the Pi that runs it. Run `reset` in the Pi of the scenario, not before Pi starts.
- No defect of the production code was found.

## Self-Check: PASSED

- The eight changed files exist, and the commits `f411de96`, `79424159`, and `31013a61` are in the branch.
- No mutation is left: `git diff c0deba70 HEAD -- extensions test` is empty.
