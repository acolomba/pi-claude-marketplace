---
phase: 14-mcp-tool-hooks
plan: "09"
subsystem: hooks
tags: [mcp_tool, pi-mcp-adapter, onFailure, PreToolUse, notices]
requires:
  - phase: 14-mcp-tool-hooks
    provides: endedResult and requestFailure (14-03), the notice of a failed guard (14-05), dispatchMcpToolHook and callMcpTool (14-07)
provides:
  - mcpFailureText, McpFailureCause and MCP_INPUT_TOO_DEEP, the fixed sentences of a hook that gave no answer
  - mcpAnswerText, the server's own text of an answer
  - A visible end for every failed call, and a refusal for an input that is nested too deep
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [A failure of another process ends with a closed cause and a fixed sentence]
key-files:
  created:
    - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-failure.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts
    - test/domain/components/hooks/mcp-tool-failure.test.ts
    - test/domain/components/hooks/mcp-tool-answer.test.ts
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
    - features/hook/mcp-tool-hooks.feature
    - features/step_definitions/hook/mcp-tool-hooks.steps.ts
    - test/bridges/hooks/mcp-tool-exec.test.ts
    - test/bridges/hooks/dispatch.test.ts
key-decisions:
  - "An input that cannot be filled ends as a failed call, with the code no_payload, a notice, and the block of onFailure."
  - "A throw after the checks ends as a failed call with the code unexpected_error."
  - "The deep input is checked before the server's name, so such a guard refuses whatever server it names."
requirements-completed: []
actuals:
  tokens: 16908
  tasks: 3
  commits: 3
plan_head_before: 2fb450ab4e30ca3605dfe68188af2942155831b3
plan_head_after: 0341da249f97006e1e42f3a912936022b036ae1b
duration: 52min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 09: What a failed call and each answer do Summary

An `mcp_tool` hook that got no usable answer now says so with a fixed sentence, and a guard says that it did not check the action. The text that decides comes from the server's own result, and scenarios prove the answers on a prompt, the end of a turn, a Bash result and a compaction.

## What was built

How a hook ends when the call gave no answer:

| Case | Debug code | The user reads |
| --- | --- | --- |
| Error result | `tool_error` | `The MCP tool returned an error.` |
| Not connected, or a name of no server | the adapter's code, or `unknown_server` | `MCP server '<server>' not connected` |
| Another failed call | the adapter's code | `The call to the MCP server failed.` |
| Input that cannot be filled | `no_payload` | `The call to the MCP server failed.` |
| A throw after the checks | `unexpected_error` | `The call to the MCP server failed.` |
| Text in braces that is not JSON | `invalid_json` | `The MCP tool's answer looks like JSON, but is not a valid hook output.` |
| Answer that the adapter cut | `no_text` | `MCP tool "<tool>" on server "<server>" answered without its text, …` |
| The hook's timeout | `timeout` | `Hook cancelled` |
| Input over 256 levels | `too_deep` | a refusal on `PreToolUse` and the two prompt events, else nothing |
| Nobody answers | `unanswered` | nothing, also with `onFailure: "block"` |

- Every row but the last two goes through `requestFailure`. So `PreToolUse` adds the line of 14-05, `onFailure: "block"` blocks, and `/compact` lists the cause.
- `failed` in `mcp-tool-exec.ts` is the one place that ends a failure. 14-13 can add its strict texts there and in `onFailureBlock`.
- The sentences hold only the server and the tool that the hook declares, and `redactShownText` covers them. Broken JSON is found before the reader that would quote it in the debug log.
- An untrusted project, a cancelled event, and an answer after a session change, a new generation or a lost trust still have no effect and show nothing.
- `mcpAnswerText` reads `details.mcpResult.content` first, so `(empty result)` never reaches the model. An image reads `[image]`.

Limits that a later plan removes:

- An answer that the adapter cut lets a guarded call run, with the notice. D-RG14-05 wants a refusal on `PreToolUse`, which 14-13 builds.
- `onFailure` blocks only for the value `"block"`, and valid JSON that is no hook output stays silent (14-13).
- A failure notice shows 200 characters of its cause, so it ends inside the sentence about a cut answer. The line about the unchecked action stays whole.

## Task commits

1. `9d90d93d` feat(hooks): show why an MCP tool hook gave no answer
2. `a2d96094` feat(hooks): read an MCP tool's own answer text
3. `0341da24` test(hooks): cover a skill's MCP tool hook, async and order

## First failures

Task 1, on the unchanged code: 7 of 10 scenarios failed.

"A guard whose server reports an error lets the calls run and says once that it checked nothing", and each of the four rows of "A hook that names no connected server calls nothing and reports it", got no message:

```text
Then the hooks show the user these messages:
  + []
  -     text: "PostToolUse:Bash hook error: MCP server 'plugin:demo:ghost' not connected"
```

"A guard whose input is nested too deep refuses the call and asks no server":

```text
  +     'bash returned: (no output)'
  -     "bash failed: PreToolUse:Bash hook error: Blocked, and retrying will not help. An MCP tool hook can't run because …
```

"A prompt check whose input is nested too deep blocks the prompt":

```text
When the user prompts "hello"
  the model was called past the end of its script
  + [ 'call 1' ]
  - []
```

Tasks 2 and 3, with the `mcp_tool` row of `HANDLER_SPECS` pointed at an executor that returns a `noop`, in the working tree only. The row was restored, and no commit touches `handler-router.ts`.

| Scenario | Failure |
| --- | --- |
| An MCP tool's plain answer to a prompt hook reaches the model as context | `- 'UserPromptSubmit hook additional context: echo:hello'` missing from call 1 |
| An MCP tool's block at the end of a turn continues the run once | call 2 with `'Stop hook feedback:\nkeep going'` missing |
| An MCP tool's block after a Bash call reaches the model as feedback | `+ 'bash returned: ok\n'` without the hook's line |
| After a manual compaction the notice lists how each MCP tool hook ended | `+ []` for the notice |
| A skill's once hook stays until its MCP tool call succeeds | `+ []` for the notice |
| An MCP tool hook marked async still refuses the call | `+ 'bash returned: (no output)'`, not the refusal |

"An MCP tool hook's own call starts no hook" passes without a change, because the adapter's event passes no tool hooks. With `after Bash` replaced in its expected table, it failed:

```text
  +     '{"text":"after Bash"}'
  -     '{"text":"later Bash"}'
```

The two cases of `dispatch.test.ts` pass without a change too. With `runHooks` taking the outcomes in the order of their arrival, the order case failed with `SessionStart hook additional context: b\na`. With `mcp_tool` in the queue of the prompt checks, the start case failed with `the deferred hook executor did not start`. Both edits were undone.

## Verification

Node v26.15.1. Each verify command of the plan ran as one chain, and each exited with 0 on the tree that was committed:

- Task 1: the tracer command ran twice, the second time on the final tree. Unit cases, direct coverage of three pairs, `typecheck`, `fallow`, `check:features`, 10 scenarios.
- Task 2: unit cases, direct coverage of three pairs, `typecheck`, `fallow`, `check:features`, 14 scenarios.
- Task 3: unit cases, direct coverage of two pairs, `typecheck`, `lint`, `fallow`, `check:features`, 17 scenarios.

The commit hook ran `npm run check:commit` for the three commits. The full `npm run check`, the other features and the `builtin` profile were not run here.

## Deviations from Plan

**1. [Rule 2 - Missing critical] An input that cannot be filled is a failed call**

- **Found during:** Task 1
- **Issue:** 14-07 ended it silently, so a guard whose call was never made looked like an approval.
- **Fix:** It ends as `call-failed` with the code `no_payload`. Unit cases show the notice and the block of `onFailure: "block"`.
- **Files modified:** `mcp-tool-exec.ts` and its test
- **Commit:** `9d90d93d`

**2. [Rule 3 - Blocking] One more step, for the count of run starts**

- **Found during:** Task 2
- **Issue:** `the stop sequence has these counts:` reads a log that only the Pi of another step writes. The scenario read 0 run starts.
- **Fix:** A step in the plan's own step file starts Pi with the MCP implementation and that probe.
- **Files modified:** `features/step_definitions/hook/mcp-tool-hooks.steps.ts`
- **Commit:** `a2d96094`

**3. The deep input is checked before the server's name**

14-07 checked the name first. Then a deep guard with a wrong name would let the call run, although D-RG14-05 refuses it.

**4. An image counts in the adapter's own `content` too**

The plan names only text parts there. The same join serves both, so an image before a JSON denial reads the same for a small and a large answer.

**5. The order of the unit cases**

The scenarios came first and failed first. The unit cases of each task were written with its code and were not seen to fail, except the two of `dispatch.test.ts`.

**6. The optional peers were copied, not installed**

The worktree had no `node_modules/.cache/optional-peers`. It was copied from the coordinator's checkout, as in 14-07. The folder is ignored by git.

No file outside the plan's list changed.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-14-12: each failure has a notice and, on `PreToolUse`, the line about the unchecked action. The one silent end is a missing adapter, as D-RG14-04 says. That decision was settled autonomously and waits for the maintainer's review.
- T-14-16: unit cases answer with a secret in the adapter's error, in broken JSON and in a cut text, and compare the whole decision and the whole debug log.
- T-14-19: the executor returns only a block, so the shared limit of continuations holds.
- T-14-SC: no dependency changed.

## Self-Check: PASSED

The files of `key-files` exist, and the three commits are ancestors of `HEAD`.
