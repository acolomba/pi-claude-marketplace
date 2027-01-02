# Claude Code skill hooks -- evidence

This report is from 2026-12-16, with an update of 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

Claude Code adds a plugin skill's `hooks` to the session when you type the skill or the model calls `Skill`. Pi 1.9.1 exposes the result of a file read, so the extension uses the model's read of the staged `SKILL.md` for the second case.

Under `extensions/pi-claude-marketplace/`, `domain/skill-hooks.ts` reads the event map, `orchestrators/skill-hooks.ts` starts the hooks and `bridges/hooks/skill-hook-overlay.ts` keeps them alongside the plugin's own hooks. `orchestrators/skill-hooks-entry.ts` records changes for `edge/skill-hooks.ts` to replay on reload (FMRUN-06, D-RG10-01 to D-RG10-05). See [Skill hooks](../hooks-compatibility.md#skill-hooks).

## Source

The probe used the installed Claude Code 2.1.348 on 2026-12-16, following `.agents/skills/claude-code-compat-research`. The Pi package was `@earendil-works/pi-coding-agent` 1.9.1. The optional peer pi-subagents was 0.89.2.

- `[docs]` identifies the copies of `code.claude.com/docs/en/hooks.md`, `skills.md` and `changelog.md` downloaded that day. Line numbers refer to those copies.
- `[binary-read]` marks a string found with `grep -a` in `<claude-binary>`, the installed CLI.
- `[probe]` identifies a sandbox run (s1, s1b and s2 through s12). Only loopback was available. A local stub logged requests and scripted Bash, Skill, Read and background Agent calls or a reply without tools. The CLI had a temporary home and configuration directory and a dummy API key. No request left the machine.
- `[Pi 1.9.1]` marks a read of the installed package under `dist/`. `[repo]` marks a read of the extension.

The driver ran `claude -p --input-format stream-json --output-format stream-json --verbose --model claude-opus-4-6 --plugin-dir <tmp>/plugin --debug-file <tmp>/debug.log`. A second process used `--resume <id>`. Run s8 used plain `-p`. Here `<tmp>` stands for the temporary tree and `<id>` for a session identifier.

A later run, `o1`, measured `once` in Claude Code 2.1.357 on 2026-12-23. It ran in its own network namespace with no network, with a temporary home, a stub model on the loopback address and no credentials. In each case one plugin skill was typed, and five matching calls or stops followed. For `UserPromptSubmit`, the line that starts the skill does not reach its hooks, so four prompts followed.

Settings hooks logged every event. The `probeplug` fixture logged each skill hook's tag, arguments, standard input and plugin, project and skill variables. From s4 on, `hooks/hooks.json` also logged two `PreToolUse` hooks for Bash, one identical to a skill hook.

## 1. The shape Claude Code accepts

- The value is a map keyed by event in the settings format. `[docs]` skills.md:435, hooks.md:707-733.
- Claude Code checks each skill at startup `[probe]` s1. It rejected a string (`hbad`) and a list (`hlist`). The error explained that a missing permission hook could leave the skill's permissions unguarded. Both skills loaded without hooks or `allowed-tools`. Typing `/probeplug:hbad` registered nothing `[probe]` s4.
- Claude Code warned about `FooEvent` in `hbadev` and ignored only that entry. Its valid `PreToolUse` hook ran `[probe]` s1, s4.
- Legacy commands (`commands/*.md`) ran without registering hooks `[probe]` s4, s10, s11. Claude Code reported a top-level `PreToolUse/PermissionRequest` for both `hcmd` (nested map) and `hcmd2` (JSON flow map), even though both put `PreToolUse` under `hooks`. The command with only `Stop` (`hcmd3`) produced neither an error nor a registration.
- The active skill ran `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse` and `Stop`. The shell command in `hbang` also triggered the skill's own `PreSkillShellCommand` `[probe]` s1, s6.
- Claude Code registered `SessionStart` and `SubagentStop` but ran neither for `/compact`. A background child also ended without triggering the skill's `SubagentStop` `[probe]` s1, s12. In [idle notification run n5](claude-idle-notification.md), the registered `Notification` hook did not run for `idle_prompt`.
- A `Bash` matcher selected only `Bash` among `Bash`, `Read` and `Skill` `[probe]` s1, s2. Settings matcher rules apply `[docs]` hooks.md:707.
- Claude Code removed the `once: true` hook after its first successful run. It skipped the next turn and ran again when the skill restarted `[probe]` s1. Only skill hooks honor `once`. Failure, exit 2 or timeout keeps the hook. Removing it leaves another skill's identical hook intact `[docs]` hooks.md:453, changelog.md:4914. The later run confirmed that a `command` hook stays after exit 1 and after exit 2, and that a `prompt` hook stays after a failed call `[probe]` o1. See [Once by event and matcher](#once-by-event-and-matcher).
- Variables and environment (shell-form `command`) `[probe]` s1, s7, s11:
  - Claude Code puts no value into the command text: `'${CLAUDE_PLUGIN_ROOT}'` in single quotes reached the script as written; in double quotes the shell expanded it. A plugin `hooks.json` hook behaves the same. The debug line shows the command with the root filled in, for display only.
  - The hook's environment holds `CLAUDE_PLUGIN_ROOT` (the plugin root) and `CLAUDE_PROJECT_DIR`; it has no `CLAUDE_SKILL_DIR` (a `"${CLAUDE_SKILL_DIR}"` argument arrived empty) and no `CLAUDE_PLUGIN_DATA`, which a plugin `hooks.json` hook of the same run had.
  - A skill hook whose command names `${CLAUDE_PLUGIN_DATA}` does not run: `Hook failed to run (PreToolUse:Bash): Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only). Command: ...` in the debug log; nothing in the stream-json output `[probe]` s1; the text is in the binary `[binary-read]`.
  - `[docs]` skills.md:518 lists `${CLAUDE_SKILL_DIR}` substitution in the skill's markdown and `allowed-tools`, not in hooks; hooks.md:725 shows `"${CLAUDE_PROJECT_DIR}"` in a skill hook.
- Order beside the plugin's own hooks: matching hooks start together; the log order of `plugin-pre`, `dup-pre`, and a skill's `PreToolUse` changed from event to event `[probe]` s4, s6. `[docs]` hooks.md:435 ("its matching hooks run in parallel").
- The same handler twice `[probe]` s1, s10:
  - The same skill started twice: one copy (`Registered 10 hooks` again, each hook ran once per event).
  - Two skills of one plugin with the same command (`hdupa`, `hdupb`): one run per event.
  - The same command in the plugin's `hooks.json` and in its skill (`dup-pre`): one run per event, and that run had the skill's environment (no `CLAUDE_PLUGIN_DATA`) on every event after the skill started.
  - `[docs]` hooks.md:437 says "A plugin's or skill's copy of the same handler stays separate"; for a skill of the same plugin, the probe shows one run.

## 2. When the hooks become active

| Start                                                            | Hooks registered?                                                                                                                                                                                                                                                                                                           | Evidence                                                                                                                                                        |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Typed skill `/probeplug:hsk go`                                  | yes, after the line's `UserPromptSubmit` and `UserPromptExpansion` and before the first model request (`Added session hook for event ...` x10, `Registered 10 hooks from skill 'probeplug:hsk'`). The starting line's `UserPromptSubmit` and `UserPromptExpansion` do not reach them; the first tool call of that turn does | `[probe]` s1; `[docs]` changelog.md:5228 ("a skill's own front-matter `UserPromptSubmit` hook to first run on the prompt after the one that invokes the skill") |
| Typed legacy command (`commands/*.md`)                           | no (section 1)                                                                                                                                                                                                                                                                                                              | `[probe]` s4, s10, s11                                                                                                                                          |
| `Skill` tool call by the model                                   | yes, at the call; the next `Bash` call of the same turn ran them                                                                                                                                                                                                                                                            | `[probe]` s2; `[docs]` hooks.md:712, changelog.md:13764                                                                                                         |
| The model's `Read` of the plugin's `SKILL.md`                    | no: no registration, and no skill hook ran in that turn or the next                                                                                                                                                                                                                                                         | `[probe]` s3                                                                                                                                                    |
| Fork (`context: fork`), typed or by the `Skill` tool             | no, neither in the child nor in the main session. The debug log shows `Cleared all session hooks for session <id>` at the child's start                                                                                                                                                                                     | `[probe]` s4, s11                                                                                                                                               |
| A skill preloaded by an agent (`skills: [hsk]`)                  | no: `Preloaded skill 'hsk'`, then only the plugin hooks ran in the child                                                                                                                                                                                                                                                    | `[probe]` s5                                                                                                                                                    |
| A subagent started while the skill is active in the main session | the skill's hooks did not run for the child's `PreToolUse`, `PostToolUse`, or `SubagentStop`; they ran again in the main session, including for the automatic `<task-notification>` turn                                                                                                                                    | `[probe]` s12                                                                                                                                                   |

## 3. How long they stay

| Event                                                        | Result                                                                                                  | Evidence                           |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Next prompts                                                 | stay                                                                                                    | `[probe]` s1, s2                   |
| A second start of the same skill                             | registered again, no duplicate run, a removed `once` hook armed again                                   | `[probe]` s1                       |
| `/compact` (manual)                                          | stay                                                                                                    | `[probe]` s1                       |
| `/reload-plugins` (stream-json)                              | stay; the command answered `Reloaded: 1 plugin · 13 skills · 6 agents · 2 hooks · 0 plugin LSP servers` | `[probe]` s7                       |
| `/clear`                                                     | removed: `SessionEnd` `clear`, `SessionStart` `clear` with a new session id, and no skill hook after    | `[probe]` s1b                      |
| Process end                                                  | `SessionEnd` `other`, gone                                                                              | `[probe]` s1                       |
| `--resume <id>` in a new process                             | gone: `SessionStart` `resume`, no skill hook on the next prompt                                         | `[probe]` s1                       |
| `/resume` inside a session                                   | removed                                                                                                 | `[docs]` hooks.md:712 (not probed) |
| `--continue`, plugin disable or uninstall during the session | not probed                                                                                              |                                    |

## Once by event and matcher

`[probe]` All results in this section come from the run `o1`. The first table gives the number of times that the hook ran. The first three columns after the event have `once: true` and a hook that succeeds every time.

| Event and matcher                                               | `command`, exit 0 | `prompt`, `ok: true` | `agent`, `ok: true` | Without `once`                     |
| --------------------------------------------------------------- | ----------------- | -------------------- | ------------------- | ---------------------------------- |
| `PreToolUse` and `PostToolUse`, matcher `Bash`                  | 1                 | 1                    | 1                   | 5 for each type                    |
| `PreToolUse` and `PostToolUse`, no matcher                      | 5                 | 5                    | 5                   | `prompt` 5, others not run         |
| `PreToolUse` and `PostToolUse`, matcher `""`, `"*"` or `"Ba.*"` | 5                 | not run              | not run             | not run                            |
| `PostToolUse`, matcher `"Bash\|Read"`                           | 5                 | not run              | not run             | not run                            |
| `UserPromptSubmit`, no matcher                                  | 1                 | 1                    | not run             | `prompt` 4, others not run         |
| `Stop`, no matcher                                              | 1                 | 1                    | 1                   | `command` 5, `agent` 5, `prompt` 1 |

On the two tool events, `once` removed the hook only when the matcher was exactly the tool's name. On `Stop`, a skill's `prompt` hook without `once` also ran only once, and it was gone after `ok: true` or `impossible: true`. The same `Stop` prompt hook in the plugin's `hooks/hooks.json` ran five times.

The second table shows which answers count as a success. The hooks have `once: true`, and on tool events the matcher is `Bash`.

| Result of the hook                                      | Hook afterwards                          |
| ------------------------------------------------------- | ---------------------------------------- |
| `prompt`, `ok: true`                                    | removed                                  |
| `prompt`, `ok: false`                                   | stays, and a later `ok: true` removes it |
| `prompt`, a failed call (HTTP 400)                      | stays                                    |
| `prompt`, a reply that is not JSON                      | stays                                    |
| `prompt` on `Stop`, `ok: false` with `impossible: true` | removed                                  |
| `command`, exit 0                                       | removed                                  |
| `command`, exit 1 or exit 2                             | stays                                    |

For each removal on a tool event, the debug log has a line such as `Removing one-shot hook for event PostToolUse in skill 'p1:onc'`. The runs for `http` and `mcp_tool` are in [once in a skill](claude-http-hooks.md#once-in-a-skill-and-postcompact) and [the MCP tool hook page](claude-mcp-tool-hooks.md#once).

## 4. Trust, settings, and limits

- In plain `-p` mode a project skill under `.claude/skills/` ran its hook before the user accepted the folder's trust dialog `[probe]` s8. Project skills follow the workspace trust rule for settings hooks `[docs]` hooks.md:731.
- With `disableAllHooks: true`, no settings, plugin or skill hook ran. The debug log still reported ten registrations for `probeplug:hsk` `[probe]` s9.
- Under `strictPluginOnlyCustomization`, a plugin skill keeps its frontmatter hooks `[docs]` hooks.md:739. Auto mode ignores approvals from hooks of skills, commands and agents `[docs]` changelog.md:395.
- Each source can register up to 1,024 hooks and 16,384 matcher characters per session. Each plugin counts as one source. A matcher counts once per hook under it. Above either limit the skill registers nothing and the debug log says so `[docs]` hooks.md:742-749, changelog.md:4859. The binary contains `registers none of its hooks and grants no tools` and `the skills of one source hold at most` `[binary-read]`.
- Registration produced no visible output. In stream-json mode only the debug log showed a bad `hooks` value or a refused `${CLAUDE_PLUGIN_DATA}` command `[probe]` s1. The changelog says `/status` lists broken skill files `[docs]` changelog.md:2670.

## 5. Pi 1.9.1 and the extension

- `[Pi 1.9.1]` Pi has no `Skill` tool. The loader in `core/extensions/loader.js` loads modules afresh on `/reload`. In `core/extensions/types.d.ts`, `session_start` distinguishes startup, reload, new, resume and fork. `pi.appendEntry` writes custom session entries.
- `[repo]` For a typed skill, `edge/skill-aliases.ts` calls `invokeBridgedSkill` in `orchestrators/skill-invocation.ts`. It parses the staged file for run settings. For a model read, `edge/skill-read.ts` handles `tool_result`. The extension already uses this read to set effort and tool limits (D-RG5-05).
- `[repo]` A typed command goes through `edge/command-invocation.ts` and `orchestrators/command-invocation.ts`. The model's `run_plugin_command` in `edge/command-tool.ts` takes the expanded text. Both `bridges/commands/staged-command.ts` and `bridges/skills/rewrite-frontmatter.ts` preserve nested frontmatter.
- `[repo]` `domain/components/hooks.ts` parses inline event maps. Under `bridges/hooks/`, `runtime.ts` caches plugin configurations and tracks the generation. `routing-state.ts` defines the entries that `event-router.ts` groups by event in plugin name and scope order. `hook-env.ts` supplies the plugin environment.
- `[repo]` Before skill hooks ran, `domain/invocation-frontmatter.ts` listed `hooks` among dropped fields for both skills and commands. The plugin rules already merged identical handlers (D-CF5-10) and ignored `once` (D-CF5-17).

## What the extension does

**Model reads.** The staged read stands in for `Skill`. Even a read for another purpose counts. A later call in the same parallel batch falls outside the protection of the new PreToolUse hook (D-RG10-01, SKILLMODEL-01).

**Commands.** Neither typing a command nor calling `run_plugin_command` starts hooks. Install still lists `hooks` as dropped for a command (D-RG10-01).

**Children.** A forked skill, an agent preload and a start inside a pi-subagents child register nothing. A child does not inherit the parent's skill hooks (D-RG10-01).

**Lifetime.** The extension records starts, removals and spent hooks in the session. Only reload restores them, subject to the checks on the staged skill and plugin. A new session, resume or fork starts without them (D-RG10-02).

**Events.** The bridge uses its usual matchers and events except for `SessionStart`, `SubagentStart`, `SubagentStop` and `Notification`. The child events belong to a separate session. The probe saw no skill hook on session start or idle notification (D-RG10-03).

**Invalid values.** A non-map registers nothing. An unknown event loses only its own entry. The extension keeps the other run settings because Pi uses tool limits where Claude Code grants permissions (D-RG10-04).

**Environment.** A skill hook gets the plugin root and project directory. A reference to `${CLAUDE_PLUGIN_DATA}` in `command` or `args` fails before launch. The shell expands variables in shell form. The bridge fills root and project placeholders in exec form (D-RG10-03).

**Duplicates and once.** The plugin comes first in routing order, so the last copy supplies the skill environment for a shared handler. A successful run removes only that start's `once` hook. A new start arms it again (D-RG10-03).

A success removes the hook whatever its matcher is, for each of the five types `command`, `http`, `mcp_tool`, `prompt` and `agent`. For a `prompt` hook, `ok: true` is a success, and so is an answer with `impossible: true` on `Stop`. A denial, a failed call and a reply that cannot be read keep the hook (D-RG17-07).

Two measured differences stay (D-RG17-07). On tool events, Claude Code removes the hook only when the matcher is exactly the tool's name. Claude Code also removes a skill's `Stop` prompt hook without `once` after a success, and the extension keeps that hook.

**Trust and limits.** Pi must trust the project for project plugins. The extension ignores Claude Code settings, including `disableAllHooks`. It applies the documented limits per plugin and session, replacing a skill's earlier count on restart (D-LOC-01, D-RG10-03).

**Install and info.** Install names invalid values and ignored events. Only a hook that Claude Code would run and the bridge cannot run makes the plugin partial. `info` lists the dropped hooks (D-RG10-04, D-RG10-05).

## Not verified

- Exec-form (`args`) skill hooks.
- The admitted events not exercised from a skill: `PostToolUseFailure`, `StopFailure`, `PreCompact`, `PostCompact`, `SessionEnd`, `PostModelSwitch`.
- `--continue`, `/resume` inside a session, plugin disable or uninstall during a session, and a session forked with `--fork-session`.
- The hook limits, `strictPluginOnlyCustomization`, and the interactive screen or `/hooks` view of skill hooks.
- An interactive-mode run of any skill-hook case (all ran in `-p` stream-json, s8 in plain `-p`).
- Whether Claude Code keeps a `once` hook after exit 0 with a JSON block or `continue: false`, or removes a background `once` hook when the process starts.
- Whether Claude Code counts a second start of the same skill only once toward the limits and counts hooks for known events that never run from a skill.
