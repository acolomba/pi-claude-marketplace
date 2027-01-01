---
phase: 16-output-styles-and-the-main-agent
plan: "02"
requirements-completed: [PAGT-07]
---

# Keep plugin agents as subagents

The maintainer declined both the startup flag and plugin defaults under D-CPL16-01. Commits `f6252378f` and `431cb265b` supersede the original plan. The extension ignores the deprecated agent key at both locations without requiring a partial install. Installed agent definitions remain available through pi-subagents.

The new main-session examples failed against the version that applied defaults and passed after their removal. See [acceptance evidence](16-UAT.md).

## Threat Flags

A plugin agent can no longer replace the main session's instructions, model or tool limits. Existing subagent grants and shared gateway checks still apply.
