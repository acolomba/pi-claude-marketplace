---
phase: 23-monitors-and-channels
plan: "02"
subsystem: mcp
requirements-completed: [PKND-04]
---

# Incoming plugin messages

Commit 60c94c3e8 adds the user plugin setting `allowChannels`. An approved plugin can start a Pi follow-up turn through pi-mcp-adapter. Both clients support tools and channel options. Pi's built-in client exposes no notification observer. The extension leaves that connection to Pi. PMCP-03 remains deferred.

## Verification

The adapter and built-in profiles of features/mcp-server/channels.feature failed all four scenarios on ee9513fdc. The implementation passed three adapter scenarios with 44 steps and one built-in scenario with 17 steps. Offline Pi trials covered both extension load orders. The commit hook passed. See 23-VERIFICATION.md for the phase gate.

## Threat Flags

A saved grant persists across sessions. Sender pairing remains the server's responsibility. Only an enabled user installation with a proven server owner can use a grant. Project files cannot authorize messages. See 23-REVIEW.md for the additional ownership and cleanup tests. Remote text enters the session as external data and can influence the model. There is no remote permission relay.
