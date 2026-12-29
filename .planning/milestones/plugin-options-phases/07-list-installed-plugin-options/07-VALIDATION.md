---
phase: 07-list-installed-plugin-options
status: validated
nyquist_compliant: true
wave_0_complete: true
---
# OPTCMD-04 validation

| Task | Observable result | Automated coverage |
| --- | --- | --- |
| 07-01-1 | Bare configure includes disabled plugins with options across marketplaces and scopes | options.feature, shared-scope-roots.feature, handler and reader tests |
| 07-01-2 | Hierarchy, title and invalid reason appear without values | options.feature, notification tests, wire-schema and json-output-docs tests |
| 07-01-3 | Targeted reads and writes, help and completion still work | configure.feature, help.feature, command-completion.feature, usage-errors.feature |

The bare command failed before implementation. All 400 scenarios from the seven focused feature files passed after implementation.
