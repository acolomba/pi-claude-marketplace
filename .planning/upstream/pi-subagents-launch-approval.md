# pi-subagents launch approval for every child

Local draft for pi-subagents 0.89.2 under [D-RG-02, D-RG4-02 and D-FCH-01](../PROJECT.md). Nothing sent.

It would unblock a plugin's `PreToolUse` hook on `Agent` for every child that pi-subagents starts.

## What the user sees

A Claude Code plugin can guard subagents with a `PreToolUse` hook on `Agent`. The hook can refuse a subagent or change its task. When the model starts a subagent in Claude Code, it calls that tool, so the guard sees the start.

pi-subagents makes a `subagent_launch` tool call before it starts a child of a workflow, and this extension runs the guard on that call. Three kinds of start make no such call, so the guard neither sees the child nor stops it. The user gets no message about it. The child's own tool calls are another matter. In a background child and in most children in Pi's own process, the plugin's hooks now see each call (D-FCH-01), so a guard on `Bash` works there. But no guard can refuse the start of the child or change its task.

- A workflow that a background child starts. The runner's children do not register `subagent_launch`.
- A child of a workflow, `tasks` or `chain` when the session has a tool list without `subagent_launch`. A user who writes `--tools read,bash,subagent` turns the guard off for these children without knowing it. The remedy is to add `subagent_launch` to the list.
- A start with no tool call behind it: a schedule, an automatic resume, RPC, `/run`, `/prompt-workflow` or a delegation. The tool list does not help here.

The document `docs/workflows.md` of pi-subagents names most of these limits. A single `subagent` call of the model keeps its guard in every case. The [evidence page](../../docs/research/claude-subagent-hooks.md#the-workflow-approval) of this repository has the details.

## Proposed companion contract

- SAGAP-03: when a workflow runs inside a background child, make the same approval call in that child's session. An extension that the child loaded can then refuse the start or change the task, as it can in the main session.
- SAGAP-07: when a start has no tool call behind it, or the session's tools leave `subagent_launch` out, offer the start in another way. One way is an approval event on `pi.events` with the fields of `subagent_launch`. A handler can refuse with a reason or change the task, and pi-subagents waits for the answer before it starts the child.
- Offer each start once. A start that already made the `subagent_launch` call does not need the event too.
- Give a refused start the same result in every case: the child does not start, and the caller reads the reason.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2, with a scripted model and a probe extension whose `tool_call` handler writes down and refuses each `subagent_launch`. Step 3 of the [memory draft](pi-subagents-local-agent-memory.md#isolated-reproduction) gives the isolation.

1. The case that works. Start a workflow in the main session with `subagent_launch` in the tool list. The handler sees each child and can stop it. The scenarios of `features/hook/agent-tool.feature` in this repository show this with a plugin's hook, for a workflow, `tasks` and `chain`.
2. SAGAP-07, read in the code and not run. Start the same workflow with `--tools read,bash,subagent`. `approveWorkflowChildLaunch` in `src/extension/subagent-launch-tool.js` returns with no tool call when the session's tools do not hold `subagent_launch`.
3. SAGAP-07, read in the code and the documents and not run. Start a workflow through RPC `spawn`. The same function returns with no tool call, because the context has no `executeTool`. Start a single child through RPC `spawn` too. It makes no `subagent` call that a handler could see.
4. SAGAP-03, read in the code and the documents and not run. Let a background child that may start subagents run a workflow. `docs/workflows.md` says that children do not register `subagent_launch`.

With the proposed contract, the handler sees each child of steps 2 to 4 before it starts, and its refusal stops the child.
