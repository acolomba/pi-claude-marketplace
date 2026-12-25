# pi-subagents runtime agent with the name of an agent file

Local draft for pi-subagents 0.89.2 under [D-RG-02 and D-RG6-03](../PROJECT.md). Nothing sent.

It would unblock runtime agents under Claude Code's own names, such as `Explore` and `Plan`.

## What the user sees

An extension can register an agent for the running session, with no file. This extension registers one for each skill that runs in a subagent. Claude Code calls two of its agents `Explore` and `Plan`, and a user can have an agent file with one of these names.

When both exist, no subagent starts any more. Every launch fails with a message about the collision, also the launch of an agent that has nothing to do with it. The registration itself reported success, so the extension that caused this does not learn of it.

To stay clear of this, this extension gives each of its agents a name of its own: Claude Code's name with `-fork-<id>` after it. So the child's prompt shows a name that Claude Code does not have, and the user's settings for the original agent do not apply. The [evidence page](../../docs/research/claude-forked-skills.md#runtime-agents) of this repository has the run.

## Proposed companion contract

- SAGAP-09: when a runtime agent and an agent file share a name or an alias, fail only the launches of that name. Launches of other agents go on.
- Or refuse the registration with a reason. The answer already has the form `{ ok: false, error }`, and pi-subagents uses it for the name of a built-in agent and for the name of another runtime agent. An agent file that appears after the registration still needs the first item.
- In both cases, name the two agents and the shared name in the message, as the message does today.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2, with a scripted model and a probe extension. Step 3 of the [memory draft](pi-subagents-local-agent-memory.md#isolated-reproduction) gives the isolation. The results below are from 2026-12-16.

1. Put an agent file with `name: Explore` into the `agents/` folder of the temporary Pi agent folder.
2. From the probe extension, register a runtime agent named `Explore` through `pi-subagents:runtime-agent-register:v1`. The answer was `ok: true`.
3. Launch the built-in agent `delegate`. The launch failed, and so did every later launch:

   ```text
   Runtime agent 'Explore' collides with configured agent 'Explore' on name or alias 'Explore'.
   ```

The code explains it. The registration compares the name with the built-in agents and the other runtime agents. The comparison with the agent files comes when pi-subagents lists the agents for a launch, and it throws for the whole list (`src/agents/runtime-agent-registry.js`).

With the first item of the contract, step 3 starts `delegate`. With the second, step 2 answers `ok: false` with this reason.
