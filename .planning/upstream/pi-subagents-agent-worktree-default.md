# pi-subagents worktree default for one agent

Local draft for pi-subagents 0.89.2 under [D-RG-02 and D-RG15-04](../PROJECT.md). Nothing sent.

It would unblock `isolation: worktree` of a plugin agent.

## What the user sees

In Claude Code, the author of an agent writes `isolation: worktree` into the agent file. Each run of that agent then works in a git worktree of its own, also when the project has uncommitted changes. In pi-subagents, only a call or the user's configuration can ask for a worktree. An agent file cannot. Its field is ignored without a message, so the agent changes the user's own checkout.

An extension can add `worktree: true` to a call before it runs. That does not reach the children of a workflow, because pi-subagents reads back only a block or a changed task for them. It also makes the start fail when the project has uncommitted changes. One memory note of an agent is enough for that failure, because `.pi/agent-memory/` is an untracked folder after the first note. This extension therefore drops `isolation: worktree` and lists it as a dropped field. The [measured behavior of both programs](../../docs/research/claude-agent-memory.md) is recorded in this repository.

## Proposed companion contract

- Accept `worktree: true` in an agent file, with `isolation: worktree` as its other form. It applies to every start of the agent: a direct call, a background run, and a child of a workflow.
- A call's own `worktree` value wins, `false` included.
- Add an option, for the agent file and for a call, that lets the start go ahead with uncommitted changes. The worktree then starts from the chosen commit without those changes, and the result says so.
- Leave `.pi/agent-memory/` out of the check for uncommitted changes, as `.pi/subagents/` is left out today.

## Isolated reproduction

Use Pi 1.9.1 and the cached pi-subagents 0.89.2. The results below are from 2026-12-23.

1. Make a temporary folder with an empty home, an empty Pi agent folder and a git project with one commit on `main`. Put three files into `agents/` of the agent folder, each with `tools: bash`: `iso` with `isolation: worktree`, `wt` with `worktree: true`, and `plain` with neither.
2. Write a probe extension and name it in the `settings.json` of the agent folder. It registers a faux provider, made with `createFauxCore` of `@earendil-works/pi-ai`. For the main model, the provider plays one foreground `subagent` call for each agent, and the call for `plain` has `worktree: true`. Each child runs `pwd; git rev-parse --abbrev-ref HEAD` with `bash` and then answers `child done`. The extension writes down the output of `bash` and each result that the parent gets.
3. Run Pi once in print mode with `--offline --no-skills` and pi-subagents as the only `-e` extension. Use a network namespace of its own (`unshare -rnm`) with an empty folder mounted over each real configuration folder, a clean environment (`env -i`) with `PI_OFFLINE=1`, a closed standard input, and a limit of 120 seconds.
4. The children of `iso` and `wt` ran in `<project>` on `main`. The parent got a normal result with no message about the field.
5. The child of `plain` ran in a folder under `worktrees/` beside the project, on a branch whose name starts with `pi-subagents/`. The parent got a line that starts with `Worktree handoff:` and ends with `(1 children, 0 changed patches, cleanup complete)`.
6. Start again from step 1 and add one file, `.pi/agent-memory/demo-keeper/MEMORY.md`, to the project before the run. The call for `plain` then failed with this text:

   ```text
   worktree isolation requires a clean git working tree: <project> has 1 uncommitted change(s):
     ?? .pi/
   Commit or stash them first.
   ```

With the proposed field, steps 4 and 5 give the same kind of folder and branch. With the option, step 6 starts the child.
