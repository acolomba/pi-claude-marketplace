---
phase: 03-release-check
plan: "03"
subsystem: infra
tags: [parity-ledger, release-check, agent-sdk, documentation-tables, baseline]

requires:
  - phase: 03-release-check
    provides: "The check for the hook events, its readers, and the workflow (03-01), and the 34 rows that the first run asks for (03-02)"
provides:
  - "The comparison of 28 families of ledger ids with the newest Claude Code release, with a floor for each source"
  - "A finding with both texts when the type or the comment of a name with a row changed since the baseline"
  - "23 accepted differences in 8 groups, each with its reason"
  - "The steps of a person after a red run, in the skill claude-code-compat-research"
affects: [the milestone audit, the closed gate]

actuals:
  tokens: 15228
  tasks: 2
  commits: 2
  plan_head_before: 8189adc45db8eea5e3c0770eb6a77bab6444095a
  plan_head_after: 4e5ac0c7eb1713fbb196b463dca32979a712863b

tech-stack:
  added: []
  patterns:
    - "The types are read from a text in which the fields of each object stand in the order of their names"

key-files:
  created: []
  modified:
    - scripts/check-claude-code-release.mjs
    - scripts/claude-code-types.mjs
    - scripts/claude-code-families.mjs
    - scripts/claude-code-report.mjs
    - scripts/claude-code-release.json
    - .planning/codebase/STACK.md
    - .planning/codebase/STRUCTURE.md
    - .agents/skills/local-verification/SKILL.md
    - .agents/skills/local-verification/rules/commands.md
    - .agents/skills/claude-code-compat-research/SKILL.md

key-decisions:
  - "Another order of the fields is no change at any depth, and another order of the members of a union still is one"
  - "The reason of the first group of rowsWithNoName also names AgentDefinition, which holds two of its fields"

patterns-established:
  - "An accepted difference stands in scripts/claude-code-release.json with a reason that was checked at its source"

requirements-completed: [PLDG-04]

coverage:
  - id: D1
    description: "28 families are compared with the newest release, in both directions where a source lists them completely, and the finished ledger is green"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "npm run check:claude-code-release over the network, exit 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "A lost name, a lost place, a changed type, and a stale exception each turn the run red under a title of their own"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "trials-families.mjs 20 of 20, trials-first.mjs 16 of 16, trials-download.mjs 13 of 13, and the run with the baseline 2.1.346"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each accepted difference has a true reason, and each report counts the rows that nothing compares"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "The table of the eight groups below"
        status: pass
    human_judgment: true
    rationale: "The plan asks for a judgment of its two prohibitions."
  - id: D4
    description: "The skill tells a person what each finding asks for and how to raise the baseline"
    requirement: PLDG-04
    verification:
      - kind: other
        ref: "The verify command of task 2: each title of the skill is one that a script prints"
        status: pass
    human_judgment: true
    rationale: "Whether the steps are enough shows only at the first real red run."

duration: 9 min
completed: 2026-12-26
status: complete
---

# Phase 3 Plan 03: Every Family of the Release Check Summary

**The release check compares 28 families of the ledger with the types and the tables of the newest Claude Code release, shows both texts of a changed type, and counts the 439 rows that nothing compares**

## Performance

- **Tasks:** 2 of 2
- **Files:** 10 changed, the ones that the plan names

## Accomplishments

- The run over the newest release is green with the finished ledger. The newest release is still that of the baseline: Claude Code 2.1.358 with the Agent SDK 0.3.358. So no newer release asked for anything.
- All 49 trials pass, and a run with a baseline 12 releases back is red with three changed texts.
- Each count and each floor was printed by a copy of the check and equals the table of the plan.
- The two fixes of plan 03-01 stand: types that do not parse because they are nested too deep, and a data file that is no JSON.

## Task Commits

1. **Task 1: every family, a changed type, and the exceptions** - `1fe54a6` (ci)
2. **Task 2: the steps after a red run, and the documents** - `4e5ac0c` (docs)

## The green run

```text
Claude Code 2.1.358 with the Agent SDK 0.3.358: 0 finding(s). The baseline is Claude Code 2.1.358, read on 2026-12-26.
Names that need a row, and rows, by family:
  - hook.event: 35 and 41, 6 of them only as a part of a name
  - hook.input: 187 and 197, 10 of them only as a part of a name
  - hook.output: 74 and 89, 12 of them only as a part of a name
  - hook.type: 5 and 7, 2 of them only as a part of a name
  - hook.handler: 44 and 47, 1 of them only as a part of a name
  - hook.group: 2 and 2
  - hook.exit: 35 and 35
  - hook.notification: 14 and 14
  - hook.matcher: 20 and 24
  - hook.tool: 60 and 73
  - hook.variable: 3 and 4
  - manifest.variable: 3 and 3
  - frontmatter.skill: 20 and 20
  - frontmatter.command: 20 and 20
  - frontmatter.agent: 19 and 26, 3 of them only as a part of a name
  - frontmatter.style: 4 and 4
  - skill.variable: 7 and 8
  - manifest.plugin: 38 and 46, 4 of them only as a part of a name
  - manifest.command: 6 and 6
  - manifest.userConfig: 10 and 15, 5 of them only as a part of a name
  - manifest.channels: 3 and 3
  - marketplace.field: 12 and 12
  - marketplace.entry: 15 and 19, 2 of them only as a part of a name
  - marketplace.source: 50 and 50
  - cli.plugin: 61 and 63
  - setting.key: 39 and 47
  - env.var: 0 and 58
  - hook.env: 0 and 31, 5 of them only as a part of a name
Rows that nothing compares, because no source lists their names (439 of 1371):
  - agent.behavior: 33
  - agent.tool: 17
  - cli.behavior: 9
  - cli.command: 1
  - cli.option: 3
  - command.behavior: 8
  - frontmatter.agent: 4
  - hook.behavior: 82
  - hook.env: 3
  - hook.handler: 2
  - hook.if: 16
  - hook.output: 1
  - hook.tool: 13
  - hook.variable: 1
  - manifest.plugin: 4
  - manifest.settings: 2
  - marketplace.behavior: 13
  - mcp.behavior: 36
  - mcp.field: 24
  - mcp.meta: 3
  - plugin.behavior: 30
  - setting.key: 3
  - skill.behavior: 72
  - skill.variable: 1
  - workflow.agent: 10
  - workflow.behavior: 24
  - workflow.global: 12
  - workflow.meta: 7
  - workflow.tool: 5
exit 0
```

439 of the 1,371 rows are compared with nothing. 407 of them stand in 20 families that no source lists completely, 13 are tools that the tools page leaves out, and 19 stand under `rowsWithNoName`.

## The run with the baseline 2.1.346

The data file of a copy named 2.1.346 and 0.3.346, and the sources were the saved ones. The two lists of counts at the end are those of the green run, so they are left out here. Exit code 1.

```text
Claude Code 2.1.358 with the Agent SDK 0.3.358: 3 finding(s). The baseline is Claude Code 2.1.346, read on 2026-12-26.
The text in the SDK changed for the row:
  - hook.input.Stop.last_assistant_message: was: ing. Avoids the need to read and parse the transcript file. :: ? string: is: ing. Avoids the need to read and parse the transcript file. With an output schema and a main agent whose `tools` list omits StructuredOutput, its first line can be the JSON answer. :: ? string
  - hook.input.SubagentStop.last_assistant_message: was: Text content of the last assistant message before stopping. Avoids the need to read and parse the transcript file. :: ? string: is: Text content of the last assistant message before stopping. If the subagent ended by reporting through the SubagentHandback tool, this is that report instead. Avoids the need to read and parse the transcript file. :: ? string
  - hook.output.PostToolUse.classifierContext: was: de permission classifier alongside this tool call's result. In the live session the classifier may weigh a user statement relayed here as user intent (it can satisfy a consent bar a user turn would satisfy, never a hard boundary); values restored from saved session state are treated as unverifi (cut): is: de permission classifier alongside this tool call's result. Only the classifier inside Claude Code reads it. The API's server-side check doesn't receive it. To pass on what a person typed, send it as a user message with origin {kind:'human'}. In the live session the classifier may weigh a user s (cut)
For a person to read: the changelog after 2.1.346 up to 2.1.358:
  - 2.1.354: Reverted letting `SubagentStop` hooks block structured output or read it in `last_assistant_message` (added in 2.1.353); use a `PreToolUse` hook on `StructuredOutput`
  - 2.1.354: Updated the `/claude-api` skill for Opus 5.6 and Sonnet 5.6, with migration and prompting guidance, and to offer a one-line install of the `ant` CLI on Linux, WSL and macOS
  - 2.1.354: Changed skills and commands with `model: opus`, `sonnet` or `haiku` on Amazon Bedrock, Google Cloud's Agent Platform and Microsoft Foundry to use the session's version of that family
  - 2.1.354: Changed MCP sign-ins that Claude starts to finish from your browser again, without the second question in Claude Code that 2.1.353 added
  - 2.1.354: Changed `mcp_tool` hooks to retry, so they may run twice, instead of blocking when their server restarts or its connection keeps dropping; set `"onFailure": "block"` to block if the retry fails
  - 2.1.354: Changed managed `PostToolUse` hooks: a failed tool call now stays an error when they rewrite its output, so they can't turn it into a success
  - 2.1.354: Changed plugins installed from npm to need npm 7 or later; a wrapper around `npm` has to pass on `NODE_OPTIONS` and stay in the same folder
  - 2.1.354: Windows: Changed project agents, commands and `.mcp.json` files that link to a network share to load once the folder is trusted
  - 2.1.353: Skills from MCP servers are now generally available
  - 2.1.353: Mods: Added an `{ asApp: true }` option to `$.mcp.call`, to call MCP tools marked app-only (`_meta.ui.visibility: ["app"]`), which stay hidden from the model
  - 2.1.353: Changed MCP sign-ins from a link that Claude gives you: after you finish in your browser, Claude Code asks you to confirm, with No selected; sessions that can't ask are sent to `/mcp`
  - 2.1.353: Changed the folder trust dialog at launch to show only the folder or repository being trusted, one warning and a docs link, in place of lists of its rules, hooks and settings files
  - 2.1.353: Changed web fetches to show as a single tool call, without a subagent row under the prompt or a separate "Message from @web-fetch" line
  - 2.1.353: Changed `mcp_tool` hooks to block the action they guard in some cases when their server's connection or session is lost; set `"onFailure": "continue"` on the hook to let the action go ahead
  - 2.1.353: Changed `claude plugin disable --all` to leave built-in plugins that are on by default alone; if an earlier run turned one off, run `claude plugin enable cc-plugin-<name>@builtin`
  - 2.1.353: [VSCode] Added `/plugin install <plugin>@<marketplace>` and `/plugin install <plugin> --marketplace <source>`, which open that plugin's install step
  - 2.1.352: Added support in settings files for deny and ask rules on one parameter of an MCP tool, such as `mcp__github__create_pull_request(repo:acme*)`
  - 2.1.352: Added `pluginRedirects` managed setting: organizations can move users from a plugin to a vetted copy in a marketplace they manage, keeping its enabled state and non-secret options
  - 2.1.352: Added `OTEL_LOG_TOOL_NAMES` to log MCP, skill and plugin names, without tool inputs, in OpenTelemetry's tool, `skill_activated` and `plugin_loaded` events
  - 2.1.352: Added Rust to the `/claude-api` skill: in Rust projects, Claude now uses the Anthropic SDK for Rust instead of suggesting cURL
  - 2.1.352: Changed commands over a minute old to move to the background when a subagent has a message, on Bedrock, Vertex and Foundry, or with telemetry off (not in `claude -p` or on self-hosted runners)
  - 2.1.352: Changed `PostToolUse` hooks to see an empty success, with no output, for a command moved this way; `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` avoids this but turns off all background tasks
  - 2.1.352: Changed subscriptions to events from MCP servers to no longer end after 30 minutes in Remote Control, VS Code and Claude Desktop sessions
  - 2.1.352: Changed `claude plugin list --json` to show `${user_config.*}` placeholders for a plugin's `.mcpb` or `.dxt` server, as it does for other plugin servers
  - 2.1.352: Removed the experimental `CLAUDE_CODE_ENABLE_XAA` sign-in for MCP servers (`claude mcp xaa`, `--xaa`, `oauth.xaa`, `xaaIdp`); these servers now use normal OAuth sign-in in `/mcp`
  - 2.1.352: Self-hosted runner: Added log warnings for a broken `managed-mcp.json`, invalid managed settings, `mcpServers` in `settings.json` (ignored there), and a host's MCP server that fails or needs a sign-in
  - 2.1.349: Added subscribing to events from MCP servers (opt-in beta on Pro, Max and Ultra). See https://code.claude.com/docs/en/mcp, and share feedback at https://github.com/anthropics/claude-code/issues
  - 2.1.349: Added Claude Platform, a built-in plugin that searches the Claude API docs as you build, on Pro, Max and Ultra in interactive terminal sessions; turn it off in `/plugin`
  - 2.1.349: Added a sign-in prompt when an MCP server or a claude.ai connector asks for authentication during a tool call
  - 2.1.349: Changed the default limit on subagents running at once in a session from 20 to 64, or 32 with 4 GB of memory or less; set `CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS` to choose another
  - 2.1.349: Changed `PostToolUse` hooks to get little or no output from a command with `sleep` that moves to the background; `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` avoids this but turns off all background tasks
  - 2.1.349: Changed interactive sessions to stop loading uninstalled plugins from a project's `enabledPlugins` when its `extraKnownMarketplaces` are set up. Install them, or run `/reload-plugins`
  - 2.1.349: Changed startup to stop downloading a plugin from your own `enabledPlugins` when only the project declares its marketplace or the project sets custom environment variables; run `claude plugin install`
  - 2.1.349: Self-hosted runner: Changed `--release-idle-session-min` to also release a session that waits at a nested subagent's permission prompt; save uncommitted changes in a `post-session` hook
  - 2.1.348: Added `attachments` to the input of `UserPromptSubmit` hooks: the images and documents sent with the prompt, with a file path for each image
  - 2.1.348: Added a warning on stderr when `claude -p` continues although a managed hook couldn't run, timed out or returned invalid JSON (on Windows, only with text output in a terminal)
  - 2.1.348: Changed OpenTelemetry cost, token and API request data, when you're signed in to Claude, to name third-party plugins and their skills; to keep those names out, set `OTEL_LOG_TOOL_DETAILS=0`
  - 2.1.348: Changed signing out in a container that mounts `.credentials.json` to also sign out the host and erase its saved plugin secrets
  - 2.1.348: Changed `claude -p` and piped runs: `!` shell lines in skills and commands that use piped arguments, beyond one plain word, are left for Claude to run; pass arguments you trust in the prompt instead
  - 2.1.348: Self-hosted runner: Added orchestrator metrics that show when every `spawn-runner` hook slot is busy, and failures that could not be reported to Anthropic
  - 2.1.347: Added skills from MCP servers (beta) on Bedrock, Vertex, Foundry and other clouds, though not in `claude -p`, if an admin sets `disableDirectMcpSkills` to `false` in managed settings
  - 2.1.347: Added MCP tasks (long-running tool calls) in forks, in subagents in VS Code and Claude Desktop, and in both apps on Bedrock, Vertex and Foundry; `CLAUDE_CODE_DISABLE_MCP_TASKS=1` turns them off
  - 2.1.347: Added a warning when removing a plugin marketplace or running `claude plugin prune` can't delete a plugin's saved options or secrets
  - 2.1.347: Added a warning to `/logout` and `claude auth logout` that names the MCP server logins that could not be revoked
  - 2.1.347: Changed `claude remote-control --only-plugins claude-science`: root can use it with `--dangerously-skip-sandbox`, it asks about GPUs where there's a job scheduler, and most updates don't make it ask
  - 2.1.347: Changed a `$N` written after one or two capitals, such as `ID$1`, to stay as written in skills and commands; use `$ARGUMENTS[1]` instead
  - 2.1.347: Changed `/logout` and `claude auth logout` to ask MCP servers to revoke recently used logins where possible; some servers also sign you out on your other computers
  - 2.1.347: Changed gateway hint headers: teammates in tmux or iTerm2 panes now send `x-claude-code-request-class: subagent` instead of `main`
  - 126 entries about repairs
Claude Code release check failed with 3 finding(s).
```

## The trials

The sources are those of the baseline. No line said that a page is newer than the baseline. The lists ran before the two corrections below and again after the commit, with the same output.

```text
pass exit 1: one name taken out of a page
pass exit 1: one field taken out of the types
pass exit 1: an emptied page of one family
pass exit 1: every table cut to one row, each with a finding of its own
pass exit 1: the options of a command that is not built cut to one row
pass exit 1: a type that lost its fields, with the names still on a page
pass exit 1: a topic that lost its settings, with the names still in the types
pass exit 1: a new topic in the settings index
pass exit 1: a name on a page with no code form
pass exit 1: a name taken out of the smaller of two tables
pass exit 0: a tool that is gone from its page, which the report only counts
pass exit 0: a new variable on a page, which asks for no row
pass exit 1: a variable that is gone from its page
pass exit 1: a renamed setting in the types
pass exit 1: an exception that a row answers
pass exit 1: an exception whose row is gone
pass exit 1: a baseline that names two releases
pass exit 0: an older baseline and no difference
pass exit 1: an older baseline and one changed type
pass exit 1: an older baseline and a name that only a page still holds
20 of 20 trials passed
pass exit 0: nothing changed
pass exit 1: one event taken out of the ledger
pass exit 1: one invented row
pass exit 1: a new event in the release
pass exit 0: another order of the events
pass exit 1: an emptied page
pass exit 1: a renamed heading
pass exit 1: a table cut to one row, with the names still in the types
pass exit 1: a renamed HOOK_EVENTS
pass exit 1: an event with no input type
pass exit 1: an archive with another checksum
pass exit 1: an archive with a negative size
pass exit 1: an archive that unpacks to more than 64 MiB
pass exit 1: an SDK that is late
pass exit 0: a lost changelog
pass exit 1: hostile text in two sources
16 of 16 trials passed
pass 1 request(s): a page
pass 2 request(s): a page that moved
pass 1 request(s): a page that moved to another host
pass 1 request(s): a page that moved to an address with no TLS
pass 1 request(s): an address with a user name
pass 1 request(s): a page that moved to a text that is no address
pass 6 request(s): a circle of addresses
pass 1 request(s): a page that does not exist
pass 2 request(s): a server that is busy once
pass 3 request(s): a server that stays busy
pass 1 request(s): a page of another type
pass 1 request(s): an empty page
pass 1 request(s): a page with no end
13 of 13 trials passed
```

Further faults, tried once in memory with the names of the ledger, or with every name of the types where the line says so:

| Fault | Before the correction | Now |
| --- | --- | --- |
| The fields of each outer type in the reverse order | 12 changed rows | none |
| The fields of every object in the reverse order | 23 changed rows | none |
| The file printed again with tabs and no semicolons (every name) | none | none |
| The types in the reverse order (every name) | none | none |
| 500 to 10,000 nested types in one setting | "does not parse", or a changed row | the same |

## How the reasons were checked

Each id was read in its row, and its name was looked for in the saved sources, in `sdk.d.ts`, and in the whole text of the documentation (`llms-full.txt`).

| Group | Result |
| --- | --- |
| `cli.plugin.marketplace` | True. The CLI reference says "Does nothing visible. Pass `add`, `list`, `update`, or `remove`", and each of the four has a row |
| `cli.plugin.marketplace.add.sparse` | True. The option holds for `github` and `git` sources, and `sparsePaths` has a row for both |
| `cli.plugin.marketplace.add.claudeai` | True. The row `marketplace.behavior.marketplace-on-claude-ai` describes the same act |
| `setting.key.hooks` | True. The row `hook.behavior.hooks-of-user-settings` describes the key |
| 11 fields of the binary | Not true as planned: `AgentDefinition` in `sdk.d.ts` also holds `observer` and `observerMessage`. The reason now says so. No page names one of the 11 fields, and each row has a `binary:` source. The word `binaries` stands on pages, but never as the field |
| 3 names of the changelog | True. `optionalDependencies` and `AI_AGENT` stand in one entry each and on no other page. For the settings of a plugin, the changelog has "Plugins can ship `settings.json` for default configuration", and the manifest reference has no such field |
| 2 references to `user_config` | True. The section "User configuration" of the manifest reference describes `${user_config.KEY}` in a list, and the tables of variables do not hold it |
| 3 settings | True. `autoUpdate` stands in the section of `extraKnownMarketplaces`, `allowManagedModsOnly` on the page `plugins/mods/admin`, and `disabledMcpServers` on the page `mcp`. The settings index holds none of them |

The binary itself was not searched here. The rows name what the earlier research found there.

## Acceptance criteria

| Check | Result |
| --- | --- |
| Task 1: `changedTexts` in the families, `AgentDefinition` in the header, eight `"why"` | PASS (1, 1, 8) |
| The five verify commands of task 1, as the plan writes them | PASS, each exit 0 |
| The commit of task 1 names the five files, and `git status --porcelain` is empty after it | PASS |
| Task 2: the six `grep` counts | PASS, one each |
| The verify command of task 2 | PASS, exit 0 |
| The commit of task 2 names the five files and nothing else | PASS |
| `npm run --silent check:static` after the last commit | PASS, exit 0 |
| `check:claude-code-release` stands in no other npm script, and not in `ci.yml` or `publish.yml` | PASS |

`npm run check:merge` did not run here, because the container has no IPv6. The commit hook of task 1 ran `npm run check:commit`. This plan changes no file of the extension.

## Decisions Made

- The members of a union keep their order in a text, so another order there still turns the run red. The plan names the fields only.
- The skill also says when a name belongs under `namesWithNoRow`, and that a new entry of `PLUGIN_TOPICS` needs a floor.

## Deviations from Plan

**1. [Rule 1 - Bug] Another order of the fields inside a type was a change**

- **Found during:** Task 1. The plan says that another order of the fields is no change. That held for the fields of a family, but not for those of a type that a field names or holds
- **Fix:** `readTypes` first puts the fields of each object in the order of their names (`inOrder`), then reads that text. The second parse goes through the same guard for types that are nested too deep
- **Files:** `scripts/claude-code-types.mjs`
- **Commit:** `1fe54a6`

**2. [Rule 1 - Bug] A reason that was not true**

- **Found during:** Task 1, while checking the eight groups
- **Fix:** the reason of the group with 11 fields names `AgentDefinition`
- **Files:** `scripts/claude-code-release.json`
- **Commit:** `1fe54a6`

**3. [Rule 2 - Missing] Two steps of the skill**

- **Found during:** Task 2. The text did not say what `namesWithNoRow` is for, and `PLUGIN_TOPICS` holds a floor for each topic
- **Files:** `.agents/skills/claude-code-compat-research/SKILL.md`
- **Commit:** `4e5ac0c`

**Total deviations:** 3 fixed. No file outside the plan changed.

## Issues Encountered

None.

## For the maintainer

- A green run compares the names of 882 rows, and also the types where the SDK holds them. 50 more rows are compared only as a part of a name, so an invented part passes. The run says nothing about the other 439. Each report counts both kinds.
- `scripts/claude-code-release.json` holds 23 accepted differences. A wrong reason there would hide a capability, so a change of that file needs a careful review.
- A tool that Claude Code removes is not seen, because the tools page also leaves out old and limited tools.
- GitHub starts the weekly run only when the workflow stands on the default branch.

## Known Stubs

None.

## Threat Flags

None -- no security-relevant surface outside the plan's `<threat_model>` was introduced.

## Next Phase Readiness

PLDG-04 has its three plans. The full check of the repository still has to run at the end of the phase.

## Self-Check: PASSED

- The ten files under `key-files` exist, and both commits are ancestors of HEAD.
- `package.json`, `package-lock.json`, `STATE.md`, and `ROADMAP.md` have no change.
