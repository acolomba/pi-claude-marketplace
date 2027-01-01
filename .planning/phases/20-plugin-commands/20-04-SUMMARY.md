---
phase: 20-plugin-commands
plan: "04"
subsystem: plugins
requirements-completed: [PCMD-04, PCMD-05, PCMD-06]
---

# Explicit reload and headless startup

D-CPL20-04 excludes authoring commands. D-CPL20-05 keeps `Reload now` and `/reload`. Under D-CPL20-06 synchronous headless startup still requires autoapply consent. The deadline cancels marketplace transfers and waits for cleanup. Later apply can retry pending sources. DISABLE_UPDATES still suppresses background plugin updates and allows explicit updates.

## Verification

See the final review results in 20-VALIDATION.md and the evidence in 20-VERIFICATION.md.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
