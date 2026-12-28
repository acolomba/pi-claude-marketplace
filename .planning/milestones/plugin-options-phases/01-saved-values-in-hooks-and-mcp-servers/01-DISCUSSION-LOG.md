# Phase 1: Saved Values in Hooks and MCP Servers - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-26
**Phase:** 01-saved-values-in-hooks-and-mcp-servers
**Areas discussed:** The place, Values, Hooks, MCP servers, When a value arrives, The command, What the user sees

The maintainer asked for an autonomous run, and for a list of the questionable decisions in `tmp/plugin-options-questionable-decisions.md`. So the run answered each question below itself. The parity rule of `.planning/PROJECT.md` and the approved requirements came first. A probe of Claude Code 2.1.358 ran before the choices (`01-UPSTREAM-PROBE.md`).

---

## The place

### Where the values sit in `claude-plugins.json`

| Option | Description | Selected |
|--------|-------------|----------|
| `pluginConfigs["<id>"].options` | The shape of Claude Code's settings file. An entry can be copied over. | ✓ |
| An `options` member on the plugin's entry in `plugins` | One place for each plugin. But that entry is also the declaration of the user scope, so a value for a project plugin would declare it there too. | |
| A file of our own | No hand edit can break the config. D-PO-01 names `claude-plugins.json`. | |

**User's choice:** not asked. The run chose the first option (D-PO1-01). It is hard to reverse after a release, so it is in the maintainer's list.

### `claude-plugins.local.json`

| Option | Description | Selected |
|--------|-------------|----------|
| It holds no values | D-PO-01 names the base config. Claude Code has no local layer of the user's settings. | ✓ |
| It wins over the base config | Useful for a path that differs on each machine. A later addition. | |

**User's choice:** not asked. The run chose the first option.

### One malformed entry

| Option | Description | Selected |
|--------|-------------|----------|
| It affects its own plugin only | OPTST-05 asks that other parts work. | ✓ |
| The whole file is ignored | What Claude Code does with its settings file. Here every plugin of the scope would go. | |

**User's choice:** not asked. The run chose the first option.

---

## Values

### A saved value that does not fit its option

| Option | Description | Selected |
|--------|-------------|----------|
| Refuse each part that names the option, with a reason | The approved OPTST-05. | ✓ |
| Use the value as it is | What Claude Code does, except for a choice in an MCP server. | |
| Use the declared default | The user would not learn that the saved value does nothing. | |

**User's choice:** not asked. The requirement decides. The difference from Claude Code was not known when the maintainer approved it, so it is in the maintainer's list.

### `KEY=` with no value

| Option | Description | Selected |
|--------|-------------|----------|
| Refuse it | What Claude Code's `--config` does. Only a hand edit removes a saved value. | ✓ |
| Remove the saved value | Useful, and Claude Code has no command for it. | |

**User's choice:** not asked. The run chose the first option.

### A saved key that the plugin does not declare

| Option | Description | Selected |
|--------|-------------|----------|
| It reaches hooks, and MCP servers when the plugin declares any option | What Claude Code does. | ✓ |
| Ignore it | A smaller rule, and a hook that relies on it breaks here only. | |

**User's choice:** not asked. The run chose parity.

---

## Hooks

### A shell-form hook that names the variable of a refused option

| Option | Description | Selected |
|--------|-------------|----------|
| It does not run | OPTST-05. The shell would otherwise read an empty text. | ✓ |
| It runs without the variable | Claude Code's way for an unset option. The user would see a wrong effect and no reason. | |

**User's choice:** not asked. The run chose the first option (D-PO1-04).

### The hooks in a skill's frontmatter

| Option | Description | Selected |
|--------|-------------|----------|
| They get no option | Parity: Claude Code gives them none (probe D3). No release has these hooks yet. | ✓ |
| They get the options, as in the current code | More than Claude Code gives. It rests on an assumption, and no decision covers it. | |

**User's choice:** not asked. The run chose parity (D-PO1-04).

---

## MCP servers

### A server whose option has no usable value, under pi-mcp-adapter

| Option | Description | Selected |
|--------|-------------|----------|
| Write its entry and hold it back with `disabled: true` | It starts after `configure` and `/reload`. The state of D-PG10-25 already exists. | ✓ |
| Leave it out, as today | Only a `reinstall` brings it back, so `configure` alone would not work. | |
| Leave it out, and let the load write entries | A load would also change entries when the environment changes. | |

**User's choice:** not asked. The run chose the first option (D-PO1-05).

### `${NAME}` inside a saved value

| Option | Description | Selected |
|--------|-------------|----------|
| Fill it from the environment for an MCP server | What Claude Code does. | ✓ |
| Pass the text on | One rule fewer. A value such as `${HOME}/data` works in Claude Code only. | |

**User's choice:** not asked. The run chose parity.

---

## When a value arrives

| Option | Description | Selected |
|--------|-------------|----------|
| `configure` sets the variables and the entries itself | pi-mcp-adapter reads its file before our load. One `/reload` is enough. | ✓ |
| The load does it | The adapter would see the change one reload later. | |

**User's choice:** not asked. The run chose the first option (D-PO1-06).

---

## The command

### A plugin that is installed in both scopes with different versions

| Option | Description | Selected |
|--------|-------------|----------|
| A value must fit the option of every record that declares it | There is one set of values, so a value that one version refuses would switch parts of it off. | ✓ |
| A value must fit one of them | More values pass, and a part of the other version stops with a reason. | |

**User's choice:** not asked. The run chose the first option (D-PO1-07).

---

## What the user sees

| Option | Description | Selected |
|--------|-------------|----------|
| One new status `(configured)` and one new token `{invalid options}` | JSON clients can tell the cases apart. | ✓ |
| Reuse `(updated)` and `{options not set}` | No new word. Both would say something false. | |

**User's choice:** not asked. The run chose the first option (D-PO1-08).

---

## Decided autonomously

[auto] [The place] — Q: "What does an entry in a project's files do?" → Selected: "Nothing, with no message" (reversible technical — decided autonomously: a message can be added later)
[auto] [Values] — Q: "What does a repeated key do?" → Selected: "The last pair counts, and each pair is checked" (reversible technical — decided autonomously: one rule of the parser)
[auto] [Values] — Q: "Which name does a refusal use for an option?" → Selected: "Its key" (reversible technical — decided autonomously: text only)
[auto] [The command] — Q: "What happens for a value that is already saved?" → Selected: "The same result as for a new value" (reversible technical — decided autonomously: text only)
[auto] [The command] — Q: "What does `configure` do with no pair in this phase?" → Selected: "A usage error" (reversible technical — decided autonomously: Phase 3 replaces it)
[auto] [What the user sees] — Q: "Does a message repeat a value?" → Selected: "Never" (reversible technical — decided autonomously: text only)

## Deferred Ideas

- A list for a `multiple` option from the command line: the form of Phase 6.
- A saved value of a sensitive option in `claude-plugins.json`: Phase 4.
