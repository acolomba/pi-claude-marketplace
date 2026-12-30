# pi-subagents: the text `{previous}` disappears from a single task

Local draft for pi-subagents 0.91.0 under [D-RG-02 and D-PO2-02](../PROJECT.md). Nothing sent.

It would unblock a background fork that hands over its task as it is, with no text that works around the replacement.

## What the user sees

In a chain, the task of a step can hold `{previous}`, and pi-subagents puts the output of the step before it there. The background runner does this for a run with one step too. Such a run has no step before it, so that output is empty, and the text `{previous}` disappears from the task with no message.

So a task that explains a template, quotes a file, or holds text that a user saved reaches the child with a hole in it. A foreground child gets the same task complete. The other names, `{task}`, `{chain_dir}`, and `{outputs.x}`, stay in a background task as written.

This extension runs a skill or a command with `context: fork` as a background child. A user's option value goes into that task letter for letter (D-PO2-02). The extension now sends `{prev{previous}ious}` for each `{previous}`, and the runner's one pass turns this text back into `{previous}`. A change of that pass in pi-subagents breaks the workaround. The scenario "A typed skill that forks in the background gives its child a saved value letter for letter, also with the text {previous}" in `features/skill/fork.feature` checks it with a real child.

## Proposed companion contract

- SAGAP-11: leave the task of a background run as it is when the run has one step and no chain gave it an earlier output.
- Keep the replacement for each later step of a chain, and for a step after a parallel group.
- Note the change in the release notes, because a caller that works around it today must then stop.

## Isolated reproduction

Use Pi 1.11.0 and the cached pi-subagents 0.91.0 with a scripted model. Step 3 of the [memory draft](pi-subagents-local-agent-memory.md#isolated-reproduction) gives the isolation.

1. From a probe extension, emit a `spawn` on `subagents:rpc:v1:request` for one agent, with the task `P[{previous}] T[{task}]`.
2. Read the first user message of the child. `{previous}` is gone, and `{task}` stays.
3. Start a structured delegation of the same task, `prompt-template:subagent:request`. Its child reads both names.

The research of 2026-12-26 measured both results through a fork of this extension before the workaround, and not through a separate probe: in a real background child, `P[{previous}]` arrived as `P[]`, and in the child of a waiting fork it stayed.

The code agrees. `src/runs/background/async-execution.js` starts the runner with `placeholder: "{previous}"` for a single run too (line 2095), and `src/runs/background/subagent-runner.js` replaces each occurrence with `ctx.previousOutput` (lines 505 and 506), which starts as an empty text (line 1511).

With the proposed rule, step 2 shows the same text as step 3.
