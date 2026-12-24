---
phase: 17-close
plan: "09"
subsystem: verification
tags: [terminal, run-settings, model, effort, http-hooks, evidence]
requires:
  - phase: 17-close
    provides: The tool limits, the `once` rule and the agent file rules of plans 17-01 to 17-03, merged in the base
provides:
  - What a real Pi terminal showed in six cases, with the record of the driver
affects: [17-close, FMRUN-01, FMRUN-03, FMRUN-05, HTYP-03, GAPS-01]
tech-stack:
  added: []
  patterns: []
key-files:
  created:
    - .planning/phases/17-close/17-TERMINAL-CHECK.md
  modified: []
key-decisions: []
requirements-completed: []
actuals:
  tokens: 1420
  tasks: 1
  commits: 1
plan_head_before: ccd0b3b306135404cd9d2d48f802099b951f352a
plan_head_after: 06677937ff1a6d11cc4770fd37fdfd2a5a43b12e
duration: 15min
completed: 2026-12-23
status: complete
---

# Phase 17 Plan 09: The check on a real terminal screen Summary

Cases that did not hold: none. The footer of a real Pi terminal showed the skill's model and level during its run and the session's after a normal end, Escape, a model error and a killed Pi, and an HTTP hook stopped a Bash call with its reason on the screen.

GAPS-01 stays open here. The coordinator marks requirements and writes the closing states.

## What was built

`17-TERMINAL-CHECK.md` holds the steps, the screen texts, the driver's record, what the pictures show, and what was not checked. The driver, the pictures, and the sandbox are not committed.

Beyond the plan's record, the file lists the model and the level of each call that the scripted model got. The five calls of the skill ran at `claude-haiku-5-5 • high`, and the three calls after the kill at `faux-1 • medium`.

## Task commits

1. Task 1: `06677937` `docs(skill): record the terminal check of run settings`

## Verification

Pi 1.9.1, Node 26.15.1, commit `ccd0b3b3`.

| Command | Exit | Result |
| --- | --- | --- |
| The driver, run 1 | 1 | Start, end, Escape and model error held. The driver refused to kill Pi (see the deviations), and the HTTP case then could not reload |
| The driver, run 2 | 0 | All six cases held |
| The driver, run 3 | 0 | All six cases held, with the same record as run 2 |
| The plan's `<automated>` command | 0 | The record, the headings, the commit, and no local path |
| `SKIP=npm-check pre-commit run --files` with the result file | 0 | |

The driver found no process of its sandbox after each run. The user's own Pi settings and record file had the same hash before and after the runs.

No scenario or test was written, so there is no failing output of one.

## Deviations from Plan

**1. [Rule 1 - Bug] The driver looked for Pi's arguments before the kill**

- **Found during:** Task 1, run 1
- **Issue:** The driver checked the command line of the process before SIGKILL. Pi changes its process title, so the check refused the right process.
- **Fix:** The driver checks the process id that the terminal bridge reports and the working folder of that process.
- **Files modified:** none in the repository

**2. The slow Bash command waits 60 seconds at most, not 20.** The scenario's loop ends after 200 steps. The machine was under load, so the driver's loop has 600.

**3. The optional peers were copied into this worktree's ignored `node_modules/.cache`,** as the coordinator asked. The driver does not load them.

No file outside the plan's list changed.

## Known limits

The section "Not checked" of the result file lists them. A switch to another session during a skill has no terminal case, and `run-effort.feature` and `run-model.feature` have no scenario for it either.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The change is one record.

## Self-Check: PASSED

- `.planning/phases/17-close/17-TERMINAL-CHECK.md` exists.
- Commit `06677937` is an ancestor of HEAD.
