<!-- markdownlint-disable MD033 MD041 -->

<p align="center">
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/images/redpi.png" alt="Pi Claude Marketplace logo" width="360">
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
- Agents. Requires [pi-subagents](https://pi.dev/packages/pi-subagents).
- Hooks. Partial support. For more information, see [Hook compatibility](docs/hooks-compatibility.md).
- MCP servers. Uses Pi's built-in MCP or, for more MCP features, [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter). For more information, see [MCP compatibility](docs/mcp-compatibility.md).
- Workflows. Requires [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows). For more information, see [Workflow compatibility](docs/workflows-compatibility.md).

Plugins that contain both supported and unsupported components can be partially installed. A partially installed plugin may fail to work as intended.

The `/claude:plugin` command manages Claude marketplaces and plugins, like Claude Code's `/plugin`. Desired-state configs in `[~/].pi/agent/claude-plugins[.local].json` make plugin installations automatic and repeatable. You can share these configs across machines or team members.

## Prerequisites

- [Pi Coding Agent](https://pi.dev) 1.5.1 or newer.
- [Git](https://git-scm.com) 2.25 or newer.
- [pi-subagents](https://pi.dev/packages/pi-subagents) 0.88.1 or newer (optional but recommended; install with `pi install npm:pi-subagents`)
- [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter) 7.0.1 or newer (optional; install with `pi install npm:pi-mcp-adapter`). It supports more MCP features than Pi's built-in MCP.
- [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows) 3.15.0 or newer (optional but recommended; install with `pi install npm:@quintinshaw/pi-dynamic-workflows`)

## Usage

Install the Pi extension:

```bash
pi install npm:pi-claude-marketplace
```

Bootstrap the official Claude plugin marketplace (`anthropics/claude-plugins-official`):

```text
/claude:plugin bootstrap
```

List plugins available for installation:

```text
/claude:plugin list --available
```

Install a plugin:

```text
/claude:plugin install pr-review-toolkit@claude-plugins-official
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
/claude:plugin install context7-plugin@context7-marketplace
```

Reload so that Pi picks up the new plugins:

```text
/reload
```

Run a plugin:

```text
/pr-review-toolkit:review-pr
```

### Upgrading

After you upgrade the extension, run reset in the first session, then reload:

```text
/claude:plugin reset
/reload
```

Until you run reset, each load shows one warning for each scope that an earlier release wrote. A load is the start of a session or a `/reload`. Every `/claude:plugin` command except `reset`, `help`, and `reload` refuses and changes nothing. The skills and commands that the earlier release staged still load.

With no `--scope`, reset runs only on each scope whose `state.json` this release does not read. These are the scopes that show the warning. If no scope shows it, reset runs on the project scope and on the user scope. Reset deletes the data directory of every plugin in each scope that it runs on. Keep the plugin data with `--keep-data`.

A reset of the project scope reads the user scope. If an earlier release also wrote the user scope, run reset with no `--scope`, or reset the user scope first. In that case, the warning for the project scope names reset with no `--scope`.

The project scope belongs to one project. Any other project shows its own warning until you reset its project scope. In each of those projects, run `/claude:plugin reset`, then `/reload`. When only the project scope shows the warning, reset runs only on the project scope, and the user-scope plugins keep their data.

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

The model sees each tool of a plugin MCP server as `mcp__plugin_<plugin>_<server>__<tool>`. This is the name that Claude Code gives the tool. The name of the server depends on the MCP implementation that Pi runs:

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

Plugin hooks see the server part of a tool name as Claude Code writes it. For more information, see [Server and tool names](docs/mcp-compatibility.md#server-and-tool-names), [Name length](docs/mcp-compatibility.md#name-length), and [Tool name mapping](docs/hooks-compatibility.md#tool-name-mapping).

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

This extension tracks marketplaces and plugins in desired-state configuration files. A configuration file lists the marketplaces and plugins that you want installed. Commands such as `marketplace add` and `install` update the config, and you can also edit it by hand. Each scope, user and project, has its own config:

| Scope     | File path                         |
| --------- | --------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.json` |
| `project` | `<cwd>/.pi/claude-plugins.json`   |

For example:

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
    "pr-review-toolkit@claude-plugins-official": {},
    "context7-plugin@context7-marketplace": {}
  }
}
```

You can commit the project config to version control. Then you can install a standard set of plugins in a fresh checkout of the project.

A load is the start of a session or a `/reload`. By default, a load does not install or remove anything.

To see the changes that your configs need, run `/claude:plugin pending`. To apply them, run `/claude:plugin apply`. Then run `/reload` so that Pi loads the result.

```text
/claude:plugin pending
/claude:plugin apply
/reload
```

### Autoapply

To apply the configs at each load, turn on `autoapply`:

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

To see the value in effect, run `/claude:plugin autoapply` with no value. A new value takes effect at the next load.

### Scopes and layers

Each scope has two layers. The base layer is `claude-plugins.json`. The local layer is `claude-plugins.local.json` in the same directory:

| Scope     | File path                               |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

The desired state of a scope is its two configs merged. A value in the local config overrides the same value in the base config.

Commands write the base config of the user scope by default. To write the project scope, add `--scope project`. To write the local config, add `--local`:

```text
/claude:plugin marketplace add upstash/context7 --local
/claude:plugin install context7-plugin@context7-marketplace --local
```

The `pending` and `apply` commands work on both scopes. To limit them to one scope, add `--scope user` or `--scope project`.

Any of the four configs can set `autoapply`. The most specific config that sets it wins. The order is: project local, project base, user local, user base. To set the key in a local config, add `--local` to the `autoapply` command. If a config is not valid, the load applies nothing and reports the config.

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
    "context7-plugin@context7-marketplace": { "enabled": false }
  }
}
```

The `disable` and `enable` commands change a plugin and write its `enabled` key to the config.

```text
/claude:plugin disable context7-plugin@context7-marketplace
/claude:plugin enable context7-plugin@context7-marketplace
```

For more information, see [Plugin enablement](docs/plugin-enablement.md).

## Command reference

This extension mirrors Claude Code's `/plugin` command. Use `/claude:plugin` in Pi for marketplace and plugin operations. After you install, uninstall, update, or reinstall plugins, reload Pi. Then Pi discovers the changed resources. In Pi's terminal, run `/reload`. Over RPC, which has no `/reload`, run `/claude:plugin reload`. A one-shot run, such as `pi -p`, needs no reload, because the next run loads the change. If you edit a config by hand, run `/claude:plugin apply` before you reload.

### Marketplace

Add a marketplace from a GitHub repository `owner/repo` shorthand.

```text
/claude:plugin marketplace add upstash/context7
```

> [!NOTE]
> A private repository needs git authentication on your machine. For more information, see [Git authentication](docs/git-authentication.md).

Add the same marketplace from a GitHub URL.

```text
/claude:plugin marketplace add https://github.com/upstash/context7-marketplace
```

Pin a GitHub marketplace to a branch, tag, or commit with a `#ref` suffix.

```text
/claude:plugin marketplace add https://github.com/upstash/context7-marketplace#v1.0.30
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
/claude:plugin marketplace add upstash/context7-marketplace --scope project
```

List configured marketplaces.

```text
/claude:plugin marketplace list
/claude:plugin marketplace ls
```

Show details for one marketplace.

```text
/claude:plugin marketplace info context7-marketplace
/claude:plugin marketplace info context7-marketplace --scope user
```

Update one marketplace. If you omit the name, the command updates all marketplaces.

```text
/claude:plugin marketplace update context7-marketplace
/claude:plugin marketplace update
```

Remove a marketplace and uninstall its plugins. A dependency that another plugin still needs stays installed.

```text
/claude:plugin marketplace remove context7-marketplace
/claude:plugin marketplace rm context7-marketplace
```

### Autoupdate

Autoupdate is a setting for each marketplace. It controls what happens when the marketplace updates:

- If autoupdate is on, the extension updates the marketplace and its installed plugins in the background. The update starts after the first message of a `tui` session, with a random delay of up to ten minutes. A manual `marketplace update` also updates the installed plugins of the marketplace.
- The background update changes the marketplaces of the project scope only when Pi trusts the project.
- If autoupdate is off, `marketplace update` refreshes only the list of plugins in the marketplace.

Turn autoupdate on or off for one marketplace.

```text
/claude:plugin marketplace autoupdate context7-marketplace
/claude:plugin marketplace noautoupdate context7-marketplace
```

If a marketplace has no autoupdate setting, autoupdate is off. Official Claude marketplaces are the exception, as in Claude Code. An official marketplace is one with a name that Claude Code reserves for Anthropic, such as `claude-plugins-official`. Autoupdate is on by default for these marketplaces, except for `knowledge-work-plugins` and `first-party-plugins`.

### Plugin

Browse plugins interactively across configured marketplaces. In interactive mode, running bare `/claude:plugin` also opens the browser.

```text
/claude:plugin browse
/claude:plugin
```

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

Show details for one plugin.

```text
/claude:plugin info context7-plugin@context7-marketplace
```

Install a plugin with the `<plugin>@<marketplace>` format.

```text
/claude:plugin install context7-plugin@context7-marketplace
```

Install in the project scope instead of the user scope.

```text
/claude:plugin install context7-plugin@context7-marketplace --scope project
```

A plugin can declare the other plugins it needs. The install adds them too, into the same scope. For more information, see [Dependency resolution](docs/dependency-resolution.md).

Update one installed plugin, every installed plugin from one marketplace, or all installed plugins.

```text
/claude:plugin update context7-plugin@context7-marketplace
/claude:plugin update @context7-marketplace
/claude:plugin update
```

> [!NOTE]
> Agent definitions in plugins can name a preferred model for the agent, for example "sonnet" or "opus". This extension discards these models by default. To map them to Pi models as a best effort, use the `--map-model` option with `install` and `update`. It maps `sonnet`, `opus`, `haiku`, `fable`, `best`, and `opusplan`, with or without `[1m]`, to the models that Claude Code 2.1.328 selects on the Anthropic API, for example `claude-sonnet-5-5`. It keeps full `claude-` model IDs. An agent with `model: inherit` always gets `model: ""`, with or without `--map-model`. So it runs on the session's model, also in a workflow step. A `tools` entry `Agent` or `Task` lets an agent start any subagent, even if the entry names agent types, as in `Agent(helper)`. For more information, see [Customizing generated agents](docs/mcp-compatibility.md#customizing-generated-agents).

Reinstall one installed plugin, every installed plugin from one marketplace, or all installed plugins.

```text
/claude:plugin reinstall context7-plugin@context7-marketplace
/claude:plugin reinstall @context7-marketplace
/claude:plugin reinstall
```

Limit reinstall to one scope with `--scope user` or `--scope project`. The flag can appear before or after the target:

```text
/claude:plugin reinstall --scope project
/claude:plugin reinstall @context7-marketplace --scope user
```

Uninstall a plugin.

```text
/claude:plugin uninstall context7-plugin@context7-marketplace
```

Keep the plugin's data directory with `--keep-data`.

```text
/claude:plugin uninstall context7-plugin@context7-marketplace --keep-data
```

Also remove the dependencies that no remaining plugin needs with `--prune`.

```text
/claude:plugin uninstall context7-plugin@context7-marketplace --prune
```

You can uninstall a plugin that another installed plugin needs. Its row names the enabled dependents as `{dependents unsatisfied}`. The next `/claude:plugin apply` installs the plugin again as a dependency, because the dependents still declare it. If that install fails, `apply` disables those dependents. For more information, see [Dependency resolution](docs/dependency-resolution.md).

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

Reload Pi with a command: `/claude:plugin reload`. In Pi's terminal, it does what `/reload` does. Over RPC, which has no `/reload`, it is how you reload. A one-shot run refuses it, because its next run loads the changes. While Pi works on a prompt, the command refuses and reloads nothing. Run it again when the prompt is done.

```text
/claude:plugin reload
```

Reset deletes what this extension built for a scope, then builds it again from the scope's config files.

```text
/claude:plugin reset
/claude:plugin reset --scope project
/claude:plugin reset --scope user --keep-data
```

Reset removes these items from the scope:

- the extension's state, clones, caches, and staged skills and commands
- the agent files that the extension generated
- the extension's entries in `mcp-adapter.json` and `mcp.json`
- the workflow files that the extension saved
- the extension's servers in Pi's built-in MCP

It also removes what an earlier release of the extension left in these places. Your own agents, MCP servers, and workflows stay.

Then reset adds every marketplace and installs every plugin that `claude-plugins.json` and `claude-plugins.local.json` declare, as `apply` does. A plugin installs at the version that its marketplace lists now. If the plugin's entry in the marketplace pins a branch, tag, or commit, the plugin installs from that pin. A plugin with `"enabled": false` installs disabled. A plugin whose config entry has no `enabled` value installs enabled, even if its marketplace or the plugin itself sets `defaultEnabled: false`. Here reset differs from `apply`, which installs such a plugin disabled and writes `"enabled": false` to the config. A plugin's dependencies install with it. Reset never installs with `--partial`, so a plugin that needs it shows as failed in the result. After the reset, install it in the scope that the failed row names, with `/claude:plugin install --partial <plugin>@<marketplace> --scope <scope>`.

Reset never changes a config file that exists. If the scope has installation records but no `claude-plugins.json`, reset first writes that file from the records. If reset cannot read the records, it changes nothing in the scope. If a config file of the scope is not valid, or a config file declares a plugin but not the plugin's marketplace, reset removes nothing in the scope. Its result reports the config error.

With no `--scope`, reset runs only on each scope whose `state.json` this release does not read, such as a scope that an earlier release wrote. If this release reads the `state.json` of both scopes, reset runs on both. When reset runs on both scopes, it removes the items from the project scope, then from the user scope. Then it builds the user scope again, and then the project scope, because the project scope reads the user scope.

Reset deletes the data directory of every plugin in each scope that it runs on, and it asks for no confirmation. Keep the plugin data with `--keep-data`.

Run `/reload` after reset, as after `apply`.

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

Bootstrap is a one-step setup. It adds the official Anthropic marketplace, `claude-plugins-official`, in the user scope. Autoupdate is on by default for this marketplace. If the marketplace is already added, bootstrap does not change its [autoupdate](#autoupdate) setting.

```text
/claude:plugin bootstrap
```

### Import

The `import` command adds marketplaces and plugins already defined in Claude Code settings.

```text
/claude:plugin import
```

By default, the import adds each marketplace and plugin to the same scope it has in Claude Code. You can also limit the import to a specific scope.

```text
/claude:plugin import --scope user
/claude:plugin import --scope project
```

The import skips plugins that Pi cannot install because of unsupported components. It shows a warning for each one.

## Contributing

Read [CONTRIBUTING](CONTRIBUTING.md) and [CODE_OF_CONDUCT](CODE_OF_CONDUCT.md).

## AI disclaimer

The author developed this project with AI agent engineering practices. It uses the [Open GSD](https://www.opengsd.net/) spec-driven development system.

The author vibe-coded a prototype until it was feature-complete for a first release, then extracted and reviewed a PRD from the implementation.

The PRD then guided GSD through the discussion, planning, and implementation phases of a new implementation.

## License

The MIT License covers this project. For details, read the [COPYING](COPYING) file.

Copyright 2026 [Alessandro Colomba](https://github.com/acolomba)
