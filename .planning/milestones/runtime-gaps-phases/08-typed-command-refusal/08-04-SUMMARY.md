---
phase: 08-typed-command-refusal
plan: 04
subsystem: skills
tags: [skills, commands, user-invocable, typed-refusal, docs, decisions]
status: complete
requires:
  - phase: 08-typed-command-refusal
    provides: "the refusal as built (08-01 to 08-03) and its scenarios"
provides:
  - "`docs/research/claude-user-invocable.md`: the evidence page for `user-invocable` from the upstream probe"
  - "the section `## Skills and commands that you may not type` and the rewritten Status row in `docs/skills-commands-compatibility.md`"
  - "the refusal in `docs/hooks-compatibility.md`, the parity research, the PRD, and the two pi-code pages"
  - "the rows D-RG8-01 to D-RG8-05 in `.planning/PROJECT.md`, and the amendments of D-CF1-09, D-CF2-09, and D-CF3-02"
  - "the new modules in `.planning/codebase/ARCHITECTURE.md` and `.planning/codebase/STRUCTURE.md`"
affects: [phase verification, milestone audit]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - docs/research/claude-user-invocable.md
  modified:
    - docs/skills-commands-compatibility.md
    - docs/hooks-compatibility.md
    - docs/research/parity-gaps/skills-commands.md
    - docs/prd/parity-gaps-prd.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - .planning/PROJECT.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
key-decisions:
  - "D-RG8-01 to D-RG8-05 recorded, each settled autonomously and pending the maintainer's review"
  - "A refusal typed during a run is stated as observed on Pi 1.9.1: refused at once, and the run's next model call holds it after the tool result; Pi's `deliverAs: \"nextTurn\"` is named as the other option"
  - "The docs and the D-RG8-01 row say that a scenario proves the order before the prompt hooks, and that only the code order holds the order before the run settings boundary"
requirements-completed: []
duration: 9min
completed: 2026-12-19
actuals:
  tokens: 51000
  tasks: 3
  commits: 3
plan_head_before: ee2f1f3ff042d5390b9fc8919fb165492ccf7919
plan_head_after: 3e34c09c48bd91460c47742f89a4054928969f7b
---

# Phase 8 Plan 04: User-invocable Records and Docs Summary

The docs and the records now state the refusal of a typed skill or command whose `user-invocable` is not true. A new evidence page holds the Claude Code 2.1.348 probe and the Pi 1.9.1 facts. The compatibility page has a section on the refusal, with its forms, values, menu rule, limits, and scenarios. `.planning/PROJECT.md` holds D-RG8-01 to D-RG8-05, all pending the maintainer's review, and amends D-CF1-09, D-CF2-09, and D-CF3-02. No source, test, or feature file changed.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 639a6e37 | docs(skills): state the refusal of a typed skill the user may not type |
| 2 | dc8db124 | docs(skills): record the typed refusal in the hooks and parity pages |
| 3 | 3e34c09c | docs(skills): record the typed refusal decisions and the code maps |

The commit hook ran on each commit. No staged file was a build input, so `npm run check:commit` was skipped ("no files to check"); the Markdown hooks passed. The full `npm run check` was not run here; the orchestrator runs it.

`actuals.tokens` is chars/4 over the added and removed lines of the three commits (204,359 characters). Most of that is mdformat re-padding the wide tables of `docs/prd/parity-gaps-prd.md` and `docs/competitive-analysis/pi-code.md` after one cell grew. `duration` runs from the recorded start, after the required reading.

## What changed

- `docs/research/claude-user-invocable.md` (new): the typed call in Claude Code, the values (a table of the spellings that the probe tried and a table of those that follow research assumption A1 untested), the model and the menus, both fields, the Pi 1.9.1 facts with `dist/` line tags, then `## What this extension does`, `## Where this extension departs`, and `## Not verified`. Machine paths are placeholders.
- `docs/skills-commands-compatibility.md`: the frontmatter bullet, one sentence in "Alias suggestions", the new section before "The model's command tool", the Status row of `user-invocable: false` (18 citations), the two "Model use" rows (the combined scenarios), and a Further reading bullet.
- `docs/hooks-compatibility.md`: one paragraph in the `UserPromptExpansion` section, citing `features/skill/typed-refusal.feature:92`.
- `docs/research/parity-gaps/skills-commands.md`: lines 25, 159, 221, the CMD-08 `Built` bullet, the "cannot be closed" row, and the stale-records item 3.
- `docs/prd/parity-gaps-prd.md`: decision 12, the two CMD-08 rows, the Pi features row, and the stale-records row.
- `docs/competitive-analysis/pi-code-areas.md` and `pi-code.md`: the `user-invocable: false` row, the note, PC-12, and its paragraph.
- `.planning/PROJECT.md`: five D-RG8 rows after D-RG7-07, three amendments, the scope bullet, and a new last `_Last updated:` line. The component-features history line was not touched.
- `.planning/codebase/ARCHITECTURE.md` and `STRUCTURE.md`: `typed-refusal.ts`, the two exports of `fork-output.ts`, `createTypedRefusalResolver`, `notUserInvocable` and `aliasPiName`, `user-invocable.ts`, and the factory order (the typed refusal right after the plugin name cache, before the tool limit judge and `registerRunSettingsEarly`).

## Red step for each check

This plan adds no scenario. Each `<verify>` gate was red at the base commit by its own `HEAD=` note (the evidence page absent, the refusal text absent, the old Status cell present, no D-RG8 row), and each whole `<verify>` block exited 0 after its task.

## Guard mutations

| Mutation | Check that failed |
|----------|-------------------|
| A copy of the compatibility page with an added citation `features/skill/typed-refusal.feature:14` (a `Given` line) | the citation loop printed `stale citation features/skill/typed-refusal.feature:14` and counted 1 |
| An added docs line `+see /home/x/y` fed into the added-lines check | the path count was 1, not 0 |

## Verification

- Task 1 `<verify>`: the whole block exited 0, and it passed again as the tracer gate before Task 2.
- Task 2 `<verify>`: the whole block exited 0.
- Task 3 `<verify>`: the whole block exited 0. Each D-RG8 row has three cells and ends with `-- Locked (settled autonomously 2026-12-19; pending the maintainer's review) |`.
- No line added under `docs/` since 47987b15 or under `.planning/` in this plan holds a `/home/`, `/tmp/`, or `/Users/` path.
- The Pi 1.9.1 line tags of the evidence page were read from the installed package this session: `core/agent-session.js:1730-1798, 862-873, 1997-2055, 2007-2008, 1609-1611`, `core/extensions/runner.js:1215-1248`, `core/extensions/types.d.ts:937-949`, `core/messages.js:97-104`, `modes/interactive/interactive-mode.js:2899-2906, 3357`, and `modes/print-mode.js:117-137`.

## Deviations from Plan

1. [Rule 1] The repository's dash fixer replaced the two em dashes inside Claude Code's quoted text (the model's refusal of an item with both fields) with `--`. The evidence page now says so in one sentence. Files: `docs/research/claude-user-invocable.md`. Commit: 639a6e37.
2. [Rule 1] The "Model use of a command" Status row cited `features/slash-command/frontmatter.feature:139`, which 08-02 replaced with the refusal scenario. It now cites `features/slash-command/model-runs.feature:145`, and "Model use of a skill" also cites `features/skill/model-reads.feature:141`. Commit: 639a6e37.
3. The `user-invocable: false` Status row cites every refusal scenario of the phase (18), not only the eight that the plan named.
4. In the PRD, two changed lines still held the old wording. Decision 12 keeps D-CF3-02's title with "(amended by D-RG8-01)", and the CMD-08 "Today" cell now reads "Was listed and runnable (D-CF3-02); now refused when typed and still listed (D-RG8-01)". The CMD-08 "Current" line of the parity research stays as a record of what the research found, with the new `Built` bullet under it.
5. The plan's step 6 numbering: the questionable-decisions file held 8.1 to 8.19, so the new items are 8.20 to 8.26, before `## Phase 9`. The file was not staged.

## Questionable decisions

- The evidence page shows `--` where Claude Code's text has an em dash, because the commit hook rewrites it (8.23 in the maintainer's list).
- The Status row cites eighteen scenarios, and the "Model use" rows were re-pointed to the combined scenarios (8.24).
- Old research lines stay as records, with an amendment or a `Built` bullet beside them, not rewritten (8.25).
- D-RG8-02 and the docs state that a pi-subagents child refuses a refused typed name too. No scenario runs that; the evidence page lists it under "Not verified" (8.26).
- The compatibility page and D-RG8-01 say only that a scenario proves the order before the prompt hooks; the order before the run settings boundary is held by the code order alone (8.19, unchanged).
- The four earlier items that the list did not cover were added as 8.20 to 8.22: the terminal scenario's pinned wrap, the table load for every typed slash line, and the small test and commit choices.
- D-RG8-01 to D-RG8-05 were settled autonomously and wait for the maintainer's review.

## Paths on which a refused line still starts something

None new. The docs and D-RG8-02 name the three fail-open states (a staged file that no record lists, a file that `update` rewrote before `/reload`, a table that cannot be loaded) and why the refusal cannot fail closed there. Print mode shows nothing (a Pi gap).

## Notes for the next step

- FMRUN-07 stays open in `.planning/REQUIREMENTS.md`; the orchestrator closes it at phase completion. No `requirements.mark-complete` was run.
- No CHANGELOG entry and no version change (Phase 17).
- The full `npm run check` has not run on this tree. No build input changed in this plan.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

- FOUND: docs/research/claude-user-invocable.md
- FOUND: 639a6e37
- FOUND: dc8db124
- FOUND: 3e34c09c
