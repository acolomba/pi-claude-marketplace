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
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/demos/bootstrap-tui.gif" alt="Install feature-dev in the TUI" width="720">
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

In Pi, open the interactive TUI:

```text
/claude:plugin
```

You can manage the entire lifecycle of marketplaces and plugins, including their configuration.

Everything you can do in the TUI, you can also do with [commands](README.commands.md).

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

Plugins may contain unsupported components: an unmappable hook, an LSP server, a theme, an output style, an MCP server that the MCP implementation Pi runs cannot run (pi-mcp-adapter or Pi's built-in MCP), or an MCP bundle. To partially install or update these plugins, pass the `--partial` option. This extension installs the supported components and ignores the unsupported ones.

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

Run `/claude:plugin autoapply` with no value to see which setting takes effect and which file supplies it. The default is `off`. Changing the setting alone leaves your plugins as they are until the next session or `/reload`.

Use `inherit` to fall back to the next layer. For instance, if the project sets Autoapply to `on` and you turned it `off` locally, you can restore the project's setting with:

```text
/claude:plugin autoapply inherit --scope project --local
```

### Scopes and layers

Each scope has two layers. The base layer is `claude-plugins.json`. The local layer is `claude-plugins.local.json` in the same directory:

| Scope     | File path                               |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

Pi combines the base and local configurations in each scope. If both files declare the same marketplace, Pi uses only the local entry. If that entry omits `autoupdate`, the marketplace default applies. For plugins, each local setting overrides the corresponding base setting.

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

To hide a user plugin in one trusted project, use `disable --scope project`. To remove the override, use `enable --scope project`. Reload Pi after each change. Other extensions can still read agents, workflows and MCP entries from user files.

For more information, see [Plugin enablement](docs/plugin-enablement.md).

## Plugin options

A plugin can ask for a server address, an API token or other options. In the terminal, run `/claude:plugin configure` or its alias `/claude:plugin config` to browse installed plugins by marketplace. Use Up and Down to select a plugin, then press Enter. You can also choose `Configure options` in the plugin's details, even if the plugin is disabled. To open the form directly, give the plugin and marketplace names.

```text
/claude:plugin install grafana-mcp@claude-plugins-official
/claude:plugin configure grafana-mcp@claude-plugins-official
```

When you install one plugin in the terminal, Pi checks its saved values and defaults. If a required option still needs a value, the form opens. This applies to both the typed command and **Install** on the plugin's page. If all options are optional, the install finishes without a form. You can edit them later with `configure`.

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

## Contributing

Read [CONTRIBUTING](CONTRIBUTING.md) and [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md).

## AI disclaimer

The author developed this project with AI agent engineering practices. It uses the [Open GSD](https://www.opengsd.net/) spec-driven development system.

The author vibe-coded a prototype until it was feature-complete for a first release, then extracted and reviewed a PRD from the implementation.

The PRD then guided GSD through the discussion, planning, and implementation phases of a new implementation.

## License

The MIT License covers this project. For details, read the [COPYING](COPYING) file.

Copyright 2026-2027 [Alessandro Colomba](https://github.com/acolomba)
