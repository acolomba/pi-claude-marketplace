---
phase: 14-mcp-tool-hooks
plan: "13"
subsystem: hooks
tags: [mcp_tool, onFailure, pi-mcp-adapter, PreToolUse]
requires:
  - phase: 14-mcp-tool-hooks
    provides: failed, requestFailure and the fixed sentences of a failed MCP tool hook (14-09), the notice of a failed guard (14-05)
provides:
  - blocksOnFailure, the one rule for onFailure on each hook type
  - mcpStrictText and mcpCutAnswerRefusal, the texts of a strict hook and of a cut answer
  - hookOutputForm, the rule that tells a hook's output from an answer that is none
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [A hook that is no process hands the texts of its block on in one optional member of HookExitFacts]
key-files:
  created:
    - features/hook/mcp-tool-failures.feature
  modified:
    - extensions/pi-claude-marketplace/bridges/hooks/mcp-tool-exec.ts
    - extensions/pi-claude-marketplace/bridges/hooks/on-failure.ts
    - extensions/pi-claude-marketplace/bridges/hooks/payloads/post-compact.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-answer.ts
    - extensions/pi-claude-marketplace/domain/components/hooks/mcp-tool-failure.ts
    - test/bridges/hooks/mcp-tool-exec.test.ts
    - test/bridges/hooks/on-failure.test.ts
    - test/bridges/hooks/payloads/post-compact.test.ts
    - test/domain/components/hooks/mcp-tool-answer.test.ts
    - test/domain/components/hooks/mcp-tool-failure.test.ts
key-decisions:
  - "A wrong value in reason, additionalContext, permissionDecisionReason or updatedInput also makes a strict hook's answer invalid, as runs of Claude Code 2.1.357 show."
requirements-completed: []
actuals:
  tokens: 20461
  tasks: 3
  commits: 3
plan_head_before: b876e0b2e99f6943d7bd45d1e59d63caec4469b7
plan_head_after: b1503e5618a9e564c7cf7a37ad031b9ed0f86f53
duration: 60min
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 13: What a strict MCP tool hook does when it gets no answer Summary

A strict `mcp_tool` hook now fails closed in Claude Code's words. An answer that pi-mcp-adapter cut refuses a tool call, strict or not.

## What was built

A hook is strict when its `onFailure` is set and is not `"continue"`. `blocksOnFailure` in `on-failure.ts` owns this rule, and `onFailureBlock` and the MCP tool executor ask it. On the other hook types only `"block"` blocks, as before.

What a strict hook does for each cause:

| Cause | First line says | Second line |
| --- | --- | --- |
| Error result | `failed` | `The MCP tool returned an error.` and the detail sentence |
| Not connected | `failed` | `MCP server '<server>' not connected` |
| Another failed call | `failed` | `The call to the MCP server failed.` and the detail sentence |
| Broken JSON, or a hook output field with a wrong value | `failed` | `The MCP tool's answer looks like JSON, but is not a valid hook output.` and the detail sentence |
| No hook output field, on `PreToolUse` and the two prompt events | `failed` | `The MCP tool's answer is not a hook's JSON output, {} or empty.` and the detail sentence |
| Cut answer, on an event other than `PreToolUse` | `failed` | `The call to the MCP server failed.` and the detail sentence |
| Timeout | `timed out` | none |
| Nobody answers | the hook is skipped | |

- The detail sentence names `PI_CLAUDE_MARKETPLACE_DEBUG=1`. The debug log then has the code: `invalid_output` and `no_output` are new.
- On `PreToolUse` a cut answer refuses with `a PreToolUse mcp_tool hook could not run (<cause>); refusing rather than skipping that gate`, whatever `onFailure` says. A skill's `once` hook stays.
- The texts travel as `HookExitFacts.strict`. `onFailureBlock` and the line after `/compact` read it. Only the MCP tool executor sets it, so the texts of command and HTTP hooks do not change.
- `Stop` and `SubagentStop` ignore the option, and a hook that is not strict reads its answer as before.
- No text of the server or the adapter reaches a block, a notice or the debug log.

## Task commits

1. `5e5b9fb3` feat(hooks): refuse in Claude Code's words when a strict MCP guard fails
2. `72ea5993` feat(hooks): block when a strict MCP hook's answer is no hook output
3. `b1503e56` feat(hooks): refuse a call whose MCP guard's answer came back cut

## First failures

"A strict guard refuses the Bash call when its own call fails": all four rows failed.

```text
  +     'bash failed: PreToolUse:Bash hook error: [plugin:demo:guard/echo]: failed; blocking because onFailure is "block"\n' +
  +       'The MCP tool returned an error.'
```

The row `bogus` let the call run: `+ 'bash returned: (no output)'`.

"A strict guard refuses the Bash call when its answer is no hook output": three of four rows failed with `+ 'bash returned: (no output)'`. The row `{broken}` passed, because 14-09 already finds broken JSON and the first task gave it the text.

"A strict prompt check with a plain answer blocks the prompt":

```text
  the model was called past the end of its script
  + [ 'call 1' ]
  - []
```

"The notice after a manual compaction words a strict hook's failure as Claude Code does":

```text
  +     text: 'PostCompact [plugin:demo:guard/echo] failed: failed; blocking because onFailure is "block"\n' +
  +       'The MCP tool returned an error.\n' +
```

"A guard whose answer is too large refuses the Bash call": `+ 'bash returned: (no output)'`.

These checks passed at once, so each was seen to fail with a change in the working tree that was then undone:

| Scenario | Change | Failure |
| --- | --- | --- |
| A strict check's failure after a Bash call … | `strict` left out | the short text of a command hook |
| The same, its plain answer | an answer with no field fails on every event | the feedback named the plain answer |
| A strict check's failure blocks a compaction | `strict` left out | the short text of a command hook |
| A strict guard whose server answers too late … | a timeout gives no outcome | `+ 'bash returned: (no output)'` |
| A strict guard is skipped … (D-RG14-04) | an unanswered call is a failed call | `+ bash failed: … The call to the MCP server failed.` |

The second row first passed with the failing hook declared first, because only the first block reaches the model. The scenario now declares the plain hook first.

The unit cases were written before the code of each task and failed, except those that pin something that already held: the plain answers on the 12 other events, a strict `Stop` and `SubagentStop`, a cut answer on `PostToolUse`, and the late answers.

## Verification

Node v26.15.1. The commands of each task, each with exit code 0 on the tree that was committed:

- Task 1: unit cases of five modules (363), direct coverage of three pairs, `typecheck`, `fallow`, `check:features`, 4 scenarios.
- Task 2: unit cases of four modules (270), direct coverage of four pairs, `typecheck`, `fallow`, `check:features`, `lint`, 29 scenarios. The order of one scenario's two hooks changed after that run, and that scenario passed again.
- Task 3: unit cases of two modules (132), direct coverage of two pairs, `typecheck`, `fallow`, `check:features`, `lint`, 32 scenarios.

The commit hook ran `npm run check:commit` for the three commits. The tests of `on-failure` and `post-compact` only gained lines. The full `npm run check`, the other features and the `builtin` profile were not run here.

One run failed for the machine's load: Pi did not start within 90 seconds. It was a run with a planted change, and it was repeated.

## Deviations from Plan

**1. [Rule 2 - Missing critical] More wrong values fail a strict hook**

- **Found during:** Task 2
- **Issue:** The plan's list leaves out a wrong value in `reason`, `hookSpecificOutput.additionalContext`, `permissionDecisionReason` and `updatedInput`. By that list, a strict guard that answers `allow` with `"updatedInput":"x"` approves the call.
- **Evidence:** Two local runs of Claude Code 2.1.357 with a stub model and no network, one on `PreToolUse` and one on `PostToolUse`, each with 23 strict answers. `reason` and `additionalContext` with a number fail on both events. The permission fields fail on `PreToolUse` only. `{"reason":5}` alone fails too, while `{"reason":"R"}` stays an answer with no field. `{"async":true}` is an answer with no field. The runs are in `/var/tmp/rg/p14-exec/14-13/cc/`. The page `docs/research/claude-mcp-tool-hooks.md` does not have them yet, and 14-16 owns it.
- **Fix:** The compiled schema has these fields, and a second one holds the three that count on `PreToolUse` only. D-RG14-03 already says that a hook output field with a wrong value blocks.
- **Files modified:** `mcp-tool-answer.ts` and its test
- **Commit:** `72ea5993`

**2. The first outline writes its hooks file as text**

The hooks table of the harness takes only `block` and `continue` for `on failure`, and the row `bogus` needs another word.

**3. `blocksOnFailure` is exported with the second commit**

In the first commit only its own module used it, and fallow reports such an export.

**4. The cases of two test modules moved into `describe` blocks**

`mcp-tool-answer.ts` and `mcp-tool-failure.ts` now have several entry points, and the unit test rules ask for one block for each. No expectation of a moved case changed.

**5. The expectations of two existing cases changed**

In `mcp-tool-exec.test.ts`, the case of an input that cannot be filled has the new text of a strict block. The row of a cut answer left the table of failed calls, because it is a refusal now.

**6. The optional peers were copied, not installed**

As in 14-07, `node_modules/.cache/optional-peers` came from the coordinator's checkout. Git ignores the folder.

No file outside the plan's list changed.

## Known limit

Two hooks with equal `server`, `tool`, `input` and `if` run once, and the last copy wins (D-RG14-05). `onFailure` is no part of that key. So a strict copy before a lax one is lax. No run shows what Claude Code does with such a pair.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

- T-14-30: eight rows run a failed call or an unreadable answer against a real server or a missing one, and the guarded command does not run.
- T-14-31: unit cases plant `private-detail` in an error, in both kinds of unusable answer, in a cut answer and in a late rejection. They compare the whole decision and the whole debug log.
- T-14-34: `PreToolUse` refuses a cut answer with and without `onFailure`.
- T-14-35: a missing adapter skips a strict guard. D-RG14-04 was settled autonomously and waits for the maintainer's review.
- T-14-36: a strict hook drops an answer after a timeout, a new session, a new generation and a lost trust.
- T-14-SC: no dependency changed.

## Self-Check: PASSED

The files of `key-files` exist, and the three commits are ancestors of `HEAD`.
