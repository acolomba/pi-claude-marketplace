---
phase: 06-forked-skills
plan: 09
subsystem: fork
status: complete
tags: [fork, skills, commands, docs, decisions, backlog, FMRUN-04, HTYP-08, D-RG6-01, D-RG6-07]
requires: [06-01, 06-02, 06-03, 06-04, 06-05, 06-06, 06-07, 06-08, 06-10]
provides:
  - docs/research/claude-forked-skills.md, the evidence of context fork (Claude Code 2.1.348 probe, Pi 1.9.1, pi-subagents 0.89.2, the research runs)
  - the section "Forked skills and commands" of docs/skills-commands-compatibility.md, with the three places where a fork's limits can fail to hold and the remedy for the --extension case
  - one Status row per fork behavior, each citing current scenario title lines
  - the fork rows of docs/hooks-compatibility.md and the corrected SAGAP-01 reason
  - BACKLOG FGCHILDHOOK-01, SAGAP-08, SAGAP-09, FORKPLACEHOLDER-01, and the corrected SAGAP-01
  - PROJECT.md rows D-RG6-01 to D-RG6-07 and the amendment notes on D-CF1-05, D-CF3-09, D-RG5-06, and D-RG5-07
  - the codebase documents name fork-child.ts, its fallow entry and zone, the fork modules, the 06-10 mark, and PI_SUBAGENT_EXTENSION_BINDINGS
  - doc comments of ForkStart.name and ForkBinding.skill that name a command start, and D-RG6-02 in place of the ruling label R9
affects: [phase verification, milestone audit]
tech-stack:
  added: []
  patterns:
    - a decision row folds in the rulings that amend it and names each window where its guarantee does not hold
key-files:
  created:
    - docs/research/claude-forked-skills.md
  modified:
    - docs/skills-commands-compatibility.md
    - docs/research/parity-gaps/skills-commands.md
    - docs/hooks-compatibility.md
    - .planning/BACKLOG.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/STACK.md
    - extensions/pi-claude-marketplace/orchestrators/fork/run-fork.ts
    - extensions/pi-claude-marketplace/orchestrators/fork/fork-launch.ts
    - extensions/pi-claude-marketplace/edge/fork-output.ts
    - test/edge/fork-output.test.ts
decisions:
  - "D-RG6-01 to D-RG6-07 are recorded in PROJECT.md as settled autonomously 2026-12-16, pending the maintainer's review. D-RG6-07 amends D-CF1-05, D-CF3-09, and D-RG5-06, and D-RG6-04 amends D-RG5-07. No PROJECT.md constraint is amended."
  - "FORKPLACEHOLDER-01 is the ID of the unbuilt placeholder-task idea, which closes the denyExtensions ceiling and the silently skipped entry by construction; it does not close the --extension case."
requirements-completed: [FMRUN-04, HTYP-08]
metrics:
  duration: 39m (from the plan's base commit at 12:49 to the last task commit at 13:27, local time)
  completed: 2026-12-18
actuals:
  tokens: 59700
  tasks: 3
  commits: 4
plan_head_before: 8cbdbc35c22b27d4682e7ac4428da9eb604bbe8d
plan_head_after: 9aa6cd7fcf2ca3a181aa0da86faabc86bddd1c1e
---

# Phase 06 Plan 09: Records of forked skills Summary

The phase's documents and records now describe forked skills as built. A new evidence file holds the probe of Claude Code 2.1.348 and the research runs of Pi 1.9.1 with pi-subagents 0.89.2. The skills guide has a section on forks that names each difference from Claude Code and the three places where a fork's limits can fail to hold. The hooks guide, the backlog, the seven decision rows D-RG6-01 to D-RG6-07, and the four codebase documents follow. One small commit corrects two doc comments and a ruling label.

## Commits

| Commit   | Title                                                         | Files                                                                                       |
| -------- | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| 8dec1e2d | docs(skills): name a fork's command start in its doc comments | run-fork.ts, fork-launch.ts, edge/fork-output.ts, test/edge/fork-output.test.ts             |
| e11e7491 | docs(skills): record how a forked skill runs                  | docs/research/claude-forked-skills.md, docs/skills-commands-compatibility.md, parity-gaps   |
| c1fc02a4 | docs(hooks): record the hooks of a forked skill               | docs/hooks-compatibility.md, docs/skills-commands-compatibility.md, .planning/BACKLOG.md    |
| 9aa6cd7f | docs(skills): record the decisions of forked skills           | .planning/PROJECT.md and the four codebase documents                                        |

The comment commit's hook ran `npm run check:commit`, and it passed. The other three stage no build input, so the hook skipped it.

## What changed

- `docs/research/claude-forked-skills.md`: sources with placeholders and no machine path, what forks, the agent table, background and waiting, the texts, failures, the hooks, depth, pi-subagents' two lanes, runtime agents, the child entry table, extension bindings, the order of a waiting child's events, Pi 1.9.1, what this extension does, a departures table, and `## Not verified` with two lists. The items that later runs settled moved out of the lists, each with what settled it.
- `docs/skills-commands-compatibility.md`: the dropped fields are `model`, `hooks`, and `paths`, and a new line covers `context`, `agent`, and `background`. The new section `## Forked skills and commands` covers the start points, the two lanes and their texts, the agent, the tool limits with the three windows and the `--extension` remedy, the hooks and depth, and the run without pi-subagents. The Children list gets the `--extension` case of D-RG5-07. The Status table gets eight fork rows, and the dropped-fields and `disallowed-tools` rows change. "Not proven" and "Deferred" get the fork items.
- `docs/research/parity-gaps/skills-commands.md`: the dropped-fields row loses the three fork fields, a fork row is added, and SKILL-10 / CMD-07 is marked built.
- `docs/hooks-compatibility.md`: the SAGAP-01 reason is corrected in both places (R6), two fork rows join "Where the two events run", a new part "Forks of skills and commands" cites four scenario titles, and the SAGAP-04 item names a fork of this extension.
- `.planning/BACKLOG.md`: SAGAP-01 corrected (with `Corrected 2026-12-17 (runtime-gaps, Phase 6, R6).` and a note on the lane for plugin agents), and four new entries at the end: FGCHILDHOOK-01, SAGAP-08, SAGAP-09, FORKPLACEHOLDER-01.
- `.planning/PROJECT.md`: rows D-RG6-01 to D-RG6-07 after D-RG5-07, the four amendment notes, and a footer line.
- Codebase documents: the fork child entry in Entry Points (with the 06-10 background branch and the `fork-binding-judged` mark), `orchestrators/fork/`, `edge/fork-output.ts`, `edge/fork-wait-ui.ts`, and the bus client in the layers, the second fallow `entry`, the `fork-child` zone, the accepted `unused-export` marker, `PI_SUBAGENT_EXTENSION_BINDINGS`, the pi-subagents line, and the Production line.

## Verification

- The verify blocks of Tasks 1, 2, and 3 passed, markdownlint included. Every `fork.feature:N` cite in the two guides is a scenario title line.
- `grep -c -e '/home/' -e '/tmp/' -e '/Users/' docs/research/claude-forked-skills.md` prints 0.
- No test under `test/architecture` reads any document this plan changed.
- `npm run check` was not run, as the dispatch asked. The orchestrator runs it.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The plan's limits list for FORKPLACEHOLDER-01**
- **Found during:** Task 2
- **Issue:** a first draft said that the placeholder idea closes the `--extension` case. The plan's amendment says that it closes limits 1 and 3, the `denyExtensions` ceiling and the silently skipped entry.
- **Fix:** the entry names those two cases only.
- **Files modified:** `.planning/BACKLOG.md`
- **Commit:** c1fc02a4

**2. [Rule 2 - Missing] Named differences of the skills guide**
- **Found during:** Task 2, a re-read of the plan's must-haves
- **Issue:** the Task 1 commit of the skills guide left out a few named differences: the async id with no `@`, the footer status `claude-fork`, the stop during a launch, the per-fork agent name and the override that does not apply, the inline typed start in a background child, and the `Workflow` open question. It also lacked the `--extension` case in the Children list.
- **Fix:** added in the Task 2 commit, and the commit message says so.
- **Files modified:** `docs/skills-commands-compatibility.md`
- **Commit:** c1fc02a4

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Questionable decisions

- The status table of the skills guide got eight fork rows, not one, so that each row cites the scenarios that prove it.
- The research file states the order of a waiting child's events (an update before the first tool runs) from a read of pi-subagents' update path and the unit tests, not from a run.
- The hooks guide says that `agent_transcript_path` is the child's session file, left out when the file does not exist, from the code and the 06-02 summary (T-06-11). The research text said the field was always left out, which a later plan changed.
- The new backlog entries carry the date 2026-12-17 to match the dispatch's correction line, though the commit is dated 2026-12-18.
- `actuals.tokens` counts the added lines of the diff. Each amended PROJECT.md row is a whole re-emitted line of up to 8 KB, and mdformat re-padded a parity table, so the count is far above the new text.

## Wrong statements found in older documents

- `docs/skills-commands-compatibility.md`: 38 scenario cites in Status rows that this plan did not change are not title lines (for example `features/skill/frontmatter.feature:62` and `features/skill/run-tool-limits.feature:236`). Not corrected: out of scope.
- SAGAP-01 in `docs/hooks-compatibility.md` and `.planning/BACKLOG.md` said that a foreground child gets "no signal of its own". Corrected (R6).
- The D-RG5-07 row said that no child in Pi's process gets the limits. Amended by D-RG6-04 for a fork's child.
- 06-CONTEXT R4 says that a background fork's agent has no `subagentOnlyExtensions`. 06-10 changed that. The records follow 06-10, and the CONTEXT file is not edited.

## Self-Check: PASSED
