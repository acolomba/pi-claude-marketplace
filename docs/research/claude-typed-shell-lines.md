# Claude Code typed shell lines -- evidence

This report is from 2026-12-16, with an update of 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

This file records which hooks Claude Code runs when you type a shell line with `!`, such as `!ls`, and what Pi 1.9.1 does with the same line. Claude Code runs no hook for the line itself: no prompt hook, no tool hook, and no permission hook. So this extension runs none either, and it does not subscribe to `user_bash`, the event that Pi raises for such a line (HEVT-10, D-RG16-01). The rules for users are in [`docs/hooks-compatibility.md`](../hooks-compatibility.md#typed-shell-lines).

## Source

- Claude Code version: 2.1.348, the installed command-line tool, probed on 2026-12-16.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1, the installed package, read on 2026-12-16 and 2026-12-23. The Pi runs are from 2026-12-23.
- The method of `.agents/skills/claude-code-compat-research`.
- Each fact carries a tag:
  - `[docs]` is a page of Claude Code's documentation, downloaded on 2026-12-16: [hooks](https://code.claude.com/docs/en/hooks) (`hooks.md`), [interactive mode](https://code.claude.com/docs/en/interactive-mode) (`interactive-mode.md`), and the [changelog](https://code.claude.com/docs/en/changelog) (`changelog.md`). A line number is a line of the page as it was downloaded.
  - `[binary-read]` is a string constant in the 2.1.348 binary (`grep -a` over `<claude-binary>`). No code is quoted.
  - `[probe b1]`, `[probe b3]`, `[probe b4]`, and `[probe s6]` are runs of the 2.1.348 binary. The list and the table below describe them.
  - `[Pi 1.9.1 <file>:<lines>]` is a read of the installed Pi package. A path is under `dist/`, unless it starts with `docs/`.
  - `[Pi run]` is a run of Pi 1.9.1 in the isolated home folders of this project's behavioral tests, with this extension, a plugin whose hooks record each run, and a scripted model in place of a real one. No request left the machine.
- `<claude-binary>` stands for the path of the installed Claude Code program.

Each Claude Code run was isolated in the same way:

- The network had the loopback interface only, so no request could leave the machine.
- The home folder and the configuration folder were new and thrown away after the run. The API key was a dummy.
- A local stub server took the place of the model API and logged each request. It answered a user message with one `Bash` call (`echo ran-tool`) and then `Done.`. A message that held `[NO-TOOL]` got `Done.` at once.
- The settings held one `command` hook, with no matcher, that logged its input on each of 17 events: `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PreSkillShellCommand`, `Stop`, `StopFailure`, `Interrupt`, `SubagentStart`, `SubagentStop`, `Notification`, `PreCompact`, and `PostCompact`.
- The permission mode was `default`, with allow rules for `Bash`, `Read`, `Skill`, and `Agent`.

The four runs typed or sent this:

| Run | Mode                                         | What it typed or sent                                                                                                                                                        |
| --- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| b1  | the terminal, in a pseudo-terminal           | `!` and then `echo bang-ran [NO-TOOL]`; `!!echo double-bang [NO-TOOL]`; `/probeplug:hbang x`, a skill whose body holds the `!` command `echo injected-ran`                   |
| b3  | print mode with stream-json input and output | the user message `!echo bang-sj [NO-TOOL]`                                                                                                                                   |
| b4  | plain print mode                             | `-p "!echo bang-p [NO-TOOL]"`                                                                                                                                                |
| s6  | the terminal                                 | `/probeplug:hbang one` and then `/probeplug:hbang two`, a skill with the same `!` command and, in its own frontmatter, a `PreSkillShellCommand` hook and a `PreToolUse` hook |

## 1. A typed line in the terminal

- Claude Code ran the command in the user's shell. None of these hooks ran for the line: `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, and `PreSkillShellCommand` `[probe b1]`.
- The page on interactive mode says that shell mode "Doesn't require Claude to interpret or approve the command" `[docs]` interactive-mode.md:366.
- Claude Code then started a model reply by itself. The user message of that request held the command in `<bash-input>` and the output in `<bash-stdout>` and `<bash-stderr>`. The model answered, and the `Stop` hook ran for that reply. No `UserPromptSubmit` hook ran for it `[probe b1]`. The binary holds the names of the three tags `[binary-read]`.
- The setting `respondToBashCommands` turns this reply off. The page says: "To add the output to context without a response instead, set `respondToBashCommands` to `false`" `[docs]` interactive-mode.md:374, changelog.md:10584. The binary holds the name `[binary-read]`. No run used the setting.
- `!!` is no form of its own. For `!!echo double-bang [NO-TOOL]`, the command in `<bash-input>` was `!echo double-bang [NO-TOOL]`, and the model answered as for the first line. Again only `Stop` ran `[probe b1]`. The page describes `!` only `[docs]` interactive-mode.md:351-372.
- No run tried a hook that blocks, because no tool hook ran that could block the line.

## 2. Print mode and JSON input

- In plain print mode, a text that starts with `!` is a prompt like any other. `UserPromptSubmit` ran with `prompt: "!echo bang-p [NO-TOOL]"`, the model got that text, and no shell ran. `Stop` ran, and the output was `Done.` `[probe b4]`.
- A user message in stream-json input is a prompt too. `UserPromptSubmit` and `Stop` ran for `!echo bang-sj [NO-TOOL]` `[probe b3]`.

## 3. The `!` commands in the body of a skill

A skill can hold shell commands in its body, such as `` !`git status` ``. Claude Code runs them when it loads the skill and puts their output in the text. This is another matter than a line that you type.

- `PreSkillShellCommand` ran for such a command, with `tool_name: "Bash"`, `tool_input.command: "echo injected-ran"`, `command_name: "probeplug:hbang"`, and `invoked_by: "user"`. No `PreToolUse` hook ran for it, and the model got the output in the text of the skill `[probe s6]`, `[probe b1]`. The hooks page also says that `PreToolUse` does not fire for these commands `[docs]` hooks.md:1906.
- A skill's own `PreSkillShellCommand` hook did not run when the skill loaded for the first time in the session. It ran on the second load `[probe s6]`. The page says: "A skill's injected commands run without the hooks in its own frontmatter on its first load in a session" `[docs]` hooks.md:1696-1765.
- This extension does not support the event `PreSkillShellCommand`.

## 4. Pi 1.9.1

What the source of Pi says:

- Pi raises the event `user_bash` for a shell line. The event has four fields: `type`, `command`, `excludeFromContext`, and `cwd`. `excludeFromContext` is true for a line that starts with `!!` `[Pi 1.9.1 core/extensions/types.d.ts:927-935]`.
- A handler can return `undefined`, and Pi then asks the next handler and at last runs the command itself. It can also return `operations`, a replacement for the shell that runs the command, or `result`, a finished result that Pi records without a run `[Pi 1.9.1 core/extensions/types.d.ts:1129-1136]`, `[Pi 1.9.1 docs/extensions.md:1078-1110]`.
- A handler that throws, or that returns any other value, stops the user's command. Pi reports the error and does not run the command `[Pi 1.9.1 core/extensions/runner.js:988-1014]`, `[Pi 1.9.1 docs/extensions.md:3281]`.
- The terminal reads the line before the path of a prompt, so Pi raises no `input` event for it. This extension runs `UserPromptSubmit` and `UserPromptExpansion` hooks on `input`. A `!` with no command after it goes on as a normal prompt. While one shell line runs, Pi refuses a second one with a warning `[Pi 1.9.1 modes/interactive/interactive-mode.js:2869-2885]`.
- After the command, Pi records a message with the role `bashExecution` `[Pi 1.9.1 core/agent-session.js:3313-3391]`. The model reads it as a user message: `` Ran `<command>` `` and then the output in a fenced block, or `(no output)`. The message of a `!!` line stays out of the model's context `[Pi 1.9.1 core/messages.js:21-39,87-94]`.
- Pi starts no model reply after the line. The output waits for the next prompt `[Pi 1.9.1 modes/interactive/interactive-mode.js:6143-6205]`.
- An RPC client can send the command `bash`, which raises `user_bash` too and returns the result `[Pi 1.9.1 modes/rpc/rpc-mode.js:459-478]`.
- Print mode and JSON mode share one code path. It hands each text to the session as a prompt and has no rule for `!` `[Pi 1.9.1 modes/print-mode.js:110-116]`.

What the runs showed. The line was `!echo typed-$((20 + 22))`, and the hooks of an installed plugin recorded each run:

1. In the terminal, the screen showed `typed-42`, and no hook ran for the line. A `PreToolUse` hook that exits with code 2 then blocked the model's own `bash` call `[Pi run]`.
2. The next model call held two user messages. The first had the word `Ran`, the command in backticks, and the output in a fenced block under it. The second was the prompt. The later call of the same run held both messages too `[Pi run]`.
3. In the terminal, the same line with `!!` ran no hook either, and no model call held the command or its output `[Pi run]`.
4. In RPC mode, the text sent as a prompt reached the model as a prompt, and `UserPromptSubmit` ran with `prompt: "!echo typed-$((20 + 22))"` `[Pi run]`.
5. In print mode, Pi printed the model's reply when the `UserPromptSubmit` hook let the text pass. When that hook exited with code 2, Pi printed nothing and exited with code 0. So the text is a prompt there, and the hook runs `[Pi run]`.
6. In JSON mode, the text reached the model as a prompt too, and `UserPromptSubmit` ran with `prompt: "!echo typed-$((20 + 22))"` `[Pi run]`.

## What this extension does

- It runs no hook for a shell line that you type with `!`, and no file of the extension subscribes to `user_bash` (D-RG16-01).
- It does not run the hooks anyway, for two reasons. A plugin's guard on `Bash` would then stop commands that Claude Code lets you run. And in Pi, a handler that fails stops your command, a failure that Claude Code does not have.
- The scenario in [`features/hook/shell-line.feature`](../../features/hook/shell-line.feature) proves it. The line runs in Pi's terminal, no `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse` or `PostToolUseFailure` hook runs for it, and the same `PreToolUse` hook then blocks the model's own call.

## Where this extension departs

Both differences come from Pi, and the extension changes neither:

- Pi starts no model reply after the line, so no `Stop` hook follows it. Claude Code answers by itself by default, and that reply runs `Stop`.
- `!!` is a form of Pi's own. It runs the command and keeps the command and its output from the model. Claude Code reads the second `!` as a part of the command.

## Not verified

No scenario of this extension pins an item of this list.

- The text that Claude Code shows on the screen after a `!` line, also with `respondToBashCommands: false`.
- A `!` line that the user types while a turn runs. Claude Code's changelog mentions a queue for it (changelog.md:72 and :90).
- Whether a `!` command that needs the network in Claude Code's sandbox raises a `Notification` of the type `permission_prompt`.
- A `!` command that goes to the background with `Ctrl+B`.
