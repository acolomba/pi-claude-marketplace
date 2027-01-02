---
phase: 12-skill-text-and-its-shell-commands
plan: "06"
subsystem: hooks
requirements-completed: [PHEV-07]
---

# PreSkillShellCommand

Commit f14c3598 adds hook input, shell and command filters, and command, HTTP and MCP tool handling. Prompt and agent handlers block the command. Denial and attempted rewrites replace the command with a reason. A stop cancels the invocation. Typed skills, typed commands and explicit run_plugin_command calls share the checks. A skill's own hooks activate after initial expansion.

## Verification

The commit hook passed. The combined check at 3fa20384 passed with 655 direct coverage records. The nested example test failed before the fix with an unexpected second launch and passed afterward. See 12-VERIFICATION.md for the final gate.

## Threat Flags

A quoted inline example could run despite a veto on its enclosing script. Commit 3fa20384 excludes overlapping matches before dispatch and execution under D-CPL12-06. A hook cannot substitute an unreviewed command.
