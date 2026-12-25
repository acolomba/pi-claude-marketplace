# Requirements Archive: foreground-child-hooks Foreground Child Hooks

**Archived:** 2026-12-25
**Status:** Completed in PR #391

For current requirements, see `.planning/REQUIREMENTS.md`.

---

# Requirements: Foreground Child Hooks

**Milestone:** foreground-child-hooks

**Defined:** 2026-12-24

A foreground child is a subagent that runs inside Pi's own process while the
main session waits for it. Today it runs no plugin hook, so a plugin's
`PreToolUse` guard does not see its tool calls. Claude Code runs those hooks.
The maintainer decided that this work ships with `features/runtime-gaps`
(D-RG17-16). It builds FGCHILDHOOK-01 and this project's part of SAGAP-01.

## Milestone Requirements

### Tool hooks

- [x] **FCH-01**: A plugin's `PreToolUse` hook sees each tool call of a foreground child, with the child's `agent_id` and `agent_type`, before the tool runs. It can block the call or change its input.
- [x] **FCH-02**: `PostToolUse` and `PostToolUseFailure` hooks see the results of those calls, with the same identity, and their feedback reaches the child.

### Start and end hooks

- [x] **FCH-03**: The added context of a `SubagentStart` hook reaches a foreground child before its first model request.
- [x] **FCH-04**: A `SubagentStop` hook that blocks keeps a foreground child running with its reason, under the same limit of 8 continuations as `Stop`.
- [x] **FCH-05**: Each start, end and failure event of a child runs once. The main session goes on observing a child that does not run its own hooks.

### Which children

- [x] **FCH-06**: The hooks run in a waiting fork, in a child of a plugin's agent and in an in-process child of a workflow. For an agent that no plugin installed, they run too where pi-subagents gives this extension a way. Where it gives none, the documents name the limit and its evidence.

### Safety

- [x] **FCH-07**: Tool limits still hold in a waiting fork and still refuse every call when they cannot be read. A failure in the hooks code never ends the child or Pi and never lifts a limit.
- [x] **FCH-08**: A foreground child changes no state of the main session: its environment variables, its hook state, its process tables and its session files. Project trust and shared scope roots decide which hooks run, as in the main session.
- [x] **FCH-09**: An agent hook's own child runs no plugin hook, so a hook cannot start itself again.

### Documents

- [x] **FCH-10**: The hooks and agents documents, the changelog and the drafts for pi-subagents describe the new behavior and the limits that remain.

## Verification

Each requirement that a user can see needs a cucumber scenario with a real
pi-subagents child that fails without the change. The full gate passes on the
final tree.

## Future Requirements

- A plugin's MCP tools inside a foreground child. No way for them is proved.

## Out of Scope

- A change to pi-subagents, or anything sent to it (D-RG-02).
- Agent hooks inside a child. D-RG13-04 keeps them in the main session.
- `isolation: worktree` of a plugin agent (AGTWORKTREE-01).

## Traceability

| Requirement | Phase   | Status  |
| ----------- | ------- | ------- |
| FCH-01      | Phase 1 | Complete |
| FCH-02      | Phase 1 | Complete |
| FCH-03      | Phase 1 | Complete |
| FCH-04      | Phase 1 | Complete |
| FCH-05      | Phase 1 | Complete |
| FCH-06      | Phase 1 | Complete |
| FCH-07      | Phase 1 | Complete |
| FCH-08      | Phase 1 | Complete |
| FCH-09      | Phase 1 | Complete |
| FCH-10      | Phase 1 | Complete |
