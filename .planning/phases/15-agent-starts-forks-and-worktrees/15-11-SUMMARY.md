---
phase: 15-agent-starts-forks-and-worktrees
plan: "11"
requirements-completed: []
---

# Worktree defaults for direct local calls

D-CPL15-02 amends D-RG15-04. The converter records an exact worktree declaration in the generated agent file. The final worktree handler checks the installed file and local placement after the earlier tool checks. An explicit setting wins. A synchronous creator can select a folder. Otherwise pi-subagents owns worktree creation and cleanup.

All three focused scenarios failed before the change (seed 374519) and passed afterward (seed 687157). The fallback scenario writes a draft inside a linked checkout and asserts that the original checkout has no draft. The hook scenario checks the child directory and request count. The third scenario checks that the recognized field no longer produces a warning. Broader focused runs passed 203 adapter scenarios and 16 builtin scenarios (seeds 214170 and 98560).

PAGT-08 remains open for unsupported launch paths and differences in clean checkout, base revision and patch retention. Workflows retain their own isolation handling.

## Threat Flags

None outside the plan's threat model. Identity and machine checks precede placement. An invalid synchronous creator blocks launch. A hook can supply an existing folder, so the hook author remains responsible for its isolation.
