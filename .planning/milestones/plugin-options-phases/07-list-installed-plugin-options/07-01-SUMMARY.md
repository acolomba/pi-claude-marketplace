---
phase: 07-list-installed-plugin-options
plan: "01"
requirements-completed: [OPTCMD-04]
---
# List installed plugin options

Commit `b560d279d` implements D-PO7-01 in three steps.

1. Read all local installations when configure has no arguments. Include disabled plugins and skip those without options. Keep separate lists for distinct sources or schemas.
2. Display marketplace, plugin and option rows with titles and validation reasons. Wrap the existing JSON groups in a plugins array for the overview. Leave single-plugin and save responses unchanged.
3. Update both READMEs, command help, the output reference and schema. Add Pi scenarios and direct tests.

The focused run passed 400 scenarios. The commit hooks and the full merge checks passed, including direct coverage for all 558 pairs. See the verification report for behavioral results.

## Threat Flags

None. The phase uses the existing read path and exposes no values or defaults.
