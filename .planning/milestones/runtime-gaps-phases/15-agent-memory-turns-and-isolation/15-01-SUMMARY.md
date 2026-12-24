---
phase: 15-agent-memory-turns-and-isolation
plan: "01"
subsystem: agents
tags: [agent, memory, pi-subagents, frontmatter, compatibility]
requires:
  - phase: "06"
    provides: The runtime copy of a plugin agent that a fork uses
provides:
  - A memory field in the generated file of an agent with `memory` set to `user` or `project`
  - Write, Edit and Read in the explicit tools list of such an agent
  - Scenarios that prove both scopes in the real pi-subagents 0.89.2
  - Guards for the fields that stay dropped
affects: [15-02, AGFD-01, AGFD-02]
tech-stack:
  added: []
  patterns: [A strict character set with a hash suffix for a folder name that comes from plugin names]
key-files:
  created: []
  modified:
    - extensions/pi-claude-marketplace/domain/name.ts
    - extensions/pi-claude-marketplace/domain/fork-agent.ts
    - extensions/pi-claude-marketplace/bridges/agents/convert.ts
    - extensions/pi-claude-marketplace/bridges/agents/frontmatter.ts
    - features/agent/invocation.feature
    - features/agent/frontmatter.feature
    - features/step_definitions/agent/runs.steps.ts
    - test/domain/name.test.ts
    - test/domain/fork-agent.test.ts
    - test/bridges/agents/convert.test.ts
    - test/bridges/agents/frontmatter.test.ts
    - test/bridges/agents/grant-forms.test.ts
key-decisions:
  - "D-RG15-01 is built as written: the folder is the plugin, the folders and the agent name, and the three tools join before the deny list applies."
  - "D-RG15-02 is built as written: every value that is not exactly user or project stays a dropped field and adds no tool."
requirements-completed: []
actuals:
  tokens: 13625
  tasks: 3
  commits: 3
plan_head_before: e01e7fe90722dac30bf0169d2aa84d7c6382cb82
plan_head_after: 80d77a08c9cb843a0b3a14f7e320d889f6e2696c
duration: 31min
completed: 2026-12-23
status: complete
---

# Phase 15 Plan 01: Agent memory Summary

A plugin agent with `memory: user` or `memory: project` now saves notes through the memory field of pi-subagents and starts its next run with them. Every other `memory` value, `maxTurns` and `isolation` are still reported as dropped. The decisions D-RG15-01 to D-RG15-04 were settled autonomously and wait for the maintainer's review.

## What was built

- `agentMemoryPath` in `domain/name.ts` gives the folder of one agent's notes. `acme` and `bot` give `acme-bot`. `acme` and `v1.2` give `acme-v1-2-5e6ff6bf`, and `v1-2` keeps `acme-v1-2`.
- The generated agent file has `memory:`, `scope:` and `path:` between `async` and `provenance:`. Both stored grant forms hold them.
- `Write`, `Edit` and `Read` join an explicit tools list before `disallowedTools` applies. An agent with no list, or with `*`, keeps the list it has today.
- Seven scenarios cover this: six new ones, and one changed one that now proves `maxTurns` and `isolation`.
- `domain/fork-agent.ts` changed only in its comment.

## Task commits

1. `0cce619b` feat(agents): keep an agent's project and user memory
2. `3d2afa13` feat(agents): give an agent with memory the tools to keep notes
3. `80d77a08` test(agents): guard the memory values that stay dropped

## First failure of each scenario

S1 ran on the unchanged source. S2, S3, S5 and S7 ran after task 1 and before the change of `mapTools`.

| Scenario | First failure |
| --- | --- |
| S1, project memory | `the system prompt of model call 2 does not hold ".../project/.pi/agent-memory/demo-keeper/MEMORY.md" once`, `0 !== 1` |
| S2, user memory with its own tools list | `ENOENT: no such file or directory, open '.../agent/agent-memory/demo-keeper/MEMORY.md'` |
| S3, `disallowedTools: Write` | The child was offered only `grep`. The rows `edit` and `read` were missing. |
| S5, reinstall | The file held `tools: grep` and not `tools: grep,write,edit,read`. |
| S7, no tool with a Pi form | The install failed: severity `error` and `A plugin operation has failed.` |

S6 (`maxTurns` and `isolation`) passed before and after the source change, as planned. S4 (`memory: local`) passed when it was written, because tasks 1 and 2 had built the behavior.

Before the change of `mapTools`, eight unit cases failed: seven rows of the tools table and the case of the two grant forms.

The prompts of calls 2 and 5 of S1 were printed once and read. Each held the path once, and call 5 held the note once, so the steps require exactly one.

## Mutation check

With `memory` in `SUPPORTED_SOURCE_FIELDS`, exactly the nine rows of `convert.test.ts` for the values that do not work failed. S4 failed too, because the `dropped fields: memory` result was missing. The name was taken out by hand, and `git diff --exit-code` on `convert.ts` gave 0.

## Verification

Node v26.15.1, pi-subagents 0.89.2 from the local peer cache.

| Check | Task 1 | Task 2 | Task 3 |
| --- | --- | --- | --- |
| The text assertions of the plan | 0 | 0 | 0 |
| `test:coverage:direct` on the pairs of the task | 0 | 0 | 0 |
| `typecheck` | 0 | 0 | 0 |
| `fallow` | 0 | 0 | in the hook |
| `check:features` | 0 | 0 | 0 |
| Cucumber, adapter profile | 0, 2 of 2 passed | 0, 6 of 6 passed | 0, 7 of 7 passed |
| Commit hook with `check:commit`, lint included | passed | passed | passed |

The commands ran one by one and not as the single chained line. The text assertions ran for all three tasks at the end. Lint of task 1 ran in the commit hook. The full `npm run check` and the whole cucumber suite are the coordinator's.

## Deviations from Plan

No deviation that a user can see. The behavior matches the plan and `15-CONTEXT.md`.

- The existing step about the agent body now uses the same helper as the two new steps, so one function makes the comparison. Its failure message quotes the body. What it checks is the same.

## Found and not changed

The install, `update` and `info` note of D-PG4-11 reads an agent's `tools` from the source file (`unkeptBuiltinTools` in `orchestrators/plugin/discover-names.ts`). For an agent with memory it does not know the three added tools. So when a workflow script runs an agent with `tools: Bash` and `memory: user`, the note still says that the agent may use `read`, `edit` and `write` against its restriction, although the agent now has them. The note is wrong for these agents only, and no tool grant depends on it. The research did not list this reader, and the file is outside this plan. This was found by reading the code, not by a run.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. T-15-01 has the case with a crafted name, T-15-02 the pair `v1.2` and `v1-2`, T-15-03 S3 and the rows of the tools table, and T-15-04 S4 and the `local` row.

## Self-Check: PASSED

The 12 files of the plan are the only files that the three commits change, and all three commits are ancestors of HEAD.
