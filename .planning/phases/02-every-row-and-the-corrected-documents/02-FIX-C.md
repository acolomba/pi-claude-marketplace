# Fixes, part C: marketplaces, commands, manifest, MCP, components, settings

Commits: `e352bdc` holds the scenarios, the steps, and the MCP rows. `3ab1449` holds the other rows and the maps.

34 findings: 2 of the review and 32 of the row audit. All 34 are closed. No row became `open`.

## Findings of the review

| Finding | What was done | Commit |
| --- | --- | --- |
| WR-02, a credential in the `url` | The scenario in `configuration.feature` now holds `${ANTHROPIC_API_KEY}` in the `url` too, its title says `url and headers`, and the row cites the new title. A second scenario in `builtin-values.feature` shows the same for Pi's built-in MCP. Both failed while the code treated the `url` as a plain field, and both pass with the real code. | `e352bdc` |
| IN-02, `CLAUDE_CONFIG_DIR` | The scenario names a folder with a settings file and adds the marketplace of that file. The settings file in the home folder declares another marketplace, which is not added. It failed while the code did not read the variable. The step for variables of a run now fills tokens such as `{project dir}`. | `e352bdc` |

## Rows of the audit

| Row | Verdict | What was done | Commit |
| --- | --- | --- | --- |
| `cli.plugin.help` | false | Reworded: the list of the plugin commands, with no word about options. The page of Claude Code says only that its help prints the list of the subcommands, so there is no limit. No page under `docs/` had the wrong sentence. | `3ab1449` |
| `cli.plugin.install` | cite | Cites the scenario of a new session | `3ab1449` |
| `cli.plugin.marketplace.add` | cite | Cites the `https` address and the import at a tag | `3ab1449` |
| `cli.plugin.marketplace.update` | cite | Cites the scenario that lists a newly offered plugin | `3ab1449` |
| `cli.plugin.uninstall` | cite | Cites the reload after an uninstall | `3ab1449` |
| `cli.plugin.uninstall.keep-data` | write | New scenario: a later install finds the saved file | `e352bdc`, `3ab1449` |
| `manifest.command.source` | cite | Cites the map entry whose key differs from the file | `3ab1449` |
| `manifest.plugin.dependencies.version` | cite | Cites the choice between two plain releases | `3ab1449` |
| `manifest.plugin.version` | write | New scenario: an update skips files that changed under one version | `e352bdc`, `3ab1449` |
| `manifest.variable.CLAUDE_PROJECT_DIR` | write | New scenario: an agent of the project scope | `e352bdc`, `3ab1449` |
| `marketplace.behavior.entry-is-the-manifest` | note | Note about `strict: false` | `3ab1449` |
| `marketplace.behavior.submodules-of-a-marketplace` | reword | Says that a plugin that is the whole marketplace gets all submodules or none | `3ab1449` |
| `marketplace.entry.description` | write | New scenario of `info`. One of its two citations of `search` was removed for room in the file. | `e352bdc`, `3ab1449` |
| `marketplace.entry.name` | write | New scenario: `plugin.json` holds another name | `e352bdc`, `3ab1449` |
| `marketplace.entry.skills` | write | New scenario: a plugin that is not the whole marketplace | `e352bdc`, `3ab1449` |
| `marketplace.entry.version` | write | New scenario: an update keeps a skill that the entry dropped under one version | `e352bdc`, `3ab1449` |
| `marketplace.source.directory.source` | note | Note: read in the code only | `3ab1449` |
| `marketplace.source.git-subdir.source` | note | Note: read in the code only | `3ab1449` |
| `marketplace.source.git.source` | note | Note: read in the code only | `3ab1449` |
| `mcp.behavior.credential-variables-for-remote-servers` | note | Two scenarios in place of the note, as for WR-02 | `e352bdc` |
| `mcp.behavior.resources-as-tools` | write | New scenario: the model lists the resources with Pi's own tool. The note says how pi-mcp-adapter does it. | `e352bdc` |
| `mcp.behavior.tool-names` | cite | Cites two hook matchers and one tool limit of a skill | `e352bdc` |
| `mcp.behavior.variables-in-fields` | note | Note about `command`, `args`, and `url` | `e352bdc` |
| `mcp.field.request_timeout_ms` | note | Note, which points to the row of `timeout` | `e352bdc` |
| `mcp.field.timeout` | open | Stays `shipped-with-limit`: a new scenario shows a call that ends at the timeout, under both MCP programs. The stub server can now delay an answer. The note says that no scenario shows a server that reports progress. | `e352bdc` |
| `mcp.field.type.sse` | open | Stays `shipped-with-limit`: a new scenario lists and calls a server over SSE. The loopback server can now speak SSE. | `e352bdc` |
| `plugin.behavior.bin-folder-on-the-path` | cite | Cites the plugin of the user scope. The note names the disabled plugin, which only a unit test shows. | `3ab1449` |
| `plugin.behavior.node-and-bun-packages` | note | Note about MCP servers, and about a marketplace from a local folder. Claude Code does not install the packages there either, so there is no limit. `bun.lock` has a row of its own, so the note leaves it out. | `3ab1449` |
| `env.var.CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` | note | Note, and the new outline of the update command | `e352bdc`, `3ab1449` |
| `env.var.CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` | note | Note about the two minutes | `3ab1449` |
| `env.var.DISABLE_AUTOUPDATER` | write | New outline: a command still updates | `e352bdc`, `3ab1449` |
| `env.var.DISABLE_UPDATES` | write | The same outline, and a note about an update of Pi | `e352bdc`, `3ab1449` |

## Behaviors that did not work

None. Each new scenario failed first, with a wrong expected value, with its setup taken away, or with the code changed for that run only. Then it passed.

## Left as it is

- `parity/marketplaces.json` is close to the limit of 58 KB that `02-area.mjs` sets. The new texts there are short for that reason. The next text of some length needs a split of the file.
- The limit of `mcp.field.timeout` (progress starts the time again) is read in the code and in no scenario.
- `02-MAP.json` was written by `join` on this branch only. After the branches of this phase are merged, run `join` again.

## Threat Flags

None -- no security-relevant surface was introduced. The changes are scenarios, stand-ins of the test harness, and texts.
