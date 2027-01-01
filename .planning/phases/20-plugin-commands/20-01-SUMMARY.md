---
phase: 20-plugin-commands
plan: "01"
subsystem: plugins
requirements-completed: []
---

# Catalog selection

Install searches visible catalogs for a bare plugin name. It lists qualified choices on ambiguity. An explicit marketplace goes through user add before the scoped install. Git repositories need a marketplace catalog.

## Verification

See 20-VALIDATION.md for the combined gate. Focused coverage includes install-source, install, install-options and install-catalog.

## Remaining work

PCMD-01 awaits review of repository and scope semantics.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.
