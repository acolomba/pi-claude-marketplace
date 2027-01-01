# Hook trials

Linux, Node v26.15.1, 2026-12-31. Ran node --import "$PWD/scripts/isolated-pi-home.mjs" tmp/08-draw.ts with a copy of startTuiFixture loading a session_start extension. A setWidget factory requested a redraw, wrote an OSC 2 title and BEL together through tui.terminal.write and returned an empty component. Removing the widget and setting a status rendered the new text. Exit 0, exactly one contiguous sequence. Pi interactive-mode.js setExtensionWidget calls the factory synchronously. The working indicator is absent during some hooks, so use independent setStatus keys to handle overlap and idle periods.

## Session input and async replies

**Upstream contract** (MEDIUM) [CITED: https://code.claude.com/docs/en/hooks#common-input-fields] [CITED: https://code.claude.com/docs/en/hooks#how-async-hooks-execute]. Claude assigns one UUID per prompt. It sends scratchpad_dir when a scratchpad is available. Model, effort and token capacity describe the acting agent on tool and stop events. Async JSON answers reach a later model call and do not wake an idle user session.

**Direct observations.** [VERIFIED: installed Claude Code 2.1.358, loopback probes on 2026-12-31] Both runs used unshare -rn, ip link set lo up, a disposable HOME (project, TMPDIR, CLAUDE_CONFIG_DIR and both plugin cache directories below it), no host credential directory, dummy key, ANTHROPIC_BASE_URL pointing to a loopback HTTP server. claude --version printed 2.1.358 (Claude Code). The command was `claude -p hi --settings "$settings" --model claude-sonnet-4-6 --allowedTools "Bash(echo hi)" --effort high` under a 22-second timeout. Settings registered a command hook appending stdin with cat to its own file on SessionStart, UserPromptSubmit, PreToolUse, PostToolUse, Stop and SessionEnd. The fake SSE server returned Bash echo hi then text done. Both exited 0 and printed done. In the first run the prompt_id dbda8a51-066c-4a50-9ac5-2fe01489752c appeared from submit through SessionEnd, absent at startup. Only PreToolUse, PostToolUse and Stop carried model claude-sonnet-4-6, context_window.context_window_size 200000 and effort.level high. No scratchpad_dir appeared under this invocation. The second run delayed each model reply by one second and added an async UserPromptSubmit command printing {"systemMessage":"ASYNC-SYS","hookSpecificOutput":{"hookEventName":"UserPromptSubmit","additionalContext":"ASYNC-CTX"}}. The model request probes for those two strings printed False False and True True. The second request included both, in that order after the tool result.

**Transcript shape.** [VERIFIED: first probe above] JSONL user and assistant rows have uuid, parentUuid, timestamp, sessionId, cwd, message.role and message.content. User text was "hi". Assistant blocks included {"type":"tool_use","id":"toolu_example","name":"Bash","input":{"command":"echo hi"}} and {"type":"text","text":"done"}. The tool reply appeared under a user message as {"tool_use_id":"toolu_example","type":"tool_result","content":"hi","is_error":false}.

**Pi 1.11.0** [VERIFIED: node_modules/@earendil-works/pi-ai/dist/types.d.ts:409-412] `providerThinkingLevel?: string;` is the actual native model effort. [VERIFIED: node_modules/@earendil-works/pi-coding-agent/dist/core/agent-session.js:525-534,896-903,2040-2097] `this._flushPendingCustomMessages();` follows tool results. The next request reads the projection. Use triggerTurn false in a live run and nextTurn while idle.

**Implementation recommendations.** Use one per-runtime private scratch directory under the user extension tree only on actual dispatch. Store the translated snapshot there, atomically, even in memory-only sessions. Remove it after shutdown, skip unavailable child transcripts and preserve distinct launching and acting sessions. A crashing process may leave the private temporary folder. Never write to the Pi source transcript.

## Event input

Claude Code 2.1.358 matches the project baseline. Read its installed binary and the official Agent SDK 0.3.358 sdk.d.ts from npm, and [hook inputs](https://code.claude.com/docs/en/hooks). High confidence where the types and runtime agree.

- IE-05..08 use only resume/fork, last branch assistant time, TTL or later compaction, and the window of the final request. [CITED: https://code.claude.com/docs/en/hooks#sessionstart-input]
- IE-12..13 map interactive to user, noninteractive to sdk and extension to system. Pi 1.11.0 dist/core/agent-session.js:1829 defaults even print to interactive, so use the mode too. [CITED: Agent SDK 0.3.358 UserPromptSubmitHookInput]
- IE-23 remains under review. A name alone cannot identify the source. Pi 1.11.0 dist/extensions/mcp/config.js:63-109 reads global and trusted project mcp.json. A full project definition replaces user, exposure-only overrides keep user. pi-mcp-adapter 7.0.1 exposes getServerProvenance(overridePath?, cwd) with kind user/project/import (config.ts:2233-2289, types.ts:811-819). It can read multiple outside imports and untrusted files. Keep plugin key resolution and approval separate from display. [CITED: https://code.claude.com/docs/en/hooks#pretooluse-input]
- IE-27..27b pi-subagents 0.91.0 src/runs/foreground/execution.js:1097 adds across requests, so use the final message, and src/runs/background/subagent-runner.js:1714 names output-0.log. [CITED: https://code.claude.com/docs/en/hooks#agent]
- IE-39..40 use status data.asyncSnapshot.runs for session work. Never forward project schedules as session prompts. pi-subagents 0.91.0 src/runs/background/scheduled-runs.js:43-48,488-490,748-753 returns all project schedules and strips ownerSessionFile. Use current session evidence. [CITED: https://code.claude.com/docs/en/hooks#stop-input]
- IE-41..42 use server_error for HTTP 529 and error_details when available. [CITED: https://code.claude.com/docs/en/hooks#stopfailure-input]

## Startup, skill discovery and compaction

The probes ran in the gaps12 checkout with Pi 1.11.0 and Node 26.15.1. They used the Pi SDK, a local faux provider, an in-memory session and fresh folders under tmp. No model service or existing credentials were used. The trace is in tmp/08-trials-evidence.log. Reproduce it from the checkout with

```sh
env -i PATH="$PATH" timeout 60 node tmp/08-trial.mjs start startinput startinputeat skills manualretry overflowretry
```

### Ledger mappings

All three scenarios live in features/hook/session-output.feature. The title scenarios for OH-03 and OH-08 live in session-display.feature.

| ID | Scenario | Pi behavior and limits |
| --- | --- | --- |
| OH-02 | A headless session starts with the hook's message before the user's prompt | In a headless startup, resume or fork, wait until the first user input. Run the first supplied message once, then the original prompt. A load without a prompt stays offline under NFR-5. No automatic first turn in the TUI. |
| OH-05 | A session hook adds a skill and a prompt before the first model call | Request user and trusted project skills and prompts at Pi's next resource discovery. Pi provides no immediate reload from the session event. Late hook activation without resource discovery cannot refresh either list immediately. |
| OH-49 | A compaction follows both the user's instructions and each hook's text | Append each successful plain answer after the user's instructions, separated by newlines. Supply Pi's own summary for that compaction through its model registry. Pi records the usage and retries the overflowing turn. |

### Trial findings

- [CITED: https://code.claude.com/docs/en/hooks#sessionstart-decision-control] The SessionStart fields include `initialUserMessage`, `sessionTitle` and `reloadSkills`.
- [VERIFIED: tmp/08-trial.mjs:21-34,62-66 and tmp/08-trials-evidence.log:1-6] Calling `pi.sendUserMessage('HOOK')` at startup caused the print command to exit 1 with `Agent is already processing. Specify streamingBehavior ('steer' or 'followUp') to queue the message.` Waiting at startup could itself make a model call on load. At the first user input, the nested input ran with source `extension`, settled, and then Pi ran the command-line prompt. The print command exited 0. Handling the nested input without starting a turn produced `["wait","TIMEOUT"]`. The implementation allows 10 seconds for the initial turn to start, then waits for settlement. [ASSUMED] A slower preflight could let both prompts overlap. Pi returns no completion handle from sendUserMessage.
- [VERIFIED: tmp/08-trial.mjs:21-34,65-74 and tmp/08-trials-evidence.log:7] A hook created a skill and prompt after Pi had discovered existing ones. Returning both paths twice from `resources_discover` yielded `["loaded",["before","after"],[],["before","after","skill:before","skill:after"]]`. No duplicate entries or diagnostics appeared. The model saw both expansions.
- [CITED: https://code.claude.com/docs/en/hooks#precompact-output] Successful PreCompact text supplies compaction instructions.
- [VERIFIED: tmp/08-trial.mjs:35-61,70-76 and tmp/08-trials-evidence.log:8-9] Manual calls 3 and 4 both included `USER-FOCUS` and `HOOK-FOCUS` after a simulated transient error. The one compaction recorded 591 tokens. Session usage was 712 + 1097 + 591 = 2400. In the overflow trial the third call overflowed. Calls 4, 5 and 6 carried the hook instructions through the retry and the split turn prefix. Pi emitted `["session_compact","overflow",true,true,1569]` and resumed with call 7. Total usage was 5305. No extra appendUsage call is needed.
- [ASSUMED] Pi's private retry progress UI, provider customization and model routing may differ for an extension-supplied summary. A failed compaction cancels instead of risking a second full request that omits the hook output. The hook stdout truncation marker wording is inferred. Initial messages use the existing saved-output cap.

## Print mode without a prompt

On 2027-01-01, Claude Code 2.1.358 ran with an isolated user SessionStart command hook and a loopback Messages endpoint. With just `claude -p`, initialUserMessage caused one request and exit 0 both with a silent TTY and with stdin at EOF. An empty hook response on the same TTY gave a missing-input error, exit 1 and zero requests. With a prompt argument and initialUserMessage the endpoint saw the hook's user message on turn one and the prompt on turn two. This establishes that waiting for input in Pi would diverge for print mode with no prompt.

Interactive control on the same version, 2027-01-01. Two isolated tmux launches ran the SessionStart hook but left the input blank. Neither sent a model request during the ten-second idle period or while typing. After Enter the submitted prompt was the first user message. The repeat checked all three request bodies and found no initialUserMessage marker anywhere.

The Claude Code 2.1.358 control used isolated Git repositories, bashEditDiffEnabled, a loopback tool response that appended a line, and a PostToolUse recorder. The recorded diff included three context lines and the addition for a 100,000-byte file and for a 10,000-byte file among 10,001 tracked files. This disproves both local limits as upstream thresholds. Evidence in tmp/08-claude-diff.py and tmp/08-claude-diff2.log.
