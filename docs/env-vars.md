# Environment variables

How the Claude plugin environment variables Claude Code exposes are delivered to plugin components once a plugin is installed under Pi. The table register mirrors [`docs/hooks-compatibility.md`](hooks-compatibility.md): a **Claude Code** ground-truth column against Pi's delivery. Claims here are transcribed from the shipped bridge sources, not from upstream docs. For the content and hook rows, the Claude Code ground truth is the Claude Code binary and a live session env (DOC-06). The MCP rows follow Claude Code and pi-mcp-adapter, as [MCP compatibility](mcp-compatibility.md#variables) describes them. The plugin option rows follow [measured runs of Claude Code](research/claude-plugin-options.md). The `PATH` rule follows Claude Code, read in its binary and not run. Where a component does not get a variable, or gets another value than in Claude Code, the page names the reason: a project decision, or a row of the [parity ledger](parity/README.md) that is not built or not decided yet. The ledger holds each capability of Claude Code under an id, such as `hook.env.CLAUDE_PID`. The variables that the extension reads to control its background plugin update are in [Variables that control the background update](#variables-that-control-the-background-update).

## Delivery mechanisms

Pi delivers these variables through three mechanisms. The overview matrix marks every cell with which one applies. The Hooks column covers command hooks. [HTTP hook headers](#http-hook-headers) have separate rules.

- **S -- install-time textual substitution.** Install-stable, per-plugin values are baked into content at install/stage time. `substituteClaudeVars` (`shared/vars.ts`) replaces the four content tokens `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_SKILL_DIR}` (skills only), and `${CLAUDE_PROJECT_DIR}` (project-scope only) in skill, command, and agent content (SUB-01/SUB-02). At user scope, a skill or command keeps `${CLAUDE_PROJECT_DIR}`, and the invocation fills it (D-PG10-16). The staged file of a skill or command keeps `${user_config.KEY}`, and each start fills it (D-PO2-01). An agent file gets the values when the extension writes the file (D-PO2-05). See [Plugin options](#plugin-options). `substituteAndInject` (`bridges/mcp/substitute.ts`) applies Claude Code's rule to an MCP entry at stage time. It expands variables in five fields only: the `command`, `args` and `env` values of a stdio server, and the `url` and `headers` values of a remote server. In these fields, `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}` and project-scope `${CLAUDE_PROJECT_DIR}` resolve at install. A plain `${VAR}` and a `${VAR:-default}` stay in the entry, and pi-mcp-adapter expands them when it starts the server (MENV-01, AVAR-01, AVAR-02, D-CF1-13). A default that holds `$env:` or `{env:` text, the default of a withheld credential, and the default of a provider base URL in `url` or `headers` resolve at install. See [Where variables expand](mcp-compatibility.md#where-variables-expand).

- **E -- runtime env injection.** Session-scoped values are set on Pi's live `process.env` and inherited by spawned children. At every `session_start`, `applySessionEnv` (`shared/session-env.ts`) sets `CLAUDECODE=1`, `CLAUDE_CODE_SESSION_ID`, and the pi-only `CLAUDE_SESSION_ID` alias (SENV-01/02/03). At load and at every `session_start`, `applyMcpAdapterEnv` (`shared/session-env.ts`) also sets the pi-only `PI_CLAUDE_MARKETPLACE_EMPTY` to the empty string and `CLAUDE_PROJECT_DIR` to the working directory of the session (AVAR-01, AVAR-03). It does not set `CLAUDE_PROJECT_DIR`, and it removes any earlier value, when the directory name holds `$env:` or `{env:`. Bash and MCP children inherit both values. At load time -- the `resources_discover` handler, so on startup and `/reload`, not per session -- the PATH ledger appends the `<pluginRoot>/bin` of each enabled plugin to `PATH` when that path is a directory, recording the appended entries in the pi-only `PI_CLAUDE_MARKETPLACE_PATH` (PENV-01). A project-scope plugin's `bin` joins only when Pi trusts the project (D-PG10-02, D-PG10-03). An install or uninstall is reflected after the next `/reload`. The extension also sets one pi-only option variable for each option of an enabled plugin that holds no secret, and keeps their names in the pi-only ledger `PI_CLAUDE_MARKETPLACE_OPTIONS` (D-PG10-11, D-PG10-23). See [Pi-only plugin option variables](#pi-only-plugin-option-variables). Pi's bash tool spreads the full live `process.env` into every child, so these reach bash children. The two hook spawn lanes (`bridges/hooks/dispatch-exec.ts` and `bridges/hooks/async-rewake/registry.ts`) build their env with one function, `prepareHookEnv` (`bridges/hooks/hook-env.ts`). It spreads `...process.env` and then adds `CLAUDE_PROJECT_DIR` (= cwd), `CLAUDE_PLUGIN_ROOT`, `CLAUDE_PLUGIN_DATA` (except for skill hooks), `CLAUDE_PLUGIN_OPTION_<KEY>` for each plugin option with a value (except for skill hooks, D-PG10-10, D-PO1-04), the session env, `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` (HVAR-01, HVAR-02), and -- on the SessionStart hook event only, on both lanes -- `CLAUDE_ENV_FILE` (HENV-01/02). Except for `CLAUDE_PROJECT_DIR` and the session variables, these keys exist only in the hook's env. MCP stdio servers inherit Pi's live `process.env` at spawn (see "MCP runtime env inheritance").

- **I -- install-time env injection.** MCP-only: `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA` are written into each staged stdio server's `env` map at stage time by `substituteAndInject` (`bridges/mcp/substitute.ts`), at every scope, with plugin-declared keys winning over the injected defaults (MENV-02). `CLAUDE_PROJECT_DIR` is not injected. It reaches the server through Pi's process (E), and Claude Code injects only the same two variables (AVAR-01). These are install-stable values baked into the staged config -- distinct from E, which reaches a server only through the live `process.env` it inherits at spawn.

## Overview matrix

Legend: **S** = install-time substitution · **E** = runtime env injection · **I** = install-time env injection (staged MCP `env` map) · **⚠** = partial / scope- or event-gated delivery (see the row's note) · **--** = not applicable · **✗** = documented absence. The **Claude Code** column marks whether the variable exists upstream (✓) or is Pi-only (--). Footnote markers on a cell point to the matching subsection under "Divergences and documented absences".

| Variable                                        | Claude Code | Skills | Commands | Agents | Bash | Hooks | MCP config | MCP env |
| ----------------------------------------------- | ----------- | ------ | -------- | ------ | ---- | ----- | ---------- | ------- |
| `CLAUDE_PLUGIN_ROOT`                            | ✓           | S      | S        | S      | --   | E     | S          | I       |
| `CLAUDE_PLUGIN_DATA`                            | ✓           | S      | S        | S      | --   | E※    | S          | I       |
| `CLAUDE_SKILL_DIR`                              | ✓           | S      | --       | S‖     | --   | --    | --         | --      |
| `CLAUDE_PROJECT_DIR`                            | ✓           | S†     | S†       | S†     | E†   | E     | S / ⚠†     | E‡      |
| `CLAUDECODE`                                    | ✓           | --     | --       | --     | E    | E     | --         | E‡      |
| `CLAUDE_CODE_SESSION_ID`                        | ✓           | --     | --       | --     | E    | E     | --         | E‡      |
| `CLAUDE_ENV_FILE`                               | ✓           | --     | --       | --     | --   | E§    | --         | --      |
| `CLAUDE_CODE_CHILD_SESSION`                     | ✓           | --     | --       | --     | --°  | E     | --         | --      |
| `CLAUDE_PID`                                    | ✓           | --     | --       | --     | --°  | E     | --         | --      |
| `CLAUDE_EFFORT`                                 | ✓           | --     | --       | --     | --°  | E     | --         | --      |
| `CLAUDE_CODE_SESSION_ATTENDED`                  | ✓           | --     | --       | --     | --°  | --°   | --         | --      |
| `PATH` (plugin `bin` append)                    | ✓           | --     | --       | --     | E    | E♦    | --         | E‡♦     |
| `CLAUDE_PLUGIN_OPTION_<KEY>`                    | ✓           | --     | --       | --     | --   | E◊    | --         | --      |
| `${user_config.KEY}`                            | ✓           | ⚠◊     | ⚠◊       | S◊     | --   | ⚠◊    | ⚠◊         | --      |
| `CLAUDE_SESSION_ID` (pi-only)                   | --          | --     | --       | --     | E    | E     | --         | E‡      |
| `PI_CLAUDE_MARKETPLACE_PATH` (pi-only)          | --          | --     | --       | --     | E    | E     | --         | E‡      |
| `PI_CLAUDE_MARKETPLACE_OPTIONS` (pi-only)       | --          | --     | --       | --     | E◊   | E◊    | --         | E‡      |
| `PI_CLAUDE_MARKETPLACE_OPTION_<hash>` (pi-only) | --          | --     | --       | --     | E◊   | E◊    | --         | E‡      |
| `PI_CLAUDE_MARKETPLACE_EMPTY` (pi-only)         | --          | --     | --       | --     | E    | E     | --         | E‡      |
| `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` (pi-only)  | --          | --     | --       | --     | E    | E     | --         | E‡      |
| `AI_AGENT`                                      | ✓           | --     | --       | --     | E¶   | E¶    | --         | E¶      |
| `CLAUDE_CODE_REMOTE`                            | ✓           | --     | --       | --     | --   | ✗     | --         | --      |

- **†** -- In skill, command and agent content, install fills the token for project-scope installs only (SUB-02). A user-scope skill or command keeps it in the staged file, and the extension fills it with the working directory of the session when the user invokes the skill or command, when the model reads a staged `SKILL.md`, and through `run_plugin_command` (D-PG10-16). A user-scope agent body keeps it as written. An MCP entry resolves it at install for the project scope. A user-scope entry keeps `${CLAUDE_PROJECT_DIR}`, and pi-mcp-adapter expands it from Pi's process. Bash children inherit `CLAUDE_PROJECT_DIR`, which Claude Code does not set for Bash (AVAR-01). See "`CLAUDE_PROJECT_DIR` at user scope".
- **‡** -- reaches MCP servers only through Pi's live `process.env` at spawn time. The spawn-order caveat applies to every row. Session-switch staleness applies only to the session vars and `CLAUDE_PROJECT_DIR`. The `PATH` rows and `PI_CLAUDE_MARKETPLACE_EMPTY` do not change on a session switch. See "MCP runtime env inheritance".
- **§** -- exposed on the SessionStart hook event only, and no later command reads the file. Not built yet (`hook.env.CLAUDE_ENV_FILE`). See "`CLAUDE_ENV_FILE` is exposed but not sourced".
- **‖** -- In the content of a skill that an agent preloads only. The agent body keeps it literal. See "Agents content".
- **¶** -- Pi sets `AI_AGENT` on its own process at start, before any extension code runs. It has no spawn-order caveat. See [`AI_AGENT`](#ai_agent).
- **♦** -- Claude Code puts a plugin's `bin` on the `PATH` of the Bash and PowerShell tools only, read in its binary and not run. Hooks and MCP servers do not get it there. Pi appends it to the process `PATH`, so hooks and MCP servers inherit it, which is more than Claude Code does. This is a recorded divergence, and its behavior change is deferred (D-PG11-10). See "Hooks" and "MCP spawn env".
- **°** -- Claude Code also sets `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` in Bash tool commands. Here only hook commands get them. Not built yet (`hook.behavior.bash-tool-gets-the-session-variables`). See "Hook variables that Bash tool commands do not get". The extension never sets `CLAUDE_CODE_SESSION_ATTENDED`, and a value that Pi inherited passes through (D-RG1-01). See "Inherited variables that hooks and `!` commands do not get".
- **◊** -- From the plugin's `userConfig` options. Every part of a plugin gets the value that you saved, or else the default. Only a hook and an MCP server get a [secret](#secrets). Skills, commands, and agents get a fixed text in its place. A skill and a command get the value at each start. An agent's file gets it when the extension writes the file, and again at a session start after a change. A hook gets it as `CLAUDE_PLUGIN_OPTION_<KEY>`, and an exec-form hook also gets the reference filled in `command` and `args`. A shell-form hook that holds the reference does not run. For MCP fields, see [Plugin options](mcp-compatibility.md#plugin-options). Bash and every other child of Pi inherit the two pi-only option names. See "Plugin options" and "Pi-only plugin option variables".
- **※** -- A skill's command hooks get `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` but no `CLAUDE_PLUGIN_DATA`. If `command` or `args` names `${CLAUDE_PLUGIN_DATA}`, the hook does not run (D-RG10-03).

## Per-surface delivery

Each surface below lists the variables that apply, in the house register (`Variable | Claude Code | Pi | Notes`).

### Bash children

Pi's bash tool builds each child's env fresh, spreading the full live `process.env` (its only mutation prepends Pi's own managed bin dir to `PATH`) and re-deriving a fixed set of `PI_*` keys -- there is no prefix scrub, so the extension's `process.env` mutations reach every later bash child.

| Variable                                        | Claude Code        | Pi  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------- | ------------------ | --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDECODE`                                    | ✓                  | ✓   | Set to `1` on Pi's live `process.env` at every `session_start` (SENV-01).                                                                                                                                                                                                                                                                                                                                                           |
| `CLAUDE_CODE_SESSION_ID`                        | ✓                  | ✓   | The Pi session id (SENV-02); refreshed each `session_start` so it tracks the active session.                                                                                                                                                                                                                                                                                                                                        |
| `CLAUDE_SESSION_ID` (pi-only)                   | --                 | ✓   | Pi-only alias of the session id (SENV-03); no upstream equivalent. See "Pi-only `CLAUDE_SESSION_ID` alias".                                                                                                                                                                                                                                                                                                                         |
| `PI_CLAUDE_MARKETPLACE_PATH` (pi-only)          | --                 | ✓   | Pi-only PATH-ledger bookkeeping var (PENV-01); records exactly the plugin `bin` dirs Pi appended. Visible to children. See "Pi-only `PI_CLAUDE_MARKETPLACE_PATH` PATH ledger".                                                                                                                                                                                                                                                      |
| `PATH` (plugin `bin` append)                    | ✓                  | ✓   | Each enabled plugin's `<pluginRoot>/bin` is appended when it is a directory at the load (never prepended, so a plugin binary cannot shadow a system/Pi binary), deduplicated and idempotent; recomputed from install state at load/`/reload`, not per session (PENV-01). A project-scope plugin's `bin` is appended only when Pi trusts the project (D-PG10-02, D-PG10-03). See "Pi-only `PI_CLAUDE_MARKETPLACE_PATH` PATH ledger". |
| `PI_CLAUDE_MARKETPLACE_OPTIONS` (pi-only)       | --                 | ✓   | Pi-only ledger of the option variables that the extension set (D-PG10-23). See "Pi-only plugin option variables".                                                                                                                                                                                                                                                                                                                   |
| `PI_CLAUDE_MARKETPLACE_OPTION_<hash>` (pi-only) | --                 | ✓   | One for each option of an enabled plugin that has a value and holds no secret. Claude Code gives Bash no plugin option (from its documentation, not measured). This is a divergence, licensed as a project decision (D-PG10-11). See "Pi-only plugin option variables".                                                                                                                                                             |
| `CLAUDE_PLUGIN_OPTION_<KEY>`                    | ✓ (hooks only)     | --  | Set for hooks only, as in Claude Code. See "Hooks".                                                                                                                                                                                                                                                                                                                                                                                 |
| `CLAUDE_PROJECT_DIR`                            | ✓ (hooks/MCP only) | ✓   | Inherited from Pi's process, where this extension sets it to the working directory of the session at load and at every `session_start`. Claude Code's own bash children carry no `CLAUDE_PROJECT_DIR`. This is a divergence: Bash and every MCP server inherit `CLAUDE_PROJECT_DIR`, a project decision (AVAR-01). See "`CLAUDE_PROJECT_DIR` at user scope".                                                                        |
| `PI_CLAUDE_MARKETPLACE_EMPTY` (pi-only)         | --                 | ✓   | Inherited from Pi's process, where this extension keeps it set to the empty string (AVAR-03). See "Reserved `PI_CLAUDE_MARKETPLACE_EMPTY`".                                                                                                                                                                                                                                                                                         |
| `CLAUDE_CODE_CHILD_SESSION`                     | ✓                  | --  | Claude Code sets it to `1` in Bash tool commands. Here only hook commands get it. Not built yet (`hook.behavior.bash-tool-gets-the-session-variables`). See "Hook variables that Bash tool commands do not get".                                                                                                                                                                                                                    |
| `CLAUDE_PID`                                    | ✓                  | --  | Claude Code sets it to its own process id in Bash tool commands. Here only hook commands get it. Not built yet (`hook.behavior.bash-tool-gets-the-session-variables`). See "Hook variables that Bash tool commands do not get".                                                                                                                                                                                                     |
| `CLAUDE_EFFORT`                                 | ✓                  | --  | Claude Code sets it to the effort level in Bash tool commands. Here only hook commands get it. Not built yet (`hook.behavior.bash-tool-gets-the-session-variables`). See "Hook variables that Bash tool commands do not get".                                                                                                                                                                                                       |
| `AI_AGENT`                                      | ✓                  | ✓   | Set to `pi` by Pi itself at process start. See [`AI_AGENT`](#ai_agent).                                                                                                                                                                                                                                                                                                                                                             |

### Skills content

Skill content is the only surface that resolves the skill-scoped `${CLAUDE_SKILL_DIR}` token.

When the user invokes a skill, as `/skill:` or an alias, a typed argument that names `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, `${CLAUDE_SKILL_DIR}`, or `${CLAUDE_PROJECT_DIR}` is filled in from the values that install recorded and the working directory of the session (D-CF2-06, D-PG10-16). An argument that names `${user_config.KEY}` gets the value of that option of the skill's plugin (D-PO2-02). When the model reads a skill's `SKILL.md` on its own with Pi's read tool, the text it gets has the same values filled in, option values too, and `$ARGUMENTS` and named arguments empty, as a typed skill with no arguments has them. Its `` !`command` `` lines stay literal and do not run. The frontmatter lines stay as staged, and a read with an offset or a limit gets the same lines filled. The fill runs only while the read text is still the skill's own: the staged file, or the part of it that Pi's read tool returns for the offset and limit, with Pi's continuation notice. When a PostToolUse hook replaces the read text, the model gets the hook's text as the hook wrote it, with nothing filled, as Claude Code sends a hook's replacement. The exception is a skill that names an option with no usable value: then the model gets the reason in place of the hook's text (D-PO2-07). A project skill gets this only when Pi trusts the project (D-CF1-03, D-LOC-01).

| Variable                | Claude Code | Pi  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `${CLAUDE_PLUGIN_ROOT}` | ✓           | ✓   | Substituted into skill content at install time (SUB-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `${CLAUDE_PLUGIN_DATA}` | ✓           | ✓   | Substituted into skill content at install time.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `${CLAUDE_SKILL_DIR}`   | ✓           | ✓   | The skill's installed directory; skill-scoped, so only skill content resolves it (SUB-01). It names a copy of the skill only, so a path up to other files of the plugin, such as `${CLAUDE_SKILL_DIR}/../../scripts/`, leads to nothing. Not built yet (`skill.variable.CLAUDE_SKILL_DIR`).                                                                                                                                                                                                                                                                                                                                |
| `${CLAUDE_PROJECT_DIR}` | ✓           | ✓   | Substituted at install for a project-scope plugin (SUB-02). A user-scope skill keeps it in its staged file, and the extension fills it with the working directory of the session when the user invokes the skill and when the model reads its `SKILL.md` (D-PG10-16). See "`CLAUDE_PROJECT_DIR` at user scope".                                                                                                                                                                                                                                                                                                            |
| `${user_config.KEY}`    | ✓           | ✓   | The body gets the saved value or the default when you type the skill, when the model reads its `SKILL.md`, and when the skill forks (D-PO2-01). The staged file keeps the reference. No frontmatter field takes a value (D-PO2-06). See "Plugin options".                                                                                                                                                                                                                                                                                                                                                                  |
| `${CLAUDE_SESSION_ID}`  | ✓           | ✓   | Replaced with the Pi session id when the user invokes the skill (D-CF1-01, D-CF2-06), and when the model reads the skill's file on its own (D-CF1-03).                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `${CLAUDE_EFFORT}`      | ✓           | ✓   | Replaced at invocation with the frontmatter `effort` of the skill when it names a valid level, as in Claude Code (FMRUN-01). Otherwise it is the thinking level of the Pi session: `low`, `medium`, `high`, `xhigh`, and `max` as themselves, `off` and `minimal` as `low`, and an unknown level as `high` (D-CF1-01). At `off` the model may run at an effort of its own. Not built yet (`skill.variable.CLAUDE_EFFORT`). A skill file that the model reads gets the same value (D-CF1-03). The hook variable `CLAUDE_EFFORT` differs: it has no value at `off` and `minimal`, where this token reads `low`. See "Hooks". |

### Commands content

Command content does not resolve `${CLAUDE_SKILL_DIR}` (skill-scoped).

When the user invokes a command, a typed argument that names `${CLAUDE_PLUGIN_ROOT}`, `${CLAUDE_PLUGIN_DATA}`, or `${CLAUDE_PROJECT_DIR}` is filled in from the values that install recorded and the working directory of the session (D-CF3-06, D-PG10-16). An argument that names `${user_config.KEY}` gets the value of that option of the command's plugin (D-PO2-02, `features/slash-command/options.feature`). A command that the model runs with `run_plugin_command` gets the same values. Commands that an earlier release installed have no record, so such an argument stays literal until `/claude:plugin reset`, run once after the upgrade, installs the plugin again (see [Upgrading](../README.commands.md#reset), GEN-03).

| Variable                | Claude Code | Pi  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ----------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `${CLAUDE_PLUGIN_ROOT}` | ✓           | ✓   | Substituted into command content at install time (SUB-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `${CLAUDE_PLUGIN_DATA}` | ✓           | ✓   | Substituted into command content at install time.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `${CLAUDE_PROJECT_DIR}` | ✓           | ✓   | Substituted at install for a project-scope plugin (SUB-02). A user-scope command keeps it in its staged file, and the extension fills it with the working directory of the session when the user invokes the command and when the model runs it with `run_plugin_command` (D-PG10-16). See "`CLAUDE_PROJECT_DIR` at user scope".                                                                                                                                                                                                                                     |
| `${user_config.KEY}`    | ✓           | ✓   | The body gets the saved value or the default when you type the command, when the model runs it with `run_plugin_command`, and when the command forks (D-PO2-01). The staged file keeps the reference. No frontmatter field takes a value (D-PO2-06). See "Plugin options".                                                                                                                                                                                                                                                                                           |
| `${CLAUDE_SESSION_ID}`  | ✓           | ✓   | Replaced with the Pi session id when the user invokes the command (D-CF1-01, D-CF3-06), and when the model runs it with the `run_plugin_command` tool, which fills the same values and runs no `` !`command` `` line.                                                                                                                                                                                                                                                                                                                                                |
| `${CLAUDE_EFFORT}`      | ✓           | ✓   | Replaced at invocation with the frontmatter `effort` of the command when it names a valid level, as in Claude Code (FMRUN-01). Otherwise it is the thinking level of the Pi session: `low`, `medium`, `high`, `xhigh`, and `max` as themselves, `off` and `minimal` as `low`, and an unknown level as `high` (D-CF1-01, D-CF3-06). At `off` the model may run at an effort of its own. Not built yet (`skill.variable.CLAUDE_EFFORT`). The hook variable `CLAUDE_EFFORT` differs: it has no value at `off` and `minimal`, where this token reads `low`. See "Hooks". |

### Agents content

The agent body does not resolve `${CLAUDE_SKILL_DIR}` (skill-scoped). The content of a skill that an agent preloads does: there, `${CLAUDE_SKILL_DIR}` is the staged skill folder, `${CLAUDE_PLUGIN_ROOT}` and `${CLAUDE_PLUGIN_DATA}` are filled at install, and `${CLAUDE_PROJECT_DIR}` follows SUB-02, so it resolves for project-scope installs only (D-CF4-04).

| Variable                | Claude Code | Pi  | Notes                                                                                                                                                                                                                                                      |
| ----------------------- | ----------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `${CLAUDE_PLUGIN_ROOT}` | ✓           | ✓   | Substituted into agent content at install time (SUB-01).                                                                                                                                                                                                   |
| `${CLAUDE_PLUGIN_DATA}` | ✓           | ✓   | Substituted into agent content at install time.                                                                                                                                                                                                            |
| `${CLAUDE_PROJECT_DIR}` | ✓           | ⚠   | Project-scope installs only (SUB-02). A user-scope agent body keeps the reference as written, because pi-subagents reads the agent file itself (D-PG10-16). See "`CLAUDE_PROJECT_DIR` at user scope".                                                      |
| `${user_config.KEY}`    | ✓           | ✓   | The agent's text and the skills that it preloads get the saved value or the default when the extension writes the agent file, and again at a session start after a change (D-PO2-05). No frontmatter field takes a value (D-PO2-06). See "Plugin options". |

### Hooks

Both hook spawn lanes deliver the same env set, because both build it with one function, `prepareHookEnv` (`bridges/hooks/hook-env.ts`). The session triple comes from the shared `claudeSessionEnvFor` producer, and a drift-guard test pins whole-env parity (HENV-02). The async lane adds one pi-only marker of its own, `PI_CLAUDE_MARKETPLACE_REWAKE_DISPATCH` -- the sole permitted lane difference. Each lane spreads `...process.env` first, then adds the keys below so the authoritative per-dispatch snapshot wins. `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` come last, so a value that Pi inherited never wins over them (HVAR-01, HVAR-02).

A skill's command hooks get `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PROJECT_DIR` but no `CLAUDE_PLUGIN_DATA`. If `command` or `args` names `${CLAUDE_PLUGIN_DATA}`, the hook does not run (D-RG10-03). Pi reports the same error as Claude Code.

> `Hook command references ${CLAUDE_PLUGIN_DATA} but only ${CLAUDE_PLUGIN_ROOT} is available for skill hooks (${CLAUDE_PLUGIN_DATA} is plugin-only).`

| Variable                                        | Claude Code | Pi  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------------------- | ----------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE_PROJECT_DIR`                            | ✓           | ✓   | Set to the dispatch cwd on both lanes (HENV-01/02). In a subagent that works in another folder, it is the folder of the subagent, where Claude Code gives the folder in which the session started. Not built yet (`hook.env.CLAUDE_PROJECT_DIR`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `CLAUDE_PLUGIN_ROOT`                            | ✓           | ✓   | The plugin's install source; containment-guarded (NFR-10).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `CLAUDE_PLUGIN_DATA`                            | ✓           | ✓   | Plugin hooks only. The plugin's one data folder, `<scopeRoot>/pi-claude-marketplace/data/<marketplace>/<plugin>`, the same folder its skills, commands, agents and MCP servers get and uninstall removes (HOOKDATA-01); containment-guarded (NFR-10).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `CLAUDECODE`                                    | ✓           | ✓   | From the shared session-env producer (HENV-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `CLAUDE_CODE_SESSION_ID`                        | ✓           | ✓   | Same producer, both lanes. In a pi-subagents child, a tool hook gets the id of the session that launched the child, when the launch names it, while a Bash command in the child gets the child's own id from `process.env` (D-PG6-01). See [Child identity](hooks-compatibility.md#child-identity).                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `CLAUDE_SESSION_ID` (pi-only)                   | --          | ✓   | Pi-only alias; present on both hook lanes. See "Pi-only `CLAUDE_SESSION_ID` alias".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `PATH` (plugin `bin` append)                    | ✗           | ✓   | Inherited via the `...process.env` spread; the appended plugin `bin` dirs are documented under "Bash children". Claude Code puts a plugin's `bin` on the `PATH` of the Bash and PowerShell tools only, read in its binary and not run, so its hooks do not get it. Pi's wider append is more than Claude Code does, a recorded divergence whose behavior change is deferred (D-PG11-10).                                                                                                                                                                                                                                                                                                                                                    |
| `PI_CLAUDE_MARKETPLACE_PATH` (pi-only)          | --          | ✓   | Inherited via the `...process.env` spread; pi-only PATH ledger. See "Pi-only `PI_CLAUDE_MARKETPLACE_PATH` PATH ledger".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `CLAUDE_PLUGIN_OPTION_<KEY>`                    | ✓           | ✓   | Set on both lanes for each option with a saved value or a default (D-PO1-04): the key in upper case, with each character outside `A-Z`, `a-z`, `0-9` and `_` changed to `_` (D-PG10-10). Claude Code sets it for saved values only (D-PG10-19). Skill hooks do not get it. See "Plugin options".                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `PI_CLAUDE_MARKETPLACE_OPTIONS` (pi-only)       | --          | ✓   | Inherited via the `...process.env` spread. See "Pi-only plugin option variables".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `PI_CLAUDE_MARKETPLACE_OPTION_<hash>` (pi-only) | --          | ✓   | Inherited via the `...process.env` spread. See "Pi-only plugin option variables".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `PI_CLAUDE_MARKETPLACE_EMPTY` (pi-only)         | --          | ✓   | Inherited via the `...process.env` spread (AVAR-03). See "Reserved `PI_CLAUDE_MARKETPLACE_EMPTY`".                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `AI_AGENT`                                      | ✓           | ✓   | Inherited via the `...process.env` spread. Pi sets it to `pi` at process start. See [`AI_AGENT`](#ai_agent).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `CLAUDE_ENV_FILE`                               | ✓           | ⚠   | Path exposed on the SessionStart hook event only (both spawn lanes; under `<dataRoot>/_shared/`, containment-guarded, D-60-06). No later command reads the file, so a variable that a hook writes to it has no effect. Not built yet (`hook.env.CLAUDE_ENV_FILE`). See "`CLAUDE_ENV_FILE` is exposed but not sourced".                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `CLAUDE_CODE_CHILD_SESSION`                     | ✓           | ✓   | Set to `1` on both lanes (HVAR-01). Bash tool commands do not get it (D-RG1-03).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `CLAUDE_PID`                                    | ✓           | ✓   | The id of the Pi process that runs the hook, on both lanes. In a pi-subagents child, it is the id of the child's own Pi (HVAR-01). Bash tool commands do not get it (D-RG1-03).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `CLAUDE_EFFORT`                                 | ✓           | ✓   | The thinking level of the Pi session, on both lanes and on every event, also on the events whose stdin has no `effort` field. It equals the `effort.level` of the hook's stdin: `low`, `medium`, `high`, `xhigh`, or `max` (D-PG6-10, HVAR-02). At Pi's `off` and `minimal` the hook gets no `CLAUDE_EFFORT`, although the model may run at an effort of its own: Pi can send `low` at `minimal`, and at `off` the default of the model applies. Not built yet (`hook.env.CLAUDE_EFFORT`). At these two levels a value that Pi inherited is removed, so an inherited value never reaches the hook. The `${CLAUDE_EFFORT}` token of skills and commands reads `low` at those levels (D-CF1-01). Bash tool commands do not get it (D-RG1-03). |
| `CLAUDE_CODE_SESSION_ATTENDED`                  | ✓           | --  | Never set. A value that Pi inherited from its own parent passes through unchanged (D-RG1-01).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `CLAUDE_CODE_REMOTE`                            | ✓           | ✗   | Never set, because Pi runs locally. Not decided yet (`hook.env.CLAUDE_CODE_REMOTE`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

A hook also inherits the environment of Pi, without the token and telemetry variables that Claude Code removes. See "Inherited variables that hooks and `!` commands do not get".

An [MCP tool hook](hooks-compatibility.md#mcp-tool-hooks) starts no process, so it gets none of these variables. Its `input` can refer to values of the event JSON only. `${CLAUDE_PLUGIN_ROOT}` and the other variables in this table give an empty string there (D-RG14-02).

### HTTP hook headers

An [HTTP hook](hooks-compatibility.md#http-hooks) sends the event input as JSON. It starts no child process. Pi reads variables from its own environment only for references in header values. The hook does not receive the command hook environment.

1. In the hook, list each permitted variable in `allowedEnvVars`. The default is an empty list.
2. To limit those names further, set `httpHookAllowedEnvVars` in `claude-plugins.json` or `claude-plugins.local.json`. Pi combines these arrays under `~/.pi/agent/` and a trusted project's `<cwd>/.pi/`. If any file supplies this key, a name must appear in both the combined list and the hook's list. An empty intersection supplies no values.
3. Use `$NAME` or `${NAME}` in a header value. For example, `"X-Project": "build-$HOOK_PROJECT"` sends `build-demo` for an allowed `HOOK_PROJECT=demo`. A backslash stays in the value and does not prevent expansion.

Missing, unlisted and withheld names expand to empty strings. So do the names of the [pi-only plugin option variables](#pi-only-plugin-option-variables). The [credential exclusions](../extensions/pi-claude-marketplace/domain/claude-credential-denylist.ts) use `REMOTE_SINK_DENIED_NAMES` and `matchesRemoteSinkNamePattern` regardless of case. Even when listed, `ANTHROPIC_API_KEY`, `ANTHROPIC_OAUTH_TOKEN`, `AWS_SECRET_ACCESS_KEY` and `CARGO_REGISTRIES_FOO_TOKEN` stay empty. A permitted `GITHUB_TOKEN` or `MY_SECRET` can reach the server. These rules restrict names only. They do not protect secrets in the event body, literal header values or URL.

Pi sets `Content-Type: application/json` and `Accept: application/json, text/plain, */*`. The hook can override these headers and `Host`. Pi sends no `User-Agent` by default. Claude Code sent `axios/1.15.2` in the [probe](research/claude-http-hooks.md#request-and-timing). Pi removes carriage returns and line feeds from values, ignores declared `Content-Length` and `Transfer-Encoding` and calculates the body length in bytes. Invalid headers or a malformed `allowedEnvVars` stop the request.

| Variable                    | Effect on HTTP hooks                                                                                                                                                                                       |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `HTTP_PROXY`, `HTTPS_PROXY` | Node uses the proxy for the corresponding protocol. Lowercase forms also work. The proxy resolves the target without Pi's direct address checks. A failed proxy request gets no direct retry.              |
| `NO_PROXY`                  | Matching destinations go direct and face the address checks. `no_proxy` also works. Pi always connects directly to `localhost` and loopback literals.                                                      |
| `NODE_EXTRA_CA_CERTS`       | Set this to the path of a PEM file with extra trusted certificates before starting Pi. Node reads it at startup. TLS still verifies the destination name from the URL even with a different `Host` header. |

The URL list applies before proxy selection. See [which requests can leave Pi](hooks-compatibility.md#which-requests-can-leave-pi) for the risks of a proxy and URL credentials (D-RG11-02, D-RG11-04, D-RG11-05).

### MCP config substitution

Substitution follows Claude Code's rule. It covers five fields only: the `command`, `args` and `env` values of a stdio server, and the `url` and `headers` values of a remote server (AVAR-01). Every other field, the `oauth` values, the `env` values under `CLAUDE_PLUGIN_ROOT` and `CLAUDE_PLUGIN_DATA`, and all object keys stay literal.

| Variable                | Claude Code | Pi  | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------- | ----------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `${CLAUDE_PLUGIN_ROOT}` | ✓           | ✓   | Substituted in the five fields at stage time (MENV-01).                                                                                                                                                                                                                                                                                                                                                                                                            |
| `${CLAUDE_PLUGIN_DATA}` | ✓           | ✓   | Substituted in the five fields at stage time.                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `${CLAUDE_PROJECT_DIR}` | ✓           | ⚠   | Substituted at stage time for project-scope installs. A user-scope entry keeps the reference, and pi-mcp-adapter expands it from Pi's process when it starts the server (AVAR-01). See "`CLAUDE_PROJECT_DIR` at user scope".                                                                                                                                                                                                                                       |
| `${user_config.KEY}`    | ✓           | ✓   | Filled in the five fields with the value that you saved, or else the default. Under pi-mcp-adapter, the entry holds a reference to a pi-only process variable and no value. Under Pi's built-in MCP, the value is filled in memory at each registration (D-PG10-11, D-PG10-12). See [Plugin options](mcp-compatibility.md#plugin-options). A secret takes another way (D-PO5-01). See [Servers that use a secret](mcp-compatibility.md#servers-that-use-a-secret). |
| `${VAR:-default}`       | ✓           | ✓   | Kept for pi-mcp-adapter, which uses the value of `VAR` when it starts the server, or the default if `VAR` is not set (D-CF1-13). Some defaults resolve at install instead; see [Other variables](mcp-compatibility.md#other-variables).                                                                                                                                                                                                                            |
| `${VAR}`                | ✓           | ✓   | Kept for pi-mcp-adapter, which expands it from Pi's process when it starts the server. The install warns if `VAR` is not set (AVAR-04).                                                                                                                                                                                                                                                                                                                            |

pi-mcp-adapter knows more syntax than Claude Code, so the install escapes that syntax in literal text. See [Syntax that only pi-mcp-adapter knows](mcp-compatibility.md#syntax-that-only-pi-mcp-adapter-knows).

### Remote MCP header commands

At session registration the [header helper](mcp-compatibility.md#dynamic-headers) gets `CLAUDE_PLUGIN_ROOT`, `CLAUDE_CODE_MCP_SERVER_NAME` (such as `plugin:demo:web`) and `CLAUDE_CODE_MCP_SERVER_URL`. Credential variables are removed and matching values in the address are replaced with `REDACTED`. The headers stay in memory until reload.

### MCP spawn env

Env injection targets stdio-shaped entries (those with a string `command`) only; url/http/sse entries never gain a synthesized env. Injected defaults come first and the declared env spreads over them, so plugin-declared keys win. The session vars are not written into config -- they are inherited from Pi's live `process.env` at spawn.

| Variable                                        | Claude Code | Pi  | Notes                                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------- | ----------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `CLAUDE_PLUGIN_ROOT`                            | ✓           | ✓   | Injected into each stdio server's `env`; plugin-declared keys win (MENV-02).                                                                                                                                                                                                                                                                                       |
| `CLAUDE_PLUGIN_DATA`                            | ✓           | ✓   | Injected into each stdio server's `env`.                                                                                                                                                                                                                                                                                                                           |
| `CLAUDE_PROJECT_DIR`                            | ✓           | ✓   | Not injected into the `env` map at any scope. Inherited from Pi's process, where this extension sets it at load and at every `session_start` (AVAR-01). See "MCP runtime env inheritance".                                                                                                                                                                         |
| `CLAUDECODE`                                    | ✓           | ✓   | Inherited from Pi's live `process.env` at spawn. See "MCP runtime env inheritance".                                                                                                                                                                                                                                                                                |
| `CLAUDE_CODE_SESSION_ID`                        | ✓           | ✓   | Inherited from `process.env`. See "MCP runtime env inheritance".                                                                                                                                                                                                                                                                                                   |
| `CLAUDE_SESSION_ID` (pi-only)                   | --          | ✓   | Inherited pi-only alias. See "MCP runtime env inheritance".                                                                                                                                                                                                                                                                                                        |
| `PATH` (plugin `bin` append)                    | ✗           | ✓   | Inherited from Pi's live `process.env` at spawn. See "MCP runtime env inheritance". Claude Code puts a plugin's `bin` on the `PATH` of the Bash and PowerShell tools only, read in its binary and not run, so its MCP servers do not get it. Pi's wider append is more than Claude Code does, a recorded divergence whose behavior change is deferred (D-PG11-10). |
| `PI_CLAUDE_MARKETPLACE_PATH` (pi-only)          | --          | ✓   | Inherited pi-only PATH ledger. See "MCP runtime env inheritance".                                                                                                                                                                                                                                                                                                  |
| `PI_CLAUDE_MARKETPLACE_OPTIONS` (pi-only)       | --          | ✓   | Inherited pi-only option ledger. See "Pi-only plugin option variables".                                                                                                                                                                                                                                                                                            |
| `PI_CLAUDE_MARKETPLACE_OPTION_<hash>` (pi-only) | --          | ✓   | Inherited from Pi's process. Under pi-mcp-adapter, an entry that names a plugin option references it (D-PG10-11). A secret has no such variable. See "Pi-only plugin option variables".                                                                                                                                                                            |
| `PI_CLAUDE_MARKETPLACE_EMPTY` (pi-only)         | --          | ✓   | Inherited from Pi's process. It must stay set, because the written entries reference it (AVAR-03). See "Reserved `PI_CLAUDE_MARKETPLACE_EMPTY`".                                                                                                                                                                                                                   |
| `AI_AGENT`                                      | ✓           | ✓   | Inherited from Pi's process, with no spawn-order caveat. See [`AI_AGENT`](#ai_agent).                                                                                                                                                                                                                                                                              |

## Divergences and documented absences

The sections below describe where the delivery differs from Claude Code, by a project decision or because a part is not built or not decided yet. Each is the single citable home for a caveat that the overview matrix and per-surface tables mark with a footnote -- the caveat text is not duplicated elsewhere.

### Inherited variables that hooks and `!` commands do not get

A command hook and a `!` command of a skill or command inherit the environment of Pi. As in Claude Code, they do not get these variables (D-CPL4-08):

- Every variable whose name begins with `OTEL_`, in any letter case. The headers of the telemetry exporter can hold a key.
- `CLAUDE_CODE_OAUTH_TOKEN`, `CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR`, `CLAUDE_CODE_API_KEY_FILE_DESCRIPTOR`, `CLAUDE_CODE_WEBSOCKET_AUTH_FILE_DESCRIPTOR`, `CCR_AGENT_PROXY_TOKEN_FILE_DESCRIPTOR`, and `CLAUDE_TRUSTED_DEVICE_TOKEN`. Each holds a login token, or the number of an open file that holds a secret. On Windows, the letter case of these names does not matter.

`withoutRemovedVariables` (`shared/subprocess-env.ts`) leaves them out of the environment of the new process. Pi's own environment does not change, so Pi's Bash tool and the programs that the model starts with it still get all of them. Not built yet (`hook.behavior.removed-telemetry-and-token-variables`).

Every other inherited variable reaches a hook and a `!` command. When Pi runs inside a Claude Code session, that includes the other `CLAUDE_CODE_*` and `ANTHROPIC_*` variables, such as `ANTHROPIC_API_KEY`, which Claude Code passes on too. It also includes `ANTHROPIC_OAUTH_TOKEN`, a login token that Pi reads and Claude Code does not know. A script of a plugin can read each of them. The headers of an HTTP hook and the `url` and `headers` of a remote MCP server get neither of these two. For an inherited session id, the threat is accepted (code-review finding WR-02; T-91-01 / AR-91-01), because the id is an internal identifier and not a credential.

`CLAUDE_CODE_SESSION_ATTENDED` is one of the variables that pass through. The extension never sets it, and a value that Pi inherited reaches every command hook unchanged (D-RG1-01). Claude Code 2.1.346 documents no contract for it.

### Hook variables that Bash tool commands do not get

Claude Code sets `CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, and `CLAUDE_EFFORT` in the commands of its Bash tool and in hook commands. This extension sets them in hook commands only, in the env that `prepareHookEnv` builds for each run. It does not put them on `process.env` (D-RG1-03).

The three variables in Bash tool commands are not built yet (`hook.behavior.bash-tool-gets-the-session-variables`). An extension can set a variable for one command, because it can change the command at the `tool_call` event or register a bash tool with a `spawnHook`. A value on `process.env` is no way to do it. Pi's bash tool takes the env of each command from there, but MCP servers and every other child of Pi also inherit it. Claude Code does not give `CLAUDE_CODE_CHILD_SESSION` to stdio MCP servers. So a value on `process.env` would reach more processes than Claude Code reaches, and the extension does not set one. A command that the model runs with Pi's bash tool therefore has none of the three variables.

### Pi-only `PI_CLAUDE_MARKETPLACE_PATH` PATH ledger

`PI_CLAUDE_MARKETPLACE_PATH` records exactly the plugin `bin` dirs the extension appended to `PATH`. It is an env var rather than module state because module top-level is re-evaluated fresh on `/reload` while `process.env` persists in-process -- the ledger must survive a reload so that a recompute removes only the entries it previously added and never a system or Pi entry (PENV-01, D-90-01). It is visible to child processes; a documented pi-only bookkeeping var with no upstream equivalent.

A plugin's `bin` joins `PATH` only when the path holds none of `:`, `"`, `'`, `$`, a backquote, a backslash, a newline, or a carriage return, and `stat`, which follows a symbolic link, reports a directory. On Windows, the character check does not run. A `stat` failure with `ENOENT` or `ENOTDIR` drops the path, and any other `stat` failure keeps it (D-PG10-03, D-PG10-22). This is the rule of Claude Code, read in its binary and not run, except that Claude Code also stops a `stat` after 2 seconds and keeps the path. The check runs at each load. So a `bin` folder created later joins at the next `/reload`, and a removed one leaves at the next `/reload`, as Claude Code needs `/reload-plugins`. With `PI_CLAUDE_MARKETPLACE_DEBUG=1`, the debug log names each dropped path and its cause.

A project-scope plugin's `bin` joins only when Pi trusts the project at the load. When Pi's answer is "not trusted", the load does not read the project's `state.json` for `PATH`, and the ledger removes the project entries that an earlier load appended (D-PG10-02). Pi trusts some projects without asking, so this gate applies only when Pi's answer is "not trusted" (D-PG10-01, D-LOC-01). The scenarios in `features/plugin/executables.feature` cover a trusted project and a project that the user marked "Do not trust".

### Pi-only plugin option variables

The extension sets one pi-only variable on Pi's process for each option of an enabled plugin, so that a pi-mcp-adapter entry can reference an option and hold no value (D-PG10-11, D-PG10-23). A [secret](#secrets) has no such variable, because every child of Pi inherits these variables (D-PO4-04, `features/plugin/secrets.feature`). A server gets a secret through a command in its entry or through a registration in memory. See [Servers that use a secret](mcp-compatibility.md#servers-that-use-a-secret). The name is `PI_CLAUDE_MARKETPLACE_OPTION_` and the first 16 hex digits of a SHA-256 hash of the scope, the marketplace, the plugin, and the option key. So two plugins with the same key never share a variable. For example, the option `mode` of the user-scope plugin `demo` from `fixtures` is `PI_CLAUDE_MARKETPLACE_OPTION_8327543a562fe281`. The value is the one that you saved, or else the option's default, or else the empty string for an option that is not required (D-PO1-05). An option has no variable while it has no usable value.

A variable name inside the value is filled from Pi's environment one time, as Claude Code does for an MCP server. If `LEVEL` is `high`, the saved value `a-${LEVEL}` gives `a-high`. `${LEVEL:-low}` gives `low` when `LEVEL` is not set. `${LEVEL}` alone stays as written when `LEVEL` is not set, and no message says so. Two kinds of name are not filled from the environment:

- A name that starts with `CLAUDE_` or `PI_CLAUDE_MARKETPLACE_`, and `user_config.KEY`, stay as written. So a value cannot read an option of another plugin.
- The name of a [withheld credential](mcp-compatibility.md#withheld-credentials) that is set gives an empty text. One variable serves every field of the plugin's servers, so a name on either deny-list is withheld in all fields.

The plugin's own text has the same limit. A server field that names a variable starting with `PI_CLAUDE_MARKETPLACE_OPTION_`, in any letter case, keeps the text as written, and the header of an HTTP hook gets an empty text for it, also when `allowedEnvVars` lists it. So a plugin cannot send an option of another plugin to its server or its URL (D-PO1-05). A program that a plugin starts can still read these variables, because it inherits Pi's environment.

`features/mcp-server/saved-options.feature` and `features/hook/http-settings.feature` prove these rules.

The value is escaped with the split token of "Reserved `PI_CLAUDE_MARKETPLACE_EMPTY`", so pi-mcp-adapter does not expand `$env:` or `{env:` text in it a second time. A value that ends in the start of such text, such as `{env`, also gets the token at its end, so the text after it cannot complete it. For most values, the escaped text is the value itself. A child that reads the variable directly gets the escaped text.

`PI_CLAUDE_MARKETPLACE_OPTIONS` records the names that the extension set, as comma-separated `<scope>:<name>` entries, user scope first. Each apply removes the recorded names that it does not set again, and deletes the ledger when no name is left. An entry that is not `user:` or `project:` and an owned name is ignored, so a changed ledger cannot remove another variable. Like the `PATH` ledger, it lives in `process.env`, so it survives `/reload`.

The extension applies the variables at these points:

- When the extension starts, it sets the user scope.
- When a session ends, it sets both scopes, so that the next session finds the new values. It does nothing when Pi quits (D-PO1-06).
- When a session starts, it sets both scopes again (D-PO1-06).
- At each load (startup and `/reload`), it sets both scopes.
- After each `/claude:plugin` command, it sets both scopes with the last trust answer. So an install or an uninstall changes the variables in the same session.

It sets the project scope only when Pi trusts the project. When Pi's answer is "not trusted", it does not read the project's `state.json`, and it removes the project-scope names (D-PG10-23).

An option can lose its value while Pi runs, for example when you save a text that does not fit. The variable then keeps its old value until the session ends, because pi-mcp-adapter can still start the server that references it (D-PO1-06, `features/mcp-server/saved-options.feature`). An option that becomes a secret is the exception. It loses its variable at the next of these points, also right after a command (D-PO4-04, `features/plugin/options.feature`).

If the `state.json` of a scope cannot be read, that scope keeps its variables. If a plugin's install record holds options that do not parse, the extension sets no variable for that plugin, and it holds back the plugin's servers that name an option (D-PG10-25). See [Options the install record cannot read](mcp-compatibility.md#options-the-install-record-cannot-read).

Bash, hooks, MCP servers, and every other child of Pi inherit both names. Claude Code gives Bash and other children no plugin option (from its documentation, not measured). This is a divergence, licensed as a project decision (D-PG10-11): an entry in `mcp-adapter.json` can take a value that is not in the file from the process environment. When pi-mcp-adapter loads before this extension, a project-scope server reads an unset variable at a fresh start of Pi. One `/reload` corrects it. See [When a changed value arrives](mcp-compatibility.md#when-a-changed-value-arrives) (D-PO1-06). The scenarios in `features/plugin/options.feature` cover the bash tool in a trusted project, a project that the user marked "Do not trust", and an uninstall.

### Pi-only `CLAUDE_SESSION_ID` alias

`CLAUDE_SESSION_ID` is a pi-only alias of the session id, set alongside `CLAUDE_CODE_SESSION_ID` and `CLAUDECODE` from the single shared producer (`claudeSessionEnvFor`). It is present in bash children and on both hook lanes, and carries the same value as `CLAUDE_CODE_SESSION_ID` within one dispatch, so the three stay internally consistent (SENV-03, D-91-02). No upstream equivalent exists. The `${CLAUDE_SESSION_ID}` token in skill and command content is a different thing: Claude Code fills it in when the user invokes a skill or command, and so does this extension (see "Skills content" and "Commands content").

### `CLAUDE_ENV_FILE` is exposed but not sourced

Claude Code's `CLAUDE_ENV_FILE` is a round-trip contract: a SessionStart hook writes shell lines, such as `export KEY=value`, to the file at `$CLAUDE_ENV_FILE`, and the host then runs that file before each later Bash command, so the command gets those vars. This extension implements only the exposure half. Both hook spawn lanes set `CLAUDE_ENV_FILE` on the SessionStart event (`prepareEnv` in `bridges/hooks/dispatch-exec.ts`, `prepareAsyncEnv` in `bridges/hooks/async-rewake/registry.ts`; path under `<dataRoot>/_shared/`, containment-guarded, D-60-06), and the `_shared/` dir is pre-created so a hook can write to it. But nothing in the extension reads, parses, or sources that file back: Pi's bash tool's only `PATH`-related mutation is prepending its managed bin dir (see "Bash children"), and no `session_start` step loads the file. A variable a SessionStart hook writes to `$CLAUDE_ENV_FILE` is therefore inert under Pi -- it never reaches the session or later bash children. The path is exposed for a hook that reads it directly. The other half is not built yet (`hook.env.CLAUDE_ENV_FILE`).

### MCP runtime env inheritance

When pi-mcp-adapter is loaded, it starts the plugin servers, and this section describes it. Otherwise Pi's built-in MCP starts them. See [MCP compatibility](mcp-compatibility.md#pis-built-in-mcp). The adapter's `resolveEnv` in `server-manager.ts` copies Pi's full live `process.env` into a stdio server's env, so the session vars set at `session_start` reach the server. It then resolves each declared `env` value through `resolveCommandSecretsRecord`, and the declared keys win over the inherited values. `resolveCommandSecret` (`utils.ts`) runs a value that starts with `!` as a shell command, turns a leading `!!` into a literal `!`, and interpolates any other value. An unset variable becomes the empty string. This extension never writes `literalEnv` or `inheritEnv`, so pi-mcp-adapter always interpolates `env` values and always copies Pi's environment. pi-mcp-adapter also interpolates `command`, `args`, `cwd` and `url`, resolves `headers` values like `env` values, and expands a leading `~` in `command` and `args`. The install writes each value so that this second expansion gives Claude Code's result (AVAR-03). It writes one kind of value with a single `!`: the command that prints a secret. See [The command in an entry](mcp-compatibility.md#the-command-in-an-entry). See [Syntax that only pi-mcp-adapter knows](mcp-compatibility.md#syntax-that-only-pi-mcp-adapter-knows). Claude Code's stdio MCP spawn env carries `CLAUDECODE=1`, `CLAUDE_CODE_SESSION_ID`, and `CLAUDE_PROJECT_DIR`, and Pi's servers get all three by inheritance. Two consequences follow from inheritance-at-spawn:

- **Spawn-order caveat.** A server spawned before the extension's session-start handler has run for that startup misses the session vars.
- **Session-switch staleness.** A server that keeps running across a session switch keeps its spawn-time env. The refreshed session id and a new `CLAUDE_PROJECT_DIR` do not reach a server that is already running. This half applies only to the session vars and `CLAUDE_PROJECT_DIR`. `PATH`, `PI_CLAUDE_MARKETPLACE_PATH` and `PI_CLAUDE_MARKETPLACE_EMPTY` do not change on a session switch, so only the spawn-order caveat applies to them.

### `CLAUDE_PROJECT_DIR` at user scope

Claude Code fills `${CLAUDE_PROJECT_DIR}` in skill, command and agent content at every scope. Install fills it in the content of a project-scope plugin. A user-scope skill or command keeps the reference in its staged file. The extension fills it with the working directory of the session when the user invokes the skill or command, when the model reads a staged `SKILL.md`, and when the model runs a command with `run_plugin_command` (D-PG10-16, which amends SUB-02). A user-scope agent body keeps the reference as written, because pi-subagents reads the agent file itself.

A user-scope MCP entry keeps `${CLAUDE_PROJECT_DIR}`. This extension sets `CLAUDE_PROJECT_DIR` on Pi's process to the working directory of the session, at load and at every `session_start`. pi-mcp-adapter expands the reference from there when it starts the server, so the server gets the current project, as in Claude Code (AVAR-01). The install does not report the variable as not set.

Bash children inherit the same value. Claude Code sets no `CLAUDE_PROJECT_DIR` for Bash, so this is a divergence, licensed as a project decision (AVAR-01). For the directory names that this extension does not export, see [The project directory at user scope](mcp-compatibility.md#the-project-directory-at-user-scope).

### Reserved `PI_CLAUDE_MARKETPLACE_EMPTY`

This extension sets `PI_CLAUDE_MARKETPLACE_EMPTY` to the empty string on Pi's process at load and at every `session_start` (AVAR-03). The MCP entries that it writes use a reference to this variable as a split token. pi-mcp-adapter expands the reference to nothing, so text such as `{env:NAME}` reaches the server unchanged. The variable must stay set, because pi-mcp-adapter refuses a server whose `url` references a variable that is not set. Bash children and hook children inherit it too. See [Syntax that only pi-mcp-adapter knows](mcp-compatibility.md#syntax-that-only-pi-mcp-adapter-knows).

### Pi-only `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS`

A skill or command can limit tools with `disallowed-tools` for the run that it starts. While such a run is open, this extension sets `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` on Pi's process to a JSON list of the run's rules, such as `["Write","Bash(rm *)"]`. It removes the variable when the run ends, when the next run starts, and at every `session_start` (D-RG5-07). A pi-subagents background child copies Pi's environment when it starts, so a background child that the run starts gets the run's limits. A foreground child gets none of them, and no child gets the run's effort. Do not set the variable yourself. Bash children, hook children, and MCP servers that start during the run inherit the variable too, and nothing reads it there.

Only a Pi that pi-subagents starts as a background child (`PI_SUBAGENT_CHILD=1`) reads the variable, once, when the extension loads. Any other Pi ignores it. The child refuses each tool that an inherited rule names, also when no skill runs in the child. A rule on a whole tool refuses the call before the hooks run, with `Error: No such tool available: <tool>. <tool> is disabled for this session, in subagents as well as here.` A rule with a pattern, such as `Bash(rm *)`, refuses with the same text as in the main session. When the value of `PI_CLAUDE_MARKETPLACE_RUN_SETTINGS` is longer than 65,536 bytes, is not JSON, or is not a list of strings, the child cannot read the limits, so it refuses every tool call with `The inherited tool limits cannot be read, so every tool call is refused.` The extension never writes a list longer than 65,536 bytes: it removes the variable instead. While that run lasts, each `Agent` call is refused, because its limits could not reach a background child.

### `AI_AGENT`

Pi sets `AI_AGENT=pi` on its own process at start, before any extension code runs. Bash children, both hook lanes and MCP servers inherit it. Because Pi sets it before anything spawns, it has no spawn-order caveat and no session-switch staleness. This extension neither sets nor reads it. Claude Code sets `AI_AGENT` for its subprocesses too, since 2.1.120, to name itself. Here the value names Pi.

### Withheld credentials

The install writes no environment value into `mcp-adapter.json`. Claude Code withholds some credentials from plugin servers, and this extension applies the same deny-list to the five fields that it expands (AVAR-05). The install never leaves a withheld reference for pi-mcp-adapter to expand, so a value set later does not reach the server through that field. The deny-list covers references in these fields only. A stdio server still inherits Pi's full process environment, so a credential set in Pi's environment reaches it by inheritance. See [Withheld credentials](mcp-compatibility.md#withheld-credentials).

### Plugin options

A plugin declares its options in `userConfig`. The value of an option is the one that you saved, or else its `default` (D-PO1-03).

In the terminal, run `/claude:plugin configure` to browse installed plugins by marketplace. Use Up and Down to select a plugin and Enter to edit it. If its options fill the screen, use Page Up and Page Down to see the rest. To open one plugin directly, use `/claude:plugin configure demo@fixtures` or choose `Configure options` in its details. Disabled plugins have the same controls (D-PBT-16). Page Up and Page Down scroll without moving the selection. When you edit a field or move to another one, the form brings the selection back into view (D-CPL19-02).

Each field shows a title and key, whether the option is required or optional and whether it is set or unset. Use Up and Down to see each field's description or the reason for an invalid value. Enter text directly, without quotes. Where arrows appear, use Left and Right to change a boolean or a fixed choice. Passing over a choice leaves it unchanged. Press Enter to advance. On the last field or on `Save`, Enter saves only your edits. If `Save` names an error, return to that field and correct it. Escape discards all edits.

For a secret, use a field marked `sensitive`. The form masks every character, even for a boolean or a choice. Type the replacement in full or leave the field blank to keep the saved secret (D-PBT-18). See [Secrets](#secrets) before you enter a token.

You can also give values on the command line. To set two options when you install `demo` from `fixtures`, use one `--config` per option (D-PO3-03).

```text
/claude:plugin install demo@fixtures --config mode=slow --config count=3
```

For an installed plugin, `configure` with `KEY=VALUE` pairs saves them without opening the form.

```text
/claude:plugin configure demo@fixtures mode=slow count=3
```

Both commands write these values under `pluginConfigs` in the `claude-plugins.json` of the user scope, usually `~/.pi/agent/claude-plugins.json`. You can also write them there by hand (D-PO1-01):

```json
{
  "pluginConfigs": {
    "demo@/home/me/marketplaces/fixtures": {
      "marketplace": "fixtures",
      "options": {
        "mode": "slow",
        "count": 3
      }
    }
  }
}
```

The key of an entry holds the name of the plugin and the source of its marketplace, which is the folder `/home/me/marketplaces/fixtures` here. The name in `marketplace` is information for you, and it changes nothing. For the other forms of the key, see [Whose values a plugin gets](#whose-values-a-plugin-gets-d-po-06).

There is one set of values for each plugin and source. When both scopes have the plugin from one source, the set serves both, so a project plugin gets the values of the user who runs Pi. Of the config files, only the user's `claude-plugins.json` counts. The extension never reads `pluginConfigs` from your `claude-plugins.local.json` or from the two files of a project, and it shows no message about it there. Claude Code ignores the project's files in the same way (`features/hook/options.feature`, `features/plugin/configure.feature`).

A changed value arrives at the next `/reload`, for the hooks, MCP servers, skills, commands, and agents of a plugin alike (D-PO1-06, D-PO2-01, D-PO2-05, `features/plugin/options.feature`). Until then, `configure` changes nothing in a skill, a command, or an agent (`features/skill/options.feature`). When you install, update, reinstall, or enable a plugin during a session, its skills, commands, and agents get the values of that moment (`features/skill/options.feature`, `features/agent/options.feature`). For MCP servers, see also [When a changed value arrives](mcp-compatibility.md#when-a-changed-value-arrives).

Do not write a secret into `claude-plugins.json`. You may share that file or keep it in a repository. The extension also writes the values of this file into the file of each agent that names the option. For a project-scope plugin, that file is in the project. See [Values in a shared project](agents-compatibility.md#values-in-a-shared-project). Secrets have a file of their own.

#### Whose values a plugin gets (D-PO-06)

A plugin gets the values and the secrets that you saved for a plugin of the same name from the same source. The name of the marketplace does not count. So a plugin from another source gets none of your values, also when its name and the name of its marketplace are the same (`features/hook/options.feature`, `features/skill/options.feature`, `features/mcp-server/saved-options.feature`). A marketplace that changes its name keeps the values of its plugins (`features/plugin/options.feature`).

The kind of the marketplace decides the form of the key (`test/domain/source-identity.test.ts`, `test/persistence/option-owner.test.ts`):

| Marketplace                                   | Key of the plugin `demo`                                |
| --------------------------------------------- | ------------------------------------------------------- |
| A repository on GitHub                        | `demo@github.com/acme/tools`                            |
| A folder                                      | `demo@/home/me/marketplaces/fixtures`                   |
| A catalog file at another place in a folder   | `demo@/home/me/marketplaces/fixtures/other.json`        |
| A repository on another host, over HTTPS      | `demo@https://git.example.com/acme/tools`               |
| A repository on another host, as `git@host:…` | `demo@git.example.com:acme/tools`                       |
| A catalog that a web address gives            | `demo@hosted:https://example.com/acme/marketplace.json` |
| A repository in a folder, as `file://`        | `demo@file:///home/me/repositories/tools.git`           |

- Every address of one GitHub repository gives one key, so `acme/tools`, the HTTPS address, and the SSH address share their values (`features/plugin/options.feature`).
- A folder and its file `.claude-plugin/marketplace.json` give one key (`features/plugin/options.feature`). So do a folder and a symbolic link to it.
- A branch, a tag, or a commit in the address does not count.
- A `.git` at the end of the address counts for a `file://` address (`features/plugin/options.feature`).
- On another host, `http` and `https` are two sources, and so are the HTTPS address and the SSH address of one repository.
- A copy of a folder and a second git worktree are other sources. When you move a marketplace to another folder or another address, save the values of its plugins again.
- The key holds no user name and no password of a web address. An SSH login other than `git` and a query after `?` count, but only a digest of them stands in the key, after a `#`.

The safe way to find a key is to save one option with `configure` and to look at the file. An entry with a key such as `demo@fixtures` gives no value and no secret, and no message says so (`features/plugin/options.feature`, `features/plugin/secrets.feature`). When a message speaks of the entry of `demo@fixtures`, it names the plugin and its marketplace, so look for the entry of `demo` with `"marketplace": "fixtures"`.

If both scopes have `demo@fixtures` from different sources, the overview shows a row for each scope. Choose the scope you want or open that installation in the browser. Each source keeps its own values. The form refuses to save if the source changes while you edit (`features/plugin/configure.feature`, `features/plugin/tui/configure.feature`).

A typed `configure` command with pairs cannot tell which source you mean, so it saves nothing. To give values on the command line, use `install` with `--scope` and `--config`. This also works for an installed plugin (`features/plugin/install-options.feature`).

```text
/claude:plugin install demo@fixtures --scope project --config mode=slow
```

#### Secrets

An option that its plugin marks as `sensitive` holds a secret. `install --config` and `configure` save it like any other option, but in the file `claude-plugins.secrets.json` of the user scope, usually `~/.pi/agent/claude-plugins.secrets.json` (D-PO4-01, D-PO4-03, `features/plugin/secrets.feature`, `features/plugin/install-options.feature`). One command can save both kinds of option. Before you type a secret, read [Where a typed secret can stay](#where-a-typed-secret-can-stay). The file has this form:

```json
{
  "pluginSecrets": {
    "demo@/home/me/marketplaces/fixtures": {
      "marketplace": "fixtures",
      "options": {
        "token": "the secret stands here"
      }
    }
  }
}
```

An entry has the same key and the same members as in `claude-plugins.json`. Every secret is a text there. The number 7 is `"7"`, and a boolean is `"true"` or `"false"`.

The file is plain text, and its mode is 0600, so other users of the machine cannot read it. Each time the extension writes the file, it sets this mode. It also reads a file with a wider mode, and then it changes nothing and says nothing (`features/hook/options.feature`). On Windows, this mode has no effect (not tested). When you sync or share your Pi folder, leave the file out. `reset` does not delete it. The extension never reads a file of this name in a project (`features/hook/options.feature`). If the file is a symbolic link, the extension reads the file behind it but does not write to it, so a save of a secret fails (`test/persistence/secrets-io.test.ts`).

The file protects a secret from other users of the machine only. A program that runs as you can read it, such as a command of the bash tool, a hook of another plugin, or an MCP server.

A secret belongs to the plugin and the source of its marketplace, as every saved value does. A plugin of the same name from another source gets none of your secrets, also when its marketplace has the same name (`features/plugin/secrets.feature`). For the rule and the forms of the key, see [Whose values a plugin gets](#whose-values-a-plugin-gets-d-po-06).

Only one value of an option counts (D-PO4-02, `features/hook/options.feature`):

- The value in `claude-plugins.secrets.json` comes first, also when it does not fit the option.
- A value of a sensitive option in `claude-plugins.json` is used too, and every part of the plugin treats it as a secret.
- An option is also secret if its value is in `claude-plugins.secrets.json`, even when the plugin does not mark it as sensitive. If you replace it in the form, the new value stays in that file.
- With typed `configure` pairs or `install --config`, the plugin's `sensitive` mark determines which file receives the value, even in an untrusted project. If either version from the same source marks the option as sensitive, Pi treats it as a secret (D-PO-07, `features/plugin/secrets.feature`).

The next save of an option writes the right file and takes the key out of the other one (`features/plugin/secrets.feature`). No load moves a value.

Before you enter a token, make sure that the field says `sensitive`. The plugin author can ask for a token without marking the field. If the mark is missing, do not enter a token. It can end up in `claude-plugins.json`, which you may share, and the plugin's skills, commands and agents can show it. In a project you do not trust, omit `--config` and inspect the fields in the form first.

These parts of the plugin get a secret (D-PO4-04):

- The plugin's own command hooks get it in plain text, as `CLAUDE_PLUGIN_OPTION_<KEY>` and in the reference of an exec-form hook. When a hook has the reference in `args`, the secret stands in the machine's list of processes while the hook runs. So a hook that reads the variable is safer.
- Skills, commands, and agents get `[sensitive option 'KEY' not available in skill content]` in its place (`features/skill/options.feature`, `features/agent/options.feature`).
- An MCP server gets a secret that it names in `command`, `args`, `env`, `url`, or `headers`, in plain text, under both MCP implementations (D-PO5-01, `features/mcp-server/secrets.feature`). A process that the server starts can read a secret in `env` too. A secret in `command` or `args` stands in the machine's list of processes while the server runs, as with Claude Code (D-PO5-01). So a server that reads the secret from its `env` is safer. Under pi-mcp-adapter, a server that names a secret in `command`, `args`, or `url` works differently in some points. See [Servers that use a secret](mcp-compatibility.md#servers-that-use-a-secret).

No result, message, or debug line of this extension shows a secret, and this extension writes it to no other file. Another program can still write a secret that an MCP server got to a file, for example to the log of pi-mcp-adapter. See [Where a secret can still be read](mcp-compatibility.md#where-a-secret-can-still-be-read). One scenario runs every command that names a plugin. Then it searches the files, Pi's environment, the debug log, and the session for the secret (D-PO4-05, `features/plugin/secrets.feature`). What a hook prints is the plugin's own text. If a hook prints its secret, the extension shows the text as it is, also in the debug log, and the text can reach the model and the session file.

An MCP server can also repeat a secret in its answer. In the result of an MCP tool, this extension replaces each saved secret of 8 or more characters with `[secret]` before the model, the hooks, and the session file get it (D-PO5-06, `features/mcp-server/tool-results.feature`). A shorter secret stays as it is. While `claude-plugins.secrets.json` exists and cannot be read, one sentence takes the place of each such result, because nobody can tell whether it holds a secret. Correct the file to see the results again. The output of a hook, the answer to an `mcp_tool` hook, and the results of other tools are not replaced. The same list names each place that can still show a secret.

#### Where a typed secret can stay

Use the masked form or [write the secret into the file by hand](#write-a-secret-by-hand) to keep it out of the command line. The form keeps its edits separate from Pi's command history. In the measured Pi session, Pi wrote the command line to no file and sent a line it did not recognize as a command to the model. No scenario proves these two observations (D-PO4-03).

A secret on a command line can stay in several places.

- In the terminal, the line stays on the screen and in the scrollback. The Up key shows it again until Pi ends. Pi writes the line to no file.
- With `pi -p`, the line is an argument of a program. Your shell can keep it in its history. While Pi runs, the argument stands in the machine's list of processes, where other programs can read it.
- When Pi does not take the line as a command, it sends the whole line to the model, value included, and saves it in the session file. This happens when the name of the command is mistyped, such as `/claude:plugn`, and when this extension is not loaded. In RPC mode, it also happens when a blank stands before the slash.
- Another Pi extension that reads the input of the terminal can read each key.
- If Pi is killed while it writes the file, a copy can stay beside it. Its name is `claude-plugins.secrets.json.` and a number, and its mode is 0600 too. You can delete it.

#### Write a secret by hand

1. Make the file with the right mode. These commands keep a file that is already there:

   ```bash
   touch ~/.pi/agent/claude-plugins.secrets.json
   chmod 600 ~/.pi/agent/claude-plugins.secrets.json
   ```

2. Find the key of the entry. The safe way is to use `configure` to save one option of the plugin that is not a secret, and to copy the key from the user's `claude-plugins.json`. If the plugin has only secrets, save a placeholder for one of them with `configure`. The entry then stands in `claude-plugins.secrets.json`, and you replace the placeholder in the next step. For the forms of the key, see [Whose values a plugin gets](#whose-values-a-plugin-gets-d-po-06).

3. Open the file in an editor, and add the entry in the form that [Secrets](#secrets) shows. You can leave out the member `marketplace`. Keep the entries of the other plugins, because the file holds the secrets of all of them. An empty file counts as a file that cannot be read, so write the whole form into a new file.

4. Run `/reload`.

If `PI_CODING_AGENT_DIR` names another folder, the file is in that folder.

#### Save values while you install

After a single interactive install by command or from a plugin's details, Pi opens the form only if a required option has no saved value and no default. Pi checks after it applies `--config`. If all options are optional, use `configure` when you want to edit them. A dependency alone cannot trigger the form.

When you run `enable` or choose `Enable plugin`, any unset option triggers the form, even an optional one with a default. Both install and enable show only unset options. Escape leaves the completed action and any saved `--config` values intact. Marked installs, Space on the Installed tab and noninteractive commands open no form (D-PBT-17).

`install --config` installs the plugin first, and then it saves the values (D-PO3-03, `features/plugin/install-options.feature`). A refused value does not stop the install. If one pair is refused, the command saves none of them, and the result says which option was refused and why. In this example, `mode` is not one of the texts that the plugin declares:

```text
Warning: A plugin operation needs attention.

● fixtures [user]
  ● demo v1.0.0 (installed) {invalid options}

--config was not applied, so no option value was saved. To save the values, run /claude:plugin configure demo@fixtures
KEY=VALUE.
mode must be one of: fast, slow
2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.

/reload to pick up changes
```

- The row says `{lock held}` when another process holds the lock of the user scope, and `{unreadable}` when the user's `claude-plugins.json` or `claude-plugins.secrets.json` cannot be read. The plugin is installed, and no value is saved.
- When a command saves a secret and another value, one of the two files can fail. The result then says `--config was applied in part.` It names the values that are saved and those that are not, and `configure` saves the rest (D-PO4-03). `configure` gives such a result too, and the same command completes the save after you repair the file (`features/plugin/secrets.feature`).
- For a plugin that is installed already, the row says so as before. The command saves the values too, and the number of options that are not set follows, with `--config` and without it (D-PO3-02).
- When the install fails for another reason, the command saves no value.
- Only `install` takes `--config`. Every other command refuses it and shows nothing that stands after it (`features/plugin/usage-errors.feature`, `features/marketplace/usage-errors.feature`).

Pi keeps the last lines that you typed in its input history while it runs. So someone who can use the open session can read a typed value there with the Up key. Pi writes that history to no file. This was measured in Pi, and no scenario proves it. For a secret, see [Where a typed secret can stay](#where-a-typed-secret-can-stay).

#### See which options are set

The terminal overview shows states without values. Select a plugin to see ordinary values in the editor. The read-only list in print, JSON and RPC modes also omits values. A plugin reference narrows the list to that plugin.

```text
/claude:plugin configure demo@fixtures
```

The text of the read-only list looks like this.

```text
● fixtures [user]
  ● demo
    ● url (required, set)
      Server URL
    ● depth (optional, set) {invalid}
      Depth
      depth: It takes a number between 1 and 5.
    ● token (required, sensitive, not set)
      API token
```

- `set` means that you saved a value that fits. The word `sensitive` stands only for an option that the plugin marks, so an option that is a secret only through its file reads as any other option.
- `not set` means that you saved no value, or an empty text for an option that can take one. An option with a default is `not set` until you save a value, and the plugin uses the default.
- `set` with `{invalid}` means that a saved value fails validation. The reason appears below the title. See [When a value cannot be used](#when-a-value-cannot-be-used).

The list never shows a saved value or a default. It changes nothing, and it works for a disabled plugin too. When a file with saved values cannot be read, each option that waits for that file shows the reason in place of its state, such as `claude-plugins.secrets.json cannot be read`. The last lines then name the file to correct. When no option waits for the file, the last line says to correct the file first and then to set values, because `configure` saves nothing until then (`features/plugin/options.feature`).

`info` shows the states on one line and uses `not usable` for an invalid value. It also works for a plugin that is not installed (D-PO3-06, `features/plugin/options.feature`):

```text
options: url (required, set), depth (optional, not set), token (required, sensitive, not set)
```

In the terminal, press Tab after `configure` to get the installed plugins that have options, and after the plugin to get its option names. Tab offers a sensitive option too. After the `=`, it offers nothing (D-PO3-07, D-PO4-03, `features/plugin/command-completion.feature`).

#### The values that an option takes

The last column holds for an option that is not sensitive. A [secret](#secrets) is always saved as a text.

| Option type               | What both commands take                                                                                   | What it saves          |
| ------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------- |
| `string`                  | Any text that is not empty.                                                                               | A JSON string          |
| `string` with `options`   | One of the declared texts, in the same letter case.                                                       | A JSON string          |
| `number`                  | A number inside `min` and `max`. Both limits count as inside. `0x10` and `1e3` are numbers too.           | A JSON number          |
| `boolean`                 | `true`, `1`, `yes`, `on`, or `false`, `0`, `no`, `off`, in any letter case.                               | `true` or `false`      |
| `directory`, `file`       | A path. The command does not look at the disk, and a `~` stays as typed.                                  | A JSON string          |
| any type, with `multiple` | One text. `tags=a,b` saves the one text `a,b`. To save a list, write a JSON array of texts into the file. | The type of the option |

For an option with `multiple`, the form shows the saved list as text with commas. If you edit another field, the list stays intact. If you replace the list in the form, Pi saves one string, even if it contains commas. To save a list, edit the JSON array in the user file.

Copies of the plugin from the same source share one value across scopes. When the two scopes hold versions that declare the option with different types, the command saves the text as you typed it if a JSON number or boolean would change it. For `v=3.10`, a number in one scope and a text in the other, it saves `"3.10"` (`features/plugin/configure.feature`).

Both commands remove blanks at the ends of a value. They refuse an empty value, a value with a line end, a value with more than 65,536 characters, and a value that is too long for the environment variable of its option (`features/plugin/configure.feature`). For the last limit, see [When a value cannot be used](#when-a-value-cannot-be-used).

- To type a value with a blank, put quotes around it: `title='two words'`.
- In a command, use the other kind of quotes around a value that contains a quote, as in `name="O'Brien"`. Quotes must enclose a whole value or a whole pair. For text that contains both kinds of quotes, use the form or edit the file (`features/plugin/configure.feature`).
- To remove a saved value, delete its key by hand from the file that holds it. An empty value does not remove it: both commands refuse one, and the message names each file that holds a value of the option (`features/plugin/secrets.feature`).
- If you name one key two times, the last pair counts.
- If one pair is refused, the command saves none of them.

#### What each part of a plugin gets

A part gets the value as text: `3.5`, `true`, or the items of a list joined with commas.

- Hooks get the saved value or the default as `CLAUDE_PLUGIN_OPTION_<KEY>`, on both lanes (D-PG10-10, D-PO1-04). An exec-form hook gets `${user_config.KEY}` filled in `command` and in each `args` element. A shell-form hook that names `${user_config.` does not run. The hooks in a skill's frontmatter get no option. See [Placeholders in `command` and `args`](hooks-compatibility.md#placeholders-in-command-and-args).
- MCP servers get the saved value or the default in the five fields that take variables (D-PO1-05). In each of these fields, a server gets a secret too (D-PO5-01, `features/mcp-server/secrets.feature`). See [Plugin options](mcp-compatibility.md#plugin-options).
- Skills, commands, and agents get the saved value or the default where their text holds `${user_config.KEY}` (D-PO2-01, D-PO2-05). The value is plain text: nothing in it expands, and no command in it runs (D-PO2-02). For a skill and a command, see [Typed arguments and variables](skills-commands-compatibility.md#typed-arguments-and-variables), also for the one place where a shell reads the value. For an agent, see [Option values](agents-compatibility.md#option-values).
  - A sensitive option gives `[sensitive option 'KEY' not available in skill content]`, also when it has a default (D-PG10-09). So does every option whose value stands in `claude-plugins.secrets.json` (D-PO4-04).
  - An optional option with no value stays as written (D-PG10-08). A required option with no value stops a skill or a command. See [When an option is not set](#when-an-option-is-not-set).
  - No frontmatter field takes a value (D-PO2-06).
- Workflow scripts get no value.

A plugin that declares no `userConfig` keeps every `${user_config.KEY}` in content and in MCP fields as written, as in Claude Code. A hook that names one gets a value only if you saved one for that key by hand. Otherwise it fails, as in Claude Code (D-PG10-21).

Release 0.24.0 wrote the default into the files of skills, commands, and agents as text, so a saved value does not reach the files that it installed. Run `/claude:plugin reinstall <plugin>@<marketplace> --keep-data` once for each such plugin, and then `/reload` (D-PO2-08, `features/skill/options.feature`). An `update` that installs a new version does the same. The reinstall also adds the MCP servers that the release left out (D-PO1-05).

An earlier release installed a plugin with a `required` option and no value only with `--partial`. If that was the only reason, the plugin now shows as fully installed. You need no step for this (D-PO3-01, `features/plugin/options.feature`).

#### When an option is not set

A plugin installs without `--partial` when its options are not set (D-PO3-01). The result of the install says how many options are not set, and how many of those are required (D-PO3-02, `features/plugin/options.feature`):

```text
2 userConfig options not yet set (1 required) -- run /claude:plugin configure demo@fixtures KEY=VALUE.
```

The number includes options with no saved value, even if they have a default, and options whose saved value is invalid or unreadable. It counts the plugin that you named and not its dependencies. Only `install` shows this line. A load gives no warning for an option that is not set.

An option has no value when you saved none and the plugin declares no default. Some parts of the plugin then wait for a value, and the others work. The table says what each part does when it names such an option (D-PO3-04):

| Part of the plugin   | The option is `required`                     | The option is optional                                                                                     |
| -------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A hook               | The hook does not start.                     | With `${user_config.KEY}`, the hook does not start. With the variable name alone, it runs without a value. |
| An MCP server        | The server is held back.                     | The server gets an empty text.                                                                             |
| A skill or a command | It does not start.                           | It starts, and the reference stays as written.                                                             |
| An agent             | It runs, and the reference stays as written. | It runs, and the reference stays as written.                                                               |

A hook, a skill, or a command that does not start gives this message, and the model gets it when the model started the skill or command:

```text
Plugin option "token" isn't set. Run /claude:plugin configure demo@fixtures KEY=VALUE to save a new value, and then run /reload.
```

After you save the value and run `/reload`, all parts of the plugin work with it. `features/plugin/options.feature` follows one plugin from the install to that point. For the details of each part, see:

- [Placeholders in `command` and `args`](hooks-compatibility.md#placeholders-in-command-and-args) for hooks. A guard that does not start blocks nothing, so set its options first.
- [Servers that wait for an option](mcp-compatibility.md#servers-that-wait-for-an-option) for MCP servers.
- [When an option is not set](skills-commands-compatibility.md#when-an-option-is-not-set) for skills and commands.
- [When an option has no usable value](agents-compatibility.md#when-an-option-has-no-usable-value) for agents.

For a text without declared choices, a directory, or a file, an empty text that you wrote into the file by hand counts as `not set`, but it refuses nothing. Each part gets the empty text (`features/plugin/options.feature`, `features/hook/options.feature`). For a number, a boolean, or a declared choice, an empty text does not fit. See [When a value cannot be used](#when-a-value-cannot-be-used).

For a sensitive option, the table holds for hooks. An MCP server that names a `required` one is held back, and it runs after you save the secret and run `/reload` (D-PO5-01, `features/mcp-server/secrets.feature`). A skill, a command, or an agent gets the fixed text for sensitive options and waits for nothing (`features/hook/options.feature`, `features/skill/options.feature`).

#### When a value cannot be used

The extension refuses an option in three cases (D-PO1-02, D-PO1-03, D-PO1-05, D-PO4-02):

- The saved value does not fit the option, for example `"many"` for a number. A value in `claude-plugins.secrets.json` must be a text, so `7` without quotes does not fit there.
- The saved values cannot be read, for example because a file is not valid JSON, or because `pluginConfigs` or `pluginSecrets` is not an object. A fault in the user's `claude-plugins.json` refuses every option of the plugin that has no value in `claude-plugins.secrets.json`, also one that has only a default. A fault in `claude-plugins.secrets.json` refuses only the sensitive options without a value in `claude-plugins.json`. Every other option then uses its value in `claude-plugins.json`, or its default (`features/hook/options.feature`).
- The saved value or the default is too long for an environment variable. The limit is 131,072 bytes for the name, the `=`, the value, and the null byte at the end. This is the limit of Linux, and the extension uses it on every platform. A longer variable in Pi's environment stops every program that Pi starts. The limit also holds for skills, commands, and agents, which need no variable, because one rule serves every part of a plugin.

The default never takes the place of a refused value. What happens depends on the part of the plugin that names the option:

- A hook does not start (`features/hook/options.feature`).
- An MCP server is held back (`features/mcp-server/saved-options.feature`).
- A skill or a command does not start. You get the reason, or the model gets it as an error, and it names the option (D-PO2-07, `features/skill/options.feature`, `features/slash-command/options.feature`, `features/skill/model-reads.feature`, `features/slash-command/model-runs.feature`).
- An agent keeps the reference in its text and still runs, because nothing in Pi lets this extension stop it (D-PO2-07, `features/agent/options.feature`).

A sensitive option never stops a skill or a command, because they get the fixed text. The parts that do not name the option work.

You can see the reason in three places (D-PO1-08, `features/plugin/options.feature`):

- Each load shows a warning row for the enabled plugin, with a cause for each refused option.
- `list` shows `{invalid options}` or `{unreadable}` on the plugin's row, also when the plugin is disabled.
- `info` shows the same reason and names each refused option.

Both commands refuse a value of the last case too, because a text under its limit of 65,536 characters can be longer than 131,072 bytes. A value that you write into the file by hand can still be too long, and so can a declared default. A saved value can also grow when the variable names in it are filled for MCP servers. The commands accept such a value, and the servers that name the option do not start (`features/mcp-server/saved-options.feature`). A value that is too long only after the fill holds back the MCP servers alone, so only the message about the server says it. The extension does not limit the size of all variables together.

`{invalid options}` means that a saved value does not fit or is too long. Save another one with `configure`, and then run `/reload`. This holds for a sensitive option too. `configure` cannot save a key that the plugin does not declare, so change or delete the value of such a key in the file that holds it. Its value is refused only when it is too long. `{unreadable}` means that one of the two files, or the plugin's entry in it, cannot be read, and the cause names the file. Correct that file by hand. Until then, `configure` and `install --config` save no option of the plugin, and they leave both files as they are (D-PO4-01, `features/plugin/secrets.feature`). Each message that names `configure` then says to correct the file first (D-PO4-02, `features/plugin/options.feature`). A damaged install record shows `{unreadable}` too, with its own cause and remedy. See [Options the install record cannot read](mcp-compatibility.md#options-the-install-record-cannot-read).

No message of this extension repeats a value that you typed or saved (D-PO1-09). The messages name the option and its rule. If you type a secret and forget the option name before it, the message says `This plugin has no option with a name that you typed.` and lists the names of the options (`features/plugin/configure.feature`). It repeats a name only when it is the name of an option in another letter case.

#### Saved options after an uninstall

An uninstall keeps the saved options and the secrets of the plugin (D-PO-05, `features/plugin/uninstall.feature`, `features/plugin/prune.feature`, `features/marketplace/remove.feature`). They stay in the user's `claude-plugins.json` and `claude-plugins.secrets.json`, because another project can still use them. This holds for `uninstall`, `prune`, and `marketplace remove` in both scopes, also when no installation of the plugin is left. The flags `--prune` and `--keep-data` change nothing here.

When you install the same plugin from the same source again and run `/reload`, the plugin uses the saved options and the secrets again, also when its marketplace has another name now (`features/plugin/options.feature`). The result of an uninstall does not mention them.

`update`, `reinstall`, `disable`, `enable`, `import`, `autoapply`, `apply`, and `reset` keep the options and the secrets too (D-PO4-07, `features/plugin/secrets.feature`). An update that drops an option keeps its value under the old key.

No command deletes the saved values of a plugin, so a secret stays in its file as plain text until you remove it. To remove the values of `demo@fixtures` by hand, where `fixtures` is the folder `/home/me/marketplaces/fixtures`, delete these two entries:

- `"demo@/home/me/marketplaces/fixtures"` under `"pluginConfigs"` in the user's `claude-plugins.json`
- `"demo@/home/me/marketplaces/fixtures"` under `"pluginSecrets"` in the user's `claude-plugins.secrets.json`

Keep the entries of the other plugins. Then run `/reload`.

#### Differences from Claude Code

This list holds each difference in how you save options and in what the parts of a plugin get from them, with its reason. The behavior of Claude Code was measured, except where an item says otherwise. The runs are in [Claude Code plugin options](research/claude-plugin-options.md) and [Claude Code plugin options form](research/claude-plugin-options-form.md). The differences that concern only MCP servers are in [Divergences and documented absences](mcp-compatibility.md#divergences-and-documented-absences).

- In Claude Code, `/plugin configure` opens the Installed tab. Pi groups plugins with options by marketplace. For direct access, Pi requires the full `<plugin>@<marketplace>` reference. Pi accepts `KEY=VALUE` pairs to save without opening the form. Claude Code ignores those pairs in a session (D-PBT-16).
- Claude Code shows the last characters of a secret as you type and can show a sensitive boolean. Pi masks the entire replacement and keeps untouched fields unchanged (D-PBT-18).
- After a save, Claude Code reloads its plugins. For an enabled plugin in Pi, run `/reload` to use the new values (D-PO1-06).
- Claude Code finds the saved options and the secrets of a plugin by `<plugin>@<marketplace>`. This extension finds both by the plugin and the source of its marketplace, in both files. An entry with a key of Claude Code's form gives no value and no secret here, and no message says so. Reason: a project decision (D-PO-06).
- In the file of Claude Code, the secrets stand directly in the entry of the plugin. Here they stand in its member `options`, as in `claude-plugins.json`. Reason: a project decision (D-PO5-07).
- Claude Code uses a saved value that does not fit as it is, except for a declared choice in an MCP server. This extension refuses it and says why. A skill or command that names the option does not start, and an agent keeps the reference and still runs. Reason: a project decision (D-PO1-02, D-PO2-07).
- One malformed entry of `pluginConfigs` makes Claude Code ignore the user's whole settings file, so every plugin that the file enables is off. Here a malformed entry affects only the options of its own plugin. Reason: a project decision (D-PO1-01).
- Claude Code gives a hook saved values only. This extension gives a hook the declared default too, as `CLAUDE_PLUGIN_OPTION_<KEY>` and in the reference. This is more than Claude Code does. Reason: a project decision (D-PG10-19). In skills, commands, and agents, both programs use the default.
- Claude Code puts a backslash before the `!` of a command that a value holds, so the model reads `` \! `cmd` ``. This extension keeps the letters that you saved. In both programs, the command does not run. Reason: a project decision (D-PO2-02).
- When a command that the author wrote gets a value and fails, this extension does not show the output, because the output can repeat the value. What Claude Code shows there was not measured. Reason: a project decision (D-PO2-03).
- In both programs, a saved key that the plugin does not declare reaches its hooks. If the plugin declares any option, it also reaches the MCP servers, skills, commands, and agents. Here the key counts only when its name has the form of a declared key: ASCII letters, digits, and `_`, with no digit at the start. Claude Code also takes a key such as `a-b`. Reason: a project decision (D-PO1-02).
- In a shell, Claude Code's `claude plugin configure` prints the options, also as JSON with `--json`, and it saves values only from a JSON object on standard input, with `--values-stdin`. Use Pi's JSON mode for structured results and `KEY=VALUE` pairs for input. Do not pipe secrets into Pi. Pi puts standard input before the slash command, so the text can go to the model. Reason: a project decision (D-PO1-07).
- Claude Code limits a value to 65,536 characters. `configure` has this limit too, and it also refuses a value that the environment variable of its option cannot hold. Reason: a limit of the operating system (D-PO1-02).
- On Linux, Claude Code saves a secret in its credentials file, `.credentials.json`. On macOS, it uses the Keychain (from its documentation, not measured). This extension has a file of its own on every system, `claude-plugins.secrets.json`. Reason: Pi gives extensions no keychain, and the credentials file of Pi, `auth.json`, belongs to Pi (D-PO4-01).
- When the secrets file is not valid JSON, a save in Claude Code replaces it with a new file and says nothing. This extension saves nothing and leaves the file as it is. Reason: a project decision, because the file holds the secrets of every plugin (D-PO4-01).
- When the secrets file cannot be read, Claude Code says nothing at the start. This extension warns at each load about each enabled plugin that waits for the file. Reason: a project decision (D-PO4-02).
- Claude Code turns an entry of the secrets file that is not a text into one. This extension refuses the entry and says so. Reason: a project decision (D-PO4-02).
- A server whose `command`, `args`, or `url` names a secret has other tool names in Pi under pi-mcp-adapter, and each load connects it. In Claude Code, such a server works as any other one. Reason: a pi-mcp-adapter capability gap and a project decision (D-PO5-03, D-PO5-04). See [Servers that use a secret](mcp-compatibility.md#servers-that-use-a-secret).
- In the result of an MCP tool, a saved secret of 8 or more characters becomes `[secret]`. What Claude Code shows there was not measured. Reason: a project decision (D-PO5-06).
- Claude Code repeats a typed secret in some of its refusals. This extension repeats none. Reason: a project decision (D-PO4-05).
- When a value of `--config` holds a line end, Claude Code saves the text before it and says nothing. This extension refuses the value. Claude Code's `configure` can also save an empty text for an optional text option. Here both commands refuse an empty value in a pair. To clear a saved optional text, use the [terminal form](#plugin-options). Reason: a project decision (D-PO1-02).
- Claude Code names an option that the plugin does not declare. This extension says only that there is one, because the name can be a part of a secret. Reason: a project decision (D-PO1-09).
- Claude Code deletes the saved options and the secrets of a plugin with its last installation. This extension keeps them. Reason: a project decision, because Pi has no list of the projects that have the plugin (D-PO-05).
- A skill or a command that names a `required` option with no value does not start. Claude Code sends the reference to the model as text. Reason: a project decision (D-PO-03, D-PO3-04).
- A hook that names only the variable of a `required` option with no value does not start. Claude Code runs the hook without the variable. Reason: a project decision (D-PO3-04).
- The message about an option that is not set names `/claude:plugin configure`. Claude Code names `/plugin manage`. Reason: Pi has no such command (D-PO3-04).
- Claude Code shows `set` for an invalid saved value. Pi adds `{invalid}` and the reason. Pi also lists all installed plugins with options when you omit the plugin reference (D-PO7-01).
- After a refused pair, `install` still says how many options are not set. Claude Code leaves that line out. Reason: a project decision (D-PO3-02).
- Claude Code gives Bash no option of a plugin (from its documentation, not measured). Here Bash and every other child of Pi inherit the pi-only variables, which hold each option that is not a secret. Reason: a project decision (D-PG10-11). pi-mcp-adapter reads only its configuration file and the process environment. See [Pi-only plugin option variables](#pi-only-plugin-option-variables).
- Claude Code also takes options from `--settings`, which names a file or holds JSON text, and from managed settings. The part about managed settings comes from its documentation and was not measured. Here only the two files of the user scope count. Reason: a project decision (D-PO-01).
- This extension does not read the options and secrets that you saved in Claude Code, and `import` does not copy them. Save them again with `configure`. Reason: a project decision. This extension keeps its own records, and `import` copies only the marketplaces and plugins that Claude Code's settings declare.
- `/config` in Claude Code has a row for each option of an enabled plugin, except for sensitive options and lists. Pi's settings have no such rows. Reason: a Pi capability gap.
- Claude Code also has options for a bundled `.mcpb` server and for a channel (from its help and its documentation, not measured). This extension runs neither of these components, so it has no options for them. Reason: a project decision (D-CF6-01 for the bundle).

## Variables that control the background update

The sections above cover the variables that the extension delivers to plugin components. This section covers the variables that the extension reads itself, and the default autoupdate setting of each marketplace. The Claude Code ground truth is the Claude Code binary and its documentation.

### When the background update runs

In an interactive session, the extension updates plugins in the background, as Claude Code does. The background update arms on the first message that you send in a session. A message is a prompt that is not an extension command. Only the `tui` mode arms the background update, as Claude Code updates in its interactive mode only. The `rpc`, `print`, and `json` modes never arm it.

After the first message, the extension waits a random delay of up to ten minutes. Then it refreshes each marketplace whose autoupdate is on, project scope first, and it updates the plugins installed from that marketplace, as `/claude:plugin marketplace update` does. The background update uses stored git credentials only and never prompts.

The background update reads and changes the project scope only when Pi trusts the project, as Claude Code loads no project-scope plugin before you trust the workspace. In a project that Pi does not trust, it updates the user scope alone (D-LOC-01).

The background update runs once in each extension runtime. `/reload` and a new, resumed, or forked session start a new runtime, and the new runtime arms again on its own first message. Claude Code runs the update once in each process. Here it can run again after `/reload` and in each new session, because Pi loads the extension again. Not decided yet (`setting.key.autoUpdate`).

A `/claude:plugin` command, `/reload`, or a new, resumed, or forked session waits for the active background step. This can be a marketplace refresh or a plugin update. After 30 seconds, the extension starts to cancel that step's network transfer and keeps the command or session waiting until the step finishes. The canceled step fails cleanly, while changes completed earlier in the pass remain. The background update then stops for the rest of the runtime. Quitting Pi does not wait.

### Opt-out variables

The extension reads these variables when the background update arms. A truthy value is `1`, `true`, `yes`, or `on`, in any case, with the spaces around it removed.

| Variable                                              | Claude Code        | Pi rule                                                                                                                                                                                                                                           |
| ----------------------------------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DISABLE_UPDATES`                                     | Same name and rule | A truthy value turns the background update off.                                                                                                                                                                                                   |
| `DISABLE_AUTOUPDATER`                                 | Same name and rule | A truthy value turns the background update off.                                                                                                                                                                                                   |
| `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`            | Same name and rule | Any value that is not empty turns the background update off.                                                                                                                                                                                      |
| `FORCE_AUTOUPDATE_PLUGINS`                            | Same name and rule | A truthy value keeps the background update on, also when one of the three variables above turns it off.                                                                                                                                           |
| `PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` (pi-only) | --                 | A whole number of milliseconds from `0` to `2147483647` replaces the ten-minute maximum of the random delay. `0` runs the background update right after the first message. The extension ignores any other value and uses the ten-minute maximum. |

Claude Code reads `DISABLE_UPDATES` and `FORCE_AUTOUPDATE_PLUGINS` through its own boolean parser. The exact spellings that this parser accepts were not confirmed, so the extension applies the truthy rule above to them. The limit of `2147483647` is the longest delay that Node can schedule. A Pi-only delay variable exists so that a test or an operator does not have to wait up to ten minutes.

### Default autoupdate setting of a marketplace

Claude Code takes the first value that is set, in this order:

1. The `autoUpdate` value of the marketplace entry in `extraKnownMarketplaces`, in the Claude Code settings.
2. The `autoUpdate` value of the marketplace entry in `known_marketplaces.json`.
3. The default. The default is on for the official marketplace names of Claude Code, except `knowledge-work-plugins` and `first-party-plugins`. It is also on for the `claudeai` and `pluginDirectory` sources. It is off for all other marketplaces.

This extension takes the first value that is set, in this order:

1. The `autoupdate` value of the marketplace entry in the local configuration file of the scope (`claude-plugins.local.json`).
2. The `autoupdate` value of the marketplace entry in the base configuration file of the scope (`claude-plugins.json`).
3. The default of Claude Code for the marketplace name. The extension changes the name to lower case first, as Claude Code does. The default is on for the official marketplace names of Claude Code, except `knowledge-work-plugins` and `first-party-plugins`. It is off for all other marketplaces.

Pi has no claude.ai source and no plugin-directory source, so the default for those two sources does not apply here. `/claude:plugin bootstrap` writes no `autoupdate` value for `claude-plugins-official`, because the default already turns autoupdate on. `/claude:plugin marketplace autoupdate` and `/claude:plugin marketplace noautoupdate` set the value.

### Claude Code settings that the extension does not read

These Claude Code settings have no Pi meaning, or the extension keeps its own behavior:

- The `autoUpdates` setting in the global configuration of Claude Code. When it is `false`, Claude Code also turns the background update off. Pi has no Claude Code global configuration.
- `CLAUDE_CODE_AUTOUPDATER_DISABLED_BY_HOST`. A host that runs Claude Code sets it, and it also turns the background update off. Pi has no such host setting.
- The hidden toggle. Claude Code hides the auto-update toggle of `/plugin` when the background update is off. Here, `marketplace autoupdate` and `marketplace noautoupdate` stay available, because the value also selects the plugins that a manual `marketplace update` updates.

## Variable that sets the idle notification delay

The extension reads this variable itself, once, when it loads. It sets the delay of the `idle_prompt` notification, after which the `Notification` hooks run (see [Notification](hooks-compatibility.md#notification)).

| Variable                                                     | Claude Code | Pi rule                                                                                                                                                                                                               |
| ------------------------------------------------------------ | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PI_CLAUDE_MARKETPLACE_IDLE_NOTIFICATION_DELAY_MS` (pi-only) | --          | A whole number of milliseconds from `1` to `2147483647` replaces the 60-second delay of the `idle_prompt` notification. The extension ignores any other value, an empty value and `0` included, and waits 60 seconds. |

Claude Code reads its delay from the key `messageIdleNotifThresholdMs` of its global configuration file, which Pi does not have. The extension reads the variable from Pi's environment when it loads. `/reload` keeps that environment, so set the variable before you start Pi. A Pi-only delay variable exists so that a test or an operator does not have to wait 60 seconds, as `PI_CLAUDE_MARKETPLACE_AUTOUPDATE_DELAY_MS` does for the background update (D-RG9-04).

## Waiting for forked skills and commands

Set `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` before starting Pi to wait for every plugin skill or command with `context: fork`, even with `background: true`. The extension also accepts `true`, `yes` and `on`, ignoring case and surrounding spaces. Other values leave the usual fork rules in place. The setting leaves unrelated pi-subagents calls alone.

## Variable that sets the model of subagents

The extension reads this variable itself, each time a tool call starts an agent and each time a fork starts. It gives a model to a subagent when nothing else names one (D-CPL4-04).

| Variable                     | Claude Code        | Pi rule                                                                                                                                                                                                                                                  |
| ---------------------------- | ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE_CODE_SUBAGENT_MODEL` | Same name and rule | A word such as `haiku`, a full id such as `claude-opus-4-8`, or a `provider/id` of Pi names the model of the subagent. A model that is no Claude model needs its provider. An empty value, only spaces, and `inherit` in any letter case have no effect. |

A name selects the same model as in [a skill](skills-commands-compatibility.md#the-names). So `opus` gives the newest Opus that the provider of the conversation offers, also when the conversation runs on an older one. If that provider has no Opus, another provider with a key gets the prompt of the subagent.

The variable decides in these two cases:

- The model starts an agent of a plugin with the tool `subagent`, and neither the call nor the agent's file has a `model`. In a call with several tasks or a chain, this counts for each agent on its own.
- A skill or command with `context: fork` starts a child, and neither the skill nor its agent has a `model`. This holds for a fork with no `agent`, with `general-purpose`, with an agent that does not exist, and with a plugin agent without a `model`.

It does not decide in these cases:

- The call, the skill, or the agent's file has a `model`. The value `inherit` counts too: the subagent then runs on the model of the conversation.
- Your setting `subagents.agentOverrides` or `subagents.agentOverridesByProvider` names a model for the agent.
- The agent of the fork is `Explore` or `Plan`.
- A skill or command runs without a fork, or a prompt or agent hook runs.

The variable wins over `subagents.defaultModel` in Pi's settings. If you limit the models of subagents with `subagents.modelScope`, the variable gives only a model that your list allows.

If the model cannot run, the agent runs on the model of the conversation, and Pi shows one warning for each agent and value in a session (D-CPL4-05):

```text
The agent demo:reviewer runs on this session's model.
pi has no model named "no-such-model".
CLAUDE_CODE_SUBAGENT_MODEL names it.
```

In Claude Code, the variable reaches more subagents than here. These get no model from it (`env.var.CLAUDE_CODE_SUBAGENT_MODEL`):

- An agent that a workflow, `/run` of pi-subagents, or another extension starts, because pi-subagents and the workflow engine offer no documented way to set the model of such a start.
- An agent that no plugin installed, such as your own agents and those that come with pi-subagents. To give them a model, set `subagents.defaultModel` in Pi's settings.

An agent that you installed with an earlier release has no `model` in its file unless you used `--map-model` and its plugin names a Claude model. So the variable can decide for it although its plugin names a model. Run `/claude:plugin reinstall --keep-data`, then `/reload`.

Claude Code also takes the variable from `env` in its settings. Pi has no such key (`setting.key.env`), so set the variable before you start Pi. The value stays the same until you start Pi again.

## Variables that choose the GitHub transport

The extension reads this variable itself. It decides whether a GitHub clone or tag read uses SSH or HTTPS. A truthy value is `1`, `true`, `yes`, or `on`, in any case, with the spaces around it removed, as for the opt-out variables above. The Claude Code ground truth is the Claude Code binary.

| Variable                          | Claude Code        | Pi rule                                                                                                                                                                                                                                                                                                                     |
| --------------------------------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` | Same name and rule | A truthy value makes a GitHub `owner/repo` source, a git-subdir `owner/repo` shorthand, and every GitHub tag read use HTTPS. The extension runs no `ssh -T` probe and makes no SSH attempt. A source that you wrote as an SSH address, such as `git@github.com:owner/repo.git`, still clones and lists its tags as written. |

Without the variable, the extension follows Claude Code. A marketplace `owner/repo` source clones over SSH first only when the probe finds that your ssh signs in to github.com, and over HTTPS first otherwise. If that clone fails, the extension retries it over the other transport. A plugin `owner/repo` source clones over SSH. Off Windows, when the probe finds that your ssh is not set up for github.com and you have no ssh setting of your own, the plugin clones over HTTPS first and retries over SSH. On Windows, the plugin clones over SSH first, and the extension runs no probe. After an SSH key failure or a host key failure, it clones over HTTPS only when you have no ssh setting of your own, git does not rewrite the SSH address, and `ssh -G` shows a direct connection to github.com. If that HTTPS clone fails, it tries SSH once more. Tag reads use SSH. `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` also makes every GitHub address use HTTPS, with no probe.

The extension does not read `CLAUDE_CODE_REMOTE`. In Claude Code, it also makes every GitHub address use HTTPS, because a Claude Code remote session sends git through its own proxy. Pi has no such proxy, and the variable describes the session around Pi, not Pi (D-SG-24).

## Variable that names the folder of Claude Code

`/claude:plugin import` reads this variable itself, to find the user settings of Claude Code. The user settings are the files `settings.json` and `settings.local.json` in that folder. The project settings are always in `<cwd>/.claude/`.

| Variable            | Claude Code | Pi rule                                                                                                                                |
| ------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE_CONFIG_DIR` | ✓           | An absolute path replaces `~/.claude`. For any other value, an empty value included, the import reads `~/.claude` and shows a warning. |

Claude Code uses the folder for its sessions and its plugins too. Here nothing but the import reads the variable. Installed plugins stay in Pi's own folder, which `PI_CODING_AGENT_DIR` moves. Not decided yet (`env.var.CLAUDE_CONFIG_DIR`).

## Not delivered (out of scope)

The following Claude Code variables are recognized but not delivered by the extension. They are listed here so a reader finds the reason rather than silence; they are deliberately kept out of the overview matrix, which reflects delivered behavior.

- **`CLAUDE_CODE_ENTRYPOINT`** -- entrypoint semantics of a different host; Pi is not Claude Code and sets no host-identity var.
- **`CLAUDE_CODE_CHILD_SESSION`, `CLAUDE_PID`, `CLAUDE_EFFORT`** (the environment variables) -- hook commands get all three (see "Hooks"). Bash tool commands get none of them. Not built yet (`hook.behavior.bash-tool-gets-the-session-variables`). See "Hook variables that Bash tool commands do not get". MCP servers get none of them either. Claude Code also gives stdio MCP servers no `CLAUDE_CODE_CHILD_SESSION`. The `${CLAUDE_EFFORT}` token in skill and command content is filled in when the user invokes the skill or command (see "Skills content" and "Commands content").
- **`ANTHROPIC_DEFAULT_OPUS_MODEL`, `ANTHROPIC_DEFAULT_SONNET_MODEL`, `ANTHROPIC_DEFAULT_HAIKU_MODEL`, `ANTHROPIC_DEFAULT_FABLE_MODEL`, `CLAUDE_CODE_DISABLE_LEGACY_MODEL_REMAP`** -- in Claude Code, they change which model a name selects. Here a word selects the newest model of its family that the session's provider offers, and else that of another provider with a key. An id of Opus 4.0 or 4.1 selects another Opus only when the provider does not offer its own version. Not decided yet (`env.var.ANTHROPIC_DEFAULT_OPUS_MODEL` and its neighbors, `env.var.CLAUDE_CODE_DISABLE_LEGACY_MODEL_REMAP`).

One absence is recorded affirmatively rather than by silence:

- **`CLAUDE_CODE_REMOTE`** -- never set on hook spawns, because Pi runs locally. Not decided yet (`hook.env.CLAUDE_CODE_REMOTE`). The extension does not read it to choose the GitHub transport either (see "Variables that choose the GitHub transport").
