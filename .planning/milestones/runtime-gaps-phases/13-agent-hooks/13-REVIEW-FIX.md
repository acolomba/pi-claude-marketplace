---
phase: 13-agent-hooks
fixed_at: 2026-12-22T17:30:00Z
review_path: .planning/phases/13-agent-hooks/13-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 13: Code Review Fix Report

One commit, `82e663e9`, holds the first three fixes. Its title names only WR-02, because a git index lock stopped the first of two planned commits and its staged files went into the second. The commit hook, `npm run check:commit` included, passed on all five files.

## Fixed

### CR-01: A skill's `once` agent hook drops a refusal from a check that is still running

`modelRegistered` in `bridges/hooks/dispatch.ts` now asks the skill's share, not the live bucket, whether a skill's hook still stands. Prompt hooks already followed this rule. A dropped plugin, a new start of the skill, a reload and a trust change still end the check.

The new scenario "A check that a skill runs once still refuses the second replacement of an edit" in `features/hook/agent-install.feature` runs two real children. Before the fix, the approval cancelled the check that would refuse. Two unit tests in `dispatch.test.ts` cover the spent hook and the dropped skill.

### WR-02: An update can lose the `{requires pi-subagents}` marker of a skill's agent hook

When the skills commit fails and the new version staged a skill with an agent check, the record now sets `skillAgentHook`. This follows the rule of `forkCount`: a marker too many is harmless. One unit test expected the opposite and was changed.

### IN-01: The slot comment was wrong for agent checks

The comment above `modelSlots` now says that a cancelled agent check holds its slot for the rest of the event.

### WR-01: An agent hook on `SubagentStop` installs as supported but never runs

The maintainer decided on 2026-12-22 that such a plugin needs `--partial`. `classifyHandler` now returns `not-yet` for this pair, so the bridge drops the hook. A new row of "Only runnable declarations require the companion" in `features/hook/agent-install.feature` covers it. The scenario "Watching a finished child sends no agent request" is removed, because its hook no longer installs. D-RG13-04 holds the amendment. The new row also showed that `info` asked for pi-subagents because of a hook that was never staged. `needsPiSubagents` now ignores such entries.
