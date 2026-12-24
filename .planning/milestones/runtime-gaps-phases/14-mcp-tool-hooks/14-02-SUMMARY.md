---
phase: 14-mcp-tool-hooks
plan: "02"
subsystem: hooks
tags: [mcp, hooks, schema, cucumber]
requires: []
provides:
  - An mcp_tool hook whose input is not an object makes the hooks file malformed (D-RG14-05)
  - The mcp_tool row of the hooks table, with the columns server, tool and input
  - Scripted answers for the hooks' stub MCP server (StubAnswer, writeStubAnswers)
affects: [14-mcp-tool-hooks, HTYP-07]
tech-stack:
  added: []
  patterns: [Scripted stub answers counted from the request records]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/components/hooks/schema.ts
    - features/lib/hook-files.ts
    - features/lib/hook-mcp-tool-server.ts
    - features/hook/handler-types.feature
    - features/hook/agent-install.feature
    - features/hook/http-info.feature
key-decisions:
  - "D-RG14-05: an MCP tool hook whose input is not an object makes the hooks file malformed on every event, by this project's own rule. The decision awaits the maintainer's review."
requirements-completed: []
actuals:
  tokens: 11315
  tasks: 3
  commits: 4
plan_head_before: f13abee6a5e9145c1609e9c0c0ed19dd1b004bd8
plan_head_after: b4aac7cbc18400b9ee764edafe902dcbb4633f27
completed: 2026-12-23
status: complete
---

# Phase 14 Plan 02: Room for the MCP tool hook type Summary

No fixture uses `mcp_tool` as its example of a hook that this extension drops, except the type table itself. An MCP tool hook whose `input` is not an object makes the hooks file malformed. A scenario can publish an MCP tool hook from the hooks table and script each answer of its stub server. The type is still unsupported.

## Task commits

1. `c2b0a981` moved five scenarios to a command hook on `PermissionRequest` and one outline row to the type `future_type`. No `Then` table and no title changed.
2. `a81e1515` added the `input` rule, its scenario and its unit cases, and moved the unit examples of six test files.
3. `e59b8847` added the `mcp_tool` table row and the scripted answers.
4. `b4aac7cb` corrected one comment in `schema.ts`.

## The changed scenarios still prove what they proved

I broke the partition once, in a copy of the tree outside the worktree: it no longer recorded a dropped event or a dropped handler type. Seven of the 14 selected scenarios then failed: all five moved scenarios, the new outline row, and the outline row for an agent hook on `SubagentStop`. Each failed at the table that states `partially-installed` and `unsupported hooks`, with `installed` or `upgradable` in place of the status.

The second half of each moved scenario is about the hook that a reinstall or an update brings in. Those assertions did not change, and I did not break that behavior separately. They are the `http hook server` request table, the `prompt hook models receive these calls` table with the missing file `blocked`, and the `installed agent checks have these outcomes` table with the missing file `blocked`.

"A skill's check runs once on success" still starts at line 314 of `agent-install.feature`, and "A check that the plugin and its skill both declare asks one child" at line 429.

## First failures

The new scenario, before the rule:

```text
1) Info refuses a plugin whose MCP tool hook has an input that is not an object # features/hook/handler-types.feature:93
     Then the result has these fields:
       AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
       -     'plugin notes',
       -     'hooks.json failed schema validation: UserPromptSubmit.0.hooks.0: input must be an object'
       ...
             'plugin status',
       +     'partially-available'
       -     'unavailable'
```

`schema.test.ts`, before the rule: 39 passed and 5 failed. The failed cases were "rejects an mcp_tool handler with" a string, a number, a boolean, null and a list "as its input (D-RG14-05)".

## Verification

Node v26.15.1.

| Check | Exit code |
| --- | --- |
| Task 1 command: fixture assertion, `check:features`, 14 scenarios under `adapter` | 0 |
| Task 2 command: 830 unit tests, direct coverage of `schema.ts`, typecheck, `check:features`, the new scenario | 0 |
| Task 3 command: inline harness check, typecheck, lint, fallow, 9 scenarios of `mcp-tool-names.feature` | 0 |
| Commit hook with `check:commit`, on each of the four commits | 0 |

Two one-time checks of the harness have no committed test. A slow scripted answer does not hold up the next call. A server with no scripted answers answers as before. The table throws for a row that lacks `server` or `tool`, for an `input` that is a list, for `server` on a prompt, agent or HTTP row, and for `url` or `form` on an `mcp_tool` row.

The coordinator owns `npm run check` and the whole cucumber suite.

## What must change when the type turns on

- `test/domain/components/hooks/handler-types.test.ts`, lines 17, 24 and 32: the type table says `not-yet` for `mcp_tool`.
- `features/lib/hook-mcp-tool-server.ts`: remove the two `fallow-ignore-next-line` markers in the change whose step module imports `StubAnswer` and `writeStubAnswers`. fallow reports each marker as stale once its export has a consumer. A step module that imports only the function leaves the marker of the type in place.

A search for `mcp_tool` in `features/` and `test/` found no other fixture that needs the type to be unsupported. `shared.test.ts` (the event `Setup`), `timeout.test.ts` and `schema.test.ts` say something true about the type in either state.

## Deviations from Plan

1. [Rule 3 - Blocking] fallow reported `StubAnswer` and `writeStubAnswers` as unused, because no step imports them yet. Each carries a `fallow-ignore-next-line` marker with that reason.
2. In `partition.test.ts`, the case "drops an unsupported mcp_tool handler on PreToolUse" became an agent hook on `SubagentStop`, not `future_type`. Without it, no partition case would cover a type that Claude Code runs and this extension does not. The case that puts each handler in one of three lists lost its `mcp_tool` handler, because it already had a `future_type` one.
3. `schema.test.ts` has one more case, for the location and the message of the error. Direct coverage of `schema.ts` needs it.
4. The plan and the message of `a81e1515` say that Claude Code refuses the file. A later measurement of Claude Code 2.1.357, which the coordinator supplied, shows that it drops the whole plugin only on `PreToolUse`, `PermissionRequest` and `PreSkillShellCommand`, and ignores the one entry on other events. This project refuses the file on every event by its own rule (D-RG2-02, D-RG14-05). `b4aac7cb` corrects the comment. The commit message stays wrong, because history is not rewritten.
5. The first try of the first commit failed on a title of 73 characters. No commit resulted from it.

STATE.md, ROADMAP.md, REQUIREMENTS.md and WINDOWS.md are unchanged, as the coordinator asked.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-14-04 is in place: the schema refuses an `input` of an unexpected type. T-14-05 is in place: no scenario depends on the type being unsupported.

## Self-Check: PASSED

All 13 files of the plan are changed, and no other source file is. The four commits are ancestors of HEAD.
