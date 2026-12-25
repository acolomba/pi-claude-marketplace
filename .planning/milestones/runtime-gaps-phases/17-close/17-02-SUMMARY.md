---
phase: 17-close
plan: "02"
subsystem: skills
tags: [disallowed-tools, access-control, mcp, agent-hooks, evidence]
requires: []
provides:
  - The limit `*`, which refuses every tool call of a skill's or command's run
  - The limit `mcp__*`, which refuses every MCP tool, also a pi-mcp-adapter tool whose name has no `mcp__`
  - A launch of an agent hook's check that keeps the result tool under `*`
  - The measured behavior of Claude Code 2.1.357 for both rules on the research page
affects: [17-close, FMRUN-02, GAPS-01]
tech-stack:
  added: []
  patterns: [A rule that stands for every tool expands into the named rules, and one more limit covers the tools that no rule names]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/orchestrators/run-settings/limit-rules.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/tool-limits.ts
    - extensions/pi-claude-marketplace/orchestrators/run-settings/mcp-limits.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/hook-guard.ts
    - features/skill/run-tool-limits.feature
    - features/hook/agent-isolation.feature
    - docs/research/claude-skill-run-settings.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 25610
  tasks: 3
  commits: 3
plan_head_before: 3d21801c5e3155533ed5fec6cdc7019eb2708816
plan_head_after: 01ac199dca52b43160ee070dc95e7e87473445e1
duration: 50min
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 02: Tool limits `*` and `mcp__*` Summary

A skill or command with `disallowed-tools: "*"` now has every tool call of its run refused, and `mcp__*` refuses every MCP tool. Before this change, both rules limited nothing. D-RG17-06 was settled autonomously and waits for the maintainer's review.

FMRUN-02 and GAPS-01 stay open here. The coordinator marks requirements.

## What was built

- `limit-rules.ts` reads `*` as the rule of each tool that has one, plus one limit of the kind `every` for the tools that no rule names.
- `tool-limits.ts` ends the late judge with that limit. In a background child, the early judge refuses every call under an inherited `*`, with the child text.
- `mcp-limits.ts` treats `mcp__*` as a limit on every server. It refuses each proxy call that names a tool, each listed `mcp__` tool, and each listed tool whose source is pi-mcp-adapter. `softDepStatus` answers whose tool it is. The reads of Pi's lists happen outside that probe, so a read that throws refuses the call.
- `hook-guard.ts` gives the check of an agent hook the rules that `*` stands for, and not `*`. The check has only `structured_output` and still gives its verdict.
- The research page has the runs of Claude Code 2.1.357, what this extension does, the gap OWNSERVERLIMIT-01, and what stays unverified.

These readers of the limits needed no change, because they use the compiled limits or carry the raw rules: `start-limits.ts`, `child-limits.ts`, `fork-launch.ts`, `fork-child.ts`.

## Task commits

1. Task 1: `25b5d7fa` `feat(skill): refuse every tool under a * tool limit`
2. Task 2: `ffc2a656` `feat(skill): refuse every MCP tool under a mcp__* tool limit`
3. Task 3: `01ac199d` `fix(hooks): keep an agent hook's verdict under a * tool limit`

`namedRules` is private in the first two commits and exported in the third, which imports it.

## First failures

| Scenario | Profile | What happened before the change |
| --- | --- | --- |
| A skill that limits every tool has each call of its run refused, and the next prompt calls them again | adapter | `read returned: kept`, `bash returned: one\n` and `pi_claude_marketplace_list returned: [project] fixtures ...` in place of three `failed: Permission to use ... has been denied.` |
| A background child that inherits a limit on every tool has a call refused before its PreToolUse hooks | adapter | `read returned: kept` in place of `read failed: Error: No such tool available: read. read is disabled for this session, in subagents as well as here.` |
| A skill that limits every MCP tool has a call of one refused before its PreToolUse hooks | builtin | `returned: echo:ping` in place of `failed: Error: No such tool available: mcp__plugin_limitdemo_stub__echo` |
| A proxy call that names its server is refused under a limit on every MCP tool (D-RG17-06) | adapter | `mcp returned: stub:echo:ping` in place of `mcp failed: Error: No such tool available: echo` |
| A call of the user's own MCP tool, whose name has no mcp__, is refused under a limit on every MCP tool (D-RG17-06) | adapter | `srv_echo returned: echo:ping` in place of `srv_echo failed: Error: No such tool available: srv_echo` |
| A limit on every tool leaves the check only its result tool | adapter | the check's response was `failed` in place of `completed`, on the tree of task 2 |

Under the adapter profile, the third scenario passed before the change of `mcp-limits.ts`, because the scenario calls the tool through the proxy with no server.

Unit tests before their change: 10 of 12 new cases failed in task 1, and 12 of the 26 cases that the name filter selected failed in task 2. The passing ones pin behavior that must not change. The seven new cases of task 3 failed with the four source files of the base commit. Part of that red comes from the strict counts of Pi's reads: the `read` call that `mcp__*` lets pass is refused in neither version.

## Verification

Node v26.15.1. Each command is the plan's `<automated>` command for the task.

| Command | Exit | Result |
| --- | --- | --- |
| Task 1 | 0 | `3 scenarios (3 passed)`, coverage, typecheck, lint, fallow, check:features |
| Task 2 | 0 | builtin `1 scenario (1 passed)`, adapter `7 scenarios (7 passed)`, coverage, typecheck, fallow, check:features |
| Task 3 | 0 | `3 scenarios (3 passed)`, coverage, typecheck, fallow, check:features |

After the command of task 2, one blank line between imports of `mcp-limits.test.ts` was removed for ESLint. After the command of task 3, one assertion of `hook-guard.test.ts` was written more simply, and its coverage run, ESLint and the type check passed again. The commit hook ran `npm run check:commit` on each commit and passed.

Not run here: the full `npm run check` and the whole cucumber suite, which the coordinator runs after the merge.

## Deviations from Plan

None that changes what a user sees. The texts and the reach of both rules are the plan's.

- The first scenario writes the last result as `bash returned: one\n`, because Pi returns the line break. The plan wrote `one`.
- The titles of commits 1 and 2 use `feat(skill)`.

Behavior that the plan leaves implicit, for the guides:

- Under `*`, the gateway `mcp` of pi-mcp-adapter is refused too when it calls no tool, with `Permission to use mcp has been denied.` Under `mcp__*` such a call passes.
- Under `*`, Pi's own tools for MCP resources get `Permission to use read_mcp_resource has been denied.` Claude Code answers its resource tools with another text, which the research page quotes.
- The scenarios start skills. A command takes the same record and judge, and no new scenario starts one with `*`.

The results for `ListMcpResourcesTool` and `ReadMcpResourceTool` (runs s5 to s7 on the page) come from the plan, because the planner measured them. The other rows were compared with the run data.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The change only refuses more calls. OWNSERVERLIMIT-01 stays open: under pi-mcp-adapter, a limit on one server of the user's own misses some calls, as the research page says.

## Known Stubs

None.

## Self-Check: PASSED

- The files of `key-files` exist, and the three commits are ancestors of `HEAD`.
- `start-limits.ts`, `child-limits.ts`, `fork-launch.ts` and `fork-child.ts` have no change since the base commit.
- `tool-limits.ts` names no result tool, and the research page holds no temporary folder, home folder or user name.
