# Parity ledger: skills, commands and agents

**Milestone:** parity-ledger (D-CPL-01)
**Researched:** 2026-12-26
**Upstream:** Claude Code 2.1.358
**Read against:** Pi 1.11.0 (the floor) and 1.12.0, pi-subagents 0.91.0, pi-mcp-adapter 7.0.1

## How to read this file

Each row has one state. The states are those of the brief.

| State | Meaning |
|---|---|
| SHIPPED | Works today. The row names the code or the scenario. |
| SHIPPED-WITH-LIMIT | Works, with the limit that the row names. |
| OPEN-BUILDABLE | Not done. The row names the API that can carry it. |
| GAP-PI, GAP-COMPANION | No API carries it. The row names the missing API. |
| DECLINED | A recorded decision says no. |
| QUESTION | Only a project rule or an earlier exclusion stands in the way. |
| NOT-APPLICABLE | It has no meaning for a plugin on Pi. |

Short names: `EXT` is `extensions/pi-claude-marketplace`. `F` is `features`. `PS` is the pi-subagents 0.91.0 package. `types.d.ts` is Pi's `dist/core/extensions/types.d.ts`.

### What was checked, and how

- **Claude Code docs.** Fetched from code.claude.com as Markdown: skills, sub-agents, plugins-reference, permissions, model-config, errors, host-marketplace and the changelog.
- **Claude Code binary.** Read with `strings` and `grep` only. Its code is bytecode, so only texts are readable: field descriptions, warnings and messages. The field schemas could not be extracted as code. The field lists below come from those texts and the docs.
- **Pi.** Type declarations and source. `types.d.ts` of 1.11.0 and 1.12.0 are the same file byte for byte.
- **pi-subagents.** Source, docs and changelog of 0.91.0, read and not run.
- **Our code.** Read. The scenarios are cited from their titles. No scenario and no test was run for this file, so SHIPPED means "code and scenario exist".
- An API named in an OPEN-BUILDABLE row was read, not tried. A row says so when a point needs a trial first.

## 1. Skill frontmatter

| ID | Field and accepted values | State | Evidence, limit or API |
|---|---|---|---|
| SK-01 | `name`: string | SHIPPED | `F/skill/frontmatter.feature:359,377`, `F/skill/aliases.feature:14` |
| SK-02 | `description`: string; without it, the first line of the body | SHIPPED | `F/skill/listing.feature:6,23,45` |
| SK-03 | `when_to_use`: string, added to the description; 1,536 characters for both | SHIPPED | `EXT/bridges/skills/frontmatter-degrade.ts:71,84`, `F/skill/listing.feature:73` |
| SK-04 | `argument-hint`: string or bracket list | SHIPPED | `F/skill/aliases.feature:255,356`. It shows on the alias rows. |
| SK-05 | `arguments`: string split on spaces, or a list | SHIPPED | `EXT/domain/argument-substitution.ts:275`, `F/skill/invocation.feature:117` |
| SK-06 | `disable-model-invocation: true` | SHIPPED | `F/skill/frontmatter.feature:254,278`, `F/skill/model-reads.feature:176` |
| SK-07 | `disable-model-invocation` in the other true words: `yes`, `on`, `1`, any case (SKILL-03) | OPEN-BUILDABLE | Pi tests `=== true` (`dist/core/skills.js:262`), and so do we (`EXT/bridges/agents/skill-preload.ts:90`, `EXT/orchestrators/skill-invocation.ts:466`). Write the literal `true` at staging. `EXT/domain/user-invocable.ts` already reads the words for the other field. |
| SK-08 | `user-invocable: false`: a typed start is refused | SHIPPED | `EXT/domain/user-invocable.ts:28`, `F/skill/typed-refusal.feature:13,197,252` |
| SK-09 | `user-invocable: false`: the item is hidden from the `/` menu | QUESTION | D-RG8-04 keeps Pi's own `/skill:` row and calls it a Pi gap. For the terminal menu that is wrong. `mergeAliasSuggestions` in `EXT/edge/skill-aliases.ts` already removes Pi's row of a skill, through `ctx.ui.addAutocompleteProvider`. The maintainer confirmed D-RG8-04 on that premise, and D-ALM-01 repeats it. |
| SK-10 | `allowed-tools`: string or list; no permission prompt for these tools | NOT-APPLICABLE | Pi never asks before a tool runs, so there is no prompt to skip. |
| SK-11 | `disallowed-tools`: string or list; names, `Tool(rule)`, MCP names, `*` | SHIPPED | `EXT/orchestrators/run-settings/tool-limits.ts:231`, `F/skill/run-tool-limits.feature:8,1193,1266` |
| SK-12 | `disallowed-tools` for one of the user's own MCP servers (OWNSERVERLIMIT-01) | OPEN-BUILDABLE | Missed: the direct tool `srv_echo`, the proxy call with `"server": "srv"`, and the proxy `mcp__srv`. A `tool_call` handler sees the name and the input of each. `pi.getAllTools()` gives the source that proves a tool is the adapter's. The rule for `mcp__*` already uses that proof (`EXT/orchestrators/run-settings/mcp-limits.ts:304`). To test: how a direct tool maps back to its server. |
| SK-13 | `disallowed-tools` in a subagent of Pi's own process (FGCHILDLIMIT-01) | OPEN-BUILDABLE | `EXT/child-hooks.ts` loads in each such child and judges nothing. The offer in `EXT/shared/child-hooks-slot.ts` can also hold the open limits. `EXT/fork-child.ts:108` shows the same check in a fork's child. |
| SK-14 | `model`: alias, full id, `inherit`; a typed start only | SHIPPED | `EXT/domain/claude-model.ts`, `F/skill/run-model.feature:7,99` |
| SK-15 | `model` aliases select the current models | OPEN-BUILDABLE | Since 2.1.354 `opus` is Opus 5.6 and `sonnet` is Sonnet 5.6 (model-config). `MODEL_MAP` in `EXT/domain/claude-model.ts` still names 5.5 for `opus`, `best`, `sonnet` and `opusplan`. Pi 1.11.0 lists `claude-opus-5-6` and `claude-sonnet-5-6`. The table of `EXT/domain/components/hooks/claude-model-names.ts` lacks both names too. |
| SK-16 | `effort`: `low`, `medium`, `high`, `xhigh`, `max` | SHIPPED | `EXT/domain/run-settings.ts:34`, `F/skill/run-effort.feature:7,125` |
| SK-17 | `effort` of the skill in a child it starts, when the agent sets none (SKEFFCHILD-01) | OPEN-BUILDABLE | The backlog says the child cannot tell where its level came from. The main session can: it wrote the agent file. A `tool_call` handler may change the input (`types.d.ts:1140-1149`), and the call's `model` takes a level suffix (`PS/src/extension/schemas.js:229`). A workflow child needs a trial. |
| SK-18 | `context: fork` or `inline` | SHIPPED | `EXT/domain/fork-plan.ts`, `F/skill/fork.feature:7,638,797` |
| SK-19 | `agent`: a built-in or plugin agent | SHIPPED | `F/skill/fork.feature:212,250,287` |
| SK-20 | `background: false` waits; `true` or nothing runs in the background | SHIPPED | `F/skill/fork.feature:7,638` |
| SK-21 | `background` in the other false words: `off`, `0`, any case | OPEN-BUILDABLE | `EXT/domain/fork-plan.ts:30` knows `false`, `"false"` and `"no"` only. The changelog gives Claude Code's boolean words for frontmatter. These values were not probed upstream for this field. |
| SK-22 | `hooks`: a map of events | SHIPPED | `F/skill/hooks.feature:7,403`. The events belong to the hooks ledger. |
| SK-23 | `paths`: string or list of globs | NOT-APPLICABLE | It has no effect in a plugin's skill in Claude Code either (`docs/research/claude-skill-fields-without-effect.md`, runs of 2.1.357). Install names it. |
| SK-24 | `shell`: `bash` or `powershell` | SHIPPED | `EXT/platform/prompt-shell.ts:225`, `F/skill/invocation.feature:323` |
| SK-25 | `metadata`: map | NOT-APPLICABLE | It only describes the skill. No effect in Claude Code. |
| SK-26 | `license`: string | NOT-APPLICABLE | As SK-25. |
| SK-27 | `compatibility`: string | NOT-APPLICABLE | As SK-25. The binary holds a text about a `compatibility` line in a Skill result. When it shows is not known. |
| SK-28 | YAML that does not parse: repair, then the body with no fields | SHIPPED | `EXT/shared/frontmatter-repair.ts`, `F/skill/run-tool-limits.feature:1414` |
| SK-29 | Size limit: frontmatter over 64 KB is refused | OPEN-BUILDABLE | A search of the skill readers found no such limit. A length check in `EXT/domain/skill-source-frontmatter.ts` carries it. It protects only; no plugin gains a feature. |
| SK-30 | A YAML alias in a field that decides how a skill runs (RUNFIELDALIAS-01) | OPEN-BUILDABLE | Staging rewrites `name`, so another field that points at it changes. Compare `model`, `effort`, `context` and the two invocation fields as `assertLimitsAndAgent` compares `agent`. |

### Fields with no state

The changelog (2.1.186) names the skill keys `display-name`, `default-enabled`, `fallback` and `metadata.*`, in three spellings. The skills page does not document them. The binary holds no readable text that says what they do in a plugin's skill. They need a probe before they can get a state. The same holds for the strings `improved_by`, `skill_created_by`, `originSessionId` and `_initialPrompt`.

## 2. Command frontmatter

A plugin command takes the fields of a skill. A row stands here for each field, because the command bridge is separate code.

| ID | Field | State | Evidence, limit or API |
|---|---|---|---|
| CM-01 | `name` | SHIPPED | `F/slash-command/aliases.feature:13,147`. One upstream fragment suggests that a nested command keeps its folder (CMDNESTNAME-01). Not proven. |
| CM-02 | `description` | SHIPPED | `F/slash-command/listing.feature:7,25,45` |
| CM-03 | `when_to_use` | SHIPPED | `EXT/orchestrators/command-invocation.ts:445`, in the text the model reads |
| CM-04 | `argument-hint` | SHIPPED | `F/slash-command/frontmatter.feature:201` |
| CM-05 | `arguments` | SHIPPED | `F/slash-command/invocation.feature:28` |
| CM-06 | `disable-model-invocation: true` | SHIPPED | `F/slash-command/model-runs.feature:103` |
| CM-07 | `disable-model-invocation` in the other true words (CMD-03) | OPEN-BUILDABLE | `EXT/orchestrators/command-invocation.ts:383,434` test `=== true`. Our own code reads the field, so a shared word rule is enough. |
| CM-08 | `user-invocable: false`: refused when typed | SHIPPED | `F/slash-command/typed-refusal.feature:13` |
| CM-09 | `user-invocable: false`: hidden from the menu | QUESTION | As SK-09. Pi's template row can be removed in the same wrapper. |
| CM-10 | `allowed-tools` | NOT-APPLICABLE | As SK-10. |
| CM-11 | `disallowed-tools` | SHIPPED | `F/slash-command/run-tool-limits.feature:8,54`. SK-12 and SK-13 apply here too. |
| CM-12 | `model` | SHIPPED | `F/slash-command/run-model.feature:7,35`. SK-15 applies here too. |
| CM-13 | `effort` | SHIPPED | `F/slash-command/run-effort.feature:7,36` |
| CM-14 | `context`, with `agent` | SHIPPED | `F/slash-command/fork.feature:29,59` |
| CM-15 | `background` | SHIPPED | `F/slash-command/fork-background.feature:26`. SK-21 applies here too. |
| CM-16 | `shell` | SHIPPED | `F/slash-command/invocation.feature:310` |
| CM-17 | `hooks` | NOT-APPLICABLE | Claude Code ignores it in a command file (probe of 2.1.348). Install names it. |
| CM-18 | `paths` | NOT-APPLICABLE | No effect in Claude Code. Install names it. |
| CM-19 | `metadata`, `license`, `compatibility` | NOT-APPLICABLE | No effect in Claude Code. |

## 3. Manifest forms

| ID | Form | State | Evidence, limit or API |
|---|---|---|---|
| MF-01 | `skills`: a path or a list; adds to `skills/` | SHIPPED | `EXT/domain/component-paths.ts:660-676`, `F/skill/collisions.feature:102` |
| MF-02 | `skills: "."` or `"./"`: the root is a skill | SHIPPED | The declared root folder is discovered as one skill (`EXT/domain/skill-discovery.ts:280`) |
| MF-03 | `skills` of an entry whose source is the marketplace root | SHIPPED | `F/skill/root-source-entries.feature:28` |
| MF-04 | `commands`: a path or a list; replaces `commands/` | SHIPPED | `F/slash-command/manifest-forms.feature:7,106,194` |
| MF-05 | `commands`: a map with `source` | SHIPPED | `F/slash-command/manifest-forms.feature:265,559` |
| MF-06 | `commands`: a map with `content` | SHIPPED | `F/slash-command/manifest-forms.feature:624,672` |
| MF-07 | Map keys `description`, `argumentHint`, `model` | SHIPPED | `F/slash-command/manifest-forms.feature:624,699,732` |
| MF-08 | Map key `allowedTools` | NOT-APPLICABLE | As SK-10. The bridge does not carry it. |
| MF-09 | `agents`: a path or a list of `.md` files; replaces `agents/` | SHIPPED | `F/agent/listing.feature:211` |

## 4. Body features

| ID | Feature | State | Evidence, limit or API |
|---|---|---|---|
| BD-01 | `$ARGUMENTS` | SHIPPED | `EXT/domain/argument-substitution.ts:243`, `F/skill/invocation.feature:117` |
| BD-02 | `$ARGUMENTS[N]` and `$N`, from 0 | SHIPPED | Same scenario |
| BD-03 | `$name` for a name in `arguments` | SHIPPED | Same scenario |
| BD-04 | `ARGUMENTS: <text>` at the end when no placeholder took them | SHIPPED | `EXT/domain/argument-substitution.ts:243` |
| BD-05 | `\$` keeps the dollar sign | SHIPPED | Same function |
| BD-06 | `${CLAUDE_SESSION_ID}`, `${CLAUDE_EFFORT}` | SHIPPED | `F/skill/invocation.feature:152`, `F/slash-command/invocation.feature:63` |
| BD-07 | `${CLAUDE_SKILL_DIR}`, `${CLAUDE_PROJECT_DIR}`, `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}` | SHIPPED | `F/skill/invocation.feature:178,204` |
| BD-08 | `${user_config.KEY}` | SHIPPED | `F/skill/options.feature:7`, `F/slash-command/options.feature:7` |
| BD-09 | `` !`command` `` in a typed start | SHIPPED | `EXT/domain/context-injection.ts:183`, `F/skill/invocation.feature:54` |
| BD-10 | ```` ```! ```` block | SHIPPED | `F/skill/invocation.feature:276` |
| BD-11 | `!` output: stderr mixed with stdout | OPEN-BUILDABLE | `EXT/domain/context-injection.ts` keeps the two apart. D-CF1-02 records it with no Pi reason. `EXT/platform/prompt-shell.ts` starts the process, so it can join the streams. |
| BD-12 | `!` output over the limit goes to a file, with a preview in the text (PROMPTSHELL-01) | OPEN-BUILDABLE | Our output has no limit. The saved hook output of D-PG5-15 has the same form (`atomicWriteText` in `EXT/shared/atomic-json.ts`). |
| BD-13 | `!` with a search command that ends with 1 does not stop the start | OPEN-BUILDABLE | We stop on every code but 0. The rule is a check in `EXT/domain/context-injection.ts`. Read the exact command list first. |
| BD-14 | `!` in a skill or command that the model starts | OPEN-BUILDABLE | D-CF1-03 leaves the line as text. `EXT/edge/command-tool.ts` builds the tool result itself, so it can run the line. For a skill see IN-05. |
| BD-15 | The `PreSkillShellCommand` hook (SKILLSHELLHOOK-01) | OPEN-BUILDABLE | We start each `!` command ourselves, so our hooks bridge can run the event before it. The hooks ledger owns the row; count it there. |
| BD-16 | `@file` that the author wrote | SHIPPED | `EXT/domain/file-mentions.ts:140`, `F/skill/invocation.feature:350` |
| BD-17 | `@folder` gives a listing | QUESTION | D-PG11-06 says text files only. `node:fs` can list the folder. |
| BD-18 | `@image` and `@pdf` | OPEN-BUILDABLE | An `input` handler can return images with the text, and our code already passes on the images of the line (`EXT/edge/input-transform.ts:14`). Pi has no PDF content type, so a PDF stays text. D-PG11-06 stands in the record and needs an amendment. |
| BD-19 | `@file` from arguments or from `!` output | DECLINED | D-PG11-02, confirmed by the maintainer on 2026-11-16. The reason given is that Pi has no read permission rules. |
| BD-20 | `ultrathink` in a prompt or a skill body | OPEN-BUILDABLE | No code reads the word. A `before_agent_start` handler can add Claude Code's instruction as a message, and `pi.setThinkingLevel` can raise the level for the run. The run record already restores a level. |
| BD-21 | `CLAUDE_CODE_DISABLE_ULTRATHINK=1` | OPEN-BUILDABLE | Part of BD-20. |
| BD-22 | The setting `disableSkillShellExecution` | OPEN-BUILDABLE | No code reads it. A key in our config files can carry it, as `allowedHttpHookUrls` does (`EXT/persistence/config-io.ts:79`). |


## 5. Discovery, names and the listing

| ID | Rule | State | Evidence, limit or API |
|---|---|---|---|
| DN-01 | `skills/<folder>/SKILL.md` | SHIPPED | `EXT/domain/skill-discovery.ts:475`, `F/skill/listing.feature:6` |
| DN-02 | A `SKILL.md` two folders down is not a skill | SHIPPED | Claude Code does not register it for a plugin either. |
| DN-03 | An undeclared `SKILL.md` at the plugin root, with no `skills/` folder and no `skills` field, is one skill (SKILL-06) | OPEN-BUILDABLE | We discover it only when the manifest declares the root. `EXT/domain/component-paths.ts:660-676` can add the root path in that case. The name is the frontmatter `name`, then the folder. For a git source, the folder name of our clone is a key, so the fallback must be the plugin name. |
| DN-04 | A link to a skill folder or a `SKILL.md`, with its target in the same plugin or marketplace (SKILL-05) | QUESTION | `EXT/domain/skill-discovery.ts:264-274` refuses every link, with no message. Claude Code follows a link inside the plugin and copies the target of a link into the same marketplace (host-marketplace). `fs.realpath` and `EXT/shared/path-safety.ts` can carry the same rule. Only rule D-14 and the unanswered PRD decision 16 stand in the way. |
| DN-05 | The same for a file or folder under `commands/` | QUESTION | `EXT/bridges/commands/discover.ts:354` (D-14, PS-1). |
| DN-06 | The same for a file or folder under `agents/`, and a declared agent file that is a link | QUESTION | `EXT/bridges/agents/discover.ts:14-24` (T-03-27). |
| DN-07 | A link out of the marketplace is skipped | SHIPPED | The refusal of all links covers it. |
| DN-08 | `commands/a/b.md` is `/plugin:a:b` | SHIPPED | `F/slash-command/listing.feature:95` |
| DN-09 | Command files and folders whose name starts with a dot | QUESTION | Claude Code registers them. CM-4 skips them (`F/slash-command/listing.feature:137`). No Pi gap: our agents bridge reads such files. |
| DN-10 | Agent files in subfolders, dot files, and `.MD` | SHIPPED | `F/agent/listing.feature:125,154` |
| DN-11 | `/plugin:folder`, `/plugin:name` and the bare `/name` for a skill | SHIPPED | `F/skill/aliases.feature:14` |
| DN-12 | `/plugin:file` in full for a command whose file starts with the plugin name | SHIPPED | `F/slash-command/aliases.feature:41`. Pi's own name stays short (D-141-01), and the alias closes the difference. |
| DN-13 | A command and a skill with one name: the command wins | SHIPPED | `F/skill/collisions.feature:13,56` |
| DN-14 | Two items with one bare name: the first wins | SHIPPED | `F/skill/aliases.feature:41`, `F/slash-command/aliases.feature:68` |
| DN-15 | The model sees each skill's name and description | SHIPPED | Pi's `formatSkillsForPrompt` (`dist/core/skills.js:283`) |
| DN-16 | The model sees each command's name and description | SHIPPED | `F/slash-command/model-runs.feature:22` |
| DN-17 | Listing budget: 1% of the context; names always stay | OPEN-BUILDABLE | Neither Pi's skill list nor our command list has a total limit. `before_agent_start` gives a mutable `skills` list, and we write the command list ourselves. `ctx.getContextUsage()` and the model give the window. |
| DN-18 | The settings `skillListingBudgetFraction`, `skillListingMaxDescChars` and `SLASH_COMMAND_TOOL_CHAR_BUDGET` | OPEN-BUILDABLE | Part of DN-17. The cap of 1,536 is fixed in our code. |
| DN-19 | The plugin's root `CLAUDE.md` is not loaded | SHIPPED | We load none, as Claude Code. |
| DN-20 | The setting `strictPluginOnlyCustomization` | NOT-APPLICABLE | It turns off the user's own Claude Code files. It gives a plugin nothing. |

## 6. How a skill or command starts

| ID | Way | State | Evidence, limit or API |
|---|---|---|---|
| IN-01 | The user types it at the start of a message | SHIPPED | `EXT/orchestrators/skill-invocation.ts:311`, `F/skill/invocation.feature:8`, `F/slash-command/invocation.feature:7` |
| IN-02 | The user types it over RPC | SHIPPED | `F/skill/invocation.feature:230` |
| IN-03 | Up to six skills at the start of one message | OPEN-BUILDABLE | We read one name. An `input` handler gets the whole text and can return several bodies. A stack stops at a skill that forks. |
| IN-04 | `/name` later in a message lets the model start a skill with `disable-model-invocation` | OPEN-BUILDABLE | The `input` handler sees the word. It needs the tool of IN-05, which can then allow that skill for the message. |
| IN-05 | The model starts a skill with the Skill tool, with arguments and `!` lines (SKILLMODEL-01) | OPEN-BUILDABLE | Today the model reads `SKILL.md`, and the read gets no arguments and runs no `!`. `pi.registerTool` can carry a tool for skills, as `EXT/edge/command-tool.ts` does for commands. The backlog waits for a new Pi hook; none is needed. |
| IN-06 | The model starts a command, with arguments | SHIPPED | `F/slash-command/model-runs.feature:63` |
| IN-07 | The model starts a skill or command that forks | SHIPPED | `F/skill/fork.feature:476,766`, `F/slash-command/fork.feature:44` |
| IN-08 | A second start with the same content gives a short note | OPEN-BUILDABLE | We send the body again. Our tool and `input` handler write the text, so a list of started items for the session is enough. |
| IN-09 | After a compaction, the started skills come back: 5,000 tokens each, 25,000 in all | OPEN-BUILDABLE | The settings and hooks stay (`F/skill/run-effort.feature:425`), and the body does not. The `session_compact` event (`types.d.ts:1267`) and a hidden message can carry it. |
| IN-10 | The rules `Skill`, `Skill(name)` and `Skill(name *)` in `disallowed-tools` | SHIPPED | `EXT/orchestrators/run-settings/start-limits.ts:343,397`, `F/skill/run-tool-limits.feature:855,908` |
| IN-11 | The rules `Agent`, `Agent(type)` and `Task(type)` in `disallowed-tools` | SHIPPED | `F/skill/run-tool-limits.feature:308,391` |
| IN-12 | The rules `Agent(model:x)` and `Agent(isolation:x)` in `disallowed-tools` | OPEN-BUILDABLE | `judgeAgentCall` (`EXT/orchestrators/run-settings/start-limits.ts:295`) reads the type. The call's `model` and `worktree` are in the same input. First check that Claude Code reads the forms in this field and not only in the settings. |
| IN-13 | `Skill(...)` and `Agent(...)` rules in the user's settings | NOT-APPLICABLE | Pi has no permission rules, and a plugin cannot set them. |
| IN-14 | `/skill-doctor` | NOT-APPLICABLE | A Claude Code command about the user's own setup. |
| IN-15 | A scheduled task starts a skill | NOT-APPLICABLE | The scheduler is a feature of Claude Code that the user sets up. A plugin's skill declares nothing for it, and Pi has no scheduler. |
| IN-16 | A line that another extension sends | DECLINED | D-CF2-05: it passes through. Claude Code has no such source. |

## 7. Forks

| ID | Feature | State | Evidence, limit or API |
|---|---|---|---|
| FK-01 | A waiting fork, typed or by the model | SHIPPED | `EXT/orchestrators/fork/run-fork.ts:410`, `F/skill/fork.feature:7,476` |
| FK-02 | A background fork, typed or by the model | SHIPPED | `F/skill/fork.feature:638,766` |
| FK-03 | It waits when the same fork still runs | SHIPPED | `F/skill/fork.feature:700`. The list is lost at `/reload`. |
| FK-04 | It waits in print and JSON mode | SHIPPED | `F/skill/fork.feature:74` |
| FK-05 | `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` makes each fork wait | OPEN-BUILDABLE | No code reads it. `EXT/domain/fork-plan.ts:44` decides who waits. |
| FK-06 | Escape stops a waiting fork | SHIPPED | `F/skill/fork.feature:870` |
| FK-07 | The fork's child runs with the skill's `model` and `effort` | SHIPPED | `F/skill/run-model.feature:440`, `F/skill/fork.feature:327` |
| FK-08 | The fork's child keeps the tool limits | SHIPPED | `F/skill/fork.feature:432` |
| FK-09 | The fork's child loads the global context file | OPEN-BUILDABLE | A runtime agent takes `inheritGlobalContext`. `EXT/domain/fork-agent.ts:28` has no such field. |
| FK-10 | A fork to `Explore` or `Plan` starts with no context file | OPEN-BUILDABLE | `EXT/domain/fork-agent.ts:97` sets `inheritProjectContext: true`. Set it to `false`. |
| FK-11 | A fork to a plugin agent gives the agent its memory | OPEN-BUILDABLE | A runtime agent refuses `memory` (`PS/src/agents/runtime-agent-registry.js:155`). `EXT/fork-child.ts` loads in the child and can add the notes to the prompt. The memory tools are already in the agent's list. |
| FK-12 | A waiting fork offers the plugin's MCP tools (FGCHILDHOOK-01) | OPEN-BUILDABLE | A foreground child takes the MCP servers that a required child extension registers (`PS/docs/agents.md`). This works for Pi's built-in MCP. Under pi-mcp-adapter it needs a trial. |
| FK-13 | A fork starts another fork | QUESTION | D-RG6-06 stops at one level. pi-subagents allows two levels by default. The waiting child would need its own start point. |
| FK-14 | The end of a background fork gives Claude Code's text | OPEN-BUILDABLE | RPC `spawn` in 0.91.0 always sends pi-subagents' own notice, with no option to turn it off (SAGAP-08). A `context` handler may replace messages before each model call (`types.d.ts:1133,1273`), so the model can read Claude Code's text. The row on the screen stays pi-subagents' own. To test: how to tell our fork's notice from others in one batch. |
| FK-15 | A fork that reaches its agent's `maxTurns` is reported as partial | OPEN-BUILDABLE | Part of AF-07. |

## 8. Agent frontmatter

| ID | Field and accepted values | State | Evidence, limit or API |
|---|---|---|---|
| AF-01 | `name`: string | SHIPPED | `F/agent/listing.feature:7` |
| AF-02 | A `name` over 256 characters gives way to the file name | OPEN-BUILDABLE | A length check in `EXT/bridges/agents/convert.ts`. Not found in our code. |
| AF-03 | `description`: string; Claude Code's fallback without it | SHIPPED | `F/agent/listing.feature:62` |
| AF-04 | `model`: alias, full id | QUESTION | It works only with `--map-model` (`F/agent/frontmatter.feature:485,547`). Without the flag the agent runs on the session's model. The opt-in is rule AG-7 and D-PG7-11. A skill's `model` needs no flag (D-RG7-01), and that path checks for a key first. |
| AF-05 | `model: inherit` | SHIPPED | `F/agent/frontmatter.feature:1453` |
| AF-06 | `model` by family, resolved at the run (AGENT-07c) | OPEN-BUILDABLE | `pi.registerVirtualModel` (`types.d.ts:1493`). The open question S10 is answered: a foreground child does not see the parent's virtual models, and a required child extension that registers them fixes it (`PS/CHANGELOG.md:725`). `EXT/child-hooks.ts` is such an extension. Until then SK-15 applies to `--map-model` too. |
| AF-07 | `maxTurns`: a whole number | OPEN-BUILDABLE | pi-subagents has no turn limit, and we do not need one. Pi sends `turn_end` in the child (`types.d.ts:875-881`). Our code already runs in both kinds of child: `EXT/bridges/hooks/child-lane.ts` and `EXT/index.ts`. It can stop with `ctx.abort()` or refuse further calls with `terminate`. The main session can add the partial mark at `tool_result`. To test: how pi-subagents reports a child that ends this way. |
| AF-08 | `effort`: `low` to `max` | SHIPPED | `F/agent/frontmatter.feature:447` |
| AF-09 | `effort`: a whole number | OPEN-BUILDABLE | `EXT/bridges/agents/convert.ts:627` drops it with a warning. Map it to the nearest level. The exact number would need `before_provider_request` in the child. What the number means upstream was not found. |
| AF-10 | `tools`: string or list, `Tool(rule)`, `*` | SHIPPED | `F/agent/frontmatter.feature:608`, `F/agent/invocation.feature:221,246`. The part in parentheses is ignored in both programs. |
| AF-11 | `tools` that is empty, or `disallowedTools` that removes every entry: the agent starts with no tools (AGENT-10) | OPEN-BUILDABLE | We refuse the whole plugin (`EXT/bridges/agents/convert.ts:1142`). pi-subagents reads an empty `tools:` as no tools (`PS/docs/agents.md:585`). |
| AF-12 | `tools` whose names all mean nothing: the start is refused, the plugin loads (AGENT-10) | OPEN-BUILDABLE | We refuse the whole plugin. Write the agent, and refuse its start in our `tool_call` handler with Claude Code's text. |
| AF-13 | `disallowedTools`: string or list | SHIPPED | `F/agent/frontmatter.feature:1356,1419` |
| AF-14 | `disallowedTools: mcp__*` | SHIPPED | `docs/agents-compatibility.md:78`. A direct tool of the user's own server stays. |
| AF-15 | `disallowedTools: mcp__server` with no `tools` list (AGTSERVERDENY-01) | OPEN-BUILDABLE | Under built-in MCP, a pattern in `excludeTools`. Under the adapter, the child can judge its own `mcp` calls, as SK-13 would. |
| AF-16 | `tools: mcp__server__*` and `mcp__server__tool` | SHIPPED | `F/agent/frontmatter.feature:421` |
| AF-17 | `skills`: a skill of the same plugin | SHIPPED | `F/agent/invocation.feature:40,86,119` |
| AF-18 | `skills`: a skill of another plugin (AGTSKILL-01) | OPEN-BUILDABLE | `EXT/bridges/agents/convert.ts:680` drops it. Our records name the staged skills of every plugin. The text is fixed at install, so an update of the other plugin must stage the agent again. |
| AF-19 | `skills`: at most 32 | OPEN-BUILDABLE | We have no limit. One check in `EXT/bridges/agents/convert.ts:680`. |
| AF-20 | `memory: user` and `memory: project` | SHIPPED-WITH-LIMIT | `F/agent/invocation.feature:418,469`. The folders, the 16 KiB limit and the prompt text are those of pi-subagents. The limit can be closed: our child extension can write Claude Code's text and use its folders. |
| AF-21 | `memory: local` | QUESTION | D-RG15-02 drops it, because pi-subagents has two scopes. Our child extension can read and add notes from a private folder that we choose. A choice of folder is needed, and NFR-10 must name it. |
| AF-22 | `background: true` | SHIPPED | `F/agent/frontmatter.feature:421`. We read the word `true` only (`EXT/bridges/agents/convert.ts:1097`). |
| AF-23 | `background: false` | SHIPPED-WITH-LIMIT | An agent with plugin MCP tools always runs in the background (D-CF6-10). FK-12 would close the limit. |
| AF-24 | `isolation: worktree` | QUESTION | D-RG15-04 ignores it by decision (AGTWORKTREE-01). Its reason is that pi-subagents refuses a project with changes. A `subagent` call also takes `cwd` (`PS/src/extension/schemas.js:207`). So we can make the worktree with our own git and set `cwd` in our `tool_call` handler. That path has no clean check. It writes outside the roots of NFR-10. |
| AF-25 | `omitClaudeMd: true` | OPEN-BUILDABLE | Write `inheritProjectContext: false` and `inheritGlobalContext: false`. We write a fixed `true` (`EXT/bridges/agents/frontmatter.ts:449`). |
| AF-26 | `autoCompactWindow`: 100,000 or more | OPEN-BUILDABLE | Our code in the child can call `ctx.getContextUsage()` at `turn_end` and then `ctx.compact()`. To test: a compaction in the middle of a child's run. |
| AF-27 | `color`: eight names | GAP-COMPANION | pi-subagents 0.91.0 has no color for an agent file, a runtime agent or a call. It draws the row of its tool itself. |
| AF-28 | `experimental.cacheTtl`: `5m` or `1h` | OPEN-BUILDABLE | `before_provider_request` can change the request in the child (`types.d.ts:1276`). It works only for Anthropic requests. |
| AF-29 | `permissionMode` | NOT-APPLICABLE | Claude Code ignores it in a plugin agent. Install says so. |
| AF-30 | `hooks` | NOT-APPLICABLE | As AF-29. |
| AF-31 | `mcpServers` | NOT-APPLICABLE | As AF-29. |
| AF-32 | `initialPrompt` | NOT-APPLICABLE | As AF-29. |
| AF-33 | `observer`, `observerMessage`, `observeSubagents`, `observeToolResults` | NOT-APPLICABLE | Not documented, and ignored in a plugin agent. Our own notes name the first three and not `observeToolResults`. |
| AF-34 | A file that does not parse loads under its file name | SHIPPED | `F/agent/frontmatter.feature:974` |
| AF-35 | A file with lone carriage returns is repaired (RUNFIELDALIAS-01) | OPEN-BUILDABLE | `withoutLoneCr` before the repair in `EXT/bridges/agents/frontmatter.ts`. |

### Tool names in `tools` and `disallowedTools`

| ID | Claude Code tool | State | Evidence, limit or API |
|---|---|---|---|
| AT-01 | `Read`, `Bash`, `Edit`, `Write`, `Grep`, `Glob`, `LS` | SHIPPED | `EXT/bridges/agents/convert.ts:82` |
| AT-02 | `Agent`, `Task` | SHIPPED | `F/agent/frontmatter.feature:1322`, `F/agent/invocation.feature:305` |
| AT-03 | `Skill`, `Skill(rule)` | SHIPPED-WITH-LIMIT | `F/agent/frontmatter.feature:650`. The child sees Pi's skill list. The rule does not narrow it. The tool of IN-05 in the child would close that. |
| AT-04 | `PowerShell` (AGENT-11) | OPEN-BUILDABLE | Pi has a `powershell` tool. Add it to `TOOL_MAP`. |
| AT-05 | `WebFetch` | QUESTION | CCTOOLS-01: `pi.registerTool` can carry it. The maintainer left it out, and NFR-5 needs a row. |
| AT-06 | `WebSearch` | QUESTION | As AT-05. It also needs a search service. |
| AT-07 | `TodoWrite` and the task tools | QUESTION | As AT-05, with no network. Claude Code itself offers these tools by default only on Opus 4.7, Sonnet 4.6, Haiku 4.5 and older models. |
| AT-08 | `NotebookEdit` | QUESTION | As AT-05, with no network. |
| AT-09 | `AskUserQuestion` | NOT-APPLICABLE | Claude Code takes it from every subagent. As a tool of the main session it is part of CCTOOLS-01. |
| AT-10 | `Workflow` | NOT-APPLICABLE | Claude Code gives it to no subagent. We do the same (`F/agent/frontmatter.feature:1390`). |

## 9. Agents at run time

| ID | Feature | State | Evidence, limit or API |
|---|---|---|---|
| AR-01 | The body is the whole system prompt | SHIPPED | `F/agent/invocation.feature:7` |
| AR-02 | The agent loads the project's context files | SHIPPED | `EXT/bridges/agents/frontmatter.ts:449` |
| AR-03 | The agent loads the user's global context file (AGENT-08) | OPEN-BUILDABLE | `inheritGlobalContext: true` in the agent file (`PS/src/agents/agents.js:2060-2065`). PRD decision 22 was never answered. It makes each agent's prompt longer. |
| AR-04 | The agent gets a git status snapshot | OPEN-BUILDABLE | `before_agent_start` in the child can add a section. git's network-free lane can read it. Explore and Plan get none. |
| AR-05 | The main model sees each agent's name and description before it calls | OPEN-BUILDABLE | We write `advertise: true`, and pi-subagents 0.91.0 does not read it (AGTADVERT-01). The model learns the names from `subagent_agents` or from a failed call. `before_agent_start` lets us add a prompt section with our own agents. |
| AR-06 | The model starts an agent by name | SHIPPED | `F/agent/invocation.feature:7,268` |
| AR-07 | The user starts an agent with `@agent-plugin:name` | OPEN-BUILDABLE | pi-subagents has `/run <agent>`. An `input` handler can read the mention, and `ctx.ui.addAutocompleteProvider` can offer it. |
| AR-08 | The call sets `model`, `effort` and `cwd` | SHIPPED | pi-subagents' own call has them. `effort` is the suffix of `model`. |
| AR-09 | The call sets `isolation: worktree` | SHIPPED-WITH-LIMIT | pi-subagents carries it (`PS/src/extension/public-execution.js:85-94`). It refuses a project with changes. AF-24 names the way out. |
| AR-10 | The call runs in the background | SHIPPED | pi-subagents carries it. |
| AR-11 | The call gives the agent a name for later messages | OPEN-BUILDABLE | pi-subagents finds a run by its id only. Its call takes a `label` (`PS/src/extension/schemas.js:253`). Our `tool_call` handler can turn a label into the run's id in a later `subagent_resume` or `subagent_steer` call. To test: which result field gives the id. |
| AR-12 | The model continues a finished agent (`SendMessage`) | SHIPPED-WITH-LIMIT | `subagent_resume` carries it, by id only. No scenario runs it for a plugin agent. |
| AR-13 | An agent starts agents, three levels deep | SHIPPED-WITH-LIMIT | `F/agent/invocation.feature:305,340`. pi-subagents stops at two levels by default. The user can set `maxSubagentDepth: 3`. An agent file can only lower it. |
| AR-14 | `CLAUDE_CODE_SUBAGENT_MODEL` | OPEN-BUILDABLE | A `tool_call` handler can fill `model` when neither the call nor the agent sets one. |
| AR-15 | An agent as the main thread: the `agent` key of a plugin's `settings.json` | OPEN-BUILDABLE | We read `settings.json` as an unsupported part (`EXT/domain/unsupported-components.ts:67`). `before_agent_start` can replace the prompt, `pi.setActiveTools` sets the tools and `pi.setModel` the model. |
| AR-16 | `--agent plugin:name` at the start | OPEN-BUILDABLE | `pi.registerFlag` (`types.d.ts:1311`), then as AR-15. |
| AR-17 | `Agent(type)` in `tools` limits the types when the agent is the main thread | OPEN-BUILDABLE | Part of AR-15. In a subagent, Claude Code ignores the list, and so do we. |
| AR-18 | The built-in names `general-purpose`, `Explore` and `Plan` in a fork | SHIPPED | `EXT/domain/fork-agent.ts:35-40` |
| AR-19 | The same names when the model calls an agent, as a plugin's text asks | OPEN-BUILDABLE | pi-subagents has no agent with these names. `registerRuntimeAgent` can add the three definitions that forks already use. PRD decision 28 was answered for forks only. |
| AR-20 | The built-in names `claude`, `statusline-setup`, `claude-code-guide` and `web-fetch` | NOT-APPLICABLE | They serve Claude Code's own screens and docs. |
| AR-21 | `fork`: an agent that inherits the conversation | SHIPPED | pi-subagents' `context: "fork"` on a call. |

## 10. The known suspects, settled

| Suspect | Verdict | Rows |
|---|---|---|
| AGENT-07c, family virtual models | Buildable. The open question S10 is answered by the pi-subagents changelog. | AF-06, SK-15 |
| AGENT-08, global context file | Buildable with one line in the agent file. PRD decision 22 is still open. | AR-03, FK-09 |
| AGENT-10, agent with no usable tool | Buildable. Claude Code has two cases, and each needs its own handling. | AF-11, AF-12 |
| AGENT-11, four small items | Three are open: `PowerShell`, a skill of another plugin, and the limit of 32. The fourth is a line in the docs about `/run`. AR-07 is the full form. | AT-04, AF-18, AF-19, AR-07 |
| SKILL-03, true words | Buildable at staging. | SK-07, CM-07 |
| SKILL-05, linked skill folders | Only a project rule stands in the way. | DN-04, DN-05, DN-06 |
| SKILL-06, root `SKILL.md` | Buildable. | DN-03 |
| `omitClaudeMd` | Buildable with two lines in the agent file. | AF-25 |
| `maxTurns` | Buildable in our own child code. No change to pi-subagents is needed. | AF-07, FK-15 |
| `isolation` | A decision stands in the way. Its reason does not hold for a worktree that we make. | AF-24 |
| `memory: local` | A decision stands in the way. Our child code can carry it. | AF-21 |
| SKEFFCHILD-01 | Buildable from the main session, which knows the agent file. | SK-17 |
| OWNSERVERLIMIT-01 | Buildable. | SK-12 |
| SKILLMODEL-01 | Buildable with a tool of our own. | IN-05, BD-14 |
| FGCHILDLIMIT-01 | Buildable in `child-hooks.ts`. | SK-13 |
| CCTOOLS-01 | A maintainer exclusion. The Skill tool part has no such obstacle. | AT-05 to AT-08, IN-05 |

## 11. Rows that one change can close together

1. **The code in the child.** `EXT/child-hooks.ts` and the background load of `EXT/index.ts` can carry SK-13, AF-06, AF-07, AF-15, AF-26, AF-28, AR-04 and FK-12. FK-11 and AF-21 use the same way to add text to the prompt. Do one trial first: stop a real child at a turn limit, in both kinds of child, and read what pi-subagents reports.
2. **The generated agent file.** AF-11, AF-19, AF-25, AR-03, AT-04 and FK-10 are small changes of the converter. AR-03 changes each installed agent, so it needs an answer to PRD decision 22.
3. **A tool for skills.** IN-05 comes before IN-04, IN-08 and BD-14.
4. **Small rules.** SK-07, SK-15, SK-21, CM-07, BD-11, BD-13 and FK-05 are independent.

SK-15 is the most urgent of these. Users of `opus` and `sonnet` get an older model today than in Claude Code.

## 12. Where our documents are wrong

| Document | What it says | What is true |
|---|---|---|
| `EXT/domain/claude-model.ts`, D-PG1-15, D-CF4-07 | The alias table is current | `opus` and `sonnet` moved to 5.6 in Claude Code 2.1.354 |
| `EXT/bridges/agents/convert.ts:1124,1152`, PRD AG-11 | pi-subagents cannot express "no tools" | An empty `tools:` gives the child no tools (`PS/docs/agents.md:585`) |
| D-RG15-03, `docs/agents-compatibility.md:91` | `maxTurns` is a pi-subagents gap | pi-subagents has no turn limit, and our own child code can carry one |
| D-RG15-02, `docs/agents-compatibility.md:90` | `memory: local` is a pi-subagents gap | Our own child code can carry it |
| `docs/agents-compatibility.md:45-52` | The folders, limits and text of the notes are a pi-subagents gap | As above |
| D-RG15-04 | The dirty project is the obstacle to `isolation` | It is the obstacle to pi-subagents' own worktree only. A call also takes `cwd` |
| SKILLMODEL-01, D-RG17-02 | The model's path to a skill waits for a Pi hook | `pi.registerTool` is enough |
| SKEFFCHILD-01 | Nobody can tell whether the agent sets an effort | The main session can, because we write the agent file |
| D-RG8-04, `docs/skills-commands-compatibility.md:400` | Pi cannot hide its own menu row | Our own menu code removes such rows in the terminal |
| D-CF4-14 | `advertise: true` puts the agent in the model's list | pi-subagents 0.91.0 does not read the field |
| STACK.md, ARCHITECTURE.md | The registry of required child extensions is not documented | 0.91.0 documents and exports `registerRequiredChildExtensions` |
| `docs/agents-compatibility.md:3,7` | Three settings have no effect, and the runs are of pi-subagents 0.89.2 | It leaves out `omitClaudeMd`, `autoCompactWindow`, `experimental.cacheTtl` and `color`, and 0.91.0 is the floor |
| CCTOOLS-01 | `AskUserQuestion` is a lost grant of agents | Claude Code gives it to no subagent |
| Field notes in `EXT/bridges/agents/convert.ts:1208` | Eight ignored fields | `observeToolResults` is missing |

## 13. What could not be verified

- No code of Pi, pi-subagents or Claude Code was run, apart from `claude --version`. Each OPEN-BUILDABLE row rests on reading.
- The field schemas are not readable in the binary, because it holds bytecode. A field with no text and no page would be missed here.
- The effect of the skill keys `display-name`, `default-enabled` and `fallback`.
- How Claude Code reads `background: off` or `0` in a skill that forks.
- What a whole number in `effort` means.
- How pi-subagents reports a child that our code stops at a turn limit.
- A compaction that our code starts inside a child.
- A direct tool of pi-mcp-adapter: how to map it back to its server for SK-12.
- Whether `subagent_resume` works for a plugin agent. No scenario runs it.

## 14. Counts

| State | Rows |
|---|---|
| SHIPPED | 93 |
| SHIPPED-WITH-LIMIT | 6 |
| OPEN-BUILDABLE | 58 |
| GAP-PI | 0 |
| GAP-COMPANION | 1 |
| DECLINED | 2 |
| QUESTION | 15 |
| NOT-APPLICABLE | 22 |
| Total | 197 |
