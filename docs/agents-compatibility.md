# Agent compatibility

This page compares how Claude Code and Pi run plugin agents. It covers [agent names](#name), [model selection](#model), [memory](#memory), plugin options, tool permissions and [context and turn limits](#context-and-turn-limits). The extension warns about `memory: local` and `color`.

Legend: `✓` supported, `✗` not supported, `⚠` partial (see notes).

The Claude Code column reflects its published [subagents](https://code.claude.com/docs/en/sub-agents) reference and runs of Claude Code 2.1.348, 2.1.357 and 2.1.358. The Pi column reflects runs with pi-subagents 0.89.2 and 0.91.0 and the behavior that the scenarios in [`features/agent/`](../features/agent/invocation.feature) prove. Plugin agents need pi-subagents 0.91.0 or later. A note names its decision ID, such as `D-RG15-01`. A note that describes a difference from Claude Code also names its reason: a project decision, or a row of the [parity ledger](parity/README.md) that is not built or not decided yet. The ledger holds each capability of Claude Code under an id, such as `frontmatter.agent.memory`.

## Name

As in Claude Code, pi-subagents knows a plugin agent as `<plugin>:<agent>`. The plugin name comes from `name` in `plugin.json` (D-CPL5-01). See [Name mapping](skills-commands-compatibility.md#name-mapping).

For settings such as `subagents.agentOverrides`, use that name or the file name without `.md`, `pi-claude-marketplace-<plugin>-<agent>`. If the name contains a comma, use only `<plugin>:<agent>`. The pi-subagents extension reads commas as separators between aliases.

When the `subagent` tool from pi-subagents is active, the main model sees the names and descriptions of enabled plugin agents. To ask for one explicitly, write `@agent-demo:reviewer please check the README.` The model gets the whole message and instructions to delegate to `demo:reviewer`. It chooses the task text.

For a single plugin run in the current folder with the default scope, the model can set `label` to a unique name such as `review`. In the same session it can then use `"id":"review"` with `subagent_steer` while the agent runs or `subagent_resume` after it finishes. A duplicate label becomes ambiguous. Use the run ID in that case or after a reload. Labels made up entirely of hexadecimal digits and hyphens are reserved for run IDs.

## Model

An agent runs on the `model` of its file, as in Claude Code, and no flag is needed (D-CPL4-01). A larger model than that of the conversation costs more, and a smaller one costs less. The ledger rows are `frontmatter.agent.model` and `agent.behavior.model-by-family`.

| `model` in the agent file                              | Claude Code | Pi  | The model that runs                                                                                                                                                                                                                                        |
| ------------------------------------------------------ | ----------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sonnet`, `opus`, `haiku`, `fable`, `best`, `opusplan` | `✓`         | `✓` | The newest model of the family that the provider of the conversation offers, chosen when the agent starts (D-CPL4-02, D-CPL4-03). If it offers none, [another provider](#which-provider-gets-the-prompt) runs the agent. One `[1m]` at the end is ignored. |
| A full id, such as `claude-opus-4-8`                   | `✓`         | `✓` | That version, or [another one](#which-provider-gets-the-prompt) of its family that the provider of the conversation offers. If it offers none, another provider runs the agent on that version or an older one.                                            |
| `provider/id`, such as `openai/gpt-5`                  | `✗`         | `✓` | Exactly that model of Pi. The id can hold a colon. An agent file needs the provider here: `gpt-5` alone names no model.                                                                                                                                    |
| `inherit`, or no `model`                               | `✓`         | `✓` | The model of the conversation. For an agent with no `model`, steps 4 and 5 of [the order](#which-setting-wins) come first.                                                                                                                                 |
| A model that you cannot run                            | `✗`         | `⚠` | The model of the conversation, with a warning. Claude Code ends the agent. A project decision (D-CPL-08).                                                                                                                                                  |

The page about skills lists [which model each name selects](skills-commands-compatibility.md#the-names). An agent has one more rule: when its file, its call, or a setting of pi-subagents names the family of the conversation's model, the agent runs on that same model. For example, an agent on `opus` runs on Opus 5.5 while the conversation runs on Opus 5.5. A conversation on a model of another vendor belongs to no Claude family, so there the first row of the table holds. The rule holds for the plain words `opus`, `sonnet`, `haiku`, and `fable`. `best`, `opusplan`, and a word with `[1m]` always select the model that the page about skills lists.

### Which provider gets the prompt

A subagent stays on the provider of the conversation while that provider has a key and any model of the family that the agent may run. So an older version there wins over a newer one of another provider (D-CPL4-02). For a full id, a newer version there also wins over the named one of another provider. Pi tries the named version first, then the older ones from the newest down, and then the newer ones from the nearest up. For Opus 4.0 and 4.1, which are retired, the newest Opus comes right after the named version. Claude Code steps to a newer version only for these two. A newer model can cost more. To keep one exact model, write `provider/id`.

To put another provider in the place of the conversation's, set `subagents.defaultProvider` in Pi's settings, or `defaultProvider` in `subagents.agentOverrides` or `subagents.agentOverridesByProvider` for one agent. The extension reads these settings as pi-subagents does (D-CPL4-04):

- The setting for one agent wins over the setting for all agents. `false` for one agent brings back the provider of the conversation. A trusted project's settings win over yours for one agent, and also for all agents.
- An agent of a fork has a new name in each run, so only the setting for all agents reaches it. A `model` in the skill itself stays with the provider of the conversation.
- If your provider offers no model of the family, the provider of the conversation comes next.
- An agent on `opus` runs on the Opus of your provider, also when the conversation runs on another Opus.

If neither of these providers has such a model, the agent runs on another provider for which Pi has a key. The prompt of the agent and the files that it reads then go to that provider, and Pi shows no notice. One more case sends them to another provider:

- The agent file names a `provider/id`. Read the agent files of a plugin before you install it.

Pi also counts keys that you did not give to Pi itself. A variable of your shell, such as `OPENROUTER_API_KEY`, `HF_TOKEN`, or `AWS_PROFILE`, and the login file of the Google Cloud program each count as a key.

To choose the providers yourself, list their models in `subagents.modelScope` in Pi's `settings.json`. This example keeps each agent with a `model` on Anthropic or on the model of the conversation:

```json
{
  "subagents": {
    "modelScope": { "enforce": true, "allow": ["anthropic/*"] }
  }
}
```

The section about [limits](#limits-that-you-set-in-pi-subagents) says how far this setting reaches.

### Which setting wins

The first of these that names a model decides (D-CPL4-04):

1. The `model` of the call that starts the agent
2. `subagents.agentOverridesByProvider`, then `subagents.agentOverrides`, for this agent in Pi's settings
3. The `model` in the agent file, `inherit` included
4. The variable `CLAUDE_CODE_SUBAGENT_MODEL`
5. `subagents.defaultModel` in Pi's settings
6. The model of the conversation

A skill or command with `context: fork` puts its own `model` before that of its agent. The settings of step 2 cannot name the agent of a fork. `subagents.defaultProvider` is no step, because it names no model. In each step, it decides [which provider](#which-provider-gets-the-prompt) runs a model that is named without one. The variable of step 4 does not reach every start and never your own agents: see [Variable that sets the model of subagents](env-vars.md#variable-that-sets-the-model-of-subagents).

### When the model cannot run

If no provider with a key offers the model, or if Pi does not know its name, the agent runs on the model of the conversation. Pi shows one warning for each agent and value in a session (D-CPL4-05):

```text
The agent demo:reviewer runs on this session's model.
No provider with a key offers the model "sonnet".
```

The second line can also be `pi has no model named "gpt-5".` or `The setting subagents.modelScope allows no model for "sonnet".` An agent that another agent starts shows no warning, and a step to an older version of the family shows none either.

If the record of the installed agents is damaged, the extension does not know which model the plugin gave the agent. The agent still starts, on the model that pi-subagents gives an agent without one, and Pi shows one warning for each agent in a session (D-CPL4-05):

```text
The model that the plugin gave the agent demo:reviewer cannot be read.
The record of the installed agents in the user scope is damaged, so pi-subagents chooses the model.
To repair it, run /claude:plugin reset --scope user --keep-data, then /reload.
```

### Agents that run in another program

pi-subagents can run an agent in Claude Code, Codex, or Cursor, for example with its agents `claude-code` and `codex-exec`. The extension leaves the call of such an agent as it is (D-CPL-08). So a `model` in the call of a Claude Code agent goes to Claude Code as the call names it, and `opus` stays `opus`. pi-subagents refuses a `model` for the other programs. The extension does not know an agent of a Pi package that runs in another program, so there it can replace a Claude model name.

### Which starts get the model

The file that this extension writes for an agent names no model. When a call of the tool `subagent` starts the agent, the extension writes the real model, such as `anthropic/claude-opus-5-6`, into that call (D-CPL-08). This holds for a call of the conversation, for each task of a call and each step of a chain, and for a call that another agent makes. In that last case, the model of the calling agent takes the place of the conversation's model. A skill or command with `context: fork` gets the model in the definition of its own agent. Pi's model list shows no model of this extension.

Your own agent can have the name of an agent that a plugin installed. For example, a file in the `.pi/agents` folder of a trusted project comes before the installed agent of the user scope. If pi-subagents runs your file, the extension leaves the call as it is, and your agent keeps the model of its own file (D-CPL-09).

These starts give the extension no place to write a model, so the agent runs on the model of the conversation, or on your `subagents.defaultModel`. No warning shows (`frontmatter.agent.model`):

- `/run` of pi-subagents
- An agent of a pi-subagents workflow
- A request of another extension
- A call of another agent, while a capability ceiling of pi-subagents denies extensions to subagents

A step of the workflow engine on a plugin agent runs on the model that the engine gives a step without one. See [the table about workflows](workflows-compatibility.md).

To choose the model of an agent for the starts in the list, set it in `subagents.agentOverrides` in Pi's settings, as `provider/id`.

### Limits that you set in pi-subagents

pi-subagents can limit the models of subagents with `subagents.modelScope`. While that setting is enforced, the extension writes only a model that your list allows. If the list allows none that fits, the agent runs on the model of the conversation. If the setting is also strict and leaves that model out, pi-subagents refuses the start. A change of the setting counts from the next start.

If Pi trusts the project, the `modelScope` in its `.pi/settings.json` replaces your whole list, as in pi-subagents. So a project with `enforce: false` switches off a strict list of yours. Look at that file before you trust a project.

### Agents of an earlier release

An agent that you installed with an earlier release keeps its file until you run `/claude:plugin reinstall --keep-data`, or until its plugin is updated, also by autoupdate. A `/reload` alone changes no agent file (D-CPL4-07). When the agent gets the model that its author chose depends on how you installed it:

- Without `--map-model`: after the reinstall or the update. Until then, the extension does not know the model.
- With `--map-model` and a Claude model, such as `opus`: at once, with the next call of the tool `subagent`. The older model in the agent file does not count any more.
- With `--map-model` and another model, such as `gpt-5`: after the reinstall or the update. Until then, the agent runs as before, and no warning shows.

The model that the author chose can cost more or less than the one before.

## Memory

| Field in the agent file | Claude Code | Pi  | Notes                                                                    |
| ----------------------- | ----------- | --- | ------------------------------------------------------------------------ |
| `memory: project`       | `✓`         | `⚠` | The agent keeps notes for this project, in Pi's folder (D-RG15-01).      |
| `memory: user`          | `✓`         | `⚠` | The agent keeps notes for all your projects, in Pi's folder (D-RG15-01). |

pi-subagents puts the notes into the agent's prompt at each start. The agent adds to them with its own tools. The agents of a plugin that an earlier release installed get their memory when the plugin is staged again. See [Plugins that an earlier release installed](hooks-compatibility.md#plugins-that-an-earlier-release-installed).

### Where the notes are

The folder follows the agent's name. If the plugin name changes, the agent starts with no notes. The old folder stays in place. To keep the notes, rename that folder to match the new name.

| `memory`  | File                                                                                     |
| --------- | ---------------------------------------------------------------------------------------- |
| `project` | `.pi/agent-memory/<plugin>-<agent>/MEMORY.md` in the project                             |
| `user`    | `agent-memory/<plugin>-<agent>/MEMORY.md` in Pi's agent folder, `~/.pi/agent` by default |

So the agent `keeper` of the plugin `demo` keeps its project notes in `.pi/agent-memory/demo-keeper/MEMORY.md`. The project's notes are in the repository, so your team gets them when you commit them. The folder appears with the agent's first note, because the agent's `write` tool makes it. Claude Code makes the folder when the agent starts. In a linked git worktree, the agent uses the notes of the main checkout, so all worktrees of a repository share them.

An agent in a subfolder of `agents/` gets the folder names between the two: `agents/review/security.md` of `demo` uses `demo-review-security`. In an unusual name, each character other than an ASCII letter, a digit, `_` or `-` becomes `-`, and a short code follows. A name that already ends like such a code gets one too. For example, the agent `v1.2` of the plugin `acme` uses `acme-v1-2-5e6ff6bf`. The code keeps its notes apart from those of an agent named `v1-2`.

To remove an agent's notes, delete its folder. `/claude:plugin uninstall` and `/claude:plugin reset` leave the notes in place, so an agent that you install again still has them. The folder belongs to the name, so a plugin with the same name from another marketplace gets them too.

If `agent-memory` or `MEMORY.md` is a symbolic link, pi-subagents gives the agent no notes and prints no message. It does follow a `.pi` folder that is a link.

A fork reads project notes from the nearest Pi project in its current checkout. It skips linked paths and files with multiple hard links. A linked worktree does not read notes from the main checkout.

### The tools that memory adds

An agent needs tools to keep notes. When an agent with memory has its own `tools` list, it also gets `write`, `edit` and `read`, as in Claude Code (D-RG15-01). These tools work on every file that the agent can reach, not only on its notes. An agent with no `tools` list has them already.

If you write the agent, you can take one away with `disallowedTools`. For example, `disallowedTools: Write` leaves `edit` and `read`. Pi's `edit` changes only a file that exists, so such an agent needs `bash` or a file from you to start its notes.

An agent whose own tools have no Pi form, such as `tools: WebFetch`, installs with these three tools. Without memory, an unknown-only list triggers a refusal at launch.

### What differs from Claude Code

| Difference                                                                                                                                                                                                       | Reason                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| The notes are in Pi's folders. An agent starts with no notes from Claude Code.                                                                                                                                   | Not built yet (`frontmatter.agent.memory`): pi-subagents keeps notes only in these two places (D-RG15-01).                             |
| The agent writes one file with dated entries. Claude Code asks for a file for each topic and an index.                                                                                                           | Not built yet (`frontmatter.agent.memory`): the text in the prompt is that of pi-subagents.                                            |
| The prompt gets the first 200 lines of the notes, and at most 16 KiB. Claude Code's second limit is 25 KB.                                                                                                       | Not built yet (`frontmatter.agent.memory`): the limits are those of pi-subagents.                                                      |
| Nothing turns memory off. The setting `autoMemoryEnabled` and the variable `CLAUDE_CODE_DISABLE_AUTO_MEMORY` have no effect.                                                                                     | Not decided yet (`frontmatter.agent.memory`): the agent file is written at install, and the variable belongs to a session (D-RG15-01). |
| Project memory needs a folder with `.pi`, `.agents` or `.git`, at or above the folder where Pi runs. The `.pi` folder of your home folder does not count. Elsewhere the agent runs with no notes and no message. | Not built yet (`frontmatter.agent.memory`): pi-subagents finds the project by these folders.                                           |
| A new note counts as an uncommitted change. Native pi-subagents worktree setup then fails until you commit the note or git ignores it.                                                                           | Not built yet (`agent.behavior.call-sets-isolation`): the check of pi-subagents leaves out only its own folder.                        |
| `memory: [project]` works. Claude Code ignores a list.                                                                                                                                                           | Project decision: the reader of an agent file joins a list to one text (D-PG7-05).                                                     |

A step of a plugin workflow gets no notes either, because the workflow engine does not read `memory` from an agent file. No run showed what Claude Code does for a step. The tools of the step [can differ](workflows-compatibility.md#script-semantics) too.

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

`mcp__*` works with and without a `tools` list, and under pi-mcp-adapter it also takes away the `mcp` tool, which can call any tool of any server. One kind of tool stays. pi-mcp-adapter can offer the tools of an MCP server that you configured yourself directly, and their names then have no `mcp__` by default, such as `srv_echo`. An agent with no `tools` list keeps such a tool. Not built yet (`agent.behavior.deny-every-mcp-tool`). A skill's `disallowed-tools` does not have this exception: there, `mcp__*` [refuses such a tool too](skills-commands-compatibility.md#disallowed-tools). Pi's built-in MCP has three tools for the resources of a server, such as `read_mcp_resource`. Their names do not match `mcp__*` either, and no run tried them in an agent.

A deny for a whole server applies even if the agent has no `tools` list. With a whole server denied, a call through the adapter's `mcp` tool must name an allowed server. An agent with no list still keeps a single tool that it denies too, such as `mcp__srv__echo`, when the server is your own and not one of the plugin's. The generated file then holds a warning that the entry is ignored.

A deny of a single tool leaves the `mcp` tool of pi-mcp-adapter. An agent with no `tools` list can call every tool of every server through it, also the denied one. Only `mcp__*` takes the `mcp` tool away.

Under pi-mcp-adapter, a plugin server can lose its entry in `mcp-adapter.json` when you save a [secret](mcp-compatibility.md#servers-that-use-a-secret). Its tools then have other names. So when an agent denies a single tool of a server that names an option, the generated file excludes the tool under each name that pi-mcp-adapter can give it, together with the server's own proxy tool (D-PO5-04, `features/mcp-server/agent-grants.feature`). These limits remain:

- For a tool with a long name, `excludeTools` holds a pattern on the first 55 characters of the name. The pattern can take away a second tool of the same server that starts in the same way.
- When a server has two tools such as `get.it` and `get-it`, deny each one with the name that the server gives it. A deny of `get_it` misses both.
- An agent that grants a whole server and denies one of its tools loses the grant while the server has no entry. The command or the load that takes the grant away says so in the notice `MCP tools of an agent left out.`

See [Customizing generated agents](mcp-compatibility.md#customizing-generated-agents) for the rules of the grants.

An empty `tools` list gives the agent no tools. The same applies when the deny list removes every grant. If the agent names only unknown tools, the plugin still installs. The launch fails and names the tools. `PowerShell` maps to Pi's `powershell` tool.

The [evidence page](research/claude-agent-tool-lists.md) has the runs. The scenarios are in [`features/agent/invocation.feature`](../features/agent/invocation.feature), [`features/mcp-server/agent-grants.feature`](../features/mcp-server/agent-grants.feature) and [`features/plugin/subagent-child.feature`](../features/plugin/subagent-child.feature).

## Context and turn limits

An ordinary plugin agent or fork receives Pi's global and project instructions and a Git snapshot with the current and default branches, changed files and five recent commits. `omitClaudeMd: true` skips both instruction files and keeps the snapshot. Explore and Plan skip all three. A fork to a plugin agent also reads its user or project notes.

`maxTurns` counts model turns. Several tool calls in one reply count as one turn. A waiting fork that still calls tools on its last turn reports a partial result. pi-subagents reports an aborted run when the extension stops a direct child.

`autoCompactWindow` can lower the child's context window to 100,000 tokens or more. Pi reserves space for the next reply and can compact before the window fills. On Anthropic Messages requests, `experimental.cacheTtl` sets existing cache entries to five minutes (`5m`) or one hour (`1h`). An integer `effort` leaves the choice to the provider.

The agent file and the agent details that pi-subagents shows can include an HTML comment with the scope and generated file name. It identifies the settings of the selected agent when two scopes share a name. The extension strips the comment from the child prompt.

Only the first 32 entries in `skills` count, including missing and repeated names. Use `<plugin>:<skill>` to refer to a skill of another installed plugin. The agent reads that skill at launch and preserves the order of local and external skills. A skill without a description or `when_to_use` is skipped.

## Worktree isolation

With `isolation: worktree`, a direct local `subagent` call requests a worktree by default. For an older installation, update the plugin to a new version or run `/claude:plugin reinstall <plugin>@<marketplace> --keep-data`, then `/reload`. Both replace local edits to the generated agent file. An explicit `worktree: false` opts out. You can request a worktree for one call with `worktree: true`.

The extension verifies the same installed plugin agent in the original and requested folders. A synchronous `WorktreeCreate` hook can supply the folder. The first successful folder in registration order wins if all synchronous hooks succeed and the same agent is available there. A failed synchronous hook stops the launch.

When no hook selects a folder, pi-subagents requires a clean checkout. It starts at the checked-out commit and returns edits as a patch before removing the worktree and branch.

The default does not cover workflows, batch or chain calls, remote machines, explicit base revisions, restricted agent scopes or calls whose local agent identity cannot be verified. Those calls can still run in the original checkout.

## Fields that have no effect

| Field           | Claude Code                                                                         | Pi                                                       | Reason                                                                                                                                                     |
| --------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `memory: local` | `✓` The agent keeps private notes for this project, outside version control.        | `✗` The agent runs with no notes and gets no added tool. | Deferred until pi-subagents supports a local scope (D-CPL14-01). The project's folder is meant to be shared, so private notes do not go there (D-RG15-02). |
| `color`         | `✓` The agent has this color in the list of running agents and in the conversation. | `✗` The color is not used.                               | Not decided yet (`frontmatter.agent.color`): the field changes only how the agent looks.                                                                   |

A value of `memory` other than `user` or `project` counts as `local` here, so another letter case such as `Project` has no effect either.

A drafted request to pi-subagents covers a [local memory scope](../.planning/upstream/pi-subagents-local-agent-memory.md). It is not sent. A second one covers a [worktree default for one agent](../.planning/upstream/pi-subagents-agent-worktree-default.md). It is not sent. A third one covers the [turn limit](../.planning/upstream/pi-subagents-delegation-limits.md). It is not sent.

`/claude:plugin apply`, `reset` and `import` name these fields in a note after the result, and so does `/claude:plugin marketplace update` when it updates a plugin with autoupdate on. A direct `install`, `update` or `reinstall` of the plugin prints no such note for an agent (D-PL1-02, D-PL1-25). The agent file that the extension writes always lists the fields under `droppedFields:`. For the agent `keeper` with `memory: local` and `color`, the note has this line:

```text
[keeper] dropped fields: memory, color
```

## Further reading

- [Claude Code plugin options](research/claude-plugin-options.md) -- the evidence for the part on option values: the runs and what was not verified.
- [Claude Code agent memory, turns, and worktrees](research/claude-agent-memory.md) -- the evidence for this page: the runs, the tables of tools, names and values, the decisions, and what was not verified.
- [Claude Code agent deny lists](research/claude-agent-tool-lists.md) -- the evidence for `*` and `mcp__*` in `disallowedTools`: the runs, how Pi and pi-subagents read an exclude list, and what was not verified.
- [Claude Code subagents reference](https://code.claude.com/docs/en/sub-agents) -- the upstream reference for agent files.
- [`features/agent/invocation.feature`](../features/agent/invocation.feature) -- the scenarios that run an agent with memory in pi-subagents.
- [Skill and command compatibility](skills-commands-compatibility.md#the-agent) -- how a skill or command with `context: fork` uses an agent.
- [Hook compatibility](hooks-compatibility.md#which-children-run-your-hooks) -- the hooks that run in an agent's session. The hooks of the installed plugins run there whether Pi waits for the agent or not, and the agent file does not have to list this extension for it (D-FCH-01).
