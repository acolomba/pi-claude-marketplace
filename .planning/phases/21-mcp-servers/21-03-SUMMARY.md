---
phase: 21-mcp-servers
plan: "03"
subsystem: mcp
requirements-completed: [PMCP-06, PMCP-13, PMCP-14]
---

# Server and tool access

47fc61c69 and 98262d27f retain native controls, ignore Claude server lists and preserve the existing warning for tool rules. D-CPL21-08 supersedes D-CPL21-02.

## Verification

The configuration.feature warning scenario passed 11 steps under each client. Commit hooks passed. See 21-VERIFICATION.md for the combined gate.

## Threat Flags

A tool or server denied in Claude Code can run in Pi. Native settings and project trust still apply.
