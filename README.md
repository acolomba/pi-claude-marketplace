<!-- markdownlint-disable MD033 MD041 -->

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="images/redpi-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset="images/redpi.svg">
    <img src="https://raw.githubusercontent.com/acolomba/pi-claude-marketplace/refs/heads/main/images/redpi.svg" alt="Pi Claude Marketplace logo" width="360">
  </picture>
</p>
<!-- markdownlint-enable MD033 MD041 -->

# Pi Claude Marketplace

[![CI](https://github.com/acolomba/pi-claude-marketplace/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/acolomba/pi-claude-marketplace/actions/workflows/ci.yml) [![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=alert_status)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Coverage](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=coverage)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Bugs](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=bugs)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Code Smells](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=code_smells)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Maintainability Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=sqale_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Reliability Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=reliability_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![Security Rating](https://sonarcloud.io/api/project_badges/measure?project=acolomba_pi-claude-marketplace&metric=security_rating)](https://sonarcloud.io/summary/overall?id=acolomba_pi-claude-marketplace) [![GitHub](https://img.shields.io/badge/GitHub-acolomba%2Fpi--claude--marketplace-181717?logo=github&logoColor=white)](https://github.com/acolomba/pi-claude-marketplace) [![npm](https://img.shields.io/badge/npm-pi--claude--marketplace-cb3837?logo=npm&logoColor=white)](https://www.npmjs.com/package/pi-claude-marketplace) [![pi.dev](https://img.shields.io/badge/pi.dev-pi--claude--marketplace-09090b?logo=data:image/svg%2Bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA4MDAgODAwIj48cmVjdCB3aWR0aD0iODAwIiBoZWlnaHQ9IjgwMCIgcng9IjEyMCIgZmlsbD0iIzA5MDkwYiIvPjxwYXRoIGZpbGw9IiNmZmYiIGZpbGwtcnVsZT0iZXZlbm9kZCIgZD0iTTE2NS4yOSAxNjUuMjlINTE3LjM2VjQwMEg0MDBWNTE3LjM2SDI4Mi42NVY2MzQuNzJIMTY1LjI5Wk0yODIuNjUgMjgyLjY1VjQwMEg0MDBWMjgyLjY1WiIvPjxwYXRoIGZpbGw9IiNmZmYiIGQ9Ik01MTcuMzYgNDAwSDYzNC43MlY2MzQuNzJINTE3LjM2WiIvPjwvc3ZnPg==)](https://pi.dev/packages/pi-claude-marketplace)

Access Claude plugin marketplaces from [Pi Coding Agent](https://pi.dev). Supports Claude commands, skills, agents, hooks, MCP servers and workflows.

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/demos/bootstrap.gif" alt="Bootstrap demo" width="720">
</p>
<!-- markdownlint-enable MD033 -->

## Features

This Pi extension installs plugins from Claude plugin marketplaces that contain these components:

- Commands.
- Skills.
- Agents. Requires [pi-subagents](https://pi.dev/packages/pi-subagents). For more information, see [Agent compatibility](docs/agents-compatibility.md).
- Hooks. Partial support. A plugin's hook can send data to a URL or call a model, which can cost money. For more information, see [Hook compatibility](docs/hooks-compatibility.md).
- MCP servers. Uses Pi's built-in MCP or, for more MCP features, [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter). For more information, see [MCP compatibility](docs/mcp-compatibility.md).
- Workflows. Requires [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows). For more information, see [Workflow compatibility](docs/workflows-compatibility.md).
- [User configuration](https://code.claude.com/docs/en/plugins/manifest-reference#user-configuration) as [plugin options](#plugin-options).

Plugins that contain both supported and unsupported components can be partially installed. A partially installed plugin may fail to work as intended.

The `/claude:plugin` command manages Claude marketplaces and plugins, like Claude Code's `/plugin`. Desired-state configs in `claude-plugins.json` files make plugin installations automatic and repeatable. You can share these configs across machines or team members.

## Prerequisites

- [Pi Coding Agent](https://pi.dev) 1.11.0 or newer.
- [Git](https://git-scm.com) 2.25 or newer.
- [pi-subagents](https://pi.dev/packages/pi-subagents) 0.91.0 or newer (optional but recommended; install with `pi install npm:pi-subagents`)
- [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter) 7.0.1 or newer (optional; install with `pi install npm:pi-mcp-adapter`). It supports more MCP features than Pi's built-in MCP.
- [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows) 3.15.0 or newer (optional but recommended; install with `pi install npm:@quintinshaw/pi-dynamic-workflows`)

## Usage

Install the Pi extension:

```bash
pi install npm:pi-claude-marketplace
```

In Pi's terminal, run `/claude:plugin` to [open the browser](#plugin-browse). Use **Marketplaces** to add a source, then choose a plugin in **Browse** and select **Install**. You can also type the commands below.

Bootstrap the official Claude plugin marketplace (`anthropics/claude-plugins-official`):

```text
/claude:plugin bootstrap
```

List plugins available for installation:

```text
/claude:plugin list --available
```

Search for a plugin:

```text
/claude:plugin search feature
```

Install a plugin:

```text
/claude:plugin install feature-dev@claude-plugins-official
```

Add another marketplace:

```text
/claude:plugin marketplace add upstash/context7
```

List its plugins:

```text
/claude:plugin list context7-marketplace --available
```

Install another plugin:

```text
/claude:plugin install context7@context7-marketplace
```

Reload so that Pi picks up the new plugins:

```text
/reload
```

Run a plugin:

```text
/feature-dev:feature-dev Create a hello world program in TypeScript
```

### Name mapping

This extension gives each plugin command, skill, and MCP server a name in Pi. A command or skill also answers to the names that Claude Code gives it. These names are its aliases.

#### Commands

A command becomes the Pi command `/<plugin>:<path>` on Linux or macOS, and `/<plugin>.<path>` on Windows. The path is the path of the command file in `commands/`, without `.md`. These rules apply:

- Each `/` in the path becomes the same separator: a colon (`:`) on Linux or macOS, and a dot (`.`) on Windows.
- If the path starts with `<plugin>-`, this extension removes that part.

Claude Code names the same command `/<plugin>:<path>` with nothing removed, and with colons on every platform. A command also answers to these aliases:

| Alias                | Condition                                                       |
| -------------------- | --------------------------------------------------------------- |
| The Claude Code name | It differs from the Pi name, and the frontmatter sets no `name` |
| `/<plugin>:<name>`   | The frontmatter sets `name`                                     |
| `/<name>`            | The frontmatter sets `name`, and that name has no colon         |

These examples are for a plugin named `foo`, on Linux or macOS:

| Command file                           | Pi name          | Aliases            |
| -------------------------------------- | ---------------- | ------------------ |
| `bar.md`                               | `/foo:bar`       | None               |
| `foo-bar.md`                           | `/foo:bar`       | `/foo:foo-bar`     |
| `foo.md`                               | `/foo:foo`       | None               |
| `build/web.md`                         | `/foo:build:web` | None               |
| `bar.md`, with frontmatter `name: baz` | `/foo:bar`       | `/foo:baz`, `/baz` |

On Windows, the Pi name of `bar.md` is `/foo.bar`, and `/foo:bar` is its alias.

#### Skills

A skill becomes the Pi skill `/skill:<plugin>-<name>`. The name is the `name` in the skill's frontmatter. If the frontmatter sets no `name`, the name is the name of the skill's folder. These rules apply:

- If the name starts with `<plugin>-`, this extension removes that part.
- If the name is the plugin name, the Pi name is `/skill:<plugin>`.
- If the Pi name is taken, the skill gets the Pi name of its folder. A Pi name is taken when an earlier skill of the plugin has it, or when the folder of another skill gives it.

A skill answers to the names that Claude Code gives it:

| Alias                | Condition                                               |
| -------------------- | ------------------------------------------------------- |
| `/<plugin>:<folder>` | Always                                                  |
| `/<plugin>:<name>`   | The frontmatter sets `name`                             |
| `/<name>`            | The frontmatter sets `name`, and that name has no colon |

These examples are for a plugin named `foo`:

| Skill folder                        | Pi name          | Aliases                        |
| ----------------------------------- | ---------------- | ------------------------------ |
| `bar`                               | `/skill:foo-bar` | `/foo:bar`                     |
| `foo-bar`                           | `/skill:foo-bar` | `/foo:foo-bar`                 |
| `foo`                               | `/skill:foo`     | `/foo:foo`                     |
| `bar`, with frontmatter `name: baz` | `/skill:foo-baz` | `/foo:bar`, `/foo:baz`, `/baz` |

This extension does not add an alias that is the name of another Pi command. If two skills or commands claim the same alias, the first one gets it. Skills claim their aliases before commands. For more information, see [Skill and command compatibility](docs/skills-commands-compatibility.md).

#### MCP servers

The model usually sees the same tool name as in Claude Code, `mcp__plugin_<plugin>_<server>__<tool>`. The server name depends on the MCP implementation that Pi runs.

| MCP implementation | Server name                 |
| ------------------ | --------------------------- |
| Pi's built-in MCP  | `plugin_<plugin>_<server>`  |
| pi-mcp-adapter     | `plugin_<plugin>_<server>_` |

These rules apply:

- Each character of the server name that is not a letter, a digit, `_`, or `-` becomes `_`.
- Under Pi's built-in MCP, each `-` of a tool name also becomes `_`.
- A tool name longer than 64 characters keeps its first 55 characters, then gets `_` and an 8-character hash.

These examples are for a plugin named `foo`:

| `mcpServers` key | Built-in name      | pi-mcp-adapter name | Tool names                                                                                   |
| ---------------- | ------------------ | ------------------- | -------------------------------------------------------------------------------------------- |
| `api`            | `plugin_foo_api`   | `plugin_foo_api_`   | `mcp__plugin_foo_api__<tool>`                                                                |
| `my.db`          | `plugin_foo_my_db` | `plugin_foo_my_db_` | `mcp__plugin_foo_my_db__<tool>`                                                              |
| `my-db`          | `plugin_foo_my-db` | `plugin_foo_my-db_` | `mcp__plugin_foo_my_db__<tool>` (built-in), `mcp__plugin_foo_my-db__<tool>` (pi-mcp-adapter) |

### Scoping

You can install marketplaces and plugins in the user scope or the project scope. The default is user scope.

The project scope inherits from the user scope. So you can install a plugin from a user-scope marketplace into the project scope.

You can also install the same plugin in both the user and project scopes. The user-scope plugin takes precedence.

### Partially available plugins

Plugins may contain unsupported components: an unmappable hook, an LSP server, a theme, an MCP server that the MCP implementation Pi runs cannot run (pi-mcp-adapter or Pi's built-in MCP), or an MCP bundle. To partially install or update these plugins, pass the `--partial` option. This extension installs the supported components and ignores the unsupported ones.

A plugin with no supported component is unavailable.

List partially available plugins.

```text
/claude:plugin list --partial
```

Install a partially available plugin. Put `--partial` first to enable argument completion for partially available plugins. Without that flag, completion excludes them.

```text
/claude:plugin install --partial hookify@claude-plugins-official
```

## Plugin configuration files

This extension tracks marketplaces, plugins and plugin options in desired-state configuration files. A configuration file lists the marketplaces and plugins that you want installed and configured. Commands such as `marketplace add` and `install` update the config, and you can also edit it by hand. Each scope, user and project, has its own config:

| Scope     | File path                         |
| --------- | --------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.json` |
| `project` | `<cwd>/.pi/claude-plugins.json`   |

For example, in the user scope:

```json
{
  "schemaVersion": 1,
  "marketplaces": {
    "claude-plugins-official": {
      "source": "anthropics/claude-plugins-official",
      "autoupdate": true
    },
    "context7-marketplace": {
      "source": "upstash/context7"
    }
  },
  "plugins": {
    "feature-dev@claude-plugins-official": {},
    "grafana-mcp@claude-plugins-official": {},
    "context7@context7-marketplace": {}
  },
  "pluginConfigs": {
    "grafana-mcp@github.com/anthropics/claude-plugins-official": {
      "marketplace": "claude-plugins-official",
      "options": {
        "grafana_url": "https://grafana.example.com"
      }
    }
  }
}
```

You can commit the project config to version control. Then you can install a standard set of plugins in a fresh checkout of the project.

To see the changes that your configs need, run `/claude:plugin pending`. To apply them, run `/claude:plugin apply`. Then run `/reload` so that Pi loads the result.

```text
/claude:plugin pending
/claude:plugin apply
/reload
```

### Autoapply

By default, starting a session or running `/reload` does not install or remove plugins according to the config files. To apply your configuration automatically, turn on `autoapply`.

```text
/claude:plugin autoapply on
```

To turn it on for one project only, add `--scope project`:

```text
/claude:plugin autoapply on --scope project
```

The command sets this key in the config:

```json
{
  "autoapply": true,
  ...
}
```

Run `/claude:plugin autoapply` with no value to see which setting takes effect and which file supplies it. The default is **Off**. Changing the setting alone leaves your plugins as they are until the next session or `/reload`.

For example, to turn off Autoapply for your own checkout, set Project Local to `off`. This writes `false`, which overrides `on` in a less specific file. Run the second command to clear that override.

```text
/claude:plugin autoapply off --scope project --local
/claude:plugin autoapply inherit --scope project --local
```

`inherit` removes only the `autoapply` key from the chosen file. If the key is absent, Pi leaves the file alone. Pi does not create a missing file.

### Scopes and layers

Each scope has two layers. The base layer is `claude-plugins.json`. The local layer is `claude-plugins.local.json` in the same directory:

| Scope     | File path                               |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

Pi combines the base and local configurations in each scope. For marketplaces and plugins, local settings override the corresponding base settings.

`marketplace add` and `install` write to the base file of the user scope by default. To write to the project scope, add `--scope project`. To write to the local file, add `--local`.

```text
/claude:plugin marketplace add upstash/context7 --local
/claude:plugin install context7@context7-marketplace --local
```

The `pending` and `apply` commands work on both scopes. To limit them to one scope, add `--scope user` or `--scope project`.

For `enable`, `disable`, `uninstall` and `marketplace remove`, Pi uses the project record if it exists, then falls back to the user record. To select the user copy explicitly, add `--scope user`. Use `--local` to change the local declaration.

For `autoapply`, Pi uses the first file that sets the key. It looks in Project Local, Project Base, User Local and User Base, in that order. Pi ignores both Project settings until you trust the project. You can still save a project setting. If a file is invalid, Pi identifies it and skips automatic changes. Fix the file before you try again.

### Version control

In a project, commit the base config, `.pi/claude-plugins.json`. Then each collaborator gets the same pending changes and installs the same marketplaces and plugins with `/claude:plugin apply`. Put your own changes in the local config, and keep it out of version control. Add this line to the `.gitignore` of the project:

```text
.pi/claude-plugins.local.json
```

### Plugin enablement

A plugin entry can disable its plugin. The plugin stays installed, but its components are not available in Pi:

```json
{
  ...
  "plugins": {
    "context7@context7-marketplace": { "enabled": false }
  }
}
```

The `disable` and `enable` commands change a plugin and write its `enabled` key to the config.

```text
/claude:plugin disable context7@context7-marketplace
/claude:plugin enable context7@context7-marketplace
```

For more information, see [Plugin enablement](docs/plugin-enablement.md).

## Plugin options

A plugin can ask for a server address, an API token or other options. In the terminal, run `/claude:plugin configure` to browse installed plugins by marketplace. Use Up and Down to select a plugin, then press Enter. You can also choose `Configure options` in the plugin's details, even if the plugin is disabled. To open the form directly, give the plugin and marketplace names.

```text
/claude:plugin install grafana-mcp@claude-plugins-official
/claude:plugin configure grafana-mcp@claude-plugins-official
```

The browser shows `{requires config}` when a required option has no value or default, even if the plugin is disabled. If a saved value is also invalid, you see `{invalid options, requires config}`. If Pi cannot read the options, it shows `{unreadable}` instead.

When you install one plugin in the terminal, Pi checks its saved values and defaults. If a required option still needs a value, the form opens. This applies to both the typed command and **Install** on the plugin's page. If all options are optional, the install finishes without a form. You can edit them later with `configure`.

If you run `enable` or choose `Enable plugin`, the form opens for any unset option, even one with a default. When the form opens automatically, it shows only unset options.

Pi skips the form for marked installs, dependencies, updates, reinstalls and `apply`. Pressing Space on **Installed** also skips it. In print, JSON and RPC modes, Pi never prompts for options.

Each option says `required` or `optional` and `set` or `unset`. If a saved value is `{invalid}`, the form explains why. Use Up and Down to move between fields. Where you see arrows, use Left and Right to choose a value. Enter moves to the next field and saves on the last field or on `Save`. If `Save` shows an error, go back and correct the field it names. Escape discards your edits. The plugin stays installed or enabled.

For a secret, make sure that the field says `sensitive`. The form hides the saved value and masks what you type. Leave the field blank to keep the secret. Pi saves only the fields you change.

You can also pass `<key>=<value>` pairs to `configure` to save without opening the form. Keep secrets out of typed commands. Pi's input history can show the whole line.

```text
/claude:plugin configure grafana-mcp@claude-plugins-official grafana_url=https://grafana.example.com
```

To set options during installation, use `--config` once per option.

```text
/claude:plugin install grafana-mcp@claude-plugins-official --config grafana_url=https://grafana.example.com
```

After you save changes for an enabled plugin, run `/reload` to use them.

If the same plugin appears twice, choose the scope you want. Copies from the same marketplace source share values. Different sources keep separate values. Pi stores both sets in the user scope, even for project plugins. See [Plugin options](docs/env-vars.md#plugin-options).

| Option        | File path                                 |
| ------------- | ----------------------------------------- |
| Non-sensitive | `~/.pi/agent/claude-plugins.json`         |
| Sensitive     | `~/.pi/agent/claude-plugins.secrets.json` |

> [!WARNING]
> Do not commit, share, or sync `claude-plugins.secrets.json`. It holds your secrets as plain text. Any program that runs as you can read it.

## Command reference

This extension mirrors Claude Code's `/plugin` command. Use `/claude:plugin` in Pi for marketplace and plugin operations. After you install, uninstall, update, or reinstall plugins, reload Pi. Then Pi discovers the changed resources. In Pi's terminal, run `/reload`. Over RPC, which has no `/reload`, run `/claude:plugin reload`. A one-shot run, such as `pi -p`, needs no reload, because the next run loads the change. If you edit a config by hand, run `/claude:plugin apply` before you reload.

For a summary, run `/claude:plugin help`. Use `/claude:plugin help search` for search options and `/claude:plugin help marketplace` or `/claude:plugin marketplace help` for marketplace commands. You can shorten `marketplace` to `market` and `list` to `ls`.

`list`, `info`, `search`, `fetch`, `marketplace list` and `marketplace info` cover both scopes. To limit them to one, add `--scope user` or `--scope project`.

### Marketplace

#### marketplace add

Add a marketplace from a GitHub repository `owner/repo` shorthand.

```text
/claude:plugin marketplace add upstash/context7
```

> [!NOTE]
> A private repository needs git authentication on your machine. For more information, see [Git authentication](docs/git-authentication.md).

Add the same marketplace from a GitHub URL.

```text
/claude:plugin marketplace add https://github.com/upstash/context7
```

Pin a GitHub marketplace to a branch, tag, or commit with a `#ref` suffix.

```text
/claude:plugin marketplace add https://github.com/upstash/context7#master
```

Add a marketplace from another `https://` git host, such as GitLab.

```text
/claude:plugin marketplace add https://gitlab.com/my-group/my-marketplace
```

Add a marketplace from the local filesystem. The path can be a directory with `.claude-plugin/marketplace.json`, or a direct path to a `marketplace.json` file.

```text
/claude:plugin marketplace add ~/my-marketplace
/claude:plugin marketplace add ~/my-marketplace/.claude-plugin/marketplace.json
```

Add a marketplace local to the current project with `--scope project`. The default scope is `user`.

```text
/claude:plugin marketplace add upstash/context7 --scope project
```

#### marketplace list

List configured marketplaces.

```text
/claude:plugin marketplace list
/claude:plugin marketplace ls
```

#### marketplace info

Show details for one marketplace.

```text
/claude:plugin marketplace info context7-marketplace
/claude:plugin marketplace info context7-marketplace --scope user
```

#### marketplace update

Update one marketplace. If it exists in both scopes, Pi uses the project copy unless you add `--scope user`. Omit the name to update every marketplace in both scopes, or add `--scope project` or `--scope user` to limit the update.

```text
/claude:plugin marketplace update context7-marketplace
/claude:plugin marketplace update
```

#### marketplace remove

Remove a marketplace and uninstall its plugins. A dependency that another plugin still needs stays installed.

```text
/claude:plugin marketplace remove context7-marketplace
/claude:plugin marketplace rm context7-marketplace
```

#### marketplace autoupdate

Autoupdate is a setting for each marketplace. It controls what happens when the marketplace updates:

- If autoupdate is on, the extension updates the marketplace and its installed plugins in the background. The update starts after the first message of a `tui` session, with a random delay of up to ten minutes. A manual `marketplace update` also updates the installed plugins of the marketplace.
- The background update changes the marketplaces of the project scope only when Pi trusts the project.
- If autoupdate is off, `marketplace update` refreshes only the list of plugins in the marketplace.

Turn autoupdate on or off for one marketplace. Omit the name for all marketplaces. Use `--scope user` or `--scope project` to limit the change to one scope and `--local` to change the local setting.

```text
/claude:plugin marketplace autoupdate context7-marketplace
/claude:plugin marketplace noautoupdate context7-marketplace
```

If a marketplace has no autoupdate setting, autoupdate is off. Official Claude marketplaces are the exception, as in Claude Code. An official marketplace is one with a name that Claude Code reserves for Anthropic, such as `claude-plugins-official`. Autoupdate is on by default for these marketplaces, except for `knowledge-work-plugins` and `first-party-plugins`.

### Plugin

#### plugin browse

Open the browser in Pi's terminal with either command.

```text
/claude:plugin browse
/claude:plugin
```

Use Left and Right to switch between **Browse**, **Installed**, **Marketplaces**, **Pending**, **Messages** and **Settings**. Move with Up and Down. Press Enter to open the selected row. If you have no marketplaces, **Bootstrap** adds the official Claude Code marketplace. To add your own, choose **Add marketplace**.

For shortcuts and plugin states, open **Settings** and choose **Help**, or press `?` where the footer offers it. In a search, **Source** or a text field in **Configure options**, `?` is text. Select a command in **Help** and press Enter to read its flags without running it. Press Esc once to return to the command list and again to return to the same action on the previous screen.

In **Settings**, choose [**Import**](#import) to bring in your Claude Code setup or [**Reset**](#reset) to review a rebuild.

To search a list, start to type. A plugin must match every word, and quotes turn several words into one phrase. The best match comes first. Press `/` to start again with an empty search. On a list with a search, Esc clears the search first.

In a search or the **Source** field, Ctrl+A moves to the start of the line. To open **Actions** from a search on **Installed** or **Marketplaces**, press Down and then Ctrl+A. You can also click **Actions**.

Press Ctrl+S to change the **Scope** of a list: all scopes, the project, or the user. At first, **Browse** leaves out installed and unavailable plugins. To choose the statuses and the marketplaces that it shows, press Ctrl+F to open **Filters**, and check or clear a box with Space. Each tab keeps its own search and scope until you close the browser.

Page Up and Page Down move through a long list or text. If Pi runs in fullscreen mode, you can also use the mouse. Click a row to select it, click it again to open it, and turn the wheel or drag the scrollbar to scroll.

The browser shows a plugin from a git repository as `remote` until you fetch it. Open the plugin and choose **Fetch** to see what it contains. **Install** fetches the plugin first. If it contains a part that Pi does not support, the browser asks you before it installs the rest. **Fetch plugins** on the page of a marketplace fetches all of its plugins. If you have installed a plugin, you can also press Ctrl+A on **Installed** and fetch the plugins of a whole scope. You can use the browser during a fetch, and Ctrl+X cancels it. Plugins that were already fetched stay.

**Messages** keeps the result of each operation until Pi reloads, and shows the command that does the same. If an operation failed and a new attempt can help, its message offers **Retry**. Press Ctrl+L to clear the list. The browser asks you to confirm first.

Open **Pending** to compare your configuration with the installed plugins and marketplaces. Ctrl+S switches between all scopes, **Project** and **User**. The list is read-only. Marks in **Browse** have no effect here. If Pi cannot read a file or has to keep a plugin at its current version, the list explains why.

If there are changes to make, the browser selects **Apply** above the list when you open the tab. Read the whole plan. Return to **Apply** and press Enter to run all the changes for the scopes it names. If the plan changes and Pi asks for another review, read the new list before you press Enter again. **Apply** refreshes the list. If Pi asks you to activate changes, choose **Reload now** or press Ctrl+R. If a plugin still says `requires config`, open **Configure options** on its page.

If you close the browser during **Apply**, the work continues. Open **Messages** to see the result. If a scope failed, **Retry** returns you to **Pending** to review the unfinished work. If Pi cannot refresh the list, fix the reported problem and reopen the browser.

To change Autoapply, open **Settings** and select **Autoapply**. Use the arrows to choose the **User** or **Project** row and the **Base** or **Local** column. Space or Enter cycles through **Inherit**, **On** and **Off**. You can also click the cell. Each change saves immediately. Read **Effective** below the cells to see which setting wins. Esc returns to **Settings**.

Plugins can run code on your computer. Only install plugins you trust. Open a plugin and choose **Install** to see the offered version, what the plugin contains, and what Pi leaves out. Page Up and Page Down scroll this text.

Use Left and Right on **Scope** or **Configuration** to change where you install a plugin. The defaults are **User** and **Base** when both choices are available. **Project** applies to this repository and **User** applies across projects. **Base** writes to `claude-plugins.json` and **Local** writes to `claude-plugins.local.json`. Review the offer again after changing scope. Select **Install** and press Enter to confirm.

If the next `/claude:plugin apply` will disable a plugin, **Install anyway?** names the plugin, scope and configuration. **Local** takes precedence when it sets `enabled`. Otherwise **Base** decides. To keep the plugin enabled, cancel and change the setting before installing. If you go ahead, the plugin starts enabled but the setting stays in place.

If Pi cannot run part of a plugin, the form tells you what it leaves out. Check **Partial** with Space to install the rest. A missing required [plugin option](#plugin-options) does not require **Partial**. When you install from a plugin's page, Pi opens the form only if a required option lacks a saved value and a default.

To install several plugins, mark them on **Browse** with Space and press `i`. The footer counts even the plugins that a filter or search hides. Open **Selected plugins** to review them. Enter opens a plugin's page. Space unchecks it and clears **Partial**. If you uncheck the last plugin, the form closes.

The browser installs one plugin at a time. Ctrl+X lets the current one finish and skips the rest. Plugins that still qualify for installation stay checked if the install failed or never started. **Messages** gives the reasons and **Retry** tries those plugins again.

If you install a dependency by name, even on **Retry**, Pi keeps it when you prune unused dependencies. An enabled dependency keeps its installed version. For a disabled one, Pi restores the recorded git commit when available. For a local folder it uses the version it finds there.

On **Installed**, check the scope before pressing Space to enable or disable a plugin. If **Local** and **Base** disagree, Space changes **Local**. The plugin's page says `Local overrides Base`. Agents keep their declared models when you disable and enable the plugin. **Info** lists the installed plugins that need this one.

**Update now** refreshes the marketplace first. **Reinstall** uses the catalog you already have, which can include a newer version. For a single plugin, both actions ask again if Pi must leave out a part that the form and **Info** did not name. This protection does not extend to dependencies. **Messages** warns about missing parts even when the operation succeeds.

**Reinstall** deletes saved data unless you select **Keep data**. The box starts unchecked. Before **Retry** repeats a reinstall that deletes data, the browser opens the form again. Review the plugins and choose whether to keep their data.

**Uninstall** deletes the plugin and its saved data, and also removes the dependencies that no other plugin needs. To keep the data, check **Keep data**. To keep the dependencies, clear **Prune unused dependencies**. Before anything goes, the browser lists every plugin that it removes and says what happens to the saved data. **Cancel** is selected at first. If **Base** and **Local** both declare the plugin, **Uninstall** removes only the declaration that you choose, and the plugin stays.

To update or reinstall several plugins, press Ctrl+A on **Installed** or open a marketplace. **Partial** on a group update accepts all omissions for the group. A group reinstall also accepts omissions. If the browser cannot refresh a marketplace, the update stops there. **Messages** lists the plugins that lost parts and those that never started. **Retry** repeats only unfinished work when the result identifies it. If Pi lacks individual results, the message warns that **Retry** can repeat the whole command.

Ctrl+A on **Installed** also offers **Prune unused dependencies**. It deletes the dependencies and their saved data. Select **Dry run** to see the list first. The browser remembers that list for the scope until a successful prune or a reload. If a dependency outside the list now qualifies, Pi removes nothing. Run **Dry run** again and start a new prune. Without a preview, or with the typed `prune` command, Pi removes whatever qualifies at that time.

On **Marketplaces**, press Ctrl+N to add a folder, a GitHub repository (`owner/repo`) or an address. Enter in **Source** adds it with the displayed settings. To change them first, press Down and use Left and Right on **Scope** and **Configuration**. Select **Add marketplace** and press Enter. Pasting a source does not submit it. If Pi refuses it, you can correct it in place. Messages hide passwords and tokens in the source. **Retry** can still use the original source until you reload Pi.

Open a marketplace to browse or fetch its plugins, update its catalog, switch autoupdate on or off, or remove it. With autoupdate on, a marketplace update also updates its plugins, even when Pi leaves out parts of the new versions. The result names the omissions.

On **Marketplaces**, Ctrl+A lets you update marketplaces or change autoupdate by scope. If a change to autoupdate stops halfway, **Retry** skips successful scopes. It checks all declarations in each unfinished scope for the original configuration and changes only those that still need it.

**Remove marketplace** lists the plugins that will go, those that will stay and the plugins that still need them. **Cancel** starts selected. Removal deletes saved data for the plugins it uninstalls. Removing the whole marketplace also deletes data you previously kept with `--keep-data`. There is no **Keep data** here. If **Base** and **Local** both declare the marketplace, choose which declaration to remove. The other stays.

If a dependency keeps the marketplace listed after its last declaration goes, open its page to see which plugin needs it. Even disabled plugins count. Open **Info** for a long list. If Pi cannot read the dependencies it needs to check, the removal question offers only **Cancel**.

Before **Uninstall** or **Remove marketplace** takes effect, Pi asks again if another plugin will be removed or lose a dependency. The next `apply` disables plugins whose dependencies it cannot restore. If Pi cannot delete saved data, **Messages** names the affected plugins. A successful removal or reinstall can still leave files behind.

Esc goes back one screen and closes the browser from the top level. Ctrl+C returns to Pi from any screen. The progress message says what closing the browser will do. Closing cancels a fetch that this browser started, even during **Install**. It can stop a pending change before the first write. For several installs, even on **Retry**, the current plugin finishes and the rest wait for another attempt.

Once a change starts writing, closing the browser cannot stop or undo it. Reopen **Messages** to see the result. Wait for it before you reload or quit Pi. Reload stops a **Retry** of several updates or reinstalls after the current plugin. Quitting Pi can interrupt work sooner.

When your changes need a reload, press Ctrl+R, or choose **Reload now** under **Settings**. The browser closes and Pi loads the changes. If Pi says that the session is busy, wait until it is idle and try again. If Pi reports that the reload failed, run `/reload`.

For a text list, use `/claude:plugin list`. You can also install directly with `/claude:plugin install <plugin>@<marketplace>`.

#### plugin list

List plugins available for installation. Omit the marketplace name to list across configured marketplaces.

```text
/claude:plugin list context7-marketplace --available
/claude:plugin list --available
```

Filter the list by plugin status, installed, available for installation, partially available (not all features supported), remote (a plugin in a remote repository not yet fetched), or unavailable to install.

```text
/claude:plugin list --installed
/claude:plugin list --available
/claude:plugin list --partial
/claude:plugin list --remote
/claude:plugin list --unavailable
```

#### plugin search

Search the plugins of every configured marketplace. A plugin matches when each term is in its name, display name, description, or marketplace name. To search for a phrase, put it in quotes. The best matches come first.

```text
/claude:plugin search context7
/claude:plugin search "documentation lookup"
```

Similar to `list`, filter the search results by plugin status, installed, available for installation, partially available (not all features supported), remote (a plugin in a remote repository not yet fetched), or unavailable to install. Use `--limit` to show a different number of results, and `--scope` to search a single scope.

```text
/claude:plugin search review --available
/claude:plugin search review --limit 5 --scope project
```

#### plugin info

Show details for one plugin.

```text
/claude:plugin info context7@context7-marketplace
```

#### plugin install

Install a plugin with the `<plugin>@<marketplace>` format.

```text
/claude:plugin install context7@context7-marketplace
```

To set [options](#plugin-options) during installation, use `--config` once per option. Use the form for secrets.

```text
/claude:plugin install grafana-mcp@claude-plugins-official --config grafana_url=https://grafana.example.com
```

Install in the project scope instead of the user scope.

```text
/claude:plugin install context7@context7-marketplace --scope project
```

A plugin can declare other plugins it needs. The install adds them too, into the same scope. For more information, see [Dependency resolution](docs/dependency-resolution.md).

#### plugin configure

In the terminal, browse [plugin options](#plugin-options) by marketplace or open one plugin's form. In print, JSON and RPC modes, both commands request a read-only list.

```text
/claude:plugin configure
/claude:plugin configure grafana-mcp@claude-plugins-official
```

Pass `<key>=<value>` pairs to save without opening the form. Options you omit keep their saved values or defaults. Use the form for secrets.

```text
/claude:plugin configure grafana-mcp@claude-plugins-official grafana_url=https://grafana.example.com
```

#### plugin update

Update one installed plugin, every installed plugin from one marketplace, or all installed plugins.

For `update` and `reinstall`, a plugin name or `@<marketplace>` selects the project copy if present, otherwise the user copy. With no target, both commands cover both scopes. Use `--scope user` or `--scope project` to select one scope. For a single plugin, `--local` selects the local declaration. For a group, it limits the operation to plugins declared locally and their dependencies. Neither command edits the declarations.

```text
/claude:plugin update context7@context7-marketplace
/claude:plugin update @context7-marketplace
/claude:plugin update
```

> [!NOTE]
> An agent definition in a plugin can name a model, and the agent then runs on it. A family word such as `opus` means the newest model of that family from the provider of the conversation. If that provider has none, another provider for which you have a key gets the agent's prompt. If the conversation already runs on a model of that family, the agent uses the same one. When the model cannot run, the agent runs on the session's model, with a warning. An agent that `/run`, a workflow, or another extension starts does not get its own model. The option `--map-model` of `install` and `update` has no effect. The section [Model](docs/agents-compatibility.md#model) gives the details. A `tools` entry `Agent` or `Task` lets an agent start any subagent, even if the entry names agent types, as in `Agent(helper)`. For more information, see [Customizing generated agents](docs/mcp-compatibility.md#customizing-generated-agents).

#### plugin reinstall

Reinstall one installed plugin, every installed plugin from one marketplace, or all installed plugins.

```text
/claude:plugin reinstall context7@context7-marketplace
/claude:plugin reinstall @context7-marketplace
/claude:plugin reinstall
```

A reinstall deletes the plugin's data directory. To keep it, add `--keep-data`:

```text
/claude:plugin reinstall context7@context7-marketplace --keep-data
```

Limit reinstall to one scope with `--scope user` or `--scope project`. The flag can appear before or after the target:

```text
/claude:plugin reinstall --scope project
/claude:plugin reinstall @context7-marketplace --scope user
```

#### plugin uninstall

Uninstall a plugin.

```text
/claude:plugin uninstall context7@context7-marketplace
```

Keep the plugin's data directory with `--keep-data`.

```text
/claude:plugin uninstall context7@context7-marketplace --keep-data
```

Also remove the dependencies that no remaining plugin needs with `--prune`.

```text
/claude:plugin uninstall context7@context7-marketplace --prune
```

You can uninstall a plugin that another installed plugin needs, and the next `/claude:plugin apply` installs the plugin again as a dependency. If that install fails, `apply` disables those dependents. For more information, see [Dependency resolution](docs/dependency-resolution.md).

#### plugin prune

To remove orphaned dependency installs without naming a plugin to uninstall, run `prune`. It selects the user scope by default. Use `--scope project` to select the project scope.

```text
/claude:plugin prune
/claude:plugin prune --scope project
```

Preview the same scope with `--dry-run`. The preview reads the current state and writes nothing. A later `prune` checks the state again, so its result can change.

```text
/claude:plugin prune --dry-run
/claude:plugin prune --scope project --dry-run
```

Only dependency-installed plugins that no installed plugin in the same scope declares qualify. Even disabled plugins still hold their dependencies. Plugins you installed by name stay installed. The sweep repeats until no more plugins qualify. Actual rows read `(uninstalled) {dependency pruned}`; preview rows read `(will uninstall) {dependency pruned}`. If none qualify, both commands report `Nothing to prune in user scope: no orphaned dependency installs were found.` for the default scope.

Reload Pi after changes. Neither `/reload` nor `/claude:plugin apply` prunes orphaned dependencies. Run `prune` or `uninstall <plugin> --prune` to remove them.

```text
/reload
```

#### plugin reload

Reload Pi with a command: `/claude:plugin reload`. In Pi's terminal, it does what `/reload` does. Over RPC, which has no `/reload`, it is how you reload. A one-shot run refuses it, because its next run loads the changes. While Pi works on a prompt, the command refuses and reloads nothing. Run it again when the prompt is done.

```text
/claude:plugin reload
```

#### Remote plugins

Marketplaces can declare remote plugins hosted in a different Git repository. You can list them with the `--remote` option.

```text
/claude:plugin list --remote
```

This extension fetches remote plugin repositories only when needed. So `/claude:plugin info` does not resolve the components of a remote plugin that is not installed. To fetch the repository of one plugin, pass the `--fetch` option.

```text
/claude:plugin info 2crunch-api-security-testing@claude-plugins-official --fetch
```

You can also fetch repositories ahead of time. Fetch one remote plugin, all plugins in one marketplace, or all remote plugins across all marketplaces:

```text
/claude:plugin fetch 2crunch-api-security-testing@claude-plugins-official
/claude:plugin fetch @claude-plugins-official
/claude:plugin fetch
```

After the fetch, each plugin is available, partially available, or unavailable to install.

The `/claude:plugin install` command automatically fetches a remote plugin.

```text
/claude:plugin install 2crunch-api-security-testing@claude-plugins-official
```

### Bootstrap

Bootstrap is a one-step setup. It adds the official Anthropic marketplace, `claude-plugins-official`, in the user scope. Autoupdate is on by default for this marketplace. If the marketplace is already added, bootstrap does not change its [autoupdate](#marketplace-autoupdate) setting.

```text
/claude:plugin bootstrap
```

### Import

The `import` command adds the marketplaces and enabled plugins from your Claude Code settings.

In **Settings**, open **Import**. **All** keeps each item in its original scope. Choose **Project** or **User** to import only that scope. Press Esc to go back without changes. Pressing Enter on a scope starts the import immediately.

```text
/claude:plugin import
```

Omitting `--scope` does the same as **All**. To import one scope, use one of these commands.

```text
/claude:plugin import --scope user
/claude:plugin import --scope project
```

The import skips plugins that Pi cannot install because of unsupported components. It shows a warning for each one.

After a browser import, open **Messages** to see what Pi found, added, skipped or failed to import in each scope. If one scope failed, fix the reported problem. When available, **Retry** reads all current Claude Code settings in the failed scope again. The successful scope stays as it is. Press Ctrl+R when Pi asks you to reload.

### Reset

Reset removes the files that the extension generated for the selected scopes. Pi then rebuilds the marketplaces and plugins declared in their configuration files. Reset keeps your own agents, MCP servers and workflows. It also keeps saved plugin options and `data/_shared`. By default it deletes all other plugin data, even for plugins you already removed.

To review the changes before you decide, open **Settings** and choose **Reset**.

1. To preserve plugin data, move to **Keep data** and press Space. The box starts unchecked.
2. Choose **All**, **Project** or **User** and press Enter. If any scopes have incompatible records, **All** selects only those scopes. Otherwise it selects both.
3. Review the scopes, the data at risk and what Pi will rebuild. **Cancel** starts selected. Press Enter to go back without changes. To proceed, press Right to select **Reset**, then press Enter.

If the preview says that Pi can restore a missing `claude-plugins.json` from installed records, it does so only after confirmation. If Pi excludes a scope because it cannot read a file, another scope can still change. Cancel and fix the named file, such as an invalid `claude-plugins.local.json`. If the targets change, open **Reset** again and review the new list.

Open **Messages** to see which scopes Pi cleared and which it rebuilt. After you fix a failure, **Retry** opens a new preview for unfinished work with **Cancel** selected. If Pi cleared a scope but could not rebuild it, fix the cause and run the `apply` command in the message. Reload Pi to activate the rebuilt plugins.

If Pi refuses to open the browser because an installation record is incompatible, follow the startup warning. Move `state.json` aside only if the message asks you to. Keep that copy.

The typed command `/claude:plugin reset` runs immediately without confirmation. Without `--scope` it selects the same scopes as **All**. Add `--keep-data` to keep plugin data. If the warning names only the project, run the commands below. For the user scope, replace `--scope project` with `--scope user`. If both scopes need recovery, omit `--scope project`.

```text
/claude:plugin reset --scope project --keep-data
/reload
/claude:plugin browse
```

Open **Installed** to see the rebuilt plugins and their scopes.

## Contributing

Read [CONTRIBUTING](CONTRIBUTING.md) and [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md).

## AI disclaimer

The author developed this project with AI agent engineering practices. It uses the [Open GSD](https://www.opengsd.net/) spec-driven development system.

The author vibe-coded a prototype until it was feature-complete for a first release, then extracted and reviewed a PRD from the implementation.

The PRD then guided GSD through the discussion, planning, and implementation phases of a new implementation.

## License

The MIT License covers this project. For details, read the [COPYING](COPYING) file.

Copyright 2026 [Alessandro Colomba](https://github.com/acolomba)
