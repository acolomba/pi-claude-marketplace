---
phase: 16-output-styles-and-the-main-agent
plan: "01"
requirements-completed: []
requirements-deferred: [PKND-01, PKND-02]
---

# Output styles

**Superseded by D-CPL16-02.** The maintainer deferred both requirements to OUTSTYLE-01. The implementation described below was removed.

Capture the ordered styles at install and update. The style handler reads enabled plugins and saves the user preference through the existing config lock. Forced styles send an install diagnostic and override the choice until disabled.

A real headless Pi session exercised the command, forced replacement, disabling and clearing. The ExtensionRunner smoke also preserved project context and custom roles. The output-styles feature covers the same paths.

The shared implementation commit `736a51827` passed the commit hook on Node v26.15.1. This includes static checks, unpaired tests and direct coverage. The phase verification records the combined gate separately.

## Threat Flags

A plugin can change the main role while enabled. The force notice and trusted project check cover this planned input. No new write root.
