---
phase: 05-secrets-in-mcp-servers
plan: 07
subsystem: plugin-options
tags: [secrets, MCP, pi-mcp-adapter, registration in memory]
requires:
  - "The set memoryServers and the names of the tools of a server in memory from plan 05-06"
  - "The text form of an option in the field encoders from plan 05-04"
provides:
  - "createRuntimeServers: the holder of the servers in pi-mcp-adapter's memory, with a pass at session_start and one after each load"
  - "The wake call that brings the tools of these servers before the first turn"
  - "walkEnabledRecords: the one walk over the records whose servers a session runs, for both MCP implementations"
  - "A conformance test with a real Pi and the installed pi-mcp-adapter for all of this"
affects: [the judge of the options, notices, documentation, grants of agents]
actuals:
  tokens: 48896
  tasks: 3
  commits: 4
plan_head_before: 713af43489a41fc4f2cae6aa780e662da7a69ce6
plan_head_after: ec697dd9bb3da8057d1ceb8dd5bb048469ee5a5b
tech-stack:
  added: []
  patterns:
    - "A definition with a secret exists only in the memory of the process; a debug line gets its key and a code"
    - "A pass that a newer one overtakes changes nothing more"
    - "A conformance test runs a probe extension in a real Pi in place of the real one (test/integration/probe-pi.ts)"
key-files:
  created:
    - extensions/pi-claude-marketplace/platform/mcp-runtime-register.ts
    - extensions/pi-claude-marketplace/bridges/mcp/runtime-definition.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/enabled-records.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/runtime-servers.ts
    - extensions/pi-claude-marketplace/shared/settles-within.ts
    - test/integration/probe-pi.ts
    - test/integration/mcp-runtime-register-probe.ts
    - test/integration/mcp-runtime-register-conformance.test.ts
    - test/orchestrators/mcp/session-records.ts
  modified:
    - extensions/pi-claude-marketplace/index.ts
    - extensions/pi-claude-marketplace/bridges/mcp/substitute.ts
    - extensions/pi-claude-marketplace/bridges/mcp/builtin-description.ts
    - extensions/pi-claude-marketplace/domain/claude-mcp-variables.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/builtin-registration-step.ts
    - extensions/pi-claude-marketplace/orchestrators/mcp/session-materialize.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/child-lane.ts
key-decisions:
  - "No new decision row. The code carries out D-PO5-03 and D-PO5-04"
requirements-completed: []
duration: 67min
completed: 2026-12-27
status: complete
---

# Phase 5 Plan 07: Servers in the Memory of pi-mcp-adapter Summary

**A server with a secret in `command`, `args`, or `url` can now run from pi-mcp-adapter's memory, and each load registers and wakes it before the first turn. No server of a user takes this way yet, because the judge of the options still blocks each one.**

## What was built

| Task | Commit | What changed |
| --- | --- | --- |
| 1. One walk | `b19139ff` | The walk over the enabled records moved out of the built-in registration step, so both MCP implementations take the same records |
| 1. Registration | `1fd35c55` | The definition of such a server is built in memory and registered at `session_start`, and its key goes into `memoryServers` |
| 2. After the load | `73ff32e4` | The registrations follow the records, a taken name is asked for again, and each server gets one wake call. The load waits 10 seconds at most |
| 3. Names and guards | `ec697dd9` | Rows in a real Pi for names, limits, project trust, a failing remote server, and a background child |

## Checks

- New rows were seen to fail without the change. The production code was broken on purpose and then restored for: the second try after a taken name, the wake call, the random name, the wait for `dispose`, the guard against an older pass, the failures of the walk, the trust of the project, and the set of keys. The case that expects no server under a disabled choice and the rows of `settlesWithin` were not broken on purpose.
- `mcp-runtime-register-conformance.test.ts`: 9 pass. `mcp-tool-call-conformance.test.ts`: 1 pass. `adapter-tool-name-conformance.test.ts`: 50 pass.
- Direct coverage of each changed source: complete.
- `npm run check:commit` in the hook: green for all four commits.
- `npx tsc --noEmit`, `npm run fallow`, `npm run check:features`: pass. `test/architecture`: 1135 pass.
- Cucumber, adapter profile (`saved-options`, `secrets`, `lifecycle`): 97 scenarios pass. Built-in profile (`builtin-options`, `secrets`): 16 pass. No scenario was edited.
- Not run, as told: `npm run check`, `npm run check:merge`, and a whole cucumber profile.

## Deviations from Plan

**1. [Rule 3 - Blocking] Two test files outside `files_modified`**

- `test/bridges/mcp/index.test.ts` and `test/architecture/manifest-read-agreement.test.ts` name `readBuiltinServerDescription`, which the plan renames. Only the name changed there. Commit `b19139ff`.

**2. The first start with pi-mcp-adapter first registers at `session_start`**

- The plan expects an empty set after `session_start` in the first start and in the second one. Without its cache, the adapter reads its files again at `session_start`, so the name is free by then. Only the second start, with a cache, has the empty set. The row asserts the empty set for the second start, and the state after the load for both.

**3. A pass that a newer one overtakes stops**

- The work of `afterLoad` goes on after the limit, so a later session could meet it. The holder counts its passes, and an older one changes nothing more. The plan does not name this. It is part of T-05-25.

**4. The second try after `taken` does not read the records again**

- It asks for the same definitions a moment later. The result is the one that the plan wants, with less work.

**5. The two tools of one server come from a small script in the test**

- The stub in `features/lib` lists one tool, and its remote server has no option for a status. The test writes a stdio server with `get-it` and `echo` into its sandbox and starts a small server that answers 500.

**6. The probe changes two files inside Pi's start**

- Its factory removes the old entry, as the plan says. It also puts the changed secret in place after `session_start`, because no other point lies between the two passes.

**7. `isInFailure` moved into `enabled-records.ts`**

- Both users of the walk ask it, so it is an export there.

No file was deleted.

## Questionable decisions

**1. A name that stays taken shows only in the debug log.**
What the user sees: nothing, and the server is missing. Why: the plan leaves the report to a later change. Alternative: a warning now. Cost: one notice.

**2. A failed wake call shows only in the debug log.**
What the user sees: `/mcp` of the adapter shows the server as failed, and this extension says nothing. Why: a server from a file behaves in the same way. Alternative: a warning at the load. Cost: one notice, and a repeat at each load while the server is down.

**3. A load can take up to 10 seconds longer.**
What the user sees: with a server that hangs, Pi's start waits. Why: without the wait, the first turn has no tools of the server. Alternative: a shorter limit. Cost: one constant, `WAKE_WAIT_MS`.

**4. A server that cannot be read again blocks its namespace.**
What the user sees: when the user scope's records cannot be read during a load, its live server stays, and a project's server with the same key does not take its place until the next load. Why: a change on half the facts could end a server that is still wanted. Alternative: let the project's server win. Cost: small, in `register`.

**5. Of two keys with one namespace, the first in record order wins.**
What the user sees: with the servers `my-api` and `my_api` in one plugin, only the first one runs, and one debug line names both. Why: Pi cannot tell their tools apart. Alternative: none with this adapter.

**6. The judge writes one debug line for each server that it blocks, in both passes.**
What the user sees: with the debug log on, the line `MCP server <key> does not run from memory: <reason> (<options>)` twice for each start, also for a server that waits for a value in `env`. It names keys and never a value. Alternative: only for a server that would run from memory. Cost: one condition.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Known Stubs

None. The holder registers nothing for a user until plan 05-09 changes the judge.

## Notes for later plans

- **For plan 05-09:** `createRuntimeServers` has the parameter `blockOf`, `mcpOptionBlock` unless a caller passes another judge. When the judge lets these servers run, take the parameter out, and take `blockOf: () => undefined` out of `mcp-runtime-register-probe.ts` and of `NOTHING_BLOCKED` in `runtime-servers.test.ts`. Two rows of `test/index.test.ts` expect the line of today's judge (`MEMORY_SERVER_LINE`).
- `runsFromMemory(server, options)` in `domain/claude-mcp-variables.ts` says which servers take this way: a secret with a value in `command`, `args`, or `url`. The stage and the option sync must leave out the entry of exactly these servers, because a key with an entry in `mcp-adapter.json` is not registered.
- Outcomes that a pass writes only to the debug log, on the channel `mcp`:
  - a server that the judge blocks, with the reason and the option keys;
  - a server whose namespace another key holds;
  - the answers `refused` and `unanswered` of a registration;
  - a name that stays taken after the second try;
  - a scope whose `mcp-adapter.json`, or whose records, cannot be read, and a record that cannot be read;
  - a wake call with an answer other than `tool_not_found`, with the code (`server_backoff` for a remote server that answers 500).
- Time of the pass after the load in the conformance test, on this machine: 230 to 490 ms with one to three stub servers, and 19 ms with none.
- A disabled server is registered and is in the set. It gets no wake call, and the adapter shows it as `disabled`.
- Pi lists one tool of the adapter for each server beside the server's own tools (`mcp__plugin_my_demo_srv_`). A limit on one tool refuses the call of that tool through it.
- `test/integration/probe-pi.ts` starts a Pi with a probe and the adapter in either order, with the debug log on or as a background child.
- Documentation that is true today and must change with the judge: `docs/mcp-compatibility.md` (three places on a server that names a secret in `command`, `args`, or `url`) and `docs/env-vars.md` (five places: the list under "Secrets", the list of the parts that get a value, the text on the first `configure`, and the list of differences to Claude Code). The row in `docs/output-catalog.md` on `notifyMcpConfigNotices` belongs to plan 05-08. No text in `docs/` or `features/` states the opposite of the behavior of today.
- `.planning/codebase/ARCHITECTURE.md` does not name the new modules, the third MCP session step, or the stage after the load.
- Plan 05-13 documents the points that the plan flags: `autoAuth` and the wake call, a server slower than 10 seconds, and an entry that a project's file loses at the start of a session.

## Self-Check: PASSED

The four commits are ancestors of HEAD, and each created file exists. They change the files of the plan and the two test files of deviation 1 only.
