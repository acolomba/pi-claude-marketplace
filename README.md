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

This extension installs plugins from Claude plugin marketplaces that contain these components:

- Commands.
- Skills.
- Agents. Requires [pi-subagents](https://pi.dev/packages/pi-subagents). An agent's MCP grants follow the MCP implementation in use. An agent's `Workflow` grant is dropped, because Claude Code gives the Workflow tool to no subagent. Agents in subfolders get their folder names, as in Claude Code, for example `demo:review:security`.
- Hooks. Partial support. For more information, see [Hook compatibility](docs/hooks-compatibility.md).
- MCP servers. Uses Pi's built-in MCP or, for more MCP features, [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter). For more information, see [MCP compatibility](docs/mcp-compatibility.md).
- Workflows. Requires [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows). For more information, see [Workflow compatibility](docs/workflows-compatibility.md).

Plugins that contain both supported and unsupported components can be partially installed. A partially installed plugin may fail to work as intended.

The `/claude:plugin` command manages Claude marketplaces and plugins, like Claude Code's `/plugin`. Desired-state configs in `[~/].pi/agent/claude-plugins[.local].json` make plugin installations automatic and repeatable. You can share these configs across machines or team members.

## Prerequisites

- [Pi Coding Agent](https://pi.dev) 1.5.1 or newer
- [Git](https://git-scm.com) 2.25 or newer, on your `PATH`. A marketplace or plugin that comes from a git repository needs it: a GitHub `owner/repo`, a git URL, an SSH address, or a `git-subdir` source. A marketplace from a local path, its local plugins, and a marketplace from a hosted `marketplace.json` URL need no git. A command that needs git and cannot find it fails as `{git missing}`.
- [pi-subagents](https://pi.dev/packages/pi-subagents) 0.87.0 or newer (optional but recommended, `pi install npm:pi-subagents`)
  - Ambient direct MCP tools in unrestricted and exclusion-only background agents require pi-subagents 0.88.1 or newer.
- [pi-mcp-adapter](https://pi.dev/packages/pi-mcp-adapter) 7.0.1 or a later 7.x release (optional, `pi install npm:pi-mcp-adapter`). It supports more MCP features than Pi's built-in MCP.
- [@quintinshaw/pi-dynamic-workflows](https://pi.dev/packages/@quintinshaw/pi-dynamic-workflows) 3.15.0 or newer (optional but recommended, `pi install npm:@quintinshaw/pi-dynamic-workflows`)

### Git authentication

To clone a private repository, git uses the credentials that your machine already has, as in Claude Code. For an ssh address, git uses your ssh key or your ssh agent. For an `https://` address, git uses a git credential helper, a program that stores passwords and tokens for git. To set up a credential helper, use one of these methods:

- For GitHub, run `gh auth login`, then run `gh auth setup-git`.
- For GitLab, run `glab auth setup-git`.
- For any host, install [Git Credential Manager](https://github.com/git-ecosystem/git-credential-manager).

The extension never asks you to sign in. It reads no token from an environment variable such as `GITHUB_TOKEN`.

A plugin from a GitHub `owner/repo` source clones over SSH. Off Windows, the extension first runs your own ssh to test the sign-in to github.com. When the test finds that your ssh does not sign in, and you have no ssh setting of your own, the extension clones over HTTPS first and retries over SSH. Your own ssh settings are `GIT_SSH_COMMAND`, `GIT_SSH`, `core.sshCommand`, a git `insteadOf` rule for the address, and an ssh proxy for github.com. On Windows, the extension clones over SSH first. It tries HTTPS only after an SSH key or host key failure, and only when you have no ssh setting of your own. If HTTPS also fails, it tries SSH once more. `update`, `reinstall`, and dependency moves follow the same rules. A GitHub dependency with a version range reads its release tags over SSH. If that read fails for a dependency from a `github` source, the extension reads the tags again over HTTPS. To use HTTPS everywhere, set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`. The extension then skips the ssh test, and a source that you write as an SSH address still clones as written. For the full rules, see [Environment variables](docs/env-vars.md#variables-that-choose-the-github-transport).

If a clone or a fetch fails, the message shows what git printed, with passwords and tokens removed. It also says how to fix the problem. The extension stops a git command that runs longer than 120 seconds. To set a different limit, start Pi with `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` set to a number of milliseconds.

#### Tokens from an earlier release

An earlier release of this extension could sign you in to GitHub or GitLab with a one-time code. It stored the token in your git credential helper. The token stays there, and git continues to use it. The extension never deletes it.

To remove the GitHub token, run this command, or delete the `github.com` entry in your keychain app:

```bash
printf 'protocol=https\nhost=github.com\nusername=x-access-token\n\n' | git credential reject
```

The command names the username of the old sign-in, so your other credentials for `github.com` stay.

A GitLab token from the old sign-in expires after about two hours. Before it expires, set up `glab auth setup-git`, Git Credential Manager, or an ssh key. To remove the old GitLab token, run this command:

```bash
printf 'protocol=https\nhost=gitlab.com\nusername=oauth2\n\n' | git credential reject
```

### Environment variables

These environment variables change how the extension runs git:

- `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS`: the time limit of each git command, in milliseconds. Use a whole number above 0. A number above 2147483647 counts as 2147483647. Any other value keeps the default of 120000.
- `CLAUDE_CODE_PLUGIN_PREFER_HTTPS`: with `1`, `true`, `yes`, or `on`, a GitHub `owner/repo` source and every GitHub tag read use HTTPS, with no ssh test. A source that you write as an SSH address stays as written.
- `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE`: with `1`, `true`, `yes`, or `on`, a marketplace update that cannot reach its remote keeps the current copy and shows a warning, instead of failing.
- `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL`: an `https://` base URL that every GitHub address goes to, SSH addresses included. It cannot hold a user name, a password, a query, a fragment, or `=`. An empty value counts as unset. A base that breaks these rules fails the command that reads it. While it is set, the extension runs no ssh test and makes no SSH attempt.
- `PI_CLAUDE_MARKETPLACE_DEBUG`: with `1`, the extension writes a debug log to standard error. The log names each git command that failed, and no line shows a password or a token.
- `GIT_ALLOW_PROTOCOL`: the list of protocols that git may use, with each name separated by `:`. A name must match exactly. The extension blocks each of `https`, `http`, `ssh`, and `file` that your list leaves out.
- `GIT_SSH_COMMAND` and `GIT_SSH`: your own ssh command. When you set either one, a plugin from a GitHub `owner/repo` source clones over SSH, with no ssh test. `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` and `PI_CLAUDE_MARKETPLACE_GITHUB_BASE_URL` take priority over them.

### Git submodules

The extension fetches git submodules when it clones a plugin or a marketplace. A submodule is a git repository that another repository includes at a fixed commit.

Git releases before these versions have known security flaws when they clone a repository that has submodules. Each list names the first fixed version of each release line:

- CVE-2024-32002: 2.39.4, 2.40.2, 2.41.1, 2.42.2, 2.43.4, 2.44.1, and 2.45.1.
- CVE-2025-48384: 2.43.7, 2.44.4, 2.45.4, 2.46.4, 2.47.3, 2.48.2, 2.49.1, and 2.50.1.

Linux distributions often add these fixes to an older git version and keep its version number. For example, Debian 12 ships git 2.39.5 with the CVE-2025-48384 fix. So the output of `git --version` does not tell you if your git has a fix. To find out, read the changelog of your git package or the security notices of your system.

Your system's own updates are what keep git safe. Install them regularly:

- On Debian and Ubuntu, `apt` updates the `git` package.
- On macOS, Software Update installs new Command Line Tools, which contain `/usr/bin/git`.
- On Windows, `git update-git-for-windows` updates Git for Windows.

If you installed git in another way, such as with Homebrew, update it in that way.

Git refuses a submodule whose URL is a local path or a `file://` URL. The extension turns off submodule URLs that run an `ext::` command. A plugin or a marketplace with such a submodule fails as `{unsupported source}`. `GIT_ALLOW_PROTOCOL` is a git environment variable that lists the protocols git can use. If you set it, the extension blocks each of `https`, `http`, `ssh`, and `file` that your list leaves out.

## Usage

For scripts, see [JSON output](docs/json-output.md).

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

Add another plugin:

```text
/claude:plugin install context7-plugin@context7-marketplace
```

Then reload:

```text
/reload
```

Run a plugin:

```text
/pr-review-toolkit:review-pr
```

### Name mapping

This extension prefixes command and skill names with the plugin name. If the name already starts with the plugin name and `-`, this extension removes that common part.

Commands use a colon (`:`) on POSIX and a dot (`.`) on Windows:

| Plugin name | Command name | Pi name (POSIX) | Pi name (Windows) |
| ----------- | ------------ | --------------- | ----------------- |
| `foo`       | `bar`        | `/foo:bar`      | `/foo.bar`        |
| `foo`       | `foo-bar`    | `/foo:bar`      | `/foo.bar`        |
| `foo`       | `foo`        | `/foo:foo`      | `/foo.foo`        |

A command also has aliases in interactive sessions and over RPC. Claude Code names a command with the plugin name, a colon, and the path of the command file in `commands/` without `.md`, with each `/` changed to a colon. When that name is different from the Pi name and the command's frontmatter does not set `name`, the command also answers to it. For example, `foo-bar` in plugin `foo` is listed as `/foo:bar` and also answers to `/foo:foo-bar`. If the command's frontmatter sets `name`, the command also answers to `/<plugin>:<name>`, and to `/<name>` when the name has no colon. For example, `bar` with frontmatter `name: baz` in plugin `foo` also answers to `/foo:baz` and `/baz`, as Claude Code names it `/foo:baz`. If two commands set the same `name`, the first command gets the alias. An alias that is the Pi name of another command is not added. A skill keeps an alias that it already has. Command aliases use a colon on every platform.

Skills use Pi's `/skill:` form and also have aliases in interactive sessions and over RPC:

| Plugin name | Skill name                          | Pi skill form    | Aliases                        |
| ----------- | ----------------------------------- | ---------------- | ------------------------------ |
| `foo`       | `bar`                               | `/skill:foo-bar` | `/foo:bar`                     |
| `foo`       | `foo-bar`                           | `/skill:foo-bar` | `/foo:foo-bar`                 |
| `foo`       | `foo`                               | `/skill:foo`     | `/foo:foo`                     |
| `foo`       | `bar`, with frontmatter `name: baz` | `/skill:foo-bar` | `/foo:bar`, `/foo:baz`, `/baz` |

The aliases are the names that Claude Code gives a skill. The skill name is the name of the skill's folder. If the skill's frontmatter sets `name`, the skill also answers to `/<plugin>:<name>`, and to `/<name>` when the name has no colon. For more information, see [Skill and command compatibility](docs/skills-commands-compatibility.md).

Plugin MCP servers get the names that Claude Code gives them. The model sees each tool as `mcp__plugin_<plugin>_<server>__<tool>`. pi-mcp-adapter stores each server under a key that ends with `_`. Pi's built-in MCP registers each server as `plugin_<plugin>_<server>`, with no `_` at the end. Under Pi's built-in MCP, the model sees each `-` of a tool name as `_`, and Pi cuts a tool name that is longer than 64 characters. For more information, see [Name length](docs/mcp-compatibility.md#name-length). `/claude:plugin info` shows each server as `plugin:<plugin>:<server>`. Plugin hooks see the server part of a tool name as Claude Code writes it. For more information, see [Tool name mapping](docs/hooks-compatibility.md#tool-name-mapping).

| Plugin name | `mcpServers` key | Adapter server key  | Built-in server name | Tool names                                                                            | Name shown by `info` |
| ----------- | ---------------- | ------------------- | -------------------- | ------------------------------------------------------------------------------------- | -------------------- |
| `foo`       | `api`            | `plugin_foo_api_`   | `plugin_foo_api`     | `mcp__plugin_foo_api__<tool>`                                                         | `plugin:foo:api`     |
| `foo`       | `my.db`          | `plugin_foo_my_db_` | `plugin_foo_my_db`   | `mcp__plugin_foo_my_db__<tool>`                                                       | `plugin:foo:my.db`   |
| `foo`       | `my-db`          | `plugin_foo_my-db_` | `plugin_foo_my-db`   | `mcp__plugin_foo_my-db__<tool>` (adapter), `mcp__plugin_foo_my_db__<tool>` (built-in) | `plugin:foo:my-db`   |
| `bar`       | `api`            | `plugin_bar_api_`   | `plugin_bar_api`     | `mcp__plugin_bar_api__<tool>`                                                         | `plugin:bar:api`     |

### Scoping

You can install marketplaces and plugins in the user scope or the project scope. The default is user scope.

The project scope inherits the user scope. So you can install a plugin from a user-scope marketplace into the project scope.

You can also install the same plugin in both the user and project scopes. Then the user-scope plugin takes precedence.

### Partially available plugins

Some plugins contain unsupported components: an unmappable hook, an LSP server, a theme, an MCP server that the MCP implementation Pi runs cannot run (pi-mcp-adapter or Pi's built-in MCP), or an MCP bundle. To install or update these plugins partially, pass the `--partial` option. This extension installs the supported components and ignores the unsupported ones.

A plugin with no supported component is unavailable. The `--partial` option cannot install it.

List partially available plugins.

```text
/claude:plugin list --partial
```

Install a partially available plugin. Put `--partial` first to enable argument completion for partially available plugins. Without that flag, completion excludes them.

```text
/claude:plugin install --partial hookify@claude-plugins-official
```

## Configuration files

Each scope declares its marketplaces and plugins in two layers: the base layer and the local layer. The file of a layer is its config. The base config, `claude-plugins.json`, is under the scope root.

| Scope     | File path                         |
| --------- | --------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.json` |
| `project` | `<cwd>/.pi/claude-plugins.json`   |

The configs of a scope are the desired state of its marketplaces and plugins. The catalog of a marketplace is the list of plugins and versions that it offers. A new session or `/reload` does not change your installed plugins, unless you turn on [autoapply](#autoapply). It only lists the changes that your configs and the marketplace catalogs need.

To see those changes, run `/claude:plugin pending`. To make them, run `/claude:plugin apply`. Then run `/reload` so that Pi loads the result.

```text
/claude:plugin pending
/claude:plugin apply
/reload
```

Whether Pi applies a declared plugin's components depends on the entry's optional `enabled` key and on the install-time default the plugin author declares. For more information, see [Plugin enablement](docs/plugin-enablement.md).

### Autoapply

To make each new session and `/reload` apply your configs, turn on `autoapply`:

```text
/claude:plugin autoapply on
```

This sets the top-level `autoapply` key of a config to `true`. Like `enable`, it writes the user base config unless you add `--scope project` or `--local`. `/claude:plugin autoapply off` sets the key to `false`. Run `/claude:plugin autoapply` with no value to see the value in effect, the config that sets it, and each config's own value. With `--scope` or `--local`, it lists only those configs. A set does not run `apply`: the next load reads the new value. You can also edit the key by hand:

```json
{
  "autoapply": true,
  "plugins": { "context7-plugin@context7-marketplace": {} }
}
```

The default is `false`. When `autoapply` is on, the load runs `/claude:plugin apply` for both scopes before Pi looks for skills and prompts. So the plugins that it installs are ready in the same session. The load can clone repositories from the network, as `apply` does. A failed change shows as a failed row and stays in `pending`. The next load tries it again.

Any config can set `autoapply`. The most specific config that sets it wins, in this order: the project local config, the project base config, the user local config, and the user base config. If a config is not valid, for example because `autoapply` is not `true` or `false`, the load does not apply anything and reports the config.

A user config cannot turn off a project's `autoapply`, because the project configs are more specific. To stop it on your machine, set `"autoapply": false` in the project local config. A load never asks you for a credential. If a clone needs a credential that your machine does not have, its row fails as `{authentication required}`. Set up [Git authentication](#git-authentication), then run `/claude:plugin apply`.

> [!WARNING]
> A project's base config is usually in version control. If it sets `autoapply` to `true`, starting `pi` in that project installs its plugins, hooks and MCP servers included, with no prompt. Read `.pi/claude-plugins.json` before you start `pi` in a project that you cloned. Claude Code has no such setting: it does not install a plugin that only a project's settings enable, and you install it with a command.

### The local config

The local config, `claude-plugins.local.json`, is next to the base config.

| Scope     | File path                               |
| --------- | --------------------------------------- |
| `user`    | `~/.pi/agent/claude-plugins.local.json` |
| `project` | `<cwd>/.pi/claude-plugins.local.json`   |

The local config overrides entries from the base config. To write to the local config, add `--local`:

```text
/claude:plugin marketplace add upstash/context7 --local
/claude:plugin install context7-plugin@context7-marketplace --local
```

### Gitignore convention

In the project scope, commit the base config, `claude-plugins.json`. Then your collaborators install the same marketplaces and plugins. Keep the local config, `claude-plugins.local.json`, out of version control. Add this line to your project's `.gitignore`:

```text
.pi/claude-plugins.local.json
```

User-scope configs live in your home directory. They are personal and never shared.

## Command reference

This extension mirrors Claude Code's `/plugin` command. Use `/claude:plugin` in Pi for marketplace and plugin operations. After you install, uninstall, update, or reinstall plugins, reload Pi. Then Pi discovers the changed resources. In Pi's terminal, run `/reload`. Over RPC, which has no `/reload`, run `/claude:plugin reload`. A one-shot run, such as `pi -p`, needs no reload, because the next run loads the change. If you edit a config by hand, run `/claude:plugin apply` before you reload.

### Marketplace

Add a marketplace from a GitHub repository `owner/repo` shorthand.

```text
/claude:plugin marketplace add upstash/context7
```

> [!NOTE]
> A private repository needs git authentication on your machine. For more information, see [Git authentication](#git-authentication).

Add the same marketplace from a GitHub URL.

```text
/claude:plugin marketplace add https://github.com/upstash/context7-marketplace
```

Pin a GitHub marketplace to a branch, tag, or commit with a `#ref` suffix.

```text
/claude:plugin marketplace add https://github.com/upstash/context7-marketplace#v1.0.30
```

Add a marketplace over SSH with an scp-style address. Your own `ssh` and its keys make the connection. As in Claude Code, the command line does not accept `ssh://` URLs.

```text
/claude:plugin marketplace add git@github.com:upstash/context7-marketplace.git
```

An `owner/repo` shorthand clones over SSH when your ssh signs in to github.com, and over HTTPS otherwise. To always use HTTPS, set `CLAUDE_CODE_PLUGIN_PREFER_HTTPS=1`.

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

#### Remote plugins

Marketplaces can declare remote plugins hosted in a different Git repository. You can list them with the `--remote` option.

```text
/claude:plugin list --remote
```

This extension fetches remote plugin repositories only when needed. So `/claude:plugin info` does not resolve their components. To fetch the repository of one plugin, pass the `--fetch` option.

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
