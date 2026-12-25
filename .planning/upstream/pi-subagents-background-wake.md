# pi-subagents background start without a wake

Local draft for pi-subagents 0.89.2 under [D-RG-02, D-RG6-02 and D-FCH-03](../PROJECT.md). Nothing sent.

It would unblock a forked skill that waits for its child in a runner process, where the plugin's MCP tools work, as in Claude Code.

## What the user sees

In Claude Code, a skill with `context: fork` runs in a subagent. With `background: false`, the main session waits for the result, and the plugin's hooks and MCP tools work inside the subagent.

pi-subagents has two ways to start such a child from an extension, and each one lacks a part:

- A structured delegation waits for the child. But the child runs in Pi's own process and loads no ambient extension, so the plugin's MCP tools are missing there. The plugin's hooks do run in it since 2026-12-24 (D-FCH-03). This extension uses the delegation for a waiting skill.
- An RPC `spawn` starts the child in a runner process, where the extensions load. But at the end pi-subagents always sends its completion notice, and that notice starts a turn of the model. A caller that waited for the child already has the result, so the turn is unwanted.

The [measured behavior of both programs](../../docs/research/claude-forked-skills.md#two-lanes) is recorded in this repository.

## Proposed companion contract

- SAGAP-08: accept an option of RPC `spawn`, such as `notify: false`. With it, pi-subagents delivers no completion notice and starts no turn for that run. This also holds for a run that fails or is stopped.
- Still emit `subagent:async-complete` for the run, with its result, so that the caller can wait for it. Keep the result readable through `status`.
- Name the option in the answer of the RPC `ping`, so that a caller can tell a version that supports it from one that does not. An unknown option can go unnoticed today: `spawn` ignored `extensionBindings` under `options` with no error.
- Without the option, everything stays as it is.

pi-subagents already leaves the notice out for one kind of run. When a workflow awaits a background child, `subagent:async-complete` has `awaitedByWorkflow: true`, and no notice follows. The request is the same choice for a caller outside a workflow.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2, with a scripted model and a probe extension that writes down each model call and each event. Step 3 of the [memory draft](pi-subagents-local-agent-memory.md#isolated-reproduction) gives the isolation. The results below are from 2026-12-16.

1. From the probe extension, emit a `spawn` on `subagents:rpc:v1:request` for one agent. The answer came after 17 to 101 ms.
2. Wait for `subagent:async-complete`. It came 0.3 to 0.4 seconds after the child's last model call.
3. The parent then got a `subagent-notify` message with the child's text, and the main model ran a turn for it. No option of the request and no field of the notice turned that off. The code agrees: a completion without `triggerTurn: false` starts a turn (`src/runs/background/notify.js`), and the documented parameters of `spawn` do not include this field.
4. Compare with a structured delegation, `prompt-template:subagent:request`. An `input` handler, a tool and a `tool_result` handler could each wait for it, and the main model ran no turn.

With the proposed option, step 3 shows no message and no turn.
