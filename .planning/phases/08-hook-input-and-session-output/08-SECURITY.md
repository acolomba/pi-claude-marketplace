---
phase: "08"
slug: hook-input-and-session-output
status: reviewed
asvs_level: 1
created: "2026-12-31"
---

# Hook trust boundaries

## Checks and residual risks

- Session snapshots use an extension-owned user directory and atomic writes. Containment failure omits the scratchpad and leaves the transcript path empty. Closing waits for writes and refuses late callbacks. A crash can leave temporary conversation data from a saved session. An unsaved session or launching parent prevents workspace creation. Tests cover link redirection, malformed paths, closure during writes and distinct child and parent messages.
- File previews require an explicit environment opt-in, a trusted project, the same working folder and a result hook. Local git enumerates paths. The bridge checks containment, excludes links and caps previews. Changes by concurrent processes can appear. Whole-file replacement hunks can include unchanged text.
- Status text and session names use the existing terminal sanitizer. Foreground hooks can send BEL and OSC 0, 1, 2, 9, 99 and 777 to the interactive terminal. Validate all operations before one write, reject embedded controls and allow digit-led OSC 9 only for progress. A temporary widget supplies the terminal and its redraw emits nothing. No direct stream write was introduced.
- An explicit print launch can run the startup message without input. Interactive Pi ignores it. One model turn may use tools. A busy preflight keeps the prompt waiting. Pi still reports idle during some authentication and input interception. A delay there beyond ten seconds can overlap the original input. A failed summary cancels compaction. The resource refresh passes no package sources and respects Pi exclusions and project trust.
- A background launch receives an extension binding only with a compatible runner and matching result hooks. A stale observed stop after reload no longer dispatches. MCP origin metadata grants no tool authority.

The approved limits under D-CPL8-03 constrain the local snapshot. A preview can include unchanged text.
