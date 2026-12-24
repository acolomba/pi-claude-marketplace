---
phase: 01-hooks-in-foreground-children
plan: "01"
subsystem: hooks
tags: [hooks, foreground-child, subagents, async-hooks, http-hooks, mcp-tool-hooks]
requires: []
provides:
  - The session kind "foreground child" of the hooks runtime, with its ports (ForegroundChild, HooksHost, ChildMarks, ChildReport, ChildReports)
  - A hooks bridge that serves such a child and leaves the main session's hook state, process tables and files alone
  - Command, HTTP and MCP tool hooks that use the main session's project, and its adapter, for such a child
affects: [01-02, 01-03, 01-04, 01-05, 01-06, 01-07]
tech-stack:
  added: []
  patterns:
    - "runtime.childSession() is the one test of whether a session is a child. Only runtime.ts still reads the companion's marker."
    - "runtime.projectFolder(cwd) gives the folder of every project-scope path. The hook process keeps the session's own cwd."
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/runtime.ts
    - extensions/pi-claude-marketplace/bridges/hooks/event-router.ts
    - extensions/pi-claude-marketplace/bridges/hooks/async-rewake/registry.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/http-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
    - test/bridges/hooks/runtime.test.ts
    - test/bridges/hooks/event-router.test.ts
    - test/bridges/hooks/async-rewake/registry.test.ts
    - test/bridges/hooks/dispatch-exec.test.ts
    - test/bridges/hooks/http-exec.test.ts
    - test/bridges/hooks/mcp-tool-exec.test.ts
key-decisions: []
requirements-completed: []
coverage:
  - id: D1
    description: "An installed PreToolUse hook blocks a foreground child's call, and its input names the child and the main session"
    requirement: FCH-01
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-FCH-02: an installed PreToolUse hook blocks a foreground child's call"
        status: pass
    human_judgment: false
  - id: D2
    description: "PostToolUse and PostToolUseFailure hooks run with the same identity, and their context goes to the child"
    requirement: FCH-02
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-FCH-02: PostToolUse hooks run for a foreground child's call"
        status: pass
    human_judgment: false
  - id: D3
    description: "SubagentStart runs once before the child's first run and returns its context"
    requirement: FCH-03
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-FCH-04: a foreground child's first run runs SubagentStart once"
        status: pass
    human_judgment: false
  - id: D4
    description: "A foreground child leaves the main session's hook state, environment, process tables and files as they were"
    requirement: FCH-08
    verification:
      - kind: unit
        ref: "test/bridges/hooks/event-router.test.ts#D-FCH-02: a foreground child's life leaves the main session's hooks and environment as they were"
        status: pass
      - kind: unit
        ref: "test/bridges/hooks/async-rewake/registry.test.ts#D-FCH-02: a foreground child's background hook is in the child's own journal"
        status: pass
    human_judgment: false
actuals:
  tokens: 22030
  tasks: 3
  commits: 3
plan_head_before: d631488e0cc54ca0bf2344ec590166a457109b6b
plan_head_after: dd6ebedf125da795b69db927078bf955fb2c6b53
duration: 24min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 01: The hooks bridge in a foreground child Summary

The hooks runtime now knows a third kind of session, the foreground child: a child that runs in Pi's own process, where no child marker is set. With such a runtime, the existing bridge runs the installed hooks for the child's calls, start and end, and changes nothing of the main session.

No production code creates such a runtime yet. A search for `foreground:` below `extensions/` finds nothing. The requirements FCH-01, FCH-02, FCH-03 and FCH-08 stay open, because later plans of this phase carry them too.

## What was built

- `runtime.ts`: the options `foreground` and `childReports`, and the members that later plans read: `foregroundChild`, `childReports`, `childSession()`, `isOpen()`, `projectFolder(cwd)`, `host(own)` and `recordSubagentEnd(ended)`.
- `event-router.ts`: the ten session checks use `runtime.childSession()`. Every handler but `session_start` does nothing while `isOpen()` is false. `session_start` reads the hooks of the main session's project folder. A foreground child reaps no process, sweeps no saved output and creates no folder.
- `async-rewake/registry.ts` and `dispatch-exec.ts`: a background hook of the child is in the child's own journal, owned by Pi's process id. Project data and saved output go below the main session's project. The hook process, its `cwd` input and `CLAUDE_PROJECT_DIR` keep the child's folder.
- `http-exec.ts`: the lists of allowed URLs and headers come from the user scope and from the main session's project while Pi trusts it.
- `mcp-tool-exec.ts`: the call and the check for the adapter go to the main session. The child's own session, signal, generation and trust decide whether the answer counts.

## Task commits

1. The hooks bridge serves a foreground child: `28270655`
2. The child's command hooks stay apart: `94bf5180`
3. The child's HTTP and MCP hooks use the main session: `dd6ebedf`

## Checks

Node v26.15.1, on the tree of each commit. All passed.

| Command | Scope | Result |
| --- | --- | --- |
| `npm run test:coverage:direct --` | the test files of each task, two at a time | exit 0, 100% for the six pairs |
| `npm run typecheck` | the repository, once for each task | exit 0 |
| `npm run fallow` | the repository, once for each task | exit 0 |
| `npx eslint --max-warnings 0` | the changed files | no finding |
| `npm run test:cucumber:profile -- --profile adapter --name "A real background child runs SubagentStart once" features/plugin/subagent-child.feature` | task 3 | 1 scenario, 10 steps passed |
| pre-commit hooks, `check:commit` included | each commit | exit 0 |

`npm run check`, all cucumber features and all coverage did not run here. The orchestrator runs them.

The new cases of tasks 2 and 3 failed before the code changed. Three of the ten cases of task 3 passed from the start: the untrusted project, and the two cases of a main session that closed. They guard behavior that the change must not break.

## Deviations from Plan

1. In task 1 the code came before the tests. To show that the cases detect the behavior, I took out one part of the code at a time and ran them: the session kind (25 cases fail), the closed state, the project folder, the skipped folder creation, the skipped cleanup, the end mark at `turn_start`, the shutdown path and the exception for `session_start`. At least one case failed each time. Two of these controls first passed, so I made the cases for the closed state and for the untouched files stricter.
2. The plan says that the context of a `PostToolUse` hook is in the result that the child's model reads. The bridge delivers it as a hidden message after the result, as in every other session. The test pins that message.
3. The MCP tool hook asks `runtime.host` a second time when a call got no answer, because the main session can close during the call. A case covers it.

4. `state.advance-plan` could not read the position in `STATE.md`, which still said that no phase had started. I wrote the current position and its frontmatter by hand.

No locked decision changed, and no package was installed.

## For the later plans

- `isOpen()` must stay true until the child's `session_shutdown` has run. A closed child's shutdown handler does nothing, so it would leave the child's background hooks running until the next load after Pi ends.
- Only `session_start` runs while the child is closed. The trust that Pi reports there is kept for the main session's project folder.
- `isOpen()` does not guard the four handlers of the idle notification. A foreground child must not get the option `idleNotification`.
- `recordSubagentEnd(false)` runs at `turn_start`. Nothing calls `recordSubagentEnd(true)` yet.
- The runtime only holds `childReports`. Nothing reads them yet.

## Pending decisions

None.

## Known Stubs

None. The unused members listed above belong to the interface that this plan fixes for the later plans.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The twelve files exist, and the three commits are ancestors of HEAD.
