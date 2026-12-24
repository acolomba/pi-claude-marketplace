---
phase: 15-agent-memory-turns-and-isolation
plan: "02"
subsystem: agents
tags: [agent-memory, pi-subagents, compatibility, documentation]
requires:
  - phase: "14"
    provides: The documents, backlog and changelog about MCP tool hooks that this plan extends
provides:
  - Decision rows D-RG15-01 to D-RG15-04, pending the maintainer's review
  - The page for users about agent memory and the fields that have no effect
  - The evidence page with every run that a decision cites
  - Two new drafted requests to pi-subagents and one extended draft, none sent
  - AGTMEM-01 narrowed to `memory: local`, and the new entry AGTWARN-01
affects: [15-agent-memory-turns-and-isolation, AGFD-01, AGFD-02]
tech-stack:
  added: []
  patterns: [One evidence label for each paragraph or table row of a research page]
key-files:
  created:
    - docs/agents-compatibility.md
    - docs/research/claude-agent-memory.md
    - .planning/upstream/pi-subagents-local-agent-memory.md
    - .planning/upstream/pi-subagents-agent-worktree-default.md
  modified:
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/upstream/pi-subagents-delegation-limits.md
    - docs/prd/pi-claude-marketplace-prd.md
    - docs/prd/parity-gaps-prd.md
    - docs/research/parity-gaps/subagents.md
    - docs/competitive-analysis/README.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - docs/skills-commands-compatibility.md
    - .agents/skills/analyze-dependency-releases/SKILL.md
    - README.md
    - README.es.md
    - CHANGELOG.md
key-decisions:
  - "D-RG15-01 maps `memory: user` and `memory: project` to pi-subagents' memory, one folder per agent, with Claude Code's three added tools."
  - "D-RG15-02 drops `local` and every other value. D-RG15-03 drops `maxTurns`. D-RG15-04 drops `isolation: worktree`."
  - "All four await the maintainer's review."
requirements-completed: []
actuals:
  tokens: 35508
  tasks: 3
  commits: 3
plan_head_before: e01e7fe90722dac30bf0169d2aa84d7c6382cb82
plan_head_after: c4463ba0031d75df25d27599ce30d047c8765d90
completed: 2026-12-23
status: complete
---

# Phase 15 Plan 02: Agent memory documents and companion drafts Summary

A user can now read where a plugin agent keeps its notes, which tools memory adds, and which agent fields have no effect in Pi. The [guide](../../../docs/agents-compatibility.md) rests on an [evidence page](../../../docs/research/claude-agent-memory.md) that holds every run a decision cites. No code changed in this plan. The pages describe the behavior that 15-01-PLAN.md specifies, so the coordinator compares both after the merge.

## Commits

| Task | Commit     | Title                                                   |
| ---- | ---------- | ------------------------------------------------------- |
| 1    | `45ed0b05` | `docs: describe the memory of plugin agents`            |
| 2    | `5d5b9609` | `docs: name the agent fields that have no effect in Pi` |
| 3    | `c4463ba0` | `docs: correct the records about agent memory`          |

`actuals.tokens` is the size of the diff in characters, divided by 4. `actuals.commits` was measured before the commit of this summary. Table padding makes up a large part of the diff.

## Results of the reproductions

Each case ran once on 2026-12-23 with Pi 1.9.1, pi-subagents 0.89.2 and a faux provider, in an isolated home and network namespace. All ended with exit code 0 and matched the research.

| Case             | Result                                                                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local memory     | `scope: local` gave the child no memory section, and the parent no message. `scope: project` named `<project>/.pi/agent-memory/demo-shared/MEMORY.md`.      |
| Turn limit       | An agent with `maxTurns: 2` called `bash` in four turns and finished. The parent got a normal result.                                                       |
| Worktree field   | Agents with `isolation: worktree` and `worktree: true` in their files ran in the project on `main`, with no message.                                        |
| Worktree call    | A call with `worktree: true` ran beside the project on a `pi-subagents/` branch. The parent got a `Worktree handoff:` line.                                 |
| Uncommitted note | With one new memory note in the project, the same call failed with `worktree isolation requires a clean git working tree: <project> has 1 uncommitted change(s)`. |

## Verification

| Command                                              | Exit status                                                           |
| ---------------------------------------------------- | --------------------------------------------------------------------- |
| `<automated>` of task 1, task 2 and task 3           | 0 each, run again at `c4463ba0`                                       |
| `SKIP=npm-check pre-commit run --files <task files>` | 0 before each commit, after mdformat padded the tables                |
| `git commit` with its hooks                          | 0 for each commit                                                     |
| `git diff CHANGELOG.md` before the commit of task 3  | one added line, no other change                                       |

The first run of the task 1 gate failed, because the page linked two drafts that task 2 creates. Those links were taken out for the first commit and put back in the second.

## Deviations from Plan

- The row of D-CF4-05 in `.planning/PROJECT.md` got one sentence that names D-RG15-01 as its amendment, as earlier amended rows have.
- The guide has one more sentence than planned about `disallowedTools: Write`: Pi's `edit` changes only a file that exists, so such an agent cannot start its notes with it.
- The links from the evidence page and the decision rows to two drafts arrived with task 2 and not with task 1.

No file outside `files_modified` changed.

## Not verified

- The table of the commands that print `dropped fields` comes from the planner's runs and from two existing scenarios. This plan did not run those commands again.
- The statements about generated files, and the statements about which scenarios exist, follow 15-01-PLAN.md. Its code and scenarios are not in this tree.
- The values of Claude Code 2.1.348 come from the notes of 2026-12-16. The evidence page says so.

## Out of scope

The `background:` item in the requirements document says that any other value writes `async: false`. D-CF4-05, as amended, writes no `async` key there. This plan did not change that item.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The four created files exist, and the three commits are ancestors of `HEAD`.
