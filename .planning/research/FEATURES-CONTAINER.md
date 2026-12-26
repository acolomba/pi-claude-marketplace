# Capability ledger, part: container, MCP and workflows

**Milestone:** parity-ledger (D-CPL-01). **Read:** 2026-12-26.
**Claude Code:** 2.1.358. **Pi:** 1.11.0 (floor) and 1.12.0. **Companions:** pi-subagents 0.91.0, pi-mcp-adapter 7.0.1, pi-dynamic-workflows 3.19.1 (floor 3.15.0).

## 1. How this was made, and its limits

- **The binary holds no JavaScript text.** The brief says that it does. In 2.1.358 the code is bytecode with a pool of strings. So no schema could be copied out of it. Each field comes from the documentation, and then I looked for its name in the string pool. A name in the pool shows that the field exists. It does not show what the code does with it.
- **Documentation pages read:** `plugins/manifest-reference`, `plugins/marketplace-reference`, `plugins/cli-reference`, `plugins/components`, `plugins/dependencies`, `plugins/host-marketplace`, `plugins/loading`, `plugins/relevance`, `plugins/mods/*`, `mcp`, `workflows`, `settings-reference`, `env-vars`, `output-styles`, `channels-reference`, `terminal-config` and `CHANGELOG.md`. The old pages `plugins-reference` and `plugin-marketplaces` now lead to these.
- **Pi:** the type declarations of extensions are the same in 1.11.0 and 1.12.0 (`dist/core/extensions/types.d.ts`, compared with `diff`). A row that says "Pi" holds for both.
- **Our code** was read. No test and no program was run, except `claude --version`.
- **MCP rows** give the state under pi-mcp-adapter. The last column says what differs under Pi's built-in MCP.
- A path that starts with `domain/`, `bridges/`, `orchestrators/`, `edge/`, `platform/`, `persistence/` or `shared/` is under `extensions/pi-claude-marketplace/`. "Scenario" names a file under `features/`.
- **OPEN-BUILDABLE** says that an API exists. It does not say that the work is small. Where a design choice is still open, the row says so.

## 2. `plugin.json` fields

Fields that only declare a component have their row in section 5: `lspServers`, `outputStyles`, `channels`, `settings`, `binaries`, `types`, and `experimental` with `themes`, `monitors`, `evals`, `outputStyles` and `syntaxHighlighting`.

| ID | Field | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| M-01 | `$schema` | Ignored at load | NOT-APPLICABLE | Claude Code does not use it. We ignore it too |
| M-02 | `name` as the prefix of components | Components are named under the manifest's `name`, also when the entry has another name | OPEN-BUILDABLE | CORE-02. We name components under the entry's name. Our own code can do it (`domain/name.ts`, the resolver already reads the manifest). It renames installed components, so it needs an upgrade rule (PRD decision 18) |
| M-03 | `displayName` | Shown in place of `name`. The entry's value wins | OPEN-BUILDABLE | CORE-10, DISPLAYNAME-01. Only search reads it, and only from the entry (`orchestrators/plugin/list-flow.ts:207`, scenario `plugin/search.feature`). `list`, `info` and `browse` do not show it. Our own text output can carry it |
| M-04 | `version` | Pins the plugin. The manifest wins over the entry | SHIPPED | `domain/version.ts`, scenario `plugin/update.feature` |
| M-05 | `description` | Shown in lists and details. The entry wins, then `plugin.json` | SHIPPED-WITH-LIMIT | `orchestrators/plugin/info.ts:1626` reads the entry only. A plugin that has the text only in `plugin.json` shows none. Closable: read the manifest too |
| M-06 | `author` (`name`, `email`, `url`) | Shown in lists and details | OPEN-BUILDABLE | Not read. `info` and `browse` can print it |
| M-07 | `homepage` | Shown in details. Must be a URL | OPEN-BUILDABLE | Not read. As M-06 |
| M-08 | `repository` | Shown in details | OPEN-BUILDABLE | Not read. As M-06 |
| M-09 | `license` | Shown in details | OPEN-BUILDABLE | Not read. As M-06 |
| M-10 | `keywords` | Shown in details | OPEN-BUILDABLE | Not read. As M-06 |
| M-11 | `metadata` | Not read | NOT-APPLICABLE | Free space for the author. Claude Code does not read it |
| M-12 | `icon` | Read only by Anthropic's web directory | NOT-APPLICABLE | Claude Code ignores it at load |
| M-13 | `documentationUrl` | Read only by the web directory | NOT-APPLICABLE | As M-12 |
| M-14 | `supportUrl` | Read only by the web directory | NOT-APPLICABLE | As M-12 |
| M-15 | `privacyPolicyUrl` | Read only by the web directory | NOT-APPLICABLE | As M-12 |
| M-16 | `termsOfServiceUrl` | Read only by the web directory | NOT-APPLICABLE | As M-12 |
| M-17 | `defaultEnabled` | Start state after install. The entry wins. A dependency starts enabled anyway | SHIPPED | `domain/components/plugin.ts:27`, `orchestrators/plugin/install-flow-ledger.ts:622`, scenario `plugin/git-source.feature:145` |
| M-18 | `engines` | A range over the Claude Code version. A plugin out of range is not installed, updated or loaded. The newest release that fits is chosen | OPEN-BUILDABLE | Ignored silently, so we install a plugin that Claude Code refuses. We already read version ranges for dependencies. Open choice: which Claude Code version we say we match |
| M-19 | `dependencies` | See section 13 | SHIPPED | `domain/dependencies.ts:226`, scenario `plugin/install-dependencies.feature` |
| M-20 | `optionalDependencies` | Since 2.1.331. Plugins that install with this one, and that the user can disable or remove on their own | OPEN-BUILDABLE | Ignored silently. The dependency code can carry it (`domain/dependency-closure.ts:555`). Only the upstream changelog describes it, so what happens when one of them fails needs a check |
| M-21 | `network` (`hosts`) | Only `claude plugin validate` lists it. It allows and blocks nothing | NOT-APPLICABLE | It has no effect at run time. It belongs to row X-34 (`validate`) |
| M-22 | `userConfig` | See section 7 | SHIPPED-WITH-LIMIT | `domain/user-config.ts:244`. Defaults only, see section 7 |
| M-23 | `skills`: a path or a list, added to `skills/` | Adds. `"."` is the plugin root | SHIPPED | `domain/component-paths.ts`, `domain/skill-discovery.ts`, scenario `plugin/component-directories.feature` |
| M-24 | `commands`: a path or a list, in place of `commands/` | Replaces | SHIPPED | `domain/component-paths.ts:297`, scenario `slash-command/manifest-forms.feature` |
| M-25 | `commands` as a map: `source`, `content`, `description`, `argumentHint`, `model`, `allowedTools` | The key is the command's name | SHIPPED | `domain/component-paths.ts:284` and `:369` (D-CF3-03), scenario `slash-command/manifest-forms.feature`. The effect of `allowedTools` belongs to the ledger part on commands |
| M-26 | `agents`: `.md` files, in place of `agents/` | Replaces. No directories | SHIPPED | `domain/component-paths.ts` |
| M-27 | `hooks`: path, object or a list of both, joined with `hooks/hooks.json` | Merges | SHIPPED | `domain/hooks-composition.ts:374` (D-RG2-01), scenario `hook/sources.feature` |
| M-28 | `mcpServers`: JSON path, map or a list of both, joined with `.mcp.json` | Merges, the later one wins a name | SHIPPED | `domain/mcp-resolution.ts` (D-CF6-01), scenario `mcp-server/sources.feature`. Bundles have their own rows, P-28 and P-29 |
| M-29 | `workflows`: files or directories, in place of `workflows/` | Replaces | SHIPPED | `bridges/workflows/discover.ts:403`, scenario `workflow/lifecycle.feature` |

## 3. `marketplace.json` top-level fields

| ID | Field | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| K-01 | `name` | Letters, digits, `.`, `_`, `-`. Must start with a letter or digit | SHIPPED-WITH-LIMIT | `domain/name.ts:37` refuses less than upstream does (it accepts spaces, for example). Closable: use upstream's rule |
| K-02 | Reserved names | Names that pass as Anthropic's are refused, and `inline`, `builtin`, `skills-dir`, `synced` | SHIPPED | `domain/name.ts:104`, scenario `marketplace/reserved-name.feature` |
| K-03 | `owner` (`name`, `email`, `url`) | Maintainer information | SHIPPED-WITH-LIMIT | `domain/manifest.ts` reads `owner.name`. `email` and `url` are not read. Closable in `marketplace info` |
| K-04 | `plugins`, each entry checked on its own | One bad entry does not fail the catalog | OPEN-BUILDABLE | ENTRYSTUB-01. In our code, one field of a wrong type fails the whole catalog (`domain/manifest.ts`, only `dependencies` is isolated). ENTRYSTRICTTYPE-01 needs the same change |
| K-05 | A plugin name that repeats | `validate` reports an error | SHIPPED | We refuse the catalog (D-PS-16), scenario `marketplace/add.feature:616` |
| K-06 | `$schema` | Ignored | NOT-APPLICABLE | Not used at load |
| K-07 | `description` | Shown to users | OPEN-BUILDABLE | Not read. `marketplace info` can print it |
| K-08 | `version` | Version of the catalog | OPEN-BUILDABLE | Not read. As K-07 |
| K-09 | `metadata.description` and `metadata.version` | A second place for K-07 and K-08 | OPEN-BUILDABLE | Not read. As K-07 |
| K-10 | `metadata.pluginRoot` | A bare source name is looked up under this folder | OPEN-BUILDABLE | Not read, so such a source is unknown to us and the plugin cannot be installed. `domain/source.ts:583` can carry it |
| K-11 | `forceRemoveDeletedPlugins` | At a session start, removes plugins that the catalog dropped | OPEN-BUILDABLE | Not read. Our uninstall code can do it. APL-D1 says that a load changes no installation, so it must run in `marketplace update`, `apply` or the background pass |
| K-12 | `allowCrossMarketplaceDependenciesOn` | Marketplaces from which a dependency may come | SHIPPED | `domain/manifest.ts`, `orchestrators/plugin/install-flow-cascade-context.ts:335` |
| K-13 | `renames` | Moves users from an old name to a new one. `null` means removed. Chains are followed | OPEN-BUILDABLE | Not read. A renamed plugin shows `{not in manifest}` for ever. The update code can move the record. It writes the user's config file, so the write needs a rule |

## 4. Marketplace entry fields

An entry can hold every manifest field except the five of the web directory (M-12 to M-16). This table has the fields that only an entry has, and the rules that differ for an entry.

| ID | Field or rule | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| E-01 | `name` | The name that users type | SHIPPED-WITH-LIMIT | `domain/components/plugin.ts:75`. As K-01, we accept names that upstream cannot install |
| E-02 | `source` | See section 6 | SHIPPED-WITH-LIMIT | `domain/source.ts:583`. Three source types are missing |
| E-03 | `strict: true` or absent, with a `plugin.json` | The entry's component fields are added. Its hooks replace the manifest's hooks for the same event | SHIPPED | `domain/component-paths.ts:775`, `domain/hooks-composition.ts:374` |
| E-04 | `strict: false`, with a `plugin.json` and component fields in the entry | Conflict. The plugin does not load | SHIPPED | `strictConflictNote` in `domain/plugin-resolver.ts` (D-RG2-03, CORE-09), scenario `hook/sources.feature:837` |
| E-05 | `strict` with a value that is not a boolean | Fails that entry only | OPEN-BUILDABLE | ENTRYSTRICTTYPE-01. We ignore the value. It needs K-04 first |
| E-06 | No `plugin.json`: the entry is the manifest | `mcpServers`, `lspServers`, `userConfig` and `channels` of the entry apply only then | SHIPPED | `domain/mcp-resolution.ts`, scenario `mcp-server/sources.feature:245` and `:349` |
| E-07 | The entry's `skills` when the source is the marketplace root | Only the listed skills load | SHIPPED | `isMarketplaceRootSource`, `domain/component-paths.ts:555` |
| E-08 | Display fields of the entry win over `plugin.json` | `displayName`, `description`, `author`, `homepage`, `repository`, `license`, `keywords` | OPEN-BUILDABLE | We show only the entry's `description` (M-05). It comes with M-03 and M-06 to M-10 |
| E-09 | `category` | A free word to group the catalog | OPEN-BUILDABLE | Not read. `info` and `browse` can show it |
| E-10 | `tags` | Free words "for search" | OPEN-BUILDABLE | Not read. Our search matches the four fields that upstream's own filter was found to match (D-PS-11). Whether 2.1.358 also matches `tags` could not be read, see section 17 |
| E-11 | `relevance.topic` and `relevance.signals` (`cwd`, `cli`, `hosts`, `filesRead`, `manifestDeps`) | Suggests a plugin in a spinner tip, at the session start and in Discover. Only for marketplaces that an administrator listed | QUESTION | Pi can carry it: `tool_call` and `tool_result` events give commands and read files, `ctx.ui.notify` and `ctx.ui.setWorkingMessage` can show the tip. The list of allowed marketplaces is an administrator setting, and PROJECT.md:2358 leaves those out |
| E-12 | `headers` of an archive download | HTTP headers | QUESTION | Only useful with S-06 (`archive`) |
| E-13 | `headersHelper` of an archive download, needs `strict: false` | A command prints the headers | QUESTION | Only useful with S-06 |

## 5. Component kinds

Kinds we ship: skills, commands, agents, hooks, MCP servers, workflows, executables in `bin/`, and package dependencies. The other parts of this ledger go into skills, commands, agents and hooks.

PROJECT.md, Out of Scope, has one line that leaves out `lspServers`, `monitors`, `themes`, output styles, channels and settings together, with no reason and no decision ID. The parity-gaps requirements say the same about channels ("not a Claude Code emulator"). D-CPL-01 is newer and asks to close every gap, so I did not treat these lines as standing, except for output styles, which the maintainer named on 2026-12-14. If the maintainer wants the lines to stand, C-03 to C-09, C-11, C-13 and C-14 become QUESTION.

| ID | Kind | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| C-01 | `bin/` | On the `PATH` of the Bash tool | SHIPPED | `orchestrators/plugin-path.ts:144` (PENV-01), scenario `plugin/executables.feature` |
| C-02 | Node and Bun packages of a plugin | Installed from the lockfile | SHIPPED | `orchestrators/plugin/package-install.ts:662` (D-PL9-10), scenario `plugin/package-dependencies.feature` |
| C-03 | Themes: `themes/<slug>.json` with `name`, `base`, `overrides` | Listed in `/theme` | OPEN-BUILDABLE | `ResourcesDiscoverResult.themePaths` (Pi `types.d.ts:606`). Our own copy of the type has it, unused (`platform/pi-api.ts:234`). It takes a translation: a Claude preset plus its changes becomes a full Pi theme file (`docs/themes.md` of Pi, 53 color names in `dark.json`). Colors with no Pi counterpart, such as `fastMode`, are dropped with a note |
| C-04 | Monitors: `name`, `command`, `description` | A background shell command. Each line of output reaches Claude | OPEN-BUILDABLE | Start the process at `session_start`, send lines with `pi.sendMessage(..., { triggerTurn, deliverAs })`, stop it at `session_shutdown`. The rule pack lets only five files start a process, so it needs one more. Not in print mode, as upstream |
| C-05 | Monitors: `when: "always"` | Starts with the session and at a plugin reload | OPEN-BUILDABLE | Part of C-04 |
| C-06 | Monitors: `when: "on-skill-invoke:<skill>"` | Starts at the first run of that skill | OPEN-BUILDABLE | Part of C-04. We already know each start of a plugin skill (`orchestrators/skill-hooks.ts`) |
| C-07 | Channels: `channels[].server`, a message of an MCP server starts a turn | `notifications/claude/channel` with `content` and `meta` | OPEN-BUILDABLE | pi-mcp-adapter 7.0.1 has a protocol event, `pi-mcp-adapter:protocol:v1` (`runtime-protocol.ts`, `docs/protocol-extensions.md`): we register the namespace `claude`, connect to the server and watch its notifications. `pi.sendUserMessage` delivers the text. Under Pi's built-in MCP: GAP-PI, because it listens only to `notifications/message` and `notifications/tools/list_changed` (`dist/extensions/mcp/runtime.js:335`) |
| C-08 | Channels: `displayName` and `userConfig` | Label and options of a channel | OPEN-BUILDABLE | Part of C-07. The options follow section 7 |
| C-09 | Channels: the user turns each one on (`--channels`) | Off until the user names it for the session | OPEN-BUILDABLE | `pi.registerFlag` (Pi `types.d.ts:1311`) or a setting of ours. C-07 must not ship without this switch, because a channel lets a remote sender start turns |
| C-10 | Channels: answer a permission question from the channel | The server gets `permission_request` and answers `permission` | GAP-COMPANION | The adapter's protocol event can send requests and watch notifications, but it cannot send a notification to the server (7.0.1, `runtime-protocol.ts`) |
| C-11 | LSP: diagnostics after an edit (`lspServers`, `.lsp.json`) | Claude sees errors after it edits a file | OPEN-BUILDABLE | We start the language server ourselves, send the changed file at `tool_result` of `edit` and `write`, and add the diagnostics to the result. Pi lets a `tool_result` handler change the content. It takes an LSP client in our code |
| C-12 | LSP: the `LSP` tool (definitions, references, symbols) | A tool for the model | QUESTION | `pi.registerTool` can carry it. The maintainer left new tools of our own out on 2026-12-14 (CCTOOLS-01) and "may take it up later". It takes the client of C-11 and one tool |
| C-13 | LSP server fields: `command`, `args`, `env`, `transport`, `extensionToLanguage`, `initializationOptions`, `settings`, `workspaceFolder` | How to start and set up a server | OPEN-BUILDABLE | Part of C-11 |
| C-14 | LSP server fields: `startupTimeout`, `shutdownTimeout`, `requestTimeout`, `restartOnCrash`, `maxRestarts`, `diagnostics` | Limits and restart | OPEN-BUILDABLE | Part of C-11 |
| C-15 | Output styles: `output-styles/*.md` | A text that changes the system prompt. The user picks one | QUESTION | OUTSTYLE-01. Left out on 2026-12-14, "may take it up later". `before_agent_start` can return a `systemPrompt` (Pi `types.d.ts:1176`). It takes: a reader of the files, a place to store the choice, and a command to pick one |
| C-16 | Output styles: `keep-coding-instructions` | Keeps or drops Claude Code's own coding text | QUESTION | With C-15. Pi passes `systemPromptOptions` with its parts to the handler, so our code can build the prompt with or without them |
| C-17 | Output styles: `force-for-plugin` | The style is on while the plugin is on | QUESTION | With C-15. This is the smallest useful step, because it needs no way to pick a style |
| C-18 | `syntaxHighlighting`: a highlight.js language from npm or GitHub | Colors code of a new language. Behind a feature flag upstream | GAP-PI | Pi uses highlight.js 10.7.3 inside, but exports no `registerLanguage` (1.11.0 and 1.12.0). `registerMarkdownTransformer` changes text, not colors. I did not try whether it could be used |
| C-19 | Mods: a hooks module (`modules` in `hooks.json`, `register.js`) | Code that changes the interface and the behavior of Claude Code | QUESTION | No decision about it was found. We refuse the kind (`mod` in `domain/unsupported-components.ts`). Pi has a counterpart for much of it, see section 5.1. A mod is code that runs in the program, so it is also a security decision |
| C-20 | `types`: a `.d.ts` file of a mod | Helps the author's editor | NOT-APPLICABLE | It has no effect at run time |
| C-21 | `binaries`: files with a checksum, downloaded into `bin/` | Official marketplaces only, as our code notes | QUESTION | We refuse the kind for official marketplaces and ignore it for others. We own the download code (`platform/hosted-manifest-fetch.ts:249`) and the `PATH` step. It needs a decision row for the network (NFR-5). The field has no documentation page |
| C-22 | `experimental.evals`, `evals/` | Test cases for `claude plugin eval` | NOT-APPLICABLE | A tool for authors. It has no effect on a user's session |
| C-23 | `settings.json` and `settings`: a file with no honored key | Ignored | OPEN-BUILDABLE | CORE-04. Any `settings.json` in the plugin root still makes the plugin partially available (`domain/unsupported-components.ts`, convention `settings`). So a plugin with an unrelated `settings.json` needs `--partial`. Small fix: read the file and look for the two honored keys |
| C-24 | A kind we do not know | `validate` warns "Unknown field". Load ignores it | OPEN-BUILDABLE | We ignore it silently too. `info` could name unknown top-level fields. This would have shown `engines` and `optionalDependencies` early |

### 5.1 Mods: what Pi could carry

This is the detail of row C-19. It has no state of its own.

| Part of the mod API | On Pi |
| --- | --- |
| `tool.call`, `tool.check`, `prompt.submit`, `session.start`, `turn.complete`, `turn.step` | `tool_call`, `input`, `session_start`, `turn_end`, `agent_settled` |
| `$.command.register`, `$.tool.register` | `pi.registerCommand`, `pi.registerTool` |
| `$.session.send`, `$.prompt.submit`, `$.session.messages` | `pi.sendMessage`, `pi.sendUserMessage`, the session manager of `ctx` |
| `$.model.complete` | `ctx.modelRegistry.streamSimple`, which our prompt hooks use |
| `$.ui.toast`, `$.ui.notify`, `$.ui.status`, `$.ui.ask` | `ctx.ui.notify`, `ctx.ui.setStatus`, `ctx.ui.select`, `ctx.ui.input` |
| `$.theme.set` | `ctx.ui.setTheme` |
| `$.store`, `$.http.fetch`, `$.fs.read`, `$.process.run`, `$.clock` | Our own code on Node |
| Render sites above and beside the prompt | Partly: `ctx.ui.setWidget`, `setHeader`, `setFooter`, `custom` |
| Render sites inside a message or a tool result of another tool | No API found |
| `telemetry.log`, `engine.create`, pointer events, `blit`, client elements | No API found |
| `prependPlugins`, `appendPlugins`, `allowManagedModsOnly` | Administrator settings, see section 11 |

## 6. Sources

### 6.1 Plugin sources

| ID | Source | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| S-01 | Relative path, `"."` for the root | A folder of the marketplace, copied into the plugin cache at install | SHIPPED-WITH-LIMIT | CORE-08. `domain/source.ts:857`. The plugin runs from the live marketplace clone, so `marketplace update` changes an installed plugin before `plugin update`. Closable with a copy for each version, as for git sources (PRD decision 19) |
| S-02 | `github` (`repo`, `ref`, `sha`) | Clone from GitHub | SHIPPED | `domain/source.ts:868`, scenario `plugin/git-source.feature` |
| S-03 | `url` (`url`, `ref`, `sha`) | Clone of any git address | SHIPPED | `domain/source.ts:583`, scenario `plugin/ssh-source.feature` |
| S-04 | `git-subdir` (`url`, `path`, `ref`, `sha`) | One folder of a repository | SHIPPED | `domain/source.ts:583`, scenario `plugin/git-source.feature:34` |
| S-05 | `npm` (`package`, `version`, `registry`) | Fetched with the user's npm, no install scripts | QUESTION | PSRC-01. We read it and refuse it, scenario `plugin/info.feature:134`. PROJECT.md:2342 leaves it out because no official plugin uses it, and D-RG-01 no longer accepts that reason. `platform/package-manager.ts` can start npm. It needs a decision row for the network |
| S-06 | `archive` (`url`, `sha256`) | A zip file over HTTPS | QUESTION | PSRC-01. We do not know the type. `platform/hosted-manifest-fetch.ts` has a safe download. It takes a zip reader with path checks and a decision row for the network |
| S-07 | `command` (`command`, `timeout`, `mode`) | Runs a command on the user's computer that prints a folder. The user must accept its checksum | QUESTION | PSRC-01. `node:child_process` can carry it. It runs marketplace code at install, so it needs a consent step (`--accept-command`) and a security decision |
| S-08 | Submodules of a plugin | Fetched for `github` and `url` | SHIPPED | `orchestrators/plugin/clone-cache.ts` (D-SG-36), scenario `plugin/submodules.feature` |

### 6.2 Marketplace sources

| ID | Source | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| S-09 | `github` (`repo`, `ref`) | Clone | SHIPPED | `orchestrators/marketplace/add.ts`, scenario `marketplace/github-source.feature` |
| S-10 | `git` (`url`, `ref`) | Clone, also over SSH | SHIPPED | Scenario `marketplace/git-source.feature`, `marketplace/ssh-source.feature` |
| S-11 | `ref` that is a commit id | Since 2.1.324 | SHIPPED | `domain/commit-pin.ts` (D-SG-40), scenario `marketplace/commit-pins.feature` |
| S-12 | `path`: another place for the catalog in the repository | `github` and `git` | OPEN-BUILDABLE | No reader found in our code. The catalog path is fixed. `import` can meet it in Claude settings |
| S-13 | `sparsePaths`, `--sparse` | Checks out only some folders | QUESTION | PROJECT.md leaves sparse checkouts out. System git can do it (`platform/git.ts`) |
| S-14 | `skipLfs` | Accepted, no effect | NOT-APPLICABLE | It does nothing upstream |
| S-15 | `url`: a hosted `marketplace.json` | Downloads only that file | SHIPPED | `platform/hosted-manifest-fetch.ts:249`, scenario `marketplace/hosted-source.feature` |
| S-16 | `headers` of a hosted catalog | HTTP headers | OPEN-BUILDABLE | Our download sends none. We own the request. A stored header can hold a secret, so it needs a rule for where it is kept |
| S-17 | `headersHelper` of a hosted catalog | A command prints the headers | OPEN-BUILDABLE | As S-16. It starts a process, so the rule pack needs one more file |
| S-18 | `file`: a path to a `.json` file | Read in place | SHIPPED | Scenario `marketplace/file-source-update.feature` |
| S-19 | `directory`: a local folder | Read in place | SHIPPED | `domain/source.ts:857`, scenario `marketplace/add.feature` |
| S-20 | `settings`: a catalog written in the settings file | `name`, `plugins`, `owner` | OPEN-BUILDABLE | No reader found. It can appear in `extraKnownMarketplaces`, so `import` meets it. Our config file could hold the same |
| S-21 | `npm` | "not yet implemented" upstream | NOT-APPLICABLE | Claude Code cannot load it |
| S-22 | `skills-dir`, `hostPattern`, `pathPattern` | Values for administrator lists only | NOT-APPLICABLE | They name no marketplace. See G-05 |
| S-23 | A marketplace hosted on claude.ai (`--claudeai`) | Needs a claude.ai sign-in | NOT-APPLICABLE | It belongs to Anthropic's own service. No public interface for other programs was found in the documentation |
| S-24 | Submodules of a marketplace | Only those that hold plugin files | SHIPPED | `orchestrators/marketplace/submodule-step.ts` (D-SG-39), scenario `marketplace/submodules.feature` |

## 7. `userConfig` (plugin options)

Step 1 is shipped: we read the full schema and use the declared defaults (`domain/user-config.ts`, scenarios `plugin/options.feature` and `mcp-server/options.feature`). Steps 2 and 3 of CORE-03 (USRCFG-01) are to store values and to ask for them.

| ID | Part | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| U-01 | Type `string` | Text | SHIPPED-WITH-LIMIT | `domain/user-config.ts:244`. Limit for U-01 to U-05: only the default is used. Closed by U-13 |
| U-02 | Type `number`, with `min` and `max` | Number within bounds | SHIPPED-WITH-LIMIT | As U-01 |
| U-03 | Type `boolean` | True or false | SHIPPED-WITH-LIMIT | As U-01 |
| U-04 | Type `directory` | A folder path | SHIPPED-WITH-LIMIT | As U-01 |
| U-05 | Type `file` | A file path | SHIPPED-WITH-LIMIT | As U-01 |
| U-06 | `title` and `description`, both required | Text of the dialog | SHIPPED | A plugin that lacks a title is unavailable, scenario `plugin/options.feature:39` |
| U-07 | `default` | Used when the user gives nothing | SHIPPED | `domain/user-config.ts:269`, scenario `plugin/options.feature:15` |
| U-08 | `required` | The dialog takes no empty value | SHIPPED-WITH-LIMIT | A required option with no default makes the plugin partially available, scenarios `plugin/options.feature:73` and `:97`. Closed by U-13 |
| U-09 | `options`: a fixed list of values | A picker | SHIPPED-WITH-LIMIT | Read and checked. There is no picker yet. `ctx.ui.select` can show one |
| U-10 | `multiple`: a list of strings | More than one value | SHIPPED-WITH-LIMIT | As U-01 |
| U-11 | `sensitive`: masked and kept in the credential store | Not in `settings.json` | OPEN-BUILDABLE | PRD decision 30. We print a placeholder for it. Pi has no keychain call and no masked input. A masked field can be made with `ctx.ui.custom`. Claude Code itself falls back to a file, `~/.claude/.credentials.json`, so a file with mode 0600 is parity. Where to keep the secret needs a decision |
| U-12 | Values saved in the user's settings (`pluginConfigs`) | Kept through updates | OPEN-BUILDABLE | CORE-03 step 2. Our config files `claude-plugins.json` and `claude-plugins.local.json` can hold them (`persistence/config-io.ts`) |
| U-13 | A dialog at install and at enable | Asks for each option that is not set | OPEN-BUILDABLE | CORE-03 step 3. `ctx.ui.input`, `ctx.ui.select`, `ctx.ui.confirm` (Pi `types.d.ts`). In print and JSON modes the user passes values as in X-04 |
| U-14 | `${user_config.KEY}` in MCP servers | Replaced | SHIPPED-WITH-LIMIT | Scenario `mcp-server/options.feature`. Defaults only |
| U-15 | `${user_config.KEY}` in skill, command and agent text | Replaced. A sensitive one shows a placeholder | SHIPPED-WITH-LIMIT | `shared/vars.ts:112`. Defaults only |
| U-16 | `${user_config.KEY}` in the arguments of an exec-form hook | Replaced | SHIPPED-WITH-LIMIT | `domain/user-config.ts:305`. Defaults only |
| U-17 | `${user_config.KEY}` refused in shell-form hooks | Refused, to avoid shell injection | SHIPPED | `shared/errors-bridges.ts:378` |
| U-18 | `CLAUDE_PLUGIN_OPTION_<KEY>` for hooks | Environment variable | SHIPPED-WITH-LIMIT | `domain/user-config.ts:123`, scenario `plugin/options.feature:152`. Defaults only |
| U-19 | `${user_config.KEY}` in LSP servers | Replaced | OPEN-BUILDABLE | Comes with C-13 |
| U-20 | Options of an MCP bundle (`<server>.<key>`) | From the bundle's own manifest | OPEN-BUILDABLE | Comes with P-28 |

## 8. Path variables

| ID | Variable | Claude Code | State | Evidence |
| --- | --- | --- | --- | --- |
| V-01 | `CLAUDE_PLUGIN_ROOT` | The plugin's folder. In text, MCP servers and hooks | SHIPPED | `shared/vars.ts:84`, scenario `mcp-server/configuration.feature:600` |
| V-02 | `CLAUDE_PLUGIN_DATA` | A folder that stays through updates | SHIPPED | `shared/vars.ts:84`, `persistence/locations.ts`, scenario `mcp-server/configuration.feature:672` |
| V-03 | `CLAUDE_PROJECT_DIR` | The project's folder | SHIPPED | `shared/vars.ts:84`, scenario `mcp-server/configuration.feature:464` |

Variables that exist only in a skill or a command, such as `$ARGUMENTS`, belong to the ledger part on skills.

## 9. Keys of a plugin's own `settings.json`

| ID | Key | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| T-01 | `agent`: the main session runs as this agent of the plugin | Honored. Marked as deprecated since 2.1.323 | QUESTION | PI-02. Left out in the parity-gaps requirements. `before_agent_start` can set the system prompt, `pi.setActiveTools` the tools and `pi.setModel` the model. A plugin would then change every session of the user, so it needs a decision |
| T-02 | `subagentStatusLine`: a command that prints a line for each subagent | Honored. Marked as deprecated | GAP-COMPANION | pi-subagents 0.91.0 draws its own rows, and I found no option for a line of ours. Pi has no row for each subagent. Low value, because upstream is removing it |

Every other key is ignored upstream. Today a file with none of the two keys still blocks a normal install of ours: row C-23.

## 10. Commands and flags

Claude Code has the shell command `claude plugin` and the session command `/plugin`. We have one command, `/claude:plugin`. In a shell, `pi -p "/claude:plugin ..."` runs it.

| ID | Command or flag | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| X-01 | `install <plugin>@<marketplace>` | Installs | SHIPPED | `edge/handlers/plugin/install.ts`, scenario `plugin/install.feature` |
| X-02 | `install <plugin>` with no marketplace | Opens the details in the panel | OPEN-BUILDABLE | We refuse it. We can search all catalogs and open the browser or name the matches |
| X-03 | `install --scope user`, `--scope project` | Where to install | SHIPPED | `edge/args.ts` |
| X-04 | `install --config KEY=VALUE` | Sets options | OPEN-BUILDABLE | Comes with U-12 |
| X-05 | `install -y`, `--yes` | Skips the questions | NOT-APPLICABLE | Our install asks nothing. It becomes useful with U-13 or S-07 |
| X-06 | `install --accept-command <sha256>` | Accepts a `command` source | QUESTION | Only with S-07 |
| X-07 | `install --marketplace <source>` | Adds the marketplace and installs in one step | OPEN-BUILDABLE | Our add and install code can run one after the other |
| X-08 | `install <git address>` | Installs the plugin of a repository | OPEN-BUILDABLE | The same two steps, with a marketplace made from one repository. It needs a rule for the marketplace's name |
| X-09 | `--json` on `install`, `uninstall`, `enable`, `disable`, `update` | One JSON result | OPEN-BUILDABLE | Not parsed. In Pi's JSON mode our messages already go out as structured entries. A flag for print mode is missing |
| X-10 | `--scope local` | Settings for one user in one project | DECLINED | SC-1. Our `--local` writes the local config file, which covers the main use |
| X-11 | `uninstall` with `--keep-data` and `--prune` | Removes | SHIPPED | `edge/router.ts`, scenario `plugin/uninstall.feature` |
| X-12 | `enable` | Turns on | SHIPPED | `orchestrators/plugin/enable-disable.ts`, scenario `plugin/enable.feature` |
| X-13 | `disable` | Turns off | SHIPPED | `orchestrators/plugin/enable-disable.ts`, scenario `plugin/disable.feature` |
| X-14 | `disable --all` | Turns every plugin off | OPEN-BUILDABLE | Not parsed. A loop over our disable code |
| X-15 | `update` for one plugin | Moves to the new version | SHIPPED | `orchestrators/plugin/update-flow.ts`, scenario `plugin/update.feature`. Ours can also update all |
| X-16 | `update --scope managed` | Plugins of the administrator | QUESTION | See G-05 |
| X-17 | `list` | Installed plugins | SHIPPED | `orchestrators/plugin/list-flow.ts`, scenario `plugin/list.feature` |
| X-18 | `list --available` | Adds the plugins of the catalogs | SHIPPED | Scenario `plugin/list-filters.feature` |
| X-19 | `list --enabled`, `list --disabled` | Filters by state | OPEN-BUILDABLE | Our filters are `--installed`, `--available`, `--unavailable`, `--partial`, `--remote` (`edge/flag-catalog.ts`). The state is already on each row |
| X-20 | `list --json` | Fields for programs | OPEN-BUILDABLE | As X-09. The LLM tool `pi_claude_marketplace_plugin_list` already builds a structured list |
| X-21 | `list --data-size` | Size of the data folder | OPEN-BUILDABLE | Our data folder is known (`persistence/locations.ts`) |
| X-22 | `details <plugin>` | Parts of a plugin and their cost in tokens | SHIPPED-WITH-LIMIT | Our `info` lists the parts (`orchestrators/plugin/info.ts`, scenario `plugin/info.feature`). It has no token cost. Closable with an estimate |
| X-23 | `configure <plugin>` | Sets options later | OPEN-BUILDABLE | Comes with U-12 and U-13. PRD decision 30 says how the verb is named |
| X-24 | `configure --values-stdin`, `--json` | For scripts | OPEN-BUILDABLE | A Pi command gets no standard input. Values as arguments can do the same |
| X-25 | `restore-set-aside`, `--discard` | Puts back files that an update set aside | NOT-APPLICABLE | It repairs a state of Claude Code's own cache. Our updates swap whole folders and set nothing aside |
| X-26 | `prune`, `--dry-run` | Removes dependencies that nothing needs | SHIPPED | `edge/router.ts`, scenario `plugin/prune.feature` |
| X-27 | `prune -y` | No question | NOT-APPLICABLE | Our `prune` asks nothing |
| X-28 | `init` with all its flags | Makes the skeleton of a new plugin | QUESTION | A tool for authors. Writing files is easy. No requirement or refusal was found. An author of Claude plugins has Claude Code, so the use is small, but D-RG-01 does not accept that as a reason |
| X-29 | `eval` with all its flags | Runs an author's test cases with Claude | NOT-APPLICABLE | It measures how Claude Code itself behaves with the plugin |
| X-30 | `eval init` | Makes test cases | NOT-APPLICABLE | As X-29 |
| X-31 | `tag`, `--push`, `--dry-run`, `--force`, `--message`, `--remote` | Makes the release tag `<name>--v<version>` | QUESTION | A tool for authors, as X-28. System git can do it |
| X-32 | `test` | Runs the tests of a mod | NOT-APPLICABLE | Only for mods, C-19 |
| X-33 | `validate <path>` in the session | Checks a manifest or a catalog | QUESTION | CORE-11. Left out in `parity-gaps-REQUIREMENTS.md:169`. Our resolver already finds most of the errors. It takes a verb and a text for each check |
| X-34 | `validate --strict`, `--json`, `--profile directory` | Stricter rules, output for programs, Anthropic's directory | QUESTION | With X-33. The directory rules are of no use on Pi |
| X-35 | `marketplace add <source>` | GitHub name, `#ref`, `@ref`, SSH, HTTPS, URL of a JSON file, path | SHIPPED | `orchestrators/marketplace/add.ts`, scenario `marketplace/add.feature` |
| X-36 | `marketplace add --scope` | Where to store it | SHIPPED | `edge/router.ts` |
| X-37 | `marketplace add --json`, and `--json` on `list`, `remove`, `update` | Output for programs | OPEN-BUILDABLE | As X-09 |
| X-38 | `marketplace list` | Names and sources | SHIPPED | Scenario `marketplace/list.feature` |
| X-39 | `marketplace remove`, `rm` | Removes it and its plugins | SHIPPED | Scenario `marketplace/remove.feature` |
| X-40 | `marketplace update [name]` | Refreshes | SHIPPED | Scenario `marketplace/update.feature` |
| X-41 | `/plugin` opens a panel: Discover, Installed, Marketplaces, Errors | Interactive | SHIPPED-WITH-LIMIT | `/claude:plugin browse`, scenario `plugin/browse.feature`. Plain `/claude:plugin` prints the usage. The screens were not compared one by one here |
| X-42 | `/plugin help` | Prints the subcommands | SHIPPED | `edge/handlers/plugin/help.ts`, scenario `plugin/help.feature` |
| X-43 | `/plugin errors` | Load errors of plugins | OPEN-BUILDABLE | Our warnings come once at load. `pending` and `info` show part of them. A verb could print them again |
| X-44 | `/plugin manage` | Opens the Installed tab | OPEN-BUILDABLE | `browse` can open at the installed list |
| X-45 | `/plugin stats` | How much each skill is used | OPEN-BUILDABLE | We see each skill start (`orchestrators/skill-invocation.ts`). It needs a local counter. IL-4 forbids sending data, not counting on the user's own disk, but check the wording first |
| X-46 | Short names `i`, `ls`, `config`, `market`, `rm` | Aliases | SHIPPED-WITH-LIMIT | We have `ls`, `market` and `rm` (`edge/router.ts`). `i` is missing, and `config` comes with X-23. Closable |
| X-47 | `/reload-plugins` | Loads changes in the running session | SHIPPED | `/claude:plugin reload` (RELOADCMD-D1), scenario `plugin/reload.feature` |
| X-48 | `/reload-plugins --force` | Reloads although the MCP tools change | NOT-APPLICABLE | Our reload has no such stop, so there is nothing to force |
| X-49 | A reload after `install`, `enable`, `disable` and the others | In the panel, Claude Code applies the change itself | QUESTION | PI-01. `ctx.reload()` exists for commands (Pi `types.d.ts:348`). NFR-2 and PRD decision 21 say that the user runs `/reload`. It takes one call after a change, and a rule for a busy session |
| X-50 | `--plugin-dir` | Loads a plugin folder, a `.zip` or a folder of plugins for one session | QUESTION | PI-04. Left out in `parity-gaps-REQUIREMENTS.md:171` as "against SC-1". `pi.registerFlag` and `getFlag` (Pi `types.d.ts:1311`, `:1321`) can carry the flag. It takes a set of plugins that is never written to disk |
| X-51 | `--plugin-url` | Downloads a plugin for one session | QUESTION | With X-50 and S-06. It also needs a network decision |

## 11. Settings that govern plugins

Most of these are for administrators. PROJECT.md:2358 leaves "Managed/allowlist/blocklist policies" out with the reason "no Pi equivalent". That is an earlier exclusion without a decision ID, so the rows are QUESTION. Our code could read Claude Code's own managed settings file and obey it. One answer can settle G-05 to G-20.

| ID | Setting | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| G-01 | `enabledPlugins` | Which plugins are on | SHIPPED | Our `claude-plugins.json` has the same role. `import` reads the setting (`orchestrators/import/settings.ts:103`), scenario `plugin/import.feature` |
| G-02 | `extraKnownMarketplaces` | Marketplaces of a team | SHIPPED-WITH-LIMIT | `orchestrators/import/settings.ts:107`. `import` maps `url`, `git`, `github` and `directory`. It skips `file` and `settings` sources, and `path`, `headers` and `autoUpdate` (`orchestrators/import/marketplaces.ts:42`). Closable |
| G-03 | `autoUpdate` of a marketplace | Updates in the background | SHIPPED | `marketplace autoupdate`, `orchestrators/marketplace/background-update.ts:80` (D-PL8-01), scenario `marketplace/background-update.feature` |
| G-04 | `pluginConfigs` | Saved option values | OPEN-BUILDABLE | See U-12. `import` could copy the values too |
| G-05 | `strictKnownMarketplaces`, with `hostPattern` and `pathPattern` | Only these marketplaces | QUESTION | See above |
| G-06 | `blockedMarketplaces` | Never these marketplaces | QUESTION | See above |
| G-07 | `disableCommandPluginSources` | No `command` sources | QUESTION | Only with S-07 |
| G-08 | `pluginSuggestionMarketplaces` | Which marketplaces may suggest | QUESTION | Only with E-11 |
| G-09 | `pluginTrustMessage` | A text in the trust warning | QUESTION | See above |
| G-10 | `strictPluginOnlyCustomization` (`skills`, `agents`, `hooks`, `mcp`) | Only plugins may bring these | QUESTION | It would switch off what the user has in Pi itself, which our extension does not own |
| G-11 | `disableSideloadFlags` | No `--plugin-dir` and others | QUESTION | Only with X-50 |
| G-12 | `allowedChannelPlugins` | Which channels may push | QUESTION | Only with C-07 |
| G-13 | `channelsEnabled` | Channels on for an organization | QUESTION | Only with C-07 |
| G-14 | `prependPlugins` | Order of mods, first | QUESTION | Only with C-19 |
| G-15 | `appendPlugins` | Order of mods, last | QUESTION | Only with C-19 |
| G-16 | `allowManagedModsOnly` | Only an administrator's mods | QUESTION | Only with C-19 |
| G-17 | `pluginRedirects` | Moves users from a plugin to a checked copy in the organization's own marketplace | QUESTION | In the changelog since 2.1.352. See above |
| G-18 | `allowedMcpServers`, `deniedMcpServers`, `allowManagedMcpServersOnly` | Which MCP servers may run, plugin servers too | QUESTION | We can leave a server out when we write its entry. `deniedMcpServers` also works in a user's own settings |
| G-19 | `disableDirectMcpSkills` | No skills from MCP servers | QUESTION | Only with P-41 |
| G-20 | `allowManagedHooksOnly` | Only an administrator's hooks | QUESTION | We hold the hook router, so we can stop plugin hooks |
| G-21 | `disableAllHooks` | No hooks at all | OPEN-BUILDABLE | A user setting, not only an administrator's. We have no such switch. A key of our config files can stop the hook router |
| G-22 | `disableSkillShellExecution` | `!` commands in skills and commands do not run | OPEN-BUILDABLE | A user can set it in any file. `platform/prompt-shell.ts` is the one place that runs them |
| G-23 | `skillOverrides` | Hides or shortens one skill | OPEN-BUILDABLE | We write the staged skill files, so a key of our config can leave one out. Pi also has filters for skills of its own |
| G-24 | `outputStyle` | The chosen output style | QUESTION | Only with C-15 |
| G-25 | `disableWorkflows`, `enableWorkflows` | Turns workflows off | SHIPPED-WITH-LIMIT | The user can remove the engine from Pi, which turns all workflows off. A switch of our own for plugin workflows is missing and can be added |
| G-26 | `workflowKeywordTriggerEnabled` | The word `ultracode` starts a workflow | NOT-APPLICABLE | It is about workflows that Claude writes, not a plugin's workflow. The engine has its own `/ultracode` |
| G-27 | `workflowSizeGuideline` | Advice on the number of agents | NOT-APPLICABLE | As G-26 |
| G-28 | `disableBundledSkills` | Hides Claude Code's own skills | NOT-APPLICABLE | Pi does not have them |
| G-29 | `syncClaudeAiPlugins`, `syncClaudeAiSkills` | Downloads what is on for the claude.ai account | NOT-APPLICABLE | It needs a claude.ai sign-in of Claude Code. No public interface was found |
| G-30 | `disabledMcpServers`, and a server turned off in `/mcp` | One server off, the plugin stays on | SHIPPED-WITH-LIMIT | Under the adapter, `disabled: true` on the entry stays through an update (user overrides, `docs/mcp-compatibility.md`). Under Pi's built-in MCP the user uses `/mcp`. No verb of ours |
| G-31 | `allowAllClaudeAiMcps`, `disableClaudeAiConnectors`, `managedMcpServers`, `enabledMcpjsonServers`, `disabledMcpjsonServers`, `enableAllProjectMcpServers`, `allowClaudeInChromeWithManagedMcp`, `desktopMcpServersListScope` | Servers that do not come from a plugin | NOT-APPLICABLE | They govern connectors, a project's own `.mcp.json` and the desktop app |
| G-32 | Plugins in a skills folder (`.claude/skills/<plugin>/`) | Loaded in place | DECLINED | PROJECT.md, Out of Scope, "Reuse of `.claude` content", decided by the user on 2026-12-13 |

## 12. Environment variables

| ID | Variable | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| N-01 | `CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS` | Time limit of a git command | SHIPPED | `platform/git-timeout.ts` (D-SG-13), scenario `plugin/failure-messages.feature:31` |
| N-02 | `CLAUDE_CODE_PLUGIN_KEEP_MARKETPLACE_ON_FAILURE` | Keeps the old copy when the host is down | SHIPPED | `shared/upstream-flag.ts` (D-SG-15), scenario `plugin/url-marketplace-update.feature:55` |
| N-03 | `CLAUDE_CODE_PLUGIN_PREFER_HTTPS` | HTTPS instead of SSH for GitHub | SHIPPED | `shared/upstream-flag.ts` (D-SG-24), scenario `plugin/github-transport.feature:155` |
| N-04 | `CLAUDE_CODE_PLUGIN_CACHE_DIR` | Another folder for plugins | OPEN-BUILDABLE | Not read. `PI_CODING_AGENT_DIR` moves the whole Pi folder. Every path of ours comes from `persistence/locations.ts`, but containment (NFR-10) names the folders, so it needs a decision row |
| N-05 | `CLAUDE_CODE_PLUGIN_DIRS` | Folders to load for the session | QUESTION | The same as X-50, by a variable |
| N-06 | `CLAUDE_CODE_PLUGIN_DIR_WATCH` | Reloads a mod when its file changes | QUESTION | Only with C-19 |
| N-07 | `CLAUDE_CODE_PLUGIN_SEED_DIR` | A read-only set of plugins, for container images | OPEN-BUILDABLE | Not read. The code would look there before it clones. It helps users without a network |
| N-08 | `CLAUDE_CODE_SYNC_PLUGIN_INSTALL` | `-p` waits for the installs | SHIPPED-WITH-LIMIT | With `autoapply` on, our load does the installs before the first message (AAP-01), in every mode, scenario `plugin/autoapply.feature`. The variable itself is not read |
| N-09 | `CLAUDE_CODE_SYNC_PLUGIN_INSTALL_TIMEOUT_MS` | Limit of that wait | OPEN-BUILDABLE | `autoapply` has no total limit. Each git command has one (N-01) |
| N-10 | `CLAUDE_CODE_ENABLE_BACKGROUND_PLUGIN_REFRESH` | `-p` takes new plugins between turns | GAP-PI | A Pi print run cannot reload its resources between turns: `ctx.reload()` is on the context of a command only (`types.d.ts:348`) |
| N-11 | `CLAUDE_CODE_DISABLE_OFFICIAL_MARKETPLACE_AUTOINSTALL` | Does not add the official marketplace by itself | NOT-APPLICABLE | We never add it by ourselves. The user runs `bootstrap` |
| N-12 | `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` | Turns the background update off | SHIPPED | `orchestrators/marketplace/background-update.ts:60` |
| N-13 | `DISABLE_AUTOUPDATER` | Turns the background update off | SHIPPED | `orchestrators/marketplace/background-update.ts`, scenario `marketplace/background-update.feature:179` |
| N-14 | `FORCE_AUTOUPDATE_PLUGINS` | Updates plugins although N-13 is set | SHIPPED | `orchestrators/marketplace/background-update.ts:56`, scenario `marketplace/background-update.feature:199` |
| N-15 | `DISABLE_UPDATES` | Blocks all updates of Claude Code | OPEN-BUILDABLE | Our gate does not read it. The page speaks of `claude update` and names `DISABLE_AUTOUPDATER` as the weaker switch, so a check of the plugin effect should come first |
| N-16 | `CLAUDE_CONFIG_DIR` | Claude Code's own folder | SHIPPED | `import` reads it (`orchestrators/import/settings.ts:33`) |
| N-17 | `CLAUDE_CODE_DISABLE_BUNDLED_SKILLS` | Hides Claude Code's own skills | NOT-APPLICABLE | As G-28 |
| N-18 | `MCP_TIMEOUT` | Time to start a server | OPEN-BUILDABLE | Not read. We could turn it into a value of the entry. A user sets it for Claude Code, so it is a choice whether Pi should obey it |
| N-19 | `MCP_TOOL_TIMEOUT` | Limit of one tool call | OPEN-BUILDABLE | As N-18, `requestTimeoutMs` of the entry |
| N-20 | `CLAUDE_CODE_MCP_TOOL_IDLE_TIMEOUT` | Limit of a quiet call | OPEN-BUILDABLE | We write the default, 30 minutes for stdio and 5 for remote (`domain/mcp-server-features.ts:102`), but do not read the variable |
| N-21 | `MAX_MCP_OUTPUT_TOKENS` | Size of a tool result | SHIPPED-WITH-LIMIT | The adapter has its own `outputGuard` setting. The variable is not read |
| N-22 | `ENABLE_TOOL_SEARCH` | Tools on demand | SHIPPED-WITH-LIMIT | We always write `directTools: "search"`, the upstream default. The user can change an entry. The variable is not read |
| N-23 | `MCP_PROTOCOL_NEGOTIATION`, `MCP_SDK_GENERATION` | Which protocol revision | SHIPPED-WITH-LIMIT | The adapter has `protocolVersion` on an entry, and a user's value stays through an update, scenario `mcp-server/lifecycle.feature:616`. We write none, see P-36 |
| N-24 | `CLAUDE_CODE_MCP_AUTO_BACKGROUND_MS` | When a long call goes to the background | GAP-COMPANION | See P-35 |
| N-25 | `CLAUDE_CODE_MCP_ALLOWLIST_ENV` | A stdio server gets only a few variables of the shell | OPEN-BUILDABLE | Not read. We write `env` of each entry, but the adapter adds its own environment, so it takes a small wrapper around the server's command |
| N-26 | `MCP_CLIENT_SECRET`, `MCP_OAUTH_CALLBACK_PORT` | Values for `claude mcp add` | NOT-APPLICABLE | They are for servers that a user adds by hand |
| N-27 | `MCP_CONNECTION_NONBLOCKING`, `MCP_CONNECT_TIMEOUT_MS`, `CLAUDE_CODE_MCP_STARTUP_WAIT_MS`, `MCP_SERVER_CONNECTION_BATCH_SIZE`, `MCP_REMOTE_SERVER_CONNECTION_BATCH_SIZE` | How many servers start at once, and who waits | GAP-COMPANION | The adapter decides when it connects. No option for these was found in 7.0.1 |
| N-28 | `MCP_DISCOVERY_CACHE` and its three limits | A cache of tool lists | NOT-APPLICABLE | It tunes Claude Code's own cache. The adapter has its own (`metadata-cache.ts`) |
| N-29 | `CLAUDE_CODE_EXPERIMENTAL_MCP_EVENTS` | Turns MCP events on | QUESTION | See P-42 |
| N-30 | `ENABLE_CLAUDEAI_MCP_SERVERS` | Connectors of claude.ai | NOT-APPLICABLE | They do not come from a plugin |
| N-31 | `CLAUDE_CODE_DISABLE_WORKFLOWS` | Turns workflows off | OPEN-BUILDABLE | As G-25. Our workflows bridge could leave them out |
| N-32 | `CLAUDE_CODE_WORKFLOW_MAX_CONCURRENT_AGENTS` | 1 to 256 agents at once | GAP-COMPANION | The engine stops at 16 (`MAX_CONCURRENCY`, 3.19.1). Its `concurrency` argument can only lower it |
| N-33 | `CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS` | Waits so that agents can share a cached prompt | GAP-COMPANION | No such wait was found in the engine |
| N-34 | `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS` | Restarts an agent that is stuck | GAP-COMPANION | See W-12. The engine has a time limit for an agent, not a stall check |
| N-35 | `MAX_STRUCTURED_OUTPUT_RETRIES` | Tries for a valid object | GAP-COMPANION | It is documented for `--json-schema`. No option was found in the engine |

## 13. Dependencies

| ID | Part | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| Y-01 | `"name"` | A plugin of the same marketplace | SHIPPED | `domain/dependencies.ts:226`, scenario `plugin/install-dependencies.feature` |
| Y-02 | `"name@marketplace"` | Another marketplace, when K-12 allows it | SHIPPED | `domain/dependency-closure.ts:555` |
| Y-03 | Object with `version`: a semver range | The newest release that fits | SHIPPED | `domain/dependency-range.ts`, scenario `plugin/install-dependencies.feature:7` |
| Y-04 | Release tags `<name>--v<version>` | Where the versions come from | SHIPPED | `domain/release-tag.ts` (D-SG-09) |
| Y-05 | Pre-releases only when the range names one | Semver rule | SHIPPED | `domain/dependency-range.ts` |
| Y-06 | Two ranges that do not meet | The install fails with a reason | SHIPPED | Scenario `plugin/install-dependencies.feature:493` |
| Y-07 | Missing dependencies are installed with the plugin | Also at a reload and at a background update | SHIPPED-WITH-LIMIT | Install, `apply` and the background pass do it. A plain load does not, because a load changes nothing (APL-D1). `autoapply` closes the difference for a user who wants it |
| Y-08 | `prune`: a dependency that nothing needs | Removed on request | SHIPPED | `domain/dependency-orphans.ts`, scenario `plugin/prune.feature` |
| Y-09 | A dependency starts enabled, although its `defaultEnabled` is `false` | Rule since the field exists | SHIPPED | `orchestrators/plugin/install-flow-ledger.ts:622` |
| Y-10 | A release whose `engines` does not fit is passed over | An older release is taken | OPEN-BUILDABLE | Comes with M-18 |
| Y-11 | A dependency with a `command` source or a `headersHelper` is never installed by itself | Safety rule | NOT-APPLICABLE | We refuse both source types today. The rule must come with S-07 and E-13 |

## 14. MCP servers of a plugin

State under pi-mcp-adapter 7.0.1. "Built-in" is Pi's own MCP, 1.11.0 and 1.12.0.

### 14.1 Fields of a server

| ID | Field | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| P-01 | `type` absent or `stdio` | A local process | SHIPPED | `domain/mcp-server-features.ts:280`, scenario `mcp-server/configuration.feature`. Built-in: works |
| P-02 | `type: "http"` and `"streamable-http"` | Remote | SHIPPED | `domain/mcp-server-features.ts:280`. Built-in: works |
| P-03 | `type: "sse"` | Older remote form | SHIPPED | `domain/mcp-server-features.ts:260`. Built-in: refused, it has no SSE client. The relay of P-04 could carry it |
| P-04 | `type: "ws"` | WebSocket | OPEN-BUILDABLE | Refused today, scenario `mcp-server/verdict-markers.feature:430`. Neither the adapter nor the built-in has a WebSocket client. But both start stdio servers, and Node 22 has a `WebSocket`. A small relay program of ours (stdio on one side, WebSocket on the other) can carry it. Our documents call this a gap |
| P-05 | `type`: `sse-ide`, `ws-ide`, `sdk`, `claudeai-proxy` | For editors and Anthropic's own hosts | NOT-APPLICABLE | A plugin server cannot use them outside those hosts |
| P-06 | `command` | The program | SHIPPED | `domain/mcp-server-features.ts:280` |
| P-07 | `args` | Its arguments | SHIPPED | Scenario `mcp-server/configuration.feature:600` |
| P-08 | A `command` or an argument that starts with `~` | Passed on as written | OPEN-BUILDABLE | We refuse the server, because the adapter turns `~` into the home folder (AVAR-03), scenario `mcp-server/configuration.feature:747`. On POSIX, `sh -c "exec ..."` with quoting keeps the text. No way was found for Windows |
| P-09 | `env` | Environment of the process | SHIPPED | Scenario `mcp-server/configuration.feature:427` |
| P-10 | `url` | Address | SHIPPED | `domain/mcp-server-features.ts:260` |
| P-11 | `headers` | Fixed headers | SHIPPED-WITH-LIMIT | Scenario `mcp-server/configuration.feature:185`. A header whose variable is not set arrives empty, where Claude Code keeps the text, `:345`. Built-in: equal to Claude Code, `:386` |
| P-12 | `headersHelper` | A shell command prints headers at each connection | OPEN-BUILDABLE | MCP-04. The adapter's `requestHeadersCommand` (`types.ts:430`, `request-headers-command.ts`) runs a command for each HTTP request and reads a JSON object of headers. Map to `sh -c "cd <plugin root> && <helper>"`. Differences to settle: once for each request and not for each connection, the credential variables must be removed, no retry after a 401. Built-in: GAP-PI, it has only fixed headers |
| P-13 | `oauth.clientId` | A client that is already registered | SHIPPED | `domain/mcp-server-features.ts:169`, scenario `mcp-server/builtin-values.feature:26` |
| P-14 | `oauth.callbackPort` | A fixed port | SHIPPED | `domain/mcp-server-features.ts:184` |
| P-15 | `oauth.authServerMetadataUrl` | Where the sign-in server describes itself | SHIPPED | `domain/mcp-server-features.ts:169` |
| P-16 | `oauth.scopes` | Fixed scopes | SHIPPED | `domain/mcp-server-features.ts:169` |
| P-17 | `oauth.xaa` | Removed. The key is ignored, and the server uses the normal sign-in | OPEN-BUILDABLE | We still refuse a server that sets it (`domain/mcp-server-features.ts:407`), so it runs in Claude Code and not here. Small fix: ignore the key |
| P-18 | `timeout`, at least 1000 ms | Limit of the whole call | SHIPPED-WITH-LIMIT | `requestTimeoutMs`. In the adapter, progress starts the time again, so it is a limit of silence. Not closable from outside |
| P-19 | `request_timeout_ms` | Used when `timeout` is absent | SHIPPED | `domain/mcp-server-features.ts:223` |
| P-20 | `alwaysLoad` | Tools of the server are always in the prompt | SHIPPED | `domain/mcp-server-features.ts:287` |
| P-21 | `toolPermissions` | Rules for each tool | QUESTION | MCP-03. We only warn, scenario `mcp-server/configuration.feature:798`. A project decision (ANAME-07) says so, because the adapter has no rule for each tool and its `approveTools` belongs to the user. The first reason is wrong. The adapter has `excludeTools` and `approveTools` with names and patterns (`types.ts:495`), and our own `tool_call` handler can refuse a call. First find out whether Claude Code obeys these rules for a plugin's server at all. The binary's texts speak of connectors |
| P-22 | `tools[].permission_policy` | The same in another form | QUESTION | MCP-03. As P-21 |
| P-23 | `bareElicitationCapability` | Announces elicitation without its modes | GAP-COMPANION | The adapter always announces form and URL, with no switch for one server. Built-in: installs, scenario `mcp-server/verdict-markers.feature:405` |
| P-24 | `cwd`, `role`, `discoveryCache` and unknown fields | Ignored | SHIPPED | Left out without a message, as upstream |
| P-25 | `${VAR}` and `${VAR:-default}` in fields | Filled from the shell | SHIPPED | `domain/mcp-server-features.ts`, scenario `mcp-server/configuration.feature:542` |
| P-26 | Credential variables that a remote server never gets | Read as empty | SHIPPED | `domain/claude-credential-denylist.ts`, scenario `mcp-server/configuration.feature:902` |
| P-27 | A path in `mcpServers` without `./` | Refused | OPEN-BUILDABLE | MCPREF-01. We load it, scenario `mcp-server/sources.feature:432`. Making it an error is a small change |
| P-28 | A bundle in the plugin: `.mcpb` or `.dxt` | Unpacked, and its server started | OPEN-BUILDABLE | MCPB-01. Refused today (D-CF6-01), scenario `mcp-server/sources.feature:404`. It takes a zip reader with path checks and a translation of the bundle's manifest. The adapter then runs an ordinary stdio server |
| P-29 | A bundle at an `https://` address | Downloaded first | QUESTION | As P-28, plus a decision row for the network (NFR-5) |

### 14.2 Running a server

| ID | Behavior | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| P-30 | The same server twice (same URL or same command) | Only one runs | OPEN-BUILDABLE | MCP-05. No comparison was found in our code. When we write an entry, we can compare it with the other entries that we wrote and with those of the user |
| P-31 | Both MCP programs loaded in Pi | No counterpart | SHIPPED-WITH-LIMIT | MCP-10. We choose the adapter (`platform/pi-api.ts:481`), scenario `mcp-server/implementation-switch.feature`. A hook can still see a wrong tool name in that case (HOOKPROXYBOTH-01). Closable |
| P-32 | A project's plugin server starts without a question | Never asks for a plugin's server | DECLINED | D-CF6-03. The adapter asks, and we never answer in the user's place, scenario `mcp-server/project-scope.feature` |
| P-33 | Sign-in with OAuth | `/mcp` | SHIPPED | The adapter's panel and `docs/auth.md`. Built-in: `/mcp` |
| P-34 | A lost connection is made again | Up to five tries, then more in the background | SHIPPED-WITH-LIMIT | The adapter connects again at the next use (`lifecycle.ts`, `lazy`). It does not follow the same number of tries. The user can set `lifecycle: "keep-alive"` |
| P-35 | A call over two minutes goes to the background | Claude goes on, the result comes later | GAP-COMPANION | No option was found in the adapter 7.0.1. Only server tasks (P-36) run in the background |
| P-36 | MCP tasks: the server runs a long job | Protocol revision 2026-07-28 | SHIPPED-WITH-LIMIT | The adapter has them (`mcp-tasks.ts`), but only with `protocolVersion` `auto` or `2026-07-28` on the entry, and we write none. A user can add it, and it stays through an update, scenario `mcp-server/lifecycle.feature:616`. Closable: write `auto` as our default, after a test |
| P-37 | The server changes its tools (`list_changed`) | The list is read again | SHIPPED | Adapter `server-manager.ts:1546`. Built-in: `runtime.js:335` |
| P-38 | Resources as tools | List and read | SHIPPED | Adapter `resource-tools.ts`, scenario `mcp-server/resources.feature:8`. Built-in: `resources.js` |
| P-39 | `@server:uri` in a prompt | Adds the resource | OPEN-BUILDABLE | On Pi, `@` completes files only. `ctx.ui.addAutocompleteProvider` can offer resources, and the `input` event can replace the text. To read the resource, our code can use the adapter's tool call event, which our MCP tool hooks use (`platform/mcp-tool-call.ts`) |
| P-40 | Prompts of a server as commands | `/mcp__plugin_<plugin>_<server>__<prompt>` | SHIPPED-WITH-LIMIT | The adapter makes `/mcp__mcp__plugin_<plugin>_<server>___<prompt>`. Our alias menu could offer Claude Code's name. Built-in: GAP-PI, it has no prompts |
| P-41 | Skills of a server: `plugin_<plugin>_<server>:<skill>` | Beta since 2.1.332 | OPEN-BUILDABLE | The adapter's protocol event can send requests of a namespace that we register. The page with the exact method names is not reachable from here, so this needs a check first. Built-in: GAP-PI |
| P-42 | MCP events: Claude subscribes to a server | Beta, behind a variable | QUESTION | The adapter's protocol event has streams for it. Claude uses a tool to subscribe, so it takes a new tool of ours (CCTOOLS-01) |
| P-43 | Elicitation: the server asks the user | A dialog, form and URL | SHIPPED | Adapter `elicitation-handler.ts`. Built-in: GAP-PI, no handler |
| P-44 | Sampling: the server asks for a model reply | Not offered | DECLINED | D-PG9-08. The adapter offers it, and we record the difference (MCPSAMPLING-01). A user can turn `settings.sampling` off |
| P-45 | Roots | The launch folder and each added folder | SHIPPED-WITH-LIMIT | Adapter `server-manager.ts:1567`, built-in `runtime.js:317`: the session folder only. Pi has no added folders |
| P-46 | A result that is too long goes to a file | 25,000 tokens or 50,000 characters | SHIPPED-WITH-LIMIT | The adapter's `outputGuard`: 51,200 bytes and 2,000 lines. Other numbers, the same idea. The user can change them |
| P-47 | `_meta["anthropic/maxResultSizeChars"]` of a tool | A higher limit for that tool | GAP-COMPANION | The adapter does not read a tool's `_meta`, and shows it to nobody (no `anthropic/` in its source) |
| P-48 | `_meta["anthropic/alwaysLoad"]` of a tool | One tool always in the prompt | GAP-COMPANION | As P-47. `docs/mcp-compatibility.md:746` says the same |
| P-49 | `_meta["anthropic/requiresUserInteraction"]` of a tool | Asks the user at each call | GAP-COMPANION | As P-47. `approveTools` could ask, but we do not know the marked tools when we write the entry |
| P-50 | A picture in a result | Shown, and saved to a file | SHIPPED-WITH-LIMIT | The model gets the picture (adapter `tool-registrar.ts:196`). The saved copy is missing. A `tool_result` handler of ours could save it |
| P-51 | An input schema with `anyOf`, `oneOf` or `allOf` at the top | Made flat, with a hint in the description | GAP-COMPANION | The adapter passes the schema on (`tool-parameters.ts`). Built-in: `normalizeMcpInputSchema`, not compared in detail. Whether the request then fails depends on the model provider. Not tried |
| P-52 | A tool with an invalid schema is left out, and the others stay | Named to Claude | GAP-COMPANION | No such check was found in the adapter. Built-in: `isMcpInputSchemaDeclarable` leaves such a tool out |
| P-53 | A tool name over 128 characters is left out | API limit | SHIPPED | The adapter has `MAX_TOOL_NAME_LENGTH` (`proxy-modes.ts:192`) |
| P-54 | `idempotentHint` and `readOnlyHint`: a lost call is sent once more | HTTP servers | GAP-COMPANION | The adapter repeats a request only when the server refused it before it ran (`session-recovery.ts:13`). Built-in: only for requests that it marks as read-only (`runtime.js:208`) |
| P-55 | `instructions` of a server | Given to Claude | SHIPPED | Adapter `server-manager.ts:1303`. Built-in: `runtime.js:349` |
| P-56 | Tool names `mcp__plugin_<plugin>_<server>__<tool>` | Used by rules and hooks | SHIPPED | `toolPrefix: "mcp"` on the entry, scenario `mcp-server/listing.feature`. Built-in: the hooks bridge gives hooks the Claude Code name |
| P-57 | MCP Apps (a server's own screens) | Not in the terminal | SHIPPED | We write `openUi: false` (D-PG9-07), scenario `mcp-server/invocation.feature` |
| P-58 | A server asks for one more scope (403 `insufficient_scope`) | Says which scope is missing | GAP-COMPANION | No handling was found in the adapter's source |
| P-59 | Claude hears that a server failed to start | With tool search | SHIPPED-WITH-LIMIT | The adapter tells the model the reason when it uses the server (`failure-backoff.ts:21`), not before |

## 15. Workflows

State with pi-dynamic-workflows. "Engine" is version 3.19.1. Where 3.15.0 differs was not checked for each row. Workflows run in the engine. We only install the script, byte for byte (WBRG-01).

| ID | Feature | Claude Code | State | Evidence, or what it takes |
| --- | --- | --- | --- | --- |
| W-01 | `meta.name` and `meta.description` | Required | SHIPPED | `domain/workflow-script.ts`, scenario `workflow/refusals.feature` |
| W-02 | `meta.whenToUse` | Shown in the list of workflows | GAP-COMPANION | The engine has no such field and ignores it. We could add the text to the `description` of the saved file, but Claude Code shows it as its own line |
| W-03 | `meta.phases[].title` and `detail` | Groups in the progress view | SHIPPED | Engine `WorkflowMeta` |
| W-04 | `meta.phases[].model` | The model of that phase | SHIPPED | Engine `WorkflowMeta` |
| W-05 | `meta.title` and `meta.model` | Label, and the model of the run | SHIPPED-WITH-LIMIT | The engine uses `model`. It ignores `title` |
| W-06 | A script whose `meta` breaks a rule | Not loaded, with a warning | DECLINED | D-CF7-04. Six forms install with a note, and the engine refuses them when they run, scenario `workflow/refusals.feature:96` (WFLPARITY-01) |
| W-07 | `Date.now()`, `Math.random()`, `new Date()` | Fail when they run | DECLINED | D-CF7-03. We refuse the script at install, scenario `workflow/refusals.feature:40` |
| W-08 | `agent(prompt)` returns text | One subagent | SHIPPED | Scenario `workflow/agent-steps.feature:17` |
| W-09 | `agent` option `label` | Name in the view | SHIPPED | Engine `AgentOptions` (`src/workflow.ts:511`) |
| W-10 | `agent` option `phase` | Group in the view | SHIPPED | Engine `AgentOptions` |
| W-11 | `agent` option `schema` | Returns a checked object | SHIPPED | Scenario `workflow/agent-steps.feature:128` |
| W-12 | `agent` option `stallMs`, and the restart of an agent that is stuck | Up to six tries | GAP-COMPANION | The engine ignores the option. It has `agentTimeoutMs` and `retries`, which count the whole time and not the silence |
| W-13 | `agent` option `model` | Another model | SHIPPED-WITH-LIMIT | Engine `AgentOptions`. With no value, Claude Code takes the session's model and the engine takes its own, unless the user sets `inheritMainModel` (D-PG8-08) |
| W-14 | `agent` option `effort` | `low` to `max` | QUESTION | WF-03. The engine ignores it, but it has the same thing under the name `thinking`. We could put a few lines in front of the script that rename the option. The rule against it is ours: a script is installed byte for byte (WBRG-01) |
| W-15 | `agent` option `isolation: "worktree"` | A git worktree, removed when nothing changed | SHIPPED-WITH-LIMIT | Scenario `workflow/agent-steps.feature:96`. The engine keeps the worktree |
| W-16 | `agent` option `agentType` | An agent of the plugin | SHIPPED | Scenario `workflow/agent-types.feature` |
| W-17 | The tool list of that agent type | Kept | GAP-COMPANION | D-PG4-14, PG-SEC-01. The engine drops denied built-in tools only when its settings list `builtin:codemode`. We print a note, scenario `workflow/agent-restrictions.feature` |
| W-18 | `agent` option `disallowedTools` | Tools that this agent does not get | GAP-COMPANION | Not in `AgentOptions`. The engine ignores it without a word |
| W-19 | `agent` option `bashCommandClamp` | Only some shell commands | GAP-COMPANION | As W-18. It has no documentation page. The name is in the binary |
| W-20 | A note for an option that the engine ignores | No counterpart | OPEN-BUILDABLE | The other half of WF-03. We already parse each script and print notes for agent types (`orchestrators/plugin/discover-names.ts:288`). The same can name `effort`, `stallMs`, `disallowedTools` and `bashCommandClamp`. The last two are limits of safety, so silence is bad |
| W-21 | An `agentType` that does not exist | The call throws | SHIPPED-WITH-LIMIT | The engine runs the agent with default tools. We note it at install, scenario `workflow/agent-types.feature:18` |
| W-22 | `agent()` returns `null` when the agent failed or was skipped | For each failure | SHIPPED-WITH-LIMIT | The engine returns `null` for some failures and rejects for the others |
| W-23 | `parallel(thunks)` | Never rejects | SHIPPED-WITH-LIMIT | D-PG8-10. The engine rejects for a failure that it cannot recover from |
| W-24 | `pipeline(items, ...stages)` with `(previous, item, index)` | A stage that throws gives `null` | SHIPPED-WITH-LIMIT | D-PG8-10. As W-23 |
| W-25 | `phase(title)` | Starts a group | SHIPPED | Engine `workflow.ts:2215` |
| W-26 | `log(message)` | A line for the user | SHIPPED | Engine `workflow.ts:2214` |
| W-27 | `console.log` and others | A line in the log | SHIPPED-WITH-LIMIT | The engine has `log`, `info`, `warn`, `error` (`workflow.ts:2220`). `console.debug` is missing, so that call throws |
| W-28 | `setTimeout` and `clearTimeout` | There | GAP-COMPANION | Not among the globals of the engine's script (`workflow.ts:2225`). A script that uses them fails |
| W-29 | `args` from the model | The value as given | SHIPPED | Scenario `workflow/run.feature:66` |
| W-30 | `args` from a typed command | The typed text as one string | GAP-COMPANION | D-CF7-02. The engine makes an object, with the text in `_raw`, scenario `workflow/run.feature:27` |
| W-31 | `budget.total`, `spent()`, `remaining()` | From "+500k" in the user's message, for the whole turn | SHIPPED-WITH-LIMIT | The engine has `budget` for one run, from the tool argument `tokenBudget`. With no value, `total` is `null`, as upstream |
| W-32 | `workflow(name, args)` | Runs a saved workflow as a step | SHIPPED | Scenario `workflow/run.feature:89` |
| W-33 | `workflow({ scriptPath }, args)` | Runs a script file as a step | GAP-COMPANION | The engine reads the first argument as a name or as script text (`workflow.ts`, `workflowFn`) |
| W-34 | `workflow()` inside a child | One level only | SHIPPED | The engine throws "can nest only one level deep" |
| W-35 | No `import()`, no file access | Sandbox | SHIPPED | Engine's script context. It says itself that it is no security border |
| W-36 | 16 agents at once | Fewer on a small computer | SHIPPED | Engine `MAX_CONCURRENCY` 16. The number for a small computer was not compared |
| W-37 | 1000 agents in a run | Then an error | SHIPPED | Engine `MAX_AGENTS_PER_RUN` |
| W-38 | 4096 items in one `parallel` or `pipeline` | Then an error | GAP-COMPANION | No such limit was found in the engine. The 1000 agents of W-37 stop most cases |
| W-39 | A script over 512 KiB | Not loaded | SHIPPED | `bridges/workflows/discover.ts` |
| W-40 | A run waits at a usage limit and goes on later | By itself | SHIPPED-WITH-LIMIT | Engine `usage-limit-scheduler.ts`. Its rules were not compared with Claude Code's |
| W-41 | Tool arguments `script`, `name`, `args`, `resumeFromRunId` | For the model | SHIPPED | Engine `workflow-tool.ts:63` to `:142` |
| W-42 | Tool argument `scriptPath` | Runs a file | GAP-COMPANION | Not in the engine's tool. It matters little for a plugin, whose workflows have a name |
| W-43 | `/workflows` | Shows the runs | SHIPPED | Engine `workflow-commands.ts:153` |
| W-44 | Approval before a run that the model starts | A dialog, and rules such as `Workflow(<name>)` | OPEN-BUILDABLE | Our `tool_call` handler sees the `workflow` tool and can ask with `ctx.ui.confirm`. We already prove that the tool is the engine's (D-RG5-04). D-CF7-01 says that Pi gives no hook here. That is true only for W-45. Pi has no permission system, so ask the maintainer whether a question fits |
| W-45 | Approval before a run that the user starts by a typed command | The same dialog | GAP-PI | D-CF7-01. Pi runs an extension's command before the `input` event (`agent-session.js:1783`), and the engine owns the command |
| W-46 | MCP tools in a workflow's agent | All of the session | SHIPPED-WITH-LIMIT | D-PG8-08. None by default. The user can list `pi-mcp-adapter` in the engine's `providerMiddlewareExtensions`. We do not write that setting (D-PG8-09) |
| W-47 | Plugin hooks in a workflow's agent | They run | OPEN-BUILDABLE | The same engine setting loads any file extension in the child (`src/agent.ts:971`, engine README line 255), so it could load ours. Not tried. It needs a test that our load is right in such a child, and a sentence in our documents or a decision to write the engine's setting (NFR-10) |
| W-48 | Plugin skills in a workflow's agent | They can be used | OPEN-BUILDABLE | As W-47. Our `resources_discover` gives the skill paths |
| W-49 | `CLAUDE.md` in a workflow's agent | Given at the start | SHIPPED | On Pi it is `AGENTS.md`, Pi's own context file |
| W-50 | The command name `<plugin>:<name>` | From `meta.name` | SHIPPED-WITH-LIMIT | WF-06. We drop a leading `<plugin>-`, so `acme-audit` of `acme` is `acme:audit`. When two names would meet, both stay in full (D-PG8-18). Closable: stop dropping it, which renames installed commands |
| W-51 | Two scripts with one name | The last one wins | SHIPPED | D-PG8-07, scenario `workflow/collisions.feature` |
| W-52 | A script whose file name starts with a dot | Loaded | OPEN-BUILDABLE | We leave it out, as in every bridge (`docs/workflows-compatibility.md`). No decision ID was found for it |
| W-53 | A script that is a symbolic link to a file | Loaded | DECLINED | D-14 in `docs/workflows-compatibility.md`, for containment. A link that stays in the plugin could be allowed, as we do for an MCP file (scenario `mcp-server/sources.feature:455`) |

The waits between agents that share a prompt (`CLAUDE_CODE_WORKFLOW_PREFIX_STAGGER_MS`) are in N-33, and the higher limit of agents at once is in N-32.

## 16. The known suspects, settled

| Item | Verdict |
| --- | --- |
| MCP-03 | QUESTION (P-21, P-22). ANAME-07 stands in the way, and one of its two reasons is wrong. Find out first whether Claude Code obeys the rules for a plugin's server |
| MCP-04 | OPEN-BUILDABLE under the adapter (P-12). GAP-PI under the built-in |
| MCP-05 | OPEN-BUILDABLE (P-30) |
| MCP-10 | Mostly shipped (P-31). HOOKPROXYBOTH-01 is left |
| WF-03 | Three parts: the agent type note is shipped, the note for ignored options is OPEN-BUILDABLE (W-20), and `effort` is a QUESTION (W-14) |
| WF-06 | Settled by D-PG8-07 and D-PG8-18 (W-50, W-51). One limit is left, the dropped prefix |
| CORE-02 | OPEN-BUILDABLE (M-02), with an upgrade rule |
| CORE-03, steps 2 and 3 (USRCFG-01) | OPEN-BUILDABLE (U-11 to U-13, X-04, X-23) |
| CORE-08 | Limit that can be closed (S-01) |
| CORE-09 | Done (E-04, D-RG2-03). The PRD still says open |
| CORE-10 (DISPLAYNAME-01) | OPEN-BUILDABLE, small (M-03, E-08) |
| CORE-11 | QUESTION (X-33, X-34) |
| CORE-04, a `settings.json` with no honored key | Still blocks a normal install. OPEN-BUILDABLE, small (C-23) |
| PI-01 | QUESTION for the automatic reload (X-49). The `reload` verb is shipped (X-47) |
| PI-02 | QUESTION (T-01). Upstream marks the key as deprecated |
| PI-04 | QUESTION (X-50, N-05) |
| OUTSTYLE-01 | QUESTION (C-15 to C-17). Not declined for good |
| CCTOOLS-01 | QUESTION. In this part: C-12 (`LSP`) and P-42 (events). The other tools (`WebFetch`, `WebSearch`, `TodoWrite`, `NotebookEdit`, `AskUserQuestion`, `Skill`, `ToolSearch`) are not container parts. Each takes one `pi.registerTool` and a rule for the tool names in agents and hooks |
| PSRC-01 | QUESTION (S-05 to S-07) |
| ENTRYSTRICTTYPE-01 | OPEN-BUILDABLE (E-05), after K-04 |

## 17. What could not be verified

- What the code of 2.1.358 does with each field. The binary has no source text (section 1).
- The full rule for `optionalDependencies` (M-20), which only the changelog describes, and the rules for `binaries` (C-21) and `bashCommandClamp` (W-19). None has a documentation page.
- Whether the filter of `/plugin` matches `tags` or `category` (E-10). The documentation says only "for search".
- The exact MCP methods for skills of a server (P-41). The proxy does not allow the page that holds them.
- Whether Claude Code obeys `toolPermissions` for a plugin's server (P-21).
- Whether our extension runs well inside a workflow's agent (W-47, W-48), whether the relay of P-04 works, and whether the `~` route of P-08 works. All three come from reading only.
- How our plugin browser compares with `/plugin`, screen by screen (X-41).
- "Not found" in a row about a companion means that a search of its source gave nothing. It is weaker than a statement in its documentation.

## 18. Where our documents are wrong or out of date

| Document | What it says | What is true |
| --- | --- | --- |
| The brief of this milestone | The JavaScript of the binary is in it as text | Not in 2.1.358. It is bytecode with a pool of strings. PROJECT.md D-PS-02 already notes this for 2.1.346 |
| `.planning/PROJECT.md:2337` and after, Out of Scope | `userConfig` and `bin` are not supported. SSH and hosted `marketplace.json` are not supported. The autoupdate at the session start is deferred. Interactive selectors are backlog | All of these are shipped: section 7, C-01, S-10, S-15, G-03, X-41 |
| `.planning/PROJECT.md:2342` | `npm` "remains the only unsupported plugin-source kind", and no official plugin uses it | `archive` and `command` exist too. D-RG-01 no longer accepts use by few plugins as a reason |
| `.planning/PROJECT.md:2358` | Policies have "no Pi equivalent" | Our own code could read and obey them. It is a choice, not a gap |
| PRD, row CORE-09 (line 853) | Open | Shipped by D-RG2-03 |
| D-PG10-19 and BACKLOG USRCFG-01 | Our use of defaults is more than Claude Code does | True for 2.1.323. Since 2.1.334 Claude Code does it too |
| D-CF7-01 and `docs/workflows-compatibility.md`, "Approval before a run" | Pi gives this extension no hook before a run | True for a typed command. A run that the model starts passes `tool_call` (W-44) |
| `docs/mcp-compatibility.md`, `headersHelper` | The adapter has nothing for it, because `requestHeadersCommand` has another contract | It can carry it with a wrapper (P-12) |
| `docs/mcp-compatibility.md`, tool rules | The adapter has no rule for each tool | It has `excludeTools` and `approveTools`, with names and patterns (`types.ts:495`) |
| `docs/mcp-compatibility.md:163` | Claude Code announces `elicitation: {}` | Since 2.1.287 it announces form and URL |
| `docs/mcp-compatibility.md:354` | Claude Code supports `oauth.xaa` | The changelog lists it as removed. Such a server now uses the normal sign-in (P-17) |
| BACKLOG WFLNOTE-01 | The install note says "the engine will refuse to load it" | The engine loads the script and refuses it when it runs. The item is right, and the note is still wrong |

## 19. Counts

The counts come from a script that read the tables above. Rows overlap in a few places, as each row says, so they do not measure the amount of work.

| Section | SHIPPED | SHIPPED-WITH-LIMIT | OPEN-BUILDABLE | QUESTION | GAP-PI | GAP-COMPANION | DECLINED | NOT-APPLICABLE | Rows |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `plugin.json` | 10 | 2 | 9 | 0 | 0 | 0 | 0 | 8 | 29 |
| `marketplace.json` | 3 | 2 | 7 | 0 | 0 | 0 | 0 | 1 | 13 |
| Entry | 4 | 2 | 4 | 3 | 0 | 0 | 0 | 0 | 13 |
| Component kinds | 2 | 0 | 12 | 6 | 1 | 1 | 0 | 2 | 24 |
| Sources | 11 | 1 | 4 | 4 | 0 | 0 | 0 | 4 | 24 |
| `userConfig` | 3 | 12 | 5 | 0 | 0 | 0 | 0 | 0 | 20 |
| Path variables | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 3 |
| Plugin settings | 0 | 0 | 0 | 1 | 0 | 1 | 0 | 0 | 2 |
| Commands | 16 | 3 | 15 | 9 | 0 | 0 | 1 | 7 | 51 |
| Settings | 2 | 3 | 4 | 17 | 0 | 0 | 1 | 5 | 32 |
| Environment | 7 | 4 | 9 | 3 | 1 | 6 | 0 | 5 | 35 |
| Dependencies | 8 | 1 | 1 | 0 | 0 | 0 | 0 | 1 | 11 |
| MCP | 24 | 10 | 9 | 4 | 0 | 9 | 2 | 1 | 59 |
| Workflows | 21 | 12 | 5 | 1 | 1 | 10 | 3 | 0 | 53 |
| **Total** | 114 | 52 | 84 | 48 | 3 | 27 | 7 | 34 | 369 |
