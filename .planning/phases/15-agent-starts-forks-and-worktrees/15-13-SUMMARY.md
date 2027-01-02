---
phase: 15-agent-starts-forks-and-worktrees
plan: "13"
requirements-completed: []
---

# Native command ordering and staged skill reads

The extension requests sequential execution on its own command tool. Pi orders the top-level batch, including calls before the command. The regression checks both writes and the complete results. The built-in reader stays unchanged. FM-02 remains open for parallel skill reads.

The red run on c3b7c71a allowed the later write in both fixtures (seed 222724). The focused adapter run passed 169 scenarios and 2,511 steps (seed 84854), including the command regression, three temporary controls, command settings, skill hooks and limits, and post-tool batch hooks. Broader coverage belongs to the full gate. The independent review confirmed the public API boundary and identified the separate nested-call scope, which the guide now explains.

## Threat Flags

None outside the plan's threat model. A parallel batch that only reads the skill can still run a later tool before the new limits or hooks protect it.
