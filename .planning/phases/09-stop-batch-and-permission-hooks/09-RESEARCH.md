# Pi abort trial

Ran the installed Pi CLI in an isolated HOME with the scripted faux provider, a Bash call followed by a sentinel reply and a tool_result handler calling ctx.abort(). The model log had one call. Pi emitted turn_end for toolUse then aborted, agent_end and agent_settled with aborted true. No agent_before_settle. Print showed the generic abort diagnostic. Use the extension's hook notice transport for the reason and mark the run before aborting. The settled event has no source or cause field. Pi exposes no suspended tool return or resume callback through ToolCallEventResult.
