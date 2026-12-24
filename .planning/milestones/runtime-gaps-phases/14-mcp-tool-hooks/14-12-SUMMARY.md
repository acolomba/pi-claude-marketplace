---
phase: 14-mcp-tool-hooks
plan: "12"
subsystem: hooks
tags: [mcp_tool, pi-mcp-adapter, SessionStart, SessionEnd, offline]
requires:
  - phase: 14-mcp-tool-hooks
    provides: usesNetwork (14-04), dispatchMcpToolHook (14-07), the stub server steps and the failure notices (14-09)
provides:
  - ClaudeSessionStartEvent.mcpToolHooks, which selects or leaves out the MCP tool hooks of one dispatch
  - oweMcpToolRun and takeMcpToolRun of the late SessionStart ledger
  - The debug line of a launch that leaves out MCP tool hooks
  - Ten scenarios about the session starts, session ends and children that call a server
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [A session start owes a run, and the load that follows takes it once]
key-files:
  created:
    - features/hook/mcp-tool-sessions.feature
    - features/step_definitions/hook/mcp-tool-sessions.steps.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/late-session-start.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/session-start.ts
    - extensions/pi-claude-marketplace/index.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/late-session-start.test.ts
    - test/bridges/hooks/payloads/session-start.test.ts
key-decisions:
  - "Pi's own reason decides what is a launch, never the SessionStart source."
  - "The run for late plugins and the run of the MCP tool hooks start together and share one limit of 10 seconds."
  - "The scenario of the restored model loads pi-mcp-adapter before this extension, because behind it a wrong call never reaches the server."
requirements-completed: []
actuals:
  tokens: 15849
  tasks: 3
  commits: 3
plan_head_before: b876e0b2e99f6943d7bd45d1e59d63caec4469b7
plan_head_after: 8ba10f5d071bc0474a740805ba13c740be3a7522
duration: 54min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 12: Which session starts and ends call an MCP tool Summary

A `SessionStart` hook of the type `mcp_tool` now runs after `/new`, a resume in the session and a fork, from the load that follows. Starting Pi and `/reload` call nothing.

## What was built

| Session event | Call | Proof |
| --- | --- | --- |
| Pi starts, also with `--continue` | none, one debug line | scenarios, unit cases in four modes |
| `/new`, a resume in the session, a fork | one, with `clear`, `resume` or `fork` | scenarios, unit cases in four modes |
| `/reload` | none | scenario, unit case |
| The end of a session with a turn | one | scenario |
| The end of a session with no turn | none | scenario |
| A model that a resume restores | none | scenario |
| A tool call in a background child | the child's own hook, whose deny holds | scenario |
| The start and the end of a foreground child | one each, from the main session | scenario |

- The `session_start` handler always dispatches with `mcpToolHooks: "left-out"`. For every reason but `startup` it records an owed run in the ledger of the bridge. `runLateSessionStart` takes that run once and dispatches with `mcpToolHooks: "only"`, in every mode.
- The member selects hooks in `sessionStartRunsPlugin`. It never reaches the stdin of a hook.
- The run for plugins that a load installed keeps its own conditions and leaves the type out. When both runs are owed, they start together, and the load waits at most 10 seconds for both. A context that comes later waits for the next prompt.
- A load whose bridge generation was replaced runs nothing.
- At a launch, the debug log has one line for any number of these hooks: `mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)`. No notice shows it.

D-RG14-01 and D-RG14-05 were settled autonomously and wait for the maintainer's review.

## Task commits

1. `40423374` feat(hooks): run SessionStart MCP tool hooks after a new session
2. `67c5e64b` feat(hooks): log the MCP tool hooks that a launch leaves out
3. `8ba10f5d` test(hooks): prove which session ends and children call an MCP tool

## First failures

Task 1, on the unchanged code, "Only a new session runs a SessionStart MCP tool hook, and starting pi does not":

```text
Then the model receives these calls:
  -     'SessionStart hook additional context: echo:clear'
```

The other failures come from edits of the working tree that were undone. No commit holds one.

Task 2, with the recording of the owed run switched off:

| Scenario | Failure |
| --- | --- |
| Resuming a session in pi runs its SessionStart MCP tool hook | `- 'SessionStart hook additional context: echo:resume'` |
| Forking a session runs its SessionStart MCP tool hook | `- 'SessionStart hook additional context: echo:fork'` |

Task 2, with an owed run for every reason, and with a reload that goes on to the dispatch:

| Scenario | Failure |
| --- | --- |
| Continuing the last session as pi starts runs no SessionStart MCP tool hook | `+ 'SessionStart hook additional context: echo:startup'` and `+ 'SessionStart hook additional context: echo:resume'` |
| Reloading pi runs no SessionStart MCP tool hook | `+ '{"text":"startup"}'` and `+ '{"text":"resume"}'` at the server |

The unit case of the debug line, with the line switched off, had `debugged: []` where one line was expected.

Task 3, with `mcp_tool` taken out of `usesNetwork`:

| Scenario | Failure |
| --- | --- |
| The end of a session with no turn calls no MCP tool | `+ '{"text":"clear"}'` at the server |
| Restoring the saved model calls no MCP tool | `+ 'PostModelSwitch hook additional context: echo:resume'` |

Task 3, with the `mcp_tool` row of `HANDLER_SPECS` pointed at an executor that returns a `noop`:

| Scenario | Failure |
| --- | --- |
| The end of a session with a turn calls its MCP tool | the server's two calls are missing |
| A background child's MCP tool hook refuses the child's own call | `+ 'bash returned: (no output)'`, not the refusal |
| The start and the end of a foreground child call the MCP tool from the main session | the server's two calls are missing |

`handler-types.ts` and `handler-router.ts` were restored. `git status --short` showed no change of either.

## Verification

Node v26.15.1. Each verify command of the plan ran as one chain and exited with 0 on the tree that was committed:

- Task 1: unit cases of five modules, direct coverage of three pairs, `typecheck`, `fallow`, `check:features`, and 31 scenarios of `mcp-tool-sessions.feature` and `session.feature`.
- Task 2: unit cases and direct coverage of two pairs, `typecheck`, `fallow`, `check:features`, 5 scenarios.
- Task 3: `typecheck`, `lint`, `check:features`, 26 scenarios of `mcp-tool-sessions.feature` and `http-sessions.feature`.

The commit hook passed for the three commits. The full `npm run check`, the other features and the `builtin` profile were not run here.

## Deviations from Plan

**1. The scenario of the restored model needs another load order**

- **Found during:** Task 3
- **Issue:** The plan asks for a `Given` with the MCP implementation of the profile. That scenario passed with `mcp_tool` taken out of `usesNetwork`, so it proved nothing. Pi restores the model while its `session_start` handlers run, and in the harness pi-mcp-adapter opens its session after ours. A wrong call found no open session and never reached the server.
- **Fix:** The `Given` loads pi-mcp-adapter first. It names the adapter's path in `leadingExtensions` too, and Pi loads a path that is named twice once, at its first place. With this order the control fails as the plan asks.
- **Files modified:** `mcp-tool-sessions.steps.ts`, `mcp-tool-sessions.feature`
- **Commit:** `8ba10f5d`

**2. The restored-model scenario states a second prompt**

The next prompt waits for the hooks of the model switch, so the scenario needs no sleep before it reads the server's calls.

**3. The choice between the debug line and the owed run is a function of its own**

`fallow` counted a cognitive complexity of 16 for the `session_start` handler. `leaveOutMcpToolHooks` in `event-router.ts` holds the two branches. The controls of Task 2 ran before this step, and the unit cases and the scenarios passed after it.

**4. The order of the unit cases**

The first scenario came first and failed first. The unit cases were written after the code. With the two production files of the base in the working tree, 20 of the new router cases failed. The last case hung there, and I stopped my own processes.

**5. The optional peers were copied, not installed**

The worktree had no `node_modules/.cache/optional-peers`. It was copied from the coordinator's checkout, as in 14-07. Git ignores the folder.

No file outside the plan's list changed.

## Limits of the proof

- In the harness order, a call that starts inside `session_start` never reaches the server. So the launch scenarios catch a wrong run from the load, and only unit cases catch a wrong dispatch in `session_start` itself.
- No scenario runs `/new`, a resume or a fork with pi-mcp-adapter loaded first.
- When pi-mcp-adapter loads last, a `SessionEnd` call also runs as Pi exits. D-RG14-05 records that difference, and no scenario covers it.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-14-21: a scenario states the server's calls for a launch, a continued launch, a reload, an end without a turn and a restored model.
- T-14-22: a unit case has a hook that takes longer than 10 seconds. The load ends, and the context waits for the next prompt.
- T-14-23: the ledger gives an owed run out once, and a replaced generation runs nothing. The executor's own check comes from 14-07.
- T-14-24: a scenario shows the refusal in a background child.
- T-14-25: the routing table and the executor's trust checks did not change.
- T-14-SC: no dependency changed.

## Self-Check: PASSED

The files of `key-files` exist, and the three commits are ancestors of `HEAD`.
