# Phase 16: Hooks for a Typed Shell Line - Context

**Gathered:** 2026-12-16
**Status:** Ready for planning (documents only)

<domain>
## Phase Boundary

Record whether Claude Code runs tool hooks for a shell line that the user types with `!`. It does not, so the extension already does the same.

</domain>

<decisions>
## Implementation Decisions

### Decision index

- **D-RG16-01:** a shell line that the user types with `!` runs no hook, as in Claude Code. The extension listens to no `user_bash` event. HEVT-10 closes as parity, with evidence.

### The answer (D-RG16-01; HEVT-10)

- `16-UPSTREAM-PROBE.md`: in the terminal of Claude Code 2.1.348, a typed `!` line runs no `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, or `PreSkillShellCommand` hook. In `-p` and stream-json input, `!ls` is a prompt like any other.
- This extension listens to no `user_bash` event, and it stays so. No code changes.
- HEVT-10 closes as "parity, with evidence".
- One plan: the probe moves to `docs/research/`, and `docs/hooks-compatibility.md` gets a short row. It also names two differences of Pi itself: Pi starts no model reply after a `!` line, and `!!` is a form of Pi's own.
- A guard scenario (a `!` line with a logging `PreToolUse` hook, which does not run) is added only if the harness can type `!` without new machinery. It is a guard, so it is shown red under a mutation.

</decisions>

<canonical_refs>
## Canonical References

- `16-UPSTREAM-PROBE.md`; `docs/hooks-compatibility.md`; `.planning/REQUIREMENTS.md` HEVT-10

</canonical_refs>
