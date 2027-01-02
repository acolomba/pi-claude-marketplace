---
phase: 12-skill-text-and-its-shell-commands
plan: "07"
subsystem: skills
requirements-completed: [PSKL-05]
---

# Deeper reasoning in plugin text

D-CPL12-02 supersedes the proposed effort override. A standalone ultrathink in an installed body adds one instruction to the expanded text unless CLAUDE_CODE_DISABLE_ULTRATHINK=1. Ordinary prompts and passive reads use their existing paths.

## Verification

bc2fd73d passed the commit hook, npm run check:merge and 130 focused scenarios. See 12-VERIFICATION.md for the commands, environment and final results.

## Threat Flags

The extension checks the raw author text. Arguments, attached files and shell output cannot introduce the trigger. Pi effort remains unchanged.
