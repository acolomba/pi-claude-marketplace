---
phase: 20-plugin-commands
plan: "03"
subsystem: plugins
requirements-completed: [PCMD-07]
---

# Project overrides

A trusted project can hide a user plugin without changing its installation. Discovery and the combined list use the effective state. Restoration checks required dependencies and preserves unrelated settings. Under D-CPL20-07 other extensions can still read shared agents, saved workflows and persistent MCP entries.

## Verification

See the final review results in 20-VALIDATION.md and the evidence in 20-VERIFICATION.md.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
