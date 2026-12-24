---
phase: 17-close
plan: "07"
subsystem: docs
tags: [compatibility-guides, disallowed-tools, disallowedTools, readme, changelog, parity-gaps]
requires:
  - phase: 17-close
    provides: The limits `*` and `mcp__*`, the deny list rules, once for a prompt hook, the evidence pages, and the drafted requests (plans 17-01 to 17-05)
provides:
  - A skills guide that says what each field and each limit does, and which calls a limit misses
  - The section "Tools that an agent cannot use" in the agents guide
  - AG-7 rules for `background`, `disallowedTools` and `memory` that match the converter
  - Gap lists with closed rows for skill hooks and `mcp__*`, and no request to Pi
  - One upgrade step in both READMEs and in the changelog
affects: [17-close, HSRC-06, FMRUN-08, GAPS-03]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/skills-commands-compatibility.md
    - docs/agents-compatibility.md
    - docs/mcp-compatibility.md
    - docs/prd/pi-claude-marketplace-prd.md
    - docs/prd/parity-gaps-prd.md
    - docs/research/parity-gaps/subagents.md
    - README.md
    - README.es.md
    - CHANGELOG.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 52872
  tasks: 3
  commits: 3
plan_head_before: ccd0b3b306135404cd9d2d48f802099b951f352a
plan_head_after: dff52d89a4302b6a8f9506ea2f2da15b240eb29a
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 07: Guides, gap lists and front pages Summary

The guides now say what `*` and `mcp__*` do in a skill's `disallowed-tools` and in an agent's `disallowedTools`, with the calls and tools that each one misses. Both READMEs and the changelog name one upgrade step, `/claude:plugin reinstall` with no name and then `/reload`.

The decisions D-RG17-01, D-RG17-02, D-RG17-04, D-RG17-06, D-RG17-07 and D-RG17-08 were settled autonomously and wait for the maintainer's review. HSRC-06, FMRUN-08 and GAPS-03 stay open here, because the coordinator marks requirements.

## What was built

- `docs/skills-commands-compatibility.md`: the dropped fields, the three fields that install does not mention, the rows for `*` and `mcp__*`, what a rule for one of the user's own MCP servers misses, the child and the fork under `*`, the gap of the model's own read, five status rows, and links to the drafts and to the section for earlier installations.
- `docs/agents-compatibility.md`: the section "Tools that an agent cannot use". It names the MCP tool that stays and says that a skill's limit does not have this gap.
- `docs/mcp-compatibility.md`: an MCP tool hook connects a server that is not connected yet, the two deny rules, the deny of a whole server, and no forced background launch for an agent that denies `mcp__*`.
- `docs/prd/pi-claude-marketplace-prd.md`: three items of AG-7.
- `docs/prd/parity-gaps-prd.md` and `docs/research/parity-gaps/subagents.md`: the closed rows. Section 8.1 is now a record of what the analysis did not find in Pi, and no request (D-RG-02).
- `README.md`, `README.es.md` and `CHANGELOG.md`: the upgrade step. The READMEs also say that a hook can send data or cost money.

## Task commits

1. Task 1: `d8af7eb5` `docs(skills): correct the fields and tool limits in the skills guide`
2. Task 2: `7d76b256` `docs(agents): describe what an agent's deny list takes away`
3. Task 3: `dff52d89` `docs: name the one step that plugins need after an upgrade`

## Verification

Node v26.15.1.

| Command | Exit |
| --- | --- |
| The command of task 1, before its commit and again on the final tree | 0 |
| The command of task 2, after its commit and again on the final tree | 0 |
| The command of task 3, before its commit and again on the final tree | 0 |
| `pre-commit run --files` on the files of each task, after mdformat padded the tables | 0 |
| The hooks of each commit | passed. No file is a build input, so `npm-check` had nothing to run |

`npm run check:static` was started once and stopped before it ended, so it gives no result. This plan changes no code and no test. The coordinator runs the full check.

The link `hooks-compatibility.md#plugins-that-an-earlier-release-installed` has no target in this tree. Plan 17-06 adds the heading. After the merge, make sure that this anchor exists.

## Statements of the plan that the code or an earlier summary contradicts

1. **`metadata`, `license` and `compatibility` "do nothing in Claude Code".** The evidence page has an open point: the executable holds a text for the model about `compatibility`, and no run reached it. The guide says that the runs showed no effect and links to the open point.
2. **"`mcp__*` now takes every MCP tool away" for an agent.** This is not true for a direct tool of the user's own server whose name has no `mcp__`. The changelog says "every tool whose name starts with `mcp__`".
3. **"`apply`, `import` and the marketplace updates print" the warning about `*`.** `reset` stages through the same step code. The guide refers to the commands that already name dropped fields.
4. **`Permission to use <name> has been denied.` for "every other tool".** The text also stands for a call of a named tool that its own rule lets pass, such as a management action of `subagent`. The guide says "a call that no other rule refuses".

## Deviations from Plan

1. Section 8.1 of `docs/prd/parity-gaps-prd.md` changed beyond the rows that the plan names, as the coordinator asked. Its introduction and two column titles changed, and so did the introduction of section 8, the enabler of SEC-02 and the row "CORE-06 and SEC-02" of section 7.7, because each spoke of a request to Pi.
2. The agents guide has two sentences that the plan does not name. An agent with no `tools` list keeps a single denied tool of the user's own server, such as `mcp__srv__echo`, with a warning. This was read in `omittedToolMapping` and `perToolMcpName`, and no scenario runs it. AGTSERVERDENY-01 in the backlog names only the whole server. The second sentence is the refusal of an empty `tools` list (AG-11), which the evidence page lists as a difference.
3. The status row "Skill hooks with `once: true`" changed from `✓` to `⚠`, because two measured differences stay. The row "Dropped fields" changed from `⚠` to `✓`, because Claude Code gives these fields no effect either.
4. "Not proven by a scenario" in the skills guide has one more item, for the parts of D-RG17-06 that only unit tests prove.

No file outside the plan's list changed, except this summary. The large line counts come from mdformat, which pads whole tables again.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The plan changed documents only. T-17-16 is mitigated: the rows for `*` and `mcp__*` stand above the list of children that get no limits, and the agents guide names the MCP tools that stay. T-17-17 is mitigated: both READMEs say that a hook can send data or cost money, and the upgrade step tells the user to read the linked section first. T-17-SC holds: nothing was installed or updated.

## Self-Check: PASSED

The nine files exist, the three commits are ancestors of HEAD, and `git rev-list --count` from the base gave 3 before this summary's own commit.
