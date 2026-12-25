# Phase 16: Hooks for a Typed Shell Line - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/hooks.md`, `interactive-mode.md`, and `changelog.md`, downloaded 2026-12-16. Line numbers are those of the downloaded `.md` files.
- `[binary-read]`: a string constant in the 2.1.348 binary (`grep -a` over `<claude-binary>`). No code is quoted.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 06 and 07 probes: `unshare -rnm` (loopback only, a namespace-local tmpfs over the operator's home), `env -i` with a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, and `ANTHROPIC_BASE_URL` at a local stub that logs every request. The stub answers a user message with one `Bash` call (`echo ran-tool`), then `Done.`; a message holding `[NO-TOOL]` gets `Done.` at once. The settings held one logging `command` hook on each of `SessionStart`, `SessionEnd`, `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `PreSkillShellCommand`, `Stop`, `StopFailure`, `Interrupt`, `SubagentStart`, `SubagentStop`, `Notification`, `PreCompact`, and `PostCompact`, with no matcher, `permissions.defaultMode: "default"`, and allow rules for `Bash`, `Read`, `Skill`, and `Agent`. Runs: b1 (interactive, a pseudo-terminal of 50 x 160: type `!`, then `echo bang-ran [NO-TOOL]`, Enter; then `!!echo double-bang [NO-TOOL]`, Enter; then `/probeplug:hbang x`), b3 (`-p --input-format stream-json --output-format stream-json`, user message `!echo bang-sj [NO-TOOL]`), b4 (plain `-p "!echo bang-p [NO-TOOL]"`), and s6 of the 10 probe (typed `/probeplug:hbang`, twice, a skill with an injected `` !`echo injected-ran` `` and its own `PreSkillShellCommand` and `PreToolUse` hooks). No request left the machine, and no model request reached any account.
- `[Pi 1.9.1 <file>:<lines>]`: read in `node_modules/@earendil-works/pi-coding-agent/dist/` (and its `docs/`) this session.
- `[repo <file>:<lines>]`: read with `git show e98ca305:<path>` this session. `<file>` is relative to `extensions/pi-claude-marketplace/` unless it starts with `features/`, `docs/`, or `.planning/`.

Paths: `<tmp>` is a probe tree, `<claude-binary>` the installed CLI. Times are seconds after the run's `SessionStart` hook.

## 1. A typed `!` line in Claude Code

### Interactive

- `!` then `echo bang-ran [NO-TOOL]` and Enter ran the command in the user's shell. No `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, or `PreSkillShellCommand` hook ran `[probe]` b1.
- Claude Code then started a model turn on its own: the first model request held `<bash-input>echo bang-ran [NO-TOOL]</bash-input>` and `<bash-stdout>...</bash-stdout><bash-stderr>...</bash-stderr>` as the user message, the model answered, and the `Stop` hook ran (10.22). That turn ran no `UserPromptSubmit` `[probe]` b1. `[docs]` interactive-mode.md:374: "Claude responds to the command output automatically once it lands in the transcript ... To add the output to context without a response instead, set `respondToBashCommands` to `false`"; changelog.md:10584. The binary holds `respondToBashCommands`, `<bash-input>`, `<bash-stdout>`, `<bash-stderr>`, and `bash-exit-code` `[binary-read]`.
- `!!echo double-bang` is not a mode of its own: the command was `!echo double-bang [NO-TOOL]` (`<bash-input>!echo double-bang [NO-TOOL]</bash-input>`), sent to the model like the first; again only `Stop` ran (21.35) `[probe]` b1. `[docs]` interactive-mode.md:351-372 names `!` only.
- Since no tool hook runs, there is no input (`tool_name`, `tool_input`, `tool_use_id`) and no block to observe. A blocking `PreToolUse` hook was not tried, as no `PreToolUse` ran. `[docs]` interactive-mode.md:366: shell mode "Doesn't require Claude to interpret or approve the command".

### `-p` and stream-json

- Plain `-p "!echo bang-p [NO-TOOL]"`: an ordinary prompt. `UserPromptSubmit` ran with `prompt: "!echo bang-p [NO-TOOL]"`, the model got that text, no shell ran, `Stop` ran, and the output was `Done.` `[probe]` b4.
- Stream-json user message `!echo bang-sj [NO-TOOL]`: the same; an ordinary prompt with `UserPromptSubmit` and `Stop` `[probe]` b3.

### `!` in a skill body (injected commands)

- Typed `/probeplug:hbang one`: `UserPromptSubmit`, `UserPromptExpansion`, then `PreSkillShellCommand` with `tool_name: "Bash"`, `tool_input.command: "echo injected-ran"`, `command_name: "probeplug:hbang"`, `invoked_by: "user"`. The skill's own `PreSkillShellCommand` hook did not run on this first load; no `PreToolUse` ran for the injected command, and the model got `Injected: injected-ran` in the skill text `[probe]` s6, b1. A second load (`/probeplug:hbang two`) ran the skill's own `PreSkillShellCommand` hook too `[probe]` s6.
- `[docs]` hooks.md:1696-1765 (`PreSkillShellCommand`, v2.1.332+): "A skill's injected commands run without the hooks in its own frontmatter on its first load in a session"; a block replaces the output with `[not run: blocked by hook: <reason>]`; `tool_use_id` "names no tool call". hooks.md:1906: `PreToolUse` does not fire for injected commands.

## 2. Pi 1.9.1

- The event: `UserBashEvent { type: "user_bash"; command: string; excludeFromContext: boolean; cwd: string }`, where `excludeFromContext` is "True if !! prefix was used (excluded from LLM context)" `[Pi 1.9.1 core/extensions/types.d.ts:927-935]`. Handler result: `{ operations: BashOperations } | { result: BashResult }` or `undefined` `[types.d.ts:1129-1136]`; registration `pi.on("user_bash", ...)` `[types.d.ts:1277]`. `BashResult` holds `output`, `exitCode`, `cancelled`, `truncated`, and optional `fullOutputPath` and `fullOutputError` `[Pi 1.9.1 core/bash-executor.d.ts:15-28]`; `BashOperations.exec(command, cwd, { onData, signal, timeout, env })` `[core/tools/bash.d.ts:38-52]`.
- Dispatch: handlers run in order; the first that returns a value wins; an invalid value throws `Invalid user_bash handler result: return undefined for local execution or exactly one valid { operations } or { result } object`; a handler error is reported and thrown again `[Pi 1.9.1 core/extensions/runner.js:988-1014]`. `docs/extensions.md:1078-1110` and `:3281`: "`user_bash` errors block the command instead of falling through to local execution"; a valid `result` "records the completed command without executing it".
- Interactive: a submitted line that starts with `!` is handled before the prompt path, so no `input` event fires for it. `!!` sets `excludeFromContext`; the command is the text after the prefix, trimmed; an empty command falls through to a normal prompt; a second command while one runs is refused with a warning `[Pi 1.9.1 modes/interactive/interactive-mode.js:2869-2885]`. `handleBashCommand` emits `user_bash`; on a throw it stops (no local run); a `result` is shown and recorded; otherwise `session.executeBash(command, onChunk, { excludeFromContext, operations })` runs it `[interactive-mode.js:6143-6205]`.
- After the run, Pi records a `bashExecution` message `[Pi 1.9.1 core/agent-session.js:3313-3391]`, which reaches the model as `` Ran `<command>` `` plus the fenced output, `(no output)`, `(command cancelled)`, or `Command exited with code <n>` `[Pi 1.9.1 core/messages.js:21-39,87-94]`; a `!!` result stays out of the model's context. Pi starts no model run after a `!` line (no call in `handleBashCommand` or `executeBash` starts one); the output waits for the next prompt.
- RPC: the `bash` command emits `user_bash` and returns the result `[Pi 1.9.1 modes/rpc/rpc-mode.js:459-478]`. Print mode has no `!` handling, so `pi -p "!ls"` is a prompt to the model, and `input` fires for it as for any prompt.

## 3. This codebase (commit `e98ca305`)

- No extension file subscribes to `user_bash` (`git grep user_bash` at `e98ca305` finds nothing under `extensions/`).
- The hooks bridge runs `UserPromptSubmit` and `UserPromptExpansion` from `input` `[repo bridges/hooks/event-router.ts]` (ARCHITECTURE.md, "Hooks bridge, Pi events"), so a typed `!` line runs neither today, and a `-p "!ls"` prompt runs `UserPromptSubmit` as a prompt, both as Claude Code does (section 1).
- `PreSkillShellCommand` is not an admitted event `[repo domain/components/hook-events.ts:52-67]`. The `!` commands of a typed command run through `contextShell` `[repo orchestrators/command-invocation.ts:204]`; the model's read of a skill does not run them (D-CF1-03).

## Decision inputs

### (a) Hooks for a typed `!` line

- Claude Code: none of `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `PermissionRequest`, `UserPromptSubmit`, `UserPromptExpansion`, or `PreSkillShellCommand` runs for a typed `!` line (section 1).
- Options: A. no `user_bash` handler; record the parity in `docs/hooks-compatibility.md` (the ROADMAP's "else" branch); B. run the tool hooks on `user_bash` anyway.
- Recommendation: A. B would make a plugin's `Bash` guard block commands that Claude Code lets the user run, and a throwing `user_bash` handler blocks the user's command outright (section 2), which adds a failure path Claude Code does not have. HEVT-10 then closes with a docs row and no code.

### (b) The automatic reply after a `!` line

- Claude Code: the output goes to the model, which answers at once, and that turn runs `Stop` (not `UserPromptSubmit`); `respondToBashCommands: false` turns this off (section 1).
- Pi: Pi records the output and starts no run, so no `Stop` follows a `!` line. This is a Pi behavior outside the hooks bridge, stated as a fact; the phase changes nothing here.
- Recommendation: record it in the docs row of (a) as a known difference of the host, not of the hooks.

### (c) `!!`

- Claude Code has no `!!` mode: the second `!` is part of the command. Pi's `!!` keeps the output out of the model's context (section 2).
- Recommendation: nothing to do for hooks (neither form runs one); mention in the docs row that `!!` is Pi's own.

### (d) `!` in `-p` and stream-json

- Claude Code and Pi agree: the line is a prompt and runs `UserPromptSubmit` (sections 1 and 3). No change.

### (e) Injected `!` commands of skills and commands

- Claude Code runs `PreSkillShellCommand`, not `PreToolUse`, for them (section 1). That event is outside this phase; it belongs with the skill and command model (D-CF1-03) and is listed here only so the docs row does not claim that `!` commands of a skill run tool hooks.

## Not verified

- The interactive screen text after a `!` line and with `respondToBashCommands: false`.
- A `!` line typed while a turn runs (queued, changelog.md:72 and :90).
- Whether a `!` command that needs sandbox network access raises `permission_prompt` (`Notification`).
- Backgrounding a `!` command with `Ctrl+B`.
