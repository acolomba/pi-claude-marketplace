---
phase: 20-plugin-commands
plan: "02"
subsystem: plugins
requirements-completed: [PCMD-02, PCMD-03]
---

# Inventory and bulk disable

Use `list --enabled` or `list --disabled` for installed plugins. Use `disable --all` without a name, scope or layer. D-CPL20-02 and D-CPL20-09 defer command-level JSON and disk usage separately. Pi keeps its existing JSON and RPC entries. D-CPL20-03 and D-CPL20-08 exclude stats, manage and errors.

## Verification

See the final review results in 20-VALIDATION.md and the evidence in 20-VERIFICATION.md.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
