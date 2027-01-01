---
phase: 12-skill-text-and-its-shell-commands
plan: "02"
subsystem: skills
provides: [shell execution setting, private output previews]
requirements-completed: []
---

# Shell controls and long results

Typed invocations read disableSkillShellExecution with current project trust. Disabled spans stay inert. Successful output over 30,000 characters gets a bounded preview and a file under the owning scope. The hook output sweep handles retention.

## Verification

Commit fdc5b5fa passed the commit hook, focused scenarios and full check on Node 24.15.0. See 12-VERIFICATION.md for scope and remaining gaps.

## Threat Flags

Saved output can contain secrets. Atomic writes set mode 0600. Tests cover linked parents, a failed save, escaped preview length and changes to project trust.
