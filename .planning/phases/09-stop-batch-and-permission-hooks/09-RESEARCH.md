# Pi abort trial

Ran the installed Pi CLI in an isolated HOME with the scripted faux provider, a Bash call followed by a sentinel reply and a tool_result handler calling ctx.abort(). The model log had one call. Pi emitted turn_end for toolUse then aborted, agent_end and agent_settled with aborted true. No agent_before_settle. Print showed the generic abort diagnostic. Use the extension's hook notice transport for the reason and mark the run before aborting. The settled event has no source or cause field. Pi exposes no suspended tool return or resume callback through ToolCallEventResult.

## Child and proxy trials

On pi-subagents 0.91.0, registerPermissionGate in src/runs/shared/subagent-prompt-runtime.js returned an identical block for a static denial and a watchdog denial with the same text. No public event identified the source. The audit file truncates previews and lacks a call ID. Do not infer PermissionDenied from text.

Pi awaits message_end before the companion starts its one-second final drain. Foreground and background children both continued after two-second checks there. The checks ran once per answer. A later extension could still request a continuation. A child of a background agent received its Bash denial and the feedback on successful and failed calls. The companion omits its structured delegation channels in background processes. Agent checks use the main session's guarded channel where available.

With pi-mcp-adapter 7.0.1 and direct tools disabled, the existing proxy bridge ran before, after and on failure. The stub saw no call after a block. The adapter asks its broker before checking grants and settings. A request alone gives no evidence of a pending dialog.
