# Claude Code user-invocable -- evidence

This report is from 2026-12-16. The parity ledger under `docs/parity/` holds the current state.

This file records what Claude Code does when you type a skill or command whose frontmatter sets `user-invocable` to a value that is not true, and what Pi 1.9.1 gives an extension to do the same. Claude Code refuses the typed call with a fixed text, starts no model turn, and keeps the refusal for the next model request. The model can still start the skill or command. The extension follows it in `extensions/pi-claude-marketplace/domain/user-invocable.ts` (the value rule and the text), `extensions/pi-claude-marketplace/orchestrators/typed-expansion.ts` (what a typed line names), `extensions/pi-claude-marketplace/orchestrators/skill-alias-state.ts` (the table of the items that you may not type), and `extensions/pi-claude-marketplace/edge/typed-refusal.ts` (the refusal), with the alias menu in `extensions/pi-claude-marketplace/edge/skill-aliases.ts` (FMRUN-07, D-RG8-01 to D-RG8-05). The compatibility rules are in [`docs/skills-commands-compatibility.md`](../skills-commands-compatibility.md#skills-and-commands-that-you-may-not-type).

## Source

- Claude Code version: 2.1.348, the installed command-line tool, for the probe, on 2026-12-16.
- Pi version: `@earendil-works/pi-coding-agent` 1.9.1, the installed package.
- The probe ran five runs of Claude Code. Runs u1, u3, and u4 used print mode with stream-json input and output. Runs u2 and u5 used an interactive session in a pseudo-terminal (50 by 160).
- The method of `.agents/skills/claude-code-compat-research`.
- Each fact carries a tag:
  - `[docs]` is `code.claude.com/docs/en/skills.md`, read on 2026-12-16. A line number is a line of the page as it was read.
  - `[binary-read]` is a string constant in the 2.1.348 binary (`strings -n 6 <claude-binary>`). No code is quoted.
  - `[probe uN]` is a run of the 2.1.348 binary in a sandbox, with `--model claude-opus-4-6`. A local stub server took the place of the model API. It answered a user message with one `Bash` call and then `Done.`, and it answered `[SKILL <name>]` with a `Skill` call of that name. Command hooks on `UserPromptSubmit`, `UserPromptExpansion`, `PreToolUse`, `PostToolUse`, and `Stop` logged their input. The fixture plugin `probeplug` held the skills `uih` (`user-invocable: false`), `uiboth` (`false` and `disable-model-invocation: true`), `dmi` (`disable-model-invocation: true` alone), `uimodel` (`false` and `model: sonnet`), and `plain` (no field), one skill for each other value of section 2, and the command files `commands/uicmd.md` (`false`) and `commands/uicmdstr.md` (`"false"`). No request left the machine.
  - `[Pi 1.9.1 <file>:<lines>]` is a read of the installed Pi package, under `dist/`.
- Where a run printed a path or an id of the probe machine, this file shows a placeholder: `<tmp>` for a probe tree, `<claude-binary>` for the installed command-line tool, and `<id>` for a session id.

## 1. A typed call in Claude Code

| Typed                                                | Result                                                                                                    | Evidence         |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------- |
| `/probeplug:uih a b` (a skill)                       | refused                                                                                                   | `[probe u1, u2]` |
| `/uih a b` (a skill, with no plugin name)            | refused. The text names `uih`                                                                             | `[probe u1]`     |
| `/probeplug:uicmd a` (a command file)                | refused with the same text, which says "skill"                                                            | `[probe u1, u2]` |
| `/uicmd a` (a command file, with no plugin name)     | not a command. The line goes to the model as text, with a `UserPromptSubmit` and no `UserPromptExpansion` | `[probe u1]`     |
| `/probeplug:uiboth x`                                | refused, with the same text                                                                               | `[probe u1]`     |
| `/probeplug:uimodel x`                               | refused before any model switch. No request                                                               | `[probe u1]`     |
| `/probeplug:dmi x`                                   | runs                                                                                                      | `[probe u1]`     |
| `/probeplug:uih during-run`, typed while a turn runs | waits for that turn to end, then refused                                                                  | `[probe u1]`     |

The text names the item as you typed it, with no slash and no arguments:

```text
This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "probeplug:uih" skill for you.
```

`[binary-read]`: the string `This skill can only be invoked by Claude, not directly by users. Ask Claude to use the "`, and near it `" skill for you.` and the event name `cmd_not_user_invocable`.

What happens:

- No model request and no model turn. In print mode with stream-json, the refusal is an `assistant` message with `model: "<synthetic>"`. Then a `result` follows, with `subtype: success`, `is_error: false`, and the text as its `result` `[probe u1, u3]`.
- No `UserPromptSubmit` hook and no `UserPromptExpansion` hook runs for the refused line `[probe u1]`.
- The interactive screen shows the typed name and, under it, the text (`⎿  This skill can only be invoked by Claude, ...`) `[probe u2]`.
- The refusal stays in the transcript. The next model request holds three user-role text parts `[probe u1]`:
  - `<local-command-caveat>The command below was run directly in Claude Code, not sent to you as a request, and its output goes straight to the user. It's recorded here as context for later messages.</local-command-caveat>`
  - `/probeplug:uih`, the name without its arguments
  - `<local-command-stdout>This skill can only be invoked by Claude, ... for you.</local-command-stdout>`

## 2. The values

The probe tried these values of `user-invocable` in Claude Code. A value that runs is also in the `slash_commands` list of the `system init` message.

| Value                                                                                              | Typed call | In `slash_commands` | Evidence             |
| -------------------------------------------------------------------------------------------------- | ---------- | ------------------- | -------------------- |
| no key, `true`, `TRUE`, `"true"`, `"True"`, `yes`, `YES`, `"yes"`, `on`, `1`                       | runs       | yes                 | `[probe u3, u4]`     |
| `false`, `False`, `"false"`, `"FALSE"`, `no`, `"no"`, `off`, `0`, `2`, `""`, `null`, `[]`, `maybe` | refused    | no                  | `[probe u1, u3, u4]` |

So a value that is present counts as true only when it spells true: `true`, `yes`, `on`, or `1`, in any letter case. Every other value that is present refuses, `null`, an empty string, and an unknown word included. The command files tried, `false` and `"false"`, gave the same result `[probe u1]`.

The probe did not try the values below in Claude Code. The extension reads them by the same rule, which the phase research recorded as assumption A1. The unit test `test/domain/user-invocable.test.ts` pins each one. Pi's YAML reader gives the value in the second column.

| Written    | Pi reads it as       | The extension |
| ---------- | -------------------- | ------------- |
| `True`     | the boolean `true`   | runs          |
| `On`       | the string `"On"`    | runs          |
| `"1"`      | the string `"1"`     | runs          |
| `1.0`      | the number 1         | runs          |
| `0x1`      | the number 1         | runs          |
| `Y`        | the string `"Y"`     | refuses       |
| `" true "` | a string with spaces | refuses       |
| `[true]`   | a list               | refuses       |
| `~`        | `null`               | refuses       |
| nothing    | `null`               | refuses       |

A string is compared after it is lowercased. It is not trimmed, so `" true "` refuses.

## 3. The model and the menus

- The model can still start the skill or command. A `Skill` call of `uih` and of the command file `uicmd` returned `Launching skill: ...` and the body. Both are in the model's skill list `[probe u1]`. `[docs]` skills.md:612 gives the row "`user-invocable: false` | No | Yes", and skills.md:950 says the same.
- Menus: the `slash_commands` and `skills` lists of `system init` leave out every refused skill and command `[probe u3, u4]`. In the interactive `/` menu, `/uih` showed `No commands match "/uih"`, and `/uic` showed `No commands match "/uic"`. When the full names `/probeplug:uicmd` and `/probeplug:uistr` (a skill with `"false"`) were typed, the menu still showed a row for each, and `/probeplug:uih` showed none `[probe u2, u5]`. The screen was read from the raw terminal stream, so these menu rows are of medium confidence. `[docs]` skills.md:427 says: "Claude Code hides it from the `/` menu and doesn't run it when you type `/name`".
- `skillOverrides` with `"user-invocable-only"` is the opposite state: hidden from the model, kept in `/` `[docs]` skills.md:952-965.

## 4. Both fields

With `disable-model-invocation: true` as well (`uiboth`), the typed call is refused (section 1), and the model's call fails with this text, with `is_error: true` `[probe u1]`:

```text
Skill probeplug:uiboth cannot be used with Skill tool due to disable-model-invocation. Ask the user to run /probeplug:uiboth themselves -- it cannot be invoked via the Skill tool. Do not replicate this skill's workflow by other means -- it is reserved for explicit user invocation.
```

Claude Code's text has an em dash where this file shows `--`, because the repository's dash fixer replaces the em dash.

So neither you nor the model can start it.

## 5. Pi 1.9.1

- Pi runs the `input` handlers of the extensions before it checks the model and its key, and before it queues a line that you send while a run streams. A handler that returns `handled` ends the chain, and Pi starts nothing for the line `[Pi 1.9.1 core/agent-session.js:1730-1798]`, `[Pi 1.9.1 core/extensions/runner.js:1215-1248]`. Pi runs a registered extension command, such as `/claude:plugin`, before the `input` handlers `[Pi 1.9.1 core/agent-session.js:1737-1745]`.
- The `input` event carries `source`, one of `interactive`, `rpc`, and `extension`, and, during a run, `streamingBehavior` `[Pi 1.9.1 core/extensions/types.d.ts:937-949]`. The terminal sends a line that you type during a run with `streamingBehavior: "steer"` `[Pi 1.9.1 modes/interactive/interactive-mode.js:2899-2906]`.
- `sendCustomMessage` with `triggerTurn: false` appends the message at once when Pi is idle. During a run, Pi holds it and appends it at the next `turn_end`, after the turn's tool results, so the run's next model call reads it `[Pi 1.9.1 core/agent-session.js:1997-2055]`, `[Pi 1.9.1 core/agent-session.js:862-873]`.
- `deliverAs: "nextTurn"` holds a message until the next prompt starts a run, and adds it beside that prompt `[Pi 1.9.1 core/agent-session.js:2007-2008]`, `[Pi 1.9.1 core/agent-session.js:1609-1611]`.
- `convertToLlm` gives a custom message to the model as a user message with the same text `[Pi 1.9.1 core/messages.js:97-104]`.
- The terminal draws a custom message through the renderer that an extension registers for its custom type `[Pi 1.9.1 modes/interactive/interactive-mode.js:3357]`. Print mode writes only the text of the last assistant message, so it draws no custom message `[Pi 1.9.1 modes/print-mode.js:117-137]`.

## What this extension does

- A typed call of a skill or command whose `user-invocable` is not true is refused with Claude Code's text (D-RG8-01). The text says "skill" for a command too, and it names the item as you typed it, with no slash and no arguments.
- The refusal is a custom message of the type `claude-typed-refusal`. It holds the typed name with its slash, an empty line, and the text. It shows under the typed line, it starts no model turn (`triggerTurn: false`), and the next model call reads it as a user message (D-RG8-01).
- The refusal comes before every other `input` handler of the extension. So a refused line runs no `UserPromptSubmit` or `UserPromptExpansion` hook, no `!` command, no model or thinking level change, and no fork (D-RG8-01).
- Every typed form refuses: `/skill:<plugin>-<name>`, `/<plugin>:<name>`, the bare alias, and a command's template name, from the terminal and over RPC. A line that another extension sends passes. The model's starts never refuse: a read of the skill's `SKILL.md` and a `run_plugin_command` call (D-RG8-02).
- No key, or a value that spells true, runs. Every other value refuses, an empty one too (D-RG8-03). One reader serves skills and commands.
- The alias rows that the extension adds to Pi's terminal menu leave out a skill or command that you may not type (D-RG8-04).
- With `disable-model-invocation: true` as well, `run_plugin_command` refuses the command, so nobody can start it. A skill with both fields is left out of the model's skill list. A model that reads its `SKILL.md` gets the file as written, and the read starts nothing: no fill, no run settings, and no fork (D-RG8-04, D-RG8-06).

## Where this extension departs

- A refused line that you type during a run is refused at once, and it joins nothing. Pi appends the refusal at the next `turn_end`, so the run's later model calls read it. Claude Code waits for the turn to end, and its model reads the refusal at the next prompt. Pi's `deliverAs: "nextTurn"` would match Claude Code's model, but you would see no refusal until your next prompt (D-RG8-01).
- In print mode, Pi shows nothing for the refusal. Reason: Pi gap. Print mode draws no custom message.
- The model's context holds the typed name and the text, without Claude Code's `<local-command-caveat>` and `<local-command-stdout>` tags (D-RG8-01).
- Pi's own `/skill:` row of a skill and its template row of a command stay in the menu. Reason: Pi gap. Pi lists every skill command and every template that it loads (D-RG8-04).
- The refusal reads the staged file of the item when the line is typed, so it judges the file as it is on disk then. The start reads the file again, after the `UserPromptSubmit` and `UserPromptExpansion` hooks. A refused line can still run in four states, and two of them are narrow races between these two reads. In the first, the refusal cannot read the file, and the start reads it without a problem. In the second, the file is rewritten between the two reads to say that the user may not type the item, for example by an update in another Pi process or by a hook. The start then runs the item as the new file says (D-RG8-02). In the third, Pi itself fails while the refusal looks up the line, and the line is passed on (NFR-2). In the fourth, the user has a prompt template of their own whose file is named `skill:<plugin>-<name>.md`: the line is judged by that template, and Pi expands the plugin skill of that name as written, because a template comes before a skill of the same name (D-PG6-18).
- The alias rows of the terminal menu follow the session's table of the loaded plugin skills and commands. So the alias of an item that the user may no longer type can show in the menu until `/reload`. When the user types it, it is refused (D-RG8-02, D-RG8-04).

## Not verified

No scenario of this extension pins an item of this list.

- The exact rows of the interactive `/` menu. They were read from the raw terminal stream, with partial redraws.
- `user-invocable` values on command files other than `false` and `"false"`.
- Whether Claude Code refuses a `/` line that a hook, a scheduled task, or the SDK's `prompt` sends as something other than a user message.
- The bare form of a command file whose `user-invocable` is true. Only `/uicmd` with `false` was typed.
- The values of the second table of section 2 in Claude Code.
- A pi-subagents child whose task starts with a refused typed name. The extension has no special case for a child, so the child refuses such a line too.
