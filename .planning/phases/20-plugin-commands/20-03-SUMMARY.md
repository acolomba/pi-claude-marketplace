---
phase: 20-plugin-commands
plan: "03"
subsystem: plugins
requirements-completed: []
---

# Project overrides

A trusted project can hide a user plugin without changing its installation. Discovery and the combined list use the effective state. Restoration checks required dependencies and preserves unrelated settings.

## Verification

See 20-VALIDATION.md for the combined gate. Focused coverage includes enable, disable, apply, project-disables and config-merge.

## Remaining work

PCMD-07 cannot mask shared files that other extensions load independently.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
