---
phase: 17-close
plan: "05"
subsystem: docs
tags: [backlog, upstream, pi-subagents, parity]
requires: []
provides:
  - One draft file for each open request to pi-subagents, SAGAP-01 to SAGAP-09
  - An archive folder with the three withdrawn requests to Pi
  - Backlog notes that say what this milestone delivered and what stays open
  - Four new backlog entries, for two hook events and two limits on MCP servers
affects: [17-close, GAPS-02, GAPS-04]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/upstream/pi-subagents-child-lifecycle-events.md
    - .planning/upstream/pi-subagents-launch-approval.md
    - .planning/upstream/pi-subagents-background-wake.md
    - .planning/upstream/pi-subagents-runtime-agent-collision.md
  modified:
    - .planning/upstream/pi-subagents-hook-lifecycle.md
    - .planning/milestones/withdrawn-pi-requests/pi-extension-trust-paths.md
    - .planning/milestones/withdrawn-pi-requests/pi-input-transform-expand.md
    - .planning/milestones/withdrawn-pi-requests/pi-input-transform-expand.patch
    - .planning/BACKLOG.md
    - .planning/PROJECT.md
    - docs/prd/parity-gaps-prd.md
    - docs/research/parity-gaps/skills-commands.md
key-decisions: []
requirements-completed: []
actuals:
  tokens: 24268
  tasks: 3
  commits: 3
plan_head_before: 3d21801c5e3155533ed5fec6cdc7019eb2708816
plan_head_after: 2dec4d05947c8b15f4b28f51389e6e65345d5412
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 05: Drafted requests and backlog notes Summary

Each of the nine open gaps in pi-subagents now has a draft file, the three requests to Pi are withdrawn and archived, and the backlog says what is left of each topic. Nothing was sent. The decisions D-RG17-01, D-RG17-02, D-RG17-04, D-RG17-06 and D-RG17-08 were settled autonomously and wait for the maintainer's review.

GAPS-02 and GAPS-04 stay open here, because other plans of this phase also work on the closing records.

## What was built

- Four new drafts in `.planning/upstream/`: `pi-subagents-child-lifecycle-events.md` (SAGAP-02, 04, 05, 06), `pi-subagents-launch-approval.md` (SAGAP-03, 07), `pi-subagents-background-wake.md` (SAGAP-08) and `pi-subagents-runtime-agent-collision.md` (SAGAP-09).
- `pi-subagents-hook-lifecycle.md` has an item for SAGAP-01 and says what the request would unblock.
- The three files that asked Pi for a change moved with `git mv` to `.planning/milestones/withdrawn-pi-requests/`. Each Markdown file says under its title that the request is withdrawn (D-RG-02). The patch is byte for byte the same.
- The live links to them changed in the backlog, in two rows of `PROJECT.md`, in one row of the PRD and in two rows of the parity report.
- `.planning/BACKLOG.md` has final notes in HOOKENV-01, AGTMEM-01 and SKILLMODEL-01, notes in HOOKHEAL-01 and HOOKSRCLENIENT-01, a link to the draft in each SAGAP entry, and the new entries INTERRUPTHOOK-01, SKILLSHELLHOOK-01, AGTSERVERDENY-01 and OWNSERVERLIMIT-01.

## Task commits

1. Task 1: `0cb54cae` `docs: draft the open requests to pi-subagents`
2. Task 2: `7e1fd319` `docs: withdraw the drafted requests to Pi`
3. Task 3: `2dec4d05` `docs: note what stays open in the backlog`

## Facts of the backlog that were wrong or incomplete

All of this was read in the installed code of pi-subagents 0.89.2 or in its own documents. None of it was run.

- SAGAP-06 was wrong. It said that a foreground child that moves to the background ends with no signal to the parent. pi-subagents emits `subagent:foreground-complete` on `pi.events` when a detached single child ends. The event has the run id, the agent, the end state, the session file and one summary text. It has no id of the tool call, and it is not sent after a session change. The documents of pi-subagents do not name it, and this extension does not listen to it. So the first step is work of this project. The entry has a correction line, and its request now asks for the event to be documented. The closed entry SAEVT-01 already named the event.
- The same wrong statement stands in two pages outside this plan's list: `docs/hooks-compatibility.md` (near lines 394, 462 and 472) and `docs/research/claude-subagent-hooks.md` (near lines 235 and 261). They are not changed here. The plans that edit the guides need this.
- SAGAP-02 holds. Two limits were missing from it and stand in the draft: `subagent:child-status` covers only children of a background workflow, and the end event of an awaited background child has no text and no session file.
- SAGAP-04 holds. The request of a delegation names the agent itself, so the session file is the part that no event gives.
- SAGAP-05 holds for the launch result. The session file of a running child is in the run's `status.json`, but only later.
- SAGAP-09 is narrower than it reads. The registration already refuses the name of a built-in agent or of another runtime agent. Only a collision with an agent file fails later, and then for the whole list.
- HOOKSRCLENIENT-01, as the plan words it, names one wrong entry that passes here, an unknown `onFailure` word. A `timeout` that is not a number passes the hook schema too, so the note names both.

## Verification

| Command | Status |
| --- | --- |
| The command of task 1 | exit 0, and exit 0 again after the last task |
| The command of task 2 | exit 0, and exit 0 again after the last task |
| The command of task 3 | exit 0 |
| `pre-commit run` on the files of task 1 and of task 3 | exit 0 |
| `pre-commit run` on the files of task 2 | exit 1 when mdformat repadded two tables, then exit 0 |
| The hooks of each commit | passed. No file is a build input, so `npm-check` had nothing to run |
| `git log --follow` on a moved file | reaches `1b33c7eb` |
| `git grep` for the old paths outside the archive and this phase's folder | no hit |

`npm run check:static` was started once as a cache warmer and gave no result before it ended, so it is no evidence. The plan changes no code and no test, and the merge gate runs the full check.

## Deviations from Plan

1. The quoted request of SAGAP-06 changed, and the entry has a correction. The plan asks to keep the gap and link the draft, but the old sentence was wrong. See above.
2. PIEXPAND-01 no longer names a fork of Pi, because the request is withdrawn.
3. The tables in `docs/prd/parity-gaps-prd.md` and `docs/research/parity-gaps/skills-commands.md` changed their padding, because mdformat aligns the columns. Only one row and two rows changed their text.
4. HOOKSRCLENIENT-01 names a second wrong entry that passes here. See above.

No file outside the plan's list changed, except this summary.

## Known limits

- The new drafts hold no new measurement. Their reproductions name the runs of the evidence pages with their dates, and say which steps nobody ran.
- The moved file about the `input` event keeps its original commit header, with the public author line of the maintainer. It is an archived record and not a draft to send.
- Section 8.1 of the PRD still lists other changes to Pi as requests. The plan names one row, so the others are as before.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The plan changed Markdown files and moved one patch. The command of task 1 found no local path in a draft (T-17-11), no reproduction ran (T-17-12), each result has its date or says that it was only read (T-17-13), and nothing was installed or updated (T-17-SC).

## Self-Check: PASSED

The files of the plan's list exist in their new places, and the commits `0cb54cae`, `7e1fd319` and `2dec4d05` are in the history of the branch.
