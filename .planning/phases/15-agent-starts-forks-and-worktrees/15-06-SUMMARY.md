---
phase: 15-agent-starts-forks-and-worktrees
plan: "06"
requirements-completed: []
---

# Agent discovery, mentions and names

Pi's main session advertises enabled plugin agents when the selected subagent tool belongs to pi-subagents. It reads mentions from the user's input before expansion. The model still receives the entire message and chooses the delegated task. The winning agent files, project trust, installation records and peer settings determine which descriptions it sees. The lookup reuses the existing file scanner. The companion still validates each launch.

A successful single plugin run can bind its label to a run ID in the session. The companion handles steer and resume. Duplicate labels and native IDs stay reserved. A successful resume moves the label to the next ID when the observed source is unique. The peer does not return the source ID separately.

The original prompt assertions failed twice before wiring. The original label run timed out waiting for the resumed agent. The locked adapter run (seed 257518) passed all 245 agent, child and limit scenarios, including both mentions, the trust checks and the resumed reviewer. Ordinary built-in starts await a safe fallback in the companion. PAGT-06 remains open.

## Threat Flags

The prompt contains descriptions from installed agents. Preserve project trust and tool ownership. The session map is ephemeral and refuses ambiguous labels. Prefixes can only be compared to runs observed in this session.
