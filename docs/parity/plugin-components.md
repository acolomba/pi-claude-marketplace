<!-- Generated from the ledger files under parity/ by `npm run parity:render`. Do not edit. -->

# Components and options of a plugin

Each row is a component that a plugin can hold, a rule for its dependencies, or a field of an option that the plugin asks the user for. The fields of plugin.json itself stand in the manifest area.

This page is generated from the ledger files under `parity/`. To change it, edit the ledger and run `npm run parity:render`.

## Open (2)

This is not built, or nothing proves it, or it waits for a decision. The row names the requirement that will close it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `manifest.userConfig.sensitive` | Marks an option as secret: its input is masked, and its value goes to the credential store and not to `settings.json`. A part works today: the text of a skill, command, or agent shows a placeholder in place of the value. | POPT-02 | [2.1.358](https://code.claude.com/docs/en/plugins/manifest-reference#user-configuration) |
| `plugin.behavior.plugin-in-a-skills-folder` | Loads a plugin that lies in a skills folder, such as `~/.claude/skills/<plugin>/`, from where it is and with no install. Proposed: declined. The extension installs plugins from marketplaces and keeps its own records, so it loads nothing in place from the folders of Claude Code. | PLDG-09 | [2.1.358](https://code.claude.com/docs/en/plugins/loading#find-where-a-plugin-came-from) |

## Works, with a limit (1)

It works, but not in every case. Each limit has a reason: a gap, a decision, or a requirement that will close it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `manifest.userConfig.required` | Says that the plugin needs a value for the option, so the user cannot leave it empty. | No dialog asks for the value yet, so a plugin with a required option that has no default installs only with `--partial`, and the option stays unset. Reason: POPT-01<br>[A plugin with a required option that has no default is refused without --partial (PG-CORE-03)](../../features/plugin/options.feature)<br>[A plugin with an unset required option installs with --partial as partially installed (D-PG10-06)](../../features/plugin/options.feature) | [2.1.358](https://code.claude.com/docs/en/plugins/manifest-reference#user-configuration) |

## Declined (1)

The maintainer decided against this.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `plugin.behavior.mods` | Runs a plugin's own JavaScript or TypeScript handlers inside Claude Code, where they can change its interface and its behavior. | D-CPL-02 | [2.1.358](https://code.claude.com/docs/en/plugins/mods/overview) |

## Works (2)

It works, and the behavioral scenarios of the row run it.

| Id | Capability | Evidence | Claude Code |
| --- | --- | --- | --- |
| `manifest.userConfig.default` | Gives an option the value that hooks, skills, and MCP servers read while the user has set none. | [A hook receives each plugin option that has a default as CLAUDE\_PLUGIN\_OPTION\_KEY (PG-CORE-03)](../../features/hook/process.feature)<br>[A typed skill shows a plugin option by what the manifest declares for it (PG-CORE-03)](../../features/skill/options.feature)<br>[A plugin option reaches an argument of a stdio server (PG-CORE-03)](../../features/mcp-server/options.feature) | [2.1.358](https://code.claude.com/docs/en/plugins/manifest-reference#user-configuration) |
| `plugin.behavior.ranges-that-do-not-meet` | Refuses an install when two plugins ask for versions of one dependency that no single version can satisfy, and names the ranges. | [Installing a plugin whose dependencies ask for versions that do not overlap fails as a version conflict and installs nothing](../../features/plugin/install-dependencies.feature)<br>[Installing a plugin whose installed dependency another plugin holds outside its version constraint fails as a version conflict and changes nothing](../../features/plugin/install-dependencies.feature) | [2.1.358](https://code.claude.com/docs/en/plugins/dependencies#combine-constraints-from-several-plugins) |
