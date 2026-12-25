---
phase: 09-idle-notification-hook
plan: 07
subsystem: hooks
tags: [hooks, notification, idle_prompt, records, decisions, codebase-maps]
status: complete
requires:
  - phase: 09-idle-notification-hook
    provides: "09-01 to 09-06 as built, and the two code review fix passes (09-REVIEW-FIX.md, 09-REVIEW-FIX-2.md)"
provides:
  - "`.planning/PROJECT.md`: the Key Decisions rows D-RG9-01 to D-RG9-04, the target-features note, and a last-updated line"
  - "`.planning/ROADMAP.md`: the Phase 10 note on a skill's own `Notification` hook"
  - "`.planning/codebase/ARCHITECTURE.md`, `STRUCTURE.md`, `STACK.md`: the idle notification modules, the 15 admitted events, the four idle `pi.on` sites, the bus's running background runs, `matchersMatchingNoName`, the harness modules, and the delay variable"
affects: []
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - .planning/ROADMAP.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/STACK.md
key-decisions:
  - "D-RG9-01 to D-RG9-04 recorded as rows of the Key Decisions table, each settled autonomously and pending the maintainer's review, each describing the code as built at ac140ddb"
  - "The rows keep the table's three cells, as the D-RG8 rows do (questionable decision 9.50)"
requirements-completed: []
duration: 25min
completed: 2026-12-20
actuals:
  tokens: 8750
  tasks: 2
  commits: 2
plan_head_before: ac140ddbaef6efb47ad1df5145e00eaf357e5ac7
plan_head_after: aaf42dd3c3ab3c2e18fe8877237d12b4d646d0b8
---

# Phase 9 Plan 07: Idle Notification Records Summary

The idle notification is on record. `.planning/PROJECT.md` has the rows D-RG9-01 to D-RG9-04 right after D-RG8-06, each settled autonomously and pending the maintainer's review, each naming the code as built and citing `docs/research/claude-idle-notification.md` and `docs/hooks-compatibility.md`. The target features say that D-RG9-01 to D-RG9-04 built `Notification` with `idle_prompt` only, and one `_Last updated:` line names the four decisions. The Phase 10 notes of `.planning/ROADMAP.md` carry the probe result on a skill's own `Notification` hook. The three codebase maps describe the idle clock, the key filter, the glue, the bus's running list, the shared vm verdict run, the harness modules, and the delay variable.

HEVT-09 stays open, as the orchestrator asked. `requirements.mark-complete` was not run, and `.planning/REQUIREMENTS.md` was not edited.

## Commits

| Task | Commit | Title |
|------|--------|-------|
| 1 | 95d763c3 | docs: record the idle notification decisions |
| 2 | aaf42dd3 | docs: map the idle notification in the codebase maps |

Base `ac140ddb`. Neither commit stages a build input, so the hook skipped `npm run check:commit`; each commit hook passed on the first try. No test ran, as the plan says. The full `npm run check` was not run; the orchestrator runs it.

## Task 1: the decisions and the Phase 10 note (95d763c3)

- D-RG9-01: the arm conditions (not aborted, `tui`, not a child, a routed hook), the arm before the settle handler and so before the `StopFailure` hooks, the key listener and `isUserKey` (a key cancels only when it reaches the idle listener; a sequence the filter does not know is a key; a key during the run does not cancel), `input`, `agent_start`, `session_shutdown`, the fire through `collectBucketOutcomes` when `isIdle()` is true, the bus's `backgroundRunning` and `onBackgroundIdle` with a workflow's child held like any run, the full delay after the last end, no hook when the delay ends during a background run, the end that never arrives, the 256 cap that fails closed, a throwing read that counts as running, the 2026-12-20 amendment (a run from before a `/reload`, a session switch, or a resume does not hold: pi-subagents gap), the unref'd timer, and `index.ts` passing `idleNotification` only outside a background child while the arm keeps its own child guard.
- D-RG9-02: `translateNotification` and its fields, the discarded outcomes and `PLAIN_STDOUT_IS_CONTEXT.Notification`, the `finalizeChild` guard, no `terminalSequence` (IL-2), the handler types with `command` run (D-RG1-01) and the reasons of the others (D-RG1-02), and the 600-second default.
- D-RG9-03: the 15th admitted event, `notification-type` read by `parseNameMatcher`, `{hook matcher mismatch}` without `--partial` for a matcher that names only an adjacent type such as `permission_prompt` (D-RG3-02), the invalid pattern, the `info` note per event and matcher, no reason for no matcher or a mixed list, `matchersMatchingNoName`, the other types as Pi gaps, and the upgrade by `/claude:plugin reinstall` (or `update` to a new version), because `STATE_SCHEMA_VERSION` did not change.
- D-RG9-04: 1 to 2147483647, else 60000, an empty value and `0` included; Pi-only; `idleNotificationDelayMs(process.env)` read once per load; the precedent D-PL8-14; and why not a factory option.
- The target-features bullet gains "(built by D-RG9-01 to D-RG9-04)", and the bullet's lines were rewrapped.
- ROADMAP: only the Phase 10 `**Notes**:` line changed.

Verify block: the four greps passed (4 rows in the form, `D-PL8-14` at least twice, the evidence page, `idle_prompt` in the Phase 10 section), and `SKIP=npm-check pre-commit run --files` passed with no rewrite. The tracer gate re-ran the greps after the commit and passed.

## Task 2: the codebase maps (aaf42dd3)

- ARCHITECTURE: the Pi events bullet adds the four idle sites, in the code's order, after the 17 of `event-router.ts`; the admitted events bullet counts 15 and names `Notification`, its matcher rule, and its payload module; a new bullet "Hooks bridge, idle notification"; the model switch bullet names `matchersMatchingNoName`; the platform bullet of `subagent-bus.ts` names `subagent:async-complete`, the running list with a workflow's child, the cap, and the two members; the domain bullet names `name-verdicts.ts` and `IDLE_NOTIFICATION_TYPE`; Entry Points names the factory's `idleNotification` option outside a background child.
- STRUCTURE: `idle-clock`, `idle-notification`, and `terminal-key` in the bridges' `hooks/` list, `name-verdicts.ts` in the domain `hooks/` subdir, the end events in the `subagent-bus.ts` entry, and a sentence on `idle-witness.ts`, `subagent-background-run-stand-in.ts`, and `addTuiExtension` in the `features/` entry.
- STACK: a bullet for `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS`.

Verify block: the seven greps passed (one `lists the 15 admitted hook events`, `idle-notification.ts` and `backgroundRunning` present, no `matchersMatchingNoModelName`, `idle-clock` and `name-verdicts` in STRUCTURE, the variable in STACK), and `SKIP=npm-check pre-commit run --files` passed with no rewrite. Every function and module name in the new text was read back from the tree with `grep -rlw`.

## Counts checked against the tree at HEAD

- Admitted events: 15 (`ADMITTED_EVENT_NAMES` ends with `Notification`).
- `pi.on(` sites: 17 in `event-router.ts`, 4 in `idle-notification.ts`, registered as `agent_settled`, `agent_start`, `input`, `session_shutdown`.
- Scenarios in `features/hook/idle-notification.feature`: 12 (lines 10, 28, 54, 73, 110, 132, 154, 174, 194, 220, 246, 263; D-RG9-01 and D-RG9-03 cite them).
- Running list cap: `MAX_RUN_IDS = 256`.
- No rule-pack count appears in the new text.

## Red records and guard mutations

None. The plan changes records only, and its verification is grep-based. No scenario and no unit case changed, so there is no red step and no guard mutation.

## HEVT-09

After this SUMMARY, `grep -c '^- \[x\] \*\*HEVT-09\*\*' .planning/REQUIREMENTS.md` is 0 and `grep -cF '| HEVT-09 | Phase 9 | Complete |' .planning/REQUIREMENTS.md` is 0. The orchestrator asked that HEVT-09 stay open until the review, security, validation, and verification gates of the phase pass, so no requirement step ran here.

## Deviations from Plan

1. **The rows have three cells, not one.** The plan's form is one cell; every neighbor row, the D-RG8 rows included, has the decision, the reason and evidence, and the status. The four rows follow the neighbors, and the plan's grep matches their start (9.50). Commit 95d763c3.
2. **The rows describe the code after the two review fix passes, not the plan's text.** A workflow's child holds the notice like any run; the cap fails closed; a throwing `backgroundRunning()` counts as running; `index.ts` passes the option only outside a background child; the fire has no empty-bucket return; D-RG9-01 carries the 2026-12-20 amendment; the upgrade sentence names reinstall, not reset. In Task 2, the plan's step 1e said the bus keeps the runs "that are not workflow children"; the map says the opposite, as the code does. Commits 95d763c3, aaf42dd3.
3. **HEVT-09 was not closed** (see above), as the orchestrator's note overrides the plan's verification step.
4. **STRUCTURE.md names the two harness modules and `addTuiExtension`**, as the orchestrator's note asked (9.52). Commit aaf42dd3.
5. **The last-updated line is dated 2026-12-20**, the UTC date of the run, so it is not older than the D-RG9-01 amendment it records (9.51).

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

T-09-22 holds: each row carries 09-CONTEXT.md with its amendments and names only code read back from the tree, and the Task 1 gate counts exactly four rows in the form. T-09-23 holds: `.planning/REQUIREMENTS.md` was not edited.

## Questionable decisions

Appended to `tmp/runtime-gaps-questionable-decisions.md` under `## Phase 9: Idle notification hook`:

- **9.50:** the D-RG9 rows use the table's three cells, as the neighbors do, not the plan's one-cell form.
- **9.51:** the new last-updated line is dated 2026-12-20 (UTC), not 2026-12-19 (the local date).
- **9.52:** STRUCTURE.md names the idle witness, the background-run stand-in, and `addTuiExtension`, which the plan did not ask for.

## Paths on which an idle hook could run when it must not

This plan changed no code and found no new path. The records name the known ones: a background run from before a `/reload`, a session switch, or a resume (D-RG9-01 amendment); a run that pi-subagents does not announce; a key that another terminal listener consumes; a key typed while the run is still open.

## What the next plans must know

- HEVT-09 is still `Pending` in REQUIREMENTS.md; the orchestrator closes it after the phase gates.
- The D-RG9 rows cite scenario lines 10, 28, 54, 73, 110, 132, 154, 174, 194, 220, 246, and 263 of `features/hook/idle-notification.feature`. A change that moves those lines also needs the rows and the docs re-pointed.
- The next free number in `tmp/runtime-gaps-questionable-decisions.md` is 9.53.

## Self-Check: PASSED

- FOUND: .planning/PROJECT.md, .planning/ROADMAP.md, .planning/codebase/ARCHITECTURE.md, .planning/codebase/STRUCTURE.md, .planning/codebase/STACK.md
- FOUND: 95d763c3, aaf42dd3 (ancestors of HEAD)
- `git rev-list --count ac140ddb..aaf42dd3` = 2
