---
phase: 15-agent-starts-forks-and-worktrees
plan: "10"
requirements-completed: []
---

# Parent limits in a hook-selected folder

Merge dda4bf293 integrates the Phase 13 hook registrations with the saved parent limit snapshot. A direct foreground call explicitly requests a worktree. The hook selects review, where the child reads notes and gets a refusal for ../private/key. The parent's rule stays anchored at the original project. No default isolation change was made.

The locked adapter run passed six scenarios and 103 steps under seed 754639 (tmp/focus10.log). The full merge check and full suite are recorded in 15-VALIDATION.md.

## Threat Flags

None outside the plan's threat model. This test covers a linked foreground session only. A missing parent link or a separate process without the snapshot remains outside this guarantee.
