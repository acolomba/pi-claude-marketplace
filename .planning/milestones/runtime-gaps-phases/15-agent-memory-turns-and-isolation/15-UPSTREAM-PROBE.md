# Phase 15: Agent Memory, Turns, and Isolation - Upstream Probe

**Probed:** 2026-12-16, Claude Code 2.1.348 (the installed CLI, `claude --version`), Pi `@earendil-works/pi-coding-agent` 1.9.1 (the installed package), pi-subagents 0.89.2 (the copy in `node_modules/.cache/optional-peers/node_modules/pi-subagents`, the declared floor).
**Method:** `.agents/skills/claude-code-compat-research`. Tags:

- `[docs]`: `code.claude.com/docs/en/sub-agents.md`, `worktrees.md`, `plugins-components.md`, and `changelog.md`, downloaded 2026-12-16 (they describe 2.1.351). Line numbers are those of the downloaded `.md` files.
- `[probe]`: a sandboxed run of the 2.1.348 binary, the rig of the 11 to 14 probes (`unshare -rnm`, `env -i`, a throwaway `HOME` and `CLAUDE_CONFIG_DIR`, a dummy API key, `ANTHROPIC_BASE_URL` at a local stub that logs every request body). A `--plugin-dir` plugin `p1` held the agents `mem-project`, `mem-user`, `mem-local` (`tools: Bash`, `memory: <scope>`), `memnotools` (`memory: project`, no `tools`), `turns` (`tools: Bash`, `maxTurns: 2`), and `iso` (`tools: Bash`, `isolation: worktree`). The stub's main lane called `Agent` with `subagent_type: "p1:<agent>"`; each child lane answered from a script (a `Bash` call per turn for `turns`; `pwd`, `git rev-parse HEAD` for `iso`; a file write for the dirty `iso` run). Runs: `agents` (background launches, seeded 250-line `MEMORY.md` files, the project on branch `feature` one commit past `main`, no remote), `agents2` (`run_in_background: false`, no seeded memory), `memoff` (`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`), `isobase` (a local bare `origin` whose default branch `main` is one commit behind the checked-out `feature`). No request left the namespace, and no model request reached any account.
- `[pi-probe]`: a sandboxed Pi 1.9.1 run (the same namespace, `PI_OFFLINE=1`, a throwaway `PI_CODING_AGENT_DIR`, `--model faux/faux-r` registered by the probe extension `<rig>/ext14.ts`, pi-subagents 0.89.2 by `-e`). Agent files went to `<agentDir>/agents/`; the main model called the `subagent` tool. Runs: `mem` (an agent file with a nested `memory:` block and a seeded 250-line `MEMORY.md`), `rw-fg`, `rw-fg2` (the extension's `tool_call` handler adds `worktree: true`, a tool budget, and `timeoutMs` to the model's foreground `subagent` call), `rw-bg` (the same for a background call, budget `block: "*"`), `tb-agent` (`toolBudget` in the agent file). In the worktree runs the project was a git repository on branch `feature`, one commit past `main`.
- `[pi 1.9.1 <file>:<lines>]`, `[pi-subagents 0.89.2 <file>:<lines>]`: read in the installed copy this session.
- `[repo <file>:<lines>]`: read with `git show 986b0e6c:<path>` this session, relative to `extensions/pi-claude-marketplace/` unless it starts with `.planning/`.

Paths: `<proj>` is the probe project, `<config>` the throwaway `CLAUDE_CONFIG_DIR`, `<agentDir>` the throwaway Pi agent dir, `<rig>` the probe rig, `<id>` an id.

## 1. Claude Code's `memory`

- Folders `[probe]` agents, agents2, from the system prompt and the files left behind:

| `memory` | Folder for plugin agent `p1:mem-<scope>` |
|---|---|
| `project` | `<proj>/.claude/agent-memory/p1-mem-project/` |
| `user` | `<config>/agent-memory/p1-mem-user/` (`~/.claude/agent-memory/` without `CLAUDE_CONFIG_DIR`, `[docs]` sub-agents.md:692) |
| `local` | `<proj>/.claude/agent-memory-local/p1-mem-local/` |

  The `:` of the plugin agent's name becomes `-`. Claude Code created the folder at launch when it was missing (agents2), and the prompt says `This directory already exists — write to it directly with the Write tool (do not run mkdir or check for its existence).` `[docs]` sub-agents.md:688-694.
- The prompt: the agent's body, then a long `# Persistent Agent Memory` section (memory types with examples, what not to save, a two-step save into topic files plus a one-line pointer in `MEMORY.md`, staleness checks), the line `Since this memory is project-scope and shared with your team via version control, tailor your memories to this project` for `project`, then `## MEMORY.md` with the file's first 200 lines. With 250 lines (28.5 KB) the next line was `> WARNING: MEMORY.md is 250 lines and 28.5KB. Only part of it was loaded: 50 of 250 lines were cut off, starting at line 201 (...)`. With no file: `Your MEMORY.md is currently empty. When you save new memories, they will appear here.` `[probe]` agents, agents2. `[docs]` sub-agents.md:698-701 (first 200 lines or 25 KB, whichever comes first), changelog.md:13414 (2.1.83, the 25 KB cut).
- Tools: an agent with `tools: Bash` got `Bash, Write, Edit, Read`; `memnotools` (no `tools`) got the full set `[probe]` agents. `[docs]` sub-agents.md:702 ("adds Read, Write, and Edit to the subagent's tools, and they work outside the memory directory too").
- When it does nothing: with `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` the child had only `Bash`, no memory section, and no folder was created `[probe]` memoff. `[docs]` sub-agents.md:696 (also the `autoMemoryEnabled` setting).
- Field support: `memory` since 2.1.33 `[docs]` changelog.md:14572; listed among a plugin agent's supported fields `[docs]` plugins-components.md:321-324.

## 2. Claude Code's `maxTurns` and `isolation: worktree`

- `maxTurns: 2` with a child that calls `Bash` every turn: two model requests, then the parent got `NOTE: this agent stopped at its 2-turn limit before finishing. It was still calling tools and had produced no report. Send the agent a message (SendMessage) to let it continue from where it stopped.` (foreground hand-back), or a task notification with summary `Agent "probe p1:turns" stopped at its 2-turn limit (partial result; SendMessage to task-id to continue)` and the same text as `<result>` (background) `[probe]` agents, agents2. `[docs]` sub-agents.md:306, changelog.md:8845 (2.1.246, the partial marker), changelog.md:13588 (2.1.78, plugin agents).
- `isolation: worktree` `[probe]` agents, agents2, isobase:
  - Place: `<proj>/.claude/worktrees/agent-<id>`, branch `worktree-agent-<id>`.
  - Base: with an `origin` whose default branch is `main`, the child's `HEAD` was `main`'s commit while the checkout was on `feature` (isobase); with no remote, it was the checked-out `HEAD` (agents). `[docs]` worktrees.md:192-199 and changelog.md:12026 (2.1.133, `worktree.baseRef` `fresh` by default, or `head`).
  - Cleanup: a child that changed nothing left no worktree and no branch; a child that wrote a file left the worktree and its branch (`git worktree list` showed both) `[probe]` agents, isobase. `[docs]` worktrees.md:143-190 (a kept worktree waits for the `cleanupPeriodDays` sweep).
  - What the parent got: for a kept worktree, `worktreePath: <proj>/.claude/worktrees/agent-<id>` and `worktreeBranch: worktree-agent-<id>` after the report (foreground), or a `<worktree><worktreePath>…</worktreePath><worktreeBranch>…</worktreeBranch></worktree>` element in the notification (background); for a clean one, nothing about the worktree.
  - The project had untracked files (the seeded memory folders) and the worktree was still made `[probe]` agents.
- In `-p`, an `Agent` call with no `run_in_background` ran in the background (`Async agent launched successfully.`) `[probe]` agents.

## 3. pi-subagents 0.89.2

### `memory`

- Shape: `memory: {scope: project | user, path}`, inline or as a nested block; another scope or a missing `path` is refused `[pi-subagents 0.89.2 src/agents/agent-memory.js:32-61]`. The frontmatter parser keeps a block value as one string with line breaks `[pi-subagents 0.89.2 src/agents/frontmatter.js:69]`, and the loader reads it `[pi-subagents 0.89.2 src/agents/agents.js:2091, 2149]`. A nested block in an agent file was honored `[pi-probe]` mem.
- Roots: `user` is `<agentDir>/agent-memory/<path>`, `project` is `<project>/.pi/agent-memory/<path>`, with a linked worktree mapped to the main checkout `[pi-subagents 0.89.2 src/agents/agent-memory.js:147-148, 286-298]`. The probe child's prompt named `<proj>/.pi/agent-memory/p1-mem/MEMORY.md` `[pi-probe]` mem.
- Path checks: no empty, NUL, absolute, `.` or `..` segment, no segment with `:` (`memory path segments must not contain ':'`), no escape, no symlinked root or symlink escape `[pi-subagents 0.89.2 src/agents/agent-memory.js:173-219]`; an unsafe scope is skipped with no error `[pi-subagents 0.89.2 docs/agents.md:533]`.
- Prompt: `# Persistent agent memory`, the memory file's path, read it first and append dated entries, the contents are reference data, then `Current memory contents (first 200 lines):` between `---` lines; 200 lines reached the child out of 250 `[pi-probe]` mem. Limits: 200 lines and 16 KiB `[pi-subagents 0.89.2 src/agents/agent-memory.js:19-24]`. A read-only text when the agent has none of `edit`, `write`, `bash` and has a tools list `[pi-subagents 0.89.2 src/agents/agent-memory.js:24, 63]`.
- No tools added: the child of an agent with `tools: bash` had `bash` and `contact_supervisor` `[pi-probe]` mem.
- The folder is not created ahead of time `[pi-subagents 0.89.2 docs/agents.md:532]`.
- No `local` scope (above). A runtime agent definition cannot hold `memory`: its accepted keys are `description, systemPrompt, aliases, tools, excludeTools, allowNestedSubagents, mcpDirectTools, model, thinking, systemPromptMode, inheritProjectContext, inheritGlobalContext, inheritSkills, defaultContext, defaultAsync, defaultTimeoutMs, defaultToolTimeoutMs, defaultAcceptance, acceptanceRole, runner, machine, skills, skillPath, extensions, subagentOnlyExtensions, mutationTools, output, outputMode, defaultReads, defaultProgress, interactive, maxSubagentDepth, toolBudget, permissions`, and any other key is refused `[pi-subagents 0.89.2 src/agents/runtime-agent-registry.js:153-161]`. So a runtime agent may hold `mcpDirectTools`, which the agent-file field list lacks, and an agent file may hold `memory`, which a runtime agent may not `[pi-subagents 0.89.2 src/agents/agent-serializer.js:3-47]`.

### Bounds on a child

- No turn limit: `Remove assistant turn budgets, including hard termination, wrap-up prompt injection, and launch configuration.` `[pi-subagents 0.89.2 CHANGELOG.md:1420]` (the `turnBudget` of `CHANGELOG.md:2384` is gone; only result fields remain in `src/runs/shared/nested-events.js:201-212`).
- Time: `timeoutMs` per call (`options.timeoutMs`), per agent file (`timeoutMs`), runtime `defaultTimeoutMs`, and config; default 30 min for foreground and single async runs `[pi-subagents 0.89.2 docs/tool-reference.md:104-128, src/agents/agents.js:2000-2023]`. A `tool_call` rewrite's `options.timeoutMs: 60000` and an agent file's `timeoutMs: 45000` each reached the run (`"timeoutMs":60000`, `"timeoutMs":45000` in the result details) `[pi-probe]` rw-fg2, tb-agent.
- Tools: `toolBudget: {soft?, hard, block?}` per call (`options.toolBudget`), per agent file, runtime, and config `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:3654, 7271-7276]`. `block` defaults to `read`, `grep`, `find`, `ls` `[pi-subagents 0.89.2 src/runs/shared/tool-budget.js:1-8]`, so `{hard: 2}` did not stop a child that called `bash` four times; with `block: "*"` the third and fourth calls got `Tool budget hard limit reached after 3 tool calls (hard 2). The 'bash' tool is blocked so you can finalize from the context you already have.`, the child answered, and the parent got the child's answer with no partial marker `[pi-probe]` rw-fg, rw-fg2, tb-agent, rw-bg.
- Also `toolTimeoutMs`, `usageBudget`, `maxSubagentDepth` `[pi-subagents 0.89.2 docs/tool-reference.md:104-128]`.

### Worktrees

- Per call only: top-level `worktree: true` (or the alias `isolation: "worktree"`) and `options.baseRef` (default `HEAD`) `[pi-subagents 0.89.2 docs/tool-reference.md:70, 104-128, src/extension/schemas.js:213-215, 268-273]`; a config default `worktree: true` for launches that leave it out `[pi-subagents 0.89.2 src/runs/foreground/subagent-executor.js:7290-7291, docs/configuration.md:640-660]`. No agent-file field: `worktree` and `isolation` are not among the known agent fields `[pi-subagents 0.89.2 src/agents/agent-serializer.js:3-47]`.
- A dirty project is refused: `worktree isolation requires a clean git working tree: <root> has N uncommitted change(s): ... Commit or stash them first.` (`.pi/subagents/` excepted) `[pi-subagents 0.89.2 src/runs/shared/worktree.js:215-230]`.
- Place: `<dirname(repo)>/worktrees/<project>/pi-worktree-<runId>-<index>` (`-s0-0` for a background run) `[pi-probe]` rw-fg, rw-bg; `[pi-subagents 0.89.2 docs/configuration.md:640-660]`. Base: the checked-out `HEAD` (`feature`) `[pi-probe]` rw-fg, rw-bg.
- End: the changes are kept as a patch in a handoff manifest and the worktree is removed (`cleanup complete`); the parent got `Worktree handoff: <agentDir>/sessions/<...>/subagent-artifacts/handoffs/<runId>.json (1 children, 0 changed patches, cleanup complete)` (foreground) or `Parallel handoff: ...` in the background notice `[pi-probe]` rw-fg, rw-bg. A worktree with work that no captured patch holds is preserved `[pi-subagents 0.89.2 src/runs/shared/worktree.js:1063-1098 (in `cleanupSingleWorktree`, :1017)]`.
- A workflow child: the workflow call's `worktree`/`isolation` applies to every child, and a child's `worktree: false` overrides it `[pi-subagents 0.89.2 src/extension/schemas.js:213-214]`. Each child start is offered to `tool_call` handlers as a `subagent_launch` call, but only a block or a changed `task` is read back `[pi-subagents 0.89.2 src/extension/subagent-launch-tool.js:20-52]`, so a handler cannot give one child a worktree or a budget.

## 4. Applying a field at launch from the extension

- Pi lets a `tool_call` handler change a call: "`event.input` is mutable. Mutate it in place to patch tool arguments before execution." `[pi 1.9.1 dist/core/extensions/types.d.ts:1010]`.
- The probe's handler added `worktree: true` and `options: {toolBudget, timeoutMs}` to the model's `subagent` call; the foreground child ran in a pi-subagents worktree with the budget and time limit, and so did a background child `[pi-probe]` rw-fg2, rw-bg. A top-level `toolBudget` was accepted as well (rw-fg).
- A foreground child runs in Pi's process and loads no ambient extension; a background child (`PI_SUBAGENT_CHILD=1`) loads them (its `tool_call` events reached the probe extension) `[pi-probe]` rw-fg2, rw-bg (the Phase 6 and 13 finding).
- Agent-file fields need no rewrite: `toolBudget` and `timeoutMs` in the agent file applied to a call that named neither `[pi-probe]` tb-agent.

## 5. This codebase (commit `986b0e6c`)

- `[repo bridges/agents/convert.ts:43-56]`: the converter consumes `name`, `description`, `when_to_use`, `when-to-use`, `model`, `tools`, `disallowedTools`, `thinking`, `effort`, `skills`, `background`; every other key is a dropped field `[repo bridges/agents/convert.ts:1054-1062]`. `memory`, `maxTurns`, and `isolation` stay in the generic `dropped fields:` line `[repo bridges/agents/convert.ts:1235-1251]`, printed per agent as `[<agent>] dropped fields: ...` at install `[repo bridges/agents/stage.ts:297-312]`.
- `[repo bridges/agents/frontmatter.ts:407-494]`: the generated frontmatter is written line by line with a fixed order; the only nested block is `provenance:` (indented keys and `    - item` lists, `pushProvenanceList` at :504), which pi-subagents' top-level key match skips. A `memory:` block needs two indented lines that pi-subagents must read, unlike `provenance:`.
- `[repo persistence/agents-index-schema.ts:48-64]`: each index row keeps `droppedFields`, `droppedTools`, and `warnings`.
- `[repo orchestrators/plugin/info.ts:434, 444]`: `info` lists agent names (file basenames); it shows no dropped field of an agent.

## Decision inputs

### (a) `memory: user` and `memory: project`

- Claude Code: `<scope root>/agent-memory/<plugin>-<agent>/`, created at launch, a long prompt with the first 200 lines or 25 KB, and `Read`, `Write`, `Edit` added (section 1).
- pi-subagents: the same two scopes under Pi's folders, an explicit `path` with no `:`, 200 lines or 16 KiB, no tools added, no folder created (section 3).
- Options for the folder: A. Pi's folders (`<project>/.pi/agent-memory/<plugin>-<agent>`, `<agentDir>/agent-memory/<plugin>-<agent>`); B. Claude Code's folders. B is not open through pi-subagents: its roots are fixed, and an absolute path, `..`, or a symlinked root is refused (section 3). B also reads and writes Claude Code's files in place, which this project does not do.
- Recommendation: A, with `path: <plugin>-<agent>`, the name Claude Code uses (a nested agent `<plugin>:<folder>:<name>` becomes `<plugin>-<folder>-<name>`, as `:` becomes `-` upstream; a nested name was not probed). Write the block as two indented lines (`memory:`, `  scope: <scope>`, `  path: <path>`), which pi-subagents read `[pi-probe]` mem. When the source has a `tools` list, add `read`, `write`, `edit` to the generated `tools` to match Claude Code's tool grant, unless `disallowedTools` names them. Named differences: pi-subagents' prompt text, the 16 KiB cut, no folder made ahead of time, and no switch like `CLAUDE_CODE_DISABLE_AUTO_MEMORY`.

### (b) `memory: local`

- Claude Code: `<proj>/.claude/agent-memory-local/<name>/`, for knowledge kept out of version control (section 1). pi-subagents has no such scope (section 3; BACKLOG AGTMEM-01).
- Options: A. a companion gap: drop the field with a warning, and draft a request to pi-subagents; B. map it onto `project` under another path: the memory then goes to a folder meant to be shared, the opposite of what the author chose.
- Recommendation: A. Draft request: "Add `scope: local` to agent `memory`, rooted at `<project>/.pi/agent-memory-local/<path>` (the main checkout for a linked worktree), for memory that stays out of version control."

### (c) `maxTurns`

- Claude Code: stops after N model turns and returns a partial result that names the limit and suggests `SendMessage` (section 2).
- pi-subagents: no turn limit; `toolBudget` stops tools, not turns, and its default `block` list leaves `bash`, `edit`, `write` alone (section 3).
- Options: A. a companion gap: drop with a warning and the drafted request; B. A plus an interim mapping to `toolBudget: {hard: N, block: "*"}` in the generated agent file, which applies on every launch with no rewrite (section 4), recorded as a divergence: it counts tool calls, not turns (a turn with several calls counts more than once), the child keeps talking after the limit, and the parent sees a normal result with no partial marker.
- Recommendation: B, consistent with Phase 13's D-RG13-02, with the request 13-UPSTREAM-PROBE.md drafted, widened: "Add an optional `maxTurns` to agent frontmatter and to the structured delegation request that ends the child after that many assistant turns with a distinct status such as `turn_limit_reached`, and marks the parent's result as partial." `block: "*"` is required; without it the mapping does nothing for a child that uses `bash`.

### (d) `isolation: worktree`

- Claude Code: a worktree in `<proj>/.claude/worktrees/`, based on `origin`'s default branch, made even with a dirty checkout, kept with its branch when it holds changes, and named to the parent (section 2).
- pi-subagents: per-call `worktree: true` only, based on `HEAD` unless `options.baseRef` says otherwise, refused on a dirty checkout, ended as a patch with the worktree removed (section 3).
- Options: A. a companion gap: drop with a warning and a drafted request; B. a `tool_call` rewrite that adds `worktree: true` (and `options.baseRef` set to `origin`'s default branch) to each model `subagent` call that names a bridged agent with `isolation: worktree`; it works for foreground and background calls (section 4) but not per workflow child (section 3), and it turns a dirty checkout from working into a refused launch.
- Recommendation: A. Draft request: "Add an agent-frontmatter default `worktree: true` (or `isolation: worktree`) that applies to every launch of the agent, a workflow child included, and an option to make the worktree from a dirty checkout." B stays a maintainer question if A waits: it reaches only the model's own calls, and its failure mode (refusal on uncommitted changes) is one Claude Code does not have.

### (e) What install and `info` report

- Each of the three fields that is not shipped stays in `[<agent>] dropped fields:` at install (section 5). Recommendation: when a field ships, remove it from the dropped list, and when it ships with a divergence (`maxTurns` under (c) B), add a targeted warning in the style of the guided warnings at `[repo bridges/agents/convert.ts:1235-1280]`. `info` shows no agent field today; no change is needed for parity, since Claude Code's plugin listing does not show agent fields either (not probed).

## Not verified

- A nested plugin agent's memory folder (`p1:review:security`), and Claude Code's 25 KB cut on its own.
- Whether Claude Code adds a `.gitignore` for `agent-memory-local`.
- Claude Code's `maxTurns`, `memory`, and `isolation` on an agent that a `Workflow` script starts; pi-subagents' agent-file `memory`, `toolBudget`, and `timeoutMs` on a workflow child.
- What the TUI shows for a rewritten `subagent` call, and whether the session keeps the model's original arguments.
- pi-subagents' worktree with uncommitted changes in the child (the probe children changed nothing in Pi), and `options.baseRef`.
- `WorktreeCreate` and `WorktreeRemove` hooks around an agent's worktree.
