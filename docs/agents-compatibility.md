# Agent compatibility

This page compares how Claude Code and this extension run an agent of a plugin. It covers `model`, which says [on which model an agent runs](#model), `memory`, which lets an agent keep notes from one run to the next, two entries of `disallowedTools` that work on more than one tool, and seven settings that have no effect in Pi: `memory: local`, `maxTurns`, `isolation: worktree`, `omitClaudeMd`, `autoCompactWindow`, `experimental.cacheTtl` and `color`. The requirements document lists every other field of an agent file, under [AG-7 detail](prd/pi-claude-marketplace-prd.md#ag-7-detail----frontmatter-field-mappings).

Legend: `✓` supported, `✗` not supported, `⚠` partial (see notes).

The Claude Code column reflects its published [subagents](https://code.claude.com/docs/en/sub-agents) reference and runs of Claude Code 2.1.348 and 2.1.357. The Pi column reflects runs with pi-subagents 0.89.2 and the behavior that the scenarios in [`features/agent/`](../features/agent/invocation.feature) prove. Plugin agents need pi-subagents 0.91.0 or later. A note names its decision ID, such as `D-RG15-01`. A note that describes a difference from Claude Code also names its reason: a project decision, or a row of the [parity ledger](parity/README.md) that is not built or not decided yet. The ledger holds each capability of Claude Code under an id, such as `frontmatter.agent.memory`.

## Model

An agent runs on the `model` of its file, as in Claude Code, and no flag is needed (D-CPL4-01). A larger model than that of the conversation costs more, and a smaller one costs less. The ledger rows are `frontmatter.agent.model` and `agent.behavior.model-by-family`.

| `model` in the agent file                              | Claude Code | Pi  | The model that runs                                                                                                                                                                                                                                        |
| ------------------------------------------------------ | ----------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sonnet`, `opus`, `haiku`, `fable`, `best`, `opusplan` | `✓`         | `✓` | The newest model of the family that the provider of the conversation offers, chosen when the agent starts (D-CPL4-02, D-CPL4-03). If it offers none, [another provider](#which-provider-gets-the-prompt) runs the agent. One `[1m]` at the end is ignored. |
| A full id, such as `claude-opus-4-8`                   | `✓`         | `✓` | That version, or [another one](#which-provider-gets-the-prompt) of its family that the provider of the conversation offers. If it offers none, another provider runs the agent on that version or an older one.                                            |
| `provider/id`, such as `openai/gpt-5`                  | `✗`         | `✓` | Exactly that model of Pi. The id can hold a colon.                                                                                                                                                                                                         |
| `inherit`, or no `model`                               | `✓`         | `✓` | The model of the conversation. For an agent with no `model`, steps 4 and 5 of [the order](#which-setting-wins) come first.                                                                                                                                 |
| A model that you cannot run                            | `✗`         | `⚠` | The model of the conversation, with a warning. Claude Code ends the agent. Not decided yet (`frontmatter.agent.model`).                                                                                                                                    |

The page about skills lists [which model each name selects](skills-commands-compatibility.md#the-names). An agent has one more rule: when its file or its call names the family of the conversation's model, the agent runs on that same model. For example, an agent on `opus` runs on Opus 5.5 while the conversation runs on Opus 5.5. A conversation on a model of another vendor belongs to no Claude family, so there the first row of the table holds. The rule holds for the plain words `opus`, `sonnet`, `haiku`, and `fable`. `best`, `opusplan`, and a word with `[1m]` always select the model that the page about skills lists.

### Which provider gets the prompt

A subagent stays on the provider of the conversation while that provider has a key and any model of the family that the agent may run. So an older version there wins over a newer one of another provider (D-CPL4-02). For a full id, a newer version there also wins over the named one of another provider. Pi tries the named version first, then the older ones from the newest down, and then the newer ones from the nearest up. For Opus 4.0 and 4.1, which are retired, the newest Opus comes right after the named version. Claude Code steps to a newer version only for these two. A newer model can cost more. To keep one exact model, write `provider/id`.

If the provider of the conversation has no such model, the agent runs on another provider for which Pi has a key. The prompt of the agent and the files that it reads then go to that provider, and Pi shows no notice. One more case sends them to another provider:

- The agent file names a `provider/id`. Read the agent files of a plugin before you install it.

Pi also counts keys that you did not give to Pi itself. A variable of your shell, such as `OPENROUTER_API_KEY`, `HF_TOKEN`, or `AWS_PROFILE`, and the login file of the Google Cloud program each count as a key.

To choose the providers yourself, list their models in `subagents.modelScope` in Pi's `settings.json`. This example keeps each agent with a `model` on Anthropic or on the model of the conversation:

```json
{
  "subagents": {
    "modelScope": { "enforce": true, "allow": ["anthropic/*", "claude-plugins/*"] }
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

A skill or command with `context: fork` puts its own `model` before that of its agent. The settings of step 2 cannot name the agent of a fork. The variable of step 4 does not reach every start and never your own agents: see [Variable that sets the model of subagents](env-vars.md#variable-that-sets-the-model-of-subagents).

### When the model cannot run

If no provider with a key offers the model, or if Pi does not know its name, the agent runs on the model of the conversation. Pi shows one warning for each agent and value in a session (D-CPL4-05):

```text
The agent demo:reviewer runs on this session's model.
No provider with a key offers the model "sonnet".
```

The second line can also be `pi has no model named "gpt-5".` or `The setting subagents.modelScope allows no model for "sonnet".` An agent that starts without a tool call shows no warning, for example with `/run` of pi-subagents (`frontmatter.agent.model`). A step to an older version of the family shows none either.

### What Pi shows

An agent file names a model of this extension, such as `claude-plugins/opus`, which stands for the real model (D-CPL4-09). While pi-subagents or the workflow engine is loaded, and you have a key for another model, these names stand in `/model`, in the model cycle, in the list of agents, and in the usage that pi-subagents shows. If you list your models in Pi's setting `enabledModels`, the cycle uses only that list.

Do not choose a `claude-plugins` model for a conversation. When you resume such a session, it goes on with the real model that answered last. If you save one as your default model, Pi starts on another model, because these models do not exist yet at that moment.

The option `fast: true` of pi-subagents does not work with these models, and the start fails. Name a real OpenAI model in the same call.

Right after an install, `/run` knows an agent whose file has a full id or a `provider/id` only after `/reload`. The six words work at once.

### Limits that you set in pi-subagents

pi-subagents can limit the models of subagents with `subagents.modelScope`. While that setting is enforced, a call of the tool `subagent` gets the real model, chosen from the models that your list allows. If the list allows none that fits, the agent runs on the model of the conversation when the list allows that one. A change of the setting counts from the next start. If a settings file cannot be read any more while an agent runs, its last content still counts.

If Pi trusts the project, the `modelScope` in its `.pi/settings.json` replaces your whole list, as in pi-subagents. So a project with `enforce: false` switches off a strict list of yours. Look at that file before you trust a project.

Some starts still show the name of ours, because the model does not start them with that tool: `/run`, the agents of a pi-subagents workflow, and a request of another extension. So these three points hold (`frontmatter.agent.model`):

- If the setting is strict, add `claude-plugins/*` to its `allow` list. The agent still gets only a real model that the rest of the list allows.
- The list for all agents counts for these starts.
- An agent's own list, `subagents.modelScope.agents.<name>`, does not count for them. It counts for a call only.

A capability ceiling of pi-subagents can deny extensions to subagents. The children then do not know our models, so a call names the real model and the agent starts. `/run`, a workflow of pi-subagents, and another agent cannot start an agent with a model there. The same holds when you have two sessions open in one Pi: in the second one, a workflow with `async: false` cannot start an agent with a model.

Two sessions are also open while a subagent runs whose agent file lists this extension under `extensions`. A background agent that you start with `/run` during that time can follow the model of the other session. After one of the two sessions ends, such an agent follows the session that is left.

### An agent that starts another agent

An agent that runs on its own model counts for pi-subagents as a session of the provider `claude-plugins` (`agent.behavior.agents-start-agents`). So it cannot start an agent of your own whose file names a model id that two providers offer, and `subagents.agentOverridesByProvider` does not count there. Write `provider/id` into that agent file, or set its model in `subagents.agentOverrides`.

### Before you remove this extension

An agent file with a model works only where this extension is loaded. If you remove it, switch it off, or go back to an earlier release, the files stay, and such an agent ends with `Unknown subagent model …` (D-CPL4-07). You have these ways out:

- Before you remove the extension, uninstall or disable your plugins. That takes their agent files away.
- After you go back to an earlier release, run `/claude:plugin reinstall --keep-data`, then `/reload`. That release writes its own files.
- To keep one agent, give it a real model in `subagents.agentOverrides`.
- If the extension is already gone, delete the files `pi-claude-marketplace-*.md` in `~/.pi/agent/agents/` and in the `.pi/agents/` folder of your project.

### Agents of an earlier release

An agent that you installed with an earlier release keeps its file until you run `/claude:plugin reinstall --keep-data`, or until its plugin is updated, also by autoupdate. After that, the agent runs on the model that its author chose, which can cost more. A `/reload` alone changes no agent file (D-CPL4-07).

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

So the agent `keeper` of the plugin `demo` keeps its project notes in `.pi/agent-memory/demo-keeper/MEMORY.md`. The project's notes are in the repository, so your team gets them when you commit them. The folder appears with the agent's first note, because the agent's `write` tool makes it. Claude Code makes the folder when the agent starts. In a linked git worktree, the agent uses the notes of the main checkout, so all worktrees of a repository share them.

An agent in a subfolder of `agents/` gets the folder names between the two: `agents/review/security.md` of `demo` uses `demo-review-security`. In an unusual name, each character other than an ASCII letter, a digit, `_` or `-` becomes `-`, and a short code follows. A name that already ends like such a code gets one too. For example, the agent `v1.2` of the plugin `acme` uses `acme-v1-2-5e6ff6bf`. The code keeps its notes apart from those of an agent named `v1-2`.

To remove an agent's notes, delete its folder. `/claude:plugin uninstall` and `/claude:plugin reset` leave the notes in place, so an agent that you install again still has them. The folder belongs to the name, so a plugin with the same name from another marketplace gets them too.

If `agent-memory` or `MEMORY.md` is a symbolic link, pi-subagents gives the agent no notes and prints no message. It does follow a `.pi` folder that is a link.

### The tools that memory adds

An agent needs tools to keep notes. When an agent with memory has its own `tools` list, it also gets `write`, `edit` and `read`, as in Claude Code (D-RG15-01). These tools work on every file that the agent can reach, not only on its notes. An agent with no `tools` list has them already.

If you write the agent, you can take one away with `disallowedTools`. For example, `disallowedTools: Write` leaves `edit` and `read`. Pi's `edit` changes only a file that exists, so such an agent needs `bash` or a file from you to start its notes.

An agent whose own tools have no Pi form, such as `tools: WebFetch`, installs with these three tools. Without memory, the install refuses such an agent.

### What differs from Claude Code

| Difference                                                                                                                                                                                                       | Reason                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The notes are in Pi's folders. An agent starts with no notes from Claude Code.                                                                                                                                   | Not built yet (`frontmatter.agent.memory`): pi-subagents keeps notes only in these two places (D-RG15-01).                                                                                      |
| The agent writes one file with dated entries. Claude Code asks for a file for each topic and an index.                                                                                                           | Not built yet (`frontmatter.agent.memory`): the text in the prompt is that of pi-subagents.                                                                                                     |
| The prompt gets the first 200 lines of the notes, and at most 16 KiB. Claude Code's second limit is 25 KB.                                                                                                       | Not built yet (`frontmatter.agent.memory`): the limits are those of pi-subagents.                                                                                                               |
| Nothing turns memory off. The setting `autoMemoryEnabled` and the variable `CLAUDE_CODE_DISABLE_AUTO_MEMORY` have no effect.                                                                                     | Not decided yet (`frontmatter.agent.memory`): the agent file is written at install, and the variable belongs to a session (D-RG15-01).                                                          |
| Project memory needs a folder with `.pi`, `.agents` or `.git`, at or above the folder where Pi runs. The `.pi` folder of your home folder does not count. Elsewhere the agent runs with no notes and no message. | Not built yet (`frontmatter.agent.memory`): pi-subagents finds the project by these folders.                                                                                                    |
| A new note counts as an uncommitted change. pi-subagents then refuses to start any agent with `worktree: true` until you commit the note or git ignores it.                                                      | Not built yet (`agent.behavior.call-sets-isolation`): the check of pi-subagents leaves out only its own folder.                                                                                 |
| A skill or command with `context: fork` that names the agent gets the agent's tools and not its notes.                                                                                                           | Not built yet (`skill.behavior.fork-gives-the-agent-its-memory`): a fork runs as an agent that the extension registers with pi-subagents for this one start, and such an agent takes no memory. |
| `memory: [project]` works. Claude Code ignores a list.                                                                                                                                                           | Project decision: the reader of an agent file joins a list to one text (D-PG7-05).                                                                                                              |

A step of a plugin workflow gets no notes either, because the workflow engine does not read `memory` from an agent file. No run showed what Claude Code does for a step. The tools of the step [can differ](workflows-compatibility.md#script-semantics) too.

### Notes in a project that you do not trust

pi-subagents puts the project's notes into the prompt also when you do not trust the project. So a repository can bring notes for an agent that you installed in the user scope. pi-subagents tells the agent to read them as data and not as instructions. Pi loads a project's `AGENTS.md` in the same way. Before you run an agent with `memory: project` in a repository that you do not know, look into its `.pi/agent-memory/` folder.

An agent with `memory: user` takes its notes from one project into all the others. If such an agent worked in a repository that you do not trust, look into its folder under `agent-memory/` in Pi's agent folder afterwards.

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

An agent with no `tools` list also keeps an MCP server that it denies by name, such as `mcp__srv` (AGTSERVERDENY-01). Not built yet (`agent.behavior.deny-one-mcp-server`). It keeps a single tool that it denies too, such as `mcp__srv__echo`, when the server is your own and not one of the plugin's. The generated file then holds a warning that the entry is ignored.

If a deny list takes away every tool of the agent's `tools` list, the install refuses the agent (AG-11). Claude Code runs such an agent with no tools. Not built yet (`agent.behavior.empty-tool-list`).

The [evidence page](research/claude-agent-tool-lists.md) has the runs. The scenarios are in [`features/agent/invocation.feature`](../features/agent/invocation.feature), [`features/mcp-server/agent-grants.feature`](../features/mcp-server/agent-grants.feature) and [`features/plugin/subagent-child.feature`](../features/plugin/subagent-child.feature).

## Fields that have no effect

| Field                   | Claude Code                                                                         | Pi                                                              | Reason                                                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `memory: local`         | `✓` The agent keeps private notes for this project, outside version control.        | `✗` The agent runs with no notes and gets no added tool.        | Not built yet (`frontmatter.agent.memory.local`): pi-subagents has no such scope. The project's folder is meant to be shared, so private notes do not go there (D-RG15-02).             |
| `maxTurns`              | `✓` The agent stops after that many turns, and the parent's result names the limit. | `✗` The agent runs until it finishes or its time limit ends it. | Not built yet (`frontmatter.agent.maxTurns`): pi-subagents has no turn limit. A limit on tool calls would stop the agent too early, and the parent would not see it (D-RG15-03).        |
| `isolation: worktree`   | `✓` The agent works in a git worktree of its own.                                   | `✗` The agent works in the project folder.                      | Not built yet (`frontmatter.agent.isolation`): pi-subagents starts a worktree only for a call, and it refuses a project with uncommitted changes, where Claude Code starts (D-RG15-04). |
| `omitClaudeMd: true`    | `✓` The agent starts without the context files of the user and the project.         | `✗` The agent gets the context files of the project.            | Not built yet (`frontmatter.agent.omitClaudeMd`).                                                                                                                                       |
| `autoCompactWindow`     | `✓` The agent's conversation is shortened earlier, at this number of tokens.        | `✗` The number is not used.                                     | Not built yet (`frontmatter.agent.autoCompactWindow`).                                                                                                                                  |
| `experimental.cacheTtl` | `✓` Sets how long the prompt cache of the agent lives, `5m` or `1h`.                | `✗` The value is not used.                                      | Not built yet (`frontmatter.agent.experimental.cacheTtl`).                                                                                                                              |
| `color`                 | `✓` The agent has this color in the list of running agents and in the conversation. | `✗` The color is not used.                                      | Not decided yet (`frontmatter.agent.color`): the field changes only how the agent looks.                                                                                                |

A value of `memory` other than `user` or `project` counts as `local` here, so another letter case such as `Project` has no effect either.

A drafted request to pi-subagents covers a [local memory scope](../.planning/upstream/pi-subagents-local-agent-memory.md). It is not sent. A second one covers a [worktree default for one agent](../.planning/upstream/pi-subagents-agent-worktree-default.md). It is not sent. A third one covers the [turn limit](../.planning/upstream/pi-subagents-delegation-limits.md). It is not sent.

If you want a worktree for one run, ask the model to start the agent with `worktree: true`.

`/claude:plugin apply`, `reset` and `import` name these fields in a note after the result, and so does `/claude:plugin marketplace update` when it updates a plugin with autoupdate on. A direct `install`, `update` or `reinstall` of the plugin prints no such note for an agent (D-PL1-02, D-PL1-25). The agent file that the extension writes always lists the fields under `droppedFields:`. For the agent `keeper` with `memory: local`, `maxTurns` and `isolation`, the note has this line:

```text
[keeper] dropped fields: memory, maxTurns, isolation
```

## Further reading

- [Claude Code agent memory, turns, and worktrees](research/claude-agent-memory.md) -- the evidence for this page: the runs, the tables of tools, names and values, the decisions, and what was not verified.
- [Claude Code agent deny lists](research/claude-agent-tool-lists.md) -- the evidence for `*` and `mcp__*` in `disallowedTools`: the runs, how Pi and pi-subagents read an exclude list, and what was not verified.
- [Claude Code subagents reference](https://code.claude.com/docs/en/sub-agents) -- the upstream reference for agent files.
- [`features/agent/invocation.feature`](../features/agent/invocation.feature) -- the scenarios that run an agent with memory in pi-subagents.
- [Skill and command compatibility](skills-commands-compatibility.md#the-agent) -- how a skill or command with `context: fork` uses an agent.
- [Hook compatibility](hooks-compatibility.md#which-children-run-your-hooks) -- the hooks that run in an agent's session. The hooks of the installed plugins run there whether Pi waits for the agent or not, and the agent file does not have to list this extension for it (D-FCH-01).
