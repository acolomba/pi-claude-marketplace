# Requirements: Plugin Options

**Milestone:** plugin-options

**Defined:** 2026-12-26

A Claude plugin declares options in the `userConfig` field of its manifest.
Today only the declared defaults reach the plugin's components, because a user
has no way to set a value. This milestone lets a user set them, secrets
included. It closes BACKLOG USRCFG-01 and builds D-PO-01 to D-PO-03.

## Milestone Requirements

### Storage

- [x] **OPTST-01**: A value that a user sets for a non-sensitive option is saved in the user scope's `claude-plugins.json`, under the plugin and the source of its marketplace (OPTST-06), and it survives `/reload` and a restart of Pi.
- [x] **OPTST-02**: A value of a sensitive option is saved in a separate user-scope file that only the user can read (mode 0600). It is never written to `claude-plugins.json`, `state.json`, `mcp-adapter.json`, or staged content.
- [x] **OPTST-03**: Option values in a project's files are ignored. A plugin installed in project scope uses the values of the user scope.
- [x] **OPTST-04**: No command output, notification, error, or debug line shows the value of a sensitive option.
- [x] **OPTST-05**: When a store cannot be read or holds a value that the plugin's schema refuses, the parts of the plugin that name the option are refused with a reason, and the file is left as it was.
- [ ] **OPTST-06**: Saved values and secrets are found by the plugin and the source of its marketplace, and the marketplace name is information only. A plugin from another source with the same plugin and marketplace names gets none of them, and one source written in two ways gives the same values (D-PO-06).

### Use of the values

- [x] **OPTUSE-01**: A plugin's hooks read a saved value in `CLAUDE_PLUGIN_OPTION_<KEY>` and in exec-form `${user_config.KEY}`, and a saved value wins over the declared default.
- [x] **OPTUSE-02**: Skills, commands, and agents get a saved non-sensitive value for `${user_config.KEY}`. A sensitive option stays the placeholder text of Claude Code.
- [x] **OPTUSE-03**: `$ARGUMENTS`, `$1`, a variable reference, or an embedded shell command inside a saved value reaches the model as plain text and never expands or runs.
- [x] **OPTUSE-04**: A plugin's MCP servers get saved non-sensitive values under pi-mcp-adapter and under Pi's built-in MCP.
- [x] **OPTUSE-05**: After a user changes a value and runs `/reload`, every component uses the new value, with no reinstall and no restart of Pi.

### Secrets in MCP servers

- [ ] **OPTSEC-01**: Under pi-mcp-adapter, a server that names a sensitive option connects with the saved secret, and the model can call its tools: as it calls the plugin's other tools when the secret stands in `env` or `headers`, and through the proxy tool when it stands in `args` or `url` (D-PO-04).
- [ ] **OPTSEC-02**: The secret of such a server is not in Pi's process environment, so the bash tool, another plugin's hook, and another MCP server cannot read it there.
- [ ] **OPTSEC-03**: Under Pi's built-in MCP, a server that names a sensitive option connects with the saved secret.
- [ ] **OPTSEC-04**: `list`, `info`, `disable`, `enable`, `update`, and `uninstall` treat a server registered in memory as they treat the plugin's other servers. An agent or a hook that names a tool of such a server either works or is reported.

### Commands

- [x] **OPTCMD-01**: A user can set options at install with `--config KEY=VALUE`, once for each option.
- [x] **OPTCMD-02**: A `--config` key that the plugin does not declare, or a value that its schema refuses, is not saved. The plugin still installs, and the result says which value was not applied and why.
- [x] **OPTCMD-03**: A user can set options of an installed plugin with `/claude:plugin configure <plugin>@<marketplace> KEY=VALUE`. A refused key or value saves nothing and reports the reason, and options left out keep their values.
- [x] **OPTCMD-04**: Where no dialog can open, `configure` with no value lists each option as required or optional, sensitive or not, and set or not set.
- [x] **OPTCMD-05**: `info` shows which options of a plugin are set, and tab completion offers `configure`, the installed plugins that declare options, and their option keys.
- [x] **OPTCMD-06**: `--config` and `configure` accept a sensitive option. Phase research first checks whether Pi writes a typed line to disk. If it does, the maintainer decides before this is built. A line that stays in memory only is accepted.

### Install without every value

- [x] **OPTREQ-01**: A plugin with a required option that has no value installs without `--partial`.
- [x] **OPTREQ-02**: When options are not set after an install, the result says how many, how many of them are required, and which command sets them.
- [x] **OPTREQ-03**: A hook or an MCP server that needs an unset required option is refused with a reason that names the option and `/claude:plugin configure`. The plugin's other parts work.

### Dialog

- [ ] **OPTDLG-01**: In the terminal, `/claude:plugin configure <plugin>@<marketplace>` opens a form that shows the title, description, and current value of each option.
- [ ] **OPTDLG-02**: The form masks the input of a sensitive option and never shows a saved secret.
- [ ] **OPTDLG-03**: The form checks each value against its declared type, limits, and fixed choices, and it accepts no empty value for a required option.
- [ ] **OPTDLG-04**: In the terminal, the form opens on install when a required option has no default and no value, and on enable from the plugin browser when any option is not set.
- [ ] **OPTDLG-05**: A user can cancel the form. Cancel saves nothing, and the install or enable that opened it stays done.
- [ ] **OPTDLG-06**: The plugin browser has a Configure action for an installed plugin that declares options.

### Lifecycle

- [ ] **OPTLIFE-01**: `uninstall`, `prune`, and `marketplace remove` keep a plugin's saved values and secrets, also for its last installation, and a later install uses them again (changed by the user on 2026-12-27, D-PO-05).
- [x] **OPTLIFE-02**: `update`, `reinstall`, `disable`, `enable`, `apply`, and `reset` keep the saved values and secrets.

### Documents

- [ ] **OPTDOC-01**: The README, the environment variable, hooks, MCP, and skills documents, and the output catalog describe how to set options, where values are stored, and each difference from Claude Code.

## Verification

Each requirement that a user can see needs a cucumber scenario that fails
without the change. The secret requirements need a scenario that looks for the
secret in Pi's environment and in every file the extension writes. The full
gate passes on the final tree.

## Future Requirements

- The settings of a server inside an `.mcpb` bundle (`--config <server>.<key>=<value>`). No MCP implementation runs a bundle today.
- An option inside a `${NAME:-default}` default (BACKLOG MCPOPTFALLBACK-01).
- A form in RPC mode. Pi's `ctx.ui.input` cannot mask its text there.

## Out of Scope

| Feature | Reason |
| ------- | ------ |
| OS keychains | Pi gives extensions no keychain. Claude Code uses a plain credentials file where there is none. |
| Values in project files | A cloned repository must not supply values to hooks and MCP servers (D-PO-01). |
| `channels` options | `channels` is an unsupported component kind. |
| Managed settings | This project has no managed settings. |
| The values that Claude Code saved | This extension does not read Claude Code's own files in place. |
| Rows in a `/config` panel | Pi has no such panel for extensions. |

## Traceability

| Requirement | Phase   | Status  |
| ----------- | ------- | ------- |
| OPTST-01    | Phase 1 | Complete |
| OPTST-02    | Phase 4 | Complete |
| OPTST-03    | Phase 1 | Complete |
| OPTST-04    | Phase 4 | Complete |
| OPTST-05    | Phase 1 | Complete |
| OPTST-06    | Phase 5 | Pending  |
| OPTUSE-01   | Phase 1 | Complete |
| OPTUSE-02   | Phase 2 | Complete |
| OPTUSE-03   | Phase 2 | Complete |
| OPTUSE-04   | Phase 1 | Complete |
| OPTUSE-05   | Phase 2 | Complete |
| OPTSEC-01   | Phase 5 | Pending |
| OPTSEC-02   | Phase 5 | Pending |
| OPTSEC-03   | Phase 5 | Pending |
| OPTSEC-04   | Phase 5 | Pending |
| OPTCMD-01   | Phase 3 | Complete |
| OPTCMD-02   | Phase 3 | Complete |
| OPTCMD-03   | Phase 1 | Complete |
| OPTCMD-04   | Phase 3 | Complete |
| OPTCMD-05   | Phase 3 | Complete |
| OPTCMD-06   | Phase 4 | Complete |
| OPTREQ-01   | Phase 3 | Complete |
| OPTREQ-02   | Phase 3 | Complete |
| OPTREQ-03   | Phase 3 | Complete |
| OPTDLG-01   | Phase 6 | Pending |
| OPTDLG-02   | Phase 6 | Pending |
| OPTDLG-03   | Phase 6 | Pending |
| OPTDLG-04   | Phase 6 | Pending |
| OPTDLG-05   | Phase 6 | Pending |
| OPTDLG-06   | Phase 6 | Pending |
| OPTLIFE-01  | Phase 4 | Pending  |
| OPTLIFE-02  | Phase 4 | Complete |
| OPTDOC-01   | Phase 6 | Pending |

**Coverage:**

- Milestone requirements: 33 total
- Mapped to phases: 33
- Unmapped: 0

---

_Requirements defined: 2026-12-26_
