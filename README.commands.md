# Commands

<!-- markdownlint-disable MD033 -->

<p align="center">
  <img src="https://media.githubusercontent.com/media/acolomba/pi-claude-marketplace/refs/heads/main/demos/bootstrap.gif" alt="Install feature-dev with commands" width="720">
</p>
<!-- markdownlint-enable MD033 -->

## Overview

This extension mirrors Claude Code's `/plugin` command. Use `/claude:plugin` in Pi for marketplace and plugin operations. After you install, uninstall, update, or reinstall plugins, reload Pi. Then Pi discovers the changed resources. In Pi, enter `/reload`. Over RPC, which has no `/reload`, run `/claude:plugin reload`. A one-shot run, such as `pi -p`, needs no reload, because the next run loads the change. If you edit a config by hand, run `/claude:plugin apply` before you reload.

## Get started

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

## Reference

For a summary, run `/claude:plugin help` or `/claude:plugin help <command>`.

For one JSON result, add `--json` to `install`, `update`, `uninstall`, `enable`, `disable`, `list`, `configure` or the marketplace commands `add`, `list`, `update` and `remove`. In JSON and RPC modes, read the `claude-plugin-result` entry. The terminal and print mode use a notification.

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

Open the browser in Pi with either command.

```text
/claude:plugin browse
/claude:plugin
```

Use `manage` to open the Installed tab. Run `errors` to see warnings and errors from the last load. To turn off all enabled plugins in both scopes, run `disable --all` without a scope or layer.

#### plugin list

Use `--enabled` or `--disabled` to filter installed plugins. With `--json --data-size`, Pi measures each plugin's data folder. To measure one folder, put `<plugin>@<marketplace>` after `--data-size`.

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

If only one marketplace offers the plugin, use its name alone. If several match, Pi lists the choices. To add the marketplace and install the plugin in one step, use `install <plugin> --marketplace <source>`. If a Git repository has a catalog with one plugin, you can use `install <git-address>`.

Install a plugin with the `<plugin>@<marketplace>` format.

```text
/claude:plugin install context7@context7-marketplace
```

To set [options](README.md#plugin-options) during installation, use `--config` once per option. Use the form for secrets.

```text
/claude:plugin install grafana-mcp@claude-plugins-official --config grafana_url=https://grafana.example.com
```

Install in the project scope instead of the user scope.

```text
/claude:plugin install context7@context7-marketplace --scope project
```

A plugin can declare other plugins it needs. The install adds them too, into the same scope. For more information, see [Dependency resolution](docs/dependency-resolution.md).

#### plugin configure

In the terminal, browse [plugin options](README.md#plugin-options) by marketplace or open one plugin's form. In print, JSON and RPC modes, both commands request a read-only list.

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

```text
/claude:plugin update context7@context7-marketplace
/claude:plugin update @context7-marketplace
/claude:plugin update
```

Limit updates to one scope with `--scope user` or `--scope project`. The flag can appear before or after the target:

```text
/claude:plugin update --scope project
/claude:plugin update @context7-marketplace --scope user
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

Limit reinstalls to one scope with `--scope user` or `--scope project`. The flag can appear before or after the target:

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

Reload Pi with a command: `/claude:plugin reload`. In Pi, it does what `/reload` does. Over RPC, which has no `/reload`, it is how you reload. A one-shot run refuses it, because its next run loads the changes. While Pi works on a prompt, the command refuses and reloads nothing. Run it again when the prompt is done.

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

```text
/claude:plugin import
```

By default, the import adds each marketplace and plugin to the same scope it has in Claude Code. You can also limit the import to a specific scope.

```text
/claude:plugin import --scope user
/claude:plugin import --scope project
```

The import skips plugins that Pi cannot install because of unsupported components. It shows a warning for each one.

### Reset

Reset removes the files that the extension generated for the selected scopes. Pi then rebuilds the marketplaces and plugins declared in their configuration files. Reset keeps your own agents, MCP servers and workflows.

> [!WARNING]
> `/claude:plugin reset` runs without confirmation. It keeps saved plugin options and `data/_shared` but deletes all other plugin data in the selected scopes, even for plugins you already removed. To keep that data, add `--keep-data`.

```text
/claude:plugin reset
/reload
```

After an upgrade that needs reset, each load shows a warning, and the other `/claude:plugin` commands refuse until you run it. With no `--scope`, reset runs on the scopes that show the warning, or on both scopes when none does. To reset one scope, add `--scope user` or `--scope project`.

To reset only the project and keep its plugin data, run these commands.

```text
/claude:plugin reset --scope project --keep-data
/reload
/claude:plugin browse
```
