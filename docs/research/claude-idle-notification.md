# Claude Code idle notification -- evidence

This file records what Claude Code does when a session stays idle after a turn, and what Pi 1.9.1 gives an extension to do the same. About 60 seconds after a turn ends, Claude Code runs the `Notification` hooks whose matcher fires on the type `idle_prompt`, once, unless you typed or a background agent still runs. Pi raises no idle event and no notification of its own. So the extension times the idle itself, from the end of a run (`agent_settled`), and cancels the wait on your first key. The extension follows it in `extensions/pi-claude-marketplace/bridges/hooks/idle-clock.ts` (the clock), `extensions/pi-claude-marketplace/bridges/hooks/terminal-key.ts` (what counts as a key), `extensions/pi-claude-marketplace/bridges/hooks/idle-notification.ts` (the Pi events, the delay, and the run of the hooks), and `extensions/pi-claude-marketplace/platform/subagent-bus.ts` (the background runs of pi-subagents) (HEVT-09, D-RG9-01 to D-RG9-04). The compatibility rules are in [`docs/hooks-compatibility.md`](../hooks-compatibility.md#notification).

## Source

- Claude Code version: 2.1.348, the installed command-line tool, for the probe, on 2026-12-16.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1 and `@earendil-works/pi-tui` 1.9.1, the installed packages.
- pi-subagents version: 0.89.2, the declared floor of the optional peer.
- The method of `.agents/skills/claude-code-compat-research`.
- Each fact carries a tag:
  - `[docs]` is `code.claude.com/docs/en/hooks.md`, `interactive-mode.md`, `settings.md`, and `changelog.md`, downloaded on 2026-12-16. A line number is a line of the page as it was downloaded.
  - `[docs 2026-12-19]` is `code.claude.com/docs/en/hooks.md`, read again on 2026-12-19. A line number is a line of the page as it was read that day.
  - `[binary-read]` is a string constant in the 2.1.348 binary (`grep -a` over `<claude-binary>`). No code is quoted.
  - `[probe nN]` is a run of the 2.1.348 binary in a sandbox. The sandbox had loopback networking only, a throwaway home and configuration directory, and a dummy API key. A local stub server took the place of the model API and logged each request. It answered a user message with one `Bash` call (`echo ran-tool`, or `sleep 3; echo ran-tool` in run n2), then `Done.`. A message that held `[NO-TOOL]` got `Done.` at once, `[FAIL]` got HTTP 400, and `[BGAGENT]` got one `Agent` call with `run_in_background: true`, whose child ran `sleep 12; echo child-done`. The settings held one `command` hook on every event that logged its input and the time. Interactive runs drove the tool in a pseudo-terminal (50 by 160). Runs n2, n4, and n5 set `messageIdleNotifThresholdMs` to 4000, and run n1 used the default delay. Run n3 used print mode with stream-json input and output, and run n3p used plain print mode. No request left the machine.
  - `[Pi 1.9.1 <file>:<lines>]` is a read of the installed Pi package, under `dist/`. `[pi-tui 1.9.1 <file>:<lines>]` is a read of the installed pi-tui package, under `dist/`.
  - `[pi-subagents 0.89.2 <file>:<lines>]` is a read of the installed copy of pi-subagents.
- Where a run printed a path or an id of the probe machine, this file shows a placeholder: `<tmp>` for a probe tree, `<claude-binary>` for the installed command-line tool, and `<id>` for a session id. Times are seconds after the run's `SessionStart` hook.

## 1. When idle_prompt fires in Claude Code

### The delay and the clock

- The default delay is 60 seconds after the turn ends. In run n1, `Stop` ran at 8.29 and the `Notification` hook with `idle_prompt` at 68.31, 60.02 seconds later `[probe n1]`. `[docs]` hooks.md:2698 says "Claude finished responding about 60 seconds ago and you haven't typed since", and hooks.md:2723 says that it "fires about 60 seconds after Claude finishes responding, and only if you haven't typed since and no background agent ... is still running".
- The setting is `messageIdleNotifThresholdMs`, a key of Claude Code's global configuration file (`.claude.json` in the configuration directory), not of `settings.json` `[binary-read]`. Set to 4000, the hook ran 4.01 to 4.03 seconds after each turn end in every interactive run `[probe n2, n4, n5]`. The downloaded pages do not name the key `[docs]`.
- The clock starts at the turn's end: the `Stop` hook, or the `StopFailure` hook of a failed turn. In run n5, `StopFailure` (HTTP 400, `error: "unknown"`) ran at 31.25 and `idle_prompt` at 35.26 `[probe n5]`. The binary holds the names `lastQueryCompletionTime`, `getIdleNotifThresholdMs`, and `sendIdleNotification` `[binary-read]`.

### What cancels it, and how often it fires

| Case                                                                              | Result                                                                                                                                                                                                                                          | Evidence                                                                    |
| --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| A session start with no prompt                                                    | none: 15 seconds at a fresh prompt with a 4-second delay, and no hook                                                                                                                                                                           | `[probe n2]`                                                                |
| One finished turn, and nobody types                                               | one `idle_prompt`, never repeated: 11.4, 16.5, and 18 seconds of further wait brought no second one                                                                                                                                             | `[probe n2, n4]`                                                            |
| A key typed 1.76 seconds after the turn ends (`x`), then deleted 10 seconds later | none for that turn: no hook in the 22.8 seconds until the next prompt. Deleting the text does not start the clock again                                                                                                                         | `[probe n2]`                                                                |
| The next turn                                                                     | the clock starts again at that turn's end                                                                                                                                                                                                       | `[probe n2, n5]`                                                            |
| An interrupt (Escape during a 3-second tool call)                                 | the `Interrupt` hook (`source: "user"`, `reason: "stop"`), no `Stop`, and no `idle_prompt` in the next 11 seconds                                                                                                                               | `[probe n2]`                                                                |
| A turn that ends in an API error (`StopFailure`)                                  | `idle_prompt` 4.01 seconds after `StopFailure`                                                                                                                                                                                                  | `[probe n5]`                                                                |
| A background agent that runs when the turn ends                                   | none while it runs: the main `Stop` ran at 8.48, and the child ended at 20.74, with no hook. Its end starts an automatic turn (`UserPromptSubmit` with a `<task-notification>` prompt). That turn's `Stop` at 21.02 gave `idle_prompt` at 25.03 | `[probe n4]`, `[docs]` hooks.md:2723, `hasBackgroundAgents` `[binary-read]` |
| Terminal focus                                                                    | the hook ran 4.02 seconds after a turn that began right after a focus-in report, with focus reporting on. A focus-out report brought no extra hook                                                                                              | `[probe n2]`                                                                |
| Print mode with stream-json                                                       | none: 12 seconds idle between two prompts with a 4-second delay                                                                                                                                                                                 | `[probe n3]`                                                                |
| Plain print mode                                                                  | none: the process ends after the result                                                                                                                                                                                                         | `[probe n3p]`                                                               |
| A subagent                                                                        | the hook ran once, in the main session, with no `agent_id`, and nothing ran in the child                                                                                                                                                        | `[probe n4]`                                                                |
| A wait for a usage limit                                                          | not sent. A `quota_auto_resume_*` type fires instead                                                                                                                                                                                            | `[docs]` hooks.md:2723 (not probed)                                         |
| A dialog on screen                                                                | the binary names `isDialogOnScreen`, `isTurnActive`, `hasPendingLoopWakeup`, and `hasArmedQuotaAutoResume` near the idle names                                                                                                                  | `[binary-read]` (not probed)                                                |

`[docs]` hooks.md:2698 says "In a terminal or background session". The background session is a session of Claude Code's agent view. Run n3 shows that a stream-json session is not one.

A side finding: in the first n4 run, interactive 2.1.348 started in auto mode, its safety check could not reach the server, and it raised a `Notification` of the type `agent_needs_input` with `message: "Auto mode can't check actions in this session and needs your choice"` `[probe n4]`. The run was repeated with `defaultMode: "default"`.

## 2. The hook input, output, handler types, and timeout

- The input of `idle_prompt` was the same in runs n2, n4, and n5: `session_id`, `transcript_path`, `cwd`, `prompt_id`, `hook_event_name: "Notification"`, `message: "Claude is waiting for your input"`, and `notification_type: "idle_prompt"` `[probe n4]`. It has no `title`. Unlike the `Stop` input of the same run, it has no `permission_mode`, `effort`, `model`, or `context_window` `[probe n4]`. `[docs]` hooks.md:2767 lists `message`, an optional `title`, and `notification_type`. The binary holds the message text `[binary-read]`.
- Matchers, one hook for each matcher: `idle_prompt`, `idle_.*`, and `idle_prompt|auth_success` ran. `permission_prompt` and `Idle_Prompt` did not. A hook with no matcher ran `[probe n5]`. So the value is matched exactly, as a `|` list, or as a case-sensitive regular expression, as for other matchers.
- Output: a hook that printed `{"systemMessage":"NOTIF-SYS","continue":false,"hookSpecificOutput":{"hookEventName":"Notification","additionalContext":"NOTIF-CTX"}}` changed nothing. `NOTIF-SYS` was not on the screen, `NOTIF-CTX` was in no model request and not in the transcript, and the next prompt ran. A hook that exited 2 with stderr showed nothing and blocked nothing `[probe n5]`. `[docs]` hooks.md:1092 says that the exit code and stderr are ignored for `Notification`, hooks.md:1263 that it has no decision control, and hooks.md:2780 that the hooks "can't block or modify notifications ... discards their `systemMessage` and `continue` fields but still emits `terminalSequence`". `terminalSequence` was not probed.
- Handler types: the hooks page lists `Notification` among the events that take `command`, `http`, and `mcp_tool` hooks, but not `prompt` or `agent` `[docs 2026-12-19]` hooks.md:4210-4234.
- Timeout: by default a `command`, `http`, or `mcp_tool` hook can run for 600 seconds. The page lists the events that have a default of their own, and `Notification` is not among them `[docs 2026-12-19]` hooks.md:943-947. So a `command` hook on `Notification` gets 600 seconds. This was not probed.
- The notification types: the matcher table of the page lists `permission_prompt`, `idle_prompt`, `auth_success`, `auth_storage_failure`, `elicitation_dialog`, `elicitation_url_dialog`, `elicitation_complete`, `elicitation_response`, `agent_needs_input`, `agent_completed`, `quota_auto_resume_fired`, `quota_auto_resume_stale`, `quota_auto_resume_disabled`, and `plugin_notification` `[docs 2026-12-19]` hooks.md:2701-2716.
- A skill's own `Notification` hook (`hidle`, matcher `idle_prompt`, typed as `/probeplug:hidle go` before the wait) was registered (`Added session hook for event Notification`), but it did not run when `idle_prompt` fired. The settings hooks with the same matcher ran `[probe n5]`. This rests on one run.
- `[docs]` hooks.md:2693: the hook runs even when `preferredNotifChannel` turns desktop notifications off.

## 3. Pi 1.9.1

- `agent_settled` fires "after an agent run has fully settled and no automatic retry, compaction, or queued continuation will run". Its `aborted` field tells "whether the run ended because it was aborted, for example with Escape" `[Pi 1.9.1 core/extensions/types.d.ts:829-833]`. This is the run end that matches Claude Code's `Stop` and `StopFailure`.
- `agent_start` fires "when an agent loop starts" `[Pi 1.9.1 core/extensions/types.d.ts:772-775]`.
- `input` fires when a line is submitted, with `source` set to `interactive`, `rpc`, or `extension` `[Pi 1.9.1 core/extensions/types.d.ts:937-949]`. It fires only at the submit, not for each key.
- `session_shutdown` fires "before an extension runtime is torn down due to quit, reload, or session replacement", with the `reason` `quit`, `reload`, `new`, `resume`, or `fork` `[Pi 1.9.1 core/extensions/types.d.ts:662-667]`.
- `ctx.mode` is `tui`, `rpc`, `json`, or `print` `[Pi 1.9.1 core/extensions/types.d.ts:238-245]`. `ctx.isIdle()` tells whether the agent is idle (not streaming) `[Pi 1.9.1 core/extensions/types.d.ts:262]`.
- `ctx.ui.onTerminalInput(handler)` listens to raw terminal input in interactive mode only and returns a function that removes the listener. The handler can return `{ consume?, data? }` or `undefined` `[Pi 1.9.1 core/extensions/types.d.ts:58-63,98-99]`. Interactive mode adds the handler to pi-tui's input listeners `[Pi 1.9.1 modes/interactive/interactive-mode.js:2200-2208]`. It removes every extension listener when it replaces the extensions, at `/reload` and at a session switch `[Pi 1.9.1 modes/interactive/interactive-mode.js:2085-2092]`.
- In RPC mode, `onTerminalInput` returns a function that does nothing ("Raw terminal input not supported in RPC mode") `[Pi 1.9.1 modes/rpc/rpc-mode.js:102-105]`. Print and JSON modes use the default UI context, whose `onTerminalInput` does nothing too `[Pi 1.9.1 core/extensions/runner.js:138]`.
- pi-tui gives each chunk of terminal input to the input listeners in the order in which they were added, after it takes out the terminal's color replies, and before the cell-size replies and the focused component. The first listener that returns `consume` ends the chunk `[pi-tui 1.9.1 tui.js:806-828]`. So the listeners also get focus reports and mouse reports, which pi-tui turns on in its alternate screen with the mouse (`\x1b[?1004h`, `\x1b[I`, `\x1b[O`) `[pi-tui 1.9.1 tui-alt-screen.js:16-20]`, and key releases, which pi-tui filters only for the focused component `[pi-tui 1.9.1 tui.js:870-873]`. A paste reaches them in bracketed-paste markers (`\x1b[200~` and `\x1b[201~`) `[pi-tui 1.9.1 terminal.js:179-182]`.
- Pi has no permission prompt of its own and no event for an idle session.

## 4. pi-subagents 0.89.2

- pi-subagents sends `subagent:async-started` and `subagent:async-complete` on Pi's event bus `[pi-subagents 0.89.2 src/shared/types.js:8,12]`.
- The start payload holds `id`, the run id `[pi-subagents 0.89.2 src/runs/background/async-execution.js:1546-1569,2157-2174]`. The end payload holds `runId` and the result's own fields, `triggerTurn` among them `[pi-subagents 0.89.2 src/runs/background/result-watcher.js:555-573]`. pi-subagents' own status reader takes `runId` when it is a string, else `id` `[pi-subagents 0.89.2 src/integrations/herdr-status.js:70-75]`.
- The start of a run that a workflow launches carries `parentWorkflowRunId`, the id of its workflow `[pi-subagents 0.89.2 src/runs/background/async-execution.js:1567,2173]`.
- A workflow waits for a child only when the child's script leaves `async` out. A child whose script sets `async: true` gets no wait, so the workflow's tool call can return while the child still runs `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:4651-4657,3129-3131]`.
- The end of an awaited child is sent with `id` and `runId` set to the id of its start, and with `awaitedByWorkflow: true` `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:3037-3059,3291]`.
- A child that its workflow does not await writes its result to the normal results folder, named by the id of its start `[pi-subagents 0.89.2 src/runs/background/async-execution.js:2031-2033]`. The runner writes that id into the result `[pi-subagents 0.89.2 src/runs/background/subagent-runner.js:4740-4742]`. The result watcher then sends the end with `runId` taken from the result's `runId`, else its `id` `[pi-subagents 0.89.2 src/runs/background/result-watcher.js:327-329,555-573]`.
- The extension reads `id` of a start, and `runId`, else `id`, of an end. A workflow's child counts as any other background run.

## What this extension does

- After a run ends in Pi's terminal (`agent_settled`), the extension waits 60 seconds. Then it runs the `Notification` hooks whose matcher fires on `idle_prompt`, once (D-RG9-01). A run that ended in an error counts. A run that you stopped with Escape does not. Nothing runs before the first prompt.
- The wait starts at `agent_settled`, before the `StopFailure` hooks of a failed run, as Claude Code's clock starts at the turn's end (D-RG9-01).
- The first key after the run ends cancels the wait, and so do a submitted line, a new run, `/reload`, a session switch, and quitting (D-RG9-01). The key listener is added when the run ends, so a key typed while the run is still open does not cancel. It never consumes or changes a key, and it keeps and logs nothing of what you type. A focus report, a mouse report, a terminal's reply, and a key release are not keys. A paste is a key, and so is a sequence that the filter does not know.
- While a background run of pi-subagents runs, the wait holds. When the last one ends, the delay starts again from that end. If the end wakes a new run, the clock starts again at that run's end instead. Every background run that pi-subagents announces holds the wait until it ends, a workflow's child too, also one that its workflow does not wait for (D-RG9-01).
- The extension keeps at most 256 running background runs in its list. After more than 256 run at once, it reads every later state as running, so no idle hook runs until `/reload` (D-RG9-01).
- The hooks run only in the terminal (`tui`), and only in the main session. RPC, print, and JSON modes run none, and a pi-subagents child runs none (D-RG9-01).
- The input holds `session_id`, `transcript_path`, `cwd`, `hook_event_name`, `message`, and `notification_type`. The extension ignores every output of the hook, exit 2 too (D-RG9-02).
- A matcher fires on `notification_type`, by the rules of a tool matcher. A matcher that cannot match `idle_prompt` gives the reason `{hook matcher mismatch}`, and the plugin installs without `--partial` (D-RG9-03).
- `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` replaces the 60 seconds, read once when the extension loads (D-RG9-04).
- The timer never keeps Pi running.

## Where this extension departs

- The extension writes nothing to the terminal, so it does not emit a hook's `terminalSequence` (IL-2). Claude Code's page says that it still emits it.
- The input has no `prompt_id`, as on every event of this extension. Pi has no prompt id.
- An `async` or `asyncRewake` `Notification` hook runs in the background, and the extension drops its answer, its exit-2 wake, and its `rewakeSummary` line, after any exit code (D-RG9-02). So the hook never starts a run and never arms the clock again. What Claude Code does with such a hook was not verified.
- The delay comes from a Pi-only variable, in place of `messageIdleNotifThresholdMs` in Claude Code's global configuration file, which Pi does not have (D-RG9-04).
- A background run that started before a `/reload` or a session switch is not in the new load's list, so the clock does not wait for it. Reason: each load has its own list, which starts empty.
- A key that another extension's terminal listener consumes does not reach the idle listener, so it does not cancel the wait. Reason: Pi gap. pi-tui stops a chunk at the first listener that consumes it, and the idle listener comes after the listeners that were there when the run ended.
- A background run whose end never reaches the extension holds the clock for the rest of the load, a workflow's child too. No idle hook runs until `/reload`. The extension has no time limit for it.
- Pi raises none of the other notification types, so their hooks never run. Reason: Pi gap. Pi has no source for them: no permission prompt, no elicitation, no event when a sign-in completes, no agent view, no usage-limit wait, and no mods.

## Not verified

No scenario of this extension pins an item of this list.

- `title` on any other notification type, and the `terminalSequence` output.
- Whether text typed during a turn, before it ends, cancels the next notice in Claude Code.
- Whether a slash-command menu or a dialog left open blocks the notice. `isDialogOnScreen` is a name in the binary only.
- The background-session (agent view) case of hooks.md:2698.
- Whether the notice repeats after a much longer wait than 18 seconds. No repeat was seen in 11 to 18 seconds after a 4-second delay.
- The skill `Notification` result of section 2, which rests on one run.
- The default delay, which rests on one run (n1). The 4-second runs were four.
- What Claude Code does with the answer and the exit-2 wake of an `async` or `asyncRewake` `Notification` hook.
- Whether a `Notification` matcher that is not a valid regular expression ever fires in Claude Code. The extension treats it as a matcher that never matches.
- Whether a background run that started before a `/reload` is ever reported again to the new load. The extension assumes that it is not.
- The 600-second timeout of a `command` hook on `Notification`, which comes from the page only.
