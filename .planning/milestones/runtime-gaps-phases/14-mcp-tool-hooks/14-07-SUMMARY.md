---
phase: 14-mcp-tool-hooks
plan: "07"
subsystem: hooks
tags: [mcp_tool, pi-mcp-adapter, event-bus, PreToolUse, deduplication]
requires:
  - phase: 14-mcp-tool-hooks
    provides: The stub server's scripted answers, endedResult, mcpServerKeyFor, and the label of an MCP tool hook
provides:
  - callMcpTool, the one client of pi-mcp-adapter's tool call event
  - dispatchMcpToolHook, the executor of the type mcp_tool
  - fillMcpToolInput, isMcpInputTooDeep and mcpToolInputKey
  - The type mcp_tool as a runnable handler type, with its deduplication key
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [A client of another extension's event gives a closed code and never the peer's text]
key-files:
  created:
    - extensions/pi-claude-marketplace/platform/mcp-tool-call.ts
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-input.ts
    - test/platform/mcp-tool-call.test.ts
    - test/bridges/hooks/mcp-tool-exec.test.ts
    - test/domain/components/hooks/mcp-tool-input.test.ts
    - features/hook/mcp-tool-hooks.feature
    - features/step_definitions/hook/mcp-tool-hooks.steps.ts
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts
    - extensions/pi-claude-marketplace/bridges/hooks/handler-router.ts
    - test/domain/components/hooks/handler-types.test.ts
    - test/bridges/hooks/handler-router.test.ts
    - features/lib/hook-mcp-tool-server.ts
key-decisions:
  - "An event whose values have no JSON text makes no call and writes the code no_payload."
requirements-completed: []
actuals:
  tokens: 15396
  tasks: 2
  commits: 2
plan_head_before: c66ead6376b016ffd81d908e268e50c0bd9cc123
plan_head_after: 4654bd2ffcacc127014dc026640241f75c349165
duration: 90min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 07: The first call of an MCP tool hook Summary

A plugin's `mcp_tool` hook now asks an MCP server through pi-mcp-adapter, and the server's answer can stop a Bash call. The input of the hook can name values of the event, so the server sees the command it decides about.

## What was built

- `callMcpTool` emits the adapter's event with exactly `version`, `tool`, `args` and `server`. It gives `result`, `failed` with a cause and a code, or `unanswered`. It never rejects, and it never keeps or logs the text of the adapter's error. The event name occurs in this one file under `extensions/`.
- `dispatchMcpToolHook` checks the event, the project's trust, the server's name and the depth of the input before the call. It checks the session, the generation, the trust and the cancellation again after the wait and after it saved a large context. The server's name comes only from `HooksRuntime.mcpServerKeyFor`.
- `fillMcpToolInput` fills `${name.name}` in one pass from the hook's own payload, with own properties only. `isMcpInputTooDeep` walks without recursion and allows 256 levels.
- `mcp_tool` is a runnable type. Its executor and its deduplication key landed in the same commit.
- The key holds the plugin's root, the type, the server, the tool, the JSON text of the input, and `if`.

Limits that later plans of this phase remove:

- A failed call is silent apart from one debug line, `onFailure` has no effect, and an image in an answer adds no text (14-09, 14-13).
- A plugin with such a hook looks whole under Pi's built-in MCP, where the hook cannot run (14-10).
- `SessionStart` tries its call at launch (14-12).

## Task commits

1. `dbc773f6` feat(hooks): call an MCP server's tool from a hook
2. `4654bd2f` feat(hooks): fill an MCP tool hook's input from the event

## First failures

"A plugin's MCP server denies a Bash call before it runs" failed at the install before the first change:

```text
Given the user has run "/claude:plugin install demo@fixtures --scope user"
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  +             hint: 'partial-install',
  +             id: 'demo@fixtures',
  +             reasons: [
  +               'unsupported hooks'
  +             ],
  +             status: 'partially-available'
```

The same scenario with a reference in the input, and "A hook calls a server that the user configured", both failed before the second change with:

```text
Then the hooks' stub mcp server "guard" of the plugin "user" has received these tool calls:
  +     '{"text":"${tool_input.command}"}'
  -     '{"text":"touch blocked"}'
```

"Equal MCP tool hooks call the server once" passes with the key of the first commit. With the row's `dedupeKey` pointed at `commandDedupeKey` in the working tree, it failed, because the server got one call:

```text
      'echo',
  -     '{"text":"check","level":"1"}'
  -   ],
  -   [
  -     'echo',
        '{"level":"1","text":"check"}'
```

With `handler-types.ts` and `handler-router.ts` as they were at the base, 9 unit cases failed: the two cases of the runnable types, the six deduplication keys, and the default executor. With the executor of the first commit, three cases of the second failed: the filled request, the input of 257 levels, and the event without JSON text.

## Verification

Node v26.15.1. The two verify commands of the plan ran as one chain each, and each exited with 0:

- Task 1: before the commit and again on `dbc773f6`. 253 unit cases, direct coverage of four pairs, `typecheck`, `fallow`, `check:features`, one scenario.
- Task 2: on the tree that became `4654bd2f`. 137 unit cases, direct coverage of three pairs, `typecheck`, `lint`, `fallow`, `check:features`, three scenarios.

Also exit 0 on the tree of the first commit: all of `test/bridges/hooks` and `test/domain` (8967 cases), and the orchestrator and edge tests that name the type or unsupported hooks (1821 cases).

The commit hook ran `npm run check:commit` for both commits. The full `npm run check`, the other features and the `builtin` profile were not run here.

## Deviations from Plan

**1. [Rule 3 - Blocking] Two stale markers removed outside the plan's list**

- **Found during:** Task 1
- **Issue:** The new steps import `StubAnswer` and `writeStubAnswers`, so fallow reports their two `fallow-ignore-next-line` markers as stale.
- **Fix:** Removed both markers, as the coordinator's instruction allows.
- **Files modified:** `features/lib/hook-mcp-tool-server.ts`
- **Commit:** `dbc773f6`

**2. [Rule 2 - Missing critical] One more debug code, `no_payload`**

- **Found during:** Task 2
- **Issue:** Filling can throw, for example on a value with no JSON text. The plan names no end for that, and a throw must not reach Pi.
- **Fix:** The hook makes no call and writes `no_payload`.
- **Files modified:** `mcp-tool-exec.ts` and its test
- **Commit:** `4654bd2f`

**3. The unit cases were written after the code**

The scenarios came first and failed first. The unit cases came after the code of each task. The failures above come from the old production files put back in the working tree. The cases of the two new leaf modules were not seen to fail.

**4. The optional peers were copied, not installed**

The worktree had no `node_modules/.cache/optional-peers`. It was copied from the coordinator's checkout, and `scripts/install-test-peers.mjs` then installed nothing. The folder is ignored by git.

## Known Stubs

None. `McpToolAnswer` carries the adapter's `details`, which no code reads yet. Plan 14-09 reads it.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The call to an MCP server is the one that D-RG14-01 records. That decision was settled autonomously and waits for the maintainer's review.

- T-14-10: only the values that the input names leave, and every check stands before the call. `usesNetwork` already leaves the type out of a `SessionEnd` without a turn and of a restored model.
- T-14-13 and T-14-14: unit cases cover the prototype keys and the depth, for the key of the deduplication too.
- T-14-15: the hook's timeout ends the wait. The server can go on.
- T-14-SC: no dependency changed.

## Self-Check: PASSED

The thirteen files exist, and both commits are ancestors of `HEAD`.
