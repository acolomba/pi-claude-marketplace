# Phase 5: Plugin Names, Manifest, and Catalog - Context

**Gathered:** 2026-12-27
**Status:** Ready for research and planning

<domain>
## Phase Boundary

What an author writes in `plugin.json` and `marketplace.json` has the effect that it has in Claude Code 2.1.358, and the user can read it (PMNF-01 to PMNF-07, PHRN-06). The phase closes 27 open rows of the ledger and three limits.

Out of this phase:

- the `agent` key of a plugin's settings (PAGT-07, Phase 16, which uses the reader that this phase builds) and `subagentStatusLine` (PLDG-09)
- plugins of a local folder that load in place, so that an edit counts with no new version (PLDG-07)
- two plugins whose components have the same names: the install of the second one stays refused (RN-3, PI-6, MC-4)
- `claude plugin validate` and the other commands for authors, the sources `npm`, `archive`, and `command`, and the name of a skill at the plugin root (PSKL-06)

</domain>

<decisions>
## Implementation Decisions

The maintainer asked for an autonomous run with no questions. Each choice that the maintainer may want to change is also in `tmp/parity-ledger-questionable-decisions.md`.

The evidence is Claude Code 2.1.358, read and run on 2026-12-27: its documentation, and probes of its commands and sessions in a sandbox with no network. "Observed" marks what a probe showed and no document says.

### Decision index

- **D-CPL5-01:** The components of a plugin carry the name of its `plugin.json`.
- **D-CPL5-02:** Which manifest names are refused.
- **D-CPL5-03:** `update` moves an installed plugin to the new names.
- **D-CPL5-04:** Of the plugins with one manifest name, one runs its hooks.
- **D-CPL5-05:** What the user reads about a plugin.
- **D-CPL5-06:** `engines` is compared with the release of Claude Code that the ledger was read against.
- **D-CPL5-07:** Optional dependencies come with their plugin, and one that the user removed stays away.
- **D-CPL5-08:** A catalog is checked entry by entry.
- **D-CPL5-09:** `apply` moves a renamed plugin and removes a dropped one.
- **D-CPL5-10:** Only the settings that Claude Code honors count, and `info` names the fields that nothing reads.
- **D-CPL5-11:** `binaries` is not applicable.
- **D-CPL5-12:** `update` waits for a new version when the plugin names one.

### The names of components (D-CPL5-01, PMNF-02)

- **Claude Code** (`manifest-reference#name`, observed): an entry `acme-tools` whose `plugin.json` says `tools` gives `/tools:deploy`, the agent `tools:helper`, and the MCP server `plugin:tools:srv`. The install key, the settings key, and the folders keep `acme-tools`. With no `plugin.json`, the name of the entry counts.
- **Here the same.** The manifest name is the prefix of skills, commands, agents, MCP servers and their tools, and saved workflows. It also counts for the references that the install rewrites in a body and for every name that a hook, a tool limit, or the model sees. The name of the entry stays in what the user types after `/claude:plugin`, in the config, in the key of the record, in the folders for data, hooks, and clones, in release tags, and in the names of dependencies.
- The install record keeps the manifest name in an optional field. No field means the name of the entry. So `schemaVersion` stays (GEN-01), and an installed plugin keeps its names until a command writes its files again.
- A reader that has only the record or the agents index must be able to tell the whole declared name, such as `tools:review:helper`. No reader splits a declared name at `:`, because a manifest name can hold one. Four readers split today, and two of them are guards for tool limits (`limit-rules.ts`), which a name with a `:` must not slip past.
- The guard against two plugins with one component name stays as it is (RN-3, PI-6, MC-4). Claude Code loads both plugins, and the first one wins. That difference is older than this phase.
- The memory folder of an agent follows the name of the agent (D-RG15-01), as in Claude Code. So an agent whose name changes starts with an empty memory, and the old folder stays where it is.
- **Reversibility:** one-way. Users learn the new names, and a later release cannot take them back without a second rename.

### Refused names (D-CPL5-02, PMNF-02)

- **Claude Code** refuses a `plugin.json` with no `name`, an empty one, or one with a space, a control character, or a bidirectional formatting character. It takes every other name as written (observed: `a:b`, `a@b`, `a/b`, `..`, `é-x`, and 90 letters), although its documentation forbids most of them.
- **Here the same**, and also a name that is `.` or `..` or that holds `/` or `\`. File names are built from the name (NFR-10), and Claude Code's documentation forbids it too. Such a plugin is `(unavailable) {invalid manifest}`, and the cause says which rule the name breaks. `:`, `@`, and capitals pass as written.
- The direction characters are the ones that Claude Code refuses (observed): U+200E, U+200F, U+202A to U+202E, and U+2066 to U+2069. The cause names the rule and the code point, and never prints the name.
- A name that Claude Code takes and that cannot be built here, such as one that is too long for a file name, fails at the install and is undone. A workflow of a plugin whose name holds a format character is left out with today's note.
- About 90 unit tests have a `plugin.json` with no name and get one.

### Moving an installed plugin (D-CPL5-03, PMNF-02)

- `/claude:plugin update` is the documented command. A manifest name that differs from the recorded one is a reason to update, also when the version and the commit stay the same. The row says that the names changed, with the old and the new prefix.
- `pending` and a load list the move, and `apply` makes it. `reinstall`, `enable`, the background update, and `reset` make it too, because they write the files again. A load moves nothing (APL-D1).
- A choice of the user moves with the MCP server: a server that the user disabled stays disabled under its new key, and so does every other value that the user wrote into the entry of `mcp-adapter.json`. Entries in a file that the user owns, such as Pi's `mcp.json` or a project file of pi-mcp-adapter, are not written, and the CHANGELOG names them.
- A plugin of `anthropic-plugin-directory` that an earlier release installed moves too, although its commit is the listed one.
- There is no alias for the old names. The CHANGELOG says what changes: `/acme-tools:deploy` becomes `/tools:deploy`, agents and MCP tools change in the same way, and a setting of the user that names an old agent or tool needs the new name.
- When the new names belong to another installed plugin, the move fails with the reason of today, and the plugin keeps its files and its names.

### One plugin per name runs its hooks (D-CPL5-04, PHRN-06)

- **Claude Code**: "One plugin per name runs hooks.json hooks". The copy that it loads first holds the name. The hooks of the others do not run for any event until the first one is off. Hooks in the frontmatter of a skill do run. Plugins of the user scope come first, then the plugins of the project, each in the order of `enabledPlugins`, which is the order of the installs (observed). Of one plugin that is installed in both scopes, one copy loads (observed).
- **Here**: the user scope first, then the earlier `installedAt`, then the install key. The rule holds for two plugins and for one plugin in both scopes. Pi takes a skill of the user scope first too, so the hooks and the skills come from one copy.
- A copy with no hooks does not hold the name, and two names that differ in one capital are two names (observed). When the holder is turned off or removed, the hooks of the next copy run at once.
- The row of an install, an update, or an enable says when the hooks of that plugin do not run, and when it takes the name from another plugin whose hooks then stop. Otherwise a guard hook would stop with no word.
- `info` of a plugin whose hooks do not run says so, names the plugin that holds the name, and gives the way out: disable or uninstall the copy that you do not need.

### What the user reads about a plugin (D-CPL5-05, PMNF-01)

- **Claude Code** (`marketplace-reference#display-fields`): `displayName`, `description`, `author`, `homepage`, `repository`, `license`, and `keywords` of the entry win over those of `plugin.json`, one by one, before and after the install. `category` and `tags` belong to the entry. The `/plugin` screen shows the display name in its rows, and in the details also the author's name, the description, and two items that open the homepage and the repository. License, keywords, category, and tags stand nowhere in 2.1.358 (observed).
- **One function** gives these values, the entry first. Before an install, `plugin.json` counts when its file is on disk already, in the marketplace's folder or in a clone. No read of these values uses the network (NFR-5).
- `info` shows all of them, and it says which prefix the components have when it differs from the plugin's name.
- `list` and `search` take the description by the same rule, and they show the display name with it when the author set one. The main row keeps the plugin's name, because the user types it. `search` keeps its four fields (D-PS-11) and reads the display name and the description by the same rule.
- `browse` shows the display name in its rows, else the name. Its action screen shows the display name as its title, the install key when the title hides it, the version, the author, the description, and the two links as text. Pi has no call for an extension that opens a web page.
- **Every text of an author is cleaned** before it is shown, in the terminal and in the JSON output, the version and the descriptions of today included: escape sequences go, and a line break, a control character, or a direction character becomes a space. Today they reach the terminal as written. A link is shown only when it is `http` or `https` with no user name or password.
- `info` reads `plugin.json` only through the check that refuses a link out of the plugin (NFR-10). For a plugin that the catalog dropped, it reads the installed copy.
- The first `search` after a change of a catalog reads the files of each entry that lacks one of the two texts, so it takes as long as one `list`. Later searches use the status cache. The timing script `test/live-uat/search-timing.mjs` is broken today and is repaired with it. The text line of the LLM tool does not change.
- A field of a wrong type in `plugin.json` counts as absent. In an entry it makes the entry bad (D-CPL5-08).
- The description that the model reads for an MCP server keeps its own order, `plugin.json` first (ANAME-06).

### `engines` (D-CPL5-06, PMNF-03, amends NFR-5)

- **Claude Code** compares the range under `engines["claude-code"]` with its own version, `plugin.json` before the entry. A range that it cannot read counts as absent. A plugin that does not fit is not installed and not updated. A plugin of a marketplace in a local folder installs with a note. A dependency falls back to an earlier release like the plugin itself (observed), and a required one refuses the plugin only when none of the releases that were tried fits.
- **The version** here is the release of Claude Code that the ledger was read against, 2.1.358 today. It is a constant of the extension, and `check:parity` compares it with `claudeCode` in `scripts/claude-code-release.json`. So a reading of a new release raises both.
- **A refusal** names the range and the version, and the way out: update this extension. When the range lies below the version, the text says instead that a newer version of the plugin may fit, as in Claude Code. There is no flag that installs anyway, because Claude Code has none.
- **An earlier release that fits** is taken, as in Claude Code (`publish#offer-an-earlier-compatible-release`): from the tags `<entry name>--v<version>`, the five highest at most, with no pre-release and none at or above the version that does not fit. A source with a `ref` or a `sha` gets no search, and neither does a relative path in a marketplace that was added with a ref. The range of the entry also holds for an earlier release that names none. The row says that this is the newest release that works, and which range the newer one has. `update` searches in the same way and never moves a plugin down.
- **Dependencies** are searched in the same way, required and optional ones, inside the range that is asked for. The dependencies of an earlier release are the ones that this release lists. An unreadable list of tags gives the refusal with the range, and no git error.
- **The network:** the search reads the tags of one repository, and only after the newest release did not fit. It is a new use of the network under NFR-5 with this ID. It runs in the commands that install or update, and in no other.
- A move that does not fit is not a pending change. So `pending` and a load do not list it, and the background update passes it over with no notice.
- `info` shows the range when it does not fit. `list` marks nothing, as in Claude Code, because it cannot know whether an older release fits.
- **An installed plugin** whose own range does not fit any more, for example after a downgrade of the extension, keeps running, and `info` says so. Claude Code does not load it. A load here changes nothing (APL-D1). The row names this as a limit.

### Optional dependencies (D-CPL5-07, PMNF-03, amends DFEN-05)

- **Claude Code** reads `optionalDependencies` from `plugin.json` and not from the entry (observed). It installs each one with the plugin, and an update installs the ones that are new. One that cannot be installed is left out with a note, and the plugin installs. The user can disable or uninstall an optional dependency alone. Its range counts when it is installed, and it holds back no later update. A name in both lists is required. `prune` removes one that no plugin lists any more. A bad item of the list is left out alone.
- **Here the same.** Each optional dependency is installed after its plugin, on its own, through the code that installs one missing dependency. A failure takes back that dependency and nothing else, and its row says why. One that is installed already stays as it is, also when it is off. It is recorded as a dependency. The optional dependencies of a dependency come too, and one with `defaultEnabled: false` lands off (observed). `/claude:plugin enable` installs a missing one, as in Claude Code (observed), but an enable that `apply` makes does not.
- **One that the user removed stays away.** Claude Code keeps a list of every plugin that the user uninstalled, and an install by name takes the plugin off the list (observed: `declinedPlugins`). Here `uninstall` of a plugin that an installed plugin lists as optional writes `"<plugin>@<marketplace>": { "enabled": false }` into the config file that the command writes (the base file, or the local file with `--local`). That key already means that `apply` does not fetch the dependency (D-09-02), and it survives a reset. The row of the declaring plugin's install or update says that the dependency was left out, and that an install by name brings it back.
- The write also declares the marketplace in the same file when it is missing there, because a key with no marketplace is a broken reference. The listing of a plugin that is turned off counts too.
- Limits: `reset` installs such a plugin again, turned off, because its rebuild installs what the config declares (D-NBC-04). An `import` keeps the `false`, as today.
- So a standalone `install` of a plugin whose config says `enabled: false` writes `true`, as Claude Code does (observed). Today it installs the plugin, leaves `false`, and the next `apply` turns the plugin off again. This amends DFEN-05 for the command that the user types, and for no other path.
- A difference that stays: a plugin that the user uninstalled before any installed plugin listed it as optional is not remembered. The row names it as a limit.
- A load installs nothing, and a missing optional dependency is no pending change.

### The catalog (D-CPL5-08, PMNF-04)

- **Refused as a whole**, as in Claude Code: a missing `owner`, an `owner` that is no object, one whose `name` is empty or no text, or whose `email` or `url` is no text; a missing `plugins` or one that is no list; `description`, `version`, or `$schema` that is no text; `metadata` that is no object, or whose `description`, `version`, or `pluginRoot` is no text; `forceRemoveDeletedPlugins` that is no boolean; and `allowCrossMarketplaceDependenciesOn` that is no list of texts. A repeated plugin name still refuses the catalog (D-PS-16). An unknown key is ignored, and so is `renames` when it is no object.
- A catalog with no `owner` works here today and will not any more. Its installed plugins keep running. The CHANGELOG says so.
- **A bad entry stays in the list** and is `(unavailable) {invalid manifest}`, with the field and the fault in its cause. The rest of the catalog works. These fields refuse an entry when their type is wrong (observed): `source`, `strict`, `description`, `version`, `author` (an object with a `name`), `displayName`, `category`, `tags`, `keywords`, `homepage` (an address), `repository`, `license`, `dependencies`, `defaultEnabled`, `settings`, `userConfig`, and the component fields. `engines`, `optionalDependencies`, `metadata`, `experimental`, and unknown keys are ignored when they are wrong, but a wrong `experimental.<kind>` refuses. `$schema`, `types`, `headers`, and `headersHelper` refuse too. The full table with the shapes stands in the research, part B, section 1a.
- **The text of a path counts too** (observed): each path starts with `./`, a path of `agents` ends in `.md`, and a file path of `hooks`, `mcpServers`, `lspServers`, or `monitors` ends in `.json`. `"skills": ["../b"]` refuses the entry, and `./../b` passes this check and is dropped with today's warning. The same holds in `plugin.json`. This amends D-PG4-01, which was read from 2.1.323. No entry of the official catalog breaks a rule.
- In an entry, `hooks` with an unknown event name or with the wrapper `{"hooks": …}` refuses the entry. In `plugin.json` both pass (observed).
- `list` and `search` show the reason. `info`, `install`, and `update` also show the cause: the field and the rule, never the value.
- A `plugin.json` with a syntax error is `{unparseable}` in every command.
- **An entry with no usable name is left out**: no `name`, an empty one, one that is no text or holds a space, a control character, or a direction character, and an item that is no object. `marketplace info` says how many entries were left out.
- In `plugin.json`, a wrong display field and a wrong `optionalDependencies` are ignored. A wrong `name`, `version`, `dependencies`, `settings`, `defaultEnabled`, `userConfig`, `types`, or component field makes the plugin unavailable.
- `domain/submodule-selection.ts` reads the raw catalog a second time and uses the same function for `pluginRoot`, or a submodule with a plugin is not fetched.
- **`metadata.pluginRoot`**: a source of one bare word is looked up under this folder, so `"formatter"` means `./plugins/formatter`. `plugins`, `./plugins`, and `./plugins/` mean the same. A value that is empty, absolute, or holds `..` counts as absent, and then a bare word is refused as today (observed). A source that starts with `./` is not changed, and one that holds a `/` without `./` stays refused.
- **`marketplace info`** shows the description, the version, and the owner of the catalog. `metadata.description` and `metadata.version` count when the top-level fields are absent. Claude Code shows none of these in any list (observed), and its documentation says that users see the description.
- All of this lives in the one reader of `marketplace.json`, `domain/manifest.ts`, so that no command has its own rule.

### Renamed and dropped plugins (D-CPL5-09, PMNF-04)

- **Claude Code** (`host-marketplace#migrate-users-with-a-renames-map`): `list` says `Renamed to "<new>" in the "<marketplace>" marketplace` or `Removed from the "<marketplace>" marketplace`. The next session start replaces the key in the settings files, installs the new plugin, and drops the old one. It follows a chain of renames. `marketplace update` changes no plugin. With `forceRemoveDeletedPlugins: true`, the session start uninstalls each plugin that the catalog neither lists nor renames.
- **Here `apply` does it**, and with it an automatic apply and the rebuild of `reset`, because a load changes nothing (APL-D1). `apply` replaces the key in each config file of the scope that holds it, with its value, before it plans the rest. Then it uninstalls the old plugin and installs the new one. The rows say that it is a rename. A name that maps to `null` is uninstalled, and its key goes.
- `pending` and a load list the same changes. `list` and `info` say what the catalog says about the plugin. An `install` under the old name fails as today, an `update` is skipped as today, and both name the new name.
- When the config holds the new key already, the old key goes, and the new plugin stays as it is (observed). A plugin that is off is installed under the new name and stays off.
- Nothing moves when the catalog cannot be read, or when the chain does not end at `null` or at a listed plugin. The plugin then keeps running with today's warning (DLS-D1).
- A plugin that no config file names, such as a dependency, is not moved, because the names in `dependencies` do not follow a rename (observed). And an installed plugin stays when an enabled plugin of the scope still needs it under its old name. The row names that plugin.
- A dropped plugin with no `forceRemoveDeletedPlugins` keeps running (DLS-D1).
- The forced removal takes only plugins that a config file names. A dropped dependency stays while a plugin needs it, and `prune` takes it afterwards. An entry that is in the catalog and cannot be read, or that was left out, never counts as dropped. A catalog with such a left-out entry removes nothing by force.
- `apply` tries the new plugin out before it writes the config, and keeps the old one when that fails. Then it replaces the keys, uninstalls, and installs. The rebuild of `reset` writes the config here, which amends D-NBC-04 and RST-07.
- The data folder of the old plugin stays in both cases. Claude Code moves none (observed), and the user did not ask for a deletion.
- **Reversibility:** costly. `apply` rewrites the user's config files, a project's shared file among them.

### Settings and unread fields (D-CPL5-10, PMNF-05)

- **Claude Code** reads `agent` and `subagentStatusLine` from a plugin's `settings.json` or from `settings` in `plugin.json`, and it ignores every other key.
- **Here** only these two keys make a plugin partial. A file with other keys has no effect and needs no `--partial`. One reader serves the check of today and Phase 16. `settings.json` is read first and wins as a whole when it holds one of the two keys with a usable value, else `settings` of `plugin.json` counts. A file that is empty, no JSON, or no object counts as no file. `settings` of an entry is never read (all observed).
- `manifest.plugin.settings` stays open and waits for PAGT-07, because the kind exists until an agent of the settings runs. A plugin that was installed with `--partial` only for such a file loses the mark at its next update or reinstall.
- `info` names each top-level field of `plugin.json` that has no effect here and that no other line of `info` explains. Fields that Claude Code knows only for the plugin directory, such as `icon` and `supportUrl`, are not named, because `claude plugin validate` does not name them either (observed). The line names ten fields at most and then the number of the others.

### `binaries` (D-CPL5-11, PMNF-06, under D-CPL-07)

- **The contract** (observed in the program, no document describes it): `binaries` maps up to 16 names to a SHA-256 checksum. Claude Code fetches the files from claude.ai with the user's claude.ai account and puts them into the plugin's `bin/`. With no sign-in, the plugin installs and the files are missing, with no message.
- The row is "not applicable": the files need an account that the user signs in to with Claude Code, and no document names a way for another program to fetch them.
- The code stays: a plugin of one of Anthropic's marketplaces with `binaries` is partial, so the user learns before the install that the files are missing.

### When `update` moves a git plugin (D-CPL5-12, PMNF-07, amends D-16-09)

- **Claude Code** (`loading#how-claude-code-computes-the-version`): the version in `plugin.json` comes first, then the version of the entry, then the commit. A plugin that names a version stays until that version changes, up or down, however many commits come (observed).
- **Here the same**: when the offered copy names a version, only the versions are compared. The commit counts when the copy names none. The rule for a release that a tag picked stays.
- A pinned commit whose files are not on disk cannot be judged offline, so `pending` lists it. When the version turns out to be the same, the record keeps the judged commit in an optional field, and no later load lists it again. A turned-off plugin keeps its commit under the same rule. A clone that was made only for the comparison is removed.
- One function answers for `update`, `pending`, a load, `apply`, and the background update. `reinstall` still takes the offered commit.
- The scenario "Updating a git-source plugin to a new commit with the same declared version updates it" states the old rule and turns around. The CHANGELOG says that a git plugin now waits for a new version.

### Proof

- A cucumber scenario for each change that a user can see, and each fails without the change. The scenarios of the hook rule run a real hook. Each row of the ledger changes state in the same plan as its code, and a row that keeps a difference names it as a limit with its decision ID.
- `marketplace.behavior.strict-that-is-not-a-boolean` says today that Claude Code leaves out the entry. It keeps the entry and refuses its install, so the text of the row changes.
- The test catalogs get an `owner` and the test plugins a `name` in a commit of their own, before any behavior changes: 2,835 unit tests in 53 files fail with a required `owner`, and 91 with a required `name` (counted 2026-12-27). A script writes them, and the tests stay green before and after.
- The new use of the network needs its row in `.planning/PROJECT.md` before the code, and the lists of NFR-5 in `AGENTS.md` and `.planning/PROJECT.md` name it. The two files that write outside today's behavior, the config rename and the `enabled: false` key, stay inside the containment roots of NFR-10.
- `.agents/skills/claude-tui-alignment/references/upstream-observations.md` gets a section for 2.1.358 with what the `/plugin` details and search show.

### Claude's Discretion

- The split into plans, the module layout, the names of fields and reasons, and the wording of rows in the style of the existing ones.
- The order of the plans, with one wish: catalog and names first, because the other parts build on them.

</decisions>

<code_context>
## Existing Code Insights

Read on 2026-12-27 at `a5e2ca2`. `E` stands for `extensions/pi-claude-marketplace`.

- **Names, write side.** `E/domain/name.ts` builds every generated name and gets the name of the entry today. Callers that pass it: `E/domain/skill-discovery.ts`, `E/domain/skill-tokens.ts`, `E/bridges/skills/skill-names.ts`, `E/bridges/commands/discover.ts` and `staged-command.ts`, `E/bridges/agents/discover.ts` and `convert.ts`, `E/bridges/mcp/stage.ts`, `E/domain/workflow-script.ts`, `E/orchestrators/plugin/discover-names.ts`, and `install-outcome.ts` (preview and ledger).
- **Names, read side.** These derive a name from the key of the record and need the manifest name: `E/orchestrators/skill-alias-state.ts`, `E/orchestrators/typed-expansion.ts`, `E/bridges/hooks/mcp-server-table.ts`, `E/orchestrators/mcp/recorded-servers.ts` and `builtin-registration-step.ts`, `E/orchestrators/agent-models/installed-agent.ts` (splits at `:`), `E/orchestrators/marketplace/shared.ts` (dropped MCP servers), `E/orchestrators/plugin/info.ts` and `info-mcp-status.ts`, and `E/domain/mcp-implementation.ts`.
- **Record.** `PLUGIN_INSTALL_RECORD_SCHEMA` in `E/persistence/state-io.ts` has precedents for an optional field with no new `schemaVersion` (`resolvedVersion`, `agentHook`, `mcpToolHook`). `installedAt` survives updates.
- **Catalog.** `E/domain/manifest.ts` is the one reader of `marketplace.json`. It already turns an entry with bad `dependencies` into a stub, and `test/architecture/partial-vocabulary-guard.test.ts` and `isUnsupportedEntrySource` in `info.ts` pin the shape of that stub.
- **Update rule.** `isSameRevision` and `isRecordedCandidate` in `E/orchestrators/plugin/shared.ts`, called by `update-preflight.ts` (twice) and `reconcile/convergence.ts`. `update-swap.ts` cites D-16-09 too.
- **Hooks.** `rebuildRoutingTablesWith` and `collectAllCachedPlugins` in `E/bridges/hooks/event-router.ts` put the hooks of all plugins into one table, sorted by name, project before user. The entry has neither the manifest name nor the install time. Skill hooks go in after them (D-RG10-03).
- **Dependencies.** `E/orchestrators/plugin/install-cascade.ts` undoes everything on one failure. `runDependencyCascade` with `rootRanges` installs one missing dependency on its own (MISS-01). Tags: `dependency-tag-probe.ts`, `marketplace-tag-probe.ts`, `E/domain/release-tag.ts`. What holds a dependency: `dependency-index.ts`, `E/domain/dependency-orphans.ts`, `prune.ts`.
- **Reconcile.** `readPassForScope` in `E/orchestrators/reconcile/read-pass.ts` serves the load, `pending`, and `apply`, and `withMarketplaceSourceRepairs` there is a precedent for a plan that is corrected from the merged config. `delisted-plugins.ts` prints today's warning. `applyOnePluginUninstall` in `apply.ts` passes no `keepData` today.
- **Config.** `E/persistence/config-write-back.ts` has `writePluginConfigEntry`, `deletePluginConfigEntries`, and `writeBatchedConfigEntries`, and no way to rename a key.
- **Status cache.** `E/orchestrators/plugin/candidate-facts.ts` is the one reader and writer of the facts about plugin files, and `E/shared/completion-cache.ts` stores them (format 9). Display values of `plugin.json` that `list`, `search`, and `browse` need go through it.
- **Settings.** `E/domain/unsupported-components.ts` counts any `settings` field and any root `settings.json` as the kind `settings`, and `binaries` only for Anthropic's marketplaces.
- **Behavioral tests.** The catalogs of the scenarios come from `features/lib/path-marketplace.ts`, `published-marketplace.ts`, and `tui-fixture.ts`, and from 74 catalogs that stand in the feature files.

</code_context>

<deferred>
## Deferred Ideas

- A way to install a plugin whose range leaves out our version, such as a flag. The maintainer decides (questionable decisions, Q30).
- Components of two plugins with one name, where Claude Code lets the first one win (RN-3).

</deferred>
