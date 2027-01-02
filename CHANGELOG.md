# Changelog

## [Unreleased]

- Pi now runs tool calls in order when a model message includes `run_plugin_command`. An inline command's limits apply to later calls in that message. Reading a skill file in a parallel batch still leaves other calls in that batch outside its limits.

- Skills and commands can deny explicit subagent requests with `Agent(model:opus)` and `Agent(isolation:worktree)` in `disallowed-tools`. The rules also accept `Task` and star patterns.

- A plugin agent with `isolation: worktree` now requests a worktree on verified direct local calls. A `WorktreeCreate` hook can choose the folder. Otherwise pi-subagents requires a clean checkout and returns edits as a patch.

- Skill and command path rules now check literal files in Bash calls to `cat`, `head`, `tail` and `tee`, plus common redirections. Scripts and dynamic paths can still bypass these checks.

- Skill and command tool limits now check user-configured MCP servers and follow symbolic links in file paths. Pi opens files after the check, so a link can still change before use.

- A skill's `Stop` prompt hook now stops checking after a successful answer even when the skill omits `once`. Starting the skill again restores the check.

- Set `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` to make Pi wait for forked plugin skills and commands.

- Plugins can now respond to model switches and choose a folder for a local subagent that requests a worktree. Skills can use these hooks too. (#429)

  - If a `PreModelSwitch` hook refuses the switch, the extension tries to restore the previous session model. Pi may already have saved the new default.
  - For direct subagent calls, the first successful synchronous `WorktreeCreate` hook in registration order chooses the folder. If any synchronous hook fails, the child does not start.

- Typed plugin skills and commands can include folder listings, images and PDF text. (#428)

  - When the model calls `run_plugin_command`, embedded shell commands now run. Set `disableSkillShellExecution` to `true` to block them for both typed and model calls. Reading a skill file runs no commands.
  - If the same command produces the same text again, the model gets a short reminder.
  - In a plugin skill or command, `ultrathink` asks the model to think more deeply. Set `CLAUDE_CODE_DISABLE_ULTRATHINK=1` to turn this off.
  - A `PreSkillShellCommand` hook can block one embedded command or stop all of them before they run.
  - Bash and PowerShell preserve output order. Searches can return no matches, and long results include a preview and a file path.

- Plugins can now run monitors and, with your permission, start a turn when a channel receives a message. (#427)

  - Pi includes monitor output with your next prompt.
  - Incoming messages require pi-mcp-adapter. Enable `allowChannels` for only one plugin per message source to avoid duplicate turns.

- Plugins can now run hooks when a watched file appears, changes or disappears. (#426)

  - `InstructionsLoaded` reports the instruction files Pi selected before the first prompt and after each successful compaction.
  - Eligible `SessionStart` and `FileChanged` hooks receive `CLAUDE_ENV_FILE`. Pi's native shell tools do not import this file.

- A `PostToolBatch` hook can review all the tool results from one model message and add context or stop the run. (#425)

  - A post-tool hook can stop the turn. A deferred call stops a headless run before the tool starts.
  - Hooks can answer the extension's permission questions, report a waiting dialog and observe interruptions.
  - Agent hooks can check a waiting subagent's tool calls and ask it to revise its answer.
  - A `SubagentStop` hook can keep a foreground or background subagent working even when the hook takes longer than one second.

- Hooks can name your session, show their progress and give Pi instructions for a summary. (#424)

  - Hooks can match tool calls to your prompt using a shared ID. Saved sessions also provide a temporary Claude Code transcript.
  - A startup hook can send the first message in a headless session. With `pi -p` it can start a paid turn even without a prompt. Interactive Pi ignores that message.

- Filter installed plugins with `list --enabled` or `list --disabled`. Use `disable --all` to turn off enabled plugins in both scopes. (#423)

  - In a trusted project, hide a user plugin with `disable --scope project`. Use `enable --scope project` to restore it. Reload after each change.
  - When you opt into autoapply, headless startup now limits how long marketplace transfers can run.

- Pi lists full plugin skill descriptions. Reinstall a plugin to restore descriptions shortened by an earlier release. (#422)

  - Pi ignores the deprecated `agent` setting in plugins. Plugin agents still run as subagents.
  - MCP deny rules now cover ambiguous server and tool names when calls go through the adapter proxy.

- Internal tests now wait for Pi to save plugin options before they check the configuration file. (#419)

- You can now choose a marketplace catalog path, supply request headers and select directories with `--sparse`. (#418)

  - Sparse checkouts skip submodules.
  - A local marketplace entry replaces the entire base entry of the same name, including its autoupdate setting.
  - Pi sends marketplace headers to the catalog and plugin archives on the same origin.

- Plugins can now load MCP servers from local or downloaded bundles and use a helper to set connection headers. (#417)

  - Within each plugin, Pi keeps the first server for each matching URL or local launch.

- The `/claude:plugin` browser now stays open while you install, configure, update, reinstall, enable, disable or uninstall plugins. (#413)

  - Type to search a list and press Ctrl+A to move to the start of the line.
  - The page keys move through long lists, and the mouse works when Pi runs in fullscreen mode.
  - The browser flags missing or invalid options even when a plugin is disabled. Save your changes in **Configure options** to refresh the warnings.
  - **Info** says which parts of a plugin Pi runs, which parts it leaves out, and why.
  - Fetch plugins from their git repositories, follow the progress, and press Ctrl+X to cancel.
  - If Pi supports only part of a plugin, the browser lists what it leaves out before you choose **Force install**, **Force update** or **Force reinstall**.
  - When you select several plugins, **Install**, **Update** and **Reinstall** skip partially supported plugins. The **Force** actions include them.
  - Mark plugins with Space and press `i` to install them together. To remove one from **Selected plugins**, press Space again.
  - **Install** asks before it overrides a setting that disables a plugin.
  - In the terminal, `/claude:plugin configure` groups installed plugins by marketplace and opens a form that masks secrets and saves only your edits.
  - A single install opens the form only if a required option lacks both a saved value and a default.
  - **Enable plugin** opens the same form for any unset option.
  - Ctrl+A on the **Installed** list opens **Actions** to update or reinstall several plugins or prune unused dependencies.
  - **Update now** and **Reinstall** ask again before they leave out parts of a plugin that the form and **Info** missed.
  - **Reinstall** deletes saved data unless you select **Keep data**, and **Retry** asks again before repeating the deletion.
  - After **Dry run**, the browser stops if another dependency qualifies for removal. Run **Dry run** again to review it.
  - **Uninstall** and **Remove marketplace** ask again if another plugin will lose a dependency.
  - **Messages** warns about omitted components, saved data that Pi cannot delete and retries that repeat a whole command.
  - **Bootstrap** adds the official Claude Code marketplace, and Ctrl+N on **Marketplaces** lets you add your own.
  - When you change autoupdate across scopes, **Retry** skips the scopes that succeeded.
  - If a dependency keeps a marketplace listed, its page names the plugin that needs it.
  - **Reload now** (Ctrl+R) loads your changes from inside the browser.

- Pi now finds a plugin's root `SKILL.md`, dot-named commands and linked skills, commands, agents and hooks inside the plugin or its marketplace.

  - The slash menu hides skills and commands with `user-invocable: false`.
  - Run settings honor YAML aliases and spellings such as `yes` and `off`.
  - Pi skips skills, commands and agents with more than 64 KB of frontmatter and names each skipped file.

- Hook commands follow Claude Code's shell and timeout settings. Pi checks hook answers and reports failures, blocked turns and prompt timeouts.

  - When a `SubagentStop` hook asks a child to continue after it has already finished, Pi warns you and shows the reason.
  - PowerShell hooks use `-ExecutionPolicy Bypass` by default. Set `CLAUDE_CODE_POWERSHELL_RESPECT_EXECUTION_POLICY=1` to keep the Windows execution policy in force.

- You can now edit plugin options in the terminal with `configure`, its alias `config`, or **Configure options** in the browser. The form masks sensitive values. (#412)

- Plugin hooks now match session events by regular expression and recognize more Pi tools. (#411)

  - Use `Grep(...)` and `Glob(...)` to select search patterns. A bare tool name in `if` now selects only that tool.
  - An incomplete `if` rule or an MCP server prefix no longer runs a hook. Use the full MCP tool name in `if`.
  - A read of an installed skill's staged `SKILL.md` now matches only `Skill`. To cover skill invocations and ordinary reads, use `Skill|Read`.
  - `SendMessage` hooks now receive the recipient in `to`, and `ToolSearch` hooks receive the result limit in `max_results`.
  - A `TaskStop` hook can now read and change `task_id` when Pi stops one subagent.
  - To stop all plugin hooks, set `"disableAllHooks": true` in `claude-plugins.json` and run `/reload`.

- Plugin agents now follow their turn limits and load your global instructions alongside project instructions. (#410)

  - `omitClaudeMd` skips both instruction files and keeps Git status.
  - Forks read the agent's user or project notes and report partial work at the turn limit.
  - Agents can run without tools and preload skills from other plugins.

- You can now install and update plugins from npm packages, HTTPS ZIP archives and commands you approve. (#409)

- The fields of `marketplace.json` and `plugin.json` now follow Claude Code's rules, and diagnostics name the field and the rule that failed. (#408)

  - One bad entry no longer stops a whole marketplace. Its plugin reads `(unavailable) {invalid manifest}`, `info` and `install` name the field, and the other plugins install.
  - An installed plugin keeps running if its entry or its `plugin.json` turns invalid. `update` skips it and names the field.
  - Skills, commands and workflows now use the name in `plugin.json`. Replace old names such as `/acme-tools:deploy` with `/tools:deploy` because the old names stop working.
  - `update`, `reinstall` and `enable` show the old and new prefixes. Updates warn you to check references, agent memory and MCP settings. Run `/claude:plugin update` to switch an installed plugin to its new names, even at the same version.
  - When plugins share a name in `plugin.json`, only one runs its hooks. The user scope comes first, then the earliest install. Pi warns at startup when a conflict appears or changes.
  - `/claude:plugin info` shows which plugin runs its hooks instead. To switch, disable or uninstall the copy you do not need.
  - As in Claude Code, `update` now waits for a new version when a git plugin declares one. Run `/claude:plugin reinstall` to take a newer commit at the same version.
  - At startup and on `/reload`, Pi lists plugins that need new component names. `/claude:plugin pending` shows the same list. Run `/claude:plugin apply` to change the names.
  - Agents now use the name in `plugin.json` too. In settings such as `subagents.agentOverrides`, use `tools:helper` in place of `acme-tools:helper`.
  - An agent with `memory` starts with no notes after a name change, and the old folder stays in place. To keep the notes, rename that folder.
  - MCP servers and tools now use the name in `plugin.json`. Use the new names, such as `mcp__plugin_tools_srv__<tool>`, in your hooks, tool limits, agent files and `mcp:` overrides.
  - Your values in the plugin's own `mcp-adapter.json`, including `disabled`, move to the new server key on update, reinstall or enable.
  - Change names yourself in Pi's `mcp.json` and in project overrides for user-scope plugins. If you used `/mcp-adapter disable` for a user-scope server, run it again with the new key in that project.
  - In pi-mcp-adapter, sign in again to renamed servers that use OAuth and approve renamed project servers again.
  - Pi refuses a second entry for the same plugin if both entries provide a component with the same name.
  - A `plugin.json` now needs a `name` without spaces, slashes, backslashes, control characters, or direction marks. The names `.` and `..` also prevent installation.
  - A `plugin.json` with a syntax error now reads `{unparseable}` in `list`, `search`, `info`, `install`, and `update`.
  - Component paths in catalog entries and `plugin.json` must start with `./`. You can also use `.` for `skills` and an address for an MCP bundle.
  - Each `agents` path must name a `.md` file. Remove the field to use the default `agents/` folder.
  - Paths in `hooks`, `mcpServers`, `lspServers` and `monitors` must name `.json` files, except for MCP bundles. The `types` path must end in `.d.ts`.
  - A catalog entry with an unknown hook event or a `hooks` wrapper now reads `(unavailable) {invalid manifest}`.
  - `list` and `search` use `plugin.json` for missing display names and descriptions, so the first search after a catalog update takes longer.
  - `info` now shows a plugin's display name, author, links, license, keywords, category, tags and any distinct component prefix.
  - `browse` now shows the display name, install key, version, author, description, homepage and repository before you choose an action.
  - A non-string `description` in `plugin.json` no longer prevents installation.
  - Pi now follows Claude Code and rejects a marketplace whose `marketplace.json` lacks an `owner` with a `name`. Installed plugins keep running without updates. Pi warns at each start until the author adds the name.
  - Pi skips entries with no name or a space in the name. The other plugins still install.
  - If a plugin source is one bare word, Pi looks for it in the folder that `metadata.pluginRoot` names.
  - `marketplace info` shows the catalog version, who maintains it and how many entries Pi left out.
  - Descriptions and versions with escape sequences or line breaks now appear on one plain line in the terminal and JSON output.
  - A `settings.json` without a usable `agent` or `subagentStatusLine` no longer requires `--partial`. If that file was the only reason for a partial install, `reinstall` or the next version removes the partial mark.
  - Pi ignores `engines.claude-code`. Plugin dependency ranges still apply.
  - `info` now names fields in `plugin.json` that have no effect, such as a misspelled field.
  - Pi installs the plugins that `plugin.json` lists under `optionalDependencies` and explains why it skips any it cannot install. You can turn off each one separately.
  - When you uninstall an optional dependency, Pi remembers your choice in that scope across updates and resets. Install it by name to get it back.
  - An install by name now turns on a plugin that your config turns off. The next `apply` keeps it on.
  - If a marketplace renames a plugin, `install`, `update`, `reinstall`, `list` and `info` show the new name. Except for `install`, these commands also report removals.
  - `/claude:plugin apply` uninstalls plugins that a marketplace removes with `renames` or drops with `forceRemoveDeletedPlugins`. It removes their config keys and keeps their data. Use `pending` to preview the changes.
  - `/claude:plugin apply` checks a renamed plugin and its required dependencies before changing your config. If those checks fail, the old plugin stays. If installation fails after uninstall, fix the error and run `apply` again.
  - `/claude:plugin reset` updates your config files when a marketplace renames or removes a plugin.
  - Renamed plugins stay disabled if you disabled them, and `apply` warns you when an enabled plugin still needs the old name.

- `list`, `search`, and `info` show `{requires config}` when a required option lacks a value or default, even alongside `{invalid options}`. (#407)

- New `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE` command sets the options of an installed plugin. (#399)

  - `install --config KEY=VALUE` sets options while a plugin installs. A refused value does not stop the install.
  - A plugin with a required option that is not set now installs without `--partial`. The result says how many options are not set, also when the plugin was already installed.
  - Run `configure` to list options by marketplace and plugin. Add a plugin name and marketplace to see just that plugin. The list marks invalid saved values with `{invalid}` and explains why.
  - `info` shows which options are set. Tab offers the option names.
  - A hook, MCP server, skill, or command that needs a required option does not run until you set the option and reload. The message names the option and the command to run.
  - Hooks, MCP servers, skills, commands, and agents use the saved values after `/reload`.
  - Values that are not sensitive are in the user scope's `claude-plugins.json`, also for a plugin that you installed in a project.
  - `configure` and `install --config` save a sensitive option in `claude-plugins.secrets.json` of the user scope, which only your user can read.
  - The plugin decides which option is sensitive. Before you type a token in a project that you do not trust, run `configure` with only the plugin and look for the word `sensitive`.
  - A plugin's hooks and MCP servers get a sensitive option. A skill, command, or agent shows a fixed text in its place.
  - With pi-mcp-adapter, a server whose command, arguments, or address name a sensitive option runs without an entry in `mcp-adapter.json`. It starts at each start of Pi, and its tools have another name in Pi.
  - An agent that allows only single tools of such a server gets none of them. The command that installs it says so.
  - A saved secret of 8 or more characters shows as `[secret]` in the results of MCP tools.
  - Saved values and secrets belong to the plugin and the source of its marketplace. A plugin of the same name from another source gets none of them.
  - An uninstall keeps a plugin's saved options and secrets, and a later install uses them again. To remove them, delete the plugin's entries in both files by hand.
  - A value that does not fit its option stops the hooks, MCP servers, skills, and commands that name it. `list` and `info` say why.
  - A value is plain text in skills, commands, and agents, so no command inside the value runs there.
  - A command that a skill's author wrote gets your value as shell text, as in Claude Code.
  - A frontmatter field, such as `description` or `disallowed-tools`, keeps an option reference as written and gets no value.
  - The file of a project plugin's agent holds your value as text. Keep that file out of a shared repository if the value is private.
  - Skills that a waiting subagent reads now have their variables and option values filled in.
  - Security fix: values that stand side by side in a field of an MCP server no longer make the server get another environment variable.
  - Security fix: a plugin's MCP server fields and HTTP hook headers no longer read the options of another plugin.
  - If the project and user scopes share a folder, the hooks and MCP servers of its project plugins now run as the user scope's, also in a project that Pi does not trust.
  - With Pi's built-in MCP, a hook whose `matcher` is a pattern now also runs for a tool with a `-` in its name, such as `mcp__github__(delete-repo|drop-repo)`.
  - With pi-mcp-adapter, a full MCP tool name with `_` for a character such as `/` now matches the tool. The hook reads that `_` in `tool_name` too, so change a script that compares the old spelling.
  - Plugins installed by 0.24.0 need one reinstall for the security fixes, left-out MCP servers, saved values in content, and the tools an agent denies. Run `/claude:plugin reinstall --keep-data` once, then `/reload`. An `update` without a new version is not enough.

- With pi-mcp-adapter, a hook now runs for every MCP tool that its `matcher` names in Claude Code, also when Pi shows the tool under another name. (#399)

  - A matcher such as `mcp__my-server__echo` now selects a tool of your own MCP server with a `-` in its name. The hook also runs when `directTools` or `MCP_DIRECT_TOOLS` changes the tool's name.
  - Hooks now run for MCP calls inside the `mcp` tool of pi-mcp-adapter, and a `PreToolUse` hook also stops MCP calls of other extensions.
  - If another extension changes the arguments after a `PreToolUse` hook runs, the hook checks them again. It can deny the call. If it allows the call, the server gets the other extension's arguments without the hook's second edit.
  - After an MCP call that was refused before the server got it, no `PostToolUse` hook runs.

- With pi-mcp-adapter, a hook now runs once for a call to an MCP server whose name has more than 59 characters. A skill's `disallowed-tools` rules now also cover the proxy tool of such a server.

- Claude model names, path rules, and plugin sources now work as in Claude Code, and an agent runs on its own model. After you upgrade, run `/claude:plugin reinstall --keep-data` once, then `/reload`. (#398)

  - An agent now runs on the `model` of its file. This can cost more or less than the model of the conversation. `--map-model` has no effect any more.
  - An agent that you installed earlier changes with `reinstall` or with the next update of its plugin, also an automatic one.
  - An agent that you installed earlier with `--map-model` and that names a Claude model changes at once, with its next call.
  - If you cannot run an agent's model, the agent runs on the model of the conversation, and a warning says so.
  - If the extension's record of your agents is damaged, a warning says so and names the command that repairs it.
  - An agent that `/run` or another extension starts keeps the model of the conversation or your `subagents.defaultModel`.
  - An agent step of a plugin's workflow runs on Pi's default model, or on the `medium` model of the workflow engine if you set one.
  - `opus` and `best` now select Opus 5.6, and `sonnet` and `opusplan` select Sonnet 5.6, in skills, commands, and hooks.
  - If the session's provider lacks that version, its next older model of the same family runs. Before, the session's model ran.
  - For a full id such as `claude-sonnet-4-5`, the nearest newer model of that provider runs if it has no older one. To keep one exact model, write `provider/id`.
  - If the provider of the conversation has no model of an agent's family, another provider with a key gets the agent's prompt. Set `subagents.modelScope` to prevent that.
  - `claude-opus-4-0` and `claude-opus-4-1` now select the newest Opus if the session's provider lacks their own version.
  - The pages under `docs/parity/` now list the Claude Code plugin features and say which ones work here.
  - A call that starts an agent can now name `opus`, `sonnet`, `haiku`, or `fable`.
  - `CLAUDE_CODE_SUBAGENT_MODEL` now sets the model of plugin agents and forked skills that name none. It does not change your own agents.
  - A `PostModelSwitch` hook can now name `claude-opus-5-6` or `claude-sonnet-5-6` in its matcher.
  - A `prompt` or `agent` hook without a model now uses an older Haiku if the session's provider lacks the newest one.
  - Path rules in a hook's `if` and in `disallowed-tools` now also select files in the project folder and below a named folder, such as `server.key` for `**/*.key`.
  - `disallowed-tools: Read(<path>)` now also refuses edits and writes of the file.
  - `disallowed-tools: Read(secrets/**)` now also refuses a search of the folder `secrets` itself.
  - On Windows, a path rule that starts with `//`, such as `//c/**/.env`, now matches files.
  - A hook with `if: Edit(...)` no longer runs on a write, and one with `Read(...)` no longer on a search. Add a hook with `Write(...)`, or one for searches without `if`.
  - A plugin source such as `plugins/formatter` no longer installs the GitHub repository of that name. Marketplace authors must write `./plugins/formatter`.
  - A plugin that you installed through such a source keeps the files of that repository. `/claude:plugin update` shows it as `{no longer installable}`. Read its files, and uninstall it if you do not trust them.
  - A plugin whose source is `"."` now installs from the root of its marketplace.
  - Hooks and `!` commands no longer get the login token and the telemetry variables of Claude Code.
  - The headers of HTTP hooks and of remote MCP servers no longer get Pi's login token `ANTHROPIC_OAUTH_TOKEN`.

- Enter in Pi's terminal now runs a complete `/claude:plugin` command, such as `update` or `list`, exactly as you typed it. Press Tab to choose an argument from the menu. (#394)

- Pi's `/` menu now suggests plugin skill and command aliases before you type a colon. Skill aliases replace the matching `/skill:` rows. Thanks to @rakesh-vs, who reported #389. (#392)

- Pi now starts faster with this extension, most of all on Windows and at the first start after an update. Thanks to @MylesMCook, who reported #381. (#393)

- Plugins now run more of their Claude Code hooks, skill settings, and command settings in Pi. After you upgrade, run `/claude:plugin reinstall --keep-data` once, then `/reload`.

  - `reinstall` now takes `--keep-data`, which keeps the data directory of each plugin. Without it, a reinstall still deletes that data.
  - Hooks in `plugin.json` and in a marketplace entry now run, together with those in `hooks/hooks.json`.
  - `http` hooks now send the event to their URL and act on the answer. Two settings limit the URLs and the header variables.
  - `prompt` hooks now ask a model and act on its answer. Each check costs a model call on your account.
  - `agent` hooks now run through pi-subagents and install without `--partial`. Each check can make several model calls on your account and read files outside the project.
  - `mcp_tool` hooks now call a tool of an MCP server through pi-mcp-adapter. Under Pi's built-in MCP the hook does not run, and its plugin needs `--partial`.
  - `PostModelSwitch`, `SubagentStart`, `SubagentStop`, and the `idle_prompt` `Notification` hooks now run.
  - Tool hooks for `Agent` or `Task` now run when pi-subagents starts a subagent.
  - Tool hooks, `SubagentStart` context, and `SubagentStop` blocks now also work in a subagent that Pi waits for, a skill or command that forks included.
  - A skill's own `hooks` now run after the skill starts.
  - `effort` and `disallowed-tools` now apply while a skill or command runs. `model` applies when you type it.
  - A plugin does not install when its folder path or a name in it would change the fields or tool limits of a skill or command.
  - A skill or command with `context: fork` now runs in a pi-subagents child.
  - An agent with `memory: user` or `memory: project` now keeps its notes from run to run.
  - In an agent's `disallowedTools`, `mcp__*` now removes every tool whose name starts with `mcp__`, and `*` cancels the list, as in Claude Code.
  - Typing a skill or command with `user-invocable: false` now shows Claude Code's refusal.
  - The warning about unreadable plugin options now names `disable` and `enable`, which keep the plugin's data.
  - A `command` or `http` hook with an unknown `onFailure` word now blocks when it fails, as with `"block"`.
  - `StopFailure` hooks now get `unknown` for most HTTP 400 errors, as in Claude Code.
  - The repair hint of a half-failed update and the missing-script notice of a hook now name `reinstall --keep-data`.

- This extension now needs Pi 1.11.0 or newer, and pi-subagents 0.91.0 or newer if you use it. Update them first if yours are older. (#390)

  - Hooks now get a file path that starts with `@` or holds a Unicode space exactly as Pi uses it.
  - CI finishes in about half the time, and GSD's merge gates run `npm run check:merge` instead of the full `npm run check`.
  - Agents run only the behavioral scenarios that a change touches. The full suite still runs at the end of each phase, before each release, and in pull request CI.
  - On a Claude Code cloud VM, `npm install` no longer removes the `libc` fields from `package-lock.json`.

- If the project and user scopes share a folder, `/claude:plugin` lists plugins once under the user scope and blocks changes. (#380)

  - If only the saved workflow folder is shared, the extension blocks project commands that put workflows there.
  - Neither scope can replace or remove workflows that the other scope owns.

- Internal: added a Claude/Pi TUI review skill that studies both interfaces in sandboxed tmux sessions, and `scripts/init/init.sh` now installs the tui-design skill. (#379)

- The new Pi Claude Marketplace logo in the README adapts to light and dark themes on GitHub and npm. (#378)

- The README gives each marketplace and plugin command its own heading, and its demo now shows `/claude:plugin search`. (#377)

- New `/claude:plugin search <term>...` command lists the plugins whose name, display name, description, or marketplace name matches, from every configured marketplace. (#374)

  - Every term must match, and quotes make a phrase one term.
  - The best matches come first, and a search shows up to 20 plugins unless `--limit <n>` sets another number.
  - `--installed`, `--available`, `--unavailable`, `--partial`, and `--remote` keep only the matches with that status, as in `list`.
  - A search uses no network, and it also finds installed plugins that their marketplace no longer lists.
  - `list`, and a search with a status flag, answer much faster on a large marketplace after their first run.
  - Tab completion offers the right plugins at once after a command changes them and after a broken catalog is repaired.
  - A marketplace whose catalog lists two plugins with the same name now fails to load with `{invalid manifest}`.
  - A `cache` folder that is a symbolic link no longer leads a command to write or delete files outside the extension's own folder.

- Internal: agents can now operate the interactive terminal and inspect screenshots with an isolated test harness. (#373)

- Internal: a weekly CI run now tests the extension against the newest Pi and the newest companion extensions. (#366)

- Internal: two kinds of test no longer hang at random on macOS, and the coverage check now stops a stuck test after 5 minutes and names it. (#364)

- The upgrade warning and the command refusals now name `/claude:plugin reset --keep-data`, so a user who follows them keeps the data of every plugin. (#363)

- This extension now needs Pi 1.9.1 or newer, and pi-subagents 0.89.2 or newer if you use it. Update them first if yours are older. (#362)

  - Under Pi's built-in MCP, a plugin tool with a parameter name that model providers reject no longer makes every request fail.
  - Under Pi's built-in MCP, `/reload` and exit no longer hang on a plugin stdio server whose launcher exited but left a process running.
  - Under pi-mcp-adapter, a plugin MCP server's tools no longer open an MCP App UI, and they return their results in the chat. The reinstall that the first entry names applies this to installed plugins.
  - pi-mcp-adapter then asks for project server approval again after the reinstall.

- Internal: a SessionEnd hook test no longer starts an extra session first. (#360)

- This extension now needs Pi 1.8.0 or newer. Update Pi first if yours is older. (#358)

  - In `--mode json` and RPC mode, the output now includes what the extension reports while Pi starts.
  - A new RPC session now shows each load result once instead of twice.

- Internal: a test of the ssh stand-in no longer fails at random. (#356)

## [0.24.0] - 2026-12-08

- New `/claude:plugin reset [--scope user|project] [--keep-data]` deletes what the extension built for a scope and builds it again from the scope's config files. After you upgrade, run it in your first session, then `/reload`. (#353)

  - With no `--scope`, `reset` resets only the scopes whose `state.json` this release does not read. When it reads both, `reset` resets both scopes.
  - After the first reset, `reset` with no `--scope` in each other project resets only that project's scope, and the user-scope plugins keep their data.
  - Until you run `reset`, each load shows one warning for each scope that an earlier release wrote.
  - For example, for a user scope that release 0.23.0 wrote, the warning reads `Warning: user scope skipped: this release does not read its state.json (schema version 3). Run /claude:plugin reset --scope user to rebuild it.`
  - Until you run `reset`, every `/claude:plugin` command except `reset`, `help`, and `reload` refuses and changes nothing.
  - The plugin skills and commands that you already installed still load until you run `reset`.
  - `reset` removes the state, clones, caches, skills, commands, and agents that the extension wrote for the scope, and keeps your own agents.
  - It removes the plugin entries that the extension wrote in `mcp-adapter.json` and `mcp.json`, and keeps your own MCP servers.
  - It removes the workflows that the extension saved for the scope, and keeps your own workflows.
  - It removes the plugin servers that the extension registered with Pi's built-in MCP.
  - Without `--keep-data`, `reset` deletes the data of every plugin in each scope that it resets, and it asks for no confirmation.
  - With `--keep-data`, each plugin in the result of `reset` shows `{data kept}`, as with `uninstall --keep-data`.
  - `reset` installs what `claude-plugins.json` and `claude-plugins.local.json` declare, as `apply` does, and never changes either file.
  - When a scope has installation records but no `claude-plugins.json`, `reset` first writes that file from the records.
  - When `reset` runs on both scopes, it clears the project scope, then the user scope. Then it rebuilds the user scope before the project scope, because a project reset reads the user scope.
  - While an earlier release also wrote the user scope, the warning and the refusal for the project scope name `/claude:plugin reset` with no `--scope`.
  - Typing a `/claude:plugin` argument no longer ends Pi when a scope's `state.json` cannot be read. That scope offers no completions.
  - A load no longer writes `claude-plugins.json` from `state.json`, and it no longer moves plugin MCP servers from `mcp.json` to `mcp-adapter.json`.
  - Without `claude-plugins.json`, a load, `apply`, `pending`, or `autoapply` that plans an uninstall or a marketplace removal changes nothing in that scope and names the fix.
  - `/claude:plugin browse` now lists each scope's own plugins under that scope's row of a marketplace that both scopes added from the same local path.
  - A project directory whose name ends in `$`, `{`, or the start of `$env` or `{env` now gives MCP servers `CLAUDE_PROJECT_DIR`, as Claude Code does. Releases 0.20.0 and later did not set the variable for such a directory.

- The README examples now name plugins and marketplaces that exist: `feature-dev`, `context7`, and the marketplace `upstash/context7`. (#346)

  - Internal: `npm run demos` records the demo GIFs in a sandbox, and the three demos are recorded again.

- Internal: comments and reference pages now describe the current code, and they no longer hold dates, measurements, or copied counts. (#345)

- A plugin skill now takes its Pi name from its frontmatter `name`, as Pi names a skill: `/skill:<plugin>-<name>`. An installed plugin gets the new names at its next update, or when you reinstall it. (#343)

  - A skill with no `name` keeps the name of its folder. So does a skill whose `name` another skill of the plugin already has.
  - The names that Claude Code gives a skill, such as `/<plugin>:<folder>`, still work.
  - `/claude:plugin info` now shows each MCP server under the name that your MCP implementation uses: `plugin_<plugin>_<server>_` under pi-mcp-adapter, and `plugin_<plugin>_<server>` under Pi's built-in MCP.
  - With no MCP implementation, `info` still shows `plugin:<plugin>:<server>`.
  - In the JSON and RPC output of `info`, `name` keeps `plugin:<plugin>:<server>`, and the new field `registeredName` holds the other name.
  - Agents now need pi-subagents 0.88.1 or later, the version that the tests run. Update pi-subagents if yours is older.
  - The pi-mcp-adapter and pi-dynamic-workflows ranges no longer have an upper limit: 7.0.1 or later, and 3.15.0 or later.
  - Internal: `npm run check` now passes on macOS.

- Internal: the behavioral test jobs in CI now have a 20-minute timeout. (#344)

- The extension now clones with your system `git`, as Claude Code does, and no longer bundles `isomorphic-git`. Git sources need git on your `PATH`. Thanks to @rakesh-vs, who asked for this in #325 and proposed #326 and #327. (#342)

  - A command that needs git and cannot find it now fails as `{git missing}`.
  - Marketplaces and plugins can now come from an SSH address such as `git@github.com:owner/repo.git`, and git uses your ssh key.
  - A git marketplace or plugin can now use an `http://` URL, as in Claude Code.
  - A GitHub `owner/repo` marketplace now clones over SSH when your ssh signs in to github.com, and over HTTPS otherwise.
  - A GitHub `owner/repo` plugin clones over SSH. Off Windows, it clones over HTTPS first only when your ssh does not sign in and you have no ssh setting of your own.
  - To always use HTTPS for GitHub sources, set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`.
  - The result of a GitHub clone now shows a line such as `Cloning via SSH: <url>`.
  - The extension now stops a git command after 120 seconds, and `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` changes the limit.
  - With `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE=1`, a marketplace update that cannot reach its remote keeps the current copy and warns.
  - Private repositories now authenticate only through your machine's own git setup, as in Claude Code, and the GitHub and GitLab sign-in prompt is gone.
  - To set up HTTPS authentication, run `gh auth login`, then `gh auth setup-git`, or install Git Credential Manager. For GitLab, run `glab auth setup-git`.
  - A token that the old sign-in stored keeps working, and the extension never deletes it. To remove it, run `printf 'protocol=https\nhost=github.com\nusername=x-access-token\n\n' | git credential reject`.
  - A GitLab token from the old sign-in expires after about two hours. Set up `glab auth setup-git`, Git Credential Manager, or an ssh key before then.
  - JSON and RPC output no longer has the `device-flow-prompt` kind, and `schemaVersion` stays 1.
  - The background autoupdate now moves a git dependency with a version range to the newest release tag that the range allows, as `update` does.
  - A failed clone, fetch, or update now shows what git printed, with passwords and tokens removed.
  - The message also says how to fix an authentication, SSH host key, network, or timeout failure, and a git that printed nothing.
  - `apply` and `import` show the same message as the command that they run. The background autoupdate writes it to the debug log.
  - `enable` now gives the same reason as `install` when its new clone of a git plugin fails, for example `{source missing}` for a missing repository.
  - With `PI_CLAUDE_MARKETPLACE_DEBUG=1`, the debug log names each git command that failed. No line of the debug log shows a password or a token.
  - Plugins now install with their repository's git submodules, as in Claude Code, but commit-pinned and `git-subdir` plugins get none.
  - An install now fails as `{source missing}` when a submodule is not at the commit that its repository records.
  - A marketplace clone now fetches only the submodules that hold its plugins.
  - A marketplace `ref` can now be the full commit id of a commit that a branch or tag holds.
  - A submodule URL that is a local path, a `file://` URL, or an `ext::` command now fails as `{unsupported source}`.
  - `GIT_ALLOW_PROTOCOL` now limits the protocols that git uses, as in Claude Code.
  - A plugin pinned to a commit that its repository lacks still fails as `{source missing}`, and the message now shows git's own checkout error, as in Claude Code.

- Internal: tests now give each child process only the environment variables it needs, so a large or unusual shell environment no longer breaks them. (#331)

- A plugin with no component that Pi supports, such as an LSP-only plugin, is now `unavailable`, and `--partial` cannot install it. (#339)

- `/claude:plugin reload` now reloads Pi, also over RPC, where Pi has no `/reload`, and plugin `SessionStart` hooks now behave more like Claude Code. (#332)

  - Reload hints and refusals now name the command your Pi offers, and a one-shot run such as `pi -p` shows none.
  - A Pi `/reload` before your first prompt no longer drops the context that a plugin's `SessionStart` hook added at startup.
  - A resumed or forked session now adds a plugin's `SessionStart` context only when it changed, instead of showing it twice.
  - A plugin's `SessionStart` context now reaches the next model call after a compaction in the middle of a run or after a context overflow.
  - An `async` `SessionStart` hook's unchanged answer no longer reaches the model again each time you resume or fork the session.
  - In print, JSON, and RPC mode, a plugin that `autoapply` installs or enables as Pi starts now runs its `SessionStart` hooks in that session.
  - A prune that cannot remove a plugin's read-only directory no longer leaves its `prune-backup-` folder behind in the scope's `pi-claude-marketplace` folder.
  - A marketplace's own `git-subdir` plugin, with a URL that ends in `.git` or `/`, now shows as available after `marketplace add`, and a pinned install of it makes no new clone.

- Internal: the plugin browser now typechecks against Pi 1.6.0 as well as Pi 1.5.1. (#330)

- `--map-model` now maps `fable` to `claude-fable-5-2` and `best` to `claude-opus-5-5`, as Claude Code 2.1.328 does. This extension now needs Pi 1.5.1 or later, and an installed agent keeps its old model until the next `update --map-model`. (#328)

- Plugin agents, MCP servers, skills, commands, workflows, and hooks now behave more like Claude Code. Agents and MCP servers need pi-subagents 0.87.0 or later and pi-mcp-adapter 7.0.1 or later in 7.x. (#324)

  - These versions fix plugin MCP grants and shorten long tool names for Pi's 64-character limit.
  - `--map-model` now writes a bare model ID, so an agent prefers the session's provider. An installed agent keeps its old ID until the next `update --map-model`.
  - A plugin MCP server without a `timeout` now allows a silent call for 30 minutes with stdio or 5 minutes with a remote server. Your `requestTimeoutMs` in `mcp-adapter.json` still wins.
  - An installed plugin gets the default at its next update or reinstall under pi-mcp-adapter, or at the next session start under Pi's built-in MCP.
  - Under pi-mcp-adapter, hooks now match plugin MCP tool names over 64 characters, and agents can exclude them with `disallowedTools`. Update or reinstall the plugin to refresh its agents.
  - pi-mcp-adapter asks for project server approval again when the new timeout changes an approved server's stored definition.
  - A marketplace entry whose source is the marketplace root and that lists `skills` now installs only those skills, as in Claude Code. If you installed a plugin from `anthropics/skills` or a marketplace like it, run `/claude:plugin reinstall` once to remove the extra skills.
  - Install, update, and `info` now warn about each listed skills path of such an entry that escapes the plugin, does not exist, or names a file.
  - A skill's relative link to a sibling skill of the same plugin now points at the sibling's installed folder.
  - A workflow name that a plugin writes without a leading slash, as in `Workflow({ name: "plugin:scan" })`, now stays without one, so the model can start the workflow.
  - An installed plugin gets the new links and workflow names when it updates to a new version, or at `/claude:plugin reinstall`.
  - Install, update, and `info` now note when a workflow runs a plugin agent whose tool restriction the workflow engine keeps only under `builtin:codemode`.
  - A blocking `Stop` hook now continues the same run, and Pi reports the run as finished once.
  - A `Stop` or prompt hook whose script is missing no longer blocks, and its notice tells you to reinstall the plugin.
  - A hook that fails without blocking now shows the first line of its stderr.
  - A hook that returns `continue: false` now shows its `stopReason`.
  - Hook context over 10,000 characters now goes to a file in `pi-claude-marketplace/data/_shared/hook-output/`, and the model gets its path and a preview. Files older than 30 days are removed.
  - For a project plugin, that folder is inside the project, under `.pi/`. If you keep the project in version control, add the folder to the ignore list.
  - A plain `async` hook now has no timeout.
  - Tool hooks now get the call's `tool_use_id` and `duration_ms`, and the hooks of a plugin's MCP tool get `mcp_server`.
  - Tool, `Stop`, and `StopFailure` hooks now get the session's thinking level as `effort`.
  - `SessionStart` hooks now get `model` and `session_title`, `UserPromptSubmit` hooks get `session_title`, and `PreCompact` hooks get the text of `/compact`.
  - `UserPromptExpansion` hooks now run when you type a plugin command or a skill, and they can block it. The block notice ends with `Original prompt: <command>`, as in Claude Code, unless the hook sets `suppressOriginalPrompt`. Run `/claude:plugin update` or `/claude:plugin reinstall` on a plugin installed earlier to get these hooks.
  - A prompt that a `UserPromptSubmit` hook blocks now ends its notice with `Original prompt: <prompt>`, as in Claude Code, unless the hook sets `suppressOriginalPrompt` or the block comes from `onFailure: "block"`.
  - A `SessionStart` hook now gets `resume` when Pi starts with `--continue` or `--session`, and `fork` when Pi starts with `--fork`.
  - In a background subagent, a tool hook's `session_id` now names the session that started the subagent.
  - Plugin agent frontmatter is now read as YAML, as Claude Code reads it: quoted values lose their quote marks, comments are ignored, a multi-line description keeps its lines, and an agent whose frontmatter cannot be parsed installs with no fields and a note.
  - An agent whose plugin quotes its name, such as `name: "x"`, is now named without the quote marks.
  - A plugin agent whose `tools` grant `Agent` or `Task` can now start subagents, and so can an agent with no `tools` list unless it disallows `Agent` or `Task`.
  - A plugin agent's `model: inherit` now runs on the session's model instead of `subagents.defaultModel`.
  - A plugin agent with both `tools` and `disallowedTools` is now restricted by both lists, and the two warnings about pi-subagents limits are gone.
  - Run `/claude:plugin reinstall` once on an installed plugin to get these agent changes.
  - Install, update, and `info` now note a workflow agent type that the plugin does not install, because the workflow engine runs a default agent in its place where Claude Code stops that step.
  - The workflow compatibility page now says what a workflow subagent can reach, and which engine settings give it MCP tools and the session's model.
  - When two workflow scripts of one plugin declare the same name, the install now keeps the last one, as Claude Code does. Before, the whole install failed.
  - Workflow names like `demo-scan` and `scan` in the plugin `demo` now both install, as `/demo:demo-scan` and `/demo:scan`, instead of merging into one.
  - Under pi-mcp-adapter, a plugin's stdio MCP server now stays running for the session once it starts, and updates keep your `protocolVersion`, `tasks`, `exposeResources`, and `caFile`. Run `/claude:plugin reinstall` once to apply this to an installed plugin.
  - pi-mcp-adapter then starts such a server again in the background when it exits, and asks for project server approval again after the reinstall.
  - pi-mcp-adapter's global `settings.idleTimeout` no longer stops such a server. To let one stop when idle, set `idleTimeout` on its entry.
  - An update keeps your `caFile` only while the server stays https at the same origin, and otherwise removes it with a warning. An uninstall or disable does not keep your `caFile`, and says so.
  - A plugin's `userConfig` options now give their default to hooks as `CLAUDE_PLUGIN_OPTION_<KEY>`, to MCP servers, and to skill, command, and agent content. A plugin whose options all have a default now installs without `--partial`.
  - If you installed a plugin with `--partial` because of its `userConfig`, run `/claude:plugin reinstall` once to give it its options.
  - An MCP server that names a plugin option with no value is left out with a warning. A shell-form hook that names a plugin option does not run.
  - pi-mcp-adapter asks for project server approval again for a server whose entry names a plugin option, after the plugin's next update or reinstall.
  - If an install record holds plugin options that do not parse, each new session warns with `{unreadable}`, and `list` and `info` show it. Servers and hooks that name an option do not run until `/claude:plugin reinstall`.
  - A user-scope skill or command now gets the project directory for `${CLAUDE_PROJECT_DIR}` when you invoke it or the model reads it.
  - A plugin's `bin` folder now joins `PATH` only when it exists. A project plugin's `bin` folder joins only in a project that Pi trusts.
  - A plugin command with no frontmatter `name` now also answers to its Claude Code name, so `foo-bar` in plugin `foo`, listed as `/foo:bar`, also answers to `/foo:foo-bar`. A command installed earlier answers to that name only after its plugin's next update to a new version, reinstall, or enable.
  - Alias suggestions in Pi's menu now show the description and the argument hint of the command or skill they name.
  - A plugin command or skill that you type now attaches the files that its body names with an `@` path. A path inside code is attached, as in Claude Code; a path in the typed arguments or in the output of a `!` command is not.
  - A new page, [Skill and command compatibility](docs/skills-commands-compatibility.md), compares skills and commands with Claude Code. Each row of its status table names the scenario that proves it.

- Internal: the fallow audit in CI passes again with fallow 3.44.0. (#329)

- Internal: the async hook behavioral tests no longer fail at random. (#323)

- More plugin hook events now behave as in Claude Code, and the model-facing tools return what the model asks for. (#310)

  - A plugin's `async` hooks, Stop hooks included, now run in the background and give their JSON answer to the model's next call.
  - An `asyncRewake` hook that exits 2 now wakes the model with Claude Code's text and shows its summary, by default `Stop hook feedback`.
  - A `Stop` hook now gets `stop_hook_active: true` at the end of a turn that an `asyncRewake` hook woke, and not in later turns.
  - A project plugin's async hook processes now stop on `/reload` and after a crash.
  - A hook's timeout, `/reload`, and the start after a crash now stop every process of the hook, such as the script in `script.sh || true`.
  - `StopFailure` hook matchers now accept Claude Code's newer error types and `|` lists, and `SessionStart`, `SessionEnd`, `PreCompact`, and `PostCompact` matchers accept `|` and `,` lists. Reinstall a plugin installed with `--partial` to run these hooks.
  - A `StopFailure` hook now gets no `last_assistant_message` when Pi reports no error text.
  - A tool call you cancel now runs no `PostToolUseFailure` hook, and the hook input now carries `is_interrupt`.
  - A failed MCP tool call through pi-mcp-adapter now runs `PostToolUseFailure` hooks instead of `PostToolUse` hooks.
  - A `PostToolUseFailure` hook's `updatedToolOutput` no longer replaces the failed result.
  - After `/compact`, `PostCompact` hooks now show one notice of how each hook ended, and an automatic compaction shows none.
  - A `PostCompact` block no longer shows as a hook error.
  - A `SessionEnd` hook now gets at most 1.5 seconds, so it no longer holds a new session, a resume, or a quit open.
  - A config that a load writes from the installation records now keeps your disabled plugins disabled and leaves out plugins installed only as dependencies.
  - A start or `/reload` that cannot read a scope's installation record, such as a newer release's, no longer offers that scope's plugin skills and commands.
  - `prune` and `uninstall --prune` now also delete a removed dependency's `enabled: false` entry from the scope's config files, and refuse while one is invalid.
  - `pi_claude_marketplace_list` now takes an optional `scope`, and its lines count the available and the installed plugins as the browse picker does.
  - `pi_claude_marketplace_plugin_list` now reports an unknown marketplace as a failed tool result.
  - `pi_claude_marketplace_plugin_list` now tags a disabled plugin `[disabled]`, and a new `disabled` filter returns it.
  - The browse picker's marketplace rows now count the available and the installed plugins, such as `3 available • 1 installed`.
  - The browse picker no longer marks `Project local` as `(Recommended)` when it asks where to install a plugin.
  - Internal: behavioral tests now cover the state and config migrations, the legacy MCP move, Device Flow sign-in, `prune`, `bootstrap`, the marketplace state lock, and background-child loads.

- Internal: cloud sessions now install the npm dependencies and the codegraph index at every start, and the environment setup installs only the tools. (#309)

## [0.23.0] - 2026-11-07

- Plugin MCP servers now also run through Pi's built-in MCP, switching between it and pi-mcp-adapter needs no plugin command, and Pi 1.5.0 is required. Thanks to @backstabslash, who requested this in #275. (#303)

  - The extension now needs Pi 1.5.0 or newer.
  - Without pi-mcp-adapter, the extension registers plugin MCP servers with Pi's built-in MCP at each start and `/reload`, and project servers only in a trusted project.
  - To run plugin MCP servers, turn on Pi's built-in MCP or install pi-mcp-adapter. When both are loaded, pi-mcp-adapter runs them.
  - `info` now shows the state of each built-in MCP server, such as `connected`, `not loaded`, `overridden by mcp.json`, or `project not trusted`.
  - `install` and `list` now show `{requires mcp}`, `{requires builtin mcp}`, or `{requires pi-mcp-adapter}` when the active MCP implementation cannot run every server of a plugin. Each marker names the implementation that can, and `mcp` means either one.
  - A plugin's state, MCP server verdicts, and `--partial` consent now follow the MCP implementation Pi runs, so a switch needs no reinstall. `list`, `info`, and `fetch` show the state for that implementation.
  - `info` now shows each MCP server as written or left out for the MCP implementation Pi runs, with the feature that blocks it.
  - `install` now asks for `--partial` only for an MCP server that the active implementation cannot run, such as an `sse` server under Pi's built-in MCP. With no implementation loaded, it asks only for a server that neither can run.
  - A dependency move during `install` or `update` now asks for `--partial` only when the active implementation leaves out a server that the installed version runs. A plain `update` still asks when the new version is partially available.
  - `enable` and `apply` never ask for `--partial` again after a switch. `pending` previews `(will partially install)` only for a server that the active implementation cannot run.
  - `info`'s `requires:` names the MCP implementation that runs every server (`mcp`, `pi-mcp-adapter`, or `builtin mcp`), tagged `(missing)` when the active one does not. `info --json` now reports `{"companion":"mcp"}` for most MCP plugins, where it reported `pi-mcp-adapter`.
  - The first load after the upgrade records the MCP servers of earlier installs and their implementation-neutral verdict, when it can read the recorded version.
  - A generated agent's MCP grant now names its server in the active MCP implementation's form, and `apply` and marketplace autoupdate write that form at once.
  - After you switch MCP implementations, the next start or `/reload` rewrites only the generated agent files whose grant changed.
  - A pi-subagents background child no longer changes installation state: it runs no autoapply, moves no MCP server, and rewrites no agent file.
  - Under Pi's built-in MCP, plugin hooks now see MCP tools under Claude Code's names, `mcp__<server>__<tool>`, with the server's `-` kept.
  - The tool segment keeps Pi's change of `-` to `_`, and a name over 64 characters keeps Pi's cut to 55 characters and a hash.
  - A proxy `mcp` call now skips hooks only while pi-mcp-adapter is active, and under Pi's built-in MCP every tool call runs its hooks.
  - Tab completion of plugin names now follows the MCP implementation Pi runs, as `list` does.
  - Under Pi's built-in MCP, `info` no longer fails when Pi's MCP registry or tool list cannot be read. The server shows `status unknown`.
  - Under Pi's built-in MCP, two plugin servers that share a Pi name or tool namespace now run one server, chosen by declaration order, and `info` shows the other as `not loaded`.
  - With no MCP implementation, `apply` now shows `{requires mcp}` on a plugin it moves and then enables, as that plugin's other rows do.
  - A plugin's `is not installable` cause now names what Pi cannot run, such as `unsupported mcp`, and no longer ends at the colon.

## [0.22.0] - 2026-11-03

- Plugin skills, commands, agents, hooks, MCP servers, and workflows now work more like Claude Code, project plugins follow Pi's trust, and Pi 1.4.0 is required. (#295)

  - The extension now needs Pi 1.4.0 or newer, and each companion extension now needs its latest release.
  - Plugin MCP servers now need pi-mcp-adapter 7.0.0 or a later 7.x release, and literal text in their settings still reaches the server unchanged.
  - Plugin agents now need pi-subagents 0.84.0 or newer.
  - Plugin workflows now need `@quintinshaw/pi-dynamic-workflows` 3.15.0 or newer, which the package now declares as an optional peer.
  - A declared `commands`, `agents`, or `workflows` path now replaces the conventional folder, as in Claude Code, and install and update warn when that folder exists.
  - A marketplace entry's `commands` now adds to the `commands/` folder instead of replacing it, as in Claude Code.
  - A `${NAME:-default}` in a plugin's MCP settings now reads a variable set after install, as in Claude Code, without a reinstall.
  - A plugin's MCP servers from `.mcp.json` and from `plugin.json` now both install, and the later of two servers with one name wins.
  - A plugin's `mcpServers` can now be an array of server maps and file paths, and an MCP file needs no `mcpServers` wrapper.
  - The marketplace entry's `mcpServers` now counts only for a plugin without a `plugin.json`, as in Claude Code.
  - A broken `.mcp.json` or MCP file, or a bad server in one, is now skipped silently and the rest installs, as in Claude Code.
  - A plugin that names an `.mcpb` or `.dxt` MCP bundle is now partially available, because pi-mcp-adapter cannot run a bundle.
  - A symbolic link in `mcpServers` to an MCP file in the plugin now works, and a link outside it makes the plugin unavailable.
  - A skill with no `description` is now listed with Claude Code's text: the first line of its body, or `Plugin skill` for an empty body.
  - Install now warns about the skill frontmatter fields that Pi cannot honor, such as `model` or `effort`, with one line for each skill.
  - Typed skills now fill in arguments, `${CLAUDE_*}` variables, and `` !`command` `` output as Claude Code does, in the terminal UI and over RPC.
  - A failing `` !`command` `` now stops its skill with Claude Code's message, and the model gets nothing.
  - A skill file that the model reads itself now gets `${CLAUDE_*}` variables filled and empty arguments, and its `` !`command` `` lines stay literal.
  - Skill aliases now match Claude Code: `/<plugin>:<skill folder>`, `/<plugin>:<frontmatter name>`, and the bare `/<frontmatter name>`, without the old shortened alias. Update or reinstall a plugin to get them for skills installed earlier.
  - A command now keeps a name that a skill of its plugin also has, and install skips that skill with a warning.
  - A skill in `skills/` now wins over a skill of the same name in a declared skills path, as in Claude Code.
  - Pi now gets no plugin skills or prompt templates from a project that it does not trust.
  - Project-scope skills, commands, and hooks now run only in a project that Pi trusts, and a project install writes nothing outside the project.
  - A command with no `description` is now listed with Claude Code's text: the first line of its body, or `Plugin command` for an empty body.
  - Install now warns about the command frontmatter fields that Pi cannot honor, such as `model` or `effort`, with one line for each command.
  - Typed commands now fill in arguments, `${CLAUDE_*}` variables, and `` !`command` `` output as Claude Code does, in the terminal UI and over RPC.
  - A failing `` !`command` `` now stops its command with Claude Code's message, and the model gets nothing.
  - A command whose body starts with a slash command now sends that line to the model as written, as in Claude Code.
  - The model can now run a plugin command with the new `run_plugin_command` tool, which fills in the arguments and runs no `` !`command` `` line.
  - A plugin's `commands` can now name single command files, and an object map of commands from files or inline text, as in Claude Code.
  - A command with a frontmatter `name` now also runs as `/<plugin>:<name>` and, when the name has no colon, as `/<name>`, and Tab completion offers `/<plugin>:<name>`.
  - Commands installed earlier keep their old description, and typed arguments keep `${CLAUDE_PLUGIN_ROOT}` literal, until you update or reinstall their plugin. Then run `/reload`.
  - Plugin session hooks now get Claude Code's `source` and `reason` values, such as `clear` for a new session, and their matchers filter on them.
  - A terminal quit now sends SessionEnd `prompt_input_exit`, and a quit in other modes sends `other`, as in Claude Code.
  - Each compaction now runs SessionStart `compact` between PreCompact and PostCompact, PostCompact gets `compact_summary`, and a PreCompact block cancels the compaction.
  - `/reload` now runs no session hook, as `/reload-plugins` in Claude Code.
  - Hook groups for `clear`, `compact`, and `fork` now install. To restore the groups that an earlier install dropped, run `/claude:plugin reinstall <plugin>@<marketplace>`.
  - Matching hooks of one event now run in parallel, and identical hooks of one plugin run once, as in Claude Code.
  - Tool hooks now let a deny block at any exit code, `ask` prompt in the terminal, `updatedInput` replace the whole input, and `continue: false` end the turn.
  - A hook on a plugin MCP tool now runs once per call under the tool's real name, also through the `mcp` proxy.
  - Hook `additionalContext` now reaches the model from SessionStart, UserPromptSubmit, tool, and Stop hooks, and a prompt hook's context no longer replaces your prompt.
  - A hook's `systemMessage` and a blocked prompt's reason now show to you only, and JSON and RPC output carry them as `hook-notice` entries.
  - Exec-form hooks now fill in `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and `${CLAUDE_PROJECT_DIR}` in `command` and in each `args` element.
  - A hook with `onFailure: "block"` now blocks when it cannot start, times out, prints broken JSON, or exits with a code besides 0 and 2.
  - Hooks now read all of their output, as in Claude Code, so a JSON deny larger than 1 MB blocks the tool call.
  - Hooks now use the plugin's one data folder, `data/<marketplace>/<plugin>`, which uninstall removes, and data in the old `data/<plugin>` folder stays there.
  - A plugin whose `plugin.json` names hooks other than `hooks/hooks.json`, or whose marketplace entry declares `hooks`, is now partially available with `{unsupported hooks}`.
  - A hook whose `if` is set on a session, prompt, compaction, or stop event no longer runs, as in Claude Code.
  - A PostToolUse hook's `updatedToolOutput` now reaches the model.
  - PostToolUseFailure hooks now receive the error as `error`, as in Claude Code, instead of `tool_response`.
  - Hook notices now drop terminal control characters and stop at 2,000 characters.
  - SessionStart context now survives another hook's block, and prompt context stays with its own prompt, also for steers and follow-ups.
  - A load with `autoapply` on now applies the project scope only when Pi trusts the project, and shows the project's pending changes otherwise.
  - A project that Pi does not trust can no longer turn on `autoapply`, and `/claude:plugin autoapply` shows the value in effect there.
  - The background autoupdate now updates the project scope only when Pi trusts the project.
  - Agents in subfolders now install under their folder names, such as `demo:review:security`, and hidden agent files, `.MD` files, and declared agent files install too.
  - An agent with no description now gets Claude Code's text: its `when_to_use` text, or `Agent from <plugin> plugin`.
  - Plugin agents now run in the foreground unless they set `background: true`, as in Claude Code.
  - A plugin agent that uses the plugin's MCP tools now runs in the background, and install warns about it.
  - The main model now sees every plugin agent in its system prompt, as in Claude Code.
  - Agent `effort` now accepts `max`, `med`, and any case.
  - `--map-model` now maps `sonnet`, `opus`, `haiku`, `fable`, `best`, and `opusplan`, with or without `[1m]`, to the current Claude models, and keeps full `claude-` model IDs.
  - Agent tool lists now split on spaces as well as commas, accept `Tool(spec)` entries, and treat `*` as every tool.
  - Install now warns that Claude Code also ignores `initialPrompt`, `observer`, `observerMessage`, and `observeSubagents` in plugin agents.
  - An agent now gets the content of each skill it preloads, and install skips a skill the model cannot invoke, with a warning.
  - `reinstall` now warns about a missing companion extension, as `install` and `update` do.
  - Agents installed before this release keep their old files until their plugin is installed, updated, reinstalled, or enabled again. Run `/claude:plugin reinstall <plugin>@<marketplace>` to update them now.
  - A workflow now keeps a name that a command of its plugin also has, and install skips that command with a warning.
  - A project install now saves its plugin's workflows in the project's `.pi/workflows/saved/`, not under `~/.pi/workflows/`, and uninstall and update remove copies saved there earlier.
  - Internal: behavioral tests now cover plugin workflows, from the command list and runs to refused scripts, a missing engine, and uninstall.

- A plugin's `SessionStart` hook now runs once when an RPC client starts, switches, forks, or clones a session, as in Claude Code. (#294)

- Internal: the repository now sets itself up in a Claude Code cloud session, and the tests that use `chmod` run there. (#293)

## [0.21.0] - 2026-10-31

- Autoupdate marketplaces now update in the background, plugins get their npm or bun packages, and more commands match Claude Code. (#290)

  - After your first message in the terminal UI, Pi updates the plugins of each autoupdate marketplace in the background. One notice names them and asks for `/reload`. `DISABLE_AUTOUPDATER` and Claude Code's other opt-out variables turn this off.
  - Claude Code's official marketplaces now have autoupdate on by default. A config file that Pi cannot read turns autoupdate off for its whole scope.
  - `bootstrap` now only adds the official marketplace. It keeps the autoupdate setting you chose for it.
  - A plugin with `package.json` and a `package-lock.json`, `npm-shrinkwrap.json`, or `bun.lock` gets its npm or bun packages on install and update, as in Claude Code. A failed or refused package install leaves the plugin installed, with a note.
  - `uninstall` and `prune` remove the packages that Pi installed for a plugin.
  - `marketplace add` accepts an https URL to a hosted `marketplace.json`, and `marketplace update` downloads it again. A plugin that a hosted marketplace lists by a relative path is unavailable, as in Claude Code.
  - `marketplace add` and `update` refuse every name that Claude Code reserves. Each load reports a marketplace recorded under such a name until you remove it.
  - `/claude:plugin market` works as an alias of `marketplace`. The `owner/repo@ref` shorthand splits at the first `@` or `#`. Adding a marketplace again restores a missing checkout.
  - `import` now adds every marketplace your Claude settings list. A marketplace whose source you added under another name is reused, and its plugins fail as not added. `import` and `apply` replace a changed marketplace source in place.
  - `import` and `apply` now name each step of a failed install whose rollback failed, as `install` does. All three name the skill that a failed rollback leaves behind.
  - Staging warnings now show for `enable`, failed installs, updates, reinstalls, `marketplace update`, autoupdate, and `apply`, under a header that names the plugin's scope. `update` also shows its dependencies' MCP config notices.
  - `pending` and `apply` now list and make catalog moves, missing dependency installs, and enables in the same order. One `apply` installs a missing dependency that needs a version the same `apply` moves to.
  - `marketplace add`, `bootstrap`, and autoupdate now install the missing dependencies of installed plugins, and report any they cannot install.
  - `enable` and `update` now read an installed git plugin's dependencies from its installed copy, as Claude Code does. A plugin whose manifest link leads outside the plugin fails to install.
  - A failed install now lists each new dependency it did not install as `{dependency failed}`. Its errors show file names, not absolute paths.
  - Dependency refusals now name every plugin that asked for a range and cut long versions and ranges as Claude Code does. They suggest `/claude:plugin update <dependency>` when that can help.
  - Installing a plugin whose name breaks the plugin id rule now gets Claude Code's invalid-id refusal.
  - An install fetches each new git dependency once and installs the commit it checked. An install or update fails and changes nothing when your own file in `agents/` has the name of a new agent.
  - `update`, `fetch`, `info --fetch`, and dependency range checks report a git host 404 or 5xx as `install` does. `fetch` and completion show `list`'s version.
  - `install`, `enable`, `disable`, `update`, `reinstall`, `marketplace add`, and `marketplace remove` now report a held state lock as `{lock held}` with its cause.
  - Extra arguments now read `Too many arguments.` Unknown flags read `Unknown flag: "<flag>".` This applies to `list`, `ls`, `pending`, `import`, `bootstrap`, `browse`, and `help`. A failed `bootstrap` now shows the `marketplace add` failure row.
  - `list <marketplace>` now fails as not added when the marketplace is unknown. A scope filter shows each installation under that scope's own marketplace block.
  - Local file failures during `update` now read `{unreadable}`. `info --fetch` fetches once and shows a warm commit version when none is declared. `import` now shows installed versions and continues after `{not in manifest}`.

- A new session now lists pending plugin changes, the new `/claude:plugin apply` makes them, and several plugin commands behave more like Claude Code. (#274)

  - A new session or `/reload` lists the changes your configs and marketplaces need. `apply` makes them and moves plugins to the version their marketplace offers. Run `/reload` after it.
  - When a marketplace ships a plugin with the newer dependency it needs, one `apply` moves both. No `apply` leaves a plugin enabled on a missing, disabled, or out-of-range dependency, and `pending` lists those disables first.
  - `install`, `import`, `update`, and autoupdate now install, enable, or move the dependencies a plugin needs, the dependencies first. Each dependency gets the highest version every plugin that needs it allows. When none fits, the command fails and changes nothing.
  - `pending` shows a move that a dependent's version range blocks as `(skipped) {dependents constrain}`, and a move that needs `--partial` as `(partially-upgradable)`.
  - A marketplace that you add to a config by hand shows as `(will add)`. A config that Pi cannot read shows its error under its row.
  - The new `autoapply` setting makes each new session run `apply`. Any config can turn it on, so read a cloned project's `.pi/claude-plugins.json` before you start `pi` in it.
  - `/claude:plugin autoapply` shows the value in effect and each config's own value. `on` or `off` sets it in the user base config, unless you add `--scope` or `--local`.
  - A plugin that its marketplace no longer lists no longer blocks commands on other plugins in its scope. Pi reads its dependencies from its installed copy.
  - `enable` fails with `{dependency unsatisfied}` and changes nothing when a dependency of the plugin is not installed.
  - The first clone of an unpinned git source no longer fetches again. An install that the git host refuses fails as `{source missing}`, `{network error}`, or `{network unreachable}`.
  - When `apply` installs a plugin, its `(installed)` row shows the version, as `install` does.
  - `apply` no longer disables a plugin whose new version needs a plugin that the same `apply` installs from a config. `pending` lists the move instead.
  - An install refuses a disabled dependency from another marketplace with `{cross-marketplace}` unless the plugin's marketplace allows that marketplace.
  - A state lock that another process takes or removes during a long command no longer crashes Pi. The command fails and saves no installation record after the loss.
  - A git plugin with no declared version now records the commit's first 12 characters, without `sha-`. A `git-subdir` source adds a hash of its path, and a pinned `anthropic-plugin-directory` plugin adds its pin.
  - A dependency that a version range installs at a release tag now records the tag's commit in its version. An update that finds no tag removes the commit.
  - A version range now checks the listed copy of an `anthropic-plugin-directory` plugin instead of picking a release tag. A refusal names every plugin that asked for that range, also in `apply`.
  - An update reports a pinned `anthropic-plugin-directory` plugin up to date when its listed commit has not changed, before any range check.
  - `list` and completion show a plugin recorded at a release tag's commit as upgradable when the marketplace offers the version without that commit.

- Internal: a new worktree session now runs `scripts/init.sh` once when it starts, also in the Claude desktop app. (#273)

- Internal: the test suite moves from `tests/` to `test/`, and the duplication check now fails on every repeated block of code. (#272)

- You can now declare plugins and marketplaces in both the base config and the local config, and marketplace commands report failures more clearly. (#271)

  - You can now declare a plugin in both the base config (`claude-plugins.json`) and the local config (`claude-plugins.local.json`), and the scope installs it once. With a plugin name, `uninstall`, `enable`, `disable`, `update`, and `reinstall` change only the layer you target.
  - Named commands fail with `{plugin in local layer only}` or `{plugin in base layer only}` and change nothing when only the other layer declares it.
  - An `install` into one layer only adds the declaration when the other layer declares the plugin and it is already installed. The row reads `{already installed in base layer}` or `{already installed in local layer}`.
  - An `uninstall` from one layer keeps a plugin installed while the other layer declares it, and drops only that layer's declaration. The warning `{still installed in base layer}` or `{still installed in local layer}` says how to uninstall it.
  - A named `uninstall` of a dependency that no layer declares fails with `{dependents remain}` while a plugin of the target layer needs it. While only plugins of the other layer need it, the command skips it with a warning.
  - A flagless `enable` or `disable` fails with `{disabled in local layer}` or `{enabled in local layer}` when the local config sets the opposite `enabled` value. Run it again with `--local`.
  - `update` and `reinstall` no longer write plugin declarations. Without a plugin name, `--local` limits them to the plugins that the local config declares and the dependencies those plugins need.
  - Without a plugin name, `update --local` and `reinstall --local` fail with `{unreadable}` and change nothing when they cannot read a local plugin's dependencies.
  - A plugin entry in the local config now takes the fields it leaves out from the base config. If your local config declares a plugin that your base config disables, run `/claude:plugin list` to see whether it is enabled.
  - `install --local` also declares the plugin's marketplace in the local config.
  - A reload stops with `{invalid manifest}` when one layer declares a plugin and only the other declares its marketplace. Older `--local` runs of `install`, `enable`, `disable`, `update`, and `reinstall` left configs this way. The error says how to fix it.
  - You can now declare a marketplace in both the base config (`claude-plugins.json`) and the local config (`claude-plugins.local.json`). With a name, `marketplace remove`, `autoupdate`, and `noautoupdate` change only the layer you target and fail when that layer does not declare it.
  - Removing a marketplace from one layer uninstalls only the plugins that layer declares and the dependencies only those plugins needed. The marketplace stays while the other layer declares it.
  - A remove from one layer fails and changes nothing when the config of the other layer is not valid. It also fails when a plugin that stays needs a plugin the remove takes (`{dependents remain}`).
  - Removing a marketplace from the scope clears its plugin keys from both configs. It keeps a dependency another plugin still needs, so the marketplace stays listed.
  - `marketplace remove` fails with `{unreadable}` and changes nothing when it cannot read a plugin's dependencies.
  - Without a name, `autoupdate` and `noautoupdate` set the value in the base config. They write a local entry only when its setting still differs. With `--local`, they change only the local config.
  - A local marketplace entry now takes the fields it leaves out from the base config, so one without `autoupdate` follows the base config's setting. If your local config declares a marketplace, run `marketplace list` to see which `autoupdate` setting applies.
  - With `--local`, `autoupdate` and `noautoupdate` write a value only when it changes the setting that applies. They fail with `{invalid manifest}` when they need the base config's setting and cannot read that config.
  - A project-scope install from a user-scope marketplace now adds that marketplace, and those of its dependencies, to the project as `marketplace add --scope project` does. The project's base config declares them, and each git marketplace gets its own project clone.
  - The `owner/repo#ref` shorthand now adds the marketplace at that ref, as `owner/repo@ref` does.
  - An empty `#`, as in `owner/repo#`, adds `owner/repo` with no ref.
  - Adding a git marketplace at a missing `#ref` now fails as `{source missing}`. It used to fail as `Command failed unexpectedly.`, or as `{unparseable}` on a reload or an import.
  - In JSON output, the row of a failed git `marketplace add` names the source with any credentials removed. Its `id` is that name alone, not that name twice around an `@`.
  - When a host with no Device Flow rejects your stored credential, `marketplace update` and plugin `fetch` say `<host> rejected the stored credential`. So does a GitHub-source add under `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`, and `marketplace update` no longer asks you to store one.
  - An empty argument now fails with a message that names it, such as `Source must not be empty.` or `Marketplace name must not be empty.`.
  - Plugin commands report an empty `<plugin>@<marketplace>` as `Plugin name must not be empty.`. `update`, `fetch`, and `reinstall` report an `@` with no marketplace name as `Marketplace name must not be empty.`.
  - `/claude:plugin list ""` now fails with `Marketplace name must not be empty.` instead of listing no plugins.
  - `/claude:plugin marketplace help` now shows `--local` on `add`, `remove`, `autoupdate`, and `noautoupdate`, as their own usage lines do.
  - When a command cannot read a plugin's dependencies, its `{unreadable}` cause says whether the manifest is missing, unreadable, or invalid, without its parser error.
  - Without `--scope`, `marketplace autoupdate <name>` and `marketplace noautoupdate <name>` now report a marketplace that no scope holds without a scope name, like other marketplace commands.
  - A marketplace you add or a plugin you install with `--local` now stays out of the base config (`claude-plugins.json`). If a reload already copied one there, remove that entry and run `/reload`.
  - Installing, enabling, or disabling a plugin into the base config now fails and suggests `--local` when only the local config declares its marketplace.
  - The completion hint for `--local` and the scope choices of `browse` now call `claude-plugins.local.json` the local config and `claude-plugins.json` the base config.
  - GitHub sources clone and fetch from another https git host, such as a mirror, when you set `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`.
  - With that setting, a `marketplace update` that the host answers with 401 now shows the `git credential approve` command for that host.

- Internal: the repository no longer tracks the generated `.planning/state.json` file. (#264)

- Internal: the `new-gsd-workspace` skill is now `new-workspace`, and the project skills match the latest TypeScript blueprint. (#263)

- Internal: the project skills match the latest TypeScript blueprint again, and ESLint now checks that variables are declared before use. (#262)

- Internal: a state I/O test no longer fails now and then on macOS. (#254)

- Internal: the planning records now archive quick tasks by milestone. (#253)

- Scripts can now read `/claude:plugin` output. In Pi's `json` and `rpc` modes, every message arrives as a `claude-plugin` session entry that matches `schema/claude-plugin.schema.json`. See [JSON output](docs/json-output.md). (#251)

  - The `tui` and `print` modes keep their text output byte for byte.
  - Each entry names its origin, its command and invocation ID, its severity, and whether `/reload` is needed. A command that throws still ends with an `internal-error` entry.
  - `browse` outside `tui`, and a new device-flow login in `print` mode, now refuse with a message that names the mode and the alternative.
  - The two LLM tools return the same structured rows as their `details`.
  - Credentials no longer appear in any output, including JSON entries and the text the LLM tools return to the model.
  - Internal: integration tests now install the optional peers at their declared floors, so they run the same locally and in CI, with no skips.

- Internal: the project tooling and agent skills now follow the latest TypeScript blueprint. (#261)

## [0.20.1] - 2026-10-11

- `/claude:plugin update` now authenticates when it refreshes a marketplace from a private GitHub repository, as `/claude:plugin marketplace update` does. Before, the refresh failed with `{authentication required}` ([#249](https://github.com/acolomba/pi-claude-marketplace/issues/249)).
- `/claude:plugin update` now fetches a marketplace that you added from a git URL before it reads the manifest, as it already did for a GitHub marketplace. It also authenticates to a private host. Before, it read the clone from the last `marketplace add` or `marketplace update` and did not see new plugin versions.
- `/claude:plugin update` now reports the plugins that it updated before a later plugin or marketplace failed and stopped the run. Before, those updates took effect but the run did not report them.

## [0.20.0] - 2026-10-10

- Pi Coding Agent 1.0.0 or newer is now required.

  - Plugin agents now need pi-subagents 0.74.0 or newer.

- Plugin MCP servers now need pi-mcp-adapter 5.2.0 or newer, which fixes the security advisory GHSA-6qxp-vccf-f47h.

  - pi-mcp-adapter 5.2.0 no longer follows a server URL that redirects to another host (a redirect from `http` to `https` on the same host still works).
  - Only pi-mcp-adapter now clears the `{requires pi-mcp-adapter}` marker, which replaces `{requires pi-mcp}`, and Pi's built-in MCP client does not.
  - `/claude:plugin info` lists the companion extensions that a plugin needs on a `requires:` line and tags a missing one `(missing)`.

- Plugin MCP servers now go into pi-mcp-adapter's `mcp-adapter.json`, and your own servers, settings and overrides in that file stay as they are.

  - Each plugin MCP tool keeps its Claude Code name, `mcp__plugin_<plugin>_<server>__<tool>`, in Pi, in hook matchers and in agent tool lists.
  - Plugin MCP tools load on demand through tool search, and the tools of an `alwaysLoad` server stay in every request.
  - `${VAR:-default}` resolves at install, plain `${VAR}` stays for pi-mcp-adapter, and install warns about unset variables and about credentials that Claude Code's deny-list withholds.
  - A server that uses an MCP feature Pi cannot run makes its plugin partially available with `{unsupported mcp}`. Pass `--partial` to install the rest.
  - A server with per-tool permission rules installs with the warning `MCP server tool rules not enforced.`
  - `/reload` moves the servers that earlier releases wrote to `mcp.json` and shows one notice that lists each `old -> new` name.
  - Your own choices for a plugin MCP server in `mcp-adapter.json`, such as `disabled` or `approveTools`, survive an update, a reinstall, a plugin disable then enable, and an uninstall then reinstall. `openUi` and `trace` are now kept too.
  - A remote server whose headers hold no `Authorization` key keeps OAuth, as in Claude Code, when every header value is set.
  - When a plugin moved in its source, the `/reload` notice now tells you to run `/claude:plugin update`. `/claude:plugin reinstall` now works when the cached git mirror cannot be read.

- `/claude:plugin info` now shows the state that pi-mcp-adapter reports for each plugin MCP server, such as `connected` or `status unknown`.

- Plugins and marketplaces named like built-in JavaScript properties, such as `constructor`, now work in every command. `__proto__` is refused as a name.

- Action needed after upgrading: sign in to OAuth servers again, approve project servers again, and run `/reload` once more to see the new names. Edit pi-subagents `mcp:` overrides and agent files that name old servers by hand. See [Upgrading](docs/mcp-compatibility.md#upgrading).

- Internal: CI checks the MCP entries against pi-mcp-adapter 5.2.0, and an operator-run canary proves that a real adapter loads them.

  - `scripts/pi.sh` keeps its Pi home out of `~/.pi/agent` and keeps Pi's `tool_search`.

- More plugins with components that Pi cannot install are now partially available. Pass `--partial` to install the components that Pi supports. (#246)

  - A hooks module (a non-empty `modules` array in a hooks file) makes its plugin partially available. A `hooks.json` with only a module no longer makes its plugin unavailable.
  - `syntaxHighlighting`, and `outputStyles` or `syntaxHighlighting` under `experimental`, now make a plugin partially available.
  - A non-empty `binaries` map makes its plugin partially available only in one of Claude Code's official marketplaces, such as `claude-plugins-official`.

- Internal: ESLint now enforces `no-await-in-loop` in the extension, the local equivalent of SonarCloud rule S9382, and every sequential loop states why it runs in order. (#238)

- Node.js 22.22.2 or a later 22.x release, 24.15.0 or a later 24.x release, or 26.0.0 or later is now required. (#234, #236)

  - Internal: commits now run fast checks on their staged files, CI runs the full check, and SonarCloud reads per-pair direct coverage.

- A private marketplace or plugin source on any git host now clones with a credential that is already in your git credential helper. Before, only `github.com` and `gitlab.com` authenticated. Thanks to @jstillwa, who found this defect and the next two in #153. (#221)

  - If no credential is stored for the host, the error tells you to store one with `git credential approve`.
  - A credential goes only to the host it was stored for. When a server redirects to another scheme, host, or port, the extension follows the redirect without the credential or any other header that could carry one. If that server then asks for a credential, the command fails with `{authentication required}`. It does not look up, ask for, or delete a stored credential. git would ask your credential helper for that server's own credential, but the extension's git library cannot.
  - A redirect with an empty or malformed `Location` header now fails on the first response.
  - The marketplace autoupdate now authenticates on every host too.

- A `url` marketplace source is now fetched at the exact URL you typed. A server that serves only that URL, and returns 404 for the `.git` form, now works. The extension adds `.git` only to a `github.com` `owner/repo` URL, as Claude Code does. It makes one request per operation, so a missing or forbidden repository fails with its own error. (#221)

- `marketplace add` now succeeds when an earlier attempt left a clone of the same source in place, for example after a crash. The extension marks every clone it creates. It removes a leftover only when the leftover carries that mark and its `origin` names the source you are adding, also when the host differs in letter case. A clone you placed there yourself, or one left by a release that did not mark its clones, is still refused with `{stale clone}`; delete it once. If the leftover cannot be fully removed, the add fails and shows the cleanup error below the row. If the extension cannot read the leftover's git configuration, the add fails with `{permission denied}` or `{unreadable}` instead of `{stale clone}`. (#221)

- A `github.com` URL with capital letters in the host, a `www.` prefix, or the default `:443` port is now a GitHub source, as in Claude Code. Before, the extension treated it as a different repository, so it could clone the same repository twice. A marketplace you already added this way changes to a GitHub source the next time the extension loads. (#221)

- Internal: added a `new-gsd-milestone` skill that names milestones and restarts phase numbers at 1, renamed `new-workspace` to `new-gsd-workspace`, and remapped GSD's Codex model tiers. (#229)

- A hook matcher that lists several tools now runs on the tools Pi supports and ignores the ones it does not. Pi drops the whole matcher only when it supports none of the tools in the list. Thanks to @fank, who reported #217. (#219)

- A plugin that ships workflow scripts now installs them as workflows the Pi workflow engine can load. (#205)

  - Pi Coding Agent 0.86.1 is now required.
  - The extension reports and skips a workflow script it cannot read, one with no usable metadata, one with no literal `meta.name`, or one over 512 KiB. It installs the rest of the plugin. Claude Code skips the same scripts.
  - Only `.js` files are workflow scripts, as in Claude Code. The `workflows` manifest field can name a single `.js` file as well as a directory.
  - Installed plugin Markdown that names a sibling workflow as `plugin:workflow` gets the workflow's installed command name, the same way it does for sibling skills and commands.
  - The extension now depends on `acorn` to read the metadata that a workflow script declares.
  - If `PI_CODING_AGENT_DIR` is set, workflows install under `$PI_CODING_AGENT_DIR/workflows`, which `pi-dynamic-workflows` reads from 3.14.0. Update the engine to 3.14.0 or later.
  - If you set or change `PI_CODING_AGENT_DIR` after you install workflow plugins, reinstall those plugins or move their workflows to the new directory.

- A plugin can declare the other plugins it needs, and `install` now installs them with it. See [Dependency resolution](docs/dependency-resolution.md). (#198)

  - A dependency resolves from the marketplace it names, or from the declaring plugin's marketplace. Version constraints follow the semver range syntax. A cycle stops. An already-installed dependency is not reinstalled. When one dependency fails, the whole install rolls back and the message names the dependency and the reason.
  - Each install record now says whether you asked for the plugin by name or another plugin pulled it in. A direct install stays direct when a later install declares it. Records from older versions are upgraded silently.
  - `uninstall --prune` also removes the dependencies that no remaining plugin needs. It never removes a plugin you installed by name. `uninstall` now proceeds while another installed plugin still needs it. It names the dependents, and the next `/reload` disables them with the install remedy. It refuses only when it cannot read what an installed plugin declares, including a marketplace entry whose `dependencies` are malformed.
  - `uninstall --keep-data` keeps the plugin's data directory. Without the flag, `uninstall` deletes the directory and does not prompt.
  - A bare `<pluginRoot>/plugin.json` is now read, and a plugin that declares `"./skills/"` next to a `skills/` directory no longer warns about duplicate skills.
  - `info` lists every declared dependency, including object-shaped entries with a version constraint, and does so on a git-source plugin that is not yet fetched.
  - `/reload` now installs a declared dependency an installed plugin lacks, and enables the plugin that needed it. A dependency that cannot be installed gets its own row naming the reason.
  - New dependencies from another marketplace need permission in the install root's marketplace manifest. An installed dependency remains exempt. Reload checks the original declarers before it starts a missing dependency's own cascade and reports a refusal with both remedies.
  - `update` and `autoupdate` now keep a plugin inside the version ranges its dependents declare. Each picks the highest version those ranges allow, and holds the update with a row naming the holders when none exists.

- Internal: the GSD discuss phase now loads a Claude Code compatibility research skill before it generates questions, so phase decisions cite verified upstream behavior instead of assumption. `AGENTS.md` and `PROJECT.md` now state the upstream-parity rule and the two things that license a divergence, and both record the hook bridge that their component list had been omitting. (#210)

  - Internal: the marketplace-remove test that covers the in-lock concurrent disappearance now injects the state load instead of racing a real filesystem writer, so the branch is covered on every run rather than only when the race lands. It was the intermittent cause of sub-100% coverage runs in CI.

- Internal: the tests, the live-UAT canaries, and `scripts/pi.sh` now run the Pi version that `package-lock.json` pins. They run it from `node_modules` and no longer use the `pi` on `PATH`. Run `npm ci` first.

  - `scripts/pi.sh` installs pinned versions of pi-mcp-adapter, pi-subagents, and @quintinshaw/pi-dynamic-workflows into a private npm prefix outside the checkout (`PI_CM_RUNTIME_PREFIX`). It no longer installs them into the global npm root.

- Internal: `npm run check` now passes on macOS. It already passed on Linux.

  - Tests and the unused-type-member gate now use the resolved path of the temporary directory. On macOS that directory is a symlink, so the paths the tests built did not match the paths the code reported.
  - Tests that expect a Linux error code or a case-sensitive file system now accept the macOS result.
  - Some tests used `fs.watch` to make a change in the middle of an operation. macOS reports file events late, so the change arrived after the operation. These tests now make the change through the state I/O, the functions that read and save `state.json`. The marketplace update, the plugin update operations, and the reinstall target selection accept an optional replacement for those functions. Production callers do not pass it.

## [0.19.2] - 2026-09-24

- Installed plugin skills now complete and run through `/plugin:skill` aliases in interactive Pi sessions. Commands take priority when an alias has the same name. Skill and command references in installed plugin Markdown use their actual Pi names, including Windows command names. Agent mapping notes are no longer needed. (#215)

## [0.19.1] - 2026-09-24

- Plugin skills now install with Pi-valid hyphenated names on every platform. Skill and agent references to Claude's `plugin:skill` names resolve to those installed names. This fixes #211 and corrects the name mapping in both READMEs. Thanks to @CharonRyui. (#214)

## [0.19.0] - 2026-09-22

- Empty bulk command results now show the empty-state message without a redundant `0 successes` line. Populated bulk results keep their totals. (#209)
- Internal: upgraded fallow to 3.27, promoted its warn-default dependency and suppression rules to errors, moved the stdio ban into a rule pack, and wired its agent surfaces through `scripts/init.sh`. (#204)
- Every `/claude:plugin` verb now rejects an unknown flag or an extra argument before it does any work. (#202)
  - `--local` is accepted only by the verbs that write configuration. Marketplace `info`, `list`, and `update` read both configuration files and write neither, so they now reject it.
  - Agent names now keep the complete source name. Update and reinstall migrate agents that an earlier version named with a shortened form.
  - A plugin with two agent files of the same name keeps the first one and reports a warning instead of failing to install.
  - Internal: the unit suite now fails below 100% line, function, and branch coverage. New gates fail when a module's own test does not cover it completely, or when an export or a type member has no reader. Sonar assertion rules now cover the tests.
- Internal: `scripts/init.sh` now fetches the humanizer and simple-english skills by name instead of vendoring them in the repository. (#203)
- Internal: tuned GSD's agent model tiers and effort, and pinned babysit-pr's fallback model for Codex. (#199)
- The changelog now lists one entry per pull request, ending in its number, and thanks every issue reporter and contributor. (#197)
- Internal: every test suite now runs in a hermetic environment that owns `HOME` and the Pi agent directory. (#196)
- Internal: the TypeScript rules and review skills moved under `skills/`, and each GSD agent loads only the ones it needs. (#195)
- In an interactive session, the `/claude:plugin` command now opens a plugin browser like Claude Code's `/plugin` picker. Thanks to @rakesh-vs. (#152)
  - Bare `/claude:plugin` or `/claude:plugin browse` opens a four-screen browser to inspect marketplaces, browse plugins, pick actions (install, enable, disable, info, uninstall), and choose install scopes.
  - In a non-interactive session, the command lists plugins as before.
- Internal: GSD now runs phases in parallel worktrees, and the `/new-workspace` skill creates one. (#190)
- Internal: `scripts/init.sh` sets up a contributor checkout in one step. (#189)
- An agent that does not declare `tools:` now installs without a tool allowlist, so pi-subagents grants its default tools. This matches Claude Code. Thanks to @kevinkirkup, who reported #179. (#188)
  - The old `read,bash,edit` default locked converted agents out of the rest of their toolset.
  - `disallowedTools` now emits `excludeTools`. This needs pi-subagents 0.62.0 or newer. Older versions ignore the field, and the conversion warns about the floor. A disallowed name with no Pi mapping now produces a warning. It used to disappear silently. `Skill` counts as granted unless disallowed.
  - Dropped agent fields `allowed-tools`, `mcpServers`, `permissionMode`, and `hooks` now each warn with an explanation instead of only a bare `dropped fields:` note. Claude Code ignores all four on plugin agents. The `mcpServers` warning names the pi-subagents agent-overrides settings key that grants the agent MCP tools.
- Internal: SonarQube now reports 100% branch coverage. All but one of its 134 uncovered conditions were artifacts of the coverage merge. (#187)
- Internal: pre-commit now enforces the two GitHub Actions supply-chain rules SonarQube reported, and every `npm ci` passes `--ignore-scripts`. (#183)
- A skill that names a sibling skill as `plugin:skill` now gets the installed name in its staged copy, so the reference works on Windows and when the skill's folder repeats the plugin prefix. Fenced code examples stay verbatim. (#182)
- Plugin skills now install as `<plugin>:<skill>` (`<plugin>.<skill>` on Windows), matching Claude Code. The old hyphen name broke skill references written as `plugin:skill` in plugin instructions and agent preloads. Thanks to @rakesh-vs. (#180)
- Fixed miscellaneous bugs in agent discovery, marketplace aliases, path containment, `mcpServers` validation, hook `if` rules, compaction hook payloads, update cleanup, notification counts, and resource discovery across scopes. (#181)
- A plugin file that starts with a UTF-8 byte-order mark now keeps its frontmatter. Agents used to lose their name, description, tools, and model to a filename fallback. Skills kept the block as body text, and commands staged the marker. (#178)

## [0.18.3] - 2026-09-08

- Plugin commands now install on Windows, where the generated name joins with `.` instead of `:` (`/code-review.code-review`). Windows forbids `:` in a filename, so any plugin with a `commands/` directory failed. Thanks to @ricardofrantz, who reported #143. (#171)
- A hook `if` field can now use the `PowerShell(...)` rule prefix. It fell open before and matched every command. (#172)
  - Matching is case-insensitive and canonicalizes the default cmdlet aliases, like Claude Code.
  - A `Bash(...)` rule no longer fires on a `powershell` command, and a `PowerShell(...)` rule never fires on a `bash` command. Both prefixes now check the event's tool name.

## [0.18.2] - 2026-09-07

- Agent and skill frontmatter parsing now matches Claude Code on block scalars, indented lines, and unquoted colons. Thanks to @kevinkirkup, who reported #155. (#169)
  - An agent whose `description` uses a YAML block scalar now installs with its full text. It used to install with the bare `>` or `|` indicator, which broke auto-discovery.
  - Indented agent frontmatter lines no longer surface as phantom keys in the generated file's `droppedFields` provenance.
  - A skill whose only frontmatter defect is an unquoted colon in a single-line value now installs with its real description instead of the generated placeholder.

## [0.18.1] - 2026-08-29

- Structurally valid plugins that declare `workflows` or contain a literal `workflows/` directory now report `(partially-available) {workflows}`. (#154)
  - A normal install rejects these plugins. `--partial` installs only supported components.
  - Workflow contents remain opaque. The extension does not inspect them, materialize them into Pi targets, register them, or run them.

## [0.18.0] - 2026-08-29

- A plugin author can now ship a command in a subdirectory of `commands/` and have it register. `commands/build/web.md` becomes `/acme:build:web`, one colon per path segment, to any depth, the same as Claude Code. Such a file was silently dropped before. Thanks to @rakesh-vs, who reported #140 and wrote the fix. (#141)
  - The `<plugin>-` prefix is elided from the head of a command source name, and the head is the first path segment when the source is nested. `acme-tools/lint.md` in plugin `acme` becomes `/acme:tools:lint`, where Claude Code registers `acme:acme-tools:lint`. Claude Code performs no elision at all, so a flat `acme-flat.md` already diverged the same way.
  - A command whose name is exactly the plugin prefix now installs. `commands/acme-.md` in plugin `acme` registers as `/acme:acme-`, matching Claude Code. It failed to install before, and a directory named `acme-` failed the whole plugin.
  - A subdirectory of `commands/` that cannot be read no longer stops the install. Discovery skips it, reports it, and installs the rest of the plugin.
  - The same holds for a directory you can read but not search, where every file inside it fails to stat, and for a file whose path cannot produce a valid command name. Both skip one entry instead of the plugin.
  - A read failure that says the disk itself is unreliable still stops the install, so a partial plugin is never recorded as a whole one.
  - Discovery warnings now reach you. They were all silent before. A standalone `install`, `update` or `reinstall` prints the command and skill warnings under its row. The agent warnings reach the cascade channel that `/reload` and `import` already use.
  - A skipped subdirectory is reported, whether it is dotfile-prefixed or a symlink. A skipped file stays silent: it costs you one command, where a directory costs you every command below it.
  - A file that two declared commands directories both reach now warns. It installs under two names, which is correct but rarely what the author meant.
  - A staging failure names the plugin and the command. A nested source makes the generated name as long as the whole path, so a name too long for the filesystem is now reachable; it used to report a raw error code against an internal temporary path.
- Failure rows now name the scope behind a marketplace or plugin miss, so they point at the right fix. (#145)
  - A `{not added}` row used to say a marketplace did not exist when it existed one scope over -- the common repo-bundled-marketplace case, where a default-scope (`user`) install misses a project-only marketplace. The row now names the scope that missed: `{marketplace not added to user scope}`, or `{marketplace not added to project scope}` in the other direction, replacing the plain `{marketplace not added}` that a miss in BOTH scopes still renders. Every command that can produce the row carries it -- `install`, `info`, `update`, `reinstall`, `uninstall`, `enable`, `disable`, and the three `marketplace` verbs. The commands still fail and their severity and summary are unchanged. The lookup deciding which token applies can never take the failure row down with it -- an unreadable state file in the other scope falls back to the plain token and keeps the error.
  - `uninstall`, `enable`, `disable`, `update`, and `reinstall` used to blame the marketplace when a plugin simply was not installed at the scope you named. Asking for `--scope project` while the marketplace sits at user scope reported `{marketplace not added to project scope}` -- but adding the marketplace there would not have made the command succeed, because nothing was installed there either. Those five now report the plugin: `⊘ <plugin> (failed|skipped) {not installed}`, the same row an in-scope marketplace with no record already produced. A marketplace absent from BOTH scopes still reports the marketplace, so a mistyped marketplace name is not disguised as a plugin that merely is not installed. `info` and the `marketplace` verbs are unchanged -- their subject is the marketplace.
  - A plugin one scope away from its marketplace no longer looks identical to one that was simply never installed. Both rendered `⊘ <plugin> (skipped) {not installed}`, but the fixes differ: install the plugin in the second case; in the first, either name the other scope or add the marketplace where you asked. The cross-scope row now says which: `{not installed, marketplace in user scope}`.
  - `enable` and `disable` reported an absent target as a warning where `uninstall`, `update`, and `reinstall` reported it as an error. Nothing is enabled or disabled when the plugin is not installed, so all five now agree on error. This also re-grades the plain not-installed case for those two verbs.
  - Tab completion now offers `--local` on `install`, `update`, `uninstall`, `reinstall`, `enable`, and `disable`, with a description naming the file it writes to. Every one of those verbs already listed `[--local]` in its usage line, so the flag was documented everywhere and suggested nowhere.
  - `marketplace add` no longer exposes raw HTTP errors for missing or temporarily unavailable repositories. HTTP 404 and 410 now report `{source missing}`. HTTP 408, 429, and 5xx responses report `{network unreachable}`.

## [0.17.0] - 2026-08-19

- A plugin author can now ship a plugin that installs disabled. `defaultEnabled` is an optional boolean on a marketplace plugin entry or in `plugin.json`, with the entry winning and absence resolving to `true`. (#130)
  - Installing a plugin that resolves `defaultEnabled: false` records it disabled and writes `enabled: false` to that scope's `claude-plugins.json`. An `enabled` value already in the config wins and is never overwritten.
  - Nothing later re-enables such a plugin behind your back. A `/reload` plans no action for it, and neither `update` nor `reinstall` re-applies the declaration to an installed plugin.
  - `list` and `info` render a `{installs disabled}` reason before you install. Both stay network-free, so they decline to claim the token from a `plugin.json` they cannot read.
  - Plugins declaring `defaultEnabled: true`, or declaring nothing, behave byte-identically to before. The new `docs/plugin-enablement.md` records the contract and two open divergences from Claude Code.
  - Internal only: the 27 `__test_*` and `_*ForTest` exports are gone, each resolved by moving code to the module that owns it rather than renaming the seam. Extraction also collapsed three duplicate `Error.cause` walkers into one.
- Hook `timeout` now reads as seconds, the same as Claude Code. It read as milliseconds before, so every declared timeout fired a thousand times early and killed the handler at spawn. Thanks to @rakesh-vs. (#138)
  - Sync hook defaults now match Claude Code per event: 30 s on `UserPromptSubmit`, 1.5 s on `SessionEnd`, 600 s elsewhere. A `SessionEnd` hook that needs longer must now declare an explicit `timeout`.
  - `asyncRewake` handlers keep the 600 s default on every event, because they do not hold up the turn.
  - A hook killed by its timeout now names the plugin, the event, and the budget on the debug channel. It previously looked like a crash.
  - A timeout above roughly 24.8 days now clamps to that ceiling, so a plugin that wrote milliseconds for the old behavior still runs.
  - A `timeout` that is not a number falls back to its event default instead of failing the install.

## [0.16.1] - 2026-08-18

- The Pi host API dev dependency moved to 0.84.2, which adds a stop reason for a provider request Pi deferred to a batch lane. The turn-boundary dispatcher treats it as in-flight and runs no Stop hooks. (#137)

## [0.16.0] - 2026-08-18

- Fixed: an uninstall whose plugin data directory failed the NFR-10 containment check reported success while the directory survived. A refused path is again distinguishable from an `rm` failure. (#132)
- Apart from that fix, this release is build and tooling only. The `fallow` gate now checks the whole repository for dead code, complexity, and duplication, and runs identically locally, in pre-commit, and in CI. A green local run previously did not imply a green pull request. (#132)
  - Made the codebase compliant with that gate: 36 functions were decomposed below the complexity thresholds, and duplication fell from 3.6% to 2.1%. All 3467 unit and 21 integration tests pass unchanged.
  - The hooks bridge's shared module state is now reached through named accessors instead of exported mutable Maps. Each Map has one write surface.
  - An unzoned file is now a build failure that names the path, instead of passing silently unchecked.
  - Unused exports and orphan files now fail the build. Clearing the 154 found removed two dead module barrels, 27 unreferenced declarations, and 13 runtime arrays that existed only to derive a type.
  - Removed the aggregate `bridges/index.ts` barrel and pruned 66 dead re-export lines from the five per-kind barrels. Its `export *` had silently disabled unused-export detection in every file it re-exported.
  - Every quality gate now runs when the files it reads change. CI skipped markdown even though the catalog suite byte-compares 166 examples against `docs/output-catalog.md`, and the local hooks skipped `tests/`.
  - `runInstallLedger` now returns a readonly projection of the four fields that cross the module boundary, instead of the mutable scratchpad its five phases write into.

## [0.15.0] - 2026-08-14

- Added GitLab support for private marketplace and plugin sources. A `https://gitlab.com/...` source now authenticates through OAuth Device Flow when no credential is cached, the same flow already used for GitHub. (#128)
  - Fixed a clone failure for GitLab and other non-GitHub `https://` sources. The clone URL lacked its `.git` suffix, so GitLab rejected the request with `422 Unprocessable Entity`. Stored records keep the unsuffixed form.
- A project-scope plugin's `SessionStart` hooks now fire on the session that starts them. The project hook cache hydrated too late, so those hooks were skipped until a later `/reload`. Thanks to @rakesh-vs. (#127)

## [0.14.0] - 2026-08-12

- An installed plugin now survives the removal of its entry from the marketplace manifest, and `list` and `info` recognize a disabled plugin again. (#120)
  - `list` keeps the record and marks the row `{not in manifest}`. An unreadable manifest reports its own failure instead.
  - `info` on such a plugin reports from the installation record rather than returning `(failed)`. Description and dependencies are not reconstructed, because both are manifest-only metadata.
  - `uninstall` works on a record whose manifest entry is gone, and `update` renders `(skipped) {not in manifest}` rather than failing.
  - Disabling a partially installed plugin is recognized as disabled again. The predicate is now keyed only on `enabled`, which restores list, info, idempotency, and reconcile steady state.
  - A disabled plugin keeps describing itself. Disable still deregisters every artifact, but the record retains its inventory, so `info` still reports what the plugin contains.

## [0.13.0] - 2026-08-05

- Installed Claude plugins now see the same environment variables as under Claude Code, in sessions, hooks, MCP servers, and skills. (#115)
  - Session environment parity. At session start and after `/reload`, the extension sets `CLAUDECODE=1`, `CLAUDE_CODE_SESSION_ID`, and `CLAUDE_SESSION_ID`. Each enabled plugin's `bin/` directory is appended to `PATH`.
  - Hook environment parity. Both spawn lanes now carry `CLAUDECODE=1` and `CLAUDE_CODE_SESSION_ID` from the session snapshot. A drift-guard test pins the two lanes together.
  - MCP staging parity. Staged `mcp.json` entries substitute `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, and project-scope `${CLAUDE_PROJECT_DIR}`, and inject the same keys into each server's `env`. Plugin-declared keys win.
  - `${CLAUDE_SKILL_DIR}` now resolves in skill content, and `${CLAUDE_PROJECT_DIR}` resolves in project-scope content. User scope passes it through untouched, because its value is unknowable at install time.
  - New `docs/env-vars.md` documents the variable-by-surface matrix and the documented divergences.

## [0.12.0] - 2026-07-31

- Stop and StopFailure hooks are now bridged. Both fire when the Pi agent settles. Thanks to @fank, who requested this in #103. (#109)
  - StopFailure classifies the failure into a closed ten-value `error` vocabulary that its matcher filters on by exact match.
  - A Stop hook returning `decision: "block"` re-enters the agent with its reason and sets `stop_hook_active`. A cap of 8 consecutive re-entries contains runaway loops. A `/reload` invalidates the in-flight settle.
  - The pi-coding-agent peer floor rises to `>=0.80.5`, which provides the settle fire point these events need. Hooks declaring `asyncRewake: true` never run on Stop or StopFailure.

## [0.11.1] - 2026-07-27

- Skill and command sources whose YAML frontmatter cannot be parsed now degrade instead of failing the install. The row carries a `{malformed skill}` or `{malformed command}` marker at warning severity. Thanks to @fank, who reported #101. (#102)

## [0.11.0] - 2026-07-24

- Manifests can now declare `mcpServers` as a string reference to a wrapped `.mcp.json` file, not only as an inline map. A reference that is missing, malformed, or that escapes the plugin root degrades only that plugin. (#100)

## [0.10.0] - 2026-07-20

- Claude plugin agents now preserve their skill preloads through conversion. An agent declaring the `Skill` tool maps to `inheritSkills: true`, and preloaded skills resolve against the plugin's installed skills. Thanks to @simonheimlicher, who reported #86. (#92)
  - Generated agent provenance now renders under a `provenance:` frontmatter mapping instead of a body HTML comment, so it no longer enters the subagent's system prompt. Existing agents stay recognized.

## [0.9.0] - 2026-07-18

- Git-source plugins. Manifests can declare plugin sources as generic git URLs and `git-subdir` references. Install, update, reinstall, uninstall, and garbage collection all work against a per-scope clone cache. (#89)
  - Private git sources authenticate on demand through a provider-auth registry. Bulk sweeps prompt at most once per host. Credentials are never persisted, logged, or rendered.
  - Honest remote status. A git-source plugin with no local clone renders `(remote)` (`◌`) instead of `(available)`, and `list --remote` filters that bucket. The disabled glyph moves to `◍`.
  - New `fetch` verb warms git-source clone caches ahead of install, and `info --fetch` fetches then resolves in one step. A per-plugin failure renders a `(failed)` row and never aborts the sweep.
  - Same-repo git plugin sources are now seeded from the local marketplace checkout at `marketplace add` time instead of re-cloned. Such a plugin is installable right after add, with no extra network.
  - Fixes. An unreachable pinned commit recovers with a one-shot all-heads fetch. A declined Device Flow classifies as `{authentication required}`. A corrupt mirror clone degrades one plugin instead of blanking tab completions.
  - Internal. A per-verb CLI flag catalog is now the single source of truth for argv parsing and tab completion, with an architecture guard against drift.
- Skill discovery now handles a `skills` path pointing directly at a directory containing `SKILL.md`, rather than at a parent of skill subdirectories. Thanks to @gabadi. (#88)

## [0.8.0] - 2026-07-02

- BREAKING: the force/unsupported vocabulary is renamed to partial/partially-available on every user-visible surface. `--force` and `--unsupported` both become `--partial`, with no alias, so update any scripted invocations. This is a pure rename. (#79)
  - The completion cache bumps its schema version from 3 to 4, so a cache carrying the old force-status literals is dropped and rebuilt on the next read. No manual step is needed.

## [0.7.0] - 2026-07-01

- Force install and update. `--force` now carries a partially supported plugin through instead of blocking. Supported components are materialized and unsupported ones recorded and skipped. It never bypasses hard failures. Thanks to @mingp and @ch0udry, who requested this in #50 and #53. (#77)
  - Three-way plugin state. The resolver distinguishes `installable`, `unsupported` (installable with `--force`), and `unavailable` (a structural defect `--force` cannot help). Each renders its own status and glyph.
  - Force-state rows. A force-installed plugin renders `(force-installed)` (`◉`) across list, info, completion, and the LLM tool, with per-kind reason markers naming exactly what degraded.
  - Partial hook force-install. A `hooks.json` mixing supportable and unsupportable handlers now installs the supportable ones under `--force` instead of failing the whole plugin.
  - Load-time backfill. When a newer extension version adds support for a kind a force-installed plugin had to drop, that plugin is re-materialized on the next reload, with no reinstall.
  - Bulk update grammar. A bulk `update` suppresses up-to-date no-op rows and reports the count actually performed, rather than counting at-desired-state plugins.
  - `reinstall` no longer accepts `--force`, because it always overwrites. `list --unsupported` filters to force-installable plugins that are not yet installed.

## [0.6.2] - 2026-06-25

- Command outcomes now report severity by intent. Re-running a command that asks for a state you are already in reports as info. Asking for something that cannot be carried out is now an error. (#70)
  - Error and warning notifications lead with a one-line summary keyed to the worst outcome, so the host label no longer glues onto a detail row. Bulk operations gain a trailing tally.
  - A plugin row is now always rendered under its marketplace header, so a detail row cannot appear without the header that scopes it.
  - Internal. The notification module was restructured so each command owns its notification vocabulary locally. Output is byte-identical, verified by the catalog gate.

## [0.6.1] - 2026-06-21

- Disabled plugins are now tracked by an explicit `enabled` flag in `state.json` instead of inferred from empty resource arrays, which misclassified hooks-only plugins. The schema bumps to 2 and migrates automatically. Disabled plugins stay disabled. (#63)

## [0.6.0] - 2026-06-18

- Claude Code hooks bridge. Plugins shipping `hooks/hooks.json` now run their handlers under Pi's lifecycle, across the 8 bucket-A events. Every lifecycle command keeps the routing table in lockstep, so dispatch works without `/reload`. Thanks to @EasonSpirit, who requested this in #21. (#60)
  - BREAKING: `/claude:plugin preview` is renamed to `/claude:plugin pending`. Behavior and output rows are unchanged. Update any scripted invocations.
  - `resolvedSource` is now a runtime-branded `AbsolutePluginRoot`, validated at the state-IO load boundary, so an unvalidated string cannot reach `CLAUDE_PLUGIN_ROOT` on a dispatched hook subprocess.
  - The SessionStart `additionalContext` buffer carries provenance per entry, so debug telemetry attributes any leak back to the contributing plugin.

## [0.5.0] - 2026-06-12

- New declarative config files. `claude-plugins.json` at each scope root is now the authoritative record of added marketplaces and installed plugins. A corrupt or empty config aborts that scope, and is never read as "uninstall everything". (#51)
  - Load-time reconciliation. On every startup and `/reload`, installed reality is reconciled to the merged config. Network failures soft-fail per entry and never block Pi load.
  - New `/claude:plugin preview` command. A read-only dry run showing what the next load's reconcile would do, with no writes and no network.
  - New `enable` and `disable` commands. `disable` keeps the config entry and version pin while removing the plugin's Pi artifacts. `enable` re-materializes from the cached clone with no network.
  - Config write-back. Every mutating command records its change as a targeted entry-level patch. A `--local` flag targets `claude-plugins.local.json` and never touches the base file.
  - The reconcile cascade now reports each plugin individually when a marketplace remove partially fails, instead of collapsing the whole marketplace into one failure row.
  - Reconcile classifies lock-contention and plugin-shape failures honestly. Contention renders `{lock held}` and a missing manifest entry renders `{not in manifest}`, instead of all flattening to `{unreadable}`.
  - Invalid-config rows now carry the parse or permission detail as an indented cause line, with absolute paths redacted to basenames. Every such surface previously read as a bare `{invalid manifest}`.
  - `plugin update` and the autoupdate cascade on a disabled plugin now refresh the version pin without silently re-enabling it. The plugin stays `(disabled)` until you re-run `enable`.
  - Autoupdate no longer reports success for a flip it could not persist. A skipped config write emits a `(failed)` row for that name.
  - `reinstall` and `update` now emit a warning row when config write-back is skipped because the config file is invalid, instead of completing silently.
  - README documents the config-file workflow and the `.local` gitignore convention.
  - Known limitation: the reconcile report is visible at Pi startup but not after `/reload`, because the host TUI rebuilds the chat from the transcript. Run `preview` before reloading, or `list` after.

## [0.4.3] - 2026-06-09

- Internal refactor to cut SonarCloud copy-paste duplication. Shared helpers were extracted across the edge handlers, the marketplace orchestrators, and the notify row renderer. Output is byte-identical. (#47)

## [0.4.2] - 2026-06-08

- Every operation now blames the right thing, and every error or warning leads with a summary line. (#40)
  - Error attribution: a marketplace that is not added reports `{not added}` on the marketplace, instead of a misleading `{not in manifest}` on the plugin.
  - Notification grammar: the detail renders as its own block below the summary line. A standalone failure previously glued the label onto the detail row.

## [0.4.1] - 2026-06-07

- Performance: marketplace manifests are now read through a process-lifetime in-memory cache (NFR-8). An entry is invalidated when the file's modification time or size changes. Failures are cached too, and output is byte-identical. (#39)

## [0.4.0] - 2026-06-04

- New plugin and marketplace info commands. `/claude:plugin marketplace info` and `/claude:plugin info` show detailed information about a given marketplace or plugin. (#36)

## [0.3.2] - 2026-06-02

- Transaction resilience hardening. Eight correctness fixes to the saga and two-phase-commit infrastructure that previously produced orphan files, ghost state records, or skipped undo. No happy-path behavior changes. (#30)
  - Phase-ledger compensation: a failing phase's own `undo` now runs once before the reverse walk. It was previously skipped.
  - Bridge commit atomicity: the agents and commands bridges reverse-walk completed renames on throw, so a partial commit leaves no orphans.
  - Orphan tolerance on reinstall: `replacePrepared*` pre-removes targets that `state.json` confirms are owned orphans, without weakening the PI-6 guard.
  - Cascade ghost records: a partial unstage now filters the state record by what actually dropped, instead of pointing at vanished files.
  - Update state-write reorder: state is written after physical commits, so a second run on partial-success state converges cleanly.
  - Documented and tested two lower-priority patterns: agents step-1 ENOENT idempotency, and the `availableRowMessage` probe-failure swallow.

## [0.3.1] - 2026-06-02

- `list` now shows each plugin's description on a second indented line, truncated at 66 characters. This restores the PL-4 behavior dropped during the structured-notification migration. (#29)

## [0.3.0] - 2026-06-01

- GitHub private marketplace authentication via Device Flow (RFC 8628). On first access, Pi shows a one-time code and verification URL, and the user authorizes from any browser. Later calls reuse the stored token. (#28)
  - Credentials are stored in the OS keychain through `git credential approve`. No token ever appears in state.json, error messages, or UI output.
  - Git Credential Manager users: `GCM_INTERACTIVE=never` ensures Pi's own Device Flow UI is used instead of GCM's browser flow.
  - A stale token is automatically evicted through `git credential reject`, and Device Flow is re-triggered on auth failure.

## [0.2.0] - 2026-05-31

- Overhauled operation output. All commands now use a consistent format of a marketplace header with indented plugin rows, carrying status tokens, cause chains, and soft-dependency markers. (#22)
  - The `/reload to pick up changes` hint now only appears when a Pi-visible resource actually changed (no more spurious hints on read-only or no-op operations).
  - Benign no-ops (already up-to-date, idempotent autoupdate flips) render as dim status text instead of yellow Warning: output.
  - `update <plugin>@<marketplace>` for a plugin not in the manifest now reports `(failed) {not in manifest}`, matching `install`'s behavior, instead of the misleading `(skipped) {not installed}`.
  - Autoupdate surface: `<autoupdate>` and `<no autoupdate>` marker tokens, and a `marketplace update` no-op renders `(skipped) {up-to-date}`.
  - Hash-version plugins display as `v#abc1234` (git short SHA) instead of `vhash-2ea95f85703d`, and plugin.json declared versions take precedence over content hashes.

## [0.1.7] - 2026-05-16

- Added the `/claude:plugin reinstall` command. It re-stages an installed plugin from its cached manifest without touching the network or changing the recorded version. Failure preserves the previous plugin and its data. (#14)

## [0.1.6] - 2026-05-16

- Added a convenience `import` command to install marketplaces and plugins defined in the Claude Code configuration. (#13)

## [0.1.5] - 2026-05-16

- Added the `/claude:plugin bootstrap` command. It performs a one-shot setup of the official Anthropic marketplace (`anthropics/claude-plugins-official`) in user scope with autoupdate enabled. It is idempotent and safe to re-run. (#12)
  - Model specifications in plugin agent manifests are ignored unless the `--map-models` option is used when installing or updating a plugin.

## [0.1.4] - 2026-05-15

- Clearer marketplace and plugin scoping rules. (#10)
  - Completion on `/claude:plugin install` is limited to available plugins.

## [0.1.3] - 2026-05-15

- Fixed user-scope path resolution to honor Pi's agent home override. (#9)
  - Updated the demo recording to use an isolated Pi home.

## [0.1.2] - 2026-05-13

- Lowered Node.js engine requirement to `>=20.19.0` and downgraded `write-file-atomic` to v7 for broader compatibility. (#8)
  - Updated project branding images (SVG and PNG).

## [0.1.1] - 2026-05-13

- Moved @mariozechner packages to @earendil-works packages. (#7)

## [0.1.0] - 2026-05-12

- Initial release of `pi-claude-marketplace`. (#4)
  - Supports four Claude plugin component types in Pi: skills, commands, agents, and MCP servers.
