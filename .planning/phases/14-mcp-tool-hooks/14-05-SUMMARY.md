---
phase: 14-mcp-tool-hooks
plan: "05"
subsystem: hooks
tags: [mcp_tool, notices, redaction, PreToolUse]
requires: []
provides:
  - The failure kind mcp of HookFailure
  - The label <server>/<tool> of an MCP tool hook
  - The line that a failed PreToolUse guard did not check the action
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [A notice line that must stay whole is a member of HookNotice, outside the cut failure text]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/exec-result.ts
    - extensions/pi-claude-marketplace/bridges/hooks/hook-labels.ts
    - extensions/pi-claude-marketplace/bridges/hooks/dispatch.ts
    - test/bridges/hooks/exec-result.test.ts
    - test/bridges/hooks/hook-labels.test.ts
    - test/bridges/hooks/dispatch.test.ts
key-decisions:
  - "The label, the failure cause and the plugin name in the extra line pass redactShownText, as the texts of an HTTP hook do."
requirements-completed: []
actuals:
  tokens: 4794
  tasks: 2
  commits: 2
plan_head_before: f13abee6a5e9145c1609e9c0c0ed19dd1b004bd8
plan_head_after: 4f3cf31269a1c3d69f2c578775e758b56d5b6506
duration: 45min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 05: Notices of a failed MCP tool hook Summary

A failed MCP tool hook now has its own failure kind and its own name, `<server>/<tool>`. A failed `PreToolUse` guard also tells the user that it did not check the action. No user can see this yet, because no executor returns the failure.

## What was built

- `HookFailure` has the arm `{ kind: "mcp", error }`. The error is a sentence of this extension. It can name the declared server and tool, and it never quotes the server's answer.
- `hookDisplayName` returns `<server>/<tool>` for the type `mcp_tool`.
- The failure cause passes the redaction, then the cut to its first line and 200 characters.
- `HookNotice` has the optional member `unchecked` with `text` and `key`. `failureNotice` sets it only for the kind `mcp` on `PreToolUse`. `showHookNotice` puts the text on its own line after the failure text, so the cut never reaches it.
- The line shows once in a bridge load for each owner and `<server>/<tool>`. It is recorded after `show` returns, in the runtime's existing store of start failures. For a skill's hook, the line names no plugin.

## Task commits

1. `05405678` feat(hooks): name a failed MCP tool hook in its notice
2. `4f3cf312` feat(hooks): say that a failed MCP tool guard checked nothing

## First failures

The label rows, the redaction case and the `PostToolUse` case failed before the first change:

```text
✖ shows the server and the tool of a user's MCP server
  '' !== 'guard/echo'
✖ shows the cause of a failed PostToolUse hook on each call
  TypeError [Error]: Cannot read properties of undefined (reading 'trim')
      at failureLine (.../bridges/hooks/hook-labels.ts:229:24)
```

Seven cases failed before the second change. The case with a cause of 250 characters:

```text
✖ keeps the line whole after a failure text that is cut
  +       text: 'PreToolUse:Bash hook error: xxx[200 in all]…'
  -       text: 'PreToolUse:Bash hook error: xxx[200 in all]…\n' +
  -         `A hook of the "demo" plugin gave no usable answer, so it didn't check this action.`
```

The other six: the first failure only, a skill's hook, each owner with its server and tool, a new bridge load, a credential in the plugin name, and a notice that failed to show.

The three cases that expect no line passed at once, so each was seen to fail with the condition removed:

| Condition left out | Cases that failed |
| --- | --- |
| Kind and event | The `PostToolUse`, command and HTTP cases |
| The check that the line was already shown | The first failure only, the skill's hook, each owner and tool, the failed notice |
| The label in the key | Each owner and tool |

## Verification

Node v26.15.1. Each command ran on `4f3cf312` and exited with 0:

- `node --test` over the tests of `exec-result`, `hook-labels`, `dispatch`, `settle`, `subagent-start` and `event-router`
- `npm run test:coverage:direct` for `hook-labels` and `dispatch`
- `npm run typecheck`, `npm run lint` and `npm run fallow`

The commit hook ran `npm run check:commit` for both commits. No expectation of an existing test changed. The only removed test line is an import that now names a second type.

## Deviations from Plan

**1. [Rule 2 - Security] The cause, the label and the plugin name are redacted**

- **Found during:** Tasks 1 and 2
- **Issue:** The plan returns `error` as it is and shows both names as declared. The error can hold the declared server name, and all three names are text from a plugin.
- **Fix:** Each passes `redactShownText`, as the coordinator's instruction asks. An ordinary name does not change. A name with a credential or an absolute path of two or more segments does.
- **Files modified:** `hook-labels.ts`, `dispatch.ts`, and their tests
- **Commits:** `05405678`, `4f3cf312`

**2. The case for each owner and tool runs its guards one after another**

- **Found during:** Task 2
- **Issue:** The router does not know the type yet, so `hookDedupeKey` gives an `mcp_tool` entry the key of a command hook. All MCP tool hooks of one plugin then count as one hook of an event.
- **Fix:** The case puts one guard at a time in the routing table of one runtime. The dedupe key of the type belongs to the plan that turns it on.
- **Commit:** `4f3cf312`

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The change only builds text for the existing notice channel. T-14-43 is covered by the cases for a long cause and for a notice that failed to show. No dependency changed (T-14-SC).

## Self-Check: PASSED

The six files exist, and both commits are ancestors of `HEAD`.
