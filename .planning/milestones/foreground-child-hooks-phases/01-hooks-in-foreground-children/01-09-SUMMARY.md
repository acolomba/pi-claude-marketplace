---
phase: 01-hooks-in-foreground-children
plan: "09"
subsystem: docs
tags: [hooks, foreground-child, decisions, backlog, upstream-drafts, codebase-maps]
requires:
  - phase: 01-hooks-in-foreground-children
    provides: "the code, scenarios and measured runs that the records cite (01-01 to 01-08, and the review fixes)"
provides:
  - Decision rows D-FCH-01 to D-FCH-05, each marked as not confirmed by the maintainer
  - Backlog entries for each thing that is still missing
  - Drafts for pi-subagents that ask only for what is still missing, not sent
  - Codebase maps that name the third entry, the lane, the slot and the adapter
affects: [phase verification, milestone close]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - .planning/PROJECT.md
    - .planning/BACKLOG.md
    - .planning/MILESTONES.md
    - .planning/upstream/pi-subagents-hook-lifecycle.md
    - .planning/upstream/pi-subagents-child-lifecycle-events.md
    - .planning/upstream/pi-subagents-launch-approval.md
    - .planning/upstream/pi-subagents-background-wake.md
    - .planning/codebase/INTEGRATIONS.md
    - .planning/codebase/ARCHITECTURE.md
    - .planning/codebase/STACK.md
    - .planning/codebase/CONVENTIONS.md
    - .planning/codebase/STRUCTURE.md
    - .planning/codebase/TESTING.md
    - docs/research/claude-agent-hooks.md
    - docs/research/parity-gaps/subagents.md
key-decisions: []
requirements-completed: [FCH-10]
coverage:
  - id: D1
    description: "The maintainer finds each decision in one row, with its reason, its evidence and its open status"
    requirement: FCH-10
    verification:
      - kind: other
        ref: "the automated check of task 1 in 01-09-PLAN.md"
        status: pass
    human_judgment: true
    rationale: "The maintainer must read the five rows and confirm or reverse them."
  - id: D2
    description: "The drafts for pi-subagents ask only for what is still missing"
    requirement: FCH-10
    verification:
      - kind: other
        ref: "the automated check of task 2 in 01-09-PLAN.md"
        status: pass
    human_judgment: false
  - id: D3
    description: "The codebase maps name the new modules"
    requirement: FCH-10
    verification:
      - kind: other
        ref: "the automated check of task 3 in 01-09-PLAN.md"
        status: pass
    human_judgment: false
actuals:
  tokens: 69223
  tasks: 3
  commits: 3
plan_head_before: 379ecffb06f352243dc4f6d1182b1711466d7447
plan_head_after: a2b3c9bb0fc1e8f89bcd6ddae70f1afcd9421533
duration: 7min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 09: Decision rows, backlog, unsent drafts and codebase maps Summary

The five decisions of this work now have a row each, and every row says that the maintainer has not confirmed it. The backlog, the drafts and the codebase maps describe the code after the review fixes.

FCH-10 is complete, because this plan is its last carrier.

## What was built

- `.planning/PROJECT.md`: rows D-FCH-01 to D-FCH-05. Seven older rows (D-RG4-04, D-RG5-07, D-RG6-03, D-RG6-04, D-RG13-04, D-RG17-04, D-RG17-16) keep their text and say what changed.
- `.planning/BACKLOG.md`: new entries SAGAP-10, FGCHILDLIMIT-01, FGCHILDCOPY-01, FGCHILDRETRY-01 (review finding IN-01) and FGCHILDCOST-01 (IN-02). FGCHILDHOOK-01 keeps only the MCP tools of a plugin. SAGAP-01, -02, -04, -06, -07 and -08 say what is still missing. WFBGCHILD-01 names its scenario correctly.
- Three drafts for pi-subagents ask only for what is still missing. Nothing was sent.
- The maps name the third entry `child-hooks.ts`, the lane, the slot and the adapter. `ARCHITECTURE.md` has one new flow from the offer to a child's end.
- Dated corrections stand in `docs/research/parity-gaps/subagents.md` and below the table of limits in `.planning/MILESTONES.md`.

## Task commits

1. Decision rows and backlog: `8222ba7b`
2. Drafts for pi-subagents: `6d370088`
3. Codebase maps and the two dated corrections: `a2b3c9bb`

## Checks

| Check | Result |
| --- | --- |
| The automated checks of tasks 1, 2 and 3 | exit 0 before each commit, and again after the last one |
| Cited scenario titles and file names in the added lines | all exist in this repository, except `docs/agents.md`, which is a page of pi-subagents |
| Relative links and anchors in the added lines | all exist |
| `git diff --check` | exit 0 |
| pre-commit hooks for each commit | exit 0. mdformat widened one table before the third commit |

No test suite ran, as the task asked, and no file outside `.planning/` and `docs/research/` changed.

## Deviations from Plan

1. The check of task 1 ran again only after the last commit and not right after its own commit. The committed text did not change in between, and the check passed both times.
2. Four files outside the plan's list changed: `pi-subagents-background-wake.md` and `docs/research/claude-agent-hooks.md`, because their text about hooks in these children was no longer true, and the two dated corrections that the task asked for.
3. FGCHILDRETRY-01 and FGCHILDCOST-01 are new names for the review findings IN-01 and IN-02. The user documents describe both limits without a name.
4. The ledger file of this plan was left over from an earlier milestone. I set it to the HEAD of this plan's start.
5. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.

No locked decision changed, and no package was installed.

## For the phase verification

- Rows and backlog mark what was read in the code and not run: the children of `/run`, of another extension's delegation and of a background child, the move of a child that is no fork, a reload while a child works, and the retry of pi-subagents.
- `01-CONTEXT.md` still states the limit for a nested child too broadly. It holds only below a background child. The decision rows say it right.

## Pending decisions

The maintainer has not confirmed D-FCH-01 to D-FCH-05.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The changed files exist, and the three commits are ancestors of HEAD.
