# Part A: names, moves, the hook rule, and the update rule

Scope: D-CPL5-01, -02, -03, -04, -12; PMNF-02, PMNF-07, PHRN-06. Code read at `3211f53`. `E` is `extensions/pi-claude-marketplace`. "Observed" means a run of Claude Code 2.1.358 in the sandbox. "Ran" means that I ran our code in my copy. "Read" means that I read the code and did not run it. My probes are in `/tmp/claude-0/s/516178347256/scratchpad/p5/research/ccA` and `.../research/probe`.

## What to know first

1. No decision is impossible. Four of them need more than the context file says.
2. **D-CPL5-03 switches a disabled MCP server on.** The key of a server holds the prefix. The user's `disabled: true` stays under the old key, so the server starts after the move (ran, Q4). The stage must carry the choice from the old key to the new one.
3. **D-CPL5-12 does not work with a change of `isSameRevision` alone.** `isRecordedCandidate` also compares the plugin root, and the root of a git copy has the commit in its folder name. So a new commit is always "another root" (Q6).
4. **D-CPL5-12 has a second trap.** When a pinned `sha` moves and its tree is not on disk, the offline planner cannot know the new version. If it lists the move, a held plugin is listed at every load. If it stays silent, `apply` no longer updates pinned plugins, and two scenarios of today fail (ran, Q6). One more optional record field solves both.
5. **D-CPL5-04 needs two refinements, both observed.** A copy with no hooks does not hold the name. Names compare letter by letter, so `Tools` and `tools` both run their hooks.
6. **D-CPL5-01: four readers split at `:`, not one.** They are `E/orchestrators/agent-models/installed-agent.ts:67`, `E/orchestrators/run-settings/limit-rules.ts:170` and `:209`, and `E/domain/skill-tokens.ts:61`. The two in `limit-rules.ts` are guards: with `:` in the manifest name, a call passes a limit that names it.
7. The read-side list in the context file has two files that derive no name (`typed-expansion.ts`, `recorded-servers.ts`). It lacks `limit-rules.ts`, `skill-tokens.ts:61` as a splitter, and, on the write side, `skill-hooks-resolution.ts:64`.
8. **D-CPL5-02: a `malformed plugin.json` note prints `{unsupported source}` today**, not `{invalid manifest}`. The refusal needs its own note class (Q3).
9. Claude Code accepts names that break a part of the plugin here: Unicode spaces, joiners, U+061C, and more than about 210 letters. On Windows, `:` and `"` break file names. D-CPL5-02 does not cover these (Q3, open question 1).
10. The scenario "A plugin whose plugin.json holds another name keeps the name of its entry" (`features/plugin/install.feature:224`) states the opposite of D-CPL5-01 and turns around. The context file does not name it.
11. The change of the prefix breaks 3 unit tests in the 73 files that I ran (about 6,800 tests). The hook rule breaks more: one fixture of `event-router.test.ts` puts one plugin into both scopes, and at least 56 tests fail (ran, Q5, Q7).

## Findings

### Q1. Where the entry name becomes a component name

**The manifest name is never used today.** `E/domain/plugin-resolver.ts:417-462` reads `plugin.json` and checks it, and `decideResolution(entry.name, ...)` (`:870`) gives only the entry name on. The schema has `name` as optional (`E/domain/components/plugin.ts`). (Read.)

**Write side.** All of these run with a resolved plugin at hand, so the resolver is the one source of the manifest name.

| Place | Name used today | Name needed |
| --- | --- | --- |
| `E/domain/skill-discovery.ts:120-122, 184-257, 341-416, 476-524` | entry | prefix |
| `E/domain/skill-tokens.ts:55-215` (references in bodies) | entry | prefix |
| `E/domain/workflow-script.ts:185-310, 374-438` | entry | prefix |
| `E/domain/skill-hooks-resolution.ts:64-67` | entry | prefix, because the name decides which of two equal skills stays. It runs inside the resolver, before the result exists, so pass the checked name in |
| `E/bridges/skills/stage.ts:245-519`, `skill-names.ts:79-97` | entry | prefix |
| `E/bridges/commands/stage.ts:144-232`, `discover.ts:240-731`, `staged-command.ts:69, 309-317` | entry | prefix; the error text at `stage.ts:72` keeps the entry name |
| `E/bridges/agents/stage.ts:84-150`, `discover.ts:85-216`, `convert.ts:287-295, 636-674, 838-1115`, `skill-preload.ts:39-98` | entry | prefix for names; entry for the index key and for `sourcePlugin` |
| `E/bridges/mcp/stage.ts:529` (`keyedServers`) | entry | prefix; every other use in the file is the owner and stays |
| `E/bridges/workflows/stage.ts:179-183`, `discover.ts` | entry | prefix |
| `E/orchestrators/plugin/discover-names.ts:123-140, 290-305, 338-375` | entry | prefix |
| `E/orchestrators/plugin/info.ts:1326, 1376, 2385-2390` (previews, MCP rows) | entry | prefix |

These keep the entry name: the hooks stage and `resources.hooks` (`update-swap.ts:985`), `data/`, clones, release tags, config, cache, `_piClaudeMarketplace` markers, all rows, and `plugin@marketplace` in `claude-skill-hooks` entries.

**Read side.** These have only a record, an index row, or a name that someone typed.

| Place | Today | Change |
| --- | --- | --- |
| `E/orchestrators/skill-alias-state.ts:144-190, 285-287, 381` | key of the record | `record.manifestName ?? key` |
| `E/bridges/hooks/mcp-server-table.ts:28-53, 115-133` (payload `mcp_server`, server of an `mcp_tool` hook) | key of the record | the same |
| `E/orchestrators/mcp/builtin-registration-step.ts:196-261` | key of the record | the same for `serverName`; owner, data folder, and description keep the key |
| `E/orchestrators/marketplace/shared.ts:484, 504-515` | key of the record | the same, from the record **before** the removal |
| `E/orchestrators/plugin/info-mcp-status.ts:143, 165, 232` | `block.plugin.name` | the same |
| `E/orchestrators/agent-models/installed-agent.ts:66-76` | splits at `:` | compare the row's declared name as a whole |
| `E/orchestrators/run-settings/limit-rules.ts:169-181` (`Agent(...)`) | splits at `:` | see below |
| `E/orchestrators/run-settings/limit-rules.ts:195-210` (`Skill(name)`) | cuts at the first `:` | see below |
| `E/domain/skill-tokens.ts:61-68` | cuts at the first `:` | `reference.startsWith(prefix + ":")` |

- **`Agent(a:b:c)` with the plugin `a:b`.** The rule gives the alias `pi-claude-marketplace-a-b-c`. The file is `pi-claude-marketplace-a:b-c`. So a call that names the file passes the limit (ran `names.ts`). A rule has no plugin at hand. Smallest fix: build the alias for every split point. There are as many as there are colons, so the set stays small.
- **`Skill(deploy)` with the plugin `a:b`.** The matcher compares `b:deploy` with `deploy`, so the limit does not hold. The name comes from the maps of `PluginNames` (`skill-alias-state.ts:378, 465`), so these maps must hold the prefix beside the name, and the matcher takes both. Do not use `endsWith(":" + name)`: a command in a folder (`demo:sub:deploy`) would then fall under `Skill(deploy)`, and today it does not.
- **`mcp__plugin_<x>_<server>` rules, matchers, and `if`** compare with the names that Pi gives. They derive nothing, so they need no change. `Agent(...)` in `if` compares with the `subagent_type` of the call. No change.
- **Forks**: `E/orchestrators/fork/plugin-agent.ts` finds the agent through `findInstalledAgent`. It needs only the fix in `installed-agent.ts`.
- **Typed lines, aliases, completion**: all go through `skill-alias-state.ts`. `typed-expansion.ts` reads its table and derives nothing.
- **Session entries**: `claude-skill-hooks` names a skill by its Pi name. After a move, the skill of an old entry has no owner, and the replay ends it. `claude-run-settings` holds rules as the author wrote them. Neither fails (read).
- **The memory folder** follows (`convert.ts:1032`), as D-CPL5-01 says.
- **LLM tools** (`edge/handlers/tools.ts`) name plugins by the install key. No change. `edge/command-tool.ts` lists commands from the alias table.
- **Notices** name the plugin by its entry name and the server by its declared name. No change.

### Q2. The record and the agents index

**Record.** Add one optional field to `PLUGIN_INSTALL_RECORD_SCHEMA` (`E/persistence/state-io.ts:95`):

```ts
/** D-CPL5-01: the `name` of the installed plugin.json, when it differs from the record's key. */
manifestName: Type.Optional(Type.String()),
```

- It is written only when it differs from the key. So absence means "the same as the key", also for a plugin with no `plugin.json`, and most records stay byte for byte as they are.
- **Pitfall:** a record of an earlier release also has no field. Its files carry the entry name, and absence says exactly that. So the two meanings agree, and no migration is needed.

Writers that build or change a record:

| Writer | What it must do |
| --- | --- |
| `E/orchestrators/plugin/install-outcome.ts:1800-1895` (install, enable, import, `apply`, `reset`) | set it from `resolved` |
| `E/orchestrators/plugin/update-swap.ts` `applyAllSuccessRecordFields` (about 1040-1065) | set it, or delete it when it is absent now |
| `E/orchestrators/plugin/update-preflight.ts:888-960` (`refreshDisabledRecord`) | **leave it alone**, see below |
| `toDisabledRecord`, `state-io.ts:250` | nothing, it spreads the record |
| `E/orchestrators/reconcile/convergence.ts:222` (`PLANNED_INSTALL_RECORD`) | nothing |
| `E/orchestrators/reset/legacy/earlier-state.ts` | nothing, it makes config only |

- **A disabled plugin.** Its record names the files of the old installation (ENBL-18), and `leftoverWorkflowsOf` and `info` read them. The refresh writes no files, so the names in `resources` stay old. The field must stay old with them. `enable` then installs the new version and writes both. If the enable ledger is given the old names as `previous*`, they are the recorded inventory, which stays right.

**Agents index row** (`E/persistence/agents-index-schema.ts:48-66`, one builder at `E/bridges/agents/stage.ts:238`):

```ts
/** D-CPL5-01: the whole declared name, `<prefix>:<folders>:<agent>`, which no reader splits. */
declaredName: Type.Optional(Type.String()),
```

- Write it always. A row without it is a row of an earlier release. For such a row, the plugin is the entry name. Strip the known `${row.plugin}:` from the front and `:${row.sourceAgent}` from the end of the asked name. What is left is the list of folders. Check it with `generatedAgentName`, as `rowDeclares` does today. This splits at `:` only for old rows, whose prefix is known.

**Does an older release read the new files?** Yes. Ran with the schemas of HEAD: `loadState` takes a record with an unknown `manifestName`, gives it back, and `saveState` keeps it. `loadAgentsIndex` takes a row with `declaredName` and reports no corruption. So `STATE_SCHEMA_VERSION` stays 4 and the index stays 1 (GEN-01).

One gap: an older release that updates the plugin writes the old names and keeps the field. After a return to the new release, the record is wrong until the next `reinstall`. GEN-01 makes no promise for a downgrade, so I would not guard it.

### Q3. Which names are safe

Ran `names.ts` over the builders of `E/domain/name.ts`, one skill, command, agent, server, and workflow each:

| Manifest name | Skill | Command file | Agent file | MCP key | Workflow | Verdict on Linux and macOS |
| --- | --- | --- | --- | --- | --- | --- |
| `a:b` | `a-b-deploy` | `a:b:deploy.md` | `…-a:b-helper.md` | `plugin_a_b_srv_` | `a:b:ship` | works, needs the four fixes of Q1 |
| `a@b`, `a.b` | `a-b-…` | as written | as written | `plugin_a_b_…` | as written | works |
| `Tools` | `tools-…` | as written | as written | as written | as written | works |
| `é-x` | `x-deploy` | as written | as written | `plugin__-x_…` | as written | works |
| `ツール`, `😀` | `name-<hash>-…` | as written | as written | `plugin_____srv_` | as written | works; see "Open questions" 4 |
| `a"b`, `a,b`, `#x` | `a-b-…` | as written | as written | `_` | as written | see below |
| 90 letters | 55 letters and a hash | 97 letters | 119 letters | 102 letters | 95 letters | works |
| 124 or more letters | the same | works | works | works | **refused**, over 128 | the workflow of the plugin is not installed |
| about 215 or more letters | the same | `ENAMETOOLONG` | `ENAMETOOLONG` | works | refused | the install fails and undoes itself |
| U+00A0, U+2009, U+3000, U+2028, U+FEFF | works | works | works | works | **refused** as white space | |
| U+200B, U+200D, U+00AD, U+061C | works | works | works | works | **refused** as a format character | |

- **What Claude Code refuses** (observed, `ccA/n2.out`): the empty name, an ASCII space anywhere, a control character (tested: tab and U+0085), and the direction characters U+200E, U+200F, U+202A to U+202E, and U+2066 to U+2069, each one tested. It takes U+061C, U+2060, U+206A, no-break spaces, joiners, lone surrogates, quotes, commas, and 300 letters. A missing name or one that is no string is refused by the type.
- Our own test must name exactly these ranges. Do not use `\p{Bidi_Control}`, because it includes U+061C, and do not use `\p{Cf}`.
- **YAML of an agent file** (ran `probe/yaml.ts` with Pi's reader): `nameScalar` (`E/bridges/agents/frontmatter.ts:124`) puts quotes around a name that YAML would misread, such as `#x`, `@a`, `*x`, or `[x`. It leaves a name with `"` or `\` bare. `a"b:helper` reads right. A name that **starts** with `"` makes the block unreadable for the workflow engine. pi-subagents does not use YAML for it and reads it as written. This can stay.
- **`,` in a name**: pi-subagents reads `aliases` as a list with commas. An alias with a comma falls apart into two. The real name still works (read).
- **Windows**: `:` and `"` cannot stand in a file name. `a:b:deploy.md` writes a second data stream of the file `a`. `commandNamespaceSeparator` handles only our own separator. Not tested, no Windows here.
- **NFR-10**: `assertSafeName` runs in every builder and refuses `.`, `..`, `/`, `\`, and control characters. `assertPathInside` runs after it. So D-CPL5-02 gives an early and clear refusal, and the guard under it stays.

**Where the check belongs.** In the resolver, right after the schema check in `readOpenedManifest` (`plugin-resolver.ts:432`), as a pure function in `E/domain/name.ts`. Then `list`, `search`, `info`, `install`, `update`, `pending`, and `apply` get one answer, and no caller can forget it.

- `PLUGIN_MANIFEST_SCHEMA` can stay as it is. A required `name` in the schema would give the note `malformed plugin.json: ...`, which prints `{unsupported source}`.
- `classifyResolverNote` (`E/shared/probe-classifiers.ts:240`) needs a new prefix constant beside `USER_CONFIG_MALFORMED_NOTE` (`:162`), tested **before** the `lspServers` arm, because the note can hold text of the author.
- `E/orchestrators/plugin/install.messaging.ts:594` shows the detail of a `userConfig` note as the cause. The new note goes the same way.
- `list` prints `(unavailable) {invalid manifest}`. `info` prints the same and the cause. `install` prints the failed row and the cause. `update` of an installed plugin prints `(skipped)` or `(failed)` with the reason and changes nothing (the path of `requirePartialInstallable`, read).
- **An installed plugin keeps running.** Its files stay, and only its next update is refused. This is the state of today for any other manifest fault.
- The cause must not print a refused name raw, because it can hold control and direction characters. Print the rule and the code point (`U+202E`), never the name.

### Q4. How the move is found and made

**Who sees the new name:**

| Path | How it learns the name | Network |
| --- | --- | --- |
| `update`, `update <marketplace>`, background update | `preparePluginUpdate` resolves the candidate (`update-preflight.ts:1285-1345`), so `candidate.manifestName` is there | as today |
| `pending`, load, `apply` | `recordMove` (`convergence.ts:470`): `offer.resolved` from the marketplace folder or a clone on disk | none |
| The same, with a git tree that is not on disk | the offer has no `resolved`, so the name is unknown, and **no move is listed** | none |
| `reinstall`, `enable`, `reset`, install of a missing dependency | they write the files again from the resolver's answer | as today |

- `unchangedDirectoryPin` (`update-preflight.ts:1105`) returns before the candidate is resolved. A plugin of `anthropic-plugin-directory` at its listed commit cannot change its manifest. But an installation of an **earlier release** at that commit still has the entry name. `update` then never moves it. The offline path has the resolved plugin for `heldPin` (`convergence.ts:402-425`). So `pending` would list a move that `update` refuses. Fix: `unchangedDirectoryPin` returns early only when the record is known to be up to date in its name, too. It can read `plugin.json` in `record.resolvedSource`, with no network, and go on when the names differ.
- The same reading of the installed copy is not needed elsewhere.

**The condition.** One function, called at the three places that ask "is this the recorded one":

```ts
/** D-CPL5-03: whether the record's files carry the names that `candidate` gives. */
export function carriesPrefix(record, entryName, candidate): boolean
```

`update-preflight.ts:1307` asks it beside `isRecordedCandidate`. `convergence.ts` puts it into the `Offer` as `renamed`, and `recordMove` returns a move when `revisionChanged || grew || renamed`. Keep it out of `isSameRevision`: the disabled branch (`:984`) uses that function, and a disabled plugin has no files to rename.

**`apply` must run the move.** `apply.ts:1916` sets `rematerialize: !move.revisionChanged`, which turns `skipSameRevision` off. A move with only new names takes that path, so the swap runs. It also keeps the version and the commit (read).

**The swap** (`update-swap.ts`):

- It replaces by the recorded inventory: `previousSkillNames`, `previousCommandNames`, and `previousWorkflowNames` come from `record.resources`, agents from the index rows of the owner, MCP servers from the markers of the owner. So all old names leave and all new names come, also when every name changes at once.
- **Own old and new names.** `assertNamesFree` (`:1679`) takes the plugin's own record out before it compares. So a plugin may give a name to another component.
- **Conflict with another plugin.** `assertUpdateNamesFree` refuses before the intent mark. The plugin keeps its files, its names, and its record. The reason is the one of today.
- **Undo.** Phase 3a goes on after a failure and does not undo the other kinds. That is the rule of today. After a failure, some kinds have new names and some have old names, and the record keeps the old `manifestName` and the intent mark. The row names `reinstall` as the way out. The record's `resources` are set for each kind on its own, so `reinstall` finds what is there. But a reader that builds a name from `record.manifestName`, such as the MCP table, can be wrong until then. To limit this, `applyPerBridgeResources` must not touch the field, and only `applyAllSuccessRecordFields` sets it.
- **MCP, the disabled server.** Ran `probe/choice.ts`: with `disabled: true` on `plugin_acme-tools_srv_`, a stage under the prefix `tools` writes `plugin_tools_srv_` with no `disabled`. The choice goes to the store under the old key, and nothing reads it there again. **The server that the user switched off starts.** The same loss hits each value that the user wrote into the entry, and an override stub. Fix in `prepareStageMcpServers`: take the old prefix from the record as an input, and give `stampServers` for each declared server the choice of `generatedMcpServerKey(oldPrefix, name)` when the new key has none. A choice that `/mcp-adapter disable` wrote into a **project** file for a user-scope plugin is the user's own file (`docs/mcp-compatibility.md:391`). We do not write it, so the CHANGELOG must name it.
- **Built-in MCP**: the user's overrides are entries in Pi's own `mcp.json` under the old name. They stop applying. This is also for the CHANGELOG.
- **Workflow menu**: `staleWorkflowCommand` (`update-swap.ts:1904`) already tells the user that an old `/name` of a workflow stays until a restart. A move sets it for every workflow.
- **Elision**: skill, command, and workflow names drop a leading `<prefix>-`. So a new prefix changes this part too. `acme-tools` with the command `tools-deploy` gives `/acme-tools:tools-deploy` before and `/tools:deploy` after. The sub-line of the row can only name the prefixes.

**Two plugins that swap names, or want one name.** The first one that moves is refused, because the other one holds the names, also when it is disabled (ENBL-18, `assertNoCrossPluginConflicts` reads every record). Neither moves, and both keep running. The way out is to uninstall one. A second case is new: two plugins with the same manifest name and different entry names, both installed today. Each moves on its own. They clash only on a component that both have. If they share none, both move.

**The order inside `apply` and `update <marketplace>`** can matter: A wants a name that B is about to give up. If A runs first, it fails, and the next run succeeds. Every run is safe to repeat (NFR-3), so I would not sort.

**The row.** The state of today for the same version and the same commit:

- `composeVersionArrow` (`E/shared/notification-grammar.ts:393`) always prints an arrow, so the row would read `v1.0.0 → v1.0.0 (updated)`.
- `cause` on an updated row already carries the note about a range (`update-row.ts:138-205`), and `will update` has no `cause` (`notification-types.ts:832`). So `cause` is not free.
- The clone note is the precedent for a line under a row: `composeCloneNoteLines` (`notification-grammar.ts:1197`), `wireClone` (`notification-json.ts:466`), and the schema in `notification-wire.ts:270-334`.

Smallest addition: one optional field on the rows that can carry a move, and one line under the row. See "Proposed design".

### Q5. One plugin per name runs its hooks

**Observed** (`ccA/h2.out`, and `cc/s-*.out`, `cc/x-*.out` before me): the first enabled copy holds the name. After a disable of the first, the second runs. After an enable, the first runs again. After an uninstall and a new install, the second keeps the name. A copy with no hooks, or with `"hooks": {}`, does not hold it. A copy whose hooks stand in `plugin.json` or in the entry holds it like any other. `Tools` and `tools` are two names.

**Our order gives the same results** (read): a disable and an enable keep `installedAt` (`toDisabledRecord` spreads, and install takes `existing?.installedAt`). An uninstall removes the record, so the next install gets a new time.

**Who fills the cache behind the table:**

| Caller | When |
| --- | --- |
| `tryHydrateOnePlugin` from `hydrateTargets` (`E/bridges/hooks/event-router.ts:1275-1410`) | load, `session_start`, and `resources_discover`, for the user scope, and for the project scope when it is trusted and distinct |
| `hydrateInstalledHooks` (`install-flow-ledger.ts:409`) | after an install |
| `refreshHooksCacheAfterUpdate` (`update-swap.ts:1093`) | after an update, reinstall, and `apply` move |
| `addCachedHooks`, `hydrateReEnabledMemberHooks` (`enable-disable.ts:2065, 2124`) | after an enable |

The last three go through `readAndCachePluginHooksWith` (`:350-394`). `addPluginConfigToCache` no longer exists; only comments name it. A child in Pi's process (`child-lane.ts`) and a background child register the same bridge and hydrate from the same state files. So one rule in the bridge serves all of them.

- Each caller has the record at hand, so each can pass `manifestName ?? pluginId` and `installedAt`.
- **The rule belongs into the rebuild** (`rebuildRoutingTablesWith`, `:655-683`), not into the fill. The cache keeps every plugin. The rebuild leaves out the hooks of a plugin that does not hold its name. Then a disable or an uninstall of the holder, which removes its cache entry and rebuilds, starts the hooks of the next copy at once, with no reload. Claude Code needs `/reload-plugins`. An earlier start is no loss.
- The cache must stay complete, because `child-lane.ts:234` compares it with the main session's list, and `dispatch.ts:321` asks it whether a plugin is still registered.
- Skill hooks (`skillHookShares`) stay outside the rule, as in Claude Code.
- **Everything reads one table**: tool events, the `Stop` lane, `StopFailure`, subagent events and their observers, async hooks, the idle notification, and the late `SessionStart` all take `getRoutingBucket`. So the rule needs no second place.
- **An untrusted project** never enters the cache, so its copies hold nothing. The user scope wins over the project anyway, so a later hydration of a project never takes the name away from a user copy.
- **`info`** needs the same answer without the router. It takes the enabled records of both scopes with a non-empty `resources.hooks`, the project scope only under `projectScopeLoads`. One difference stays: a staged `hooks.json` that cannot be read holds the name in `info` and not in the router. The debug log already names that file.
- `info` runs in a session that may not have reloaded. The router's table follows every command at once, so the two agree.

**What relies on two running copies.** Ran: I put a filter by plugin id into the rebuild and ran the tests. `test/bridges/hooks/event-router.test.ts` fails in 56 of its first 220 tests. Then one test hung, and my time limit of 600 seconds ended the file, so the last 220 tests have no result. The main cause is one fixture: `makeSessionStartFixture` (`:942-979`) installs the plugin `session` in both scopes and expects both to run. Two names in the fixture should repair most of them (not run). `rebuildRoutingTables preserves stable plugin and declaration order in all fifteen buckets` has its own entries and needs the same. `child-lane`, `enable-disable`, `hooks-lifecycle`, `apply`, `pending`, and `index.test.ts` stay green.

Scenarios: `features/hook/prompt-hooks.feature:107` and `agent-hooks.feature:89` install one plugin in both scopes and expect **one** check. They pass before and after (ran), for another reason: the dedupe. `lifecycle.feature:70, 91` and `tool-use.feature:1187` use two names. So no scenario needs a change, and none proves the rule.

**One difference beside the rule**: for a plugin in both scopes, the MCP server of the **project** wins (`features/mcp-server/builtin-trust.feature:57`), while hooks and skills come from the user copy. D-CPL5-04 does not ask for a change. The text of `info` should not promise that everything comes from one copy.

### Q6. When `update` moves a git plugin

**Claude Code** (`docs/loading.md:352-372`, observed in `cc/g-*.out`): the version of `plugin.json`, then of the entry, then the commit. `g-held`: 1.0.0 at a new commit says "already at the latest version", and the recorded commit stays old. `g-free`: with no version, each commit moves. `g-lower`: 2.0.0 to 1.0.0 moves.

**The insight that keeps the change small**: `resolvePluginVersion` (`shared.ts:1455`) gives the commit as the version when no version is declared. So "compare the versions" already counts the commit when it must. The rule does not need to know where the version comes from.

New rule for `isSameRevision`:

| Case | Record | Offered | Same? | Today |
| --- | --- | --- | --- | --- |
| Tag picked by a range | tag `1.2.3`, commit A | tag `1.2.3`, commit A | yes | yes |
| Tag picked by a range | tag `1.2.3`, commit A | another tag or commit | no | no |
| Declared version | `1.0.0`, commit A | `1.0.0`, commit B | **yes** | no |
| Declared version | `1.0.0`, commit A | `1.0.1` or `0.9.0`, any commit | no | no |
| Declared version, entry pins `sha` B | `1.0.0`, commit A | `1.0.0`, commit B | **yes** | no |
| `anthropic-plugin-directory`, pin B | `1.0.0-<A>` | `1.0.0-<B>` | no | no |
| No version declared | `<A>` | `<B>` | no | no |
| No version, `git-subdir` | `<A>-<path>` | `<A>-<other path>` | no | no |
| The author adds or drops the version | `<A>` or `1.0.0` | `1.0.0` or `<B>` | no | no |
| Record at a tag, the search found no tag | `1.0.0-<A>`, tag `1.0.0` | `1.0.0` | no (GV-01) | no |
| The same, offline with no search | `1.0.0-<A>`, tag `1.0.0` | `1.0.0`, commit B | **yes** | no |
| Commit on one side only (git to path, path to git) | `1.0.0` | `1.0.0` | no | no |
| Path source, content hash | hash | same hash | yes | yes |

- The row "commit on one side only": Claude Code would compare the versions and stay. I did not observe it. Here the record would then name a root of the other kind, so keep the rule of today (D-18-11).
- In code: `if ((resolvedSha === undefined) !== (record.resolvedSha === undefined)) return false;`, then the tag arm with its commit compare, then `isSameVersion` as today. The last argument stays `record.resolvedSha` when no tags were searched.

**`isRecordedCandidate`** must compare the root only when the commits are equal, or when neither side has one:

```ts
return same && (candidate.resolvedSha !== record.resolvedSha || candidate.pluginRoot === record.resolvedSource);
```

Two equal commits with different roots still re-anchor the record, as D-18-11 wants (a changed clone key, for example).

**The offer with no tree on disk** (`coldGitOffer`, `convergence.ts:363-391`). Today a new pin is always a move. Now three cases:

1. The entry has a `version`: compare it with the record. No tree is needed.
2. The entry has none, and the record's version is its commit (`record.version === shaVersion(record.resolvedSha, source)`): the plugin declared none. The new pin is a move.
3. The entry has none, and the record has a declared version. Then the version stands in the `plugin.json` of a tree that is not here. Nobody can judge it offline.

Case 3 is the usual form of a catalog that pins commits. I tried *silence* for it. Then two scenarios fail: "Pending previews a git-source plugin whose catalog pins a commit it has not cloned without a request" (`features/plugin/git-source-update.feature:211`) and "Apply clones the new pinned commit of a git-source plugin it has not cached" (`:242`). So `apply` and `autoapply` would stop to update such plugins. If the planner lists the move always, a plugin that the version holds is listed at every load: `apply` clones the tree, finds the same version, and the next sweep removes the clone (`clone-gc.ts:48-68` keeps only recorded keys).

**Recommended**: list case 3, and remember the answer. A run that finds the same version at another commit writes the commit that it judged into the record, `heldSha`. `coldGitOffer` gives no offer when `source.sha === record.heldSha`. The next pin asks again. `update`, `apply`, and the background update share the preflight, so there is one writer.

**Three more effects:**

- *Disabled plugins.* `refreshDisabledPluginUpdate` (`update-preflight.ts:946-1010`) writes the new pin when `disabledPinProjection` differs, also at the same version. Then the record would name commit B, and `enable` would install B, while an enabled plugin would stay on A. The refresh must not run when `isSameRevision` holds and only the commit differs. The other reasons to refresh (another root of a path source, changed servers) stay.
- *Folders left behind.* An unpinned update makes the per-commit copy before the compare (`update-preflight.ts:535-600`), and the sweep runs only when the recorded commit moved. Ran: after a held update, `plugin-clones/` has a third folder, the copy of commit 2, that no record names. The background update makes this regular, one folder for each commit. Call `cleanupClones` for an unchanged outcome whose commit differs, as the swap does (`update-swap.ts:1873`).
- *Rows.* The arrow with commits at one version (UPR-02) stays reachable through `reinstall` and through an `apply` that grows the supported set. `docs/output-catalog.md:2571` and `:4314` need a new example for `update` and `pending`.

**`list`** compares versions only already (`list-installed-row.ts:140-160`), so it agrees with `update` after the change.

### Q7. How many tests change

Ran in my copy. The resolver gave `manifestName` when it differs from the entry name, and the builders of all five kinds used it as the prefix. The type check was clean. I ran 73 test files that build plugins, one at a time: 6,817 pass and 4 fail. One test runs in two files (`update-flow.test.ts` tests also run from `update-swap.test.ts`), so **3 tests** fail. All three pass at HEAD.

| Test | Why |
| --- | --- |
| `install-flow-ledger.test.ts` "PURL-04: a second install of the same url+sha does NOT clone again (dedup)" | two entries share one repository, whose `plugin.json` says `gp1`, so the second has the names of the first |
| `install-flow-ledger.test.ts` "D-77-06: a github-object source dedups to the same clone as a url naming the same repo" | the same, with `gh` |
| `update-flow.test.ts` "D-10-18: one bulk run lists the same repository's tags once" | two plugins with one `plugin.json` that says `placeholder` |

**These three show a real change for users.** Today a catalog can list one repository twice under two names, and both install. With D-CPL5-01, both have one prefix, and the second one is refused as soon as they share a component. Claude Code installs both and the first one wins. D-CPL5-01 settles this ("The guard ... stays as it is"), but the CHANGELOG should say it.

Fixtures whose names differ by accident (logged by the resolver):

- `fetch.test.ts`: `official` and `partial`, with `fixture`. Green, because `fetch` builds no names.
- `update-flow.test.ts` and `update-swap.test.ts`: `gitbar` and `gitfoo`, with `placeholder`.
- `install-flow-ledger.test.ts`: `gp2` with `gp1`, `u` with `gh`.

Fixtures with a `plugin.json` that has no `name` (resolver calls, not tests): `convergence.test.ts` 118, `pending.test.ts` 22, `info.test.ts` 5, `plugin-resolver.test.ts` 3, `declared-component-path-overlap.test.ts` 1. This fits the 91 tests of the context file. In the feature files, I found one `plugin.json` with another name (`install.feature:226`) and one with no name (`prune.feature:564`).

The bridge tests build their input by hand and do not use the resolver, so they stay green. New tests must cover the prefix there.

**PMNF-07**, with the new rule in my copy:

| Test file | Fails | Kind |
| --- | --- | --- |
| `shared.test.ts` | 1 | "D-16-09: the same version at a moved commit is a new revision" |
| `update-preflight.test.ts` | 1 | "D-16-09: a git source at the same declared version updates to a new commit" |
| `update-flow.test.ts` | 12 | one states the rule (`:9368`); eleven move a commit at one version to test something else (clone sweep, ST-9 races, D-SG-22 notes) and need a new version in the fixture |
| `convergence.test.ts` | 2 | "D-11: with no cached tree, a changed commit pin ..." (with my silent form; with `heldSha` they stay or change little) |

`apply`, `pending`, `list-flow`, `enable-disable`, and `marketplace/update` stay green.

## Proposed design

Word: "prefix" is the manifest name, or the entry name when there is no `plugin.json`.

**1. The check and the prefix (`E/domain/name.ts`, `E/domain/plugin-resolver.ts`, `E/domain/resolver-types.ts`)**

```ts
// domain/name.ts
/** D-CPL5-02: the rule that `name` of a plugin.json breaks, or undefined. Never holds the name. */
export function manifestNameRefusal(name: unknown): string | undefined;

/** D-CPL5-01: the name in front of every component of a plugin. */
export function componentPrefix(entryName: string, holder: { readonly manifestName?: string }): string;

// domain/resolver-types.ts, on the two materializable arms
manifestName: Type.TOptional<Type.TString>;   // only when it differs from the entry name

// shared/probe-classifiers.ts
export const MANIFEST_NAME_REFUSED_NOTE = "refused plugin.json name";
```

The resolver returns `{ ok: false, reason: MANIFEST_NAME_REFUSED_NOTE + ": " + rule }`. The optional field keeps every handmade test fixture valid. `domain` may import `shared` (fallow zones), so the constant can sit beside its classifier, as `USER_CONFIG_MALFORMED_NOTE` does.

**2. The write side.** `resolved` reaches the skills, commands, and workflows stages already. There, one line takes the prefix from it. The agents and MCP stages get one new input, `componentPrefix`. `discoverGeneratedNames(entryName, resolved)` takes it from `resolved`. In my copy this was 10 files and about 40 lines, and the type check found every caller.

**3. Record and row** as in Q2: `manifestName` (absent when equal), `declaredName` (always), and `heldSha` (Q6).

**4. The read side.** `skill-alias-state.ts`, `mcp-server-table.ts`, `builtin-registration-step.ts`, `marketplace/shared.ts`, `info.ts`, and `info-mcp-status.ts` call `componentPrefix(key, record)`. `installed-agent.ts` compares `declaredName`. `limit-rules.ts` and `skill-tokens.ts` change as in Q1.

**5. The move.** `carriesPrefix` in `E/orchestrators/plugin/shared.ts` beside `isRecordedCandidate`. `Offer` and `PlannedMove` (`convergence.ts:111, 325`) and `RevisionMove` (`orchestrators/types.ts:316`) get:

```ts
readonly renamed?: { readonly from: string; readonly to: string };
```

The field goes on `updated`, `partially-installed`, `reinstalled`, `will update`, and the enabled row. The renderer adds one line below the row, after the clone note and before the cause:

```text
  ● acme-tools v1.0.0 (updated)
    component names: acme-tools: → tools:
```

When `renamed` is set and both versions and commits are equal, the row shows one version and no arrow. Both names go through `printable` (`E/shared/notification-mcp.ts:61`). JSON gets the same optional object, and `schemaVersion` of the output stays 1 (`docs/json-output.md:168`).

`StageMcpInput` also gets `previousPrefix`, so that a choice of the user moves to the new key.

**6. The hook rule.** A new pure module `E/domain/components/hooks/name-holder.ts`:

```ts
export interface HookNameClaim {
  readonly scope: Scope;
  readonly prefix: string;
  readonly installedAt: string;
  readonly key: string;              // `<plugin>@<marketplace>`
}
/** D-CPL5-04: the claim that runs the hooks of each prefix: user scope, then installedAt, then key. */
export function hookNameHolders<T extends HookNameClaim>(claims: readonly T[]): ReadonlyMap<string, T>;
```

`bridges-hooks` and `orchestrators` may both import `domain`. `CacheEntry` gets `prefix` and `installedAt`. `rebuildRoutingTablesWith` drops the entries that are not holders. `info` builds the claims from the records and adds one `note:` line, the form that `info` uses for a hook that will not run. For example: `note: the hooks do not run: "tools" is also the name of core@other [user], and one plugin per name runs its hooks. Disable or uninstall the copy that you do not need.`

`installedAt` is a string from `toISOString`, so a plain string compare is right. Use `<`, not `localeCompare`.

**7. The update rule** as in Q6: two lines in `isSameRevision`, one in `isRecordedCandidate`, the three cases of `coldGitOffer`, and the guard in `refreshDisabledPluginUpdate`.

**Order of the work.** 1 and 2 with the scenario of Q1, then 3 and 4, then 5, then 6. 7 is independent of all of them. 5 and 7 both change `update-preflight.ts` and `convergence.ts`, so do not run them at the same time.

**Rejected:**

- The prefix as a required field of the resolver's answer: about 200 handmade fixtures would change for nothing.
- A required `name` in `PLUGIN_MANIFEST_SCHEMA`: wrong reason on the row, and no cause that names the rule.
- Renaming `pluginName` to the prefix in all bridges: the same argument is also the owner in the index, the markers, and the notices.
- A list of old names in the record: `record.resources` holds them already.
- The hook rule in the cache fill: the next copy would start only after a reload.
- The rename in `cause`: the range note uses it, and `will update` has none.
- The rename inside `isSameRevision`: the disabled branch uses that function.

## What pins today's behavior

**Unit tests that must change**

- Prefix: the 3 tests of Q7. Then new cases in each write-side and read-side test file, for direct coverage: `test/domain/{name,plugin-resolver,skill-discovery,skill-tokens,workflow-script,skill-hooks-resolution}.test.ts`, `test/bridges/{skills,commands,agents,mcp,workflows}/stage.test.ts`, `test/orchestrators/plugin/{discover-names,info,info-mcp-status}.test.ts`, `test/orchestrators/{skill-alias-state,command-invocation}.test.ts`, `test/bridges/hooks/mcp-server-table.test.ts`, `test/orchestrators/mcp/builtin-registration-step.test.ts`, `test/orchestrators/agent-models/installed-agent.test.ts`, `test/orchestrators/run-settings/{limit-rules,start-limits}.test.ts`, `test/orchestrators/marketplace/shared.test.ts`.
- Refused names: `test/shared/probe-classifiers.test.ts`, `test/domain/plugin-resolver.test.ts`, `test/orchestrators/plugin/install.messaging.test.ts`, and the fixtures without a name of Q7.
- Hook rule: at least 56 tests of `test/bridges/hooks/event-router.test.ts` mostly through one fixture (`:942`), and the order test.
- Update rule: `shared.test.ts:3046`; `update-preflight.test.ts:3041` (one of its two cases); 12 tests of `update-flow.test.ts` (`:9368` states the rule; the others need a new version in the fixture); the first of the "D-11: with no cached tree" cases in `convergence.test.ts:598`. `update-preflight.test.ts:3082` (git to path and back) stays.

**Architecture tests**

- `test/architecture/manifest-read-seam.test.ts` and `manifest-read-agreement.test.ts`: a second reader of `plugin.json` (the one that `unchangedDirectoryPin` needs) must go through the known seam. Read them before you write it.
- `notify-stamp-coverage`, `notify-producer-wire-coverage`, `wire-schema`, `json-output-docs`, and `catalog-uat/*`: each new message field needs a catalog example, a JSON row, and a schema entry.
- `cross-surface-reason-parity.test.ts`: `{invalid manifest}` for the new note on all surfaces.
- `config-state-write-seams.test.ts`: the writers of a record.

**Scenarios that state the old behavior**

- `features/plugin/install.feature:224` "A plugin whose plugin.json holds another name keeps the name of its entry". Ran with the new prefix: the skill is `/skill:other-demo-skill`. It turns around.
- `features/plugin/git-source-update.feature:80` "Updating a git-source plugin to a new commit with the same declared version updates it". Ran with the new rule: nothing changes and no reload is needed. It turns around.
- `:132` "Reinstalling a git-source plugin that a fetch moved to a new commit at the same version names both commits" stays and stays green.
- `:211` and `:242` stay green only with the `heldSha` design (Q6).
- I ran `git-source-update.feature` and `github-transport-update.feature` in full (35 scenarios). Not run: the other git scenarios, such as `autoupdate`, `background`, and `submodules`.

**Documents**

- `docs/output-catalog.md`: `:43` (version token), `:2571-2584`, `:4314-4316` (UPR-02 examples for `update` and `pending`), and new examples for the rename line and the `info` note.
- `docs/json-output.md`: the plugin row table (`:720-745`).
- `docs/hooks-compatibility.md`: the rule stands nowhere today.
- `docs/mcp-compatibility.md:42-56` (naming), `:386-391` (a choice follows the server), `docs/skills-commands-compatibility.md:11-15, 145-152, 206`, `docs/workflows-compatibility.md:172-198`, `docs/agents-compatibility.md`, `README.md:116-126`, and the localized READMEs. `<plugin>` there now means the prefix. One sentence at the first use is enough.
- `parity/manifest.json` (`manifest.plugin.name`, `manifest.plugin.version`), `parity/marketplaces.json` (`marketplace.entry.version`), `parity/hook-running.json` (`hook.behavior.two-plugins-with-one-manifest-name`), then `npm run parity:render`. `manifest.json:534` cites the title of the scenario that turns around, so rename both in one commit, or `check:parity` fails.
- D-16-09 stands in no row of the live `.planning/PROJECT.md`. The code comment (`shared.ts:1508`, `update-swap.ts:800`) and the tests are its only live text, so D-CPL5-12 needs a row of its own.

## Scenarios

Step to give a plugin another manifest name, in use today: `the published plugin {string} of the marketplace {string} has the file {string} with this text:` (`features/step_definitions/plugin/publishing.steps.ts:555`) with `.claude-plugin/plugin.json`. For a git plugin, the table of `the git repository {string} holds these plugins:` needs an optional column `manifest name`. `a different name for the skill folder` is not needed: the sample plugin has the skill `<entry>-skill`.

| Proves | Feature file | Title | Steps that exist |
| --- | --- | --- | --- |
| D-CPL5-01, all kinds | `features/plugin/install.feature` | "The components of a plugin carry the name of its plugin.json" (from `:224`) | `the session offers these skills`, `pi offers these slash commands from prompt templates` |
| agents | `features/agent/listing.feature` | "An agent is listed under the name of its plugin's plugin.json" | the agent steps of that file |
| MCP, both profiles | `features/mcp-server/listing.feature` | "A tool of a plugin server carries the name of the plugin.json" | `has the stub mcp server {string}`; run under `adapter` and `builtin` |
| workflows | `features/workflow/listing.feature` | "A workflow command carries the name of the plugin.json" | `pi offers these workflow commands` |
| guards | `features/slash-command/run-tool-limits.feature` | "A limit on an agent holds for a plugin whose plugin.json name has a colon" | the steps of that file |
| hook payload | `features/hook/mcp-tool-names.feature` | "A hook reads the server under the name of the plugin.json" | the steps of that file |
| D-CPL5-02 | `features/plugin/install.feature` | outline "A plugin whose plugin.json name {rule} is refused": missing, empty, space, control, direction, `.`, `..`, `/`, `\` | the result steps with `reasons` and the cause |
| D-CPL5-02 | `features/plugin/list.feature`, `info.feature` | "... is listed as unavailable", "Info names the rule" | as above |
| D-CPL5-03, one version | `features/plugin/update.feature` | "An update moves the components to a new plugin.json name at the same version" | needs a new column for the rename |
| D-CPL5-03, git | `features/plugin/git-source-update.feature` | the same for a git plugin with a new version | the repository table with the new column |
| D-CPL5-03, `pending`, `apply` | `features/plugin/pending.feature`, `apply.feature` | "Pending lists a plugin whose components change their names", "Apply moves them", "A load lists the move and makes none" | `the installation record bytes of the {word} scope are remembered` and `are unchanged` |
| D-CPL5-03, old release | `features/plugin/update.feature` | "An update moves a plugin that an earlier release installed under its entry name" | `the installation record of the plugin {string} in the {word} scope lacks its {string} member` (`installation.steps.ts:433`) is close; `features/plugin/reinstall-earlier-installation.feature` shows how files of an earlier release are made |
| the disabled server | `features/mcp-server/lifecycle.feature` | "A user's disabled choice for a plugin server survives a new plugin.json name" | copy of `:318`, "A user's disabled choice for a plugin server survives an update" |
| conflict | `features/plugin/update.feature` | "A move onto the names of another plugin is refused and changes nothing" | the remembered bytes |
| D-CPL5-04 | `features/hook/lifecycle.feature` | "Of two plugins with one plugin.json name, the hooks of the one installed first run"; "Disabling that plugin starts the hooks of the other at once"; "The user scope's copy wins over an earlier project copy"; "A copy with no hooks holds no name"; "The skill hooks of both run" | `the hooks record these runs`, `has these hooks, each recording its runs`, `has the skill {string} with these hooks, each recording its runs` |
| D-CPL5-04 | `features/plugin/info.feature` | "Info names the plugin whose hooks run instead" | the notes steps of `info` |
| D-CPL5-12 | `features/plugin/git-source-update.feature` | "Updating a git-source plugin to a new commit with the same declared version keeps the installed commit" (from `:80`), with `the project scope holds these git clones` for the folder left behind | exists |
| D-CPL5-12 | the same | "A git-source plugin with no declared version moves with each commit"; "A lower declared version moves"; "Apply that found the same version at a new pin lists it no more" | exists |

For the hook scenarios, the two plugins need different component names, or the guard of RN-3 refuses the second. The sample skill `<entry>-skill` does that.

## Pitfalls

1. `record.manifestName ?? key` must be read **before** a removal or a swap. `droppedMcpServers` and `foldUnstageNotices` run after the record left the state.
2. A record of an earlier release and a plugin with equal names look the same. That is right. Do not write the field when it is equal, or `update` finds a difference on every old record.
3. `applyAllSuccessRecordFields` must **delete** the field when a new version returns to the entry name.
4. The disabled refresh must not write `manifestName` (Q2) and must not move the commit at one version (Q6).
5. `previousSkillNames` and the like are full generated names. Never build them again from the prefix.
6. `git-subdir` and `path` plugins of one repository can share one `plugin.json`. Then two entries have one prefix (the 3 tests of Q7).
7. Reset gives new `installedAt` values in the order of the rebuild, so the holder of a name can change. Two plugins of one transaction can have one time. The install key then decides.
8. The import of a Claude Code config installs in the order of the import, not in the order of Claude Code. So the holder can differ from the one in Claude Code.
9. The hook rule in `info` must use the staged state (`resources.hooks`) and not the plugin's files, because a held-back update has other files.
10. An `mcp_tool` hook names its server as `plugin:<prefix>:<server>`. The author writes the manifest name, because Claude Code does. So today such a hook finds no server when the names differ, and the change repairs it.
11. A body reference with the **entry** name (`/acme-tools:deploy`) is rewritten today. After the change only `/tools:deploy` is. Claude Code knows only the second one. No second form is needed.
12. `skill-tokens.ts:122` puts the plugin name into a regular expression with `escapeRegExp`. Keep that. The part before the name refuses letters of ASCII only, so for a name with other letters the start of a word is not seen. This is harmless, because the whole name must follow.
13. `.toLowerCase()` appears in skill names only. Two plugins `Tools` and `tools` clash on skills (RN-3) and on nothing else on Linux. On a file system that ignores case, their command files are one file. The conflict check compares letter by letter and does not see it. This exists today for entry names.
14. A new message field that no producer sets in one of the row builders fails `notify-producer-wire-coverage`. List the producers first: `update-row.ts:138`, `reconcile/notify.ts:353, 505-556`, and the reinstall and enable rows.
15. `isSameRevision` has a second meaning in the disabled branch: "unchanged" or "already disabled". Check both rows after the change.

## Threats

| Where the author's text goes | Danger | Guard |
| --- | --- | --- |
| File names of commands, agents, workflows, skill folders | leaving the folder (NFR-10) | D-CPL5-02 refuses `.`, `..`, `/`, `\`, and control characters. `assertSafeName` and `assertPathInside` stay as the second guard |
| The same | one file for two owners | the conflict check over all records; `isOwnedAgentFile`; the workflow publish never replaces a file |
| Tool limits (`Agent`, `Skill`) | a name with `:` slips through a user's or an author's limit | the fixes in `limit-rules.ts` (Q1). This is a guard, so it needs its own scenario |
| Hooks | a plugin takes the name of a trusted plugin to switch its hooks off | **New.** A plugin that the user installs first, or in the user scope, holds the name. A later plugin with the same name cannot stop the hooks of an earlier one in the same scope. A user-scope plugin can stop those of a project. Claude Code has the same rule. `info` names it. Consider one warning at the load, or at the install, because a stopped guard hook is silent otherwise |
| Hooks, second case | an update renames a plugin to the name of another one, and the update is older in `installedAt` | the renamed plugin takes the name and stops the other's hooks. The background update can do this with no user at hand. The row of the update should name it (open question 2) |
| MCP servers | a server that the user disabled starts under a new key | carry the choice over (Q4) |
| A server key equal to one of another plugin (`a:b` and `a_b` both give `plugin_a_b_…`) | one plugin takes the tools of another | `assertNoMcpCollisions` refuses it. Under the built-in MCP, `foldedMcpServerKey` finds it |
| Rows, `info`, the cause, the debug log | control or direction characters in the terminal | the refusal never prints the name; the rename line uses `printable`, which also shows U+061C, joiners, and line separators as code points |
| `state.json` and the index | a record that someone edited with a bad `manifestName` | read it as input: a value that `manifestNameRefusal` refuses counts as absent. Otherwise `assertSafeName` throws in a load path (NFR-2) |
| Regular expressions | a name with special characters | `escapeRegExp`, in place |
| YAML of an agent file | a new key | `nameScalar`, in place; a name holds no line feed |
| Command lines and network | none. The prefix goes into no command and no URL | |

## Open questions

1. **Names that Claude Code takes and we cannot build** (Unicode spaces, format characters, very long names, and `:` or `"` on Windows). Proposal: refuse nothing more. A name with a format character or a Unicode space loses only its workflows, with the note of today. A name that is too long fails at the install and is undone. Its error is `ENAMETOOLONG` with a path, which is no good text. A refusal of a prefix over 200 bytes would be clearer, but D-CPL5-02 does not name it. I did not run the long case.
2. **Does a move that takes over a hook name tell the user?** Today's decisions put it only into `info`.
3. **`heldSha`** is a third new field of the record. The other way is to accept that a load lists a held pin each time. I recommend the field.
4. A name with letters outside ASCII gives MCP keys such as `plugin_____srv`. Two such plugins of one length and one server name clash, and the second is refused. Claude Code makes the same key (`claudeMcpServerName` is its pattern). I did not test what it does then.
5. **`unchangedDirectoryPin`** and plugins of an earlier release (Q4): the fix reads one file of the installed copy. The other way is to wait until the catalog moves the pin.
