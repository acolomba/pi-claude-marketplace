# Phase 2: What waits for the maintainer

This is the one list of everything in the parity ledger that waits for you. Each section starts with what you have to do. "Q" numbers are the questions in `tmp/parity-ledger-questionable-decisions.md`, which is not in git.

The parity gate accepts a decision as a reason only when the row of the decision in `.planning/PROJECT.md` says that you made, reviewed, or confirmed it (D-CPL1-03). Until then a row is `open` with PLDG-09 (D-CPL2-12), or its limit names PLDG-09 or PLDG-07. The verdicts below come from a run of the gate's own check over the decision IDs.

## Answers of 2026-12-27

You answered a part of this list. The sections below stay as they were written, so read them with these answers:

- **Not applicable (Q1):** yes. The 119 rows have that state now (D-CPL-07).
- **Features that Pi lacks (Q4):** not built. The 40 rows and 2 limits of PHEV-16 are deferred (D-CPL-06), and later phases follow the same rule.
- **`CLAUDE_CODE_SUBAGENT_MODEL` (Q23, Q26):** its two limits stay (D-CPL-09).
- **To follow Claude Code (Q13):** a project turns off a plugin of the user (PCMD-07), `allowedMcpServers` and `deniedMcpServers` of the user count (PMCP-14), `update` waits for a new version (PMNF-07), and a `SubagentStop` hook may take longer than one second (PHRN-15).
- **Models of agents (Q20, Q21):** the rule of D-CPL-08 replaces the one that this list describes.

Everything else still waits for you.

## Declines that need a yes or a no

**To do:** say yes or no to each row. With a yes, the row becomes `declined`. With a no, it gets a requirement.

| Row | Ledger id | Decision | Why the gate refuses it | What it says |
| --- | --- | --- | --- | --- |
| X-10 | `cli.behavior.local-scope` | SC-1 | names nobody | We have two scopes and not the third one of Claude Code. |
| HF-44 | `hook.behavior.mcp-tool-second-try` | D-RG14-05 | waits for your review | A hook does not call an MCP tool a second time, because the first call may have run. |
| EN-10 | `hook.env.CLAUDE_CODE_SESSION_ATTENDED` | D-RG1-01 | waits for your review | A hook does not get this variable. |
| IN-16 | `skill.behavior.line-from-another-extension` | D-CF2-05 | made by an agent | A line that another extension sends does not start a skill as a typed line does. |
| P-32 | `mcp.behavior.project-server-starts-without-a-question` | D-CF6-03 | made by an agent | pi-mcp-adapter asks before a project starts a server, and we do not answer for the user. This row works now, with this limit. |
| W-06 | `workflow.behavior.meta-that-breaks-a-rule` | D-CF7-04 | made by an agent | A script with a wrong `meta` installs with a note. Claude Code does not load it. |
| W-07 | `workflow.behavior.clock-and-random-numbers` | D-CF7-03 | made by an agent | A script that reads the clock is refused at install. In Claude Code it fails when it runs. |
| W-53 | `workflow.behavior.linked-script` | D-14 | no such row in PROJECT.md | A workflow script that is a symbolic link is not installed. |
| G-32 | `plugin.behavior.plugin-in-a-skills-folder` | none | stands under Out of Scope with no ID | A plugin that lies in a skills folder of Claude Code is not loaded. |

These nine are question Q7.

## Rows that can end without work

**To do:** give one general answer to each of the three groups, and name the rows that you want treated in another way. The note of each row gives its reason after the word "Proposed".

**Not applicable (119 rows, question Q1).** The capability has no meaning for a plugin on Pi. The ledger has a state for it, and that state needs one decision of yours.

- agents (11): `agent.behavior.built-in-names-of-claude-code`, `agent.tool.AskUserQuestion`, `agent.tool.Workflow`, `frontmatter.agent.hooks`, `frontmatter.agent.initialPrompt`, `frontmatter.agent.mcpServers`, `frontmatter.agent.observeSubagents`, `frontmatter.agent.observeToolResults`, `frontmatter.agent.observer`, `frontmatter.agent.observerMessage`, `frontmatter.agent.permissionMode`
- commands (9): `cli.behavior.reload-plugins-force`, `cli.plugin.eval`, `cli.plugin.eval.init`, `cli.plugin.install.yes`, `cli.plugin.prune.yes`, `cli.plugin.restore-set-aside`, `cli.plugin.test`, `cli.plugin.uninstall.yes`, `cli.plugin.update.yes`
- hook-handlers (7): `hook.env.CLAUDE_CODE_BRIDGE_SESSION_ID`, `hook.env.CLAUDE_CODE_DISABLE_PERMISSION_PROMPT_NOTIFY_HOOKS`, `hook.env.CLAUDE_CODE_ENTRYPOINT`, `hook.env.CLAUDE_CODE_MESSAGING_SOCKET`, `hook.env.CLAUDE_CODE_MESSAGING_TOKEN`, `hook.env.CLAUDE_CODE_PROPAGATE_TRACEPARENT`, `hook.env.CLAUDE_CODE_REMOTE`
- hook-input (1): `hook.input.SessionStart.agent_type`
- hook-output (3): `hook.output.Notification.additionalContext`, `hook.output.PreToolUse.permissionDisplay`, `hook.output.Setup.additionalContext`
- hook-running (1): `hook.behavior.hooks-of-user-settings`
- hook-tool-names (20): `hook.tool.Artifact`, `hook.tool.ClaudeDesign`, `hook.tool.CodeHost`, `hook.tool.EndConversation`, `hook.tool.ListConnectors`, `hook.tool.ListPlugins`, `hook.tool.ListSkills`, `hook.tool.OfferChromeSetup`, `hook.tool.Projects`, `hook.tool.RemoteTrigger`, `hook.tool.SearchMcpRegistry`, `hook.tool.SearchPlugins`, `hook.tool.SearchSkills`, `hook.tool.SendFeedback`, `hook.tool.ShareOnboardingGuide`, `hook.tool.ShowOnboardingRolePicker`, `hook.tool.SuggestConnectors`, `hook.tool.SuggestPluginInstall`, `hook.tool.SuggestSkills`, `hook.tool.propose_skills`
- manifest (11): `manifest.command.allowedTools`, `manifest.plugin.$schema`, `manifest.plugin.documentationUrl`, `manifest.plugin.experimental.evals`, `manifest.plugin.icon`, `manifest.plugin.metadata`, `manifest.plugin.network`, `manifest.plugin.privacyPolicyUrl`, `manifest.plugin.supportUrl`, `manifest.plugin.termsOfServiceUrl`, `manifest.plugin.types`
- marketplaces (13): `marketplace.behavior.marketplace-from-npm`, `marketplace.behavior.marketplace-on-claude-ai`, `marketplace.entry.metadata`, `marketplace.field.$schema`, `marketplace.source.git.skipLfs`, `marketplace.source.github.skipLfs`, `marketplace.source.hostPattern.hostPattern`, `marketplace.source.hostPattern.source`, `marketplace.source.pathPattern.pathPattern`, `marketplace.source.pathPattern.source`, `marketplace.source.skills-dir.source`, `marketplace.source.unsupported.error`, `marketplace.source.unsupported.source`
- mcp-servers (1): `mcp.behavior.server-types-of-anthropic-hosts`
- plugin-components (1): `plugin.behavior.dependency-with-a-command-source`
- settings-and-variables (26): `env.var.CLAUDE_CODE_DISABLE_BUNDLED_SKILLS`, `env.var.CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL`, `env.var.CLAUDE_CODE_FORK_SUBAGENT`, `env.var.CLAUDE_CODE_MCP_TOOL_DISCOVERY`, `env.var.ENABLE_CLAUDEAI_MCP_SERVERS`, `env.var.MCP_CLIENT_SECRET`, `env.var.MCP_DISCOVERY_CACHE`, `env.var.MCP_DISCOVERY_CACHE_MAX_STALE_S`, `env.var.MCP_DISCOVERY_CACHE_STRIKES`, `env.var.MCP_DISCOVERY_CACHE_TTL_S`, `setting.key.allowAllClaudeAiMcps`, `setting.key.allowClaudeInChromeWithManagedMcp`, `setting.key.desktopMcpServersListScope`, `setting.key.disableBundledSkills`, `setting.key.disableClaudeAiConnectors`, `setting.key.disabledMcpjsonServers`, `setting.key.enableAllProjectMcpServers`, `setting.key.enabledMcpjsonServers`, `setting.key.managedMcpServers`, `setting.key.sandbox`, `setting.key.statusLine`, `setting.key.syncClaudeAiPlugins`, `setting.key.syncClaudeAiSkills`, `setting.key.ultracode`, `setting.key.workflowKeywordTriggerEnabled`, `setting.key.workflowSizeGuideline`
- skill-and-command-fields (11): `frontmatter.command.allowed-tools`, `frontmatter.command.compatibility`, `frontmatter.command.hooks`, `frontmatter.command.license`, `frontmatter.command.metadata`, `frontmatter.command.paths`, `frontmatter.skill.allowed-tools`, `frontmatter.skill.compatibility`, `frontmatter.skill.license`, `frontmatter.skill.metadata`, `frontmatter.skill.paths`
- skills (3): `skill.behavior.rules-in-user-settings`, `skill.behavior.scheduled-task-starts-a-skill`, `skill.behavior.skill-doctor`
- workflows (1): `workflow.meta.model`

**Declined (24 rows, questions Q7, Q9, and Q13).** Eight of them stand in the table above. The others are advice against building, with no decision behind it.

- commands (1): `cli.behavior.local-scope`
- hook-handlers (2): `hook.behavior.mcp-tool-second-try`, `hook.env.CLAUDE_CODE_SESSION_ATTENDED`
- hook-running (1): `hook.behavior.hooks-screen`
- hook-tool-names (1): `hook.notification.auth_storage_failure`
- manifest (2): `manifest.plugin.syntaxHighlighting`, `manifest.settings.subagentStatusLine`
- plugin-components (1): `plugin.behavior.plugin-in-a-skills-folder`
- settings-and-variables (11): `env.var.CLAUDE_CODE_ENABLE_BACKGROUND_PLUGIN_REFRESH`, `env.var.CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`, `env.var.CLAUDE_CODE_MAX_MCP_DESCRIPTION_LENGTH`, `env.var.CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, `env.var.CLAUDE_CODE_MCP_STARTUP_WAIT_MS`, `env.var.MCP_CONNECTION_NONBLOCKING`, `env.var.MCP_CONNECT_TIMEOUT_MS`, `env.var.MCP_REMOTE_SERVER_CONNECTION_BATCH_SIZE`, `env.var.MCP_SERVER_CONNECTION_BATCH_SIZE`, `setting.key.allowedMcpServers`, `setting.key.deniedMcpServers`
- skills (1): `skill.behavior.line-from-another-extension`
- workflows (4): `workflow.behavior.clock-and-random-numbers`, `workflow.behavior.items-in-one-call`, `workflow.behavior.linked-script`, `workflow.behavior.meta-that-breaks-a-rule`

**Deferred (32 rows, question Q9).** The capability can be built, and the advice is to wait.

- agents (1): `frontmatter.agent.color`
- hook-handlers (4): `hook.env.CLAUDE_CODE_BASH_EDIT_DIFF`, `hook.env.CLAUDE_CODE_DISABLE_DEFERRED_TOOL_RESUME`, `hook.env.CLAUDE_CODE_DROP_UNAVAILABLE_DEFERRED_TOOL`, `hook.env.CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY`
- hook-tool-names (1): `hook.notification.auth_success`
- plugin-components (1): `plugin.behavior.channel-answers-a-permission-question`
- settings-and-variables (21): `env.var.ANTHROPIC_DEFAULT_FABLE_MODEL`, `env.var.ANTHROPIC_DEFAULT_HAIKU_MODEL`, `env.var.ANTHROPIC_DEFAULT_OPUS_MODEL`, `env.var.ANTHROPIC_DEFAULT_SONNET_MODEL`, `env.var.CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS`, `env.var.CLAUDE_AUTO_BACKGROUND_TASKS`, `env.var.CLAUDE_CODE_DISABLE_FILE_MENTIONS`, `env.var.CLAUDE_CODE_DISABLE_LEGACY_MODEL_REMAP`, `env.var.CLAUDE_CODE_DISABLE_MCP_TASK_BACKGROUND`, `env.var.CLAUDE_CODE_SUBAGENT_EFFORT`, `env.var.CLAUDE_CODE_SUBAGENT_MODEL_FORCE`, `env.var.CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS`, `env.var.MAX_STRUCTURED_OUTPUT_RETRIES`, `env.var.MCP_PROTOCOL_NEGOTIATION`, `env.var.MCP_SDK_GENERATION`, `setting.key.additionalMarketplaces`, `setting.key.autoMemoryEnabled`, `setting.key.availableModels`, `setting.key.bashEditDiffEnabled`, `setting.key.env`, `setting.key.maxEffortLevel`
- workflows (4): `workflow.agent.bashCommandClamp`, `workflow.agent.stallMs`, `workflow.global.workflow.scriptPath`, `workflow.meta.title`

The rows that name PHEV-16 (40, and 2 limits) wait for question Q4: whether the extension builds features that Pi lacks, such as `/add-dir`, so that their hooks can run.

## Limits that need a yes or a no

**To do:** say for each line whether the difference may stay. With a yes, the limit names your decision. With a no, it gets a requirement. 83 limits in 65 rows wait here. A line without a decision has never been decided. A line that ends with a question number stands in the question file too.

| The difference | Rows | Decision that the gate refuses |
| --- | --- | --- |
| The extension turns no agent notes off for `CLAUDE_CODE_DISABLE_AUTO_MEMORY`. | `frontmatter.agent.memory` | D-RG15-01 |
| With no provider that offers its model, an agent runs on the model of the conversation, after one warning, and in Claude Code it fails. | `frontmatter.agent.model` | D-CPL4-05 |
| Agents start agents down to two levels, and Claude Code goes to three. | `agent.behavior.agents-start-agents` | none that the gate refuses. D-PG7-10 decides it, and its reason is wrong (see below). |
| A web address counts as a catalog file only with `https://` and an end in `.json`. | `cli.plugin.marketplace.add`, `marketplace.source.url.url`, `marketplace.behavior.hosted-catalog` | D-PL5-04, D-PL5-36, D-SG-17 |
| `marketplace remove` keeps a plugin that another plugin needs, or refuses. | `cli.plugin.marketplace.remove` | none |
| `marketplace remove` with a scope also uninstalls the plugins of that scope while the other scope still has the marketplace. | `cli.plugin.marketplace.remove.scope` | D-MF-04 |
| `prune` and `uninstall --prune` ask nothing before they remove. | `cli.plugin.prune`, `cli.plugin.uninstall.prune` | D-12-01 |
| `uninstall` takes the project's copy first, and refuses while another plugin needs the plugin. | `cli.plugin.uninstall` | none for the first part, D-MF-03 for the second |
| Installed plugins go on working when their marketplace takes a reserved name. | `marketplace.behavior.reserved-names` | D-PL5-28, APL-D1 |
| A plugin that depends on a plugin of another marketplace through `plugin.json` does not install at all. | `marketplace.field.allowCrossMarketplaceDependenciesOn`, `plugin.behavior.dependency-in-another-marketplace` | none |
| A plain load installs, adds, and changes nothing. | `plugin.behavior.missing-dependencies-are-installed`, `setting.key.enabledPlugins`, `setting.key.extraKnownMarketplaces` | APL-D1 |
| A project cannot turn off a plugin of the user (Q13), and `enable` and `disable` with `--scope project` do nothing for such a plugin. | `setting.key.enabledPlugins`, `cli.plugin.enable.scope`, `cli.plugin.disable.scope` | none |
| The background update runs again after each reload. | `setting.key.autoUpdate` | D-PL8-02 |
| `update` installs a new commit of a git plugin whose version did not change (Q13). | `manifest.plugin.version`, `marketplace.entry.version` | D-16-09, which PROJECT.md does not hold |
| Only `import` reads `CLAUDE_CONFIG_DIR`. | `env.var.CLAUDE_CONFIG_DIR` | none |
| `CLAUDE_CODE_SUBAGENT_MODEL` does not reach an agent that a workflow, `/run` of pi-subagents, or another extension starts. | `env.var.CLAUDE_CODE_SUBAGENT_MODEL` | D-CPL4-09 |
| `CLAUDE_CODE_SUBAGENT_MODEL` does not reach an agent that no plugin installed. | `env.var.CLAUDE_CODE_SUBAGENT_MODEL` | D-CPL4-09 |
| A signal gives the reason `prompt_input_exit`, and `logout` never comes (Q13). | `hook.event.SessionEnd`, `hook.input.SessionEnd.reason`, `hook.matcher.SessionEnd` | D-CF5-02 |
| `PostModelSwitch` leaves a field out when Pi does not know it, and names some sources in another way (Q13). | `cache_ttl`, `context_tokens`, `estimated_cache_write_usd`, `prompt_cache_warm`, `requested_model`, and `source` under `hook.input.PostModelSwitch` | D-RG3-03, D-RG3-04 |
| `PostModelSwitch` does not run in one case of a resumed session, and runs in one case where Claude Code does not. | `hook.event.PostModelSwitch` | none |
| The input of a tool lacks the arguments that Pi's tool does not take, such as `description`. | `tool_input` of the three tool events, `hook.input.PostToolUse.tool_response.Agent` | D-RG4-03 |
| An `updatedInput` that Pi's tool cannot take is not used. | `hook.event.PreToolUse`, `hook.output.PreToolUse.updatedInput` | none |
| `continue: false` from `PreToolUse` blocks the call, and several calls end the turn only together. | `hook.output.*.continue` | D-CF5-11 for the first part, none for the second |
| RPC mode refuses a call for which a hook wants a question. | `hook.output.PreToolUse.permissionDecision.ask` | D-CF5-11 |
| An MCP tool hook reads at most 50 KB, does not always run at `SessionEnd`, and can meet a question of the adapter. | `hook.type.mcp_tool` | D-RG14-05 |
| A subagent from which another extension keeps all extensions out runs no hook of ours (Q16). | `hook.event.PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `SubagentStart`, `SubagentStop`, and their `additionalContext` and exit code rows | none (backlog SAGAP-01) |
| A subagent in another Pi (the option `machine` of pi-subagents) runs only the hooks of that Pi. | the three tool events | none |
| A `SubagentStop` hook has one second to keep the subagent working. | `hook.event.SubagentStop`, `hook.output.SubagentStop.additionalContext`, `hook.exit.SubagentStop` | none |
| A hook sees no start of an agent by a workflow that has no `subagent_launch`. | `hook.tool.Agent` | none |
| No hook runs for the prompt of an MCP server that the user types. | `hook.event.UserPromptExpansion`, `hook.input.UserPromptExpansion.expansion_type` | none that the gate refuses. D-PG6-22 decides it, and its reason is wrong (see below). |
| No `UserPromptSubmit` hook runs when the report of a background subagent starts a turn. | `hook.event.UserPromptSubmit` | none |
| The two notification types about a sign-in run no hook (Q9). | `hook.event.Notification` | none |
| `idle_prompt` does not count a key that another extension takes. | `hook.notification.idle_prompt` | none |
| The main conversation has no `agent_type`, because Pi has no `--agent`. | `hook.input.*.agent_type` | none |
| Print mode shows no text when it refuses a typed start. | `frontmatter.skill.user-invocable`, `frontmatter.command.user-invocable` | D-RG8-01 says nothing about it. You confirmed another part. |
| Print mode hides the result of a typed fork, and RPC mode runs it in the background (Q13). | `skill.behavior.fork-without-a-terminal` | D-RG6-02 |
| A skill that the user types during a run joins that run. | `skill.behavior.typed-start` | D-RG7-04. You confirmed another part. |
| The workflow engine sets no limit of five tries for a shape, throws on an unknown model, and counts a budget in its own way. | `workflow.agent.schema`, `workflow.behavior.failed-agent-gives-null`, `workflow.global.budget` | none |

Two more limits rest on a refused decision and name PLDG-07 today: `hook.handler.*.once` (D-RG17-07: a success removes the hook, whatever its matcher is), and `hook.behavior.async-goes-on-over-a-reload` (D-62-05, which PROJECT.md does not hold: on Linux, a reload stops an async hook).

## New requirements

**To do:** nothing now. Say which ones you do not want. You asked to close every gap that Pi allows, so each capability that somebody can build got a requirement (D-CPL2-11).

The second readings added eleven, which are question Q11: PLDG-10, PHIO-11, PHRN-11, PHRN-12, PMCP-07 to PMCP-12, and PWFL-05. The join of the areas added three:

| Requirement | Phase | What it adds |
| --- | --- | --- |
| PHRN-13 | 9 | The tool hooks also run for an MCP call that pi-mcp-adapter makes inside its `mcp` tool. A `PreToolUse` hook misses such a call today (Q16). |
| PHRN-14 | 9 | The tool hooks also run in a subagent that a background subagent starts in its own process. A `PreToolUse` hook misses its calls today (Q16). |
| PMCP-13 | 21 | A user can turn off one MCP server of a plugin in one project. |

The join also made five requirements wider, for rows that had none:

| Requirement | Phase | What is new in it |
| --- | --- | --- |
| PHRN-08 | 7 | `shell: "powershell"` and `shell: "bash"` start the shell that Claude Code starts, on each system. |
| PSRK-04 | 18 | `import` takes a marketplace whose source is one catalog file (Q13). |
| PMNF-04 | 5 | The owner of a catalog is shown (Q13). |
| PCMD-06 | 20 | A run without a user can wait for the install of its plugins. |
| PWFL-01 | 22 | The settings `disableWorkflows` and `enableWorkflows` turn workflows off, as the variable does. |

The milestone now has 117 requirements in 24 phases.

## Decisions that the gate refused

**To do:** confirm the decisions that are yours, or say that a decision does not hold. One answer to a decision settles all its rows in the tables above.

| Why the gate refuses it | Decisions |
| --- | --- |
| It waits for your review. | D-RG1-01, D-RG1-03, D-RG3-03, D-RG3-04, D-RG4-03, D-RG6-02, D-RG13-04, D-RG14-05, D-RG15-01, D-RG17-07 |
| An agent made it, and nobody confirmed it. | D-CF2-05, D-CF5-02, D-CF5-07, D-CF5-11, D-CF5-13, D-CF6-03, D-CF7-03, D-CF7-04 |
| Its row does not say who made it. | SC-1, APL-D1, D-12-01, D-MF-03, D-MF-04, D-PL5-04, D-PL5-28, D-PL5-36, D-PL8-02 |
| The gate cannot read its status. | D-SG-17, D-SG-24 |
| PROJECT.md has no row with this ID. | D-14, D-16-09, D-62-05 |

The title of D-PL5-28 names a "user decision 5.2", but its status names nobody.

Twenty-two decisions say "pending the maintainer's review" in the title and "confirmed by the maintainer 2026-12-24" in the last column (Q18). The gate reads the last column, so it accepts them today. Each confirmation names one part of its decision. The ledger uses such a decision only for the part that you named: D-RG7-03 stands behind the model of a skill that Pi does not have. D-RG7-04 and D-RG8-01 do not count for the limits in the table above.

## Decisions with a wrong reason

**To do:** nothing before the ledger can close. Say which decisions you want to change (Q10). The project now corrects the documents and leaves these rows of `.planning/PROJECT.md` as they are.

Each of these decisions gives a reason that the second reading found wrong. `02-DOC-CLAIMS.md` has the evidence.

| Decision | What it says | What is true |
| --- | --- | --- |
| D-CF5-07 | `transcript_path` is empty for an unsaved session, a gap of Pi. | We can write the file. The row also does not say that Pi's file has another form. |
| D-CF5-11 | `defer` is a gap of Pi. | Pi can end the run at the call and take the call up again. |
| D-CF5-13 | The context of a prompt hook is a second message, a gap of Pi. | It is a message of its own, and it reaches the model in the same request. The ledger holds no gap for it. |
| D-CF5-19 | `DirectoryAdded` is a gap of Pi. | Pi has no such command, and an extension can register one. |
| D-CF5-24, D-PG6-18 | An exit code 2 reads no `suppressOriginalPrompt`, as in Claude Code 2.1.323. | Claude Code 2.1.358 reads the field there too. Nobody checked the older version. |
| D-PG2-07 | Bash streams that Pi joins are a loss. | Claude Code joins them too. |
| D-PG6-06 | Pi gives no start mark without the time of the hooks. | `tool_execution_end` with `message_end` gives the exact time. |
| D-PG6-10 | The levels `off` and `minimal` have no Claude level. | Pi sends `low` at `minimal`. At `off` the default of the model applies, so `${CLAUDE_EFFORT}` in a skill is wrong there. |
| D-PG6-18, D-PG6-22 | `expansion_type` is never `mcp_prompt`, because Pi has no command for an MCP prompt. | pi-mcp-adapter registers a command for each prompt. |
| D-RG3-03 | Pi does not show where a price comes from. | `models.json` and the model registry show it. |
| D-RG3-04 | The source `auto` never occurs. | Pi itself chooses a model after the first sign-in. |
| D-RG4-03 | The response of `Agent` has no `usage`, and a background start has no `agentId`. | pi-subagents 0.91.0 reports the usage of a finished child, and we can give the child an id. |
| D-BG-205 | The answer of an `async` hook cannot join a running turn. | Pi can add it. Today it comes with the next prompt. |
| D-BG-301 | Pi reports no error for some reasons of a failed turn. | Pi passes on the texts for two of the four reasons. |
| D-BG-304 | HTTP 529 gives `overloaded`. | The documentation says `server_error`. This is a mistake in the code. |
| D-RG1-03 | Bash commands cannot get three variables, a gap of Pi. | An extension can change the command, and `spawnHook` of the bash tool sets variables. |
| D-SG-24 | `CLAUDE_CODE_REMOTE` is not read, a gap of Pi. | The variable describes the remote sessions of Claude Code. Its row is `open` and proposed as not applicable, and no gap of a package stands behind it. |
| D-RG8-04 | Pi cannot hide its own row in the menu. | Our own menu code can remove such a row in the terminal. |
| D-RG10-01 | Pi gives no event between the calls of one message. | The `tool_call` of the read is such an event. |
| D-RG12-04 | Pi cannot end a turn from `tool_result`. | `ctx.abort()` ends it, and Pi then shows the run as aborted. |
| D-RG13-04 | An agent hook on `SubagentStop` cannot run in any session. | The child can run it. D-FCH-05 would change too. |
| D-RG14-01 | Under Pi's built-in MCP, a hook has no way to call an MCP tool. | Pi has no ready call. Our own connection code can send it. |
| D-RG14-03 | The error text and the cancel of an MCP tool hook are lost. | This holds for the event of the adapter only. |
| D-RG17-02 | The way of the model to a skill waits for a hook in Pi. | `pi.registerTool` is enough for a `Skill` tool. |
| D-RG15-02, D-RG15-03 | `maxTurns` and `memory: local` are gaps of pi-subagents. | Our own code in the child can count turns, and a path can hold a key for the project. |
| D-RG15-04 | A project with changes stands in the way of `isolation`. | Only for the worktree of pi-subagents. A call also takes `cwd`. |
| D-CF4-07, D-PG1-15 | The table of model names is current. | `opus` and `sonnet` moved to 5.6 in Claude Code 2.1.354. This is a change of code. |
| D-CF4-14 | `advertise: true` puts the agent in the list of the model. | pi-subagents 0.91.0 does not read the field. |
| D-PG7-08, D-PG7-10 | A depth key for each agent would override the setting of the user. | pi-subagents takes the smaller number, so such a key can only lower the depth. |
| D-MB-17 | Nothing closes the gap that a timeout starts again on progress. | A hidden tool of ours closes it under both MCP programs. |
| D-MB-20 | Pi gives no connection state for a server of its built-in MCP. | `pi.getPendingNamespaces()` gives it, with the reason. |
| D-MB-30 | One of two servers with the same name stays out, because Pi has one key for both. | A second key is a way. It costs the names of the tools. |
| D-CF7-01 | Pi gives no hook before a run of a workflow. | The `tool_call` event covers a run that the model starts, and a command of ours covers a typed one. |
| D-CF7-02 | `args` of a typed command is a gap of Pi. | Our own command can change it. |
| D-PG8-08 | No setting restores the hooks or skills of a plugin in an agent of a workflow. | `providerMiddlewareExtensions` can load a small file of ours. The advice not to list the whole extension stays right. |
| D-PG10-19 | Our use of the defaults of `userConfig` is more than Claude Code does. | This holds for hooks only. |
| D-PG4-11/12 | It quotes the old note about a restricted workflow agent. | The note has other words now (see "Texts that a user sees"). |

The section about the milestone v1.13 of PROJECT.md has five more such lines, which have no ID: about `Notification` and the permission events, `Elicitation` and `ElicitationResult`, `WorktreeCreate` and `WorktreeRemove`, `TeammateIdle`, and `InstructionsLoaded`. Each one says that a package must change first. The second reading found a way without that. They stand in a closed milestone, and a line above them now says that they are out of date.

## Texts that a user sees

**To do:** say whether the new words are right. Phase 2 changes no behavior, but it corrected three messages whose reason was wrong (Q12).

| Message | Old | New |
| --- | --- | --- |
| An agent with no tools is refused | `... the mapped tool list is empty (pi-subagents has no safe representation of "no tools"). ...` | `... the mapped tool list is empty, and this extension does not install an agent with no tools. ...` |
| A workflow script that the engine refuses, in `install` and `info` | `... the engine will refuse to load it: ...` | `... the engine will refuse to run it: ...` |
| A workflow agent with restricted tools (you accepted the old words on 2026-11-16) | `...; unless the workflow engine's providerMiddlewareExtensions setting lists builtin:codemode, the engine does not keep that restriction, so the agent may use bash, edit, and write` | `...; the workflow engine may not keep that restriction, so the agent may use bash, edit, and write` |

The third text is still too mild for an agent that has only a `disallowedTools` list. This extension writes it as `excludeTools`, and no release of the engine reads that field.

One text of the program is still wrong, and this phase did not change it. When a hook answers `defer`, the debug line ends in `(no deferred permission in Pi)`. Pi can defer a call. PHRN-11 changes the behavior and with it the line.

## Claims that stay

**To do:** nothing. The check of the documents finds four places that look like a wrong claim and are none. `02-kept/02-21.json` holds the full reasons.

| Claim | Place | Why it stays |
| --- | --- | --- |
| 19 | `bridges/hooks/payloads/post-model-switch.ts` | It says that `pricing` is never sent, which is true, and gives no reason. |
| 84 | `platform/required-child-extensions.ts`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/STACK.md` | They call the key on `globalThis` undocumented. pi-subagents documents the function and not the key. |

## Rows with thin evidence

**To do:** nothing. These rows work, and their scenarios show a part of the capability only. `thin` in `02-MAP.json` says for each row what is not shown.

| Area | Rows | Work, with or without a limit | Of these, with thin evidence |
| --- | ---: | ---: | ---: |
| agents | 76 | 33 | 9 |
| commands | 76 | 28 | 4 |
| hook-events | 41 | 15 | 4 |
| hook-handlers | 105 | 69 | 19 |
| hook-input-other-events | 97 | 0 | 0 |
| hook-input-prompts | 35 | 27 | 8 |
| hook-input | 65 | 49 | 23 |
| hook-matchers | 61 | 32 | 5 |
| hook-output | 95 | 41 | 25 |
| hook-running | 76 | 34 | 13 |
| hook-tool-names | 87 | 11 | 2 |
| manifest | 60 | 25 | 8 |
| marketplaces | 94 | 42 | 7 |
| mcp-servers | 63 | 27 | 14 |
| plugin-components | 49 | 27 | 6 |
| settings-and-variables | 118 | 14 | 6 |
| skill-and-command-fields | 66 | 43 | 17 |
| skills | 62 | 31 | 8 |
| workflows | 58 | 27 | 8 |
| **Total** | 1384 | 575 | 186 |

26 more rows are `open` with PLDG-10. Most of them work today, and no scenario proves it.

## What waits

**To do:** nothing. The closed form of the gate refuses 1045 rows and limits today. The milestone can close when it refuses none.

| What they wait for | Rows | Limits | Together |
| --- | ---: | ---: | ---: |
| An answer of yours (PLDG-09) | 175 | 83 | 258 |
| A requirement of an area, built in its phase | 521 | 111 | 632 |
| A limit that nobody planned to close yet, for Phase 24 (PLDG-07) | 0 | 129 | 129 |
| A scenario, in Phase 24 (PLDG-10) | 26 | 0 | 26 |
| **Together** | 722 | 323 | 1045 |

`waits` in `02-MAP.json` has the number for each requirement. 47 rows came later: 42 when the check of new releases was built, and 5 for the variables beside `CLAUDE_CODE_SUBAGENT_MODEL`. `02-MAP.json` does not count them.
