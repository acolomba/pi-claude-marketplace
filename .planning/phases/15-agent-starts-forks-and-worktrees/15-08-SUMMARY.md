---
phase: 15-agent-starts-forks-and-worktrees
plan: "08"
requirements-completed: []
---

# Parent steps after Bash directory links

A local filesystem probe and a failing owner test reproduced an unrelated denial after a directory link followed by a parent step. Bash now keeps the written path and the physical destination. Only different parent directory identities allow dropping the lexical candidate. A missing or unreadable directory retains both. The unit pairs passed direct coverage and the locked Bash scenario read the expected public text.

## Threat Flags

The file can still change after the check. No Pi file tool changed. Computed shell operands and structured search results remain open.
