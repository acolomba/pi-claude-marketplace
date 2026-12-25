# pi-subagents child lifecycle events

Local draft for pi-subagents 0.89.2 under [D-RG-02, D-RG4-03, D-RG4-04 and D-FCH-04](../PROJECT.md). Nothing sent.

It would unblock the child's id in the answer of a background launch. For a child that does not run its own hooks, it would also unblock an end event in every workflow, both subagent events of a foreground delegation, and an end event after a move to the background.

## What the user sees

Claude Code runs a plugin's `SubagentStart` and `SubagentStop` hooks for each subagent, and `StopFailure` for one that fails. The stop hook gets the subagent's last message. A background child of pi-subagents loads this extension and runs these hooks itself. Since 2026-12-24 a child in Pi's own process runs them itself too, through pi-subagents' required child extensions (D-FCH-01, D-FCH-04). That includes a child of a workflow and a child that moves to the background while it runs. It also includes the child of another extension's delegation, which was read in the code and not run.

The events are still needed for a child in Pi's own process that does not run its own hooks: one under a capability ceiling that denies extensions, one whose agent file lists this whole extension, one that a background child starts in its own process, and one in which the hooks could not start. The main session must learn of such a child from what pi-subagents reports. The first, the second and the fourth item below are about such a child only.

- When an observed child of a workflow ends, the update that shows it holds no text and no error. This extension reads both from the end of the child's session file. A child whose end no update shows, and that the workflow's result does not name, runs no stop hook.
- When another extension starts such a child through a foreground delegation, neither hook runs, because no event names its session.
- When the model starts a background child, a plugin's `PostToolUse` hook does not learn which child it is. Claude Code gives the id there.
- When an observed foreground child moves to the background, no stop hook runs for it. pi-subagents has an event for this end, but its documents do not name it, and this extension does not listen to it.

The [measured behavior of both programs](../../docs/research/claude-subagent-hooks.md) is recorded in this repository.

## Proposed companion contract

- SAGAP-02: emit one end event on `pi.events` for each child of a workflow. Give it the workflow's run id, the child's key, the agent, the end state, the session file, the final text and the error. In 0.89.2, `subagent:child-status` tells that a child of a background workflow started or was stopped, and not that it completed or failed. The `subagent:async-complete` of a child that its workflow awaits has no text and no session file.
- SAGAP-04: put the agent's name and the child's session file into the events of a delegation. `prompt-template:subagent:started` holds only the three ids of the request. The updates add the run id, and the response also adds the agent. None of them names the session file.
- SAGAP-05: put the child's session id into the launch result and into `subagent:async-started`. Both hold the run id. The session file of a running child is in `steps[0].sessionFile` of the run's `status.json`, but the launch result comes earlier than that. If the id is not known at launch, an id that pi-subagents promises to use for the child also works.
- SAGAP-06: document the end event of a foreground child that moved to the background. In 0.89.2, the code emits `subagent:foreground-complete` with the run id, the agent, the end state, the session file and one summary text. Keep the final text and the error in separate fields, and add the id of the tool call that started the child. The documents of 0.91.0 name the event, so only the fields remain to ask for.

pi-subagents 0.90.0 announces the start and the end of a foreground single run with `task:subagent:lifecycle`. This was read in its release notes and its commit on 2026-12-12, and not run. The event does not cover the children of a chain or a parallel run, and it holds no session file and no last message. So it does not answer the items above.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2, with a scripted model and a probe extension that writes down each event. Step 3 of the [memory draft](pi-subagents-local-agent-memory.md#isolated-reproduction) gives the isolation: a network namespace of its own, a clean environment, and a temporary home and Pi agent folder.

For steps 1, 2 and 4, a session with a `denyExtensions` ceiling shows the user's side, because its children do not run their own hooks.

1. SAGAP-02, run on 2026-12-16. Start a foreground workflow with two children that run in Pi's own process, first as a two-step `chain` with workflow scripts disabled, then as `parallel`. Run each form twice: once with every child answering, and once with HTTP 400 for the first child. In all four runs, the row of each child that ran turned `completed` or `failed` in an update of the outer call. That row held `childId`, `state`, `runId` and `sessionFile`, and no text, error or agent. When the first child failed, the workflow's result had an empty `details`, so it named no child.
2. SAGAP-04, not run. The fields come from `src/api/delegation.d.ts`. To see them, emit `prompt-template:subagent:request` and write down the start event, the updates and the response.
3. SAGAP-05, not run for this draft. The fields come from `src/runs/background/async-execution.js`. To see them, start one background child and write down the tool result and `subagent:async-started`.
4. SAGAP-06, not run. The event comes from `src/runs/foreground/subagent-executor.js`, and no page under `docs/` names it. To see it, start a slow foreground child, move it to the background with `/subagents-detach`, and write down what follows on `pi.events`.

With the proposed contract, each step names the child's session. Steps 1 and 4 also give the last text or the error with no read of the session file.
