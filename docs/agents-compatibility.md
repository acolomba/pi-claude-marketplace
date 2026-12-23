# Agent compatibility

This page compares how Claude Code and this extension run an agent of a plugin. It covers `memory`, which lets an agent keep notes from one run to the next. The requirements document lists every other field of an agent file, under [AG-7 detail](prd/pi-claude-marketplace-prd.md#ag-7-detail----frontmatter-field-mappings).

Legend: `✓` supported, `✗` not supported, `⚠` partial (see notes).

The Claude Code column reflects its published [subagents](https://code.claude.com/docs/en/sub-agents) reference and runs of Claude Code 2.1.348 and 2.1.357. The Pi column reflects runs of pi-subagents 0.89.2 and the behavior that the scenarios in [`features/agent/`](../features/agent/invocation.feature) prove. Plugin agents need pi-subagents. A note names its decision ID, such as `D-RG15-01`. A note that describes a difference from Claude Code also names its reason: a gap of pi-subagents or a project decision.

## Memory

| Field in the agent file | Claude Code | Pi  | Notes                                                                    |
| ----------------------- | ----------- | --- | ------------------------------------------------------------------------ |
| `memory: project`       | `✓`         | `⚠` | The agent keeps notes for this project, in Pi's folder (D-RG15-01).      |
| `memory: user`          | `✓`         | `⚠` | The agent keeps notes for all your projects, in Pi's folder (D-RG15-01). |

pi-subagents puts the notes into the agent's prompt at each start. The agent adds to them with its own tools. If you installed a plugin with an earlier release, its agents get their memory after `/claude:plugin reinstall <plugin>@<marketplace>` or an update to a new version, and then a `/reload`.

### Where the notes are

| `memory`  | File                                                                                     |
| --------- | ---------------------------------------------------------------------------------------- |
| `project` | `.pi/agent-memory/<plugin>-<agent>/MEMORY.md` in the project                             |
| `user`    | `agent-memory/<plugin>-<agent>/MEMORY.md` in Pi's agent folder, `~/.pi/agent` by default |

So the agent `keeper` of the plugin `demo` keeps its project notes in `.pi/agent-memory/demo-keeper/MEMORY.md`. The project's notes are in the repository, so your team gets them when you commit them.

An agent in a subfolder of `agents/` gets the folder names between the two: `agents/review/security.md` of `demo` uses `demo-review-security`. In an unusual name, each character other than an ASCII letter, a digit, `_` or `-` becomes `-`, and a short code follows. For example, the agent `v1.2` of the plugin `acme` uses `acme-v1-2-5e6ff6bf`. The code keeps its notes apart from those of an agent named `v1-2`.

To remove an agent's notes, delete its folder. `/claude:plugin uninstall` and `/claude:plugin reset` leave the notes in place, so an agent that you install again still has them.

If `agent-memory` or `MEMORY.md` is a symbolic link, pi-subagents gives the agent no notes and prints no message.

### The tools that memory adds

An agent needs tools to keep notes. When an agent with memory has its own `tools` list, it also gets `write`, `edit` and `read`, as in Claude Code (D-RG15-01). These tools work on every file that the agent can reach, not only on its notes. An agent with no `tools` list has them already.

If you write the agent, you can take one away with `disallowedTools`. For example, `disallowedTools: Write` leaves `edit` and `read`. Pi's `edit` changes only a file that exists, so such an agent needs `bash` or a file from you to start its notes.

An agent whose own tools have no Pi form, such as `tools: WebFetch`, installs with these three tools. Without memory, the install refuses such an agent.

### What differs from Claude Code

| Difference                                                                                                                                                  | Reason                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| The notes are in Pi's folders. An agent starts with no notes from Claude Code.                                                                              | pi-subagents gap: it can keep notes only in these two places (D-RG15-01).                                       |
| The agent writes one file with dated entries. Claude Code asks for a file for each topic and an index.                                                      | pi-subagents gap: the text in the prompt is its own.                                                            |
| The prompt gets the first 200 lines of the notes, and at most 16 KiB. Claude Code's second limit is 25 KB.                                                  | pi-subagents gap: the limits are its own.                                                                       |
| The folder appears with the first note. Claude Code makes it when the agent starts.                                                                         | pi-subagents gap: the agent's `write` tool makes the folder.                                                    |
| Nothing turns memory off. `CLAUDE_CODE_DISABLE_AUTO_MEMORY` has no effect.                                                                                  | Project decision: the agent file is written at install, and the variable belongs to a session (D-RG15-01).      |
| Project memory needs a folder with `.pi`, `.agents` or `.git`, at or above the folder where Pi runs. Elsewhere the agent runs with no notes and no message. | pi-subagents gap: it finds the project by these folders.                                                        |
| A new note counts as an uncommitted change. pi-subagents then refuses to start any agent with `worktree: true` until you commit the note or git ignores it. | pi-subagents gap: its check leaves out only its own folder.                                                     |
| A skill or command with `context: fork` that names the agent, and a step of a plugin workflow, get the agent's tools and not its notes.                     | A gap of pi-subagents for a fork, and of the workflow engine for a step. Neither takes memory for such a start. |
| `memory: [project]` works. Claude Code ignores a list.                                                                                                      | Project decision: the reader of an agent file joins a list to one text (D-PG7-05).                              |

### Notes in a project that you do not trust

pi-subagents puts the project's notes into the prompt also when you do not trust the project. So a repository can bring notes for an agent that you installed in the user scope. pi-subagents tells the agent to read them as data and not as instructions. Pi loads a project's `AGENTS.md` in the same way. Before you run an agent with `memory: project` in a repository that you do not know, look into its `.pi/agent-memory/` folder.

## Further reading

- [Claude Code agent memory, turns, and worktrees](research/claude-agent-memory.md) -- the evidence for this page: the runs, the tables of tools, names and values, the decisions, and what was not verified.
- [Claude Code subagents reference](https://code.claude.com/docs/en/sub-agents) -- the upstream reference for agent files.
- [`features/agent/invocation.feature`](../features/agent/invocation.feature) -- the scenarios that run an agent with memory in pi-subagents.
- [Skill and command compatibility](skills-commands-compatibility.md#the-agent) -- how a skill or command with `context: fork` uses an agent.
- [Hook compatibility](hooks-compatibility.md#hooks-in-pi-subagents-children) -- the hooks that run in an agent's session.
