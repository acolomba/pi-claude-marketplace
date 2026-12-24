---
phase: 05-skill-effort-and-tool-limits
plan: 08
subsystem: skills
status: complete
tags: [skills, commands, effort, disallowed-tools, docs, decisions, backlog, codebase-maps]
requires: [05-07]
provides:
  - docs/research/claude-skill-run-settings.md, the evidence of the phase, with both Not verified lists
  - the "Effort and tool limits" section of docs/skills-commands-compatibility.md, with its status rows
  - the refused-call paragraph of docs/hooks-compatibility.md
  - the decision rows D-RG5-01 to D-RG5-07 and the D-RG5-06 notes on D-CF1-05, D-CF2-08, and D-CF3-09
  - the SAGAP-01 note and the SKEFFCHILD-01 entry in BACKLOG
  - the run settings modules, their registration order, and the claude-run-settings entry in the codebase maps
affects: []
tech-stack:
  added: []
  patterns:
    - "A refusal text in a document is copied from orchestrators/run-settings/tool-limits.ts, not from the plan"
key-files:
  created:
    - docs/research/claude-skill-run-settings.md
  modified:
    - docs/skills-commands-compatibility.md
    - docs/hooks-compatibility.md
    - docs/research/parity-gaps/skills-commands.md
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/codebase/STACK.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
key-decisions:
  - "The documents describe the code as built and the summaries of 05-01 to 05-07; where a plan differs from a summary, the summary wins"
  - "SAGAP-01 gets a dated note that a child in pi's own process loads none of this extension's code, so a skill's limits do not reach it; the old reason (no signal of its own) is not repeated"
  - "SKEFFCHILD-01 is our own open item, with the R11 reason: Claude Code passes a skill's effort to a child only when the agent sets none, and a child session does not show where its level came from"
requirements-completed: [FMRUN-01, FMRUN-02, FMRUN-03]
duration: 9min
completed: 2026-12-17
actuals:
  tokens: 43100
  tasks: 3
  commits: 3
plan_head_before: 098841b3de0291be498c6f2f8e813d616534630f
plan_head_after: cf8a727c31ec14e3a34889cab5a32fa4b4ce27e1
coverage:
  - id: D1
    description: "The evidence file holds the facts of every run with its Claude Code version and date, and both Not verified lists, with no machine path"
    requirement: FMRUN-01
    verification:
      - kind: other
        ref: "Task 1 verify block (19 greps, mdformat, markdownlint-cli2)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The skill and command page and the hook page state what effort and disallowed-tools do, with the texts of the code"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "Task 1 verify block, run again as the tracer gate after the commit"
        status: pass
    human_judgment: true
  - id: D3
    description: "PROJECT.md holds D-RG5-01 to D-RG5-07 and the amendment notes, and the parity research names the new rows"
    requirement: FMRUN-03
    verification:
      - kind: other
        ref: "Task 2 verify block"
        status: pass
    human_judgment: false
  - id: D4
    description: "BACKLOG holds SKEFFCHILD-01 and the SAGAP-01 note, and the codebase maps name the run settings modules"
    requirement: FMRUN-02
    verification:
      - kind: other
        ref: "Task 3 verify block"
        status: pass
    human_judgment: false
---

# Phase 05 Plan 08: Documents for Effort and Tool Limits Summary

The documents now say what a skill's or command's `effort` and `disallowed-tools` do in Pi. They give the probe evidence, the refusal texts that the code sends, the hooks that run for a refused call, what reaches a child, the seven decisions D-RG5-01 to D-RG5-07, and the two open items for children.

## Performance

- Duration: 9 min by the clock (2026-12-17, 06:50 to 06:59 UTC)
- Tasks: 3 of 3
- Files changed: 9 (393 insertions, 79 deletions)

## What was built

- `docs/research/claude-skill-run-settings.md`, new:
  - The facts of the first probe (Claude Code 2.1.347, runs c1 to c20) and of the research's runs and the addendum's runs (2.1.348, r1, r2plain, r2allow, r3, r4), each with its date, and the Pi facts (Pi 1.9.1, pi-mcp-adapter 7.0.1, pi-subagents 0.89.2).
  - What this extension does, and a table of where it departs, each row with its ruling or decision.
  - One `## Not verified` section with both lists, every item kept.
- `docs/skills-commands-compatibility.md`:
  - A new `## Effort and tool limits` section: the effort words and the level rules, the end of a run, a level that the user picks, a rule table with the text of each refusal, the `Skill(<name>)` forms, the rewrite text, the missing `<tool_use_error>` tag, the model's two start paths, and the children (the variable, the child text, the unreadable-limits text, SAGAP-01, SKEFFCHILD-01).
  - Status rows for `effort` and `disallowed-tools`, a "Not proven by a scenario" list of the cases that only unit tests prove, and a Further reading link to the evidence file.
- `docs/hooks-compatibility.md`: one paragraph in "Current tool contract" on the hooks that run, and do not run, for a refused call.
- `docs/research/parity-gaps/skills-commands.md`: rows for `effort`, `disallowed-tools`, and the model's start of a skill's settings.
- `.planning/PROJECT.md`: the rows D-RG5-01 to D-RG5-07 after D-RG4-05, the D-RG5-06 notes on D-CF1-05, D-CF2-08, and D-CF3-09, and a last-updated line. No constraint at the top changed.
- `.planning/BACKLOG.md`: a dated SAGAP-01 note and the new `SKEFFCHILD-01` entry.
- Codebase maps: the variable in STACK, and the run settings modules, the moved functions, the registration order of `index.ts`, and the `claude-run-settings` entry in ARCHITECTURE and STRUCTURE.
- README.md and its copies are unchanged. None of them names `effort` or `disallowed-tools`.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 0f042cd1 | docs(skills): document skill effort and tool limits |
| 2 | 3d084e06 | docs(skills): record the effort and tool limit decisions |
| 3 | cf8a727c | docs(skills): map the run settings and their open items |

## Verification

All result files are in the session's scratch directory.

| Check | Result file | Result |
|---|---|---|
| Task 1 verify block | `05-08-verify-task1.txt` | pass (19 greps, mdformat, markdownlint-cli2) |
| Tracer gate: Task 1 verify block after the commit | `05-08-tracer-gate.txt` | pass |
| Task 2 verify block | `05-08-verify-task2.txt` | pass |
| Task 3 verify block | `05-08-verify-task3.txt` | pass |
| `SKIP=npm-check pre-commit run` on the Task 2 files | none | pass |
| Commit hooks of the three commits | none | pass; `npm run check:commit` skipped, no build input |

This plan changes no build input, so it ran no unit test, scenario, or `npm run check`.

## Not verified, carried over

The evidence file keeps both lists. From the first probe:

- Interactive mode: `/effort`, the status bar, Escape at the keyboard, and a message typed during a turn.
- `/clear` and a session switch in a running Claude Code session, `CLAUDE_CODE_SUBAGENT_EFFORT`, the `maxEffortLevel` cap, and an `Agent` child with its own `effort` under a skill's level.
- What the API does with no effort, the integer case.
- `disallowed-tools` with `Read(<path>)`, `WebFetch(domain:<host>)`, `PowerShell`, `EndConversation`, or an MCP tool that is not deferred, and a limited deferred tool in the results of `ToolSearch`. The research later probed `Read(<path>)` and `WebFetch(domain:<host>)`.
- The hook `effort` on `PostToolUseFailure` and `SubagentStop`.
- `Glob` and `Grep`, which the sandbox declared in some runs only.
- Pi: a session switch, `/reload`, a compaction, and a failing `before_agent_start` during a run, pi-mcp-adapter's proxy hand-off, and the `codemode` path, all read in the source and not run, and the `startup` reason of `--continue`, seen in print mode only.

From the runs of the research:

- When Claude Code starts the settings for a call that runs in parallel with the start of a skill in the same message.
- The anchor of a path rule that starts with one `/` in a skill's own `disallowed-tools`.
- The `PowerShell` refusal text.

## Deviations from Plan

None in what the tasks change. Two wording fixes came from the checks:

- markdownlint-cli2 (MD038) refused the code span `` ` *` ``. The three documents and the D-RG5-04 row now say "a trailing space and `*` fall away".
- The evidence file's pi-subagents citation got its line numbers, `src/runs/background/async-execution.js:542-562`.
- After the SUMMARY commit, the D-RG5-01 row was corrected in a follow-up commit: FMRUN-03 already states the nested-skill rule, so the row no longer says that it replaces the requirement's text. The `actuals` cover the three task commits.

## Questionable decisions

1. The SAGAP-01 note leaves out the plan's phrase that the drafted request "would unblock the limits too", because that phrase leans on the old, wrong reason. The note says that a child-only entry of this extension could judge a child's calls, and that Phase 6 looks at such an entry.
2. The rows D-RG5-01 to D-RG5-07 carry "settled autonomously 2026-12-16", the date of the rulings, as the plan asks. The last-updated line carries 2026-12-17, the date of the write.
3. D-RG5-01 notes that FMRUN-03 and the roadmap state the last-effort-wins rule in place of their first text, "nested skills restore in order". The first version of the row said that the row replaces that text, but the phase context had already reworded FMRUN-03. A follow-up commit corrected the row.
4. The status rows for `effort` and `disallowed-tools` use `⚠`, because each departs from Claude Code in documented ways (the level goes up when no lower level exists, no turn boundary, no hook after a refusal, no limit in an in-process child).
5. The "Not proven by a scenario" list comes from a read of the unit tests and the feature files. It is a judgment, not a generated list.
6. The hook page says that Claude Code also runs no hook for a refused MCP tool or a path rule on the model's own input. This rests on probe c6 for MCP tools and research run r1 for path rules.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- All nine files of `key-files` exist.
- Commits 0f042cd1, 3d084e06, and cf8a727c are ancestors of HEAD.
- No new text holds a machine path, a user name, or a session id.
