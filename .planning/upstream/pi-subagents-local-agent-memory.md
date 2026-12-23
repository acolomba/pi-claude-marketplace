# pi-subagents local agent memory

Local draft for pi-subagents 0.89.2 under [D-RG-02 and D-RG15-02](../PROJECT.md). Nothing sent.

It would unblock `memory: local` of a plugin agent.

## What the user sees

In Claude Code, an agent with `memory: local` keeps notes about one project outside version control, in a folder of its own beside the shared one. pi-subagents has the scopes `project` and `user`. The `project` folder travels with the repository, and the `user` folder is shared by all projects. So there is no place for private notes about one project.

An agent file with `scope: local` gives no error. The agent runs without memory, and neither the user nor the parent model is told. This extension therefore drops `memory: local` and lists it as a dropped field. The [measured behavior of both programs](../../docs/research/claude-agent-memory.md) is recorded in this repository.

## Proposed companion contract

- Accept `scope: local` in `memory`. Resolve it to `<project>/.pi/agent-memory-local/<path>`, with the project root, the path checks, the limits and the prompt of `scope: project`. For a linked git worktree, use the main checkout.
- Keep the folder out of version control. When the folder is made, write an ignore file inside it that covers its whole content. The repository's own ignore file stays as it is.
- When a scope is unknown, a path is refused or no project root exists, give a message that names the agent and the reason. The agent can still run without memory.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2. The results below are from 2026-12-23.

1. Make a temporary folder with an empty home, an empty Pi agent folder and an empty project. Give the project an empty `.pi` folder. Put two files into `agents/` of the agent folder. Both have `tools: read,write`. The first, `loc`, has this block, and the second, `shared`, has the same block with `scope: project` and `path: demo-shared`:

   ```yaml
   memory:
     scope: local
     path: demo-loc
   ```

2. Write a probe extension and name it in the `settings.json` of the agent folder. It registers a faux provider, made with `createFauxCore` of `@earendil-works/pi-ai`. For the main model, the provider plays one foreground `subagent` call for each agent. For a child, it answers `child done`. The extension writes down each child's tools, the line `Memory file:` of its system prompt, and each result that the parent gets.
3. Run Pi once in print mode with `--offline --no-skills` and pi-subagents as the only `-e` extension. Use a network namespace of its own (`unshare -rnm`) with an empty folder mounted over each real configuration folder, a clean environment (`env -i`) with `PI_OFFLINE=1`, a closed standard input, and a limit of 120 seconds.
4. The child of `loc` had `read` and `write` and no memory section. The parent got `child done` as a normal result, with no message about the scope.
5. The child of `shared` had the line `Memory file: <project>/.pi/agent-memory/demo-shared/MEMORY.md`.

With the proposed scope, step 4 names `<project>/.pi/agent-memory-local/demo-loc/MEMORY.md`. In a git project, also save a note there and make sure that `git status` does not list it.
