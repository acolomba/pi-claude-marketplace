---
phase: 17-close
plan: "06"
subsystem: docs
tags: [hooks, guide, reinstall, parity]
requires:
  - "17-01"
  - "17-02"
  - "17-04"
  - "17-05"
provides:
  - One section on how to get the hooks that an earlier release left out, with links from nine places
  - A hook guide whose tables name every admitted event and the two new events of Claude Code
  - A corrected statement on the end of a detached child, in two pages
  - A closed record for skill hooks in the parity report (HOOK-19)
affects: [17-close, HSRC-06, GAPS-03]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/hooks-compatibility.md
    - docs/research/claude-subagent-hooks.md
    - docs/research/parity-gaps/hooks.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 59920
  tasks: 3
  commits: 3
plan_head_before: ccd0b3b306135404cd9d2d48f802099b951f352a
plan_head_after: b4560a2e05393ae6b0c325aefc2e86a3c4552a8e
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 06: Hook guide corrections Summary

The hook guide now has one answer for a plugin that an earlier release installed, a bare `/claude:plugin reinstall` and then `/reload`, and its tables match the merged code. The decisions D-RG17-01, D-RG17-06 and D-RG17-07 were settled autonomously and wait for the maintainer's review.

## What was built

- The section "Plugins that an earlier release installed" in `docs/hooks-compatibility.md`: how to tell, the two commands, what else the command does, which parts come back, what to read before, and what `update` and `apply` do not repair. Nine places link to it. The three texts about `/claude:plugin reset` did not change.
- Rows for `PostModelSwitch` and `Notification` in the child table, and for `PreSkillShellCommand` and `Interrupt` in the event table and the status lists.
- `SubagentStart`, `SubagentStop` and `Notification` in the rows on `effort`, failure notices, additional context and messages. The three variables that Bash tool commands lack are named as a Pi gap. The name of the Pi package is the current one.
- `once` for a skill's prompt hook, the two measured differences from Claude Code, and the agent check under a limit on every tool.
- A link from each of the seven gaps in pi-subagents to its draft file, and no text that waits for a review.
- `docs/research/parity-gaps/hooks.md` marks HOOK-19 and the row U5 as closed by D-RG10-01 to D-RG10-05.

## Task commits

1. Task 1: `d4997eef` `docs(hooks): give one repair for plugins of an earlier release`
2. Task 2: `28d57dbe` `docs(hooks): add the missing events to the guide's tables`
3. Task 3: `b4560a2e` `docs(hooks): correct once, the gaps and the open cases`

## Facts that the plan missed or that the source contradicted

- The interfaces block leaves out that a reinstall deletes the plugin's data folder after it succeeds (`runPostSuccessMaintenance` in `orchestrators/plugin/reinstall-flow.ts`, PRL-12). The command has no `--keep-data`. The repair is a bare reinstall of every plugin, so each user who follows it loses that data. The new section says so before the command and names the folder. `README.md` does not say it under `plugin reinstall`, and that file belongs to another plan.
- The block also leaves out that a reinstall replaces the user's edits in the generated agent files (D-18-15). The section says it.
- The project part of "both scopes" is the current project only. The section says to run the command in each project that has plugins.
- "`apply` moves a plugin only when its supported set grows" under Handler types was true only at the same version. The sentence now says so.
- `SubagentStart` and `Notification` drop a `systemMessage` with no debug line, where the other four events write one. What Claude Code does with it on `SubagentStart` was not verified, so the page does not call it parity.
- `docs/skills-commands-compatibility.md` (near line 95) still says that a reinstall requires `--partial`, and near lines 145, 281, 360 and 422 it offers `update` beside `reinstall`. `docs/agents-compatibility.md` does so near line 16. Both files are outside this plan's list and did not change here.

## Deviations from Plan

- **[Coordinator's instruction] Corrected the end of a detached child in two files.** pi-subagents 0.89.2 emits `subagent:foreground-complete` when a detached single child ends, and this extension does not listen to it. The page said that the parent gets no end. The text now says that this was read in the code of pi-subagents and not run. Commit `b4560a2e`.
- **[Rule 1 - Bug] Replaced "This difference is open for a maintainer decision" under Child identity.** The plan asks that no text of the page waits for a review. The sentence now names the backlog entry CHILDBASHSESSION-01.

STATE.md, ROADMAP.md, REQUIREMENTS.md and WINDOWS.md did not change, as the rules of this phase say.

## Files outside the plan's list

- `docs/research/claude-subagent-hooks.md`, which the coordinator named for the correction above.

## Verification

- Task 1 command: exit 0
- Task 2 command: exit 0
- Task 3 command: exit 0
- `pre-commit run --files` on the three pages, with `npm-check` skipped: exit 0

All three task commands ran again after the last commit. No file of this plan is a build input, so `npm run check` did not run here. No scenario ran for this plan. The statements rest on the merged code, the committed scenarios and the research pages.

## Known Stubs

None.

## Threat Flags

None -- only documents changed, so no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The three changed files exist, and the three commits are ancestors of HEAD.
