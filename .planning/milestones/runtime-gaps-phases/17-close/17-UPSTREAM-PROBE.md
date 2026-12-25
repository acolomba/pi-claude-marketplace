# Phase 17: Close - Upstream Probe

**Probed:** 2026-12-23, Claude Code 2.1.357 (the installed CLI, `claude --version`).

**Method:** `.agents/skills/claude-code-compat-research`. Each run had its own network namespace with loopback only, a throwaway home and `CLAUDE_CONFIG_DIR`, a dummy key, and a stub model server that logged each request. All runs used `claude -p` with streamed JSON input. The plugin under test, `p1`, came from `--plugin-dir`, unless a line says "installed". Runs, logs and the scripts that made them are in `/var/tmp/rg/p17-research/cc/`.

- `[probe]`: a run, named by its folder under `runs/`.
- `[docs]`: `code.claude.com/docs/en/hooks.md`, `skills.md` and `changelog.md`, downloaded 2026-12-23.
- `[strings]`: a string in the 2.1.357 binary. A string alone does not prove behavior.

## A. A malformed hook entry, by event

Each plugin held one bad entry on the event under test, a good `command` hook in the same group, a good `command` hook in a second group of that event, two good `command` hooks on `UserPromptSubmit` and `Stop`, and one skill. The skill shows whether the plugin loaded at all.

**The two outcomes** `[probe]` `A-*`, `A2-*`

| Events | One bad entry does this |
| --- | --- |
| `PreToolUse`, `PermissionRequest`, `PreSkillShellCommand` | The whole plugin does not load: no hook of any event runs, and its skill is gone too |
| Every other event tried | Only that entry is ignored. The other hooks of the same group, the other groups, and the skill all work |

The debug lines, with the plugin path shortened to `<run>`:

```text
[WARN] Failed to load session plugin from <run>/plugin: hooks.PreToolUse.0.hooks.0: Invalid mcp_tool hook (input: Invalid input: expected record, received string) — a PreToolUse/PermissionRequest hook that cannot be loaded may be what guards the permissions declared beside it, so nothing it sits in is applied until the entry is fixed or removed
[WARN] Plugin p1: hooks.UserPromptSubmit.0.hooks.0: Invalid mcp_tool hook (input: Invalid input: expected record, received string); entry ignored
```

- The first text names two events, but a bad entry on `PreSkillShellCommand` gives the same text and the same outcome, with that event's name in the path `[probe]` `A-inputstr-PreSkillShellCommand`, `A2-*`, `G-inst-PreSkillShellCommand`.
- "Every other event tried", with a string as `input`: `UserPromptSubmit`, `UserPromptExpansion`, `PostToolUse`, `PostToolUseFailure`, `PostToolBatch`, `PermissionDenied`, `Stop`, `StopFailure`, `Interrupt`, `SessionStart`, `SessionEnd`, `Setup`, `PreCompact`, `PostCompact`, `Notification`, `SubagentStart`, `SubagentStop`, `TaskCreated`, `TaskCompleted`, `TeammateIdle`, `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `FileChanged`, `WorktreeCreate`, `WorktreeRemove`, `Elicitation`, `ElicitationResult`, `InstructionsLoaded`, `MessageDisplay`, `PreModelSwitch`, `PostModelSwitch` `[probe]` `A-inputstr-*`.
- Not every event fired in these short runs. `Notification` is one that did not. There the evidence is the debug line, the count `Registered 4 hooks from 7 plugins` (the four good hooks), and the good hooks that ran on the other events.

**By kind of fault.** The first eight kinds were run on `PreToolUse`, `UserPromptSubmit`, `PostToolUse`, `Stop`, `SessionStart`, `SessionEnd`, `PreCompact`, `Notification` and `SubagentStop`. The outcome follows the table above for each kind marked "bad entry" `[probe]` `A-<kind>-<event>`.

| Entry | Result | Text in the brackets of the debug line |
| --- | --- | --- |
| `input` is a string | bad entry | `Invalid mcp_tool hook (input: Invalid input: expected record, received string)` |
| `input` is a list | bad entry | `Invalid mcp_tool hook (input: Invalid input: expected record, received array)` |
| `input` is `null` | bad entry | `Invalid mcp_tool hook (input: Invalid input: expected record, received null)` |
| no `server` | bad entry | `Invalid mcp_tool hook (server: Invalid input: expected string, received undefined)` |
| no `tool` | bad entry | `Invalid mcp_tool hook (tool: Invalid input: expected string, received undefined)` |
| `timeout` is `"5"` | bad entry | `Invalid mcp_tool hook (timeout: Invalid input: expected number, received string)` |
| `command` hook without `command` | bad entry | `Invalid command hook (command: Invalid input: expected string, received undefined)` |
| `type` is `"nosuch"` | bad entry | `Unknown hook type "nosuch"` |
| `mcp_tool` with an unknown `onFailure` word | loads, see below | none |
| `command` or `http` with an unknown `onFailure` word | bad entry | `Invalid command hook (onFailure: Invalid option: expected one of "continue"\|"block")`, or `Invalid http hook (…)` |

**An unknown `onFailure` on `mcp_tool` acts as `"block"`** `[probe]` `F-mcp-*`, `F-cmd-*`, `G-http-bogus-*`. The hook's tool answered with an error on `PreToolUse` and on `UserPromptSubmit`.

| `onFailure` | `mcp_tool` | `command` that exits 1 |
| --- | --- | --- |
| not set, or `"continue"` | the action goes on | the action goes on |
| `"block"` | blocked | blocked |
| `"bogus"`, `""`, `1`, `null` | blocked, with the text `failed; blocking because onFailure is "block"` | a bad entry, so the hook never runs |

The page `claude-mcp-tool-hooks.md` says of the run `bad-onfail` that the word has no effect. That run's hook succeeded, so it could not show this.

**Installed from a marketplace** `[probe]` `G-inst-*`

- `claude plugin install` succeeds with a bad entry on a strict event (`rc=0`), and reports nothing.
- `claude plugin list` then shows `Status: ✘ failed to load` and `Error: hooks.PreToolUse.0.hooks.0: Invalid mcp_tool hook (…) — a PreToolUse/PermissionRequest hook …`. A second plugin of the same marketplace loads and runs its hooks.
- `claude plugin validate` fails (`rc=1`) for `PreToolUse` and `PreSkillShellCommand`. For `PostToolUse` it passes with the warning `…; entry ignored at runtime` (`rc=0`).

## B. `paths` on a plugin skill

Six items: a plugin skill and a project skill, each with `paths: "*.foo"`; the same two with a list, `- "**/*.foo"`; and a plugin command and a project command with `paths: "*.foo"`. Each side also had one skill without `paths`.

| Item | In the skill list of the first request | After a Read of `b.txt` | After a Read of `a.foo`, or a Write of `new.foo` |
| --- | --- | --- | --- |
| project skill with `paths` (both forms) | no | no | listed in a new reminder on that tool result |
| plugin skill with `paths` (both forms) | yes | yes | no new listing |
| plugin command, project command with `paths` | yes | yes | no new listing |

`[probe]` `B-read`, `B-edit`. The debug log counts only the project skills: `[skills] 2 conditional skills stored (activated when matching files are touched)`, then `[skills] Activated conditional skill 'projpaths' (matched path: a.foo)`.

- Before a match, the project skill cannot be started at all. The Skill tool answers `Unknown skill: projpaths`. A typed `/projpaths` reaches the model as text with `The user's message starts with the slash command /projpaths, but no command with that name is available in this session, so it did not run.` `[probe]` `B-tool`, `B-typed`
- The plugin skill and the plugin command with `paths` start from the first turn, typed and through the Skill tool `[probe]` `B-tool`, `B-typed`.
- The skills page says that plugin skills can use "every field in the table above", and names no exception for `paths` on them. It does say that a command file accepts the same fields "except `name` and `paths`" `[docs]` skills.md:185, 402, 448.

In one line: a plugin author who sets `paths` on a skill or command gets no effect; the skill is always listed and always runs.

## C. The `Interrupt` hook event

New in 2.1.335 `[docs]` hooks.md:3259.

- **When.** An interrupt ends the main conversation's turn `[docs]`. It ran when a `control_request` of subtype `interrupt` came during a slow Bash call, during a slow model answer, and during a foreground subagent's Bash call (once, for the main turn) `[probe]` `C-tool`, `C-stream`, `C-sub`. It did not run for the same request with no turn open `[probe]` `C-idle`, nor when a `PreToolUse` hook ended the turn with `continue: false` `[probe]` `C-precont`. `Stop`, `StopFailure` and `PostToolUseFailure` did not run for an interrupted turn `[probe]` `C-tool`. It does not run while Claude Code exits, or when queued messages are sent with `Ctrl+Enter` `[docs]`.
- **Matcher.** It tests `source`: `user`, `session` or `system` `[docs]`. For `user`: no matcher, `*`, `user`, `user|system` and `us.*` ran. `session`, `system`, `stop` and `Bash` did not `[probe]` `C-tool`.
- **Input.** The common fields, `source`, `reason` (`stop`, `permission_denied`, `rewind`, `other`), and at times `via` (`terminal`, `client`) `[docs]`. A `PermissionRequest` hook that denied with `"interrupt": true` gave `"source":"system","reason":"permission_denied"` and no `via` `[probe]` `C-permreq`. From `C-tool` `[probe]`:

```json
{
  "session_id": "055d5a5e-…", "transcript_path": "<config>/projects/…/055d5a5e-….jsonl", "cwd": "<proj>",
  "prompt_id": "b6065b7e-…", "permission_mode": "default", "effort": { "level": "high" },
  "model": "claude-opus-4-6", "context_window": { "context_window_size": 200000 },
  "hook_event_name": "Interrupt", "source": "user", "reason": "stop", "via": "client"
}
```

- **Handler types.** `command`, `http` and `mcp_tool` `[docs]`. All three ran. A `prompt` and an `agent` hook did not run, made no model request, and left no debug line `[probe]` `C-types`.
- **Output.** Ignored, except `terminalSequence` `[docs]`. `systemMessage`, `decision: "block"`, `continue: false`, plain text, exit 1, exit 2, and exit 1 with `onFailure: "block"` changed nothing: no text reached the model or the output stream, and the next turn ran `[probe]` `C-out`, `C-of`. `hookSpecificOutput` with `hookEventName: "Interrupt"` is refused in the debug log: `Hook JSON output validation failed — hookSpecificOutput.hookEventName: expected one of …` `[probe]` `C-out`.
- **Timeout.** 30 seconds by default `[docs]`. A hook of 60 seconds was stopped after 30.05 seconds `[probe]` `C-timeout`. The next prompt does not wait for the hook: with an 8 second hook, the next model request went out about 8 seconds before the hook ended `[probe]` `C-during`. `async` and `asyncRewake` are ignored on this event `[docs]`; an `asyncRewake` hook that exited 2 woke nobody `[probe]` `C-async`.
- `--include-hook-events` reports no `hook_started` or `hook_response` for this event `[probe]` `C-tool`.

## D. The `PreSkillShellCommand` hook event

New in 2.1.332 `[docs]` hooks.md:1772.

- **When.** Once for each `!` command (inline and ` ```! ` block) in the body of a skill or command, after the permission check and before any of them runs `[docs]`. Three commands gave three hook runs `[probe]` `D-who`. `PreToolUse` and `PostToolUse` do not run for these commands `[probe]` `D-who`. When one command failed the permission check, the invocation failed, and the hook still ran for the other two `[probe]` `D-noperm`.
- **Whose skills.** A hook in plugin `p1` ran for the skills and command files of `p1`, of another plugin `p2`, and of the project, and for a `context: fork` skill `[probe]` `D-who`. It ran for a typed start, a start by the Skill tool, and an agent's `skills:` preload `[probe]` `D-model`.
- **A skill's own hook.** A `PreSkillShellCommand` hook in the skill's own frontmatter did not run on the first load, and ran on the second `[probe]` `D-ownfm`, `[docs]` hooks.md:1778.
- **Matcher.** It tests the tool's name, `Bash` or `PowerShell` `[docs]`. No matcher, an empty one, `*`, `Bash` and `Bash|PowerShell` ran. `PowerShell`, `echo`, `.*INJ.*`, `sh1` and `p1:sh1` did not. So it tests neither the command nor the skill. `if` tests the command: `Bash(echo *)` ran, `Bash(ls *)` did not `[probe]` `D-match`.
- **Input.** The common fields and those below `[docs]`. In a subagent's preload, `agent_id` and `agent_type` come too `[probe]` `D-model`. From `D-who` `[probe]`, without the common fields:

```json
{
  "hook_event_name": "PreSkillShellCommand", "tool_name": "Bash", "tool_input": { "command": "echo INJ-P1SK-A" },
  "tool_use_id": "0765335b-96fd-4128-80ca-0bcc425bad06:inner:preamble-1",
  "command_name": "p1:sh1", "command_source": "plugin", "invoked_by": "user"
}
```

`command_source` was `projectSettings` for a project skill. `invoked_by` was `user`, `claude` (Skill tool) and `other` (preload). For a Skill tool call, `tool_use_id` is that call's id with `:preamble-<n>` `[probe]` `D-who`, `D-model`. Arguments are already filled in: `echo INJ-P1SK-B typed-args` `[probe]` `D-who`.

**What an answer does** `[probe]` `D-out-*`. The skill had other commands too, and those ran in each row but the one for `continue: false`.

| Answer | Command | What the model reads in its place |
| --- | --- | --- |
| exit 0, plain text, `permissionDecision: "allow"`, `decision: "approve"` | runs | its output |
| `additionalContext` | runs | its output; the context is lost |
| `systemMessage` | runs | its output; the user sees `PreSkillShellCommand:Bash says: SM-PS` |
| exit 2 | blocked | `[not run: blocked by hook: <stderr> This hook comes from the p1@inline plugin.]` |
| `permissionDecision: "deny"` (with either event name), `decision: "block"` | blocked | `[not run: blocked by hook: <reason>]` |
| `"ask"`, `"defer"` | blocked | `[not run: blocked by hook: <reason>]`; for `defer`, the reason is `the hook asked for approval, which a skill can't wait for` |
| `updatedInput`, also with `"allow"` | blocked | `[not run: blocked by hook: the hook changed the command, which isn't supported here]` |
| `continue: false` | none runs | no request; the turn ends with `Operation stopped by hook: <stopReason>` |
| exit 1, or a timeout | runs | its output; the user sees `Ran anyway in /p1:sh1: <command> (hook failed: <stderr>)` or `(hook timed out)` |
| the same with `onFailure: "block"` | blocked | `[not run: blocked by hook: [<hook>]: failed; blocking because onFailure is "block" <stderr>]`, or `timed out;` |
| a `prompt` or `agent` hook | blocked | `[not run: blocked by hook: prompt and agent hooks don't run on PreSkillShellCommand]` |
| `async: true`, exit 2 | runs | its output; a later note says that the hook "didn't block anything" |

- For a blocked command, the user also sees `Not run in /p1:sh1: <command> (blocked by hook: <reason>)` `[probe]`.
- So it can block a command. It cannot change one, and it cannot add context.
- **Handler types.** `command`, `http`, `mcp_tool` `[docs]`. `command` and `mcp_tool` ran `[probe]` `D-out-*`.
- **Timeout.** The page names no own default, so the general 600 seconds hold `[docs]` hooks.md:976-988.

## E. `metadata`, `license` and `compatibility`

- `metadata`: "Claude Code doesn't act on its contents, and drops a value that isn't a map." `license` and `compatibility`: "Claude Code accepts the field but doesn't act on it." `[docs]` skills.md:438-440.
- `metadata` and `license`: the only strings are a validator's, `'metadata' must be a mapping (key: value pairs); got … It is dropped at load time.`, and the `license` of `plugin.json`, another field `[strings]`.
- `compatibility` contradicts the page `[strings]`. The binary holds `compatibility:` beside the Skill tool's texts, and this one for the model: `The result of this Skill call holds the skill's` `` `compatibility` `` `line, which the skill's author wrote. If it says that the skill needs the person's own computer or private network, such as a tool installed there, a VPN or a local server, and nothing here can reach it, Claude says briefly what the skill needs and that it only works there, …`
- In local runs, none of the three values reached any model request, in the system prompt, the tools or the messages. This held for a plugin skill, a project skill, a plugin command, a fork and an agent's preload, typed and by the Skill tool `[probe]` `E-model`, `E-typed`. It also held with `CLAUDE_CODE_REMOTE=1`, and with `CLAUDE_CODE_REMOTE=true` and `CLAUDE_CODE_ENTRYPOINT=remote` `[probe]` `E-remote`, `E-remote2`.
- So the binary has code for `compatibility` that these runs did not reach. The text speaks of a session that cannot reach the user's computer.

## Not verified

- A. Whether a settings file or a skill's frontmatter treats a bad entry the same way. The good hooks of `Notification` and of the other events that did not fire were seen as registered, not as run.
- B. Plugin skills on a file that a subagent reads, and `paths` in the interactive terminal's `/` menu.
- C. The keys `Esc` and `Ctrl+C`, the values `session`, `rewind`, `other` and `terminal`, `terminalSequence`, and an interrupt while Claude Code exits.
- D. An `http` hook, auto mode, `bypassPermissions` (the rig runs as root, and Claude Code refuses that mode there), PowerShell, and the 600 seconds measured in a run.
- E. When Claude Code sends the `compatibility` line: the condition is not known, and a feature flag of the server cannot be set offline.
