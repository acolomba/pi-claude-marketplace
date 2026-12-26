# What Pi and the companions can carry

**Milestone:** parity-ledger (D-CPL-01). **Read on:** 2026-12-26.

This file starts from the APIs and asks which Claude Code capability each one could carry. Other research files start from Claude Code.

## Versions and how to read this file

| Short name | Package | Version read | Our floor |
| --- | --- | --- | --- |
| Pi | `@earendil-works/pi-coding-agent` | 1.11.0 (installed) and 1.12.0 | 1.11.0 |
| SA | `pi-subagents` | 0.91.0 | 0.91.0 |
| AD | `pi-mcp-adapter` | 7.0.1 | 7.0.1 |
| WF | `@quintinshaw/pi-dynamic-workflows` | 3.19.1 and 3.15.0 | 3.15.0 |

Paths of package files are relative to the package. `types.d.ts` alone means Pi's `dist/core/extensions/types.d.ts`. Our own files are relative to `extensions/pi-claude-marketplace/`. CC means Claude Code 2.1.358 and its documentation.

All of this is source and documentation reading. Nothing was run, so no mechanism below is proven by a test. Section 6 names what still needs a probe.

**No capability in section 5 needs a higher floor than ours.** Pi 1.12.0 adds no extension surface: `types.d.ts`, `runner.d.ts` and `docs/` are byte-identical to 1.11.0. WF 3.19.1 adds nothing that a gap in this file needs.

## 1. Pi

### 1.1 Events (`pi.on`)

"Block" means that a handler can stop the action. "Change" means that it can alter data. "Context" means that it can add text for the model.

#### Used by our extension

| Event | Handler result | Block | Change | Context | Used in |
| --- | --- | --- | --- | --- | --- |
| `resources_discover` | `skillPaths`, `promptPaths`, `themePaths` | no | adds resources | no | `index.ts:583,590`. **`themePaths` is unused** |
| `session_start` | none | no | no | through `sendMessage` | `bridges/hooks/event-router.ts:2047`, `index.ts:651`, `edge/run-settings.ts:112`, `edge/register.ts:295` |
| `session_shutdown` | none | no | no | no | `event-router.ts:2158`, `index.ts:224,688` |
| `session_before_compact` | `cancel`, `compaction` | yes | replaces the whole compaction | no | `event-router.ts:2168`. **The `compaction` result is unused** |
| `session_compact` | none | no | no | no | `event-router.ts:2180` |
| `input` | `continue`, `transform`, `handled` | yes (`handled`) | text, images | no | `event-router.ts:2194,2208,2346`, `edge/typed-refusal.ts:34` |
| `before_agent_start` | `message`, `systemPrompt`; `systemPromptOptions` is mutable | no | the whole system prompt | yes | `event-router.ts:2255`, `edge/run-settings.ts:181`. **Changes to `systemPromptOptions` are unused** |
| `agent_start` | none | no | no | no | `bridges/hooks/idle-notification.ts:243` |
| `turn_start` | none | no | no | no | `event-router.ts:2265` |
| `turn_end` | `entries`, `continue` | no | no | yes (`entries`) | `event-router.ts:2279`, as a signal only. **`toolResults` and the result are unused** |
| `agent_end` | none | no | no | no | `event-router.ts:2297` |
| `agent_before_settle` | `entries`, `continue` | keeps the run going | no | yes | `event-router.ts:2307` |
| `agent_settled` | none; the event has `aborted` | no | no | no | `event-router.ts:2317`, `edge/run-settings.ts:173` |
| `message_start` | none | no | no | no | `edge/run-settings.ts:161` |
| `model_select` | none | no | no | no | `event-router.ts:2324` |
| `tool_call` | `block`, `reason`, `terminate`; `event.input` is mutable | yes | the tool's arguments | through `reason` | `event-router.ts:2221`, `edge/run-settings.ts:130,198`, `fork-child.ts:81,108` |
| `tool_execution_update` | none | no | no | no | `event-router.ts:2238` |
| `tool_result` | `content`, `details`, `structuredContent`, `isError`, `usage` | no | the result | yes | `event-router.ts:2242`, `edge/skill-read.ts:248` |

#### Unused by our extension

| Event (line in `types.d.ts`) | Handler result | Claude Code capability it could carry |
| --- | --- | --- |
| `context` (727) | new message list | Context for the running turn, without a stored message |
| `context_with_system` (736) | new message list with the system part | The same, plus removal of project instructions |
| `before_provider_request` (741) | a new payload | None found |
| `before_provider_headers` (750) | headers are mutable | None found |
| `after_provider_response` (758) | none | `rate_limits` data for a status line, when the provider sends such headers |
| `provider_stream_event` (764) | none | None found |
| `message_update` (893) | none | Input of the `MessageDisplay` hook (the text as it streams) |
| `message_end` (899) | `message` replaces the stored message | Final `MessageDisplay` call. Its replacement would change the transcript, which CC does not do |
| `tool_execution_start` (904) | none | None beyond `tool_call` |
| `tool_execution_end` (923) | none; `durationMs` is absent when the tool did not run | The end of a call that was blocked or refused. `tool_result` does not fire for it |
| `ui_prompt_start` (859), `ui_prompt_end` (866) | none; the event has `kind` and `title` | `Notification` types `permission_prompt` and `elicitation_dialog` |
| `session_info_changed` (631) | none | Keeps `session_title` current for hooks and a status line |
| `session_before_switch` (637), `session_before_fork` (643) | `cancel` | None. CC's `SessionEnd` cannot block |
| `session_compact_failed` (671) | none | None found |
| `session_before_tree` (706), `session_tree` (712) | `cancel`, `summary` | None. CC has no session tree |
| `mcp_servers_change` (617) | none | None. A listener marks the extension as an MCP connector, so do not use it |
| `project_trust` (583) | a trust answer | None for us. It fires only for user-scope extensions |
| `cache_warming_decision` | override | None found |
| `thinking_level_select` (943) | none | Refresh of `effort.level` in a status line |
| `user_bash` (949) | `operations` or `result` | The variables of `CLAUDE_ENV_FILE` for `!` lines. D-RG16-01 declines hooks there, not this |

`continue: false` in the `turn_end` result does nothing. The result can force one more request, but it cannot end the run (`dist/core/agent-session.js`, `_installAgentBoundaryHooks`). `ctx.abort()` can end it.

### 1.2 Methods of `pi`

| Method | State | Claude Code capability it could carry, or our use |
| --- | --- | --- |
| `registerTool` | used: `edge/handlers/tools.ts:318,722`, `edge/command-tool.ts:254` | Also unused forms: replacing a built-in tool of the same name (`docs/extensions.md:2387`), an LSP tool |
| `registerCommand` | used: `edge/register.ts:247` | -- |
| `registerMessageRenderer` | used: `edge/typed-refusal.ts:33`, `edge/fork-output.ts:230` | -- |
| `sendMessage` | used: `bridges/hooks/dispatch.ts:1226`, `edge/fork-output.ts:67` | Also: lines of a plugin monitor |
| `appendEntry`, `appendUsage` | used: `shared/notification-dispatch.ts:199`, `bridges/hooks/dispatch-prompt.ts:44` | -- |
| `getSessionName` | used: `bridges/hooks/translation-context.ts:138` | -- |
| `getActiveTools`, `getAllTools`, `getCommands`, `getSettings` | used: `orchestrators/run-settings/start-limits.ts:182`, `platform/pi-api.ts:325`, `bridges/hooks/model-switch.ts:156` | -- |
| `setModel`, `getThinkingLevel`, `setThinkingLevel` | used: `orchestrators/run-settings/run-record.ts` | -- |
| `registerMcpServer`, `unregisterMcpServer`, `getMcpServers` | used: `bridges/mcp/builtin-registration.ts:84,27,66` | -- |
| `events` | used: `platform/subagent-bus.ts`, `platform/mcp-tool-call.ts`, `platform/mcp-status.ts` | -- |
| `setSessionName` (1355) | **unused** | Hook output `sessionTitle` |
| `sendUserMessage` (360) | **unused** | Hook output `initialUserMessage` |
| `registerMarkdownTransformer` (1328) | **unused** | `MessageDisplay` output `displayContent`. The function is synchronous (1229) and works in the terminal only |
| `exec` | **unused** | Running a `headersHelper` before a built-in MCP registration. It has `cwd` and `timeout`, no `env` |
| `registerFlag`, `getFlag` | **unused** | A command-line switch, for the `Setup` event |
| `registerEntryRenderer`, `registerToolRenderer` | **unused** | None found |
| `registerShortcut` | **unused** | None. CC plugins declare no shortcuts |
| `setActiveTools` | **unused** | None that `tool_call` does not already give |
| `setLabel` | **unused** | None found |
| `registerPendingNamespace`, `getPendingNamespaces` | **unused** | A short wait for plugin MCP tools at the start |
| `registerProvider`, `unregisterProvider`, `registerVirtualModel`, `unregisterVirtualModel` | **unused** | None. CC plugins declare no models |

Pi has no `unregisterCommand`.

### 1.3 Exported helpers that matter (`dist/index.d.ts`)

| Export | State | Capability |
| --- | --- | --- |
| `createBashToolDefinition(cwd, {commandPrefix, spawnHook, operations, shellPath})` | unused | `spawnHook({command, cwd, env})` runs for each call and can add variables (`dist/core/tools/bash.js:162-184`) |
| `createLocalBashOperations` | unused | The same for `!` lines, with `user_bash` |
| `compact(preparation, model, apiKey, headers, customInstructions, signal, ...)` | unused | A compaction with instructions from a `PreCompact` hook (`dist/core/compaction/compaction.d.ts:144`) |
| `loadProjectContextFiles` | unused | File list for `InstructionsLoaded` |
| `Theme`, `CustomEditor`, `FooterComponent` | unused | Themes and a status line |

### 1.4 `ctx` and `ctx.ui`

Modes: T is `tui`, P is `print`, J is `json`, R is `rpc`. P and J use an interface that does nothing (`dist/core/extensions/runner.js:133-164`). R is from `dist/modes/rpc/rpc-mode.js:88-229`. `ctx.hasUI` is true in T and R only.

| `ctx` member | State | Capability it could carry |
| --- | --- | --- |
| `mode`, `hasUI`, `cwd`, `sessionManager`, `modelRegistry`, `model`, `scopedModels`, `thinkingLevel`, `isIdle`, `isProjectTrusted`, `signal`, `hasPendingMessages`, `getContextUsage` | used | -- |
| `abort()` | **unused** | `continue: false` after a tool. It starts the abort and does not wait (`agent-session.js:3014-3020`), so a handler cannot deadlock |
| `compact({customInstructions, onComplete, onError})` | **unused** | Starts a compaction. It aborts the current run first |
| `shutdown()` | **unused** | None found |
| `getSystemPrompt()` | **unused** | None found |
| `reload()` (commands only) | used: `edge/register.ts:130,139` | -- |
| `getSystemPromptOptions`, `waitForIdle`, `newSession`, `fork`, `navigateTree`, `switchSession` (commands only) | **unused** | None for a plugin |
| `executeTool`, `tools` (tool context only) | **unused** | None in an event handler, because events do not have them |

| `ctx.ui` member | Works in | State | Capability it could carry |
| --- | --- | --- | --- |
| `notify` | T, R | used: `shared/notification-dispatch.ts` | -- |
| `confirm` | T, R | used: `bridges/hooks/event-adapters.ts:335` | -- |
| `setStatus` | T, R | used: `edge/fork-wait-ui.ts:63,77` | Also a one-line status line, and `statusMessage` in R |
| `custom` | T | used: plugin browser | Also masked entry of a secret |
| `onTerminalInput` | T | used: `edge/register.ts:313` | -- |
| `addAutocompleteProvider` | T | used: `edge/skill-aliases.ts:254` | Also hiding rows of the `/` menu |
| `setWorkingMessage` | T | **unused** | Hook `statusMessage` |
| `setWorkingVisible`, `setWorkingIndicator` | T | **unused** | None found |
| `setWidget` | T, R (text lines only) | **unused** | Status line of several lines, rows for subagents |
| `setFooter`, `setHeader` | T | **unused** | Status line. The factory gets the TUI object, whose `terminal.write` can send a `terminalSequence` |
| `setTitle` | T, R | **unused** | The window title form of `terminalSequence` |
| `select`, `input`, `editor` | T, R | **unused** | Prompts for `userConfig` values. `input` cannot mask |
| `setTheme`, `getTheme`, `getAllThemes`, `theme` | T | **unused** | Preview of a plugin theme |
| `setHiddenThinkingLabel`, `getToolsExpanded`, `setToolsExpanded` | T | **unused** | None found |
| `pasteToEditor`, `setEditorText` | T, R | **unused** | None found |
| `getEditorText`, `setEditorComponent`, `getEditorComponent` | T | **unused** | None found |

### 1.5 Resources and built-in MCP

| Surface | Fact | Evidence |
| --- | --- | --- |
| Skills, prompts | Accepted by `resources_discover`. Used | `types.d.ts:606` |
| Themes | Accepted by `resources_discover`. **Unused** | `types.d.ts:606`, `dist/core/extensions/runner.js:1180-1214` |
| Context files | Not accepted by `resources_discover`. A `before_agent_start` handler can add to `systemPromptOptions.contextFiles` | `dist/core/system-prompt.d.ts` |
| Built-in MCP keys | `command`, `args`, `env`, `cwd`, `url`, `headers`, `oauth`, `exposure`, `toolExposure`, `description`, `enabled`, `timeout`, `protocol` | `docs/mcp.md` |
| Built-in MCP header values | A value that starts with `!` runs a command. We escape this on purpose (`docs/mcp-compatibility.md:223`) | `dist/extensions/mcp/runtime.js:13,69,75` |
| Built-in MCP sign-in | `/mcp login <server>` and `/mcp logout` | `dist/extensions/mcp/index.js:214,956` |
| Built-in MCP limits | No SSE, WebSocket, elicitation, sampling or prompts, and no connection state for extensions | `docs/mcp.md` |

## 2. Companions

### 2.1 pi-subagents 0.91.0

| Surface | State | Claude Code capability it could carry |
| --- | --- | --- |
| Events `subagent:async-started`, `subagent:async-complete` | used: `platform/subagent-bus.ts` | The second also fits `Notification` type `agent_completed` |
| Event `subagent:control-event` | **unused** | `Notification` type `agent_needs_input` |
| Event `subagent:jobs-changed` | **unused** | Refresh signal for `subagentStatusLine` |
| Event `subagent:child-status`, `subagent:process-terminal` | **unused** | Extra signals for `SubagentStop` of a background workflow |
| Event `subagent:foreground-complete` | **unused** | `SubagentStop` of a foreground child that moved to the background |
| Event `task:subagent:lifecycle` | **unused** | Start and end of one foreground run. It has no session file |
| RPC `spawn`, `ping` | used: background forks | -- |
| RPC `status` | **unused** | Data for `subagentStatusLine` |
| RPC `manage`, `steer`, `interrupt`, `stop`, `resume`, `cost` | **unused** | `continue: false` for a background child (`stop`) |
| Structured delegation | used: forks, agent hooks | It has `timeoutMs` and `toolBudget`, and no turn limit (`src/api/delegation.d.ts`) |
| Runtime agent registration | used: forks, agent hooks | Fields `aliases`, `permissions`, `excludeTools`, `inheritGlobalContext`, `skillPath` are free for more use |
| Required child extensions | used: `platform/required-child-extensions.ts` | Also `maxTurns`, `memory: local` in a foreground child. `registerRequiredChildExtensions` is documented and exported. The `Symbol.for` key that we use is not documented |
| Agent file field `inheritProjectContext` | used, always `true`: `bridges/agents/frontmatter.ts:449` | `omitClaudeMd: true` maps to `false` |
| Agent file field `inheritGlobalContext` | **unused** | The user's own instruction file in a plugin agent |
| Agent file field `aliases` | **unused** | A second name for an agent |
| Agent file field `memory` | used for `user` and `project` | A path below the user folder can hold `local` notes |
| Agent file field `toolBudget`, `timeoutMs`, `permission` | **unused** | None. `toolBudget` counts calls, not turns |
| Launch inputs `worktree`, `isolation` | **unused** | `isolation: worktree` (`src/extension/schemas.js:191-192`) |
| Launch input `cwd` | **unused** | A folder that a `WorktreeCreate` hook made |
| Launch inputs `agent`, `task`, `model`, `context`, `async`, `output`, `label`, `timeoutMs`, `options` | used by hooks where CC has the field | -- |
| `registerBackgroundWorkProvider` | **unused** | Lets `subagent_wait` see plugin monitors |
| `registerExternalRun`, inspectors, capability ceiling, workflow resources, project panes | **unused** | None found |
| Settings `worktreeSetupHook` | user's file | Runs after a worktree exists, so it cannot replace the creation (`docs/configuration.md:675`) |

A child can get a wrapped `bash` tool from pi-subagents (`src/runs/shared/child-session.js:436-496`). So a `bash` tool of ours would collide with it there.

### 2.2 pi-mcp-adapter 7.0.1

| Surface | State | Claude Code capability it could carry |
| --- | --- | --- |
| Event `pi-mcp-adapter:runtime-tool-call:v1` | used: `platform/mcp-tool-call.ts` | -- |
| Event `pi-mcp-adapter/status/v1` | used: `platform/mcp-status.ts:33` | Also a signal when a server starts to need a sign-in |
| Event `pi-mcp-adapter:tool-approval-request` (`tool-approval.ts:188`) | **unused** | `PermissionRequest` for an MCP tool that needs approval. A handler can allow or deny |
| Event `pi-mcp-adapter:runtime-register:v1`, `runtime-snapshot:v1` | **unused** | None. We write config entries |
| Event `pi-mcp-adapter:protocol:v1` | **unused** | None. It refuses the reserved elicitation and sampling methods |
| Server key `requestHeadersCommand` | **unused** | `headersHelper` |
| Server key `httpTransport: "sse"` | used: `domain/mcp-server-features.ts:260` | -- |
| Server key `approveTools` | **unused** | `permission_policy` of a server's tools. We decline it (ANAME-07) |
| Server keys `oauth`, `auth` | used | -- |
| Setting `autoAuth` | user's file | Starts the sign-in without a command |
| Command `/mcp-auth <server>` (`index.ts:2285`) | user's command | Sign-in for a plugin server |

Server keys that we found no new use for: `description`, `socket`, `inheritEnv`, `caFile`, `bearerToken`, `bearerTokenEnv`, `bearerTokenStore`, `searchKeywords`, `openUi`, `appendStructuredContent`, `debug`, `trace`, `protocolVersion`, `tasks`, `roots`.

### 2.3 pi-dynamic-workflows: 3.15.0 against 3.19.1

Both versions have the same script globals and the same `agent()` options: `label`, `phase`, `schema`, `model`, `thinking`, `tier`, `isolation`, `keepWorktree`, `cwd`, `thread`, `agentType`, `timeoutMs`, `retries`.

| Difference from 3.15.0 to 3.19.1 | Matters for a gap |
| --- | --- |
| The tool's output schema has `tokenUsage` | no |
| A finished run reports warnings and failed agents | no |
| `persistAgentSessions` is read from the user's settings only | no |
| A preview of what a resume will replay | no |

| Surface | State | Claude Code capability it could carry |
| --- | --- | --- |
| Setting `providerMiddlewareExtensions` (in both versions) | user's file | Loads pi-mcp-adapter or our extension in a workflow's children. `docs/workflows-compatibility.md:218` measured it |
| Event `pi-dynamic-workflows:lifecycle` (`src/task-panel.ts:595`) | **unused** | A notice when a workflow ends |
| Child exclusion list | fixed | It blocks `pi-dynamic-workflows`, `workflow` and `pi-subagents` in children (`src/agent.ts:280`) |

## 3. Claims in our repository, checked again

"False" means that the stated reason is wrong. "True" means that the API is still missing at the versions above. "True, not a blocker" means that the named API is missing and another one can carry the feature.

### 3.1 Claims that are false or no longer block

| Claim | Where | Verdict | Evidence |
| --- | --- | --- | --- |
| Pi has no spinner surface for a hook's `statusMessage` | `docs/hooks-compatibility.md:1350` | False | `types.d.ts:103` `setWorkingMessage`; `interactive-mode.js:2252` |
| Pi has no render-time hook on assistant messages | `docs/hooks-compatibility.md:166,665`; `.planning/BACKLOG.md:2012` | False | `types.d.ts:1328` `registerMarkdownTransformer`; `message_update` at 893 |
| An extension cannot add a variable to one bash call | `docs/env-vars.md:50,74-76,223,391`; `docs/hooks-compatibility.md:1540`; `BACKLOG.md:4886,4890`; D-RG1-03 | False | `docs/extensions.md:1001` shows a changed `event.input.command`; `spawnHook` in `dist/core/tools/bash.js:183` |
| `CLAUDE_ENV_FILE` has no effect because Pi does not read the file back | `docs/env-vars.md:46,144,257`; `docs/hooks-compatibility.md:1545` | True, not a blocker | The same two routes can read it |
| Pi's turn boundary differs from CC's tool batch | `docs/hooks-compatibility.md:167,656` | False | `turn_end` has every tool result of one model message (`types.d.ts:879`) |
| `FileChanged` is deferred | `docs/hooks-compatibility.md:168,654` | True, and no API is missing | `node:fs` can watch |
| `InstructionsLoaded` never applies to Pi | `docs/hooks-compatibility.md:179,676`; `PROJECT.md:2349` | False for the load at the session start | `systemPromptOptions.contextFiles` lists path and content |
| Pi has no surface for `terminalSequence` | `docs/hooks-compatibility.md:1708` | False in the terminal | `setFooter` and `setWidget` factories receive the TUI, which has `terminal.write`; `setTitle` |
| `sessionTitle`, `initialUserMessage` are not supported | `docs/hooks-compatibility.md:1431,1709` | True, and an API exists | `types.d.ts:1355` and `360` |
| Pi has no source for other `Notification` types | `docs/hooks-compatibility.md:596,662`; `docs/research/claude-idle-notification.md:107`; exclusion in `runtime-gaps-REQUIREMENTS.md` | False for four types | `ui_prompt_start` (`types.d.ts:859`); SA events `async-complete` and `control-event`. No source for the sign-in, quota and mod types |
| Pi gives no result event for a refused call | `docs/skills-commands-compatibility.md:196`; `docs/hooks-compatibility.md:37` | False | `tool_execution_end` fires, with no `durationMs` (`types.d.ts:923`) |
| Pi cannot end a turn from `tool_result` | `docs/hooks-compatibility.md:997`; D-RG12-04; HTYP-05 | True for the result, false for the feature | `ctx.abort()`. Pi then shows the run as aborted |
| `customInstructions` is missing on the compaction result | `parity-gaps-prd.md`, 8.1 | True, not a blocker | Return `compaction` made with the exported `compact()`. Pi's `examples/extensions/custom-compaction.ts` does so |
| `requestHeadersCommand` has a different contract from `headersHelper` | `docs/mcp-compatibility.md:353` | False as a blocker | Both read one JSON object of strings from stdout. CC runs it per connection, the adapter per request (`request-headers-command.ts:165-290`) |
| The `headersHelper` variables are the adapter's to set | `docs/env-vars.md:390` | False | We can write them into the entry's `env` |
| The adapter gives extensions no way to call a server's tool | `docs/research/claude-hook-config-syntax.md:523` | False, and we use it | `index.ts:167` |
| The adapter does not export its name-shortening function | `parity-gaps-prd.md`, 8.2 | False | `types.ts:997`, exported as `pi-mcp-adapter/types`. An extension in another folder still cannot import it |
| No way to load extensions in a foreground child | `parity-gaps-prd.md`, 8.3 | False, and we use it | D-FCH-01 |
| Higher advertise limits are needed | `parity-gaps-prd.md`, 8.3 | Obsolete | SA removed the `advertise` field and its catalog (`CHANGELOG.md:71`) |
| `Explore`, `Plan` and `general-purpose` need `aliases` in `agentOverrides` | `parity-gaps-prd.md`, 8.3 | True, not a blocker | `tool_call` can change `event.input.agent` to a runtime agent of ours |
| `maxTurns` needs a turn limit in pi-subagents | `docs/agents-compatibility.md:91`; D-RG15-03 | True, not a blocker | Our file runs in the child and can count turns. A blocked call with `terminate` ends the run (`types.d.ts:1140`) |
| `memory: local` needs a third scope | `docs/agents-compatibility.md:90`; D-RG15-02 | True, not a blocker | A `user` path can hold a project key (`src/agents/agent-memory.js`, `resolveMemoryDir`) |
| `WorktreeCreate` is blocked on `pi-worktrees` | `docs/hooks-compatibility.md:174,670` | False for the `subagent` tool | The hook returns a path, and the call has `cwd` |
| `Setup` has no Pi equivalent | `docs/hooks-compatibility.md:178,675` | True, not a blocker | `registerFlag` can add a switch. What it should mean on Pi is a design question |
| A workflow needs an engine change to be listed to the model | `parity-gaps-prd.md`, 8.4 | True, not a blocker | A `before_agent_start` handler can add a prompt section |
| Pi asks no approval before a workflow, and no hook exists | D-CF7-01; `docs/workflows-compatibility.md:205` | False for the model's `workflow` tool, true for a typed command | `tool_call` plus `ctx.ui.confirm` |
| Pi needs one fixed sentence to replace its instructions for an output style | `BACKLOG.md`, OUTSTYLE-01 | False | `systemPromptOptions.customPrompt` and `sections` |

### 3.2 Claims that hold

| Claim | Where | Evidence |
| --- | --- | --- |
| No event before a model change that can stop it | PRD 8.1; HEVT-04 | Only `model_select`, after the change |
| No opt-out of a second expansion of a transformed input | PRD 8.1 | `InputEventResult`, `types.d.ts:973` |
| No event for a skill that the model starts | PRD 8.1; `docs/skills-commands-compatibility.md:432` | No such event; we read `tool_call` of `read` |
| No display name or `user-invocable` flag on a Pi skill | PRD 8.1 | Skill type in `dist/core/skills.d.ts` |
| No `secret` option on `ctx.ui.input` | PRD 8.1 | `ExtensionUIDialogOptions`. In the terminal, `custom` can mask. RPC has no way |
| No way to unregister a command | PRD 8.1 | No method in `ExtensionAPI` |
| Built-in MCP has no prompts, elicitation or sampling | PRD 8.1 | `docs/mcp.md` |
| Built-in MCP gives no connection state | D-MB-20 | No method or event |
| `model_select` never has the source `restore` | HEVT-04 | `agent-session.js:2220,2271,2292` emit `set` and `cycle`; the type lists `restore` |
| No `model_select` for the model that is already set | `docs/skills-commands-compatibility.md:297` | `agent-session.js:2189` |
| Pi has no permission prompt and no auto-mode classifier | `docs/hooks-compatibility.md:165,664` | No such API |
| Pi has no task or agent-team feature | `docs/hooks-compatibility.md` | No such API. Tools of our own could give one (CCTOOLS-01) |
| No event when a folder is added; `cwd` is fixed in a session | `docs/hooks-compatibility.md` | No such API |
| Adapter: no elicitation setting for one server | PRD 8.2 | `settings.elicitation` is global (`types.ts:619`) |
| Adapter: no event around elicitation | PRD 8.2 | `elicitation-handler.ts` emits none |
| Adapter: a prompt command repeats `mcp__` | PRD 8.2 | `types.ts:1084-1091`, when `toolPrefix` is `mcp` |
| Adapter: no WebSocket transport | runtime-gaps exclusion | `httpTransport` has two values |
| SA: a granted tool name over 64 characters is not shortened | PRD 8.3; AGTLONGNAME-01 | `src/runs/shared/mcp-direct-tool-grant.js`, `formatToolName` |
| SA: no worktree default in an agent file | PRD 8.3; D-RG15-04 | `src/agents/runtime-agent-registry.d.ts` |
| WF: an agent type's tool list does not reach Pi's own tools | PRD 8.4 | `src/agent.ts:1217,1257-1266,1461` |
| WF: a serious error rejects `parallel()` and `pipeline()` | PRD 8.4 | `src/workflow.ts:1618-1668` |
| WF: `agent()` has no `effort` and no `disallowedTools` | PRD 8.4 | `src/workflow.ts:553` area |
| WF: an unknown `agentType` runs with defaults | PRD 8.4 | `src/workflow.ts:1137` |
| WF: `builtin:mcp` is refused in children | PRD 8.4 | `src/agent.ts:291` |
| WF: a command's arguments are always parsed | PRD 8.4; WFLENGINE-01 | `src/saved-commands.ts:88,97` |
| WF: `Date.now` in a comment refuses the script | PRD 8.4 | `src/workflow.ts:643,2557` |
| WF: the tool's text allows a call only when the user opts in | PRD 8.4 | `src/workflow-tool.ts:26` |

### 3.3 Decision rows

| Row | Its premise | Verdict |
| --- | --- | --- |
| D-RG1-03 | No way to add a variable to a bash call | Wrong. The row should be reopened |
| D-RG12-04, R5 | After a tool, a hook's `false` cannot stop the run | Wrong for the feature. `ctx.abort()` stops it |
| D-RG15-02 | pi-subagents has two scopes | Right, but a route exists. Settled autonomously, review pending |
| D-RG15-03 | pi-subagents has no turn limit | Right, but a route exists. Settled autonomously, review pending |
| D-RG15-04 | The rewrite works and was declined | Right. Confirmed by the maintainer. The row does not discuss a worktree of our own with `cwd` |
| D-CF7-01 | No hook before the engine's handler | Right for a typed command only |
| D-RG4-04, D-FCH-04 | No event with the end, text and error of a workflow's child | Right at 0.91.0 |
| D-FCH-01 | The registry key is not documented | Right for the key. The exported function is documented (`docs/agents.md`, "Required host extensions") |
| D-RG13-02 | A delegation has no turn limit | Right at 0.91.0 |
| D-RG14-01, D-RG14-05 | A tool call through the adapter cannot be cancelled and hides error text | Right at 7.0.1 (`index.ts:1318-1352`) |
| D-RG16-01 | A `!` line runs no hook, as in CC | A parity choice, not an API claim |

The other D-RG and D-FCH rows were read. They record choices of ours and hold no further claim about a missing API that we could refute.

### 3.4 Drafts in `.planning/upstream/`

| Draft | Still open at the versions above | Evidence |
| --- | --- | --- |
| `pi-subagents-agent-worktree-default` | yes | A dirty checkout is still refused (`src/runs/shared/worktree.js:238`) |
| `pi-subagents-background-wake` | yes | `quiet` exists for schedules only (`src/extension/rpc.js:377`) |
| `pi-subagents-child-lifecycle-events` | mostly | SAGAP-06 is documented now; its missing fields stay |
| `pi-subagents-delegation-limits` | yes | `src/api/delegation.d.ts` |
| `pi-subagents-hook-lifecycle` | yes | One second at the end: `src/runs/foreground/execution.js:562`, `src/runs/background/run-child-session.js:39`. One registration for each session |
| `pi-subagents-launch-approval` | yes | `src/extension/subagent-launch-tool.js:41-53` |
| `pi-subagents-local-agent-memory` | yes, but not needed | Row F-19 |
| `pi-subagents-long-tool-names` | yes | See 3.2 |
| `pi-subagents-mcp-direct-tools` | shipped in 0.87.0 | -- |
| `pi-subagents-runtime-agent-collision` | yes, as far as read | A shared name or alias still throws (`src/agents/runtime-agent-registry.js:258`). The draft's run was not repeated |
| `pi-mcp-adapter-call-cancel`, `-calls-during-startup`, `-per-server-sampling`, `-tool-error-text` | yes | 7.0.1 is still the newest version read |
| `pi-dynamic-workflows-agent-tool-restriction` | yes | See 3.2 |

## 4. Rules of this project that look like gaps

A project rule is never a gap. These rules stand in front of rows in section 5.

| Rule | Rows |
| --- | --- |
| Child processes start in named files only (`child-process-chokepoint`) | F-22, F-23, F-24 |
| Network use needs a decision row (NFR-5) | F-29, F-30 |
| Writes stay inside named roots (NFR-10) | F-18, and one route of F-19 |
| Exclusion of component kinds (`PROJECT.md:2347`; `parity-gaps-REQUIREMENTS.md:173`) | F-20 to F-24 |
| Exclusion of npm sources (`PROJECT.md:2342`) | F-29 |
| No MCP client of our own (runtime-gaps, Out of Scope) | F-37 |

## 5. Feasibility

### 5.1 Hooks

| ID | Capability | State | Mechanism | Limit |
| --- | --- | --- | --- | --- |
| F-01 | `statusMessage` | OPEN-BUILDABLE | Call `ctx.ui.setWorkingMessage(text)` before the hook and with no text after it. Keep a stack for parallel hooks | Terminal only, and only while Pi's working line shows. `setStatus` can serve RPC and idle time |
| F-02 | Output `sessionTitle` | OPEN-BUILDABLE | `pi.setSessionName(title)` on `SessionStart` and `UserPromptSubmit` | none found |
| F-03 | Output `initialUserMessage` | OPEN-BUILDABLE | `pi.sendUserMessage(text)` after the session start | The order with a prompt from the command line needs a probe |
| F-04 | `CLAUDE_ENV_FILE` for later bash calls | OPEN-BUILDABLE | In `tool_call` for `bash`, put a line that sources the file in front of `event.input.command`, after the `PreToolUse` hooks | The added line is part of the call's input. The other route, our own `bash` tool with `spawnHook`, hides it. But Pi reports an error when two extensions register one tool, and the first one wins (`dist/core/resource-loader.js:611-618`) |
| F-05 | `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, `CLAUDE_EFFORT` in bash calls | OPEN-BUILDABLE | The same step as F-04 | as F-04 |
| F-06 | `PostToolBatch` | OPEN-BUILDABLE | Run on `turn_end` when `toolResults` is not empty. Return context as `entries`. Stop with `ctx.abort()` | A stop shows as an aborted run |
| F-07 | `FileChanged` and `watchPaths` | OPEN-BUILDABLE | `node:fs` watchers from `session_start`, closed at `session_shutdown`. Matchers name the first files, hook output replaces the dynamic list | No Pi API is needed. Check that no fallow rule bans the import |
| F-08 | `InstructionsLoaded`, reasons `session_start` and `compact` | OPEN-BUILDABLE | Read `systemPromptOptions.contextFiles` at the first `before_agent_start`. Run once for each file | It fires at the first prompt, not at the start. `loadProjectContextFiles` could run earlier |
| F-09 | `InstructionsLoaded`, reasons `nested_traversal`, `path_glob_match`, `include` | GAP-PI | Pi loads no instruction file later, has no rules folder and no include | Missing: lazy loading of context files (1.12.0) |
| F-10 | `PermissionRequest` where a prompt exists | OPEN-BUILDABLE | Two sources: `claim()` on the adapter's `tool-approval-request`, and our own `confirm` for a hook's `ask` | Only MCP tools with `approveTools`, and calls that a hook asks about |
| F-11 | `PermissionRequest` for Pi's own tools | GAP-PI | No permission prompt exists | Missing: a permission system (1.12.0) |
| F-12 | `PermissionDenied` | GAP-PI | No classifier denies a call | Missing: an auto mode (1.12.0) |
| F-13 | `PreCompact` block | SHIPPED | `event-router.ts:2168` | -- |
| F-14 | `PreCompact` stdout as instructions | OPEN-BUILDABLE | Get the key from `modelRegistry.getApiKeyAndHeaders`. Call the exported `compact()` with the user's and the hook's instructions, and return it as `compaction` | The extension makes the model call, so check usage records, retries and overflow |
| F-31 | `MessageDisplay` | OPEN-BUILDABLE | Run the hook on `message_update` or `message_end`, keep its answer, and draw it with `registerMarkdownTransformer` | The transformer is synchronous and the hook is not. The original text can show first. Terminal only for `displayContent` |
| F-32 | Output `terminalSequence` | OPEN-BUILDABLE | Keep the TUI object from a `setWidget` factory and call `terminal.write`. Check CC's list of allowed sequences first | Terminal only. IL-2 bans `process.stdout`, and this route does not use it |
| F-33 | `Notification`: `permission_prompt`, `elicitation_dialog` | OPEN-BUILDABLE | `ui_prompt_start` | The event does not say who asks. We know our own prompts and can match the adapter's titles |
| F-34 | `continue: false` after a tool, and a prompt or agent hook's `ok: false` there | OPEN-BUILDABLE | `ctx.abort()` after the handlers | The run ends as aborted |
| F-35 | `PreModelSwitch` | GAP-PI | -- | Missing: a cancellable event before the change (1.12.0) |
| F-36 | `Elicitation`, `ElicitationResult` | GAP-COMPANION | -- | Missing: an event with the schema and a way to answer (AD 7.0.1). Built-in MCP has no elicitation |
| F-41 | `Notification`: `agent_completed`, `agent_needs_input` | OPEN-BUILDABLE | `subagent:async-complete` and `subagent:control-event` | CC's exact trigger must be compared first |
| F-42 | `Interrupt`, source `user` | QUESTION | `agent_settled` has `aborted` | Left out of runtime-gaps (INTERRUPTHOOK-01). No signal for the sources `session` and `system` |
| F-43 | `WorktreeCreate` for subagents | OPEN-BUILDABLE | In `tool_call` for a `subagent` call with a worktree, run the hook, set `cwd` to its path, and remove the worktree flag | Only the `subagent` tool. A workflow's children cannot change `cwd`. CC does not run `WorktreeRemove` for subagents |

### 5.2 Agents

| ID | Capability | State | Mechanism | Limit |
| --- | --- | --- | --- | --- |
| F-15 | `omitClaudeMd` | OPEN-BUILDABLE | Write `inheritProjectContext: false` | none found |
| F-16 | The user's own instruction file in a plugin agent | OPEN-BUILDABLE | Write `inheritGlobalContext: true` when `omitClaudeMd` is not set | none found |
| F-17 | `maxTurns` | OPEN-BUILDABLE | Our file runs in the child: `index.ts` in a background child, `child-hooks.ts` in a foreground child. Count turns. At the limit, block each call with `terminate: true`. Add the "partial" text to the parent's result in `tool_result` | The tools of the last turn do not run. SA accepts an end through a tool (`execution.js:1120`), but the result needs a probe. Not in a workflow step |
| F-18 | `isolation: worktree` | DECLINED (D-RG15-04) | Set `event.input.worktree = true`. Or make a worktree of our own and set `cwd`, which also works with uncommitted changes | The second route needs a decision on NFR-10 |
| F-19 | `memory: local` | OPEN-BUILDABLE | Write `scope: user` with a path that holds a key of the project, such as `local/<project key>/<agent>`. The notes never enter the repository | For a user-scope install, the project is not known when the file is written. Then `child-hooks.ts` or `index.ts` must add the notes in the child |
| F-44 | `Explore`, `Plan`, `general-purpose` when plugin text names them | OPEN-BUILDABLE | In `tool_call`, change `event.input.agent` to a runtime agent of ours with a name of its own, as forks use today | Do not register the plain names. A user's agent file of the same name would then stop every launch (draft `pi-subagents-runtime-agent-collision`). A user's own agent of that name must win. Not every start makes a `tool_call` |

### 5.3 Component kinds

| ID | Capability | State | Mechanism | Limit |
| --- | --- | --- | --- | --- |
| F-20 | Output styles | QUESTION (OUTSTYLE-01) | Change `systemPromptOptions` in `before_agent_start`: `customPrompt` to replace, `sections` to add | Needs a command and a stored choice |
| F-21 | Themes | QUESTION (`PROJECT.md:2347`) | At install, convert the file and stage it under our extension root. Return the folder as `themePaths` | Pi requires all colors except five (`dist/modes/interactive/theme/theme-tokens.js`). Start from Pi's `dark` or `light` and replace the matching ones. CC has tokens with no Pi match, such as `planMode`. The user picks it in `/settings` |
| F-22 | LSP servers | QUESTION (`PROJECT.md:2347`, child-process rule) | An LSP client of our own over stdio. A registered tool gives navigation. `tool_result` of `edit` and `write` adds diagnostics | The largest item here. Pi has no LSP code to reuse |
| F-23 | Monitors | QUESTION (`PROJECT.md:2347`, child-process rule) | Start the command at `session_start`, or at the first run of the skill that `when` names. Send its lines with `pi.sendMessage` | CC starts none with `-p`, so start them in the terminal only |
| F-24 | `subagentStatusLine` in a plugin's `settings.json` | QUESTION (`PROJECT.md:2347`) | Run the command with data from RPC `status`, on `subagent:jobs-changed`. Draw it with `setWidget` | pi-subagents has no hook for its own rows, so ours stand beside them. CC marks the key as deprecated |
| F-25 | `statusLine` | NOT-APPLICABLE | `setFooter` could draw it | It is a user setting. We found no way for a plugin to set it; CC's list of allowed plugin settings was not read as code |

### 5.4 MCP

| ID | Capability | State | Mechanism | Limit |
| --- | --- | --- | --- | --- |
| F-26 | `headersHelper` under pi-mcp-adapter | OPEN-BUILDABLE | Write `requestHeadersCommand` with a small staged script. The script changes to the plugin folder, removes credential variables, and runs the helper. Its `env` holds `CLAUDE_CODE_MCP_SERVER_NAME`, `CLAUDE_CODE_MCP_SERVER_URL` and `CLAUDE_PLUGIN_ROOT` | It runs for each request, so it is slower. The adapter gives the command Pi's whole environment, and expands `${VAR}` in `args`, so the helper text must stay in the script. It overrides static headers, as in CC |
| F-27 | `headersHelper` under built-in MCP | OPEN-BUILDABLE | Run the helper with `pi.exec`, then call `registerMcpServer` with the headers | The headers are fixed until the next registration. No retry after a 401 |
| F-28 | Sign-in for a plugin's MCP server | SHIPPED-WITH-LIMIT | The two commands exist: `/mcp-auth <server>` and `/mcp login <server>`. `info` shows `needs authentication` (`orchestrators/plugin/info-mcp-status.ts:102`) | `info` does not name the command. We can close that. Under built-in MCP the state is not readable |
| F-37 | `ws` servers | QUESTION (runtime-gaps exclusion) | A stdio entry whose command is a small bridge script of ours | It is an MCP transport of our own. No implementation has WebSocket |

### 5.5 Plugin sources

| ID | Capability | State | Mechanism | Limit |
| --- | --- | --- | --- | --- |
| F-29 | `npm` source | QUESTION (`PROJECT.md:2342`, NFR-5, PSRC-01) | `npm pack --ignore-scripts` through `platform/package-manager.ts`, then unpack into a staging folder. The parser already reads the fields (`domain/source.ts:319`) | Containment checks for each tar entry. CC refuses git addresses, `file:` paths and aliases |
| F-30 | `archive` source | QUESTION (NFR-5, PSRC-01) | Download over HTTPS, check `sha256`, unpack the zip into a staging folder | The `fetch` rule admits one file. Node has no zip reader, so it needs code or a package. `headers` and `headersHelper` of the entry belong to this row |

### 5.6 Workflows

| ID | Capability | State | Mechanism | Limit |
| --- | --- | --- | --- | --- |
| F-38 | An agent type's tool limits in a workflow step | GAP-COMPANION | -- | Missing: the list on Pi's own tools (WF 3.19.1) |
| F-39 | `parallel()` and `pipeline()` never reject | GAP-COMPANION | -- | Missing in WF 3.19.1. We install scripts byte for byte |
| F-40 | `effort` and `disallowedTools` in `agent()` | GAP-COMPANION | -- | Missing in WF 3.19.1 |
| F-45 | The model knows the installed workflows | OPEN-BUILDABLE | A prompt section from `before_agent_start` with names, descriptions and `whenToUse`. It can say that a plugin command's instruction counts as the user's choice | The engine's own text still says to wait for the user |
| F-46 | Approval before the model runs a plugin workflow | OPEN-BUILDABLE | `tool_call` for the engine's `workflow` tool, then `ctx.ui.confirm` | A typed command starts the engine at once, with no event before it |

### 5.7 Order that the APIs suggest

1. **Small changes at one place:** F-01, F-02, F-03, F-05, F-15, F-16, F-28. Each uses one call or one field.
2. **One shared step for bash calls:** F-04 with F-05.
3. **One shared step for stopping a run:** F-34, then F-06.
4. **New events:** F-07, F-08, F-10, F-33, F-41, F-43.
5. **Work with a probe first:** F-14, F-17, F-19, F-31, F-32.
6. **After a maintainer's answer:** the QUESTION rows. Themes are the smallest and LSP servers the largest.

## 6. What was checked and what was not

Checked by reading:

- Pi 1.11.0: `types.d.ts`, `runner.js`, `agent-session.js`, `rpc-mode.js`, `bash.js`, the compaction types, the theme schema, `docs/extensions.md`, `docs/mcp.md`, `docs/themes.md`. A `diff -rq` against 1.12.0.
- pi-core's agent loop, for `terminate` and abort.
- SA: the public types under `src/api/`, the agent registry, memory, worktree, launch and execution code, and its documents.
- AD: config types, status, approval, request headers, prompts and the runtime events.
- WF: `workflow.ts`, `agent.ts`, `workflow-tool.ts`, `saved-commands.ts`, settings, and a diff of `src/` between 3.15.0 and 3.19.1. The 3.15.0 package was downloaded from npm and only read.
- CC: documentation pages for hooks, MCP, subagents, plugin components, the manifest, marketplaces, the terminal and settings.

Not checked:

- Nothing was run. F-03, F-04, F-14, F-17, F-19, F-31, F-32 and F-34 need a probe before a plan relies on them.
- The "unused" marks come from a text search in our code. A method reached through a destructured name could be missed.
- CC's code for the MCP `headersHelper` was not found in the binary. The contract comes from its documentation.
- "None found" in a capability column means that we saw no match in the CC documents read. The CC inventory files can still find one.
- RPC clients may ignore a message such as `setStatus`. Only Pi's side was read.
- The claim that a project MCP server's approval cannot come from another extension (`docs/mcp-compatibility.md:189`) was not checked again.
- Sentences in `docs/` that describe our own choices, not a missing API, were left out of section 3.
