# Model, message, and worktree hooks

<decisions>
Run the three real trials first. Stay on features/gaps17 on Marbles and use the installed Pi API and companion packages unchanged. Ask before proposing a change to Pi behavior. Use the existing event vocabulary, handler dispatch and skill overlay. Keep Phase 9, 10 and 12 event entries intact when coordinating shared tables. Hold the final skill matrix for those branches and Phase 12. Keep the shared roadmap cursor where it is during independent work.
</decisions>

The [Claude Code hooks reference](https://code.claude.com/docs/en/hooks) and the 2.1.358 rows in parity/hook-*.json agree on the three contracts. Confidence is high for the fields and outcomes. The local Claude executable is older. Use the ledger as the version pin.

- PreModelSwitch evaluates matching hooks together before selection. Deny, block or exit 2 cancels the switch. An ask decision requires confirmation. Pi reports selection afterwards.
- MessageDisplay changes only the displayed delta. The transcript and model retain the original. A display hook cannot stop a response.
- WorktreeCreate replaces native creation. A command prints the path on its last line. HTTP returns hookSpecificOutput.worktreePath. A failure or missing path stops creation. The hook owns the folder. WorktreeRemove for a session stays outside this scope.

See 01-GAP-REVIEW.md section 6 for workflow alternatives. No new file roots or network permissions are authorized.
