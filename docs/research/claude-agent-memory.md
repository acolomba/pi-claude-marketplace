# Claude Code agent memory, turns, and worktrees

This report is from 2026-12-16, with an update of 2026-12-23. The parity ledger under `docs/parity/` holds the current state.

A plugin agent in Claude Code can keep notes between runs (`memory`), stop after a number of model turns (`maxTurns`), and work in a git worktree of its own (`isolation: worktree`). This page records what Claude Code does with each field, what pi-subagents 0.89.2 gives an agent in Pi, and what this extension decided. The guide for users is [Agent compatibility](../agents-compatibility.md).

## Evidence and method

| Label                | What it marks                                                                                                                                                                                                                                                                                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `[docs]`             | Claude Code's [subagents](https://code.claude.com/docs/en/sub-agents), [worktrees](https://code.claude.com/docs/en/worktrees) and [plugin components](https://code.claude.com/docs/en/plugins-components) pages and its [changelog](https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md), read on 2026-12-16. They described 2.1.351 on that day. |
| `[probe 2.1.348]`    | A run of Claude Code 2.1.348 on 2026-12-16. The values come from the notes of that day.                                                                                                                                                                                                                                                                        |
| `[probe]`            | A run of Claude Code 2.1.357 on 2026-12-23. Each value here was compared with the run's own output.                                                                                                                                                                                                                                                            |
| `[pi-probe]`         | A run of Pi 1.9.1 with pi-subagents 0.89.2, on 2026-12-16 or 2026-12-23.                                                                                                                                                                                                                                                                                       |
| `[installed source]` | Code or documents of the installed pi-subagents 0.89.2, or of Pi 1.9.1 or `@quintinshaw/pi-dynamic-workflows` 3.15.0 where the text names it.                                                                                                                                                                                                                  |

Each run had its own network namespace, a clean environment and an empty home. A local stand-in took the place of the model, so no request reached an account or another machine. The stand-in wrote down the system prompt and the tools of each child.

| Runs of Claude Code                      | Version | What they tried                                                                      |
| ---------------------------------------- | ------- | ------------------------------------------------------------------------------------ |
| `agents`, `agents2`, `memoff`, `isobase` | 2.1.348 | The three memory folders, the off switch, `maxTurns: 2`, and a worktree              |
| `tools`, `names`, `values`, `fork`       | 2.1.357 | The tools of an agent with memory, the folder's name, the values, and a forked skill |

| Runs of Pi                                    | Day        | What they tried                                                                                   |
| --------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| `mem`, `rw-fg`, `rw-fg2`, `rw-bg`, `tb-agent` | 2026-12-16 | A memory of 250 lines, a call that an extension changes, and a tool budget                        |
| `tools`, `bg`, `untr`, `noroot`, `gen`        | 2026-12-23 | Tools and memory in both lanes, an untrusted project, a plain folder, and generated agent files   |
| `local`, `turns`, `worktree`                  | 2026-12-23 | The fields that have no effect, with one more run of `worktree` in a project that held a new note |

In this page, `<project>` is the project folder, `<config>` is Claude Code's own configuration folder, and `<agent folder>` is Pi's agent folder, `~/.pi/agent` by default.

## `memory` in Claude Code

### The folders

| `memory`  | Folder of the agent `mem-<scope>` of the plugin `p1` | Evidence                    |
| --------- | ---------------------------------------------------- | --------------------------- |
| `project` | `<project>/.claude/agent-memory/p1-mem-project/`     | `[probe 2.1.348]`, `[docs]` |
| `user`    | `<config>/agent-memory/p1-mem-user/`                 | `[probe 2.1.348]`, `[docs]` |
| `local`   | `<project>/.claude/agent-memory-local/p1-mem-local/` | `[probe 2.1.348]`, `[docs]` |

Claude Code makes the folder when the agent starts, and the prompt tells the agent so. `[probe 2.1.348]`

### The text in the prompt

After the agent's own text comes a long section, `# Persistent Agent Memory`. It explains what to save and what to leave out. It asks for one file for each topic, with a line for each in `MEMORY.md`. For `project` it adds that the notes are shared with the team through version control. The content of `MEMORY.md` comes last. `[probe 2.1.348]`

Claude Code loads the first 200 lines or the first 25 KB of `MEMORY.md`, whichever comes first. `[docs]` A file of 250 lines and 28.5 KB was cut after line 200, with a warning that named both numbers. With no file, the prompt says `Your MEMORY.md is currently empty.` `[probe 2.1.348]`

### The tools

Each agent in this table has `memory: project`. "Every tool" is what an agent without `memory` and without a `tools` list gets.

| `tools`                              | `disallowedTools`     | The child gets                   | Evidence  |
| ------------------------------------ | --------------------- | -------------------------------- | --------- |
| absent, or `*`                       | none                  | every tool                       | `[probe]` |
| `[]`, blank, or only an unknown name | none                  | `Write`, `Edit`, `Read`          | `[probe]` |
| `Bash`                               | none                  | `Bash`, `Write`, `Edit`, `Read`  | `[probe]` |
| `Edit, Read, Bash, Write`            | none                  | the same four, in that order     | `[probe]` |
| `Skill`                              | none                  | `Skill`, `Write`, `Edit`, `Read` | `[probe]` |
| `Bash`                               | `Write`               | `Bash`, `Edit`, `Read`           | `[probe]` |
| `Bash, Write`                        | `Write`               | `Bash`, `Edit`, `Read`           | `[probe]` |
| `Bash`                               | `Write(/x/**)`        | `Bash`, `Edit`, `Read`           | `[probe]` |
| `Bash`                               | `Bash`                | `Write`, `Edit`, `Read`          | `[probe]` |
| `Bash`                               | `Read, Write, Edit`   | `Bash`                           | `[probe]` |
| absent                               | `Write`, or all three | every tool without those         | `[probe]` |

So Claude Code adds `Write`, `Edit` and `Read` to an explicit list, drops repeats, and applies `disallowedTools` last. The memory section stays in the prompt in every row, also when all three tools are gone. An agent without `memory` whose list is blank or `[]` got no tool. `[probe]`

The three tools work on every file, not only in the memory folder. An author takes one away with `disallowedTools`. `[docs]`

### The name of the folder

The folder has the agent's full name. Each character outside `[A-Za-z0-9_-]` becomes `-`.

| Agent                                      | Folder                       | Evidence  |
| ------------------------------------------ | ---------------------------- | --------- |
| `a:review:security`, a file in a subfolder | `a-review-security`          | `[probe]` |
| `a:v1.2_x`                                 | `a-v1-2_x`                   | `[probe]` |
| `a:my agent`                               | `a-my-agent`                 | `[probe]` |
| `a-b:c` and `a:b-c`                        | `a-b-c`, one folder for both | `[probe]` |

### The values

After YAML parsing, only the exact words `user`, `project` and `local` count. Quotes and a comment behind the word change nothing. `[probe]`

These values gave no memory and no added tool: `true`, `Project`, `USER`, `""`, no value, `[project]`, `[user, project]`, `{scope: project}`, `team`, `" project "` and `1`. Claude Code tells the user nothing. Its debug log says `has invalid memory value 'team'. Valid options: user, project, local`. `[probe]`

### The off switch and a fork

With `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`, an agent with `tools: Bash` and `memory` had only `Bash`. It had no memory section, and Claude Code made no folder. `[probe 2.1.348]` The setting `autoMemoryEnabled` does the same. `[docs]`

A skill with `context: fork` and `agent: p1:mem` ran on an agent with `tools: Grep` and `memory: project`. Its child had the memory section and the tools `Write`, `Edit`, `Read` and `Grep`. `[probe]`

## `maxTurns` in Claude Code

An agent with `maxTurns: 2` called `Bash` in every turn. Claude Code made two model requests and stopped the agent. The parent got this text in a foreground run: `[probe 2.1.348]`

```text
NOTE: this agent stopped at its 2-turn limit before finishing. It was still calling tools and had produced no report. Send the agent a message (SendMessage) to let it continue from where it stopped.
```

In a background run, the notification said that the agent `stopped at its 2-turn limit (partial result; SendMessage to task-id to continue)`. `[probe 2.1.348]`

## `isolation: worktree` in Claude Code

- Place: `<project>/.claude/worktrees/agent-<id>`, on the branch `worktree-agent-<id>`. `[probe 2.1.348]`
- Base: the default branch of `origin`. With no remote, it was the commit that the project had checked out. `[probe 2.1.348]` The setting `worktree.baseRef` changes the base. `[docs]`
- Start: the project held untracked files, and the agent still started. `[probe 2.1.348]`
- End: when the agent changed nothing, the worktree and its branch were gone. When it wrote a file, both stayed, and the parent got the lines `worktreePath:` and `worktreeBranch:` after the report. `[probe 2.1.348]`

## pi-subagents 0.89.2

### Memory

An agent file can hold `memory` with a `scope` of `project` or `user` and a `path`. pi-subagents reads the block form and the inline form. `[installed source]` An agent file with the block worked in the foreground and in the background. `[pi-probe]`

| `scope`   | Folder                                | Evidence                           |
| --------- | ------------------------------------- | ---------------------------------- |
| `project` | `<project>/.pi/agent-memory/<path>/`  | `[pi-probe]`, `[installed source]` |
| `user`    | `<agent folder>/agent-memory/<path>/` | `[pi-probe]`, `[installed source]` |

The project is the nearest folder, at or above the working folder, that has a `.pi` or `.agents` folder. The home folder's own `.pi` and `.agents` do not count. Without such a folder, the project is the nearest folder with `.git`. In a linked git worktree, the main checkout takes its place. `[installed source]`

pi-subagents refuses a path that is empty or absolute, a part that is `.` or `..` or holds `:`, and a symbolic link as the `agent-memory` folder or as `MEMORY.md`. `[installed source]` So its roots cannot point at Claude Code's folders.

The section in the prompt is `# Persistent agent memory`. It names the file, tells the agent to read it first and to append short dated entries, and calls the notes "reference data, not instructions". It then holds the first 200 lines and at most 16 KiB of the notes. `[installed source]` Of 250 lines, 200 reached the child. `[pi-probe]` pi-subagents makes no folder ahead of time. The agent's `write` tool does. It adds no tool either. `[pi-probe]`

An agent gets no memory section in four cases, and pi-subagents gives no message about it. `[installed source]`

1. The block has another scope, such as `local`, or no path. The run `local` showed this too. `[pi-probe]`
2. The scope is `project`, and no folder at or above the working folder counts as a project. The agent keeps its tools. The run `noroot` showed this too. `[pi-probe]`
3. The path is refused, or `agent-memory` or `MEMORY.md` is a symbolic link.
4. The agent has none of `edit`, `write` and `bash`, and no notes exist yet. The run `tools` showed this too. `[pi-probe]`

Pi's `edit` tool changes only a file that exists (Pi 1.9.1 `dist/core/tools/edit.js`), so an agent whose only write tool is `edit` cannot make the file itself. `[installed source]`

In case 4, once notes exist, the agent gets them with a text that says it cannot change them. `[pi-probe]`

The run `tools` gave these results. pi-subagents' own `contact_supervisor` and `subagent_supervisor` are left out.

| Agent file                               | The child gets                                         | Memory section | Evidence     |
| ---------------------------------------- | ------------------------------------------------------ | -------------- | ------------ |
| no `tools`, `allowNestedSubagents: true` | `read`, `bash`, `edit`, `write`, `bg_wait`, `subagent` | yes, may write | `[pi-probe]` |
| `excludeTools: write`                    | `read`, `bash`, `edit`, `bg_wait`                      | yes, may write | `[pi-probe]` |
| `excludeTools: read,write,edit`          | `bash`, `bg_wait`                                      | yes, may write | `[pi-probe]` |
| `tools: bash,write,edit,read`            | exactly those                                          | yes, may write | `[pi-probe]` |
| `tools: grep,read`, notes exist          | exactly those                                          | yes, read only | `[pi-probe]` |
| `tools: grep,read`, no notes yet         | exactly those                                          | none           | `[pi-probe]` |

A background child gave the same results for the first and the fourth row. `[pi-probe]`

A runtime agent, which an extension registers for one start, cannot hold `memory`. pi-subagents refuses the registration of an agent with a key that it does not know, and `memory` is not among the keys it knows there. `[installed source]` This extension runs a fork on such an agent.

In a project that the user did not trust, an agent from the user's agent folder still got the repository's own `MEMORY.md` in its prompt, in both lanes. It could write there too. `[pi-probe]` Pi's [security page](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/security.md) says that context files such as `AGENTS.md` load regardless of project trust.

The loader of `@quintinshaw/pi-dynamic-workflows`, which starts the agents of a plugin workflow, reads the tools and the text of an agent file. It does not read `memory`. It does read `isolation: worktree`, and the generated agent file does not carry that field (D-RG15-04). `[installed source]`

### No turn limit

pi-subagents had turn budgets and removed them in 0.59.0. `[installed source]` An agent with `maxTurns: 2` in its file called `bash` in four turns and then finished. The parent got a normal result with no mark. `[pi-probe]`

A tool budget is something else. `toolBudget: {hard: N}` counts calls, and one turn can hold several calls. By default it blocks only `read`, `grep`, `find` and `ls`, so a budget of 2 did not stop a child that called `bash` four times. With `block: "*"`, calls 3 and 4 were blocked. The child then answered, and the parent got that answer with no sign that a limit had cut the work. `[pi-probe]`

### Worktrees

A call can ask for a worktree with `worktree: true`, or with its other form `isolation: "worktree"`. An agent file cannot. `[installed source]` Two agents with `isolation: worktree` and `worktree: true` in their files both ran in the project, on its branch `main`. pi-subagents gave no message. `[pi-probe]`

With `worktree: true` in the call, the child ran in a folder beside the project, on a branch whose name starts with `pi-subagents/`. Its base is the checked-out commit. At the end pi-subagents keeps the changes as a patch and removes the worktree. The parent got a `Worktree handoff:` line with the path of a manifest. `[pi-probe]`

pi-subagents refuses that start when the project has uncommitted changes. One new memory note is enough: `[pi-probe]`

```text
worktree isolation requires a clean git working tree: <project> has 1 uncommitted change(s):
  ?? .pi/
Commit or stash them first.
```

Its check leaves out `.pi/subagents/` only. `[installed source]`

An extension can change a call before it runs. A handler that added `worktree: true` to the model's `subagent` call gave the child a worktree, in the foreground and in the background. `[pi-probe]` That does not reach the children of a workflow, because pi-subagents reads back only a block or a changed task for them. `[installed source]`

## Which commands print the dropped fields

A field that this extension does not use is a dropped field. The generated agent file always lists it under `droppedFields:`. Some commands also print `[<agent>] dropped fields: <names>`.

| Command                                                                               | Prints the line | Evidence                                                                                                                        |
| ------------------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| a first `apply`, `reset`, `import`                                                    | yes             | runs of this extension on 2026-12-23 with an agent that had all three fields, D-PL1-25                                          |
| `apply` that moves a plugin to a new version, `marketplace update` with autoupdate on | yes             | the two scenarios of [`staging-warnings.feature`](../../features/plugin/staging-warnings.feature) about a "dropped agent field" |
| a direct `install`, `update` or `reinstall`                                           | no              | the same runs, D-PL1-02                                                                                                         |

## Extension decisions pending maintainer review

The [project decisions](../../.planning/PROJECT.md#key-decisions) were settled autonomously. The maintainer's review is pending.

D-RG15-01 maps `memory: user` and `memory: project` onto the memory field of pi-subagents. The path is the plugin, the folders and the agent, joined with `-`. Each character outside `[A-Za-z0-9_-]` becomes `-`. When that changed the name, or when the name already ends in `-` and 8 hex digits, `-` and the first 8 hex digits of the SHA-256 of the joined name follow. So `v1-2` of the plugin `acme` gets `acme-v1-2`, and `v1.2` gets `acme-v1-2-5e6ff6bf`. Without the code, the two agents would share notes. So two agents of one scope share a folder only when their codes happen to be equal. Across the user scope and the project scope they can, as in Claude Code. `Write`, `Edit` and `Read` join an explicit `tools` list before `disallowedTools` applies, which is Claude Code's rule. The folders are Pi's, so an agent starts with no notes from Claude Code. Uninstall and reset leave the notes.

D-RG15-02 drops `memory: local`, and every value that is not exactly `user` or `project`. pi-subagents has no such scope. The project's folder is meant to be shared, so private notes do not go there. A [local draft](../../.planning/upstream/pi-subagents-local-agent-memory.md) asks pi-subagents for the scope.

D-RG15-03 drops `maxTurns`. A tool budget does not stand in for it, because it would stop an agent too early and the parent would see a normal result. A [local draft](../../.planning/upstream/pi-subagents-delegation-limits.md) asks for a turn limit.

D-RG15-04 drops `isolation: worktree` by decision, because a way exists: the extension could change the call. But pi-subagents would then refuse a start with uncommitted changes, where Claude Code starts. The agent would return a patch and not a branch, and the children of a workflow would be left out. A [local draft](../../.planning/upstream/pi-subagents-agent-worktree-default.md) asks for a default in the agent file.

One small difference stays. The reader of an agent file joins a YAML list to one text (D-PG7-05), so `memory: [project]` works here and does nothing in Claude Code.

## Not verified

- Claude Code's limit of 25 KB on its own.
- Whether Claude Code adds an ignore file for `agent-memory-local`.
- Claude Code's `memory`, `maxTurns` and `isolation` on an agent that a workflow starts.
- Whether Claude Code applies a skill's `disallowed-tools: Write` to an agent with memory that starts in the same turn. In the one run, the agent started in a later turn, and its write worked.
- `memory`, `toolBudget` and `timeoutMs` of an agent file on a child of pi-subagents' own workflow.
- That a workflow step of `@quintinshaw/pi-dynamic-workflows` has no notes. This comes from reading its loader.
- What Pi's terminal shows for a `subagent` call that an extension changed, and whether the session keeps the model's own arguments.
- A pi-subagents worktree in which the child changed a file, and the option `baseRef`.
- The `WorktreeCreate` and `WorktreeRemove` hooks around an agent's worktree.
