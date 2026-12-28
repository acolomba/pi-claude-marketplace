# Agent compatibility

This page compares how Claude Code and this extension run an agent of a plugin. It covers `memory`, which lets an agent keep notes from one run to the next, the plugin options that you saved, two entries of `disallowedTools` that work on more than one tool, and three settings that have no effect in Pi: `memory: local`, `maxTurns` and `isolation: worktree`. The requirements document lists every other field of an agent file, under [AG-7 detail](prd/pi-claude-marketplace-prd.md#ag-7-detail----frontmatter-field-mappings).

Legend: `✓` supported, `✗` not supported, `⚠` partial (see notes).

The Claude Code column reflects its published [subagents](https://code.claude.com/docs/en/sub-agents) reference and runs of Claude Code 2.1.348 and 2.1.357. The Pi column reflects runs of pi-subagents 0.89.2 and the behavior that the scenarios in [`features/agent/`](../features/agent/invocation.feature) prove. Plugin agents need pi-subagents. A note names its decision ID, such as `D-RG15-01`. A note that describes a difference from Claude Code also names its reason: a gap of pi-subagents or a project decision.

## Memory

| Field in the agent file | Claude Code | Pi  | Notes                                                                    |
| ----------------------- | ----------- | --- | ------------------------------------------------------------------------ |
| `memory: project`       | `✓`         | `⚠` | The agent keeps notes for this project, in Pi's folder (D-RG15-01).      |
| `memory: user`          | `✓`         | `⚠` | The agent keeps notes for all your projects, in Pi's folder (D-RG15-01). |

pi-subagents puts the notes into the agent's prompt at each start. The agent adds to them with its own tools. The agents of a plugin that an earlier release installed get their memory when the plugin is staged again. See [Plugins that an earlier release installed](hooks-compatibility.md#plugins-that-an-earlier-release-installed).

### Where the notes are

| `memory`  | File                                                                                     |
| --------- | ---------------------------------------------------------------------------------------- |
| `project` | `.pi/agent-memory/<plugin>-<agent>/MEMORY.md` in the project                             |
| `user`    | `agent-memory/<plugin>-<agent>/MEMORY.md` in Pi's agent folder, `~/.pi/agent` by default |

So the agent `keeper` of the plugin `demo` keeps its project notes in `.pi/agent-memory/demo-keeper/MEMORY.md`. The project's notes are in the repository, so your team gets them when you commit them. In a linked git worktree, the agent uses the notes of the main checkout, so all worktrees of a repository share them.

An agent in a subfolder of `agents/` gets the folder names between the two: `agents/review/security.md` of `demo` uses `demo-review-security`. In an unusual name, each character other than an ASCII letter, a digit, `_` or `-` becomes `-`, and a short code follows. A name that already ends like such a code gets one too. For example, the agent `v1.2` of the plugin `acme` uses `acme-v1-2-5e6ff6bf`. The code keeps its notes apart from those of an agent named `v1-2`.

To remove an agent's notes, delete its folder. `/claude:plugin uninstall` and `/claude:plugin reset` leave the notes in place, so an agent that you install again still has them. The folder belongs to the name, so a plugin with the same name from another marketplace gets them too.

If `agent-memory` or `MEMORY.md` is a symbolic link, pi-subagents gives the agent no notes and prints no message. It does follow a `.pi` folder that is a link.

### The tools that memory adds

An agent needs tools to keep notes. When an agent with memory has its own `tools` list, it also gets `write`, `edit` and `read`, as in Claude Code (D-RG15-01). These tools work on every file that the agent can reach, not only on its notes. An agent with no `tools` list has them already.

If you write the agent, you can take one away with `disallowedTools`. For example, `disallowedTools: Write` leaves `edit` and `read`. Pi's `edit` changes only a file that exists, so such an agent needs `bash` or a file from you to start its notes.

An agent whose own tools have no Pi form, such as `tools: WebFetch`, installs with these three tools. Without memory, the install refuses such an agent.

### What differs from Claude Code

| Difference                                                                                                                                                                                                                        | Reason                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| The notes are in Pi's folders. An agent starts with no notes from Claude Code.                                                                                                                                                    | pi-subagents gap: it can keep notes only in these two places (D-RG15-01).                                       |
| The agent writes one file with dated entries. Claude Code asks for a file for each topic and an index.                                                                                                                            | pi-subagents gap: the text in the prompt is its own.                                                            |
| The prompt gets the first 200 lines of the notes, and at most 16 KiB. Claude Code's second limit is 25 KB.                                                                                                                        | pi-subagents gap: the limits are its own.                                                                       |
| The folder appears with the first note. Claude Code makes it when the agent starts.                                                                                                                                               | pi-subagents gap: the agent's `write` tool makes the folder.                                                    |
| Nothing turns memory off. `CLAUDE_CODE_DISABLE_AUTO_MEMORY` has no effect.                                                                                                                                                        | Project decision: the agent file is written at install, and the variable belongs to a session (D-RG15-01).      |
| Project memory needs a folder with `.pi`, `.agents` or `.git`, at or above the folder where Pi runs. The `.pi` folder of your home folder does not count. Elsewhere the agent runs with no notes and no message.                  | pi-subagents gap: it finds the project by these folders.                                                        |
| A new note counts as an uncommitted change. pi-subagents then refuses to start any agent with `worktree: true` until you commit the note or git ignores it.                                                                       | pi-subagents gap: its check leaves out only its own folder.                                                     |
| A skill or command with `context: fork` that names the agent gets the agent's tools and not its notes. A step of a plugin workflow gets no notes either, and [its tools can differ](workflows-compatibility.md#script-semantics). | A gap of pi-subagents for a fork, and of the workflow engine for a step. Neither takes memory for such a start. |
| `memory: [project]` works. Claude Code ignores a list.                                                                                                                                                                            | Project decision: the reader of an agent file joins a list to one text (D-PG7-05).                              |

### Notes in a project that you do not trust

pi-subagents puts the project's notes into the prompt also when you do not trust the project. So a repository can bring notes for an agent that you installed in the user scope. pi-subagents tells the agent to read them as data and not as instructions. Pi loads a project's `AGENTS.md` in the same way. Before you run an agent with `memory: project` in a repository that you do not know, look into its `.pi/agent-memory/` folder.

An agent with `memory: user` takes its notes from one project into all the others. If such an agent worked in a repository that you do not trust, look into its folder under `agent-memory/` in Pi's agent folder afterwards.

## Option values

A plugin can declare options in `userConfig`, and you save a value with `/claude:plugin configure`, or with `--config` while you install the plugin. An agent shows it where its own text, or a skill in its `skills` list, holds `${user_config.KEY}` (D-PO2-01). An option with no saved value gives its default. For the rules of a value, see [Plugin options](env-vars.md#plugin-options). For what works differently in Claude Code, see [Differences from Claude Code](env-vars.md#differences-from-claude-code).

The agent reads the letters that you saved. Nothing in them expands, no command in them runs, and a value that names a skill of the plugin stays as you wrote it (D-PO2-02, `features/agent/options.feature`). A sensitive option gives `[sensitive option 'KEY' not available in skill content]`. So does every option whose value stands in `claude-plugins.secrets.json`, also when the plugin does not mark it (D-PO4-04, `features/agent/options.feature`). No frontmatter field takes a value, so write the model, the tools, and the description of an agent without options (D-PO2-06).

### When the file changes

pi-subagents reads an agent from a file, so the value stands in that file as text. The extension writes it when you install, update, reinstall, or enable the plugin, with the values of that moment. When you save another value, run `/reload`. The extension then writes the file again before pi-subagents reads it (D-PO2-05, `features/agent/options.feature`). When another Pi process or command is changing the same scope at that moment, the load tries again at its end, a few times within a moment. If the scope is still locked then, the file keeps the old value, and the notice [`Agent not updated.`](output-catalog.md#agent-not-updated-d-po5-04) names the agent. Run `/reload` again.

- If you edited the agent file yourself, your text stays, and it keeps the old value (`features/agent/options.feature`). No message tells you. To get the plugin's text with the new value, run `/claude:plugin reinstall <plugin>@<marketplace> --keep-data`, or `update` when the plugin has a new version. Both replace your edit.
- If Pi does not trust the project, the files of the project's agents stay as they are.
- If this project's `.pi` folder is also Pi's agent folder, every agent file stays as it is.
- Release 0.24.0 wrote the default into the file, and a saved value does not reach that file. Run `/claude:plugin reinstall <plugin>@<marketplace> --keep-data` once for each such plugin (D-PO2-08). A new session is not enough.

### Values in a shared project

An agent of a project-scope plugin has its file in the project, under `.pi/agents/`. The file holds your value as text, even though you saved it in your own user configuration. If you commit that file, everyone who can read the repository can read your value. No generated file holds a [secret](env-vars.md#secrets) (D-PO4-05, `features/plugin/secrets.feature`). When a value that is not a secret is private, keep the generated files under `.pi/agents/` out of a shared repository, and also `.pi/pi-claude-marketplace/agents-index.json`: it holds a hash of the text, from which someone can guess a short value.

### When an option has no usable value

The agent keeps `${user_config.KEY}` in its text and still runs, because nothing in Pi lets this extension stop it. There are two cases:

- The option has no saved value and no default. No load warns about it. `/claude:plugin info` and `/claude:plugin configure <plugin>@<marketplace>` show it as `not set` (D-PO3-04, `features/plugin/options.feature`). See [When an option is not set](env-vars.md#when-an-option-is-not-set).
- The saved value cannot be used. Each load shows a warning for the plugin, and `/claude:plugin info` names the option (D-PO2-07, `features/agent/options.feature`). See [When a value cannot be used](env-vars.md#when-a-value-cannot-be-used).

Claude Code also keeps the reference of an option that is not set, but it writes a saved value that does not fit as it is. This extension keeps the reference for such a value. Reason: a project decision (D-PO1-02, D-PO2-07).

A skill or a command that names a refused option does not start, and neither does one that names a `required` option with no value.

## Tools that an agent cannot use

An agent's `disallowedTools` field names the tools that the agent must not get. Two entries work on more than the one tool that they name (D-RG17-08):

| In `disallowedTools`       | Claude Code                    | Pi                                                           | Notes                                                      |
| -------------------------- | ------------------------------ | ------------------------------------------------------------ | ---------------------------------------------------------- |
| `*`, alone or beside names | `✓` The whole list is ignored. | `✓` The same.                                                | With `disallowedTools: "*, Read"`, the agent keeps `read`. |
| `mcp__*`                   | `✓` Every MCP tool goes.       | `⚠` The same, except for some tools of your own MCP servers. | See below.                                                 |

So `*` takes no tool away. To hold an agent to a few tools, give it a `tools` list. When `*` cancels a list, the generated agent file holds this warning, because the tools that the author named beside `*` come back:

```text
disallowedTools lists *, so the whole list is ignored, as in Claude Code -- no tool is removed
```

The commands that name [fields with no effect](#fields-that-have-no-effect) in a note print this warning too. A direct `install`, `update` or `reinstall` of the plugin does not print it.

`mcp__*` works with and without a `tools` list, and under pi-mcp-adapter it also takes away the `mcp` tool, which can call any tool of any server. One kind of tool stays. pi-mcp-adapter can offer the tools of an MCP server that you configured yourself directly, and their names then have no `mcp__` by default, such as `srv_echo`. An agent with no `tools` list keeps such a tool. A skill's `disallowed-tools` does not have this gap: there, `mcp__*` [refuses such a tool too](skills-commands-compatibility.md#disallowed-tools). Pi's built-in MCP has three tools for the resources of a server, such as `read_mcp_resource`. Their names do not match `mcp__*` either, and no run tried them in an agent.

An agent with no `tools` list also keeps an MCP server that it denies by name, such as `mcp__srv` (AGTSERVERDENY-01, an open item of this project). It keeps a single tool that it denies too, such as `mcp__srv__echo`, when the server is your own and not one of the plugin's. The generated file then holds a warning that the entry is ignored.

A deny of a single tool leaves the `mcp` tool of pi-mcp-adapter. An agent with no `tools` list can call every tool of every server through it, also the denied one. Only `mcp__*` takes the `mcp` tool away.

Under pi-mcp-adapter, a plugin server can lose its entry in `mcp-adapter.json` when you save a [secret](mcp-compatibility.md#servers-that-use-a-secret). Its tools then have other names. So when an agent denies a single tool of a server that names an option, the generated file excludes the tool under each name that pi-mcp-adapter can give it, together with the server's own proxy tool (D-PO5-04, `features/mcp-server/agent-grants.feature`). These limits remain:

- For a tool with a long name, `excludeTools` holds a pattern on the first 55 characters of the name. The pattern can take away a second tool of the same server that starts in the same way.
- When a server has two tools such as `get.it` and `get-it`, deny each one with the name that the server gives it. A deny of `get_it` misses both.
- An agent that grants a whole server and denies one of its tools loses the grant while the server has no entry. The command or the load that takes the grant away says so in the notice `MCP tools of an agent left out.`

See [Customizing generated agents](mcp-compatibility.md#customizing-generated-agents) for the rules of the grants.

If a deny list takes away every tool of the agent's `tools` list, the install refuses the agent (AG-11). Claude Code runs such an agent with no tools.

The [evidence page](research/claude-agent-tool-lists.md) has the runs. The scenarios are in [`features/agent/invocation.feature`](../features/agent/invocation.feature), [`features/mcp-server/agent-grants.feature`](../features/mcp-server/agent-grants.feature) and [`features/plugin/subagent-child.feature`](../features/plugin/subagent-child.feature).

## Fields that have no effect

| Field                 | Claude Code                                                                         | Pi                                                              | Reason                                                                                                                                                     |
| --------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `memory: local`       | `✓` The agent keeps private notes for this project, outside version control.        | `✗` The agent runs with no notes and gets no added tool.        | pi-subagents gap: it has no such scope. The project's folder is meant to be shared, so private notes do not go there (D-RG15-02).                          |
| `maxTurns`            | `✓` The agent stops after that many turns, and the parent's result names the limit. | `✗` The agent runs until it finishes or its time limit ends it. | pi-subagents gap: it has no turn limit. A limit on tool calls would stop the agent too early, and the parent would not see it (D-RG15-03).                 |
| `isolation: worktree` | `✓` The agent works in a git worktree of its own.                                   | `✗` The agent works in the project folder.                      | Project decision: pi-subagents starts a worktree only for a call, and it refuses a project with uncommitted changes, where Claude Code starts (D-RG15-04). |

A value of `memory` other than `user` or `project` counts as `local` here, so another letter case such as `Project` has no effect either.

A drafted request to pi-subagents covers a [local memory scope](../.planning/upstream/pi-subagents-local-agent-memory.md). It is not sent. A second one covers a [worktree default for one agent](../.planning/upstream/pi-subagents-agent-worktree-default.md). It is not sent. A third one covers the [turn limit](../.planning/upstream/pi-subagents-delegation-limits.md). It is not sent.

If you want a worktree for one run, ask the model to start the agent with `worktree: true`.

`/claude:plugin apply`, `reset` and `import` name these fields in a note after the result, and so does `/claude:plugin marketplace update` when it updates a plugin with autoupdate on. A direct `install`, `update` or `reinstall` of the plugin prints no such note for an agent (D-PL1-02, D-PL1-25). The agent file that the extension writes always lists the fields under `droppedFields:`. For the agent `keeper` with all three fields, the note has this line:

```text
[keeper] dropped fields: memory, maxTurns, isolation
```

## Further reading

- [Claude Code plugin options](research/claude-plugin-options.md) -- the evidence for the part on option values: the runs and what was not verified.
- [Claude Code agent memory, turns, and worktrees](research/claude-agent-memory.md) -- the evidence for this page: the runs, the tables of tools, names and values, the decisions, and what was not verified.
- [Claude Code agent deny lists](research/claude-agent-tool-lists.md) -- the evidence for `*` and `mcp__*` in `disallowedTools`: the runs, how Pi and pi-subagents read an exclude list, and what was not verified.
- [Claude Code subagents reference](https://code.claude.com/docs/en/sub-agents) -- the upstream reference for agent files.
- [`features/agent/invocation.feature`](../features/agent/invocation.feature) -- the scenarios that run an agent with memory in pi-subagents.
- [Skill and command compatibility](skills-commands-compatibility.md#the-agent) -- how a skill or command with `context: fork` uses an agent.
- [Hook compatibility](hooks-compatibility.md#which-children-run-your-hooks) -- the hooks that run in an agent's session. The hooks of the installed plugins run there whether Pi waits for the agent or not, and the agent file does not have to list this extension for it (D-FCH-01).
