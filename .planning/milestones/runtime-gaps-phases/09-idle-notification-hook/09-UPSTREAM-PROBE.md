# Phase 9: Idle Notification Hook - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md`, `interactive-mode.md`, `settings.md`, and `changelog.md`, downloaded 2026-12-16. Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`grep -a` over `<claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 06 and 07 probes: `unshare -rnm` (loopback only, a namespace-local tmpfs over the operator's home), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, and `ANTHROPIC_BASE_URL` at a local stub that logs every request. The stub answers a user message with one `Bash` call (`echo ran-tool`, or `sleep 3; echo ran-tool` for run n2), then `Done.`; a message holding `[NO-TOOL]` gets `Done.` at once; `[FAIL]` gets HTTP 400; `[BGAGENT]` gets one `Agent` call with `run_in_background: true`, whose child runs `sleep 12; echo child-done`. The settings held one logging `command` hook (stdin and time) on every event, `permissions.defaultMode: "default"`, and allow rules for `Bash`, `Read`, `Skill`, and `Agent`. Interactive runs drive the CLI in a pseudo-terminal (50 x 160) and log the time of each key step; `\x1b[I` and `\x1b[O` are the focus-in and focus-out reports. Runs: n1 (default delay), n2, n4, n5 (with `messageIdleNotifThresholdMs: 4000` in `<tmp>/config/.claude.json`), n3 (`-p --input-format stream-json --output-format stream-json`), n3p (plain `-p`). No request left the machine, and no model request reached any account.
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/pi-coding-agent/dist/` (and `node_modules/@earendil-works/pi-tui/dist/`) this session.
- `[pi-subagents 0.89.2 <file>:<lines>]`: read in the optional-peers copy this session.
- `[repo <file>:<lines>]`: read with `git show e98ca305:<path>` this session. `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `features/`, `docs/`, or `.planning/`.

Paths: `<tmp>` is a probe tree, `<claude-binary>` the installed CLI, `<id>` a session id. Times are seconds after the run's `SessionStart` hook.

## 1. When `idle_prompt` fires in Claude Code

### The delay and the clock

- Default delay: 60 s after the turn ends. n1: `Stop` at 8.29, `Notification` `idle_prompt` at 68.31 (60.02 s) `[probe]` n1. `[docs]` hooks.md:2698 ("Claude finished responding about 60 seconds ago and you haven't typed since") and hooks.md:2723 ("fires about 60 seconds after Claude finishes responding, and only if you haven't typed since and no background agent ... is still running").
- The setting: `messageIdleNotifThresholdMs`, a key of the global config file (`.claude.json` in the config directory), not of `settings.json` `[binary-read]`. Set to 4000, the hook ran 4.01 to 4.03 s after each turn end in every interactive run `[probe]` n2, n4, n5. The downloaded docs do not name the key `[docs]` (no match in settings.md, env-vars.md, hooks.md).
- The clock starts at the turn's end: the `Stop` hook, or the `StopFailure` hook of a failed turn. n5: `StopFailure` (HTTP 400, `error: "unknown"`) at 31.25, `idle_prompt` at 35.26 `[probe]` n5. The binary holds the names `lastQueryCompletionTime`, `getIdleNotifThresholdMs`, and `sendIdleNotification` `[binary-read]`.

### What cancels it, and how often it fires

| Case | Result | Evidence |
|---|---|---|
| Session start with no prompt | none: 15 s at a fresh prompt with a 4 s delay, no hook | `[probe]` n2 (0 to 14.98) |
| One finished turn, nobody types | one `idle_prompt`, never repeated: 11.4 s, 16.5 s, and 18 s of further wait brought no second one | `[probe]` n2 (19.18 to 30.58; 82.48 to the end), n4 |
| A key typed 1.76 s after the turn ends (`x`), then deleted 10 s later (Backspace), the prompt empty again | none for that turn: no hook in the 22.8 s until the next prompt. Deleting the text does not start the clock again | `[probe]` n2 (30.66 to 53.43) |
| The next turn | the clock starts again at that turn's end | `[probe]` n2, n5 |
| An interrupt (Esc during a 3 s tool call) | the `Interrupt` hook (`source: "user"`, `reason: "stop"`), no `Stop`, and no `idle_prompt` in the next 11 s | `[probe]` n2 (55.43 to 66.56) |
| An API error turn (`StopFailure`) | `idle_prompt` 4.01 s after `StopFailure` | `[probe]` n5 |
| A background agent running when the turn ends | none while it runs: main `Stop` at 8.48, the child ended at 20.74 (12.3 s with no hook). Its end starts an automatic turn (`UserPromptSubmit` with a `<task-notification>` prompt); that turn's `Stop` at 21.02 gives `idle_prompt` at 25.03 | `[probe]` n4; `[docs]` hooks.md:2723; `hasBackgroundAgents` `[binary-read]` |
| Terminal focus | the hook ran 4.02 s after a turn that began right after a focus-in report (`\x1b[I`), with focus reporting on (`\x1b[?1004h` in the output). A focus-out report brought no extra hook. The note "you only see them when you appear to be away" (hooks.md:2720) governs the desktop alert, not the hook | `[probe]` n2 (76.9 to 88.7) |
| Stream-json `-p` | none: 12 s idle between two prompts with a 4 s delay | `[probe]` n3 |
| Plain `-p` | none (the process ends after the result) | `[probe]` n3p |
| A subagent | the hook ran once, in the main session, with no `agent_id`; nothing in the child | `[probe]` n4 |
| A usage-limit wait | not sent; a `quota_auto_resume_*` type fires instead | `[docs]` hooks.md:2723 (not probed) |
| A dialog on screen | the binary names `isDialogOnScreen`, `isTurnActive`, `hasPendingLoopWakeup`, `hasArmedQuotaAutoResume` near the idle names | `[binary-read]` (not probed) |

`[docs]` hooks.md:2698 says "In a terminal or background session" (a background session of agent view); n3 shows that a stream-json session is not one.

A side finding: in the first n4 run, interactive 2.1.348 starts in auto mode, its safety check could not reach the server, and it raised a `Notification` of type `agent_needs_input` with `message: "Auto mode can't check actions in this session and needs your choice"` `[probe]` n4 (first run, then rerun with `defaultMode: "default"`).

## 2. The hook input and output

- Input of `idle_prompt` (n4, n2, n5, every run the same): `session_id`, `transcript_path`, `cwd`, `prompt_id`, `hook_event_name: "Notification"`, `message: "Claude is waiting for your input"`, `notification_type: "idle_prompt"` `[probe]` n4. No `title`. Unlike the `Stop` input of the same run, it has no `permission_mode`, `effort`, `model`, or `context_window` `[probe]` n4. `[docs]` hooks.md:2767 lists `message`, an optional `title`, and `notification_type`; the binary holds the message text `[binary-read]`.
- Matchers (n5, one hook per matcher): `idle_prompt`, `idle_.*`, and `idle_prompt|auth_success` ran; `permission_prompt` and `Idle_Prompt` did not; a hook with no matcher ran `[probe]` n5. So the value is matched exactly, by `|` list, or by a case-sensitive regex, as for other matchers.
- Output (n5): a hook that printed `{"systemMessage":"NOTIF-SYS","continue":false,"hookSpecificOutput":{"hookEventName":"Notification","additionalContext":"NOTIF-CTX"}}` changed nothing. `NOTIF-SYS` was not on screen, `NOTIF-CTX` was in no model request and not in the transcript, and the next prompt ran. A hook that exited 2 with stderr showed nothing and blocked nothing `[probe]` n5. `[docs]` hooks.md:1092 (exit code and stderr ignored for `Notification`), hooks.md:1263 (no decision control), hooks.md:2780 ("can't block or modify notifications ... discards their `systemMessage` and `continue` fields but still emits `terminalSequence`"). `terminalSequence` was not probed.
- A skill's own `Notification` hook (`hidle`, matcher `idle_prompt`, typed `/probeplug:hidle go` before the wait) was registered (`Added session hook for event Notification`) but did not run when `idle_prompt` fired, while the settings hooks with the same matcher did `[probe]` n5. One run.
- `[docs]` hooks.md:2693: the hook runs even when `preferredNotifChannel` turns desktop notifications off.

## 3. Pi 1.9.1: what tells an extension that the session is idle and that the user types

- `agent_settled` fires "after an agent run has fully settled and no automatic retry, compaction, or queued continuation will run", with `aborted: boolean` ("for example with Escape") `[Pi 1.9.1 core/extensions/types.d.ts:828-833]`. This is the end that matches Claude Code's `Stop`/`StopFailure` (the bridge already runs `StopFailure` there, D-PG5-01, D-PG5-03).
- `ctx.isIdle()`: "Whether the agent is idle (not streaming)"; `ctx.hasPendingMessages()` `[Pi 1.9.1 core/extensions/types.d.ts:262,270]`.
- `ctx.mode`: `"tui" | "rpc" | "json" | "print"` `[Pi 1.9.1 core/extensions/types.d.ts:238,242-245]`.
- Typing, per mode:
  - Interactive (`tui`): `ctx.ui.onTerminalInput(handler)` "Listen to raw terminal input (interactive mode only)", returns an unsubscribe function; the handler may return `{ consume?, data? }` or `undefined` `[Pi 1.9.1 core/extensions/types.d.ts:60-63,98-99]`. Interactive mode adds it to pi-tui's input listeners (`this.ui.addInputListener`) `[Pi 1.9.1 modes/interactive/interactive-mode.js:2200-2208]`, `[pi-tui dist/tui.js:670-675]`, and removes every extension listener when it replaces the extensions, at `/reload` and at a session switch `[Pi 1.9.1 modes/interactive/interactive-mode.js:2085-2092]`, so a listener must be added again at each load. `ctx.ui.getEditorText()` reads the editor `[types.d.ts:163]`.
  - RPC: `onTerminalInput` returns a no-op ("Raw terminal input not supported in RPC mode") and `getEditorText()` returns `""` ("Host should track editor state locally") `[Pi 1.9.1 modes/rpc/rpc-mode.js:102-105,174-178]`.
  - Print and JSON: the default UI context, whose `onTerminalInput` is a no-op and `getEditorText` returns `""` `[Pi 1.9.1 core/extensions/runner.js:138,151]`.
  - Every mode: the `input` event fires when a line is submitted, with `source: "interactive" | "rpc" | "extension"` `[Pi 1.9.1 core/extensions/types.d.ts:937-949]`; it fires only at submit, not per key.
- `ui_prompt_start` and `ui_prompt_end` fire around an extension's blocking dialog (`select`, `confirm`, `input`, `editor`, `custom`) `[Pi 1.9.1 core/extensions/types.d.ts:835-850]`, `[core/extensions/runner.js:366-400]`. Pi has no permission prompt of its own.
- A pi-subagents background run: pi-subagents emits `subagent:async-started` and `subagent:async-complete` on Pi's event bus `[pi-subagents 0.89.2 src/shared/types.js:8,12]`. The completion payload holds `runId` (and the result's own fields, `triggerTurn`) `[pi-subagents 0.89.2 src/runs/background/result-watcher.js:555-573]`; pi-subagents' own herdr integration reads the id as `data.runId`, else `data.id`, and keeps a set of running ids from the two events `[pi-subagents 0.89.2 src/integrations/herdr-status.js:70-75,276-300]`. `subagent:jobs-changed` carries only `{ version: 1 }` `[src/shared/types.js:19-20]`.

## 4. This codebase (commit `e98ca305`)

- `Notification` is not an admitted event: the admitted list ends with `SubagentStop` `[repo domain/components/hook-events.ts:52-67]`, and `MATCHER_RULES` has no row for it `[repo domain/components/hook-events.ts:184-199]`. `docs/hooks-compatibility.md:105` marks it ✗ ("Pi has no subscriber bus for user notifications"), and line 457 repeats it.
- `platform/subagent-bus.ts` subscribes to `subagent:async-started` only and keeps up to 256 run ids, so it can say "started in a runner" but not "still running" `[repo platform/subagent-bus.ts:1-63]`.
- No extension file calls `onTerminalInput`, and `isIdle()` is called only in `edge/handlers/plugin/reload.ts:49` (`git grep` at `e98ca305`).
- The hook input of other events never sends `prompt_id` (D-RG3-03, `[repo bridges/hooks/payloads/post-model-switch.ts:38-42]`).
- The hooks runtime is created in the extension factory (`[repo index.ts:127]`), which Pi runs again at each `/reload` (D-BG-207), so a timer kept there dies with the load unless the old load clears it.

## Decision inputs

### (a) When the clock starts

- Claude Code: at the end of a turn, `Stop` or `StopFailure`; not after an interrupt; not at session start (section 1).
- Options: A. arm at `agent_settled` with `aborted: false`; B. arm at every `agent_settled`; C. arm at `agent_end`.
- Recommendation: A. `agent_settled` is the run end that Pi raises once per run after retries and continuations, the bridge already treats it as the `StopFailure` point, and `aborted` separates Esc. A `Stop` hook that keeps the run going (D-PG5-01) gives one `agent_settled` at the true end, as Claude Code gives one idle notice.

### (b) The delay and whether a user can change it

- Claude Code: 60 s, changed only by `messageIdleNotifThresholdMs` in its global config file, an undocumented key (section 1).
- Options: A. a fixed 60,000 ms; B. read a Pi-side setting or environment variable; C. read Claude Code's own config file.
- Recommendation: A, with the timer function and the delay passed in as collaborators so unit tests use a short delay. B adds a setting Claude Code does not document; C reads a file outside Pi. The cucumber scenario needs a short delay too: that is a test-seam question for the discuss (an environment variable that only tests set is a test-only seam, which CONVENTIONS.md discourages; the harness may instead drive the clock through an injected timer in the world).

### (c) What cancels it

- Claude Code: any key typed after the turn ends cancels the notice for that turn; deleting the text does not re-arm it; a new submitted line starts a new turn and a new clock (section 1).
- Pi: per-key typing is visible only in `tui` mode through `onTerminalInput`; in every mode, submitting a line fires `input`, and a run start fires `agent_start` (section 3).
- Recommendation: cancel on the first `onTerminalInput` call after arming (return `undefined`, so the key still reaches the editor), on `input`, on `agent_start`, on `session_shutdown`, and when the load's generation changes (ROADMAP note). Remove the listener after the first key, so the extension does not watch every key. A paste reaches the listener too; that is a key for this purpose, as in Claude Code.

### (d) Modes

- Claude Code: interactive terminal sessions only; no `idle_prompt` in stream-json or `-p` (section 1).
- Recommendation: arm only when `ctx.mode === "tui"`. RPC is Claude Code's SDK/stream-json lane, and print and JSON end after the run. This also means no mode needs a typing signal that Pi lacks.

### (e) Background children

- Claude Code: no notice while a background agent runs; the child's end starts an automatic turn, and the notice comes after that turn (section 1, n4).
- Pi: pi-subagents announces a start (`subagent:async-started`) and an end (`subagent:async-complete`, `runId`) on the bus (section 3); an end with `triggerTurn` makes a new run, whose `agent_settled` re-arms the clock.
- Options: A. keep a running set in `platform/subagent-bus.ts` from both channels and arm only when it is empty (re-check at each end); B. use the `status.json` reader that the hooks bridge already has for workflow calls; C. ignore background children.
- Recommendation: A. It is the bus pi-subagents itself uses for its herdr status, it needs no file reads, and the bus module is already the reader of the start channel (D-RG4-04). When the set empties with no new run, arm the clock then, because Claude Code's equivalent is the automatic turn's end, and a pi-subagents result with `triggerTurn: false` makes no run. A pi-subagents child (`PI_SUBAGENT_CHILD=1`) arms nothing (D-MB-12), as Claude Code's subagent sends no notice.

### (f) The input

- Recommendation: `session_id`, `transcript_path`, `cwd`, `hook_event_name`, `message: "Claude is waiting for your input"`, `notification_type: "idle_prompt"`. No `title`, no `permission_mode`, `effort`, or `model` (section 2). `prompt_id` stays unsent as in every other event (D-RG3-03); a recorded difference.

### (g) Matchers and output

- Recommendation: a `Notification` matcher follows the tool-matcher rule on the notification type (exact, `|` list, case-sensitive regex; empty or `*` matches all), a new `MATCHER_RULES` kind or the `name` rule. Every exit code and every output field is ignored, and nothing is shown (section 2). Because the hook decides nothing, it can run without being awaited, with `unref()` timers (ROADMAP note).
- Other notification types stay unsupported: Pi has no permission prompt, no MCP elicitation surface of this extension, and no auth flow. A plugin whose only `Notification` matchers name other types keeps its `{unsupported hooks}` path for those groups; this is a discuss point (Claude Code installs them and they never fire for a Pi user).

### (h) A skill's own `Notification` hook

- Claude Code 2.1.348 did not run it on `idle_prompt` (section 2, one run). Phase 10 should not register a skill's `Notification` hooks for this event, or should record the point as not verified.

## Not verified

- `title` on any other notification type, and `terminalSequence` output.
- Whether text typed during a turn (before it ends) cancels the next notice, and whether a slash-command menu or a dialog left open blocks it (`isDialogOnScreen` is a name only).
- The background-session (agent view) case of hooks.md:2698.
- Whether the notice repeats after a much longer wait than 18 s (no repeat was seen in 11 to 18 s after a 4 s delay).
- The skill `Notification` result of section 2 rests on one run.
- The default-delay run (n1) was one run; the 4 s runs were four.
