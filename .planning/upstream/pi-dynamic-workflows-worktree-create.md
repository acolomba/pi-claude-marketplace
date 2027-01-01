# Resolve a workflow agent's worktree through a host callback

Local draft for @quintinshaw/pi-dynamic-workflows 3.15.0. Nothing sent.

A Claude plugin can supply a working folder for an agent that requests isolation. The [live trial](../phases/13-model-message-and-worktree-hooks/13-DYNAMIC-TRIAL.md) reached the agent with a callback in the script arguments. Saving and resuming through a fresh manager lost the function because the arguments pass through JSON.

Please expose an optional host callback at the point where the engine resolves a worktree request, including requests inherited from agent types. It can return an existing directory, leave native creation in place or refuse the request. Keep the callback out of the script's arguments. Save the resulting path and ownership with the launch so a resumed run can keep it without recreating it or removing a folder owned by the plugin.
