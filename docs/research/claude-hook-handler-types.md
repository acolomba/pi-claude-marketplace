# Claude Code hook handler types -- evidence

This report is from 2026-12-14, with an update of 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

This file records what Claude Code does with each type of hook handler. The code in `extensions/pi-claude-marketplace/domain/components/hooks/handler-types.ts` and in `extensions/pi-claude-marketplace/domain/components/hooks/schema.ts` follows it (HTYP-01, HTYP-02, D-RG1-02).

## Source

- Claude Code version: 2.1.346.
- Date read: 2026-12-14.
- The hooks document at `https://code.claude.com/docs/en/hooks`, in a saved copy. The sections "Hook handler fields", "Prompt-based hooks", and "Timeouts" hold the facts below.
- The strings of the installed Claude Code 2.1.346 binary. The binary holds its code as bytecode, so only its strings can be read.

## The five handler types

Claude Code knows five handler types: `command`, `http`, `mcp_tool`, `prompt`, and `agent`. Each event takes some of them. The table lists the 15 events that this extension admits. A tick means that Claude Code runs a handler of that type on that event. A dash means that it does not.

| Event                 | `command` | `http` | `mcp_tool` | `prompt` | `agent` |
| --------------------- | --------- | ------ | ---------- | -------- | ------- |
| `SessionStart`        | ✓         | --     | ✓          | --       | --      |
| `UserPromptSubmit`    | ✓         | ✓      | ✓          | ✓        | ✓       |
| `PreToolUse`          | ✓         | ✓      | ✓          | ✓        | ✓       |
| `PostToolUse`         | ✓         | ✓      | ✓          | ✓        | ✓       |
| `PostToolUseFailure`  | ✓         | ✓      | ✓          | ✓        | ✓       |
| `PreCompact`          | ✓         | ✓      | ✓          | --       | --      |
| `PostCompact`         | ✓         | ✓      | ✓          | --       | --      |
| `SessionEnd`          | ✓         | ✓      | ✓          | --       | --      |
| `Stop`                | ✓         | ✓      | ✓          | ✓        | ✓       |
| `StopFailure`         | ✓         | ✓      | ✓          | --       | --      |
| `UserPromptExpansion` | ✓         | ✓      | ✓          | ✓        | ✓       |
| `PostModelSwitch`     | ✓         | ✓      | ✓          | --       | --      |
| `SubagentStart`       | ✓         | ✓      | ✓          | --       | --      |
| `SubagentStop`        | ✓         | ✓      | ✓          | ✓        | ✓       |
| `Notification`        | ✓         | ✓      | ✓          | --       | --      |

Note that `http` on `SessionStart` is a dash too, not only `prompt` and `agent`.

## The three results

The extension gives each handler one of three results (D-RG1-02):

- **Runs.** Claude Code runs the type on the event, and this extension runs the type. Since runtime-gaps, all five types run. `command`, `http` and `prompt` need no other extension. `agent` needs pi-subagents, and `mcp_tool` needs pi-mcp-adapter (D-RG11-01 to D-RG11-06, D-RG12-01 to D-RG12-05, D-RG13-01 to D-RG13-04, D-RG14-01 to D-RG14-05).
- **Unsupported.** Claude Code runs the type on the event, and this extension does not. The plugin is `partially-available` with `{unsupported hooks}`, and a new install needs `--partial`. Two cases are left:
  - An `agent` hook on `SubagentStop`. The handler is dropped (D-RG13-04).
  - An `mcp_tool` hook while Pi's built-in MCP is the active MCP implementation, because it gives an extension no call to a tool. This is a Pi gap. The handler stays staged, so it runs once pi-mcp-adapter is the active implementation (D-RG14-04).
- **Type mismatch.** Claude Code does not run the type on the event (a dash in the table). The hook never runs in Claude Code either. So the handler does not make the plugin partially available, and the plugin installs without `--partial`. The staged hooks file leaves the handler out.

The binary has these strings for a type that an event does not take:

- `Hook failed to run (prompt-type hooks are not supported for <event> events (no conversation context is available). Use a command-type hook instead.`
- `agent-type hooks are not supported for PermissionRequest events (...)`
- `mcp_tool hooks are not available for the '<event>' hook event (no MCP client context)`

The hooks document says of an `agent` hook on `PermissionRequest`: "Claude Code skips it and the permission flow proceeds unchanged". It is not known whether a user sees the "Hook failed to run" line in a normal session or only in the debug log.

## `mcp_tool` on `SessionStart`

Claude Code takes `mcp_tool` on `SessionStart`. It skips such a hook only at launch, with the line `mcp_tool hooks are not available for the 'SessionStart' hook event (no MCP client context)`, and runs it on the other sources. This extension does the same through pi-mcp-adapter. The hook calls nothing when Pi starts, also with `--continue` or `--resume`, and it runs after `/new`, a resume in the session, a fork and a compaction. A `/reload` calls nothing (D-RG14-05). For the evidence, see [Claude Code MCP tool hooks](claude-mcp-tool-hooks.md).

## Default timeouts

The hooks document, section "Timeouts", gives one default timeout for each type:

| Type       | Default timeout |
| ---------- | --------------- |
| `command`  | 600 seconds     |
| `http`     | 600 seconds     |
| `mcp_tool` | 600 seconds     |
| `prompt`   | 30 seconds      |
| `agent`    | 60 seconds      |

A hook that blocks the turn has its own default on three of the admitted events:

- `UserPromptSubmit`: 30 seconds.
- `PostModelSwitch`: 30 seconds.
- `SessionEnd`: 1.5 seconds, one budget that all `SessionEnd` hooks share.

A declared `timeout` wins over every default. It is not known which default a `prompt` or `agent` hook gets on an event that has its own default.

## Required fields

The hooks document, section "Hook handler fields", lists the fields of each type:

| Type       | Required         | Optional                                                                               |
| ---------- | ---------------- | -------------------------------------------------------------------------------------- |
| every type | `type`           | `if`, `timeout`, `statusMessage`, `once`                                               |
| `command`  | `command`        | `args`, `shell`, `async`, `asyncRewake`, `rewakeMessage`, `rewakeSummary`, `onFailure` |
| `http`     | `url`            | `headers`, `allowedEnvVars`, `onFailure`                                               |
| `mcp_tool` | `server`, `tool` | `input`, `onFailure`                                                                   |
| `prompt`   | `prompt`         | `model`                                                                                |
| `agent`    | `prompt`         | `model`                                                                                |

The binary's schema strings name the same fields: `"Shell command hook type"`, `"HTTP hook type"`, `"MCP tool hook type"`, `"LLM prompt hook type"`, `"Agentic verifier hook type"`, `"URL to POST the hook input JSON to"`, `"Name of an already-configured MCP server to invoke"`, `"Name of the tool on that server to call"`, `"Prompt to evaluate with LLM. Use $ARGUMENTS…"`, `"Prompt describing what to verify…"`, and `"Timeout in seconds for agent execution (default 60)"`. A string does not show whether a field is required, so the required list rests on the document.

Added on 2026-12-23: `onFailure` on `mcp_tool` came in Claude Code 2.1.328. A word that Claude Code does not know acts as `"block"` there ([the runs](claude-mcp-tool-hooks.md#an-unknown-onfailure-word)).

On a `command` or `http` hook, a word that Claude Code does not know makes the entry a wrong one, so the hook does not load ([the faults](claude-mcp-tool-hooks.md#a-wrong-entry-by-event)). This extension loads such a hook and runs it without the block (HOOKSRCLENIENT-01).

A handler of a known type that lacks its required field makes the hooks file malformed. The plugin is then `unavailable`, as for a `command` handler with no `command`.

## A type that is none of the five

The binary has these strings, one on each line, word for word. In the binary, the lines that end in `received` and in `types:` end in a space too.

```text
Hook entry must be an object; received
Hook entry "type" must be a string; received
Unknown hook type "
Hook entry has no "type"
Hook event "
; entry ignored. Valid types:
. This entry was ignored.
: unknown hook event; entry ignored
```

The changelog says: "Fixed a malformed hooks entry in `settings.json` no longer invalidating the entire file", and "an unrecognized hook event name in `settings.json` no longer causes the entire file to be ignored".

Corrected on 2026-12-23: the first version of this page guessed from these strings that Claude Code skips the entry and loads the rest of the file. Runs of Claude Code 2.1.357 on that day measured the rule for a plugin's `hooks.json`, and it depends on the event. A type that Claude Code does not know is a wrong entry. On `PreToolUse`, the whole plugin does not load. On the other events tried with this fault, only the entry is ignored, and the other hooks and the plugin's skill work. For the events and the text in the debug log, see [A wrong entry, by event](claude-mcp-tool-hooks.md#a-wrong-entry-by-event). Nobody tried whether a settings file or a skill's frontmatter follows the same rule.

What this extension does: it keeps such a handler dropped, with `{unsupported hooks}`, so the plugin needs `--partial`. A type that this table does not know can be a type that a newer Claude Code runs, so the plugin must not look fully installed. The maintainer reviews this choice.

## Dedupe key

Claude Code runs a hook once when the same handler appears in more than one settings file. A plugin's copy stays separate. For a `command` hook, the key is the type, the shell, the command, the arguments, and the `if` field, rooted at the plugin's resolved source. A copy keeps the first copy's position and the last copy's fields (D-CF5-10).

For an `http` hook, the key is the exact URL and the `if` field ([HTTP hooks](claude-http-hooks.md)). For `prompt` and `agent` hooks, this extension uses the type, the prompt, the model, and the `if` field, rooted at the same source (D-RG12-01, D-RG13-01).

For an `mcp_tool` hook, the key is the type, the server, the tool, the JSON text of `input`, and the `if` field, rooted at the plugin's resolved source (D-RG14-05). The order of the keys in `input` counts, and a missing `input` equals `{}`. Runs of Claude Code 2.1.357 on 2026-12-23 showed both ([Order and limits](claude-mcp-tool-hooks.md#order-and-limits)). In this extension, every `input` that is nested over 256 levels has the same key.
