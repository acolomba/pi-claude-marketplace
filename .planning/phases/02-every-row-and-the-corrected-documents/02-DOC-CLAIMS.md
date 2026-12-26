# Phase 2: Wrong claims in our documents (PLDG-06)

This list joins the seven lists of the research and the second readings. `EXT/` stands for `extensions/pi-claude-marketplace/`. A script checked that each line below holds the words of its claim at commit `7b93ee6`. The column "True" is the finding of the research or of a second reading, and I did not test it again here. `02-DISAGREEMENTS.md` names what I read again.

Line numbers move after the first edit in a file. So search for the words, and edit a file from its end to its start.

**84 claims at 219 places:** 130 document, 39 decision, 21 code comment, 20 archive, 5 scenario title, 4 user text.

What to do with each kind:

- **document, code comment, user text:** Correct it. A user text also has scenarios, unit tests, and `docs/output-catalog.md` behind it.
- **scenario title:** Correct the title. A row of the ledger may cite the old title, so change both together.
- **decision:** Do not rewrite it. It goes on the list for the maintainer.
- **archive:** The file is a dated report. Leave its text, and add one line at its top: "This report is from <date>. The parity ledger under `docs/parity/` holds the current state." (Open question 3 in `02-RESEARCH.md`.)

Two claims are faults in code and not only in words: HTTP 529, and the alias table. Correct neither in this phase. Their rows name the requirement.

## Claims

### Hook events

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 1 | Pi has no event for the permission dialog; no model denies calls | Our own `ask` dialog is one, pi-mcp-adapter 7.0.1 emits an event before its dialog, and pi-subagents denies calls in its children. | `hook.event.PermissionRequest`, `hook.event.PermissionDenied` | document: `docs/hooks-compatibility.md:165,663,664`; decision: `.planning/PROJECT.md:1280`; archive: `docs/research/parity-gaps/hooks.md:422` |
| 2 | Pi has no render-time hook on assistant messages | `registerMarkdownTransformer` and the awaited `message_update` exist. | `hook.event.MessageDisplay` | document: `docs/hooks-compatibility.md:166,665`; code comment: `EXT/bridges/hooks/timeout.ts:70`; document: `.planning/BACKLOG.md:2012` |
| 3 | `PostToolBatch`: the turn of Pi is not the batch of Claude Code | `turn_end` has every tool result of one model message, which is the batch. | `hook.event.PostToolBatch` | document: `docs/hooks-compatibility.md:167,656` |
| 4 | `FileChanged` waits for a file watcher | True that it is not built. No API is missing. Say "not built yet". | `hook.event.FileChanged` | document: `docs/hooks-compatibility.md:168,654` |
| 5 | Pi shows its folder but sends no event when it changes | The folder never changes in a Pi session. An extension can make a `cd` last and then report it. | `hook.event.CwdChanged` | document: `docs/hooks-compatibility.md:169,655` |
| 6 | `DirectoryAdded` is a Pi gap | Pi has no such command, but an extension can register one. | `hook.event.DirectoryAdded` | document: `docs/hooks-compatibility.md:170,666`; decision: `.planning/PROJECT.md:2807` |
| 7 | `PreModelSwitch` is a Pi gap | `model_select` names the previous model, so the extension can put it back. | `hook.event.PreModelSwitch` | document: `docs/hooks-compatibility.md:172,399,667` |
| 8 | `Elicitation` and `ElicitationResult` wait for changes in pi-mcp-adapter or Pi | The adapter supports elicitation. A proxy needs no change in it, and Pi exports a transport option. | `hook.event.Elicitation`, `hook.event.ElicitationResult` | document: `docs/hooks-compatibility.md:173`; decision: `.planning/PROJECT.md:1282`; archive: `docs/research/claude-hooks-vs-pi-events.md:412,580`; archive: `docs/research/parity-gaps/hooks.md:424,148` |
| 9 | The worktree events wait for `pi-worktrees` | No route needs that package. pi-subagents makes worktrees, and a call takes `cwd`. | `hook.event.WorktreeCreate`, `hook.event.WorktreeRemove` | document: `docs/hooks-compatibility.md:174,670`; decision: `.planning/PROJECT.md:1283`; archive: `docs/research/parity-gaps/hooks.md:435` |
| 10 | `TeammateIdle` needs a new feature in Pi | No team exists, but an extension can build one with public API. | `hook.event.TeammateIdle` | document: `docs/hooks-compatibility.md:175`; decision: `.planning/PROJECT.md:1281` |
| 11 | `ConfigChange` can never apply | Three of its five sources have a Pi file. | `hook.event.ConfigChange` | document: `docs/hooks-compatibility.md:177,674` |
| 12 | `Setup`: Pi has no init-only mode | An extension can add the flag with `registerFlag`. | `hook.event.Setup` | document: `docs/hooks-compatibility.md:178,675` |
| 13 | `InstructionsLoaded` cannot apply, because Pi reads other files | Pi reads `CLAUDE.md` and `AGENTS.md` and gives their paths. | `hook.event.InstructionsLoaded` | document: `docs/hooks-compatibility.md:179,676`; decision: `.planning/PROJECT.md:1288`; archive: `docs/research/claude-hooks-vs-pi-events.md:425` |
| 14 | `Interrupt`: Pi shows only that the user stopped a run | `agent_settled` has `aborted`. Say "not built yet" and link the row. The same for `PreSkillShellCommand` in line 180. | `hook.event.Interrupt`, `hook.event.PreSkillShellCommand` | document: `docs/hooks-compatibility.md:181,180` |
| 15 | Pi has no source for other `Notification` types | Several types have a source: a dialog, a sign-in, the end of a background agent, an elicitation. | `hook.notification.*` | document: `docs/hooks-compatibility.md:662`; archive: `docs/research/parity-gaps/hooks.md:432`; archive: `docs/research/claude-idle-notification.md:107` |

### Hook input

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 16 | `transcript_path` is empty for an unsaved session, a Pi gap | We can write the file. The row must also say that the file of Pi has another form. | `hook.input.*.transcript_path` | document: `docs/hooks-compatibility.md:1398`; code comment: `EXT/bridges/hooks/translation-context.ts:119`; decision: `.planning/PROJECT.md:2795`; archive: `docs/research/parity-gaps/hooks.md:489` |
| 17 | Pi has no prompt id, and no source for four more input fields | The id is a UUID that we can make. The other fields have a source too. | `hook.input.*.prompt_id`, `hook.input.*.scratchpad_dir`, `hook.input.Stop.background_tasks`, `hook.input.Stop.session_crons` | document: `docs/hooks-compatibility.md:369`; archive: `docs/research/parity-gaps/hooks.md:436` |
| 18 | The levels `off` and `minimal` have no Claude level | Pi sends `low` at `minimal`. At `off` the default of the model applies, so `${CLAUDE_EFFORT}` in a skill is wrong at `off`: it reads `low`. | `hook.input.*.effort`, `hook.env.CLAUDE_EFFORT`, `skill.variable.CLAUDE_EFFORT` | document: `docs/hooks-compatibility.md:1402,1543`; document: `docs/env-vars.md:147`; code comment: `EXT/domain/argument-substitution.ts:300`; decision: `.planning/PROJECT.md:3007` |
| 19 | Pi does not show where a price comes from | `models.json` and the model registry show it. | `hook.input.PostModelSwitch.pricing` | document: `docs/hooks-compatibility.md:369`; code comment: `EXT/bridges/hooks/payloads/post-model-switch.ts:40`; decision: `.planning/PROJECT.md:3118` |
| 20 | `expansion_type` is always `slash_command`, because Pi has no command for an MCP prompt | pi-mcp-adapter registers a command for each prompt. | `hook.input.UserPromptExpansion.expansion_type`, `mcp.behavior.prompts-as-commands` | document: `docs/hooks-compatibility.md:296`; code comment: `EXT/bridges/hooks/payloads/user-prompt-expansion.ts:45`; document: `.planning/BACKLOG.md:5617`; decision: `.planning/PROJECT.md:3010`; archive: `docs/research/parity-gaps/hooks.md:274` |
| 21 | `auto` as the source of a model switch never occurs | Pi itself chooses a model after the first sign-in. | `hook.input.PostModelSwitch.source` | document: `docs/hooks-compatibility.md:340`; decision: `.planning/PROJECT.md:3119` |
| 22 | The `Agent` response has no `usage`, and a background start has no `agentId` | pi-subagents 0.91.0 reports the usage of a finished child, and we can give the child an id. | `hook.input.PostToolUse.tool_response.Agent.usage`, `hook.input.PostToolUse.tool_response.Agent.agentId` | document: `docs/hooks-compatibility.md:433,526`; document: `.planning/BACKLOG.md:5901`; decision: `.planning/PROJECT.md:3123` |
| 23 | Bash streams that Pi joins are a loss | Claude Code joins them too. | none | scenario title: `features/hook/tool-use.feature:1932`; document: `.planning/BACKLOG.md:5423,5433`; decision: `.planning/PROJECT.md:488` |
| 24 | Pi gives no start mark without hook time | `tool_execution_end` with `message_end` gives the exact time. | `hook.input.PostToolUse.duration_ms` | decision: `.planning/PROJECT.md:3004` |
| 25 | Pi reports no such error for the reasons of a failed turn | Pi passes on the texts for two of the four reasons. | `hook.input.StopFailure.error` | code comment: `EXT/bridges/hooks/payloads/stop-failure.ts:92`; decision: `.planning/PROJECT.md:2912` |
| 26 | HTTP 529 gives `overloaded` | The docs of Claude Code say `server_error`. This is a bug in code and in a scenario, not only a text: it belongs to the requirement of the row. | `hook.input.StopFailure.error` | code comment: `EXT/bridges/hooks/payloads/stop-failure.ts:116`; scenario title: `features/hook/stop-failure.feature:52,79`; decision: `.planning/PROJECT.md:2915` |

### Hook output

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 27 | `defer` is a Pi gap | Pi can end the run at the call and take the call up again. | `hook.output.PreToolUse.permissionDecision.defer` | document: `docs/hooks-compatibility.md:1425`; code comment: `EXT/bridges/hooks/wire-protocol.ts:42,319`; decision: `.planning/PROJECT.md:2799` |
| 28 | `statusMessage`: Pi has no spinner | `ctx.ui.setWorkingMessage` and `ctx.ui.setStatus` exist. | `hook.handler.command.statusMessage` | document: `docs/hooks-compatibility.md:1350` |
| 29 | Pi has no surface for `terminalSequence` | `setFooter` and `setWidget` receive the TUI. A trial must prove it (PHIO-06). | `hook.output.*.terminalSequence` | document: `docs/hooks-compatibility.md:1708` |
| 30 | Only `SessionStart` has `sessionTitle`; `reloadSkills` and the rest have no way | `UserPromptSubmit` has it too, and Pi has an API for each field. | `hook.output.SessionStart.*`, `hook.output.UserPromptSubmit.sessionTitle` | document: `docs/hooks-compatibility.md:1431,1709`; archive: `docs/research/parity-gaps/hooks.md:430` |
| 31 | The missing-script text holds for `Stop` and `UserPromptSubmit` | The code has `SubagentStop` too, and the code is right. | `hook.behavior.missing-script-does-not-block-a-subagent` | document: `docs/hooks-compatibility.md:1415,1518` |
| 32 | Pi cannot end a turn from `tool_result` | `ctx.abort()` ends it. Pi then shows the run as aborted. | `hook.output.PostToolUse.continue`, `hook.handler.prompt.continueOnBlock` | document: `docs/hooks-compatibility.md:997`; decision: `.planning/PROJECT.md:3171` |
| 33 | The answer of an `async` hook cannot join a running turn, and comes at the next model call | Pi can add it to a running turn. Today it comes with the next prompt, as line 268 says. | `hook.handler.command.async` | document: `docs/hooks-compatibility.md:1348`; code comment: `EXT/bridges/hooks/async-rewake/registry.ts:706`; decision: `.planning/PROJECT.md:2969` |
| 34 | Pi gives no result event for a refused call | `tool_execution_end` fires, with no run time. | `hook.event.PostToolUseFailure` | document: `docs/skills-commands-compatibility.md:196`; document: `docs/hooks-compatibility.md:37` |

### Hook types

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 35 | A shell path works for `shell` | `powershell` on macOS and Linux names a program that is not there, and Windows gets `cmd.exe`. | `hook.handler.command.shell.path`, `hook.handler.command.shell.powershell` | document: `docs/hooks-compatibility.md:1346` |
| 36 | An agent hook on `SubagentStop` cannot run in any session | The child can run it. D-FCH-05 (`:3211`) would change too. | `hook.type.agent` | document: `docs/hooks-compatibility.md:1083`; code comment: `EXT/domain/components/hooks/handler-types.ts:58`; decision: `.planning/PROJECT.md:3179` |
| 37 | Under the built-in MCP, no way to call an MCP tool from a hook | Pi has no ready call. Our own connection code can send it. | `hook.type.mcp_tool.builtin-mcp` | document: `docs/hooks-compatibility.md:1296`; document: `docs/mcp-compatibility.md:789`; decision: `.planning/PROJECT.md:3180`; archive: `docs/research/claude-mcp-tool-hooks.md:3,62`; archive: `docs/research/claude-hook-config-syntax.md:523` |
| 38 | The error text and the cancel of an MCP tool hook are lost | True for the event of the adapter only. A relay gives both. | `hook.behavior.mcp-tool-error-text`, `hook.behavior.mcp-tool-stops-at-the-timeout` | decision: `.planning/PROJECT.md:3182`; archive: `docs/research/claude-mcp-tool-hooks.md:524,535` |

### Matchers

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 39 | Write `Grep(...)` as `Read(...)`, and `Edit(...)` covers `write` | The 2.1.358 docs give each tool its own rule. | `hook.if.Grep`, `hook.if.Glob`, `hook.if.Write` | document: `docs/hooks-compatibility.md:738,743,744` |

### Hook environment

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 40 | Bash commands cannot get three variables, a Pi gap | An extension can change `event.input.command`, and `spawnHook` of the bash tool sets the variables. | `hook.behavior.bash-tool-gets-the-session-variables` | document: `docs/env-vars.md:50,74,75,76,223,391`; document: `docs/hooks-compatibility.md:1540`; document: `.planning/BACKLOG.md:4886,4890`; decision: `.planning/PROJECT.md:3112` |
| 41 | `CLAUDE_ENV_FILE` has no effect, because Pi does not read the file back | True today, and no gap: the same two routes can read it. | `hook.env.CLAUDE_ENV_FILE` | document: `docs/env-vars.md:46,144,257`; document: `docs/hooks-compatibility.md:1545` |
| 42 | The two `headersHelper` variables are for the adapter to set | We can write them into the `env` of the entry. | `mcp.field.headersHelper` | document: `docs/env-vars.md:390` |
| 43 | Claude Code fills `${tool_input.*}` in `command` and `args` | The 2.1.358 docs give it only for the `input` of an `mcp_tool` hook, which we support. | `hook.handler.mcp_tool.input` | document: `docs/hooks-compatibility.md:1546` |

### Skills

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 44 | Pi gives no event between the calls of one message, so hooks and limits of a skill start late | The `tool_call` of the read is such an event. | `skill.behavior.hooks-start-with-the-skill` | code comment: `EXT/edge/skill-read.ts:84`; document: `docs/hooks-compatibility.md:1645`; document: `docs/skills-commands-compatibility.md:205,442`; decision: `.planning/PROJECT.md:3157` |
| 45 | Pi cannot hide its own menu row | Our own menu code can remove such a row in the terminal. | `skill.behavior.user-invocable-hides-the-menu-item` | document: `docs/skills-commands-compatibility.md:400`; decision: `.planning/PROJECT.md:3150` |
| 46 | The path of the model to a skill waits for a hook in Pi | `pi.registerTool` is enough for a `Skill` tool. | `skill.behavior.start-by-the-model` | document: `.planning/BACKLOG.md:4638`; decision: `.planning/PROJECT.md:3191` |
| 47 | Nobody can tell whether an agent sets an effort | The main session can, because we write the agent file. | `skill.behavior.effort-reaches-a-child` | document: `.planning/BACKLOG.md:5961` |

### Agents

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 48 | The alias table is current | `opus` and `sonnet` moved to 5.6 in Claude Code 2.1.354. This is a change of code: it belongs to the requirement of the row. | `frontmatter.agent.model` | code comment: `EXT/domain/claude-model.ts:28`; decision: `.planning/PROJECT.md:2768,2991` |
| 49 | pi-subagents cannot express "no tools" | An empty `tools:` gives the child no tools. Line 1152 is the text of a refusal that a user sees. | `agent.behavior.empty-tool-list` | code comment: `EXT/bridges/agents/convert.ts:1124`; user text: `EXT/bridges/agents/convert.ts:1152` |
| 50 | `maxTurns` and `memory: local` are gaps of pi-subagents | Our own code in the child can count turns, and a `user` path can hold a key for the project. | `frontmatter.agent.maxTurns`, `frontmatter.agent.memory.local` | document: `docs/agents-compatibility.md:90,91`; decision: `.planning/PROJECT.md:3186,3187` |
| 51 | Folders, limits, and text of the notes are a gap of pi-subagents | Our own code in the child can carry them. | `frontmatter.agent.memory` | document: `docs/agents-compatibility.md:45,47,48` |
| 52 | A project with changes is the obstacle to `isolation` | Only for the worktree of pi-subagents. A call also takes `cwd`. | `frontmatter.agent.isolation` | decision: `.planning/PROJECT.md:3188` |
| 53 | Three settings have no effect, and the runs used pi-subagents 0.89.2 | The page leaves out `omitClaudeMd`, `autoCompactWindow`, `experimental.cacheTtl`, and `color`. The floor is 0.91.0. | `frontmatter.agent.omitClaudeMd`, `frontmatter.agent.autoCompactWindow`, `frontmatter.agent.experimental.cacheTtl`, `frontmatter.agent.color` | document: `docs/agents-compatibility.md:3,7` |
| 54 | `advertise: true` puts the agent in the list of the model | pi-subagents 0.91.0 does not read the field. | `agent.behavior.model-sees-the-agents` | decision: `.planning/PROJECT.md:2775` |
| 55 | The note table names each ignored field | `observeToolResults` is missing in it. | `frontmatter.agent.observeToolResults` | code comment: `EXT/bridges/agents/convert.ts:1208` |
| 56 | `AskUserQuestion` is a grant that an agent loses | Claude Code gives this tool to no subagent. | `agent.tool.AskUserQuestion` | document: `.planning/BACKLOG.md:5752` |

### MCP

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 57 | `headersHelper` has no counterpart, because `requestHeadersCommand` has another contract | Both read one JSON object from stdout. The adapter can carry it with a wrapper. | `mcp.field.headersHelper` | document: `docs/mcp-compatibility.md:353` |
| 58 | The adapter has no rule for each tool | It has `excludeTools` and `approveTools`, with names and patterns. | `mcp.field.toolPermissions`, `mcp.field.tools.permission_policy` | document: `docs/mcp-compatibility.md:366` |
| 59 | Claude Code announces `elicitation: {}` | Since 2.1.287 it announces `form` and `url` to a configured server. | `mcp.field.bareElicitationCapability` | document: `docs/mcp-compatibility.md:163` |
| 60 | Claude Code supports `oauth.xaa` | The changelog lists it as removed. Such a server uses the normal sign-in. | `mcp.field.oauth.xaa` | document: `docs/mcp-compatibility.md:354` |
| 61 | Pi gives no connection state for a server of the built-in MCP | `pi.getPendingNamespaces()` gives it, with the reason. | `mcp.behavior.failed-server-is-named` | document: `docs/mcp-compatibility.md:786,704`; code comment: `EXT/platform/mcp-builtin-status.ts:9`; decision: `.planning/PROJECT.md:2836` |
| 62 | Nothing closes the gap that a timeout starts again on progress | A hidden tool of ours closes it under both programs. | `mcp.field.timeout` | document: `docs/mcp-compatibility.md:780,741`; decision: `.planning/PROJECT.md:2833` |
| 63 | `anthropic/alwaysLoad` on a tool is a Pi gap | We can read the mark and load the tool. | `mcp.meta.alwaysLoad` | document: `docs/mcp-compatibility.md:93,102,746` |
| 64 | Only the user can turn on `tool_search` | An extension can, with `pi.setActiveTools()`. | `env.var.ENABLE_TOOL_SEARCH` | document: `docs/mcp-compatibility.md:740` |
| 65 | An empty value for an unset `${NAME}` is a Pi gap | We can write the entry so that the text stays. | `mcp.behavior.variables-in-fields` | document: `docs/mcp-compatibility.md:762` |
| 66 | `directTools` takes `true` or `"search"` | It also takes `false` and a list of names. | `mcp.field.alwaysLoad` | document: `docs/mcp-compatibility.md:100` |
| 67 | A subagent of an agent cannot start another one, and a depth key would override the user | pi-subagents takes the smaller number, so such a key can only lower the depth. | `agent.behavior.agents-start-agents` | document: `docs/mcp-compatibility.md:795`; decision: `.planning/PROJECT.md:3016` |

### Workflows

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 68 | `args` of a typed command is a Pi gap | Our own command or our lines can change it. | `workflow.behavior.args-from-a-typed-command` | document: `docs/workflows-compatibility.md:123`; decision: `.planning/PROJECT.md:2746` |
| 69 | The engine keeps the tool list of an agent only with `builtin:codemode` | From engine 3.19.1 it keeps a `tools` list with no setting. It never reads `excludeTools`, so the note for an agent with only `disallowedTools` promises something wrong. | `workflow.behavior.tool-list-of-the-agent-type` | document: `docs/workflows-compatibility.md:125,219`; code comment: `EXT/orchestrators/plugin/discover-names.ts:91`; user text: `EXT/orchestrators/plugin/discover-names.ts:175`; document: `.planning/BACKLOG.md:5521`; archive: `docs/prd/parity-gaps-prd.md:937` |
| 70 | `agent()` throws in two cases in Claude Code | It throws in five more: tries without a valid object, silent tries, the token target, 1,000 agents, and a contradictory schema. | `workflow.behavior.failed-agent-gives-null` | document: `docs/workflows-compatibility.md:143` |
| 71 | Pi gives no hook before a run | The `tool_call` event covers the run that the model starts, and a command of ours covers the typed one. | `workflow.behavior.approval-of-a-start-by-the-model`, `workflow.behavior.approval-of-a-typed-start` | document: `docs/workflows-compatibility.md:205,207`; document: `.planning/BACKLOG.md:4659`; decision: `.planning/PROJECT.md:2745` |
| 72 | The built-in MCP cannot load in an agent of a workflow | The engine refuses only the name. A small file of ours loads it. | `workflow.behavior.mcp-tools-in-agents` | document: `docs/workflows-compatibility.md:220` |
| 73 | No setting restores the hooks or skills of a plugin in an agent of a workflow | `providerMiddlewareExtensions` can load a small file of ours. The advice not to list our whole extension stays right. | `workflow.behavior.plugin-hooks-in-agents` | document: `docs/workflows-compatibility.md:245,221`; decision: `.planning/PROJECT.md:3024` |
| 74 | A project file can set `persistAgentSessions` | True for 3.15.0. Version 3.19.1 ignores it there. | none | document: `docs/workflows-compatibility.md:241` |
| 75 | Two scripts with one name make the install fail | The last script is installed, as line 199 says. | `workflow.behavior.two-scripts-with-one-name` | document: `docs/workflows-compatibility.md:374` |
| 76 | An agent with `model: inherit` runs on the model of the session | The scenario has only one model, so it cannot show that. The engine uses the default model of Pi. | `workflow.agent.model` | scenario title: `features/workflow/agent-steps.feature:17`; document: `docs/mcp-compatibility.md:438` |
| 77 | The install note says that the engine will refuse to load the script | The engine loads the script and refuses it when it runs. | `workflow.behavior.meta-that-breaks-a-rule` | document: `.planning/BACKLOG.md:4648`; code comment: `EXT/orchestrators/plugin/install-outcome.ts:1709`; code comment: `EXT/orchestrators/plugin/staging-diagnostics.ts:92`; user text: `EXT/bridges/workflows/discover.ts:170,188`; document: `docs/output-catalog.md:3635`; scenario title: `features/workflow/refusals.feature:24` |

### Plugin system

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 78 | Out of Scope lists parts that work | SSH sources, hosted `marketplace.json`, the interactive browser, and the update at the start of a session all work. | `marketplace.source.*`, `setting.key.autoUpdate` | document: `.planning/PROJECT.md:2344,2352,2354` |
| 79 | Our use of the defaults of `userConfig` is more than Claude Code does | True for hooks only, which get saved values only (run with 2.1.358). Since 2.1.334 skills and agents get the default too, and MCP and language servers always did. | `plugin.behavior.options-in-skill-command-and-agent-text` | document: `.planning/BACKLOG.md:1395`, `docs/env-vars.md:304`; code comment: `EXT/domain/user-config.ts:12-14,72-74`; decision: `.planning/PROJECT.md:3039` |
| 80 | CORE-09 is open | It works since D-RG2-03. | `marketplace.entry.strict.false` | archive: `docs/prd/parity-gaps-prd.md:853` |
| 81 | Pi needs a fixed sentence replaced for an output style | `systemPromptOptions.customPrompt` and `sections` exist. | `frontmatter.style.force-for-plugin`, `frontmatter.style.keep-coding-instructions`, `manifest.plugin.outputStyles` | document: `.planning/BACKLOG.md:5733` |

### Tools of the project

| # | Says | True | Ledger rows | Places |
| --- | --- | --- | --- | --- |
| 82 | The skill links `plugins-reference` and does not name the types of the SDK as evidence | The page moved, and the SDK types are the best source for hook fields. | none | document: `.agents/skills/claude-code-compat-research/SKILL.md:38` |
| 83 | The list of hook events is of version 2.1.348 | It also holds for 2.1.358. | `hook.event.*` | code comment: `EXT/domain/components/hooks/claude-hook-events.ts:4` |
| 84 | The registry of required child extensions is not documented | pi-subagents 0.91.0 documents it and exports `registerRequiredChildExtensions`. | none | document: `.planning/codebase/STACK.md:37`; document: `.planning/codebase/ARCHITECTURE.md:168`; code comment: `EXT/platform/required-child-extensions.ts:11` |

## Every other line that names a gap

Success criterion 4 says that each gap that a document names is a gap row of the ledger. Our compatibility pages use the word "gap" for Pi or a companion on 115 lines. The list above covers 33 of them. After the second readings, the ledger has no `gap` row, and only three limits rest on a gap (N-32, T-02, AF-27). So each of the other 82 lines needs the same treatment: find its row in `02-ROWS.json`, and when the row is not a gap, write "not built" with the reason, and not "Pi gap".

| Page | Lines with the word | Lines not in the list above |
| --- | --- | --- |
| `docs/hooks-compatibility.md` | 34 | 7, 159, 200, 228, 319, 332, 333, 350, 361, 499, 563, 571, 572, 596, 637, 698, 719, 721, 723, 1400, 1401, 1406, 1442, 1459, 1542 |
| `docs/env-vars.md` | 6 | none |
| `docs/mcp-compatibility.md` | 37 | 463, 534, 722, 726, 727, 729, 730, 731, 732, 733, 738, 739, 742, 745, 752, 758, 763, 764, 765, 766, 768, 776, 777, 778, 779, 781, 782, 783, 784, 785 |
| `docs/workflows-compatibility.md` | 5 | 124 |
| `docs/skills-commands-compatibility.md` | 25 | 7, 68, 80, 108, 194, 296, 297, 406, 432, 454, 469, 472, 474, 476, 492, 493, 495, 499, 500, 501, 502, 509, 585 |
| `docs/agents-compatibility.md` | 8 | 46, 50, 51 |

The word also stands in 11 lines of code comments: `EXT/edge/typed-refusal.ts:7`, `EXT/edge/handlers/plugin/reload.ts:10`, `EXT/orchestrators/github-transport.ts:96`, `EXT/bridges/agents/skill-preload.ts:11`, `EXT/bridges/agents/target-check.ts:8`, `EXT/bridges/hooks/model-resume.ts:20`, `EXT/bridges/hooks/translation-context.ts:119`, `EXT/bridges/hooks/payloads/session-end.ts:14`, `EXT/bridges/hooks/event-adapters.ts:690`, `EXT/domain/plugin-resolver.ts:1024`, `EXT/domain/name.ts:741`.

## Claims that are right already

- `.planning/PROJECT.md:2348`, `:2349`, and `:2356` hold the decisions of the milestone now. The lists of the research name older text there.
- `docs/mcp-compatibility.md:145`, `:162`, `:166`, `:337`, `:355`, and `:738` are right (`02-GAP-REVIEW-MCP.md`).
- STACK.md 3.1 also checks sentences of `docs/prd/parity-gaps-prd.md`, sections 8.1 to 8.4. That file is an archive.

## Faults in the research files

`.planning/research/` is an archive. Do not correct it, and do not copy these lines into a row: `FEATURES-HOOKS.md:103`, `:113`, `:119`, `:142`, `:152`, `:156`, `:158`, `:171`, `:181`, `:229`, `:248`, `:305`, `:338`, `:364`, `:405`, `:408`, `:462`, `:463`, `:637-641`, `:736`, `:774`; `FEATURES-CONTAINER.md:104`, `:115`, `:219`, `:333`, `:345`, `:358`, `:395`, `:401`, `:422`, `:424`, `:428`, `:429`, `:431`, `:440`, `:476`, `:496`; `FEATURES-SKILLS-AGENTS.md:236`, `:276`; `STACK.md:160`, `:168-169`, `:246`, `:253`, `:262`, `:276`, `:288`, `:371`, `:417-419`, `:421`. The three `02-GAP-REVIEW-*.md` files say why.
