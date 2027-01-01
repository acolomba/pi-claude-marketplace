---
phase: 20-plugin-commands
plan: "01"
subsystem: plugins
requirements-completed: [PCMD-01]
---

# Qualified installs

D-CPL20-01 keeps the existing install syntax. Add a marketplace separately and supply the qualified plugin name. Review removed the proposed bare-name search, direct Git install and combined marketplace add. The install handler, ledger, option parser and install scenarios match the phase base.

## Verification

See the final review results in 20-VALIDATION.md and the evidence in 20-VERIFICATION.md.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
