---
phase: 05-secrets-in-mcp-servers
part: H
status: complete
commits: 1
commit: ef6d78f4
base: 48e2972bda165681d3fde2fd5543794819b16bbd
---

# Phase 5 review fix H: agent files after the load that removes an entry

After a change by hand, one `/reload` now brings the agents of the plugin in line with a server that lost its entry. While another process holds the lock of the scope, the load names each agent that it could not update.

## Causes

The agent grants step ran only at `session_start`. The load runs later and can still take an entry out of `mcp-adapter.json`. Nothing wrote the agent file again after that, so the agent named the server by an entry that was gone. There are three ways to get there:

1. **A field of the user that no longer applies**, such as `directTools`. The early, silent sync leaves the entry alone, because its removal needs a notice.
2. **Comments in the file.** The early sync leaves the whole file to the load for the same reason.
3. **A held lock.** The early sync and the grants step skip the scope with a debug line only.

Reproduced in real Pi with pi-subagents: without the fix, the launch of `demo:runner` after one `/reload` gives `subagent failed: error`. With it, pi-subagents starts the agent.

## Changes

- `orchestrators/mcp/agent-grants-step.ts`: the new `agentGrantsAfterLoad` runs the same step at the end of the load. All rules of the step stay. It takes no lock and writes nothing when each file is in line. The run at `session_start` stays silent.
- `index.ts` calls it after `runtimeServers.afterLoad` and before the late `SessionStart` hooks.
- `bridges/agents/grant-rewrite.ts`: `outdatedAgents` names the agents that a rewrite would change.
- The new MCP config notice `agent-not-updated` ("Agent not updated.") names the agent, the plugin, and the scope, and says to run `/reload`. It is in the types, the text, the JSON form, the schema, and both reference documents.
- The passages in `docs/mcp-compatibility.md` and `docs/agents-compatibility.md` are correct again. D-MB-03 in `PROJECT.md` has the amendment of 2026-12-28.

## Evidence

- Three new scenarios in `features/mcp-server/agent-grants.feature`: a field of the user, a comment, and a held lock. Each failed with the new call in `index.ts` switched off, and so did the new wiring test in `test/index.test.ts`.
- `secrets`, `saved-options`, `options`, `agent-grants`, `builtin-options`, and `subagent-child`: 178 scenarios passed under the `adapter` profile and 96 under `builtin`, in parts of under two minutes.
- The commit hook (`check:commit`) and `npm run test:integration` passed.
- Not run: `npm run check:merge` as one command, the direct coverage of unstaged pairs, and the rest of the cucumber suite.

## Deviations

- The step runs at the end of every load, not only after the load took an entry out. The check without a lock is cheap, and this also repairs an agent whose first run met a held lock.
- Files outside the named ones: `.planning/codebase/ARCHITECTURE.md` (the load flow), one new step in `features/step_definitions/mcp-server/lifecycle.steps.ts`, and `orchestrators/marketplace/shared.ts` (a switch over the notice kinds).
- In `test/index.test.ts`, two existing load tests changed: one states the extra reads of the context, and one expects one more debug line.

## Remaining limits

- **The server itself can still need a second `/reload`** when pi-mcp-adapter read the old entry before the load removed it. This depends on timing. In the comment case, I saw it in some runs and not in others. The load then shows the existing notice `MCP server name taken.`, which says to run `/reload`. The new scenario first lets the adapter list the tools of the server. It passed in four runs in a row that way, and again in the final run.
- After a change by hand, an agent that loses a grant for a single tool is named by `info` only, as before. No load shows `MCP tools of an agent left out.`

## Questionable decisions

1. **A new notice kind instead of the existing `{lock held}` row.** The row does not name the agent or `/reload`, and it is gone when only the agent file is out of date. Alternative: longer text in that row. Cost to change: medium, because the JSON schema has the new kind.
2. **The notice also covers earlier option values and a switch of the MCP implementation**, because the same step writes them. Its text therefore names both effects. Alternative: a notice only for a lost entry. Cost: low.
3. **The notice does not repeat for a lock that is free again at the end of the load.** The second run repairs the file then, so there is nothing to say.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced. The new notice holds the names of the agent and the plugin only, goes through the credential redaction, and never holds an option value (D-PO1-09).
