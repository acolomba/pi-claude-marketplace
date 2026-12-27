# Claude Code MCP tool hooks

This report is from 2026-12-16, with an update of 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

A hook of the type `mcp_tool` calls one tool of a connected MCP server and reads the tool's answer as a hook's output. In Claude Code the call uses the session's own connection, starts no tool hook and skips the permission rules. In Pi, an extension can make the same call through pi-mcp-adapter. It cannot make it through Pi's built-in MCP.

## Evidence and method

This page keeps four kinds of evidence apart: runs of 2026-12-16, runs of 2026-12-23, installed source, and decisions of this project.

| Label                | What it marks                                                                                                                                                                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[probe 2.1.348]`    | A run of Claude Code 2.1.348 on 2026-12-16. The raw output is gone. These values come from the notes in [the phase probe](../../.planning/milestones/runtime-gaps-phases/14-mcp-tool-hooks/14-UPSTREAM-PROBE.md), and nobody can check them against a log again. |
| `[probe]`            | A run of Claude Code 2.1.357 on 2026-12-23. Each value here was compared with the run's own output.                                                                                                                                                              |
| `[pi-probe]`         | A run of Pi 1.9.1 with pi-mcp-adapter 7.0.1. Runs of 2026-12-16 are named as such, and their raw output was not read again. The others are of 2026-12-23.                                                                                                        |
| `[installed source]` | Code of the installed Pi 1.9.1 or pi-mcp-adapter 7.0.1 packages, read on 2026-12-23.                                                                                                                                                                             |
| `[binary-read]`      | A string in the Claude Code 2.1.348 executable. A string alone does not prove behavior.                                                                                                                                                                          |
| `[docs]`             | The [hooks page](https://code.claude.com/docs/en/hooks), the [MCP page](https://code.claude.com/docs/en/mcp) or the [changelog](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md) of Claude Code.                                                |

`[probe]` Each Claude Code run had its own network namespace with loopback only, an empty home, `env -i`, a dummy key, and `ANTHROPIC_BASE_URL` pointing to a stub model on loopback. The MCP server was a small stdio program with two tools. `echo` answers `{}`, and `act` answers what its arguments ask for. It logs every message. The run `once` also used an HTTP server on loopback. The command was this one, and the driver sent JSON messages on its standard input:

```text
<claude-binary> -p --input-format stream-json --output-format stream-json --verbose --include-hook-events --model claude-opus-4-6 --settings <tmp>/settings.json --debug-file <tmp>/debug.log --mcp-config <tmp>/mcp.json --plugin-dir <tmp>/plugin
```

`[probe]` The run `tui` used the terminal, inside a private tmux server. Every other run used print mode.

`[pi-probe]` The Pi runs used the same kind of namespace, `PI_OFFLINE=1`, an empty agent folder, a stand-in model and a probe extension that sent the calls. No run of either program reached a real account or a server outside the namespace.

## Routes from a Pi event handler to an MCP tool

### pi-mcp-adapter has one

`[installed source]` The adapter listens for the event `pi-mcp-adapter:runtime-tool-call:v1` on `pi.events` (pi-mcp-adapter 7.0.1 `index.ts:168-183`, `index.ts:1318-1347`). The caller emits `{version: 1, tool, args, server}`. During `emit()` the adapter sets `result` on that object to a promise of `{ok: true, result}` or `{ok: false, error}`. The handler catches every error, so the promise does not reject. When no adapter is loaded, `result` stays unset.

`[pi-probe]` The call worked from the handlers in this table. The runs `ours-first` and `adapter-first` differ in one thing: whether Pi loads the probe extension before or after the adapter.

| Pi event                          | Claude Code event                                | `ours-first`  | `adapter-first` |
| --------------------------------- | ------------------------------------------------ | ------------- | --------------- |
| `session_start` after `/new`      | later `SessionStart`                             | fails at once | works, 200 ms   |
| `resources_discover` after `/new` | later `SessionStart`, from the load              | works, 169 ms | works, 2 ms     |
| `input`                           | `UserPromptSubmit`, `UserPromptExpansion`        | works         | works           |
| `before_agent_start`              | `SubagentStart` in a background child            | works         | works           |
| `tool_call`                       | `PreToolUse`                                     | works         | works           |
| `tool_result`                     | `PostToolUse`, `PostToolUseFailure`              | works         | works           |
| `agent_before_settle`             | `Stop`, and `SubagentStop` in a background child | works         | works           |
| `agent_settled`                   | `StopFailure`                                    | works         | works           |
| `model_select`                    | `PostModelSwitch`                                | works         | works           |
| a timer                           | `Notification`                                   | works         | works           |
| `session_shutdown`                | `SessionEnd`                                     | works         | fails at once   |

`[pi-probe]` The two failures are the load-order exceptions. Both read `MCP runtime tool calls require an active Pi session`. The adapter keeps its session only from its own `session_start` handler to its own `session_shutdown` handler, and Pi runs handlers in load order. After `/new`, a timer that the old session had started got Pi's error about a stale context.

`[pi-probe]` In the run `compact`, the call also worked from `session_before_compact` and `session_compact`. A manual compaction took 1,291 ms and 4 ms, and an automatic one 4 ms and 4 ms. The adapter loaded second in that run.

`[pi-probe]` The runs of 2026-12-16 made the call in print, JSON, RPC and terminal mode, and in a pi-subagents 0.89.2 background child, which started a server process of its own.

### Pi's built-in MCP has none

`[installed source]` The context of a Pi event handler has no `executeTool`. Only the context that a tool's own `execute` gets has it (Pi 1.9.1 `dist/core/extensions/types.d.ts:280-306`, `dist/core/extensions/runner.js:707-737`). `pi.getAllTools()` gives names, descriptions and schemas, and no function (`types.d.ts:1590-1595`). No file in `dist/extensions/mcp/` uses `pi.events`, so the built-in MCP has no event like the adapter's.

`[pi-probe]` The runs of 2026-12-16 agree. A handler's context held no `executeTool`, and the tool list showed `mcp__srv__echo` with no function on it. Inside the `execute` of a tool that the model had called, `ctx.executeTool` did reach the server when the tool was exposed directly. That needs a model call of a tool of ours first, so it is not a route for a hook.

The missing API is a call from an event handler's context to a tool, with a result. This is a named Pi gap. The project works within Pi's features and proposes no change to Pi, so no request to Pi is drafted (D-RG-02). A second MCP client inside this extension would start each server twice and share no sign-in, and it is outside the milestone.

## The hook's fields

`[docs]` The fields are `server`, `tool`, `input`, `timeout` and `onFailure`. The first two are required. The type came in Claude Code 2.1.118, and `onFailure` for this type in 2.1.328.

`[probe]` The `bad-*` runs each put one odd entry on `PreToolUse` in a plugin, beside a correct hook.

| Run                                             | Entry                                 | Result                                                                                                                               |
| ----------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `bad-noserver`, `bad-notool`                    | no `server`, no `tool`                | the whole plugin does not load, so the correct hook does not run either                                                              |
| `bad-inputstr`, `bad-inputarr`, `bad-inputnull` | `input` is a string, a list or `null` | the same                                                                                                                             |
| `bad-tostr`, `bad-tozero`, `bad-toneg`          | `timeout` is `"5"`, 0 or -1           | the same                                                                                                                             |
| `bad-emptyserver`                               | `server` is `""`                      | loads, then fails with `MCP server '' not connected`                                                                                 |
| `bad-emptytool`                                 | `tool` is `""`                        | loads, then fails with `Unknown tool:` and an empty name                                                                             |
| `bad-deep`                                      | `input` nested too deep               | loads, and the tool call is refused (see [Order and limits](#order-and-limits))                                                      |
| `bad-onfail`                                    | an unknown `onFailure` word           | loads. The hook succeeded, so the run cannot show what the word does (see [An unknown `onFailure` word](#an-unknown-onfailure-word)) |
| `bad-asyncf`, `bad-rewake`                      | `async`, `asyncRewake`                | loads, and the hook runs in line                                                                                                     |

`[probe]` The debug log gives the reason for a plugin that does not load: `Invalid mcp_tool hook (…)`, and after it `a PreToolUse/PermissionRequest hook that cannot be loaded may be what guards the permissions declared beside it`. That reason names two events. The next section has the other events.

### A wrong entry, by event

The first version of this page knew the result for `PreToolUse` only. Later runs of 2026-12-23 tried the other events, and this section was added on that day.

`[probe]` In each run `A-*` and `A2-*`, a plugin had one wrong entry on the event under test. It also had one skill and good hooks in the same group, in a second group of that event and on two other events.

| Events                                                    | What one wrong entry does                                                        |
| --------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `PreToolUse`, `PermissionRequest`, `PreSkillShellCommand` | the whole plugin does not load: no hook of any event runs, and the skill is gone |
| the 32 other events below                                 | only that entry is ignored. The other hooks and the skill work                   |

The 32 events are `UserPromptSubmit`, `UserPromptExpansion`, `PostToolUse`, `PostToolUseFailure`, `PostToolBatch`, `PermissionDenied`, `Stop`, `StopFailure`, `Interrupt`, `SessionStart`, `SessionEnd`, `Setup`, `PreCompact`, `PostCompact`, `Notification`, `SubagentStart`, `SubagentStop`, `TaskCreated`, `TaskCompleted`, `TeammateIdle`, `ConfigChange`, `CwdChanged`, `DirectoryAdded`, `FileChanged`, `WorktreeCreate`, `WorktreeRemove`, `Elicitation`, `ElicitationResult`, `InstructionsLoaded`, `MessageDisplay`, `PreModelSwitch` and `PostModelSwitch`. Not every one of them fired in these short runs. For those that did not, the evidence is the debug line, the number of hooks that Claude Code registered, and the good hooks that ran on the other events.

The debug log of an ignored entry says `Plugin p1: hooks.PostToolUse.0.hooks.0: Invalid mcp_tool hook (…); entry ignored`.

`[probe]` These are the faults and what the debug log says about each.

| Entry                                                       | Text in the debug log                                                                                            |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `input` is a string                                         | `Invalid mcp_tool hook (input: Invalid input: expected record, received string)`                                 |
| `input` is a list                                           | `Invalid mcp_tool hook (input: Invalid input: expected record, received array)`                                  |
| `input` is `null`                                           | `Invalid mcp_tool hook (input: Invalid input: expected record, received null)`                                   |
| no `server`                                                 | `Invalid mcp_tool hook (server: Invalid input: expected string, received undefined)`                             |
| no `tool`                                                   | `Invalid mcp_tool hook (tool: Invalid input: expected string, received undefined)`                               |
| `timeout` is `"5"`                                          | `Invalid mcp_tool hook (timeout: Invalid input: expected number, received string)`                               |
| a `command` hook with no `command`                          | `Invalid command hook (command: Invalid input: expected string, received undefined)`                             |
| `type` is `"nosuch"`                                        | `Unknown hook type "nosuch"`                                                                                     |
| a `command` or `http` hook with an unknown `onFailure` word | `Invalid command hook (onFailure: Invalid option: expected one of "continue"\|"block")`, or the same with `http` |

The first eight faults ran on `PreToolUse`, `UserPromptSubmit`, `PostToolUse`, `Stop`, `SessionStart`, `SessionEnd`, `PreCompact`, `Notification` and `SubagentStop`. The last one ran on `PreToolUse` and `UserPromptSubmit`. On every other event above, only an `input` that is a string was tried, and on `PermissionRequest` and `PreSkillShellCommand` some of the other faults too.

For an `input` that is not an object, this extension refuses the plugin's hooks file on every event (D-RG2-02, D-RG14-05). So on the 32 events it is stricter than Claude Code.

### An unknown `onFailure` word

Corrected on 2026-12-23: the first version of this page said that an unknown word has no effect, because of the run `bad-onfail`. The hook of that run succeeded, so it could not show an effect. The word acts as `"block"`.

`[probe]` In the runs `F-mcp-*` the hook's tool answered with an error, on `PreToolUse` and on `UserPromptSubmit`. The runs `F-cmd-*` did the same with a `command` hook that exits with 1.

| `onFailure`                  | `mcp_tool`                                                             | `command` that exits with 1           |
| ---------------------------- | ---------------------------------------------------------------------- | ------------------------------------- |
| not set, or `"continue"`     | the action goes on                                                     | the action goes on                    |
| `"block"`                    | blocked                                                                | blocked                               |
| `"bogus"`, `""`, `1`, `null` | blocked, with the text `failed; blocking because onFailure is "block"` | a wrong entry, so the hook never runs |

This extension does the same: on an `mcp_tool` hook, each value that is set and is not `"continue"` acts as `"block"` (D-RG14-05).

## Values from the event in `input`

`[probe 2.1.348]` The run `subst` put references into the `input` of a `PreToolUse` hook on the Bash call `echo ran-tool`.

| Text in `input`                      | What the server got                 |
| ------------------------------------ | ----------------------------------- |
| `"${tool_input.command}"`            | `"echo ran-tool"`                   |
| `"pre-${tool_input.command}-post"`   | `"pre-echo ran-tool-post"`          |
| `"${tool_input}"`                    | the object's JSON text, as a string |
| `"${nope.deep}"`                     | `""`                                |
| `5`, `true`                          | `5`, `true`                         |
| `["${tool_name}", 7]`                | `["Bash", 7]`                       |
| `{"d": "${tool_input.description}"}` | `{"d": "probe"}`                    |
| `"${tool_name}/${hook_event_name}"`  | `"Bash/PreToolUse"`                 |
| `"$${tool_name}"`                    | `"$Bash"`                           |
| `"$tool_name"`                       | `"$tool_name"`                      |
| `"${session_id}"`, `"${cwd}"`        | the session's id and folder         |

`[probe 2.1.348]` On `PostToolUse`, `"${tool_response}"` gave the response as JSON text and `"${tool_response.stdout}"` gave `"ran-tool"`. On `Stop`, `"${last_assistant_message}"` gave `"Done."`.

`[probe]` The runs `sub`, `subst2` and `subst3` used a Bash call and a call of `mcp__srv__echo` whose input held lists, numbers, `null` and odd keys.

| Text in `input`                                                                                                                               | What the server got                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `${}`, `${ tool_name }`, `${0}`, `${tool-name}`, `${.tool_name}`, `${tool_name:-x}`, `${tool_input.a-b}`, an open `${tool_name`, `$tool_name` | the same text                                                        |
| a reference with a space, `/`, `:`, `$`, an accent, `[0]`, `@`, `{` or a line break inside                                                    | the same text                                                        |
| `${tool_${tool_name}}`                                                                                                                        | `${tool_mcp__srv__echo}`: one pass, and the result is not read again |
| `${tool_input._x}`, `${tool_input.A9}`, `${tool_input.0}`                                                                                     | the value of that key                                                |
| `${tool_input.items.0}`                                                                                                                       | the first item                                                       |
| `${tool_input.items}`                                                                                                                         | the list's JSON text                                                 |
| `${tool_input.items.length}`                                                                                                                  | `2`                                                                  |
| a path to `null`                                                                                                                              | an empty string                                                      |
| a path to `false` or `1.5`                                                                                                                    | `"false"`, `"1.5"`                                                   |
| `${tool_input.command.0}`, an index into a string                                                                                             | an empty string                                                      |
| `${TOOL_NAME}`, `${user_config.token}`, `${CLAUDE_PLUGIN_ROOT}`                                                                               | an empty string                                                      |
| `${__proto__.x}`, `${tool_input.__proto__.x}`, `${tool_input..A9}`, a key that holds a dot                                                    | an empty string                                                      |
| `${tool_input.}`                                                                                                                              | the value of the empty key                                           |
| two references in one string                                                                                                                  | both filled                                                          |
| `$${tool_name}`, `\${tool_name}`                                                                                                              | `$Bash`, `\Bash`                                                     |
| `{"${tool_name}": "x"}`                                                                                                                       | the key stays                                                        |
| `["${tool_name}", 3, null, true]`                                                                                                             | `["Bash", 3, null, true]`                                            |
| `${constructor}`                                                                                                                              | `function Object() { [native code] }`                                |

These results give the exact form of a reference: `${`, then one letter or `_`, then any number of letters, digits, `_` and `.`, then `}`. Any other text stays as written. The phase research took everything between `${` and the next `}` for a reference. That pattern was too wide, and the runs `subst2` and `subst3` disproved it.

The last row shows that Claude Code also reads inherited properties. This extension reads own properties only, so `${constructor}` gives an empty string here (D-RG14-02).

## Server and tool names

The second column is Claude Code with the plugin `p1`, its server `db` and the user's server `srv`. The third column is the adapter with the same text. This extension stores the plugin's server under the key `plugin_p1_db_`.

| `server` in the hook    | Claude Code                     | The adapter, given the same text        |
| ----------------------- | ------------------------------- | --------------------------------------- |
| `plugin:p1:db`          | called `[probe 2.1.348]`        | `server_not_found`                      |
| `srv`                   | called `[probe]`                | called                                  |
| `db`                    | not connected `[probe 2.1.348]` | not run. No server has that key.        |
| `plugin_p1_db`          | not connected `[probe 2.1.348]` | `server_not_found`                      |
| `plugin_p1_db_`         | not run                         | called                                  |
| `mcp__srv`              | not connected `[probe]`         | `server_not_found`                      |
| `ghost`, no such server | not connected `[probe]`         | `server_not_found` (2026-12-16)         |
| empty                   | not connected `[probe]`         | looks in every server: `ambiguous_tool` |
| `constructor`           | not run                         | `server_backoff`                        |

`[pi-probe]` The third column comes from the run `names`, except where a date stands. In that run two servers had the tool `echo`, so the empty name was ambiguous. `[installed source]` With one match, the adapter calls that tool, on a server that the hook did not name (`proxy-modes.ts:1464-1476`). An empty name must therefore never reach it.

`[pi-probe]` Tool names are looser in the adapter. On the server `srv`, `srv_echo` called `echo`. `mcp__srv__echo` and `nope` gave `tool_not_found`. An empty tool name gave `` MCP runtime tool-call requires a non-empty `tool` name ``. Claude Code sends the tool name to the server as written and does not check the server's tool list, so the server answers `Unknown tool: nope` `[probe]`.

`[probe]` In the run `fail`, a server that does not exist gave `MCP server 'ghost' not connected`.

## The answer

`[probe 2.1.348]` Claude Code joins the text parts of the result with a line break, writes `[image]` for an image, ignores `structuredContent`, and reads the text as a hook's output. The run `answers` tried twelve shapes on `PreToolUse`.

| Server result                                   | Text that is read                 | Effect                                        |
| ----------------------------------------------- | --------------------------------- | --------------------------------------------- |
| one text part, a JSON deny                      | the JSON                          | refused: `PreToolUse:Bash hook error: R-json` |
| one text part, plain text                       | the text                          | goes ahead, and the model sees nothing        |
| a text part and `structuredContent` with a deny | the text part                     | goes ahead                                    |
| only `structuredContent`                        | empty                             | goes ahead                                    |
| `isError: true` with a JSON deny                | the text, as an error             | goes ahead, an error that does not block      |
| a JSON deny, then a second text part            | both, with a line break           | goes ahead, because the whole is not JSON     |
| a text part, then a JSON deny                   | both, with a line break           | goes ahead                                    |
| an image                                        | `[image]`                         | goes ahead                                    |
| an image and a JSON deny                        | `[image]`, a line break, the JSON | goes ahead                                    |
| `content: []`                                   | empty                             | goes ahead                                    |
| JSON with `additionalContext`                   | the JSON                          | goes ahead, and the model gets the context    |
| `{}`                                            | `{}`                              | goes ahead                                    |

`[probe]` The runs `ans-cont`, `ans-block`, `ups-c-*` and `ups-b-*` show how the text is read. The third column holds for `PreToolUse` and the two prompt events. [The next section](#onfailure-block) has the other events.

| Text                                                                     | Without `onFailure`                           | With `onFailure: "block"` |
| ------------------------------------------------------------------------ | --------------------------------------------- | ------------------------- |
| empty, `{}`                                                              | success                                       | success                   |
| `{"systemMessage": …}`, `{"suppressOutput": true}`, `{"continue": true}` | success                                       | success                   |
| plain text on `UserPromptSubmit`                                         | context: `UserPromptSubmit hook success: UPS` | blocks                    |
| plain text on `PreToolUse`                                               | no effect                                     | blocks                    |
| `{"foo":1}`, `{"reason":"R"}`, `[1]`, `{broken`                          | no effect                                     | blocks                    |
| `{broken}`, `{"decision":"maybe"}`                                       | an error that does not block                  | blocks                    |

`[probe]` In the run `ssblock`, plain text from a `SessionStart` hook at `/clear` reached the model with and without the option. In the run `unusable`, plain text on `SubagentStart` did not.

### Size

`[probe]` An answer of 20 MiB is over Claude Code's limit of 16 MiB (`[docs]` changelog 2.1.321). The runs `big-PreToolUse`, `big-UserPromptSubmit`, `bb-*` and `bc-*` all gave this text:

`MCP tool "act" on server "srv" gave no answer that could be read, because a message from the server was too large, so this hook gave no verdict. If this keeps happening, the tool must send a smaller answer.`

`[probe]` `PreToolUse` refused the tool call with `a PreToolUse mcp_tool hook could not run (<text>); refusing rather than skipping that gate`. The debug log said `Hooks: mcp_tool hook error: Connection closed`.

`[docs]` Another sentence of Claude Code, `answered without its text, which happens when a result is too large`, is for an answer that arrives with its text removed. That is what pi-mcp-adapter sends for a large answer.

`[pi-probe]` The adapter's own limit is far lower: 50 KB or 2,000 lines. The run `sizes` shows what a caller gets.

| Server answer                             | `details.mcpResult`    | `result.content`                                                 |
| ----------------------------------------- | ---------------------- | ---------------------------------------------------------------- |
| 16,000 characters                         | the raw result         | the whole text                                                   |
| 17,000 and 51,150 characters              | `{"omitted": true, …}` | the whole text                                                   |
| 17,000 characters and `structuredContent` | omitted                | the whole text, and a part that starts with `structuredContent:` |
| 60,000 characters                         | omitted                | a short notice, with `details.outputGuard`                       |
| 2,500 short lines                         | the raw result         | cut text, with `details.outputGuard`                             |
| 20,000,000 characters                     | none: `call_failed`    | none                                                             |
| `content: []`                             | `{"content": []}`      | the words `(empty result)`                                       |
| only `structuredContent`                  | the raw result         | its JSON text                                                    |
| `isError: true`                           | none: `tool_error`     | none                                                             |

`[pi-probe]` Corrected on 2026-12-23: the table gave the notice for 60,000 characters a length of 248. A second run got 252. The notice names the path of the adapter's temporary file, so its length depends on the machine.

That second run is the test `test/integration/mcp-tool-call-conformance.test.ts`. It checks ten answers of the installed adapter. No answer differed from this page in its kind, cause, code or shape.

`[installed source]` The adapter keeps the raw result up to 16 KiB (`mcp-output-guard.ts:14-16`). It saves a longer text to a temporary file. The user's `outputGuard` settings can move these limits. So the answer must come from `mcpResult` first. Otherwise the words `(empty result)` would reach the model as text that the server never sent.

`[installed source]` Over 16 KiB, `mcpResult` holds a list of the original parts in place of the parts: the type of each one, and the size of each text (`contentSummary`, 20 parts at most). In `content`, a resource, a link and audio are text parts too. So a large answer needs that list to tell the server's texts from the others. The adapter adds a sentence to the last text of a tool that has its own MCP UI, and the size then no longer matches. The extension counts such an answer, and one with more than 20 parts, as cut.

## `onFailure: "block"`

`[probe]` The option turns a failure into a block. The first line is the same everywhere:

`[srv/act]: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. The user needs to fix the cause (in a session, /mcp shows the server's state) or ask whoever manages the hook; Claude should not change the hook or work around it.`

`[probe]` After a timeout it says `timed out` in place of `failed`, and no second line follows. The other causes add one, from the runs `fail`, `ans-block` and `crash-b`:

| Cause                                    | Second line                                                                           |
| ---------------------------------------- | ------------------------------------------------------------------------------------- |
| `isError: true`                          | `The MCP tool returned an error.` and the note below                                  |
| an answer that sets no hook output field | `The MCP tool's answer is not a hook's JSON output, {} or empty.` and the note        |
| an answer with a wrong value             | `The MCP tool's answer looks like JSON, but is not a valid hook output.` and the note |
| an answer for another event              | `The hook got no answer that Claude Code can use.` and the note                       |
| an unknown tool, a lost connection       | `The call to the MCP server failed.` and the note                                     |
| no such server                           | `MCP server 'ghost' not connected`, with no note                                      |

The note is `Details are left out of this message, since the MCP server may have written them. To see them, start Claude Code with --debug and try again: they go to its debug log.` The debug log then holds the server's own text: `Hooks: srv/act failed, and its block leaves this out: ERR2`.

### Which answers fail on which event

`[probe]` The runs `strict-PreToolUse`, `strict-PostToolUse`, `unusable`, `unusable-pc1`, `unusable-pc2`, `unusable-pc3` and `ssblock`, with `ans-block` and `ups-b-*`, give this rule for a hook with `onFailure: "block"`.

| Answer                                                                                                                                                                              | `PreToolUse`, `UserPromptSubmit`, `UserPromptExpansion` | `PostToolUse`, `PostToolUseFailure`, `PreCompact`, `PostCompact`, `Stop`, `SubagentStart`, `SessionStart` |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| empty, `{}` with or without spaces around it                                                                                                                                        | success                                                 | success                                                                                                   |
| an object with a valid `continue`, `suppressOutput`, `stopReason`, `decision`, `systemMessage`, `terminalSequence` or `hookSpecificOutput`, also beside an unknown field            | success                                                 | success                                                                                                   |
| plain text, `{broken`, `[1]`, `true`, `"text"`, two lines that each hold an object, `{"foo":1}`, `{"reason":"R"}`                                                                   | failure: not a hook's JSON output                       | success, and context for the model on `SessionStart`                                                      |
| `{broken}`, `{"decision":"maybe"}`, `{"decision":null}`, `{"continue":"yes"}`, `{"systemMessage":5}`, `{"hookSpecificOutput":"text"}`, `hookSpecificOutput` without `hookEventName` | failure: looks like JSON                                | the same failure                                                                                          |
| on `PreToolUse`, an unknown `permissionDecision`                                                                                                                                    | failure: looks like JSON                                | does not apply                                                                                            |
| `hookSpecificOutput` that names another event                                                                                                                                       | failure: no answer that Claude Code can use             | the same failure                                                                                          |

The phase research took an answer with no hook output field for a failure on every event. The runs disproved that: it fails on three events only.

`[probe]` Not every pair of a row and an event was run. `PreToolUse` had every row. `PostToolUse` had every row too, but not every answer in it: an empty answer, `{broken`, `[1]`, `{"reason":"R"}`, `suppressOutput` and `continue: true` were not tried there. The prompt events, `PostToolUseFailure`, `PostCompact` and `PreCompact` had plain text, `{"foo":1}` and `{broken}`. `Stop` had plain text and `{broken}`. `SubagentStart` and `SessionStart` had plain text.

### Fields with a wrong type

`[probe]` The runs `s-PreToolUse` and `s-PostToolUse` were added on 2026-12-23. Each gave the same 23 answers to a hook with `onFailure: "block"`. In the table, `H{…}` stands for a `hookSpecificOutput` object that names the right event and also holds the fields shown.

| Answer                                                                                                  | `PreToolUse`                      | `PostToolUse`    |
| ------------------------------------------------------------------------------------------------------- | --------------------------------- | ---------------- |
| `{"reason":5}`, also beside `"continue":true` or `"decision":"approve"`                                 | failure: looks like JSON          | the same failure |
| `{"stopReason":5}`, `{"suppressOutput":"x"}`, `{"terminalSequence":5}`, `{"continue":null}`             | failure: looks like JSON          | the same failure |
| `{"hookSpecificOutput":null}`, `{"hookSpecificOutput":[]}`                                              | failure: looks like JSON          | the same failure |
| `H{"additionalContext":5}`                                                                              | failure: looks like JSON          | the same failure |
| `H{"permissionDecision":"allow","permissionDecisionReason":5}`, `H{"permissionDecision":null}`          | failure: looks like JSON          | success          |
| `H{"updatedInput":"x"}`, `H{"updatedInput":[1]}`, `H{"permissionDecision":"allow","updatedInput":null}` | failure: looks like JSON          | success          |
| `{"async":true}`, `{"async":true,"asyncTimeout":"x"}`, `{"async":false}`                                | failure: not a hook's JSON output | success          |
| `H{"extra":1}`, `H{"updatedToolOutput":5}`, `H{"suppressOriginalPrompt":"x"}`                           | success                           | success          |
| `{"terminalSequence":"x"}`, `{"continue":true,"__proto__":{"decision":"block"}}`                        | success                           | success          |

So a wrong type in `reason` or `additionalContext` fails on both events. One in `permissionDecision`, `permissionDecisionReason` or `updatedInput` fails on `PreToolUse` only. The field `reason` is no hook output field by itself, because `{"reason":"R"}` alone fails as not a hook's JSON output, but its type still counts. This extension follows these results (D-RG14-03).

### What a block does

`[probe]` The runs `of-*`, `unusable*`, `ssblock`, `ups-b-*` and `fail` give the effect for each event.

| Event                                     | Effect of a failure with `onFailure: "block"`                                                                               |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `PreToolUse`                              | the tool call is refused: `PreToolUse:Bash hook error: <text>`                                                              |
| `PostToolUse`, `PostToolUseFailure`       | the model reads `<Event>:Bash hook blocking error from command: "srv/act": <text>`                                          |
| `UserPromptSubmit`, `UserPromptExpansion` | the prompt is blocked: `<Event> operation blocked by hook:`, a line break, `<text>`                                         |
| `PreCompact`                              | `Compaction blocked by PreCompact hook: <text>`                                                                             |
| `PostCompact`                             | the `/compact` text lists the hook as failed, with `<text>`                                                                 |
| `Stop`, `SessionStart`                    | nothing stops. The debug log says `not blocking (onFailure: "block" is ignored on Stop)`, and the same with `SessionStart`. |
| `SessionEnd`                              | nothing stops. Claude Code writes `SessionEnd hook [srv/act] failed: failed; blocking because …` to stderr.                 |

`[probe]` In `ssblock` the second line of the `SessionEnd` text differed with the moment. At `/clear` it was `The MCP tool returned an error.` At exit the connection was already closed, and it was `The call to the MCP server failed.`

`[docs]` The hooks page also names `SubagentStop` as an event that ignores the option (this project's earlier [reading of that page](parity-gaps/hooks.md)). The run `of-SubagentStop` was meant to show it, but no subagent ran in it and the server got no call. So no run shows it.

### A large answer with and without the option

`[probe]` The `bb-*` runs had the option, and the `bc-*` and `big-*` runs did not. `<error text>` is the sentence from [Size](#size).

| Event                                              | Without the option                                           | With `onFailure: "block"`                                  |
| -------------------------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------- |
| `PreToolUse` (`big-PreToolUse`, `bb-PreToolUse`)   | refused with `could not run (<error text>)`                  | the same text                                              |
| `PostToolUse`                                      | an error that does not block                                 | feedback, second line `The call to the MCP server failed.` |
| `UserPromptSubmit`                                 | an error that does not block                                 | the prompt is blocked, with that second line               |
| `UserPromptExpansion`                              | not run                                                      | the prompt is blocked, with that second line               |
| `PreCompact`                                       | `PreCompact [srv/act] failed: <error text>` after `/compact` | `Compaction blocked by PreCompact hook: <text>`            |
| `PostCompact` (`bc-PostCompact`, `bb-PostCompact`) | `PostCompact [srv/act] failed: <error text>`                 | `PostCompact [srv/act] failed: failed; blocking because …` |

### The line about an action that was not checked

`[probe]` When a `PreToolUse` hook fails without the option, the tool call goes ahead and Claude Code adds a line. The run `noverdict` sent two prompts in one session, with hooks on a server that does not exist.

- The plugin's hook `ghost/x` added `A hook of the "p1" plugin gave no usable answer, so it didn't check this action.` The same hook added nothing later, in that turn or in the next prompt. Neither did another hook of the plugin with the same `ghost/x` and another `input`.
- Each new pair of owner and `<server>/<tool>` added its own line. `ghost/y` and `ghost/q` of the plugin did, and so did `ghost/x` and `ghost/z` of the user's settings, with the words `A hook gave no usable answer, so it didn't check this action.` The hooks `ghost/m` and `ghost/n` failed on one call and added one line each.
- A command hook that exits with 1 or 3 added no such line. Neither did a `PostToolUse` hook.

`[probe]` In the run `once`, a skill's hook that failed twice added the line once.

## Events

`[probe]` The server got a call from each of these.

| Run        | Events                                                                                                                                                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `allev`    | `UserPromptSubmit`, `UserPromptExpansion`, `PostToolUse`, `PostToolUseFailure`, `SubagentStart`, `SubagentStop`, `Stop`, `PreCompact`, `PostCompact`, `SessionStart` with the sources `compact` and `clear`, `SessionEnd` at `/clear`, and `PreToolUse` from a skill |
| `stopfail` | `StopFailure`                                                                                                                                                                                                                                                        |
| `tui`      | `SessionStart` with the sources `clear`, `resume` and `fork`, and `SessionEnd` with the reasons `clear` and `resume`                                                                                                                                                 |

`[probe]` The run `tui` was one terminal session with hooks on `SessionStart` and `SessionEnd`.

| Step                                  | Calls that the server got                                                           |
| ------------------------------------- | ----------------------------------------------------------------------------------- |
| launch                                | none                                                                                |
| `/clear`                              | `SessionEnd` with the reason `clear`, then `SessionStart` with the source `clear`   |
| `/resume` with the first session's id | `SessionEnd` with the reason `resume`, then `SessionStart` with the source `resume` |
| `/branch`                             | `SessionEnd` with the reason `resume`, then `SessionStart` with the source `fork`   |
| `/exit`                               | none                                                                                |

`[probe]` At launch the terminal showed `SessionStart:startup hook failed`, and below it `mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)`. The debug log had the same sentence. At `/exit` stderr had `SessionEnd hook [srv/echo] failed: mcp_tool hooks are not available for the 'SessionEnd' hook event (no MCP client context)`.

`[probe]` In print mode, `SessionEnd` at process exit read `MCP server "srv" is not connected` (runs `allev` and `send`). The server got no call.

In this extension under pi-mcp-adapter, the scenarios of [`features/hook/mcp-tool-sessions.feature`](../../features/hook/mcp-tool-sessions.feature) run a `SessionStart` hook of this type in a real Pi 1.9.1 session (D-RG14-05). These are the calls that the server got.

| Step in Pi                  | Source that the hook sent |
| --------------------------- | ------------------------- |
| Pi starts                   | no call                   |
| Pi starts with `--continue` | no call                   |
| `/new`                      | `clear`                   |
| a resume in the session     | `resume`                  |
| a fork                      | `fork`                    |
| `/reload`                   | no call                   |

### The lines after `/compact`

`[probe]` In the run `once`, `/compact` answered with one text: the word `Compacted`, then one line for each `PostCompact` hook, HTTP hooks included. Nothing else was shown for these hooks. `<url>` stands for the hook's address on loopback.

| `PostCompact` hook and its answer               | Line                                                                                                                                                                                                           |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTTP, `{"systemMessage":"SM"}`                  | `PostCompact [<url>] completed successfully: {"systemMessage":"SM"}`                                                                                                                                           |
| HTTP, empty body                                | `PostCompact [<url>] completed successfully`                                                                                                                                                                   |
| HTTP, `{"decision":"block","reason":"BLOCKED"}` | `PostCompact [<url>] completed successfully: BLOCKED`                                                                                                                                                          |
| HTTP, status 500                                | `PostCompact [<url>] failed: HTTP 500 from <url>`                                                                                                                                                              |
| HTTP, status 500, `onFailure: "block"`          | `PostCompact [<url>] failed: failed; blocking because onFailure is "block"`, a line break, `HTTP 500 from <url>`                                                                                               |
| HTTP, plain text                                | `PostCompact [<url>] failed: HTTP hook must return JSON, but got non-JSON response body: plain text`                                                                                                           |
| MCP, plain text                                 | `PostCompact [srv/act] completed successfully: PLAIN`                                                                                                                                                          |
| MCP, empty                                      | `PostCompact [srv/act] completed successfully`                                                                                                                                                                 |
| MCP, `{"systemMessage": …}`                     | `PostCompact [srv/act] completed successfully:` and the JSON as sent                                                                                                                                           |
| MCP, a block with a reason                      | `PostCompact [srv/act] completed successfully: BLOCKED`                                                                                                                                                        |
| MCP, `isError` with the text `ERR`              | `PostCompact [srv/act] failed: ERR`                                                                                                                                                                            |
| MCP, `isError`, `onFailure: "block"`            | `PostCompact [srv/act] failed: failed; blocking because onFailure is "block" and the hook got no usable answer from its MCP server. …`, a line break, `The MCP tool returned an error. Details are left out …` |
| MCP, no such server                             | `PostCompact [ghost/act] failed: MCP server 'ghost' not connected`                                                                                                                                             |
| MCP, timeout                                    | `PostCompact [srv/act] failed: Hook cancelled`                                                                                                                                                                 |

### `once`

`[probe]` The run `once` made two Bash calls in one turn.

| Hook                                                               | Runs   |
| ------------------------------------------------------------------ | ------ |
| a skill's HTTP hook with `once: true`                              | 1      |
| the same hook without `once`                                       | 2      |
| a skill's `mcp_tool` hook with `once: true`, answer `{}`           | 1      |
| a skill's `mcp_tool` hook with `once: true`, answer with `isError` | 2      |
| an HTTP hook with `once: true` in a plugin's `hooks.json`          | 3 of 3 |

So a skill's hook honors `once` for these types too, and a failure keeps the hook. The earlier statement of this project that HTTP hooks always ignore `once` was wrong for a skill's hook.

## Order and limits

`[probe]` In the run `dedupe`, 12 declarations gave 8 calls. Two hooks run once when `server`, `tool`, the JSON text of `input` and `if` are equal. The order of the keys counts: `{"a":1,"b":2}` and `{"b":2,"a":1}` both ran. A missing `input` equals `{}`. A different `timeout` or `onFailure` does not make a second hook.

`[probe]` Claude Code does not queue these hooks. In the run `queue` its debug log shows that it started 20 hooks within 7 ms. The stub server answered them one after another, 1.5 seconds apart, because of its own read loop. So the run shows that the calls start together and nothing about how a server handles them.

`[probe]` `async` and `asyncRewake` have no effect. The hook runs in line.

`[docs]` The default timeout is 600 seconds. The defaults of 30 seconds on `UserPromptSubmit` and `PostModelSwitch` and the 1.5 seconds on `SessionEnd` are those that this project already applies to other hooks. No run measured them for this type.

`[probe 2.1.348]` With `timeout: 2` and an answer after 4 seconds, the hook ended as `Hook cancelled` after 2 seconds. Claude Code sent the server `notifications/cancelled`, and the tool call went ahead. With `onFailure: "block"` it was refused as `timed out`.

### An `input` that is nested too deep

`[probe]` The runs `depth`, `depth2`, `depth3`, `depth4` and `depth5` found the boundary. At 256 levels the server got the call. At 257 it did not. The `input` object is level 1, and a list counts like an object.

| Event                                                                                                      | At 257 levels                                                                                             |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `PreToolUse`                                                                                               | the tool call is refused                                                                                  |
| `UserPromptSubmit`, `UserPromptExpansion`                                                                  | the prompt is blocked: `UserPromptSubmit operation blocked by hook:`, a line break, the text              |
| `PreCompact`, `PostCompact`                                                                                | the compaction goes on, and the text after `/compact` lists the hook as `failed:` with the sentence below |
| `SessionStart`, `SessionEnd`, `PostToolUse`, `PostToolUseFailure`, `SubagentStart`, `SubagentStop`, `Stop` | nothing is shown, and the debug log has one line                                                          |

`[probe]` The refusal reads `PreToolUse:Bash hook error: Blocked, and retrying will not help. An MCP tool hook can't run because the input in its definition is nested more than 256 levels deep. Fix or remove that hook.` For a plugin's hook one more line follows, on the two prompt events too: `This hook comes from the p1@inline plugin.` A skill's hook has no such line (`depth5`). The debug line is `Hooks: a PostToolUse:Bash hook was not run: An MCP tool hook can't run because …`.

`[probe]` `onFailure` changed nothing in the cases that were run: `PreToolUse` without the option and with `"continue"`, and `PostToolUse` without it and with `"block"`.

`[probe]` These hooks came from a plugin or a skill. A settings file cannot hold such a hook, because Claude Code drops values nested more than 64 levels deep there (`[docs]` changelog 2.1.326).

## The hook's own call

`[probe 2.1.348]` The call starts no tool hook. With logging hooks on `PreToolUse` and `PostToolUse` for every tool, only the model's own Bash call was logged. In the run `loop`, a hook on `mcp__srv__.*` called `srv/echo` before and after the model called `mcp__srv__echo`. The server got exactly three calls: the hook before, the model, and the hook after.

`[probe 2.1.348]` The call skips the permission check. A deny rule, an ask rule and `--disallowedTools` for the tool did not stop it. `[binary-read]` The executable holds the sentence `a hook's call skips the permission check`. It also names refusals that no run reached, such as `Hooks can't call tools of MCP server '', because that tool is blocked in this session.`

`[pi-probe]` The adapter behaves the same way toward hooks: on 2026-12-16 no Pi `tool_call` event fired for these calls. So a hook cannot start itself in either program.

`[installed source]` The adapter does check approval. When the user sets `approveTools` for a server, the adapter asks (`tool-approval.ts:71-101`). In print mode, where nobody can answer, the call ended as `approval_required` on 2026-12-16.

## Pi with pi-mcp-adapter

### A server that starts slowly, fails or hangs

| Case                                | Run                           | Result                                                                       |
| ----------------------------------- | ----------------------------- | ---------------------------------------------------------------------------- |
| the server needs 4 seconds to start | `slow`                        | the first call waited 5.3 s and succeeded, and the next took 3 ms            |
| the server exits at start           | `dead`                        | `server_backoff` after 971 ms, and later calls failed after 0 to 1 ms        |
| the server crashes during a call    | `sizes`                       | `call_failed`, and the next call started it again and succeeded after 153 ms |
| another server hangs at start       | `ours-first`, `adapter-first` | calls to a healthy server failed after 30 seconds each                       |

`[pi-probe]` The last case needs a closer look. In both runs one server was a program that never answered (`sleep 600`). Two calls in a row to the healthy server failed with `MCP initialization is still in progress after 30000ms`, and the third succeeded once the adapter had given up on the hanging server. That was about 67 seconds after the start in `ours-first` and 64 in `adapter-first`. After `/new`, with saved tool lists, the same call took 169 ms from the load, although the hanging server was still configured.

`[installed source]` At its first start with no saved tool list, the adapter connects every such server before its runtime counts as ready, and a call waits for the runtime for at most 30 seconds (`init.ts:396-409`, `index.ts:73`, `index.ts:1332-1335`). After a failed connection it refuses calls to that server for 60 seconds (`failure-backoff.ts:4`).

`[probe]` For comparison, in the Claude Code run `crash-c` a server that crashed gave `Connection closed`. Claude Code made no second call for that hook, and it had started the server again for the next hook. With `onFailure: "block"` (`crash-b`) the second line was `The call to the MCP server failed.`

`[probe]` In the run `deadstart`, a server that exits at start read `MCP server 'srv' not connected` on `UserPromptSubmit`, `PreToolUse` and `Stop`. In `slowstart`, a server that needs 4 seconds was connected before the first hook ran, and all three hooks succeeded. That run does not show what waited, the hook or print mode itself. `[docs]` The changelog says that hooks on blocking events wait (2.1.281) and that print mode waits up to 2 seconds for a server that such a hook names (2.1.284).

### A foreground child of pi-subagents

`[pi-probe]` Two runs started one foreground child with the `subagent` tool, Pi 1.9.1 with pi-mcp-adapter 7.0.1 and pi-subagents 0.89.2. The plan of this work calls them `fgchild` and `fgchild-first`. Their folders were `fg3` and `fg4`.

| Run             | Load order                   | From `tool_execution_update` while the child ran | From the `tool_result` of `subagent` |
| --------------- | ---------------------------- | ------------------------------------------------ | ------------------------------------ |
| `fgchild`       | the probe before the adapter | 20 ms                                            | 3 ms                                 |
| `fgchild-first` | the adapter before the probe | 27 ms                                            | 5 ms                                 |

Two more runs in the first order took 27 and 43 ms from the update, and 5 and 4 ms from the result. So a hook that the main session runs for a foreground child reaches the server in both load orders.

## Releases after 2.1.348

`[docs]` The [changelog](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md), read through 2.1.357, names this hook type in two releases.

- 2.1.353: when the server's connection or session is lost, the hook blocks the action that it guards "in some cases". `"onFailure": "continue"` turns that off.
- 2.1.354: such a hook tries again, "so they may run twice", instead of blocking. The same release fixes hooks that were skipped just after a server's session expired.

The entries for 2.1.349 to 2.1.352 and for 2.1.355 to 2.1.357 name nothing for it. No run here saw a second try.

## Project decisions pending maintainer review

The five decisions were settled autonomously on 2026-12-23. Their full text is in the Key Decisions table of [PROJECT.md](../../.planning/PROJECT.md).

| Decision  | What it settles                                                                                                                                                                                                             |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D-RG14-01 | The call goes through pi-mcp-adapter's event. Under Pi's built-in MCP the hook is reported as unsupported. The offline commands stay offline.                                                                               |
| D-RG14-02 | Server names, the references in `input`, and the timeout.                                                                                                                                                                   |
| D-RG14-03 | How the answer is read, and what `onFailure: "block"` does.                                                                                                                                                                 |
| D-RG14-04 | The hook is always staged. Its verdict follows the active MCP implementation: supported under the adapter, `{unsupported hooks, requires pi-mcp-adapter}` under the built-in MCP, `{requires pi-mcp-adapter}` with neither. |
| D-RG14-05 | The session events, the names, and the limits.                                                                                                                                                                              |

pi-mcp-adapter turns Pi's built-in MCP off in the user's Pi settings. So after a user removes the adapter, no MCP implementation runs until the user also turns the built-in MCP on again ([Choosing an implementation](../mcp-compatibility.md#choosing-an-implementation)). Until then the hook's verdict is the one for neither.

The result differs from Claude Code in these points.

The call:

- When the timeout ends the wait, the server's call goes on, because the adapter takes no cancel signal.
- The adapter accepts some tool names that Claude Code does not, such as `srv_echo` for `echo`.
- At the adapter's first start, a call can wait up to 30 seconds while another server hangs.
- After a failed connection, the adapter refuses calls to that server for 60 seconds.
- The user's `approveTools` can refuse a hook's call. Claude Code skips such rules.
- A sign-in starts only when the user set `autoAuth`.
- The extension never tries a call again. Claude Code can, since 2.1.354.
- Only own properties fill a reference.

The answer:

- The server's error text is lost, so a fixed sentence stands in for it.
- An answer over the adapter's limit of 50 KB or 2,000 lines has no text here. In Claude Code the limit is 16 MiB.
- Without `onFailure: "block"`, a field with a wrong value stays unread and gives no error (D-CF5-18).
- With it, one sentence covers every invalid hook output. Claude Code has a sentence of its own for an answer that names another event.
- The last sentence of a block names `PI_CLAUDE_MARKETPLACE_DEBUG=1`, because `--debug` belongs to Claude Code.

The session events and the missing adapter:

- At launch, only the debug log says that a `SessionStart` hook did not run.
- When Pi loads the adapter first, `SessionEnd` reads as not connected.
- When Pi loads the adapter last, `SessionEnd` also makes its call as Pi exits. Claude Code makes none.
- A failed `SessionEnd` hook with `onFailure: "block"` shows its plain cause. Claude Code writes the `onFailure` text.
- When no adapter answers, the hook is skipped with one debug line, also with `onFailure: "block"`.

## Local requests for pi-mcp-adapter

Three drafts name what the adapter would need for a closer match. They are files in this repository only. Nothing was sent.

- [A cancel signal for the runtime tool call](../../.planning/upstream/pi-mcp-adapter-call-cancel.md)
- [The error text of a failed tool](../../.planning/upstream/pi-mcp-adapter-tool-error-text.md)
- [Calls while another server starts](../../.planning/upstream/pi-mcp-adapter-calls-during-startup.md)

## Not verified

Claude Code:

- The hook on `PostModelSwitch` and `Notification`.
- `SessionStart` at a launch with `--continue` or `--resume`. The runs launched new sessions only.
- `onFailure: "block"` on `SubagentStop`, and a too deep `input` on `PreToolUse` with that option.
- The answers that no run tried on `PostToolUse` and on the other events, as listed under [Which answers fail on which event](#which-answers-fail-on-which-event).
- An unknown `onFailure` word with a failed call on an event other than `PreToolUse` and `UserPromptSubmit`.
- What waits for a server that is still connecting, and a server that Claude Code calls `cached`.
- An HTTP server, and a server that needs sign-in.
- A hook inside a Claude Code subagent.
- What leads to `Hooks can't call tools of MCP server '', because that tool is blocked in this session.` and to the refusal for a tool that needs a person's approval.
- The second try of 2.1.354.
- The server name `plugin_p1_db_`, and the 30-second and 1.5-second defaults for this type.
- `notifications/cancelled` after a timeout in a version later than 2.1.348.

pi-mcp-adapter:

- Answers between 60 KB and 20 MB. Somewhere between them the result changes from cut text to `call_failed`.
- Servers with the `eager` and `keep-alive` lifecycles, and an HTTP server or a sign-in.
- The code `connect_failed`. A server that did not start gave `server_backoff` in every run.
