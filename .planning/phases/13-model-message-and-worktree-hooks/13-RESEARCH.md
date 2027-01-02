# Hook event compatibility

## Claude Code contract

The 2.1.358 ledger rows in `parity/hook-*.json` and the [official hooks reference](https://code.claude.com/docs/en/hooks) agree on the expected effects. The installed 2.1.332 binary predates the pin. The rows carry the per-field source URLs. The following observations were checked on Marbles against Pi 1.11.0.

| Event | Evidence | What the extension can do |
| --- | --- | --- |
| PreModelSwitch | [Session and settings trial](13-MODEL-TRIAL.md) | A marked reverse switch restores the active model when the prior credentials still work. Explicitly saved defaults and history survive. The hook cannot veto a save before it happens. |
| MessageDisplay | [Terminal and model trial](13-MESSAGE-TRIAL.md) | A synchronous transformer sees a block's text. It lacks a stable block identity. A shared mutable partial can advance while a hook waits. Print bypasses the transformer. Replacing a stored message changes model input. |
| WorktreeCreate | [Subagent trial](13-WORKTREE-TRIAL.md) | A direct local launch accepts a different directory. Only change a proven pi-subagents tool after the extension's permission and agent checks. Check the file identity in both locations. The hook owns the directory. |
| Workflow agent | [Launch offer](13-WORKTREE-TRIAL.md) and [dynamic workflow trial](13-DYNAMIC-TRIAL.md) | A changed directory on the launch offer has no effect. A link at an earlier path worked in fixtures. Script callbacks work in a live run but disappear across JSON persistence. Both need review before use. |

The [worktree output contract](https://code.claude.com/docs/en/hooks#worktreecreate-output) distinguishes command stdout from HTTP JSON. A command must succeed and the final nonblank line after terminal formatting is removed names the directory. HTTP supplies the path in the event-specific answer. The path is independent of the continue flag. Normalize relative paths against the hook folder. Reject absolute dot components, links below the project and inaccessible directories.

## Shared registration

This branch starts at 9deb887c after Phase 8. The closed event union, admission and matcher tables, handler types, wire protocol, timeout, async labels, payload inventory, child policy and architecture tests all need the same names. The direct event sits before SubagentStart to keep additions at the tail separate. Review the merged lists with the owners of Phases 9, 10 and 12. Retain each event's matcher and child behavior and count the union once in the enrollment test. The final skill matrix requires all three phases on the same tree.

## Open review

The model decision is first. The terminal trial, workflow launch alternatives and multiple worktree answers follow. No change to Pi or a companion was made. The two companion requests are local drafts only.

## Coordination after the model decision

On origin/main Phase 9 adds PostToolBatch, Interrupt and PermissionRequest. The Phase 10 branch at d015462e also adds FileChanged and InstructionsLoaded. Phase 12 at bc2fd73d has no matching event enrollment yet. Keep PreModelSwitch immediately before PostModelSwitch and WorktreeCreate immediately before SubagentStart. The enrollment count on this base is 17. Recount the actual union when combining it with the later branches. Preserve Phase 9's additional notification name in the same matcher pass. The default timeout row shared with Interrupt still needs evidence on the combined tree.
