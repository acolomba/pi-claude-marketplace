---
phase: 15-agent-starts-forks-and-worktrees
plan: "05"
requirements-completed: []
---

# Literal Bash paths

The existing shell lexer supplies command and redirect boundaries. The deny judge checks literal inputs to cat, head and tail, outputs of tee and common redirections against Read or Edit rules before and after hooks. The parser never runs shell code. Dynamic paths, sed, nested scripts, multiple heredocs and other unsupported syntax remain open. File access through Bash is not fully mediated.

On Node 24.15.0 all three new scenarios failed before integration (seed 322164). The parser and judge passed direct coverage. Review added tests for a parent step after a directory link and for tee writing a literal dash. The namespace proxy regression also failed before its fix. The combined locked run passed all 165 adapter scenarios and 10 builtin scenarios.

## Threat Flags

An unrecognized command can still reach a file. The physical lookup checks the path before Pi opens it and cannot prevent a later link change. No Pi tools were replaced.
