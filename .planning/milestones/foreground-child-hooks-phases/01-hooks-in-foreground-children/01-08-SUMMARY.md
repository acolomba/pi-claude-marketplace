---
phase: 01-hooks-in-foreground-children
plan: "08"
subsystem: docs
tags: [hooks, foreground-child, forks, documentation, changelog]
requires:
  - phase: 01-hooks-in-foreground-children
    provides: "scenarios with real waiting children that the documents cite (01-07)"
provides:
  - One table of the kinds of subagent, with what runs in each and where no guard runs
  - The limits that remain, each with its evidence or marked as not verified
  - Measured runs of the one second at a child's end and of a nested foreground child
  - One changelog line in the unreleased entry
affects: [01-09]
tech-stack:
  added: []
  patterns: []
key-files:
  created: []
  modified:
    - docs/hooks-compatibility.md
    - docs/skills-commands-compatibility.md
    - docs/agents-compatibility.md
    - docs/research/claude-hooks-vs-pi-events.md
    - docs/research/parity-gaps/hooks.md
    - docs/research/claude-forked-skills.md
    - docs/research/claude-skill-run-settings.md
    - docs/research/claude-subagent-hooks.md
    - docs/competitive-analysis/README.md
    - docs/competitive-analysis/pi-code.md
    - docs/competitive-analysis/pi-code-areas.md
    - docs/competitive-analysis/anthara-pi-claude.md
    - CHANGELOG.md
key-decisions: []
requirements-completed: [FCH-06]
coverage:
  - id: D1
    description: "A user reads in one table which subagents run plugin hooks and which do not"
    requirement: FCH-10
    verification:
      - kind: other
        ref: "the automated check of task 1 in 01-08-PLAN.md"
        status: pass
    human_judgment: true
    rationale: "Whether the text is clear to a user needs a reader."
  - id: D2
    description: "The pages about skills, forks and agents say that hooks and tool limits both hold in a waiting fork"
    requirement: FCH-10
    verification:
      - kind: other
        ref: "the automated check of task 2 in 01-08-PLAN.md"
        status: pass
    human_judgment: false
  - id: D3
    description: "The documents name the limit and its evidence where pi-subagents gives no way to run the hooks"
    requirement: FCH-06
    verification:
      - kind: other
        ref: "the automated check of task 3 in 01-08-PLAN.md"
        status: pass
    human_judgment: false
actuals:
  tokens: 127376
  tasks: 3
  commits: 3
plan_head_before: 1b609a1f6c130d100f796e137e6f5ce615279f49
plan_head_after: c68381b2a668a32bdb26c44cfdfa7499f26c9bdd
duration: 25min
completed: 2026-12-24
status: complete
---

# Phase 01 Plan 08: User documents, research pages and changelog Summary

A user can now read in one table which subagents run plugin hooks. The table also shows where a guard hook does not see a call, and each exception has its reason.

FCH-06 is complete, because this plan is its last carrier. FCH-10 stays open, because plan 09 carries it too.

## What was built

- `docs/hooks-compatibility.md`: a new section "Which children run your hooks" with a table of eleven kinds of child, the four cases that matter for a guard, and the scenarios that prove the rows. The identity, output, observer, fork, gap and difference sections follow it. SAGAP-10 is new.
- `docs/skills-commands-compatibility.md`: a waiting fork's child runs the plugin hooks, its limits are checked before and after them, and only the MCP tools of a plugin stay open there. The old citation of `subagent-child.feature` now names line 899.
- `docs/agents-compatibility.md`: an agent file does not have to list this extension.
- Five research pages and four comparison pages say what the extension does today. What they measured in Claude Code and in pi-subagents did not change.
- `CHANGELOG.md`: one line of 25 words in the unreleased entry.

## Task commits

1. Which subagents run the plugin hooks: `443f8770`
2. The pages about skills, forks and agents, and the changelog: `2f27deac`
3. The subagent research and the comparison pages: `c68381b2`

## Measured runs

Pi 1.9.1, pi-subagents 0.89.2, Node v26.15.1, 2026-12-24. The runs used a copy of the current code, a hermetic home, `PI_OFFLINE=1` and a scripted model on loopback.

| Run | Child | Result |
| --- | --- | --- |
| s1 | foreground, `SubagentStop` waits 2 seconds, then blocks | the block was lost, the child took no second turn, and the call ended as a success |
| s2 | background, the same hook | the block was lost, and the run's state was `complete` |
| s3 | foreground, the hook waits 0.1 seconds | the child got the feedback and ran the hook again with `stop_hook_active: true` |
| n1 | a foreground child that starts a foreground child | each ran its own four events once and named the main session |

## Checks

| Check | Result |
| --- | --- |
| The automated checks of tasks 1, 2 and 3 | exit 0, also after the last commit |
| Relative links, anchors and cited scenario titles and lines of the 13 files | all exist, except four old line citations in the dated report `parity-gaps/hooks.md` |
| `git diff --check` | exit 0 |
| pre-commit hooks for each commit | exit 0. `npm-check` had no build input to check |

After the commit of task 1 its check ran again and passed, and expansion went on. `README.md` and its translations did not change, and no version changed. No unit test or feature file changed, so none ran. `npm run check` did not run here.

## Deviations from Plan

1. The plan calls the lost block "measured", but I found only its driver and no saved result. So I ran it again on the current code (runs s1 to s3).
2. The identity text of the plan and the research differ for a child of a foreground child. The code names the main session, and run n1 shows it, so the documents say that.
3. `docs/hooks-compatibility.md` is also in the commit of task 3, because run n1 replaced a "not verified" there.
4. The ledger file of this plan was left over from an earlier milestone. I set it to the HEAD of this plan's start.
5. `state.advance-plan` cannot read `STATE.md`, so I wrote the position by hand.
6. The start time was not recorded, so the duration is an estimate. The token count is high because mdformat widened whole tables.

No locked decision changed, and no package was installed.

## For the later plans

- The documents already cite SAGAP-10, FGCHILDLIMIT-01 and FGCHILDCOPY-01. Plan 09 must add their backlog entries, or the names lead nowhere.
- The SAGAP-10 entry links to `.planning/upstream/pi-subagents-hook-lifecycle.md`, so that draft must hold the request.
- The runs s1 to s3 give the draft its numbers.
- `docs/research/parity-gaps/subagents.md` lines 137 and 148 still say that hooks fire only in background children. They are a dated analysis outside this plan, so I did not change them.

## Pending decisions

None.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Self-Check: PASSED

The 13 files exist, and the three commits are ancestors of HEAD.
